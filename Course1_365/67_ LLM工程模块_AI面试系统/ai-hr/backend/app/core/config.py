"""只在服务启动时读取配置，避免把 API 密钥放进图状态、日志或浏览器。"""

import os
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import dotenv_values

ROOT = Path(__file__).resolve().parents[3]


@dataclass(frozen=True)
class Settings:
    data_dir: Path
    api_key: str = field(default="", repr=False)
    proxy: str | None = field(default=None, repr=False)
    model: str = "gpt-6-luna"

    @classmethod
    def read(cls):
        # 保留 Notebook 的本机代理设置。Compose 只把必要的环境变量注入后端。
        env = {**dotenv_values(ROOT / ".env", encoding="utf-8-sig"), **os.environ}
        proxy = env.get("OPENAI_PROXY") or None
        if env.get("AI_HR_IN_DOCKER") == "1":
            if env.get("AI_HR_DOCKER_PROXY"):
                proxy = env["AI_HR_DOCKER_PROXY"]
            elif proxy:
                parts = urlsplit(proxy)
                if parts.hostname in {"localhost", "127.0.0.1", "::1"}:
                    # 保留原有端口和可选用户信息，仅将回环主机名映射到宿主机。
                    credentials, sep, _ = parts.netloc.rpartition("@")
                    port = f":{parts.port}" if parts.port else ""
                    proxy = parts._replace(netloc=f"{credentials}{sep}host.docker.internal{port}").geturl()
        return cls(
            data_dir=Path(env.get("AI_HR_DATA_DIR") or ROOT / "data").resolve(),
            api_key=env.get("OPENAI_API_KEY") or "",
            proxy=proxy,
            model=env.get("AI_HR_MODEL") or "gpt-6-luna",
        )
