"""从 backend 目录运行此文件，启动本地开发服务。"""

import uvicorn

if __name__ == "__main__":
    # 热重载可能打断正在请求模型的任务，默认关闭。
    uvicorn.run("app.main:app", host="127.0.0.1", port=8000)
