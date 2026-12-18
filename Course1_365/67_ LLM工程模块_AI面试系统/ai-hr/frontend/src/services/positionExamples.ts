import type { Profile } from '../types'

// 岗位名称和下拉框的 value 一致。每个示例从具体任务出发，供用户试跑出题流程。
// 只在用户选择填入示例时使用，历史资料仍由面试记录提供。
type Example = Omit<Profile, 'job_intention'>

const examples: Record<string, Example> = {
  // 互联网岗位
  前端开发工程师: {
    skills: ['React', 'TypeScript', 'JavaScript', 'CSS', '前端性能优化', '组件设计'],
    project_experience: [
      '开发电商后台订单列表，负责组合筛选、分页、数据导出和长列表性能优化。',
      '用 React 和 TypeScript 搭建可复用的表单组件库，支持字段校验与异步搜索。',
    ],
  },
  后端开发工程师: {
    skills: ['REST API', 'MySQL', 'Redis', '消息队列', '分布式事务'],
    project_experience: ['开发电商订单服务，负责库存预扣、重复提交校验和超时订单的库存回补。'],
  },
  全栈开发工程师: {
    skills: ['React', 'TypeScript', 'Node.js', 'PostgreSQL', 'Docker'],
    project_experience: ['独立搭建团队任务看板，实现卡片拖拽、成员权限、操作记录和容器化部署。'],
  },
  'Java 开发工程师': {
    skills: ['Java', 'Spring Boot', 'MyBatis', 'MySQL', 'Redis'],
    project_experience: ['开发优惠券领取服务，使用 Redis 控制领取次数，用数据库唯一约束防止重复发券。'],
  },
  'Python 开发工程师': {
    skills: ['Python', 'FastAPI', 'SQLAlchemy', 'Celery', 'pytest'],
    project_experience: ['用 FastAPI 开发批量报表服务，后台异步处理导入任务，支持进度查询和失败重试。'],
  },
  'Go 开发工程师': {
    skills: ['Go', 'Gin', 'gRPC', '并发编程', '性能分析'],
    project_experience: [
      '开发多仓库存查询接口，通过 gRPC 并发请求各仓数据，处理超时取消和部分仓库不可用的情况。',
    ],
  },
  'iOS 开发工程师': {
    skills: ['Swift', 'SwiftUI', 'Swift Concurrency', 'Core Data', 'Instruments'],
    project_experience: [
      '开发离线阅读应用，实现文章缓存、阅读进度同步，并用 Instruments 排查列表滚动卡顿。',
    ],
  },
  'Android 开发工程师': {
    skills: ['Kotlin', 'Jetpack Compose', '协程', 'Room', 'Retrofit'],
    project_experience: ['开发移动端记账应用，实现本地账单查询、断网记账和网络恢复后的增量同步。'],
  },
  测试开发工程师: {
    skills: ['Python', 'pytest', 'Playwright', '接口测试', '持续集成'],
    project_experience: [
      '为购物车和结算流程编写自动化测试，覆盖优惠叠加和库存不足场景，在代码合并前运行回归用例。',
    ],
  },
  运维开发工程师: {
    skills: ['Linux', 'Python', 'Docker', 'Kubernetes', 'Prometheus'],
    project_experience: ['搭建服务发布流水线，按批次更新容器，监控错误率和响应时间，支持回滚到上一版本。'],
  },
  数据开发工程师: {
    skills: ['SQL', 'Spark', 'Hive', 'Airflow', '数仓建模'],
    project_experience: [
      '建设订单主题数据仓库，按天调度增量计算，处理迟到数据并校验明细与汇总金额是否一致。',
    ],
  },
  数据分析师: {
    skills: ['SQL', 'Python', 'Pandas', 'A/B 测试', '数据可视化'],
    project_experience: [
      '分析新用户从注册到首次下单的转化漏斗，拆分不同获客渠道，对比引导页改版前后的实验表现。',
    ],
  },
  产品经理: {
    skills: ['用户访谈', '需求分析', '原型设计', '产品文档', '数据分析'],
    project_experience: [
      '负责预约小程序改版，通过访谈定位取消预约的操作障碍，设计改期流程并跟踪预约完成率。',
    ],
  },
  'UI/UX 设计师': {
    skills: ['Figma', '交互设计', '设计系统', '可用性测试', '无障碍设计'],
    project_experience: [
      '重新设计运营后台的批量编辑流程，统一表单组件和错误提示，组织可用性测试验证操作路径。',
    ],
  },
  产品运营: {
    skills: ['用户分层', '活动策划', '内容运营', '留存分析', 'Excel'],
    project_experience: [
      '为学习社区策划新用户七日练习活动，按参与频次调整提醒内容，复盘任务完成率和次周留存。',
    ],
  },
  网络安全工程师: {
    skills: ['访问控制', '日志分析', '安全审计', '告警响应', 'Python'],
    project_experience: [
      '梳理内部系统账号权限，建立异常登录告警和权限变更审计报表，跟踪过期授权的回收情况。',
    ],
  },

  // AI 公司岗位
  'AI 应用开发工程师': {
    skills: ['Python', 'LangGraph', 'RAG', '向量检索', 'FastAPI', '模型评估'],
    project_experience: [
      '搭建电商客服知识库问答助手，按章节切分售后政策，用 LangGraph 串联向量检索、带引用的回答和证据不足时的转人工流程。',
      '用脱敏客服问题建立离线评测集，标注对应政策条款，对比不同分块长度和召回数量下的检索命中率、引用准确率及响应耗时。',
    ],
  },
  大模型算法工程师: {
    skills: ['Python', 'PyTorch', 'Transformers', 'LoRA', '指令微调'],
    project_experience: [
      '整理工单摘要训练数据，用 LoRA 微调开源语言模型，在独立测试集上检查关键信息遗漏和事实错误。',
    ],
  },
  智能体开发工程师: {
    skills: ['Python', 'LangGraph', '工具调用', '状态管理', '结构化输出'],
    project_experience: [
      '开发出差规划助手，编排车次查询和预算计算工具，实现参数校验、工具超时重试和用户确认后保存行程。',
    ],
  },
  'RAG 开发工程师': {
    skills: ['Python', '文本分块', '向量检索', 'BM25', '重排序'],
    project_experience: [
      '为产品手册搭建问答服务，合并关键词和语义检索结果，重排序后生成带章节出处的回答。',
    ],
  },
  机器学习工程师: {
    skills: ['Python', 'scikit-learn', 'XGBoost', '特征工程', '模型评估'],
    project_experience: [
      '用历史订单和促销信息预测商品销量，按时间划分训练集和验证集，比较不同模型在节假日的预测误差。',
    ],
  },
  深度学习工程师: {
    skills: ['PyTorch', '神经网络', '数据增强', '迁移学习', '混合精度训练'],
    project_experience: ['训练工业零件缺陷分类模型，对比不同数据增强和损失函数对少数类别召回率的影响。'],
  },
  自然语言处理工程师: {
    skills: ['Python', 'BERT', '文本分类', '命名实体识别', '数据标注'],
    project_experience: [
      '开发工单意图分类与实体抽取模块，制定标注规范，分析相近意图的混淆和实体边界错误。',
    ],
  },
  计算机视觉工程师: {
    skills: ['Python', 'OpenCV', 'PyTorch', '目标检测', '图像分割'],
    project_experience: ['开发货架商品检测模块，针对遮挡、反光和小目标补充标注样本，按场景分析漏检情况。'],
  },
  多模态算法工程师: {
    skills: ['PyTorch', '视觉语言模型', 'CLIP', '对比学习', '跨模态检索'],
    project_experience: [
      '搭建商品以文搜图原型，清洗图文配对样本，比较不同负样本策略对相似商品检索结果的影响。',
    ],
  },
  语音算法工程师: {
    skills: ['Python', '音频处理', '语音识别', '语音活动检测', '流式解码'],
    project_experience: [
      '开发会议实时转写原型，调试静音切分和流式解码，按背景噪声水平评估字错率与转写延迟。',
    ],
  },
  推荐算法工程师: {
    skills: ['Python', 'SQL', '协同过滤', '召回排序', 'A/B 测试'],
    project_experience: [
      '为内容社区开发文章推荐模块，融合兴趣标签和协同过滤召回，分析新用户点击和内容多样性。',
    ],
  },
  模型推理优化工程师: {
    skills: ['Python', 'CUDA', 'vLLM', '模型量化', '性能分析'],
    project_experience: [
      '为大模型问答服务设计并发压测，对比量化精度和批处理配置对显存占用、吞吐量及首字延迟的影响。',
    ],
  },
  'AI 平台工程师': {
    skills: ['Python', 'Kubernetes', 'GPU 调度', 'MLflow', 'MLOps'],
    project_experience: ['搭建团队模型训练平台，支持任务排队、GPU 配额管理、实验指标记录和模型版本回滚。'],
  },
  'AI 评测工程师': {
    skills: ['Python', '评测集构建', '标注一致性', '自动化评测', '误差分析'],
    project_experience: [
      '为客服助手设计事实准确性和拒答评测集，对比自动评分与人工复核结果，整理版本回归报告。',
    ],
  },
  'AI 产品经理': {
    skills: ['需求分析', '对话设计', '模型评测', '用户研究', '数据分析'],
    project_experience: [
      '负责智能客服试点，梳理高频咨询场景，设计回答引用和转人工流程，按解决率与用户反馈安排迭代。',
    ],
  },
  'AI 解决方案架构师': {
    skills: ['系统架构', 'RAG', '模型选型', '私有化部署', '容量规划'],
    project_experience: [
      '为企业内部知识助手设计部署方案，梳理文档权限、模型服务和业务系统的接口，通过试点估算并发容量和推理成本。',
    ],
  },
}

export function getExample(position: string): Profile | undefined {
  // 旧记录可能包含用户自由输入的名称。只查找预设岗位，避免误用同名的对象原型属性。
  if (!Object.hasOwn(examples, position)) return undefined
  const { skills, project_experience } = examples[position]
  // 表单支持增删技能和多段项目经历，每次复制数组，保证修改不会影响下一次填入。
  return { job_intention: position, skills: [...skills], project_experience: [...project_experience] }
}
