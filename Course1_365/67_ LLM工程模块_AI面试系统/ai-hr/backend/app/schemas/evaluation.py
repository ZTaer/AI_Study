"""题号、分项上下限、参考答案由服务器校验。"""

from pydantic import Field, model_validator

from app.schemas.base import JsonModel


class ScoreDetails(JsonModel):
    # 四个分项只接受整数，超出范围或缺字段会被 Pydantic 拦截。
    accuracy: int = Field(ge=0, le=4, description="岗位相关知识和判断的正确性")
    completeness: int = Field(ge=0, le=3, description="回答完整性")
    depth: int = Field(ge=0, le=2, description="理解和实践深度")
    expression: int = Field(ge=0, le=1, description="逻辑表达")


class Review(JsonModel):
    question_id: int
    score_details: ScoreDetails
    strengths: list[str]
    weaknesses: list[str]
    suggestions: list[str]
    reference_answer: str = Field(min_length=1, description="仅供面试结束后复习的参考答案")


class Assessment(JsonModel):
    question_evaluations: list[Review] = Field(min_length=5, max_length=5)
    summary: str = Field(min_length=1)
    improvement_suggestions: list[str] = Field(min_length=1)

    @model_validator(mode="after")
    def check_reviews(self):
        # 允许模型以不同顺序返回结果，禁止缺题、重复题号和空参考答案。
        if sorted(item.question_id for item in self.question_evaluations) != [1, 2, 3, 4, 5]:
            raise ValueError("评分必须一一对应题号 1～5。")
        if not all(item.reference_answer.strip() for item in self.question_evaluations):
            raise ValueError("每题都需要参考答案。")
        return self
