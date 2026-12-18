"""State 中只放可序列化的业务值。模型、连接、SSE 订阅者都不进检查点。"""

from typing import TypedDict


class TurnState(TypedDict, total=False):
    questions: dict  # 完整题单，包含私有考察点
    index: int  # 当前下标，可回退，与已答题数分开
    seen: int  # 已经展示过几道题，避免改答时重复开场
    answers: dict[str, dict]  # 按题号存放正式记录
    drafts: dict[str, list[str]]  # 按题号存放未提交的原文片段
    phase: str  # running / completed / ended_early
    confirm: str  # 待确认的 skip / finish，或空字符串
    off_topic_count: int
    command: dict  # 本轮请求含 request_id，供重试判断是否已经消费
    intent: str  # 私有分类结果
    speech: str  # 本轮需要的公开话术类型
    notice: str  # 本地规则生成的操作提示
    show_question: bool  # 此轮是否应在对话记录中附上原题


class WorkflowState(TurnState, total=False):
    profile: dict
    reply: str  # 已完整生成的面试官消息
    interview: dict  # 原题 + 最终作答
    assessment: dict  # 模型返回的分项和建议
    evaluation: dict  # 计算完成的最终报告


def current(state: TurnState) -> tuple[dict, str]:
    """题号使用字符串键，经过 SQLite/JSON 往返后仍然可以原样查找。"""
    item = state["questions"]["questions"][state["index"]]
    return item, str(item["question_id"])
