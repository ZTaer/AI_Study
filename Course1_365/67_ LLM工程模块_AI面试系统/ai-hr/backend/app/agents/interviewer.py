"""面试官。模型只负责理解来意和公开表达，业务操作由可测试的 Python 规则控制。"""

from langgraph.config import get_stream_writer

from app.agents.commands import COMMAND_LOOKUP
from app.core.llm import Model
from app.graphs.state import TurnState, current
from app.prompts.intent_prompt import INTENT_PROMPT
from app.prompts.interview_prompt import SPEECH
from app.schemas.interview import UserIntent


async def classify(state: TurnState, model: Model) -> str:
    command = state["command"]
    action = command["action"]
    text = command.get("content", "").strip().rstrip("。！？!?").strip()
    # 处于确认状态时，不能误把用户发来的其他话当成新的答案。
    if state["confirm"]:
        expected = {"skip": "确认跳过", "finish": "确认结束"}[state["confirm"]]
        if action == "confirm" or text == expected:
            return "confirmed"
        if action == "cancel" or text in {"取消", "继续作答", "继续面试", "取消结束", "取消跳过"}:
            return "cancel"
        return "await_confirmation"
    # 按钮有明确语义。提交时若编辑框还有未发送的内容，也先检查这一段是否跑题。
    if action not in {"answer", "submit"} or (action == "submit" and not text):
        return action
    if text in COMMAND_LOOKUP:
        return COMMAND_LOOKUP[text]

    item, key = current(state)
    data = {
        "question": item["question"],
        "draft": state["drafts"].get(key, []),
        "input": command["content"],
    }
    outcome = await model.structured(INTENT_PROMPT, data, UserIntent)
    return UserIntent.model_validate(outcome).intent


def speech_data(state: TurnState) -> dict:
    # 不发送下一题、隐藏考察点或原始聊天历史。跑题时也不会把闲聊内容交给话术生成模型。
    item, key = current(state)
    match state["speech"]:
        case "welcome":
            return {"岗位": state["questions"]["job_intention"], "题数": 5}
        case "transition":
            n, category = item["question_id"], item["category"]
            return {
                "候选转场语": [
                    f"接下来是第 {n} 题，考查{category}。",
                    f"我们继续看第 {n} 题。",
                    f"下面是一道{category}题。",
                ]
            }
        case "clarify":
            return {"原题": item["question"]}
        case "answer":
            return {"当前题号": item["question_id"], "已保存段数": len(state["drafts"][key])}
        case _:
            return {"当前题号": item["question_id"], "连续跑题次数": state["off_topic_count"]}


async def transition(state: TurnState, model: Model) -> dict:
    """先校验再发送。模型可以挑选转场语，不能在固定题单中额外插入追问。"""
    emit = get_stream_writer()
    data = speech_data(state)
    choices = data["候选转场语"]
    notice = state["notice"] + "\n"
    emit({"event": "delta", "content": notice})
    text = ""
    async for part in model.stream(SPEECH["transition"], data):
        # 只要已收文本仍是某句合法转场语的前缀，就可以立即把这块内容推给前端。
        # 不能等全部输出后再检查，否则浏览器可能早已展示了多余的题目。
        candidate = text + part
        compatible = [line for line in choices if line.startswith(candidate)]
        if not compatible:
            break
        choices, text = compatible, candidate
        emit({"event": "delta", "content": part})
    if text not in choices:
        # 输出偏离或提前截断时，从相同前缀补齐一句合法转场语，保持流与聊天记录一致。
        emit({"event": "delta", "content": choices[0][len(text) :]})
        text = choices[0]
    return {"reply": notice + text}


async def speak(state: TurnState, model: Model) -> dict:
    """仅在这个节点转发模型的自然语言增量。先保存作答状态，再生成确认话术。"""
    emit = get_stream_writer()
    kind = state["speech"]
    notice = state["notice"]
    if not kind:
        # 确认、取消和错误提示无须每次都请求大模型。
        if notice:
            emit({"event": "delta", "content": notice})
        return {"reply": notice}

    emit({"event": "status", "message": "面试官正在回复"})
    if kind == "transition":
        return await transition(state, model)
    text = ""
    async for part in model.stream(SPEECH[kind], speech_data(state)):
        text += part
        emit({"event": "delta", "content": part})
    if not text.strip():
        raise ValueError("模型返回了空的面试话术。")
    if notice:
        emit({"event": "delta", "content": "\n" + notice})
        text += "\n" + notice
    return {"reply": text.strip()}
