"""用于列表、会话和报告的业务表。LangGraph 检查点在另一份 SQLite 中独立管理。"""

from datetime import UTC, datetime

from sqlalchemy import JSON, ForeignKey, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


def now() -> str:
    # 存 UTC，页面按使用者所在地时间格式化，避免宿主机和容器时区不同。
    return datetime.now(UTC).isoformat(timespec="milliseconds")


class Base(DeclarativeBase):
    pass


class SessionRow(Base):
    __tablename__ = "interviews"

    # id 同时也是 thread_id，整场面试和重试过程始终使用同一个标识。
    id: Mapped[str] = mapped_column(primary_key=True)
    create_request: Mapped[str] = mapped_column(unique=True)
    version: Mapped[int] = mapped_column(default=0)
    status: Mapped[str]
    profile: Mapped[dict] = mapped_column(JSON)
    questions: Mapped[dict | None] = mapped_column(JSON)
    interview: Mapped[dict | None] = mapped_column(JSON)
    # 页面所需的当前题、已答状态及草稿。API 只发送这个白名单视图，不发送完整题单。
    view: Mapped[dict] = mapped_column(JSON, default=dict)
    # 在图启动前持久化待执行的动作；图成功暂停或结束后和消息一并提交。
    pending: Mapped[dict | None] = mapped_column(JSON(none_as_null=True))
    error: Mapped[str | None]
    overall_score: Mapped[float | None]
    grade: Mapped[str | None]
    created_at: Mapped[str] = mapped_column(default=now)
    updated_at: Mapped[str] = mapped_column(default=now, index=True)
    finished_at: Mapped[str | None]


class Message(Base):
    __tablename__ = "messages"
    __table_args__ = (UniqueConstraint("interview_id", "request_id", "role"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    interview_id: Mapped[str] = mapped_column(ForeignKey("interviews.id", ondelete="CASCADE"), index=True)
    request_id: Mapped[str]
    question_id: Mapped[int]
    role: Mapped[str]  # user / assistant
    content: Mapped[str] = mapped_column(Text)
    # 保存确实向用户展示的题干。意图标签仅供服务端审查，不能用它代替用户输入。
    question: Mapped[str | None] = mapped_column(Text)
    intent: Mapped[str]
    created_at: Mapped[str] = mapped_column(default=now)


class Report(Base):
    __tablename__ = "reports"

    interview_id: Mapped[str] = mapped_column(
        ForeignKey("interviews.id", ondelete="CASCADE"), primary_key=True
    )
    evaluation: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[str] = mapped_column(default=now)
