"""一次操作对应一个短生命周期的事件流。断开浏览器只取消订阅，不取消后台任务。"""

import asyncio
import json
from collections.abc import AsyncIterator

from fastapi.responses import StreamingResponse


class TurnEvents:
    def __init__(self):
        # 单轮只存公开文本增量和状态。刷新页面后可从头渲染尚未结束的这一轮。
        self.events: list[tuple[str, dict]] = []
        self.changed = asyncio.Event()

    def send(self, name: str, **payload):
        self.events.append((name, payload))
        self.changed.set()

    def complete(self, public_state: dict):
        self.send("state", **public_state)
        self.send("done", success=True)

    async def subscribe(self) -> AsyncIterator[str]:
        cursor = 0
        while True:
            while cursor < len(self.events):
                name, data = self.events[cursor]
                cursor += 1
                # JSON 序列化会转义回答中的换行，不会把用户输入当成 SSE 控制字段。
                yield f"event: {name}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"
                if name in {"done", "error"}:
                    return
            self.changed.clear()
            try:
                await asyncio.wait_for(self.changed.wait(), timeout=12)
            except TimeoutError:
                yield ": keep-alive\n\n"


def sse(events: TurnEvents) -> StreamingResponse:
    return StreamingResponse(
        events.subscribe(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"},
    )
