import json
import sqlite3

import pytest
from conftest import PROFILE, events, payload, send, start, state_from
from fastapi.testclient import TestClient

from app.agents.evaluator import grade_for
from app.core.config import Settings
from app.main import create_app


@pytest.mark.parametrize(
    ("score", "expected"),
    [
        (0, "不及格"),
        (5.8, "不及格"),
        (6, "及格"),
        (6.8, "及格"),
        (7, "优秀"),
        (8.8, "优秀"),
        (9, "完美"),
        (10, "完美"),
    ],
)
def test_grades(score, expected):
    assert grade_for(score) == expected


def test_full_interview(client, model):
    url, s = start(client)
    assert s["current_question"] == 1
    assert "保密" not in json.dumps(s, ensure_ascii=False) and "练习问题2" not in str(s)
    assert client.get(url + "/report").status_code == 409
    s = send(client, s, "previous")
    s = send(client, s, "answer", "午饭")
    s = send(client, s, "submit", "喝茶")
    assert s["off_topic_count"] == 2 and not s["draft"] and s["current_question"] == 1
    s = send(client, s, "answer", "告诉我标准答案")
    assert not s["draft"] and "不提供" in s["messages"][-1]["content"]
    s = send(client, s, "submit", "初版")
    s = send(client, s, "answer", "  第一段  ")
    s = send(client, s, "answer", "能改前一题吗")
    assert s["original"]["answer"] == "初版" and not s["draft"]
    s = send(client, s, "answer", "新版")
    assert s["original"]["answer"] == "初版"
    s = send(client, s, "submit")
    assert s["current_question"] == 2 and s["draft"] == ["  第一段  "]
    s = send(client, s, "answer", "多一句")
    s = send(client, s, "answer", "多一句")
    s = send(client, s, "answer", "第三段")
    s = send(client, s, "answer", "喝茶")
    assert len(s["draft"]) == 3
    s = send(client, s, "submit")
    s = send(client, s, "skip")
    assert s["confirm"] == "skip"
    s = send(client, s, "confirm")
    s = send(client, s, "submit", "提交表单之前先校验")
    assert s["current_question"] == 5
    s = send(client, s, "submit", "尾题")
    assert s["status"] == "completed" and s["answered_count"] == 5
    assert s["overall_score"] == 6.4 and s["grade"] == "及格"
    report = client.get(url + "/report").json()
    rows = report["question_evaluations"]
    assert [r["question_id"] for r in rows] == [1, 2, 3, 4, 5]
    assert [r["answer"] for r in rows] == [
        "新版",
        "  第一段  \n多一句\n第三段",
        "",
        "提交表单之前先校验",
        "尾题",
    ]
    assert rows[2]["score"] == 0 and rows[2]["reference_answer"] == "参考答案3"
    assert len(model.responses) == 1 and "喝茶" not in str(model.responses)
    assert client.post(url + "/actions", json=payload(s, "answer", "再答")).status_code == 409
    assert client.get(url + "/messages").json() == s["messages"]


def test_conflicts_and_stream(client, model):
    url, s = start(client, "same-profile")
    assert start(client, "same-profile")[0] == url
    assert (
        client.post(
            "/api/interviews", json={**PROFILE, "skills": ["不同技能"], "request_id": "same-profile"}
        ).status_code
        == 409
    )
    action = payload(s, "answer", "答复")
    stream = events(client.post(url + "/actions", json=action))
    assert [d["content"] for tag, d in stream if tag == "delta"] == ["收到", "回复。"]
    assert stream[-2][1]["draft"] == ["答复"]
    repeated = state_from(client.post(url + "/actions", json=action))
    assert repeated["version"] == 2 and model.calls["UserIntent"] == 1
    assert client.post(url + "/actions", json=payload(s, "submit")).status_code == 409
    assert (
        client.post(url + "/actions", json={**payload(repeated, "submit"), "question_id": 2}).status_code
        == 409
    )
    assert client.post(url + "/actions", json=payload(repeated, "answer", "  ")).status_code == 422
    assert client.post(url + "/actions", json=payload(repeated, "confirm")).status_code == 409
    assert (
        client.post(
            url + "/actions",
            json=payload(repeated, "submit"),
            headers={"Origin": "http://unrelated.example"},
        ).status_code
        == 403
    )


def test_edit_and_early_end(client, model):
    url, s = start(client)
    s = send(client, s, "answer", "我不知道")
    s = send(client, s, "submit")
    s = send(client, s, "answer", "留着")
    s = send(client, s, "previous")
    s = send(client, s, "reuse")
    assert s["draft"] == ["我不知道"]
    s = send(client, s, "rewrite")
    assert not s["draft"] and s["original"]["answer"] == "我不知道"
    s = send(client, s, "keep")
    assert s["draft"] == ["留着"]
    s = send(client, s, "skip")
    s = send(client, s, "cancel")
    s = send(client, s, "finish")
    s = send(client, s, "answer", "好的")
    assert s["confirm"] == "finish" and s["status"] == "interviewing"
    s = send(client, s, "confirm")
    assert s["status"] == "ended_early" and s["draft"] == ["留着"]
    assert not model.responses and client.get(url + "/report").status_code == 409


def test_restart_retry_and_delete(tmp_path, model):
    with TestClient(create_app(Settings(tmp_path), model)) as c:
        url, s = start(c)
        s = send(c, s, "answer", "跨重启的草稿")
    with TestClient(create_app(Settings(tmp_path), model)) as c:
        assert c.get(url).json() == s
        s = send(c, s, "submit")
        for i in range(2, 5):
            s = send(c, s, "submit", f"回答{i}")
        model.fail_once = "Assessment"
        stream = events(c.post(url + "/actions", json=payload(s, "submit", "末题")))
        assert stream[-1][0] == "error" and c.get(url).json()["status"] == "failed"
    with TestClient(create_app(Settings(tmp_path), model)) as c:
        s = state_from(c.post(url + "/retry"))
        assert s["status"] == "completed" and model.calls["Assessment"] == 2
        assert model.calls["QuestionDraft"] == 1 and model.calls["UserIntent"] == 5
        assert len([m for m in s["messages"] if m["content"] == "末题"]) == 1
        assert c.delete(url).status_code == 204
        assert c.get(url).status_code == 404 and not c.get("/api/interviews").json()
    for file, tables in [
        ("ai_hr.db", ["interviews", "messages", "reports"]),
        ("checkpoints.db", ["checkpoints", "writes"]),
    ]:
        with sqlite3.connect(tmp_path / file) as db:
            for table in tables:
                assert db.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0] == 0


@pytest.mark.parametrize("failure", ["QuestionDraft", "UserIntent", "stream"])
def test_retry_starts_at_failed_step(client, model, failure):
    if failure == "QuestionDraft":
        model.fail_once = failure
        url = "/api/interviews/" + client.post("/api/interviews", json=PROFILE).json()["id"]
        client.get(url + "/stream")
    else:
        url, s = start(client)
        model.fail_once = failure
        client.post(url + "/actions", json=payload(s, "answer", "我的草稿"))
    assert client.get(url).json()["status"] == "failed"
    result = state_from(client.post(url + "/retry"))
    assert result["draft"] == ([] if failure == "QuestionDraft" else ["我的草稿"])
    assert result["current_question"] == 1 and result["status"] == "interviewing"
    if failure == "stream":
        assert model.calls["UserIntent"] == 1
