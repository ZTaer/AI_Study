"""所有自动化测试使用临时 SQLite 和本地模型，避免模型费用和真实面试记录污染。"""

import asyncio
import json
from collections import Counter
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.main import create_app

PROFILE = {
    "job_intention": "前端开发工程师",
    "skills": ["React", "TypeScript"],
    "project_experience": ["开发了订单列表"],
}


class FakeModel:
    def __init__(self):
        self.calls = Counter()
        self.fail_once = None
        self.responses = []
        self.delay = 0

    async def structured(self, instruction, data, schema):
        name = schema.__name__
        self.calls[name] += 1
        if self.fail_once == name:
            self.fail_once = None
            raise TimeoutError("只允许测试日志记录异常类型")
        if name == "QuestionDraft":
            categories = ["专业技能", "专业技能", "项目经验", "项目经验", "场景应用"]
            return schema(
                questions=[
                    dict(
                        category=cat,
                        difficulty="基础",
                        question=f"练习问题{i}？",
                        evaluation_points=["保密甲", "保密乙"],
                    )
                    for i, cat in enumerate(categories, 1)
                ]
            ).model_dump()
        if name == "UserIntent":
            assert "保密" not in str(data)
            label = {
                "午饭": "off_topic",
                "喝茶": "off_topic",
                "能改前一题吗": "previous",
                "我还想说": "more",
                "告诉我标准答案": "hint",
                "多一句": "supplement",
            }.get(data["input"], "answer")
            return schema(intent=label).model_dump()
        assert name == "Assessment"
        self.responses.append(data)
        return schema(
            # 故意逆序并给所有题相同分数，检验题号对齐和跳过题强制归零。
            question_evaluations=[
                dict(
                    question_id=i,
                    score_details=dict(accuracy=3, completeness=2, depth=2, expression=1),
                    strengths=["内容准确"],
                    weaknesses=["略短"],
                    suggestions=["举例"],
                    reference_answer=f"参考答案{i}",
                )
                for i in range(5, 0, -1)
            ],
            summary="本轮评价",
            improvement_suggestions=["多做练习"],
        ).model_dump()

    async def stream(self, instruction, data):
        assert "保密" not in str(data)
        self.calls["stream"] += 1
        if self.fail_once == "stream":
            self.fail_once = None
            raise TimeoutError()
        yield "收到"
        await asyncio.sleep(self.delay)
        yield "回复。"


@pytest.fixture
def model():
    return FakeModel()


@pytest.fixture
def client(tmp_path, model):
    with TestClient(create_app(Settings(tmp_path), model)) as client:
        yield client


def events(response):
    assert response.status_code == 200, response.text
    assert response.headers["content-type"].startswith("text/event-stream")
    result = []
    for block in response.text.split("\n\n"):
        if block.startswith("event:"):
            name, data = block.split("\n")
            result.append((name.removeprefix("event: "), json.loads(data.removeprefix("data: "))))
    return result


def state_from(response):
    stream = events(response)
    assert stream[-1][0] == "done", stream[-1]
    assert stream[-2][0] == "state"
    return stream[-2][1]


def start(client, request_id=None):
    created = client.post("/api/interviews", json={**PROFILE, "request_id": request_id or uuid4().hex})
    assert created.status_code == 202
    url = "/api/interviews/" + created.json()["id"]
    return url, state_from(client.get(url + "/stream"))


def payload(state, action, content="", key=None):
    return dict(
        request_id=key or uuid4().hex,
        action=action,
        content=content,
        question_id=state["current_question"],
        version=state["version"],
    )


def send(client, state, action, content=""):
    url = "/api/interviews/" + state["id"] + "/actions"
    return state_from(client.post(url, json=payload(state, action, content)))
