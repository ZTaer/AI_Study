"""模型提出分项评价，由 Python 应用计分规则。"""

from app.prompts.evaluation_prompt import EVALUATOR_PROMPT
from app.schemas.evaluation import Assessment
from app.schemas.interview import Interview


async def assess(model, record: dict) -> dict:
    payload = Interview.model_validate(record).model_dump(mode="json")
    return await model.structured(EVALUATOR_PROMPT, payload, Assessment)


def grade_for(score):
    # 从高到低比较边界。综合分有小数，5.8 不能提前四舍五入成 6。
    if not 0 <= score <= 10:
        raise ValueError("分数必须在 0～10 分之间。")
    if score >= 9:
        return "完美"
    if score >= 7:
        return "优秀"
    if score >= 6:
        return "及格"
    return "不及格"


def calculate_scores(state):
    assessment = state["assessment"]
    # 只有面试记录能证明用户是否主动跳过。题号是关联两份 JSON 的键，
    # 即使模型返回顺序改变，也能找到这一题真实的作答状态。
    rows = {row["question_id"]: row for row in state["interview"]["interviews"]}
    items = []
    for review in sorted(assessment["question_evaluations"], key=lambda item: item["question_id"]):
        row = rows[review["question_id"]]
        status = row.get("status", "answered")  # 兼容旧版没有单题状态的记录
        if status == "skipped":
            # 即使模型误给分，也要保证分项、题分和综合分一致。拷贝字典，保留参考答案，
            # 避免在 LangGraph 节点中直接改动上一节点的输出。
            review = {
                **review,
                "score_details": {"accuracy": 0, "completeness": 0, "depth": 0, "expression": 0},
                "strengths": [],
                "weaknesses": ["本题主动跳过，没有可供评价的作答内容。"],
            }
        score = sum(review["score_details"].values())
        items.append({**review, "status": status, "score": score})

    # 每题权重相同。五个整数得分的平均值以 0.2 为步长，保留一位即可。
    overall = round(sum(item["score"] for item in items) / len(items), 1)
    return {
        "evaluation": {
            "overall_score": overall,
            "grade": grade_for(overall),
            "question_evaluations": items,
            "summary": assessment["summary"],
            "improvement_suggestions": assessment["improvement_suggestions"],
        }
    }
