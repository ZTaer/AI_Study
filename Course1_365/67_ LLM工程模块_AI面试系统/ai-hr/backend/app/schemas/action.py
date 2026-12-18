from typing import Literal

from pydantic import Field, model_validator

from app.schemas.base import JsonModel
from app.schemas.profile import RequestId

MAX_ANSWER = 6000

# 按钮发送明确的动作。聊天输入发送 answer，后端再判断自然语言的意图。
ActionName = Literal[
    "answer",
    "submit",
    "previous",
    "rewrite",
    "reuse",
    "keep",
    "repeat",
    "clarify",
    "skip",
    "finish",
    "confirm",
    "cancel",
]


class Action(JsonModel):
    request_id: RequestId
    version: int = Field(ge=1)
    question_id: int = Field(ge=1, le=5)
    action: ActionName
    content: str = Field(default="", max_length=MAX_ANSWER)

    @model_validator(mode="after")
    def validate_content(self):
        if self.action == "answer" and not self.content.strip():
            raise ValueError("请输入回答。")
        if self.action not in {"answer", "submit"} and self.content:
            raise ValueError("此操作不接受回答内容。")
        return self
