from typing import Annotated
from uuid import uuid4

from pydantic import Field, StringConstraints

from app.schemas.base import JsonModel

Skill = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=60)]
Project = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=1800)]
RequestId = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,80}$")]


class Profile(JsonModel):
    job_intention: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
    skills: list[Skill] = Field(min_length=1, max_length=25)
    project_experience: list[Project] = Field(min_length=1, max_length=8)


class CreateInterview(Profile):
    # 创建时也允许客户端携带幂等键，防止网络超时后的重试创建重复面试。
    request_id: RequestId = Field(default_factory=lambda: uuid4().hex)
