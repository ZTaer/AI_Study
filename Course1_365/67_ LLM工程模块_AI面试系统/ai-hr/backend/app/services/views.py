"""白名单映射。不要把 StateGraph 内部状态直接序列化给浏览器。"""

from app.database.models import Message, SessionRow
from app.graphs.state import WorkflowState, current

LABELS = {
    "submit": "提交本题",
    "previous": "返回上一题",
    "rewrite": "重新回答",
    "reuse": "补充原答",
    "keep": "取消改答",
    "repeat": "重复问题",
    "clarify": "解释题意",
    "skip": "跳过本题",
    "finish": "结束面试",
    "confirm": "确认操作",
    "cancel": "取消操作",
}


def project(state: WorkflowState) -> dict:
    """从持久化检查点提取作答进度。题单中的考察点和未提问的题干始终留在后端。"""
    item, key = current(state)
    drafts = state["drafts"]
    answers = state["answers"]
    progress = [
        {
            "question_id": q["question_id"],
            "category": q["category"],
            "status": answers.get(str(q["question_id"]), {}).get("status", "pending"),
        }
        for q in state["questions"]["questions"]
    ]
    return {
        "current_question": item["question_id"],
        "question": item["question"],
        "category": item["category"],
        "progress": progress,
        "answered_count": len(answers),
        "draft": drafts.get(key, []),
        "original": answers.get(key),
        "confirm": state["confirm"],
        "off_topic_count": state["off_topic_count"],
    }


def summary(row: SessionRow) -> dict:
    return {
        "id": row.id,
        "job_intention": row.profile["job_intention"],
        "status": row.status,
        "version": row.version,
        "busy": bool(row.pending and not row.error),
        "current_question": row.view.get("current_question", 0),
        "total_questions": 5,
        "answered_count": row.view.get("answered_count", 0),
        "overall_score": row.overall_score,
        "grade": row.grade,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
        "finished_at": row.finished_at,
    }


def public_message(row: Message):
    return {
        "id": row.id,
        "question_id": row.question_id,
        "role": row.role,
        "content": row.content,
        "question": row.question,
        "created_at": row.created_at,
        "request_id": row.request_id,
    }


def detail(row: SessionRow, messages: list[Message]) -> dict:
    return {
        **summary(row),
        **row.view,
        "profile": row.profile,
        "error": row.error,
        "pending": row.pending,
        "messages": [public_message(m) for m in messages],
    }


def turn_messages(sid: str, state: WorkflowState) -> list[Message]:
    """把一次成功的交互写为最多两条消息。用户操作关联旧题，AI 回复可能已经是下一题。"""
    cmd = state["command"]
    common = {"interview_id": sid, "request_id": cmd["request_id"], "intent": state["intent"]}
    rows = []
    if cmd["action"] != "start":
        content = cmd.get("content") or LABELS.get(cmd["action"], "发送回答")
        rows.append(Message(**common, question_id=cmd["question_id"], role="user", content=content))
    item, _ = current(state)
    rows.append(
        Message(
            **common,
            question_id=item["question_id"],
            role="assistant",
            content=state["reply"],
            question=item["question"] if state["show_question"] else None,
        )
    )
    return rows
