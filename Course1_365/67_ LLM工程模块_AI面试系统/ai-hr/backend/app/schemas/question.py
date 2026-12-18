"""题单在模型生成后及跨模块传递时都要验证。"""

from typing import Literal

from pydantic import Field, model_validator

from app.schemas.base import JsonModel


class QuestionContent(JsonModel):
    category: Literal["专业技能", "项目经验", "场景应用"]
    question: str = Field(min_length=1, description="只写一个明确的面试问题")
    difficulty: Literal["基础", "中等", "进阶"]
    evaluation_points: list[str] = Field(min_length=2, max_length=4, description="面试时隐藏的考察点")

    @model_validator(mode="after")
    def check_text(self):
        if not self.question.strip() or not all(p.strip() for p in self.evaluation_points):
            raise ValueError("问题和每个考察点都必须有实际内容。")
        return self


class Question(QuestionContent):
    question_id: int


class QuestionSet(JsonModel):
    job_intention: str = Field(min_length=1)
    questions: list[Question] = Field(min_length=5, max_length=5)

    @model_validator(mode="after")
    def check_plan(self):
        # 不用题目文本作为主键。题号固定为 1～5，问答和评分都按题号关联。
        if [q.question_id for q in self.questions] != [1, 2, 3, 4, 5]:
            raise ValueError("题号必须按顺序从 1 排到 5，不能重复或跳号。")
        expected = ["专业技能", "专业技能", "项目经验", "项目经验", "场景应用"]
        if [q.category for q in self.questions] != expected:
            raise ValueError("请依次提供 2 道专业技能、2 道项目经验、1 道场景应用题。")
        if len({q.question.strip() for q in self.questions}) != 5:
            raise ValueError("题单中出现了重复问题。")
        return self


class QuestionDraft(JsonModel):
    questions: list[QuestionContent] = Field(min_length=5, max_length=5)
