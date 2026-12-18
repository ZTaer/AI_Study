"""只有完整五题的正式记录才能进入评分图。"""

from typing import Literal

from pydantic import Field, model_validator

from app.schemas.base import JsonModel
from app.schemas.question import Question, QuestionSet


class AnsweredQuestion(Question):
    # 与第 2 本保持一致。默认值仅用于读取旧版记录，绝不改写 answer 的内容。
    answer: str
    status: Literal["answered", "skipped"] = "answered"

    @model_validator(mode="after")
    def check_answer(self):
        # 跳过题只允许空字符串。若同时存在文字和跳过标记，不能静默丢弃原文。
        if self.status == "skipped" and self.answer != "":
            raise ValueError("跳过的题目必须保留空字符串作为回答。")
        if self.status == "answered" and not self.answer.strip():
            raise ValueError("已回答的题目必须有内容，主动跳过请标记为 skipped。")
        return self


class Interview(JsonModel):
    job_intention: str
    status: Literal["completed"]
    interviews: list[AnsweredQuestion] = Field(min_length=5, max_length=5)

    @model_validator(mode="before")
    @classmethod
    def reject_early_end(cls, data):
        # 先检查会话状态。提前结束可能只做了两题，先解释原因比单报题数不符更清楚。
        if isinstance(data, dict) and data.get("status") == "ended_early":
            raise ValueError("本场面试已提前结束，仅保留问答记录，不评分或生成参考答案。")
        return data

    @model_validator(mode="after")
    def check_completed(self):
        # 还原出题官的原始题单时，同时去掉两个单题字段，以便按原规则检查题号和题型。
        items = [row.model_dump(exclude={"answer", "status"}) for row in self.interviews]
        QuestionSet(job_intention=self.job_intention, questions=items)
        return self


class UserIntent(JsonModel):
    # 模型只做分类，无权提交、清除已有答案或直接结束面试。
    intent: Literal[
        "answer",
        "supplement",
        "off_topic",
        "previous",
        "more",
        "repeat",
        "clarify",
        "skip",
        "finish",
        "hint",
        "rewrite_request",
        "unknown",
    ]
