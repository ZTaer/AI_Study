# AI 面试室

一个在本机运行的中文模拟面试应用。选择求职意向，填写擅长技能与项目经历，GPT-6 Luna 会准备 5 道题。面试中可以分段回答、解释题意或回到上一题改答。全部完成后可查看成绩、逐题反馈、参考答案和下一步练习建议。

- [打开首页](http://127.0.0.1:8080/) · [新建模拟面试](http://127.0.0.1:8080/new) · [历史记录](http://127.0.0.1:8080/history)
- [交互式接口文档](http://127.0.0.1:8080/api/docs) · [健康检查](http://127.0.0.1:8080/api/health) · [工作流与接口说明](docs/workflow.md)

## 用 Docker Compose 启动

1. 启动 Docker Desktop 的 Linux 容器环境，在本文件所在的 `ai-hr` 目录打开 PowerShell。
2. 首次使用时，若已有 Notebook 使用的 `.env`，直接复用。新目录可以运行下面的命令，再用编辑器在 `.env` 中填写有权调用模型的 `OPENAI_API_KEY`。密钥只交给后端。
3. 执行构建并等待两个容器都变为 `healthy`。

```powershell
if (-not (Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
```

```powershell
docker compose config -q
docker compose up -d --build --wait
docker compose ps
```

打开 [http://127.0.0.1:8080/](http://127.0.0.1:8080/)。无需注册，也无需另外安装 Python、Node.js、SQLite 或 Jupyter。调用远程模型需联网，可能产生模型费用。健康检查验证应用与数据库的连通性，模型权限在首次实际出题时验证。

| 操作 | 项目根目录下的命令 |
| --- | --- |
| 查看最近的后端日志 | `docker compose logs --tail 50 backend` |
| 代码修改后更新容器 | `docker compose up -d --build --wait` |
| 修改 .env 后重新应用 | `docker compose up -d --wait` |
| 停止应用，保留记录 | `docker compose down` |
| 下次重新运行 | `docker compose up -d --wait` |

### 配置项

参考 [.env.example](.env.example)。不要把真实密钥写进 TypeScript、镜像或 Git。

| 变量 | 说明 |
| --- | --- |
| `OPENAI_API_KEY` | 必填。用于后端的模型请求。 |
| `AI_HR_MODEL` | 默认为 `gpt-6-luna`，使用 Responses API、严格 JSON 结构和文本流。 |
| `OPENAI_PROXY` | 直连时留空。沿用 Notebook 的代理，Docker 下会把本机回环主机名转换为 `host.docker.internal`，保留原端口。 |
| `AI_HR_DOCKER_PROXY` | 可选。显式指定容器可用的代理时优先使用。 |
| `AI_HR_PORT` | Web 端口，默认 `8080`。修改后需使用新端口访问。 |
| `AI_HR_DATA_DIR` | 本地 Python 开发时可指定独立的数据目录。Compose 内固定为 `/app/data`，映射到宿主机 `./data`。 |

## 选择岗位并试跑面试

1. 打开「模拟面试」中的「求职意向」，从「互联网岗位」或「AI 公司岗位」下拉选项中选择，也可以输入关键词搜索。例如选择「AI 应用开发工程师」，点「填入示例」，核对技能和项目后开始。每场只生成一次题单，共 2 道专业技能题、2 道项目经验题、1 道场景应用题。
2. 优先尝试一次答完整。按 **Enter** 或「发送」会保存一段草稿。**Shift + Enter** 换行。多次发送会按顺序合并。点击 **提交本题** 时可以连同编辑框的最后一段一起提交。
3. 输入与题目无关的话，检查题号和草稿保持不变。与题目有关但答错、回答不完整、表示「不会」都允许提交，由评分环节判断质量。
4. 第二题先发一段，再输入「我想回到上一题重新回答」或点击「上一题」。可直接重写，也可点「补充原答」。提交改答后回到第二题，之前的草稿会恢复。「取消改答」保留原记录。
5. 「跳过」与「结束面试」都要确认。跳过一道题按 0 分计入平均分，仍有参考答案。提前结束会保留记录，不能继续该场练习，也不生成分数。
6. 做完最后一题，面试官才会生成参考答案。评分时可离开页面，在「历史记录」中查看进度。报告可展开每道题对照原答和参考答案。「再练一次」会回填求职资料，开始时新建独立面试。

示例资料会跟随所选岗位切换。手动编辑过技能或项目后，切换岗位会保留你的修改。旧面试中的自定义岗位可以在「再练一次」中继续使用。若要调整岗位和示例，请同时修改 [岗位列表](frontend/src/services/positions.ts) 和 [示例资料](frontend/src/services/positionExamples.ts)。

### 评分规则

正确性 0～4 分、完整性 0～3 分、理解深度 0～2 分、逻辑表达 0～1 分。AI 对每题给出四个整数分项，Python 校验区间、强制跳过题归零，再按 5 题等权平均计算综合成绩。雷达图按每个维度的满分归一化。

| 综合分 | 等级 |
| --- | --- |
| 0 ≤ 分数 < 6 | 不及格 |
| 6 ≤ 分数 < 7 | 及格 |
| 7 ≤ 分数 < 9 | 优秀 |
| 9 ≤ 分数 ≤ 10 | 完美 |

## 从 Notebook 读到应用

```text
ai-hr/
├── notebooks/                 四个独立实验文件与原来的 JSON 实验记录
├── backend/
│   ├── app/
│   │   ├── agents/            出题、对话和评分
│   │   ├── prompts/           各模型职责与中文提示词
│   │   ├── schemas/           Pydantic 校验输入、题单、答卷、评分
│   │   ├── graphs/            父工作流、单轮对话子图和状态
│   │   ├── services/          任务登记、断点恢复、业务视图
│   │   ├── database/          SQLAlchemy 业务表与 LangGraph 检查点
│   │   ├── streaming/         SSE 事件、心跳与重新订阅
│   │   ├── api/               面试与报告路由
│   │   ├── core/              模型客户端、环境配置
│   │   └── main.py            FastAPI 入口和生命周期
│   ├── tests/                 离线业务、恢复和接口测试
│   └── run.py                 本地调试入口
├── frontend/
│   ├── src/
│   │   ├── pages/             首页、资料、面试、历史记录、报告
│   │   ├── components/        回答编辑器、记录列表、成绩图表
│   │   ├── hooks/             会话同步与流式交互
│   │   ├── services/          Axios 查询、Fetch 流与输入暂存
│   │   └── types/             公开数据的 TypeScript 类型
│   ├── tests/                 SSE 分包与分项计算测试
│   └── nginx.conf             静态资源、路由回退与同源反向代理
├── data/                      运行后自动创建，本机 SQLite 文件
├── docs/workflow.md           状态图、API、失败恢复和调试
└── compose.yaml               前后端两个容器
```

| 实验文件 | 应用中的对应入口 |
| --- | --- |
| [01 出题](notebooks/01_question_generator.ipynb) | [question_generator.py](backend/app/agents/question_generator.py) → [题单模型](backend/app/schemas/question.py) |
| [02 对话](notebooks/02_interviewer.ipynb) | [interviewer.py](backend/app/agents/interviewer.py) → [单轮状态处理](backend/app/graphs/interview_graph.py) |
| [03 评分](notebooks/03_evaluator.ipynb) | [evaluator.py](backend/app/agents/evaluator.py) → [评分模型](backend/app/schemas/evaluation.py) |
| [04 串联](notebooks/04_interview_workflow.ipynb) | [工作流](backend/app/graphs/workflow.py) → [应用服务](backend/app/services/interview_service.py) → [前端会话](frontend/src/hooks/useInterview.ts) |

四个实验仍可独立运行。应用直接运行 Python 模块，实验文件和应用数据分别保存。修改 Notebook 后需要同步对应模块和测试。

## 数据、恢复与使用范围

- 本版面向**本机单用户练习**。只有 Web 端口绑定到 `127.0.0.1`，后端通过容器内部网络访问。同一服务的浏览器均能看到同一份历史。没有账号隔离，请勿直接发布到公网。
- 资料、题目和作答会发送给已配置的模型进行处理。模型调用设为 `store=False`。本机数据库以明文保存面试数据，练习请使用脱敏资料。AI 评价限个人练习参考。
- `data/ai_hr.db` 保存资料、消息、正式答卷和报告。`data/checkpoints.db` 保存 LangGraph 检查点。服务重启时会继续未完成的请求。需要备份时，先停止容器，再整体复制 `data/` 目录，恢复时保持两份库来自同一时点。
- 已发送内容由后端持久化。还没发送的文字按题号暂存于当前标签页的 `sessionStorage`，可应对刷新，关闭标签页或禁用存储时不保证保留。
- 「历史记录」里可以删除指定面试。确认后同时清理其对话、报告和检查点，无法在界面撤回。Notebook 的原始实验记录不受影响。

## 本地开发和离线测试

已用 Python 3.14 和 Node.js 24 验证。可使用 PowerShell 分别打开两个终端，从项目根目录开始。为了避免两个后端同时管理同一份检查点，调试时使用独立目录。开发模式使用 [5173 端口](http://127.0.0.1:5173/)。

```powershell
Set-Location backend
python -m venv .venv
& .\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
$env:AI_HR_DATA_DIR = Join-Path -Path (Get-Location).Path -ChildPath '../data/dev'
& .\.venv\Scripts\python.exe run.py
```

```powershell
Set-Location frontend
npm ci
npm run dev
```

若只想调试前端，可保持 Compose 运行，省去单独启动 Python 的步骤。在执行 `npm run dev` 前设置 `$env:AI_HR_DEV_API = 'http://127.0.0.1:8080'`。此时前端会连接正在运行的应用，读写同一份历史记录。

安装依赖后，从项目根目录执行下列测试。测试使用本地替身与临时 SQLite，既不会请求真实模型，也不会改动面试历史。

```powershell
Set-Location backend
& .\.venv\Scripts\python.exe -m pytest -q
& .\.venv\Scripts\ruff.exe check app tests
Set-Location ../frontend
npm test
npm run format:check
npm run build
```

## 常见情况

- **容器能启动，出题失败**　检查模型权限、额度、代理和网络。配置更新后执行 `docker compose up -d --wait`，在原面试点重试。
- **浏览器断开连接**　刷新当前页，或从历史记录回到同一场面试。后端会重放本轮已经生成的公开文本并继续推送。若服务返回错误，点击重试即可从失败步骤继续。
- **多个标签页同时提交**　后端会校验题号和版本，拒绝旧页面的写入。同步进度后核对当前题再操作。
- **构建提示图表模块较大**　雷达图组件仅在报告页加载。Nginx 对静态文件启用压缩，对流式 API 禁用缓冲和压缩。
