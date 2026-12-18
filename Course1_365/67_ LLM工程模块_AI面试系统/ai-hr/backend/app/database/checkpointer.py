"""异步版 SQLite 检查点，与 Notebook 中 InMemorySaver 的区别在于进程退出后仍可恢复。"""

from contextlib import asynccontextmanager
from pathlib import Path

from langgraph.checkpoint.sqlite.aio import AsyncSqliteSaver


@asynccontextmanager
async def checkpoint_db(folder: Path):
    async with AsyncSqliteSaver.from_conn_string(str(folder / "checkpoints.db")) as saver:
        await saver.setup()
        yield saver
