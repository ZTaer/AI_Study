"""出题官只创作问题。题号、岗位和题型数量由程序确定。"""

from pydantic import ValidationError

from app.core.llm import Model
from app.prompts.question_prompt import QUESTION_PROMPT
from app.schemas.profile import Profile
from app.schemas.question import QuestionDraft, QuestionSet


async def generate_questions(model: Model, profile: dict) -> dict:
    profile = Profile.model_validate(profile).model_dump()
    instruction = QUESTION_PROMPT
    for attempt in range(2):
        try:
            draft = await model.structured(instruction, profile, QuestionDraft)
            questions = [{"question_id": i, **q} for i, q in enumerate(draft["questions"], 1)]
            return QuestionSet(job_intention=profile["job_intention"], questions=questions).model_dump()
        except ValidationError:
            # JSON 语法正确也可能出现题型不符或重复题，只自动重试一次。
            if attempt:
                raise
            instruction += (
                "\n重新检查题目是否重复，严格按专业技能、专业技能、项目经验、项目经验、场景应用排列。"
            )
    raise RuntimeError("题单校验失败")
