"""完整工作流。只有 wait 节点中断，确保中断前不重复调模型或写聊天消息。"""

from langgraph.config import get_stream_writer
from langgraph.graph import END, START, StateGraph
from langgraph.types import interrupt

from app.agents.evaluator import assess, calculate_scores
from app.agents.interviewer import speak
from app.agents.question_generator import generate_questions
from app.core.llm import Model
from app.graphs.interview_graph import build_interview_graph
from app.graphs.state import WorkflowState, current
from app.schemas.interview import Interview


def wait_for_action(state: WorkflowState):
    # 消费请求时单独保存 command。即使更新草稿后进程中断，重试也可核对 request_id。
    item, _ = current(state)
    command = interrupt({"question_id": item["question_id"]})
    return {"command": command}


def finish(state: WorkflowState):
    # 只按固定题单顺序提取最终答案，聊天中出现过的闲聊、操作命令和旧答一律不参与评分。
    paper = state["questions"]
    rows = [
        {**item, **state["answers"][str(item["question_id"])]}
        for item in paper["questions"]
        if str(item["question_id"]) in state["answers"]
    ]
    record = {"job_intention": paper["job_intention"], "status": state["phase"], "interviews": rows}
    if record["status"] == "completed":
        record = Interview.model_validate(record).model_dump()
    else:
        record["drafts"] = state["drafts"]
        record["current_question_id"] = current(state)[0]["question_id"]
    return {"interview": record}


def build_workflow(model: Model, checkpointer):
    async def generate(state: WorkflowState):
        get_stream_writer()({"event": "status", "message": "正在根据技能和项目经历生成 5 道题"})
        return {
            "questions": await generate_questions(model, state["profile"]),
            "index": 0,
            "seen": 1,
            "answers": {},
            "drafts": {},
            "phase": "running",
            "confirm": "",
            "off_topic_count": 0,
            "intent": "start",
            "speech": "welcome",
            "notice": "可分段发送，答完每题请点「提交本题」。",
            "show_question": True,
        }

    async def reply(state: WorkflowState):
        return await speak(state, model)

    async def evaluate(state: WorkflowState):
        get_stream_writer()(
            {"event": "status", "message": "正在逐题评分并生成参考答案", "phase": "evaluating"}
        )
        return {"assessment": await assess(model, state["interview"])}

    builder = StateGraph(WorkflowState)
    builder.add_node("generate", generate)
    builder.add_node("reply", reply)
    builder.add_node("wait", wait_for_action)
    builder.add_node("interviewer", build_interview_graph(model))
    builder.add_node("finish", finish)
    builder.add_node("evaluate", evaluate)
    builder.add_node("calculate_scores", calculate_scores)
    builder.add_edge(START, "generate")
    builder.add_edge("generate", "reply")
    builder.add_conditional_edges(
        "reply", lambda s: s["phase"] == "running", {True: "wait", False: "finish"}
    )
    builder.add_edge("wait", "interviewer")
    builder.add_edge("interviewer", "reply")
    # 提前结束直接到 END，不调用评分官，也不会产生参考答案。
    builder.add_conditional_edges(
        "finish", lambda s: s["phase"] == "completed", {True: "evaluate", False: END}
    )
    builder.add_edge("evaluate", "calculate_scores")
    builder.add_edge("calculate_scores", END)
    return builder.compile(checkpointer=checkpointer)
