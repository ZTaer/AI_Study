// 岗位名直接作为表单值，沿用后端 job_intention 字符串。搜索别名只在浏览器使用。
// 增加岗位时，在对应分组追加一行即可。多个别名用竖线分开，保留英文短语内部的空格。
type Position = [name: string, aliases: string]

const internet: Position[] = [
  ['前端开发工程师', '前端工程师|Web 前端|Frontend Developer|Front End Engineer|React|Vue|TypeScript'],
  ['后端开发工程师', '后端工程师|服务端|Backend Developer|Back End Engineer|Server'],
  ['全栈开发工程师', '全栈工程师|Full Stack Developer|Full Stack Engineer|Node.js'],
  ['Java 开发工程师', 'Java 工程师|Java 后端|Java Developer|Spring Boot'],
  ['Python 开发工程师', 'Python 工程师|Python 后端|Python Developer|Django|FastAPI'],
  ['Go 开发工程师', 'Go 工程师|Go 后端|Golang Developer|Golang 工程师'],
  ['iOS 开发工程师', '移动端|苹果开发|iOS Developer|Swift'],
  ['Android 开发工程师', '移动端|安卓开发|Android Developer|Kotlin'],
  ['测试开发工程师', '测试工程师|自动化测试|质量保障|QA|SDET|Test Engineer'],
  ['运维开发工程师', '运维工程师|站点可靠性|SRE|DevOps|云原生'],
  ['数据开发工程师', '数据工程师|大数据开发|数据仓库|数仓|ETL|Data Engineer'],
  ['数据分析师', '数据分析|商业分析|BI|Data Analyst'],
  ['产品经理', '互联网产品|产品设计|Product Manager|PM'],
  ['UI/UX 设计师', '界面设计|交互设计|用户体验|UI Designer|UX Designer'],
  ['产品运营', '用户运营|增长运营|互联网运营|Product Operations'],
  ['网络安全工程师', '信息安全|应用安全|Cybersecurity|Security Engineer'],
]

const ai: Position[] = [
  [
    'AI 应用开发工程师',
    'AI 工程师|AI 开发工程师|AI 应用工程师|人工智能应用|大模型应用开发|LLM 应用|AI Application Engineer|LangChain|LangGraph',
  ],
  [
    '大模型算法工程师',
    '大模型工程师|AI 算法工程师|大语言模型|大模型训练|模型微调|LLM Engineer|Large Language Model|Fine Tuning',
  ],
  ['智能体开发工程师', 'AI 智能体工程师|AI Agent Engineer|Agent 开发|多智能体|LangGraph'],
  ['RAG 开发工程师', '检索增强生成|知识库|向量检索|Retrieval Augmented Generation|RAG Engineer'],
  ['机器学习工程师', '机器学习算法|Machine Learning Engineer|ML 工程师|MLE'],
  ['深度学习工程师', '神经网络|Deep Learning Engineer|DL|PyTorch'],
  ['自然语言处理工程师', '语言模型|文本处理|Natural Language Processing|NLP 工程师'],
  ['计算机视觉工程师', '图像识别|视觉算法|Computer Vision|CV 工程师'],
  ['多模态算法工程师', '视觉语言模型|图文理解|Multimodal|VLM'],
  ['语音算法工程师', '语音识别|语音合成|Speech Engineer|ASR|TTS'],
  ['推荐算法工程师', '推荐系统|搜索推荐|个性化推荐|Recommendation Engineer|Recommender System'],
  ['模型推理优化工程师', '大模型推理|模型部署|推理加速|Inference Engineer|CUDA|TensorRT'],
  ['AI 平台工程师', '机器学习平台|AI 基础设施|AI Infra|MLOps|AI Platform Engineer'],
  ['AI 评测工程师', '大模型评测|模型评估|AI 测试|AI Evaluation Engineer|Evals'],
  ['AI 产品经理', '人工智能产品|大模型产品|AI Product Manager|AI PM'],
  ['AI 解决方案架构师', '人工智能解决方案|AI 售前|AI Solutions Architect'],
]

function group(label: string, positions: Position[]) {
  return {
    label,
    options: positions.map(([name, keywords]) => ({ label: name, value: name, keywords })),
  }
}

export function getPositionOptions(previous?: string) {
  const groups = [group('互联网岗位', internet), group('AI 公司岗位', ai)]
  const original = previous?.trim()
  // 早期记录允许自由输入，回填时只为当前这份资料添加原岗位，不修改公共目录。
  if (original && !groups.some((g) => g.options.some((item) => item.value === original))) {
    groups.unshift(group('原岗位', [[original, '']]))
  }
  return groups
}

// 兼容全角输入，以及 AI应用、AI 应用、front-end 等不同书写习惯。
const normalize = (text: string) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s/_-]+/g, '')

export function filterPosition(input: string, option?: { label?: unknown; keywords?: unknown }): boolean {
  // Ant Design 会先尝试匹配整组，一旦组名命中就会跳过逐项过滤。
  // 只有岗位才带 keywords 字段，原岗位也提供空的关键词字符串。
  if (typeof option?.label !== 'string' || typeof option.keywords !== 'string') return false
  const names = [option.label, ...option.keywords.split('|')].map(normalize)
  const query = normalize(input)
  // 短英文缩写按开头匹配，例如搜索 Go 不应因为 Django 结尾的 go 而返回 Python 岗位。
  const abbreviation = /^[a-z]{1,2}$/.test(query)
  return names.some((name) => (abbreviation ? name.startsWith(query) : name.includes(query)))
}
