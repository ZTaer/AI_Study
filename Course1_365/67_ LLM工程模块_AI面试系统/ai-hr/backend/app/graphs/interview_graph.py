"""一次用户输入经过分类与规则处理。每轮只处理一个动作，不允许模型自行跳题。"""

from langgraph.config import get_stream_writer
from langgraph.graph import END, START, StateGraph

from app.agents.interviewer import classify
from app.core.llm import Model
from app.graphs.state import TurnState, current
from app.schemas.action import MAX_ANSWER


def feedback(notice="", *, speech="", show_question=False, **updates):
    # 清空上一轮的临时标记。没有提到的持久状态（例如本题草稿）由 LangGraph 保留。
    return {
        "notice": notice,
        "speech": speech,
        "show_question": show_question,
        "off_topic_count": 0,
        **updates,
    }


def advance(state: TurnState, action: str, parts: list[str]) -> dict:
    """只有正式提交、确认跳过、取消改答才能前进。所有修改先作用于副本。"""
    _, key = current(state)
    answers = dict(state["answers"])
    if action == "submit":
        if not parts:
            return feedback("还没有回答，先输入内容再提交。")
        # 改答时直接覆盖同一题号。换行拼接多段原文，绝不让模型重写回答。
        answers[key] = {"status": "answered", "answer": "\n".join(parts)}
        notice = f"第 {key} 题已提交，共 {len(parts)} 段。"
    elif action == "skip":
        answers[key] = {"status": "skipped", "answer": ""}
        notice = f"第 {key} 题已跳过，按 0 分计。"
    elif action == "keep" and key in answers:
        notice = f"已保留第 {key} 题的原记录。"
    else:
        return feedback("当前没有需要取消的改答。")

    drafts = dict(state["drafts"])
    drafts.pop(key, None)
    index = state["index"] + 1
    if index == len(state["questions"]["questions"]):
        # 末题后不再访问 questions[5]。保留最后一个合法下标，方便显示已完成的进度。
        return feedback(notice, phase="completed", answers=answers, drafts=drafts, confirm="")
    if str(index + 1) in drafts:
        notice += f" 已恢复第 {index + 1} 题的草稿。"
    first_view = index >= state["seen"]
    return feedback(
        notice,
        index=index,
        answers=answers,
        drafts=drafts,
        confirm="",
        # 跳过、取消改答和返回旧题只提示实际操作结果，无需再次请求模型。
        speech="transition" if first_view and action == "submit" else "",
        show_question=True,
        seen=max(state["seen"], index + 1),
    )


def apply_intent(state: TurnState) -> dict:
    item, key = current(state)
    drafts = dict(state["drafts"])
    parts = drafts.get(key, [])
    intent = state["intent"]
    if intent in {"answer", "supplement"}:
        text = state["command"]["content"]
        if parts and parts[-1] == text:
            return feedback("与上一段完全相同，未重复追加。可直接提交已有草稿。")
        parts = [*parts, text]
        if len("\n".join(parts)) > MAX_ANSWER:
            return feedback(f"本题累计超过 {MAX_ANSWER} 字，原草稿已保留，请精简后重发。")
        if state["command"]["action"] == "submit":
            # “提交本题”可以同时发送编辑框的最后一段，但只有判定为有效尝试才会提交。
            return advance(state, "submit", parts)
        drafts[key] = parts
        return feedback(speech="answer", drafts=drafts)
    if intent in {"submit", "keep"}:
        return advance(state, intent, parts)
    if intent == "previous":
        if state["index"] == 0:
            return feedback("已经是第一题了，当前草稿仍会保留。")
        return feedback(
            "已返回上一题。可直接重写或选择补充原答，提交前会保留原记录。",
            index=state["index"] - 1,
            show_question=True,
        )
    if intent == "reuse":
        old = state["answers"].get(key, {}).get("answer")
        if not old or parts:
            return feedback("请在改答草稿为空时补充原答。")
        drafts[key] = [old]
        return feedback("原答已复制到草稿，可以继续补充。", drafts=drafts)
    if intent == "rewrite":
        drafts.pop(key, None)
        return feedback("本题草稿已清空，请重新作答。", drafts=drafts)
    if intent == "off_topic":
        count = state["off_topic_count"] + 1
        hint = "请重新作答，或选择跳过本题。原草稿仍然保留。" if count >= 2 else ""
        return feedback(hint, speech="off_topic", off_topic_count=count)
    if intent == "clarify":
        return feedback(speech="clarify")
    if intent == "repeat":
        return feedback("这是当前问题，草稿保持不变。", show_question=True)
    if intent in {"finish", "skip"}:
        msg = (
            "确定跳过本题吗？本题将计 0 分。"
            if intent == "skip"
            else "确定提前结束吗？会保留记录，不生成评分。"
        )
        return feedback(msg, confirm=intent)
    if intent == "confirmed":
        if state["confirm"] == "skip":
            return advance(state, "skip", parts)
        return feedback("已提前结束，练习记录已保存。", confirm="", phase="ended_early")
    if intent == "cancel":
        return feedback("操作已取消，请继续当前题。", confirm="")
    tips = {
        "more": "请继续输入补充内容，草稿会按顺序合并。",
        "hint": "面试中不提供答案或评分提示，请根据自己的理解作答。",
        "rewrite_request": "如需清空当前草稿，请点击「重新回答」。",
        "await_confirmation": "请先确认或取消刚才的操作。",
    }
    return feedback(tips.get(intent, "没能确定你的意思，请换个说法或使用下方按钮。"))


def build_interview_graph(model: Model):
    async def recognize(state: TurnState):
        get_stream_writer()({"event": "status", "message": "正在处理你的回答"})
        return {"intent": await classify(state, model)}

    graph = StateGraph(TurnState)
    graph.add_node("recognize", recognize)
    graph.add_node("apply_intent", apply_intent)
    graph.add_edge(START, "recognize")
    graph.add_edge("recognize", "apply_intent")
    graph.add_edge("apply_intent", END)
    # 子图沿用父图的 SQLite 检查点。一轮出错时可以从未完成的节点继续。
    return graph.compile()
