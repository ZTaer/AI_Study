"""业务数据和 LangGraph 检查点的协调层。

每轮先登记请求，再从检查点执行，最后将用户消息、公开回复和版本放入同一个业务事务。
如果应用恰好在两次落盘之间退出，启动时通过 request_id 判断是继续执行还是只补写结果。
"""

import asyncio
import logging
from uuid import uuid4

from fastapi import HTTPException
from langgraph.types import Command
from openai import AuthenticationError, RateLimitError
from sqlalchemy import select

from app.database.models import Message, Report, SessionRow, now
from app.graphs.workflow import build_workflow
from app.schemas.action import Action
from app.schemas.profile import CreateInterview
from app.services.views import detail, project, summary, turn_messages
from app.streaming.events import TurnEvents

logger = logging.getLogger(__name__)


async def find(db, sid) -> SessionRow:
    row = await db.get(SessionRow, sid)
    if not row:
        raise HTTPException(404, "这场面试不存在或已删除。")
    return row


async def read_detail(db, row):
    query = select(Message).filter_by(interview_id=row.id).order_by(Message.id)
    return detail(row, (await db.scalars(query)).all())


class InterviewService:
    def __init__(self, sessions, checkpointer, model):
        self.sessions = sessions
        self.saver = checkpointer
        self.graph = build_workflow(model, checkpointer)
        # 此版本只有一个 ASGI worker。锁只保护短事务和任务登记，绝不跨模型调用持有。
        self.lock = asyncio.Lock()
        self.active: dict[str, TurnEvents] = {}
        self.tasks: set[asyncio.Task] = set()

    async def startup(self):
        # 服务上次退出时已接收、但未处理完的请求。已报告错误的任务等用户手动重试。
        async with self.sessions() as db:
            rows = await db.scalars(
                select(SessionRow).where(SessionRow.pending.is_not(None), SessionRow.status != "failed")
            )
            for row in rows:
                self.launch(row.id, row.profile, row.pending)

    async def shutdown(self):
        # 正在处理的请求已经在业务库登记，关闭后下一次启动会继续。
        tasks = list(self.tasks)
        for task in tasks:
            task.cancel()
        await asyncio.gather(*tasks, return_exceptions=True)

    def launch(self, sid, profile, cmd):
        events = TurnEvents()
        self.active[sid] = events
        task = asyncio.create_task(self.run(sid, profile, cmd, events))
        self.tasks.add(task)
        task.add_done_callback(self.tasks.discard)
        return events

    async def create(self, data: CreateInterview):
        profile = data.model_dump(exclude={"request_id"})
        async with self.lock, self.sessions() as db:
            row = await db.scalar(select(SessionRow).filter_by(create_request=data.request_id))
            if row:
                if row.profile != profile:
                    raise HTTPException(409, "创建请求编号已被其他资料使用。")
                return summary(row)
            cmd = {"action": "start", "request_id": data.request_id}
            row = SessionRow(
                id=uuid4().hex,
                profile=profile,
                status="generating",
                create_request=data.request_id,
                pending=cmd,
            )
            db.add(row)
            await db.commit()
            self.launch(row.id, profile, cmd)
            return summary(row)

    async def get(self, sid):
        async with self.sessions() as db:
            return await read_detail(db, await find(db, sid))

    async def listing(self):
        async with self.sessions() as db:
            rows = await db.scalars(
                select(SessionRow).order_by(SessionRow.updated_at.desc(), SessionRow.id)
            )
            return [summary(row) for row in rows]

    async def report(self, sid):
        async with self.sessions() as db:
            row = await find(db, sid)
            if row.status != "completed":
                raise HTTPException(409, "面试尚未完整结束，没有评分报告。")
            report = await db.get(Report, sid)
            # 只在完整结束后返回参考答案。报告使用正式记录，不从聊天消息推断用户答案。
            reviews = {r["question_id"]: r for r in report.evaluation["question_evaluations"]}
            items = [
                {
                    **reviews[item["question_id"]],
                    "question": item["question"],
                    "answer": item["answer"],
                    "category": item["category"],
                }
                for item in row.interview["interviews"]
            ]
            return {
                **summary(row),
                **report.evaluation,
                "profile": row.profile,
                "question_evaluations": items,
            }

    async def delete(self, sid):
        async with self.lock, self.sessions() as db:
            row = await find(db, sid)
            if sid in self.active:
                raise HTTPException(409, "正在处理本轮请求，请稍后再删除。")
            await self.saver.adelete_thread(sid)
            await db.delete(row)  # 消息表和报告表通过外键级联清理
            await db.commit()

    async def listen(self, sid):
        async with self.lock:
            if sid in self.active:
                return self.active[sid]
            return self.replay(await self.get(sid))

    @staticmethod
    def replay(public):
        events = TurnEvents()
        events.complete(public)
        return events

    async def action(self, sid, data: Action):
        async with self.lock, self.sessions() as db:
            row = await find(db, sid)
            if row.pending and row.pending["request_id"] == data.request_id:
                # 相同请求重连时订阅原任务，不允许重复执行或改变请求内容。
                if row.pending != data.model_dump():
                    raise HTTPException(409, "同一个请求编号不能执行不同操作。")
                if sid in self.active:
                    return self.active[sid]
            seen = await db.scalar(
                select(Message.id).filter_by(interview_id=sid, request_id=data.request_id).limit(1)
            )
            if seen:
                return self.replay(await read_detail(db, row))
            if row.pending or row.status != "interviewing":
                raise HTTPException(409, "面试正在处理或已结束，请同步当前进度。")
            if data.version != row.version or data.question_id != row.view["current_question"]:
                raise HTTPException(409, "题目或草稿已有更新，请核对最新内容。")
            if row.view["confirm"] and data.action not in {"confirm", "cancel", "answer"}:
                raise HTTPException(409, "请先确认或取消上一次操作。")
            if not row.view["confirm"] and data.action in {"confirm", "cancel"}:
                raise HTTPException(409, "当前没有待确认的操作。")
            row.pending = data.model_dump()
            row.updated_at = now()
            await db.commit()
            return self.launch(sid, row.profile, row.pending)

    async def retry(self, sid):
        async with self.lock, self.sessions() as db:
            row = await find(db, sid)
            if sid in self.active:
                return self.active[sid]
            if row.status != "failed" or not row.pending:
                raise HTTPException(409, "没有需要重试的请求。")
            row.status = "generating" if not row.version else "interviewing"
            row.error = None
            await db.commit()
            return self.launch(sid, row.profile, row.pending)

    async def run(self, sid, profile, cmd, events):
        try:
            state = await self.drive_graph(sid, profile, cmd, events)
            async with self.lock, self.sessions() as db:
                row = await find(db, sid)
                row.view = project(state)
                row.questions = state["questions"]
                row.interview = state.get("interview")
                row.status = "interviewing" if state["phase"] == "running" else state["phase"]
                row.version += 1
                row.updated_at = now()
                row.pending = None
                row.error = None
                if row.status in {"completed", "ended_early"}:
                    row.finished_at = row.updated_at
                if row.status == "completed":
                    result = state["evaluation"]
                    row.overall_score = result["overall_score"]
                    row.grade = result["grade"]
                    db.add(Report(interview_id=sid, evaluation=result))
                db.add_all(turn_messages(sid, state))
                await db.flush()
                public = await read_detail(db, row)
                await db.commit()
                events.complete(public)
        except Exception as exc:
            # 不把供应商异常原文、用户简历或请求凭据写入日志和 SSE。
            logger.warning("面试步骤失败 %s %s", sid[:8], type(exc).__name__)
            message = "当前步骤暂时失败，已保留进度，请重试。"
            if isinstance(exc, AuthenticationError):
                message = "模型鉴权失败，请检查后端密钥配置。"
            elif isinstance(exc, RateLimitError):
                message = "模型服务繁忙或额度不足，请稍后重试。"
            try:
                async with self.lock, self.sessions() as db:
                    row = await find(db, sid)
                    row.status = "failed"
                    row.error = message
                    row.updated_at = now()
                    await db.commit()
            finally:
                events.send("error", message=message)
        finally:
            if self.active.get(sid) is events:
                self.active.pop(sid, None)

    async def drive_graph(self, sid, profile, cmd, events):
        config = {"configurable": {"thread_id": sid}}
        snap = await self.graph.aget_state(config)
        consumed = snap.values.get("command", {}).get("request_id") == cmd["request_id"]
        if not snap.values:
            if cmd["action"] != "start":
                raise RuntimeError("面试检查点不存在。")
            value = {"profile": profile, "command": cmd}
        elif consumed and (snap.interrupts or not snap.next):
            # 图已处理并暂停，但进程来不及提交业务库。仅补写消息和视图。
            return snap.values
        elif not consumed and snap.interrupts:
            value = Command(resume=cmd)
        elif consumed:
            # 例如在评分时超时，传入 None 重跑未完成的节点，不重提第五题。
            value = None
        else:
            raise RuntimeError("检查点与当前操作不匹配。")

        # 使用同步落盘语义，下一步开始前必须完成上一步的检查点写入。
        async for _, event in self.graph.astream(
            value, config=config, stream_mode="custom", subgraphs=True, durability="sync"
        ):
            if event["event"] == "delta":
                events.send("delta", content=event["content"])
            elif event["event"] == "status":
                if event.get("phase") == "evaluating":
                    async with self.sessions() as db:
                        row = await find(db, sid)
                        row.status = "evaluating"
                        await db.commit()
                events.send("status", message=event["message"], phase=event.get("phase"))
        snap = await self.graph.aget_state(config)
        if snap.values["command"]["request_id"] != cmd["request_id"]:
            raise RuntimeError("未能确认当前请求。")
        return snap.values
