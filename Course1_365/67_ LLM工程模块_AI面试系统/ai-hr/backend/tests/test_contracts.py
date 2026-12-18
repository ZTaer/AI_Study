"""围绕三个 AI 的 JSON 边界做反例测试，避免格式看似正确但内容不合规。"""

import json

import pytest
from conftest import PROFILE, payload, send, start
from pydantic import ValidationError

from app.agents.question_generator import generate_questions
from app.schemas.evaluation import Assessment, ScoreDetails
from app.schemas.question import QuestionDraft


@pytest.mark.parametrize("bad", ["wrong_order", "duplicate", "blank"])
async def test_retry_invalid_question_set(model, bad):
    structured = model.structured
    attempts = []

    async def broken_once(instruction, profile, schema):
        items = await structured(instruction, profile, schema)
        attempts.append(instruction)
        if len(attempts) == 1:
            questions = items["questions"]
            if bad == "wrong_order":
                questions[0], questions[4] = questions[4], questions[0]
            elif bad == "duplicate":
                questions[1]["question"] = questions[0]["question"]
            else:
                questions[1]["evaluation_points"][0] = " "
        return items

    model.structured = broken_once
    paper = await generate_questions(model, PROFILE)
    assert len(attempts) == 2
    assert [q["question_id"] for q in paper["questions"]] == list(range(1, 6))


async def test_validate_scoring_contract(model):
    draft = await model.structured("", {}, QuestionDraft)
    assert len(draft["questions"]) == 5
    raw = await model.structured("", {}, Assessment)
    rows = raw["question_evaluations"]
    rows[0]["question_id"] = rows[1]["question_id"]
    with pytest.raises(ValidationError):
        Assessment.model_validate(raw)
    rows[0]["question_id"] = 5
    rows[1]["reference_answer"] = " "
    with pytest.raises(ValidationError):
        Assessment.model_validate(raw)


@pytest.mark.parametrize(
    "invalid",
    [{"accuracy": 5}, {"completeness": -1}, {"depth": 2.5}, {"expression": "1"}, {"grade": "完美"}],
)
def test_reject_invalid_subscores(invalid):
    with pytest.raises(ValidationError):
        ScoreDetails.model_validate(
            {"accuracy": 4, "completeness": 3, "depth": 2, "expression": 1, **invalid}
        )


def test_do_not_leak_profile_or_hidden_fields(client, model):
    # 资料不合法时不触发出题，响应中也不回显整份输入。
    bad = {**PROFILE, "project_experience": ["不应回显的私有材料"], "skills": []}
    error = client.post("/api/interviews", json=bad)
    assert error.status_code == 422 and "不应回显" not in error.text and not model.calls
    url, s = start(client)
    for command in ("解释题意", "重复问题", "等一下", "上一题"):
        s = send(client, s, "answer", command)
        assert not s["draft"] and s["current_question"] == 1
        assert all(
            word not in str(s) for word in ("evaluation_points", "reference_answer", "练习问题2", "保密")
        )
    assert client.get(url + "/report").status_code == 409
    assert model.calls["UserIntent"] == 0
    assert (
        client.post(url + "/actions", json={**payload(s, "answer", "文字"), "grade": "完美"}).status_code
        == 422
    )
    assert client.get(url).json() == s


def test_multi_part_size_limit_and_submission(client):
    url, s = start(client)
    first = "前" * 5998
    s = send(client, s, "answer", first)
    s = send(client, s, "answer", "超过上限")
    assert s["draft"] == [first] and "超过" in s["messages"][-1]["content"]
    # 两段原文之间会多出一个换行，因此还可以再接收一个字。
    s = send(client, s, "answer", "端")
    s = send(client, s, "answer", "提交本题")
    assert s["current_question"] == 2 and s["answered_count"] == 1
    s = send(client, s, "previous")
    assert s["original"]["answer"] == first + "\n端"
    assert client.post(url + "/actions", json=payload(s, "answer", "界" * 6001)).status_code == 422


def test_api_documentation_agrees_with_stream(client):
    document = client.get("/api/openapi.json").json()
    for method, suffix in [("get", "stream"), ("post", "actions"), ("post", "retry")]:
        op = document["paths"]["/api/interviews/{sid}/" + suffix][method]
        assert "text/event-stream" in op["responses"]["200"]["content"]
    assert "OPENAI_API_KEY" not in json.dumps(document)
