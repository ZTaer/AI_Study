# 只复制 Python 依赖和业务代码，镜像不包含 .env、Notebook 或面试数据。
FROM python:3.14-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_DISABLE_PIP_VERSION_CHECK=1
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
# 生产进程只在容器内监听，外部流量由 Nginx 转发。
# 每场请求的事件流由同一服务进程管理，单用户版使用一个 worker。
EXPOSE 8000
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--timeout-graceful-shutdown", "15"]
