"""普通查询用 JSON；创建后的初始回复、发送和重试用 SSE。"""

from fastapi import APIRouter, Request, Response
from fastapi.responses import StreamingResponse

from app.schemas.action import Action
from app.schemas.profile import CreateInterview
from app.streaming.events import sse

router = APIRouter(prefix="/api/interviews", tags=["面试"])

# 让接口文档同样描述实际的流式媒体类型。错误发生在订阅之前时返回普通 JSON。
STREAM = {
    "response_class": StreamingResponse,
    "responses": {
        200: {
            "description": "依次返回进度、公开回复增量、最终状态和结束标记",
            "content": {"text/event-stream": {"schema": {"type": "string"}}},
        }
    },
}


@router.post("", status_code=202)
async def create(data: CreateInterview, request: Request):
    # 立即返回持久化的面试 ID，长时间的出题任务可通过 /stream 重新订阅。
    return await request.app.state.service.create(data)


@router.get("")
async def listing(request: Request):
    return await request.app.state.service.listing()


@router.get("/{sid}")
async def get_session(sid: str, request: Request):
    return await request.app.state.service.get(sid)


@router.get("/{sid}/messages")
async def messages(sid: str, request: Request):
    return (await request.app.state.service.get(sid))["messages"]


@router.get("/{sid}/stream", **STREAM)
async def stream(sid: str, request: Request):
    return sse(await request.app.state.service.listen(sid))


@router.post("/{sid}/actions", **STREAM)
async def act(sid: str, data: Action, request: Request):
    # 先完成版本和题号检查，再建立流连接。冲突时返回普通 HTTP 409。
    return sse(await request.app.state.service.action(sid, data))


@router.post("/{sid}/retry", **STREAM)
async def retry(sid: str, request: Request):
    return sse(await request.app.state.service.retry(sid))


@router.delete("/{sid}", status_code=204)
async def remove(sid: str, request: Request):
    await request.app.state.service.delete(sid)
    return Response(status_code=204)
