"""模拟网络断开、重复请求和进程退出。测试只使用临时目录，不触及正在运行的练习。"""

import asyncio

import pytest
from conftest import PROFILE, events, payload, start
from fastapi import HTTPException

from app.core.config import Settings
from app.main import create_app
from app.schemas.action import Action
from app.schemas.profile import CreateInterview


async def wait_for_jobs(service):
    # 等所有写入和结束事件都处理完，失败时明确报超时，避免用固定延时猜测后台状态。
    await asyncio.wait_for(asyncio.gather(*list(service.tasks)), timeout=15)


async def create_ready(service):
    row = await service.create(CreateInterview(**PROFILE))
    await wait_for_jobs(service)
    return await service.get(row["id"])


async def test_reconnect_while_answering(tmp_path, model):
    app = create_app(Settings(tmp_path), model)
    async with app.router.lifespan_context(app):
        svc = app.state.service
        s = await create_ready(svc)
        sid = s["id"]
        arrived = asyncio.Event()
        release = asyncio.Event()

        async def paused_response(instruction, data):
            yield "第一段"
            arrived.set()
            await release.wait()
            yield "第二段"

        model.stream = paused_response
        op = Action(**payload(s, "answer", "我发过一次"))
        stream = await svc.action(sid, op)
        await asyncio.wait_for(arrived.wait(), timeout=5)
        sub = stream.subscribe()
        async for event in sub:
            if "第一段" in event:
                break
        await sub.aclose()

        # 订阅者已经断开，模型任务仍应运行。同一请求可以复用，其他写入要等它结束。
        assert (await svc.get(sid))["busy"]
        assert await svc.action(sid, op) is stream
        assert await svc.listen(sid) is stream
        with pytest.raises(HTTPException) as conflict:
            await svc.action(sid, Action(**payload(s, "answer", "我发过两次")))
        assert conflict.value.status_code == 409
        with pytest.raises(HTTPException):
            await svc.action(sid, op.model_copy(update={"content": "中途修改请求"}))
        with pytest.raises(HTTPException):
            await svc.delete(sid)
        assert model.calls["UserIntent"] == 1
        release.set()
        await wait_for_jobs(svc)
        after = await svc.get(sid)
        assert after["draft"] == ["我发过一次"] and after["version"] == 2
        assert after["messages"][-1]["content"] == "第一段第二段"
        assert [tag for tag, _ in stream.events][-4:] == ["delta", "delta", "state", "done"]
        assert not after["pending"] and not after["busy"]


@pytest.mark.parametrize("stage", ["classifying", "replying", "projecting"])
async def test_recover_pending_action(tmp_path, model, stage):
    """通过生命周期关闭取消任务，分别在分类、输出、写业务库前退出。"""
    app = create_app(Settings(tmp_path), model)
    before_shutdown = asyncio.Event()
    blocked = asyncio.Event()
    original_stream = model.stream
    original_structured = model.structured
    async with app.router.lifespan_context(app):
        svc = app.state.service
        s = await create_ready(svc)
        sid = s["id"]
        request = Action(**payload(s, "answer", "不能丢失的回答"))
        if stage == "replying":

            async def stall_stream(instruction, data):
                yield "尚未完成的半句话"
                before_shutdown.set()
                await blocked.wait()

            model.stream = stall_stream
        elif stage == "classifying":

            async def stall_structured(instruction, data, schema):
                before_shutdown.set()
                await blocked.wait()

            model.structured = stall_structured
        else:
            drive = svc.drive_graph

            async def stop_after_graph(*args):
                # 图已经落盘，下一轮 interrupt 已就绪，但业务数据库尚未记录这一轮。
                await drive(*args)
                before_shutdown.set()
                await blocked.wait()

            svc.drive_graph = stop_after_graph
        await svc.action(sid, request)
        await asyncio.wait_for(before_shutdown.wait(), timeout=5)
        assert (await svc.get(sid))["pending"]["request_id"] == request.request_id

    model.stream = original_stream
    model.structured = original_structured
    restored = create_app(Settings(tmp_path), model)
    async with restored.router.lifespan_context(restored):
        svc = restored.state.service
        await wait_for_jobs(svc)
        s = await svc.get(sid)
        assert s["status"] == "interviewing" and s["draft"] == ["不能丢失的回答"]
        assert s["version"] == 2 and len(s["messages"]) == 3 and not s["pending"]
        assert model.calls["UserIntent"] == 1
        assert model.calls["QuestionDraft"] == 1
        assert model.calls["stream"] == 2
        # 恢复后再提交，验证检查点可以继续推进到下一题。
        await svc.action(sid, Action(**payload(s, "submit")))
        await wait_for_jobs(svc)
        s = await svc.get(sid)
        assert s["current_question"] == 2 and s["answered_count"] == 1


@pytest.mark.parametrize(
    "fragments",
    [
        ["我们继续", "看第 2 题。", "请额外讲讲另一个项目？"],
        ["下面是", "你的第六道题？"],
        ["请谈谈你最擅长的一项专业技能，以及它在工作中的应用。"],
        ["接下来是第 "],
    ],
)
def test_transition_never_streams_extra_questions(client, model, fragments):
    url, s = start(client)

    async def unexpected_stream(instruction, data):
        for part in fragments:
            yield part

    model.stream = unexpected_stream
    stream = events(client.post(url + "/actions", json=payload(s, "submit", "回答")))
    assert stream[-1][0] == "done"
    answer = stream[-2][1]
    text = "".join(d["content"] for tag, d in stream if tag == "delta")
    assert answer["messages"][-1]["content"] == text
    assert "？" not in text and "最擅长" not in text
    assert answer["current_question"] == 2 and answer["question"] == "练习问题2？"
    assert text.endswith(
        ("接下来是第 2 题，考查专业技能。", "我们继续看第 2 题。", "下面是一道专业技能题。")
    )
