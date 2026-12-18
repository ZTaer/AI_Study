"""本地单用户应用。可在测试时传入独立的目录与模型实现。"""

from contextlib import asynccontextmanager
from urllib.parse import urlsplit

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api import interviews, reports
from app.core.config import Settings
from app.core.llm import LunaModel, Model
from app.database.checkpointer import checkpoint_db
from app.database.connection import business_db
from app.services.interview_service import InterviewService


def create_app(settings: Settings | None = None, model: Model | None = None) -> FastAPI:
    @asynccontextmanager
    async def lifespan(app: FastAPI):
        config = settings or Settings.read()
        config.data_dir.mkdir(exist_ok=True, parents=True)
        client = model if model is not None else LunaModel(config)
        async with business_db(config.data_dir) as sessions, checkpoint_db(config.data_dir) as saver:
            service = InterviewService(sessions, saver, client)
            app.state.service = service
            await service.startup()
            try:
                yield
            finally:
                await service.shutdown()

    app = FastAPI(
        title="AI 面试室",
        description="个人模拟面试。创建后订阅 stream，每次提交 actions 时携带最新题号、版本号和独立请求编号。",
        version="1.0",
        lifespan=lifespan,
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
    )

    @app.middleware("http")
    async def same_origin(request: Request, call_next):
        # 免登录仅适用于个人本机。拒绝其他网站发起的跨源浏览器写操作。
        origin = request.headers.get("origin")
        if request.method not in {"GET", "HEAD"} and origin:
            if urlsplit(origin).netloc != request.headers.get("host"):
                return JSONResponse({"detail": "不接受来自其他站点的操作。"}, status_code=403)
        response = await call_next(request)
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.exception_handler(RequestValidationError)
    async def invalid_input(_request, exc):
        # 避免默认错误信息回显简历正文。
        field = exc.errors()[0].get("loc", ["body"])[-1]
        return JSONResponse(status_code=422, content={"detail": f"请检查提交内容或字段长度（{field}）。"})

    @app.get("/api/health")
    async def health(request: Request):
        async with request.app.state.service.sessions() as db:
            await db.execute(text("SELECT 1"))
        return {"ok": True}

    app.include_router(interviews.router)
    app.include_router(reports.router)
    return app


app = create_app()
