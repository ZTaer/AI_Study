// 题单、内部评分点和意图标签都不属于浏览器的会话类型。
export interface Profile {
  job_intention: string
  skills: string[]
  project_experience: string[]
}

export type Status = 'generating' | 'interviewing' | 'evaluating' | 'completed' | 'ended_early' | 'failed'
export type AnswerStatus = 'answered' | 'skipped'
export type Action =
  | 'answer'
  | 'submit'
  | 'previous'
  | 'rewrite'
  | 'reuse'
  | 'keep'
  | 'repeat'
  | 'clarify'
  | 'skip'
  | 'finish'
  | 'confirm'
  | 'cancel'

export interface SessionSummary {
  id: string
  job_intention: string
  status: Status
  version: number
  busy: boolean
  current_question: number
  total_questions: number
  answered_count: number
  overall_score: number | null
  grade: string | null
  created_at: string
  updated_at: string
  finished_at: string | null
}

export interface ActionRequest {
  action: Action
  request_id: string
  version: number
  question_id: number
  content: string
}

export interface ChatMessage {
  id: number
  question_id: number
  role: 'assistant' | 'user'
  content: string
  question: string | null
  created_at: string
  request_id: string
}

export interface Interview extends SessionSummary {
  messages: ChatMessage[]
  profile: Profile
  progress?: { question_id: number; category: string; status: AnswerStatus | 'pending' }[]
  question?: string
  category?: string
  draft?: string[]
  original?: { answer: string; status: AnswerStatus } | null
  confirm?: '' | 'finish' | 'skip'
  pending: ActionRequest | { action: 'start'; request_id: string } | null
  off_topic_count?: number
  error: string | null
}

export interface Score {
  accuracy: number
  completeness: number
  depth: number
  expression: number
}

export interface Review {
  question_id: number
  question: string
  category: string
  status: AnswerStatus
  answer: string
  score: number
  score_details: Score
  strengths: string[]
  weaknesses: string[]
  suggestions: string[]
  reference_answer: string
}

export interface Report extends SessionSummary {
  grade: string
  profile: Profile
  overall_score: number
  summary: string
  question_evaluations: Review[]
  improvement_suggestions: string[]
}

export const statusLabels: Record<Status, string> = {
  generating: '出题中',
  interviewing: '进行中',
  evaluating: '评分中',
  completed: '已完成',
  ended_early: '提前结束',
  failed: '待重试',
}

export const actionLabels: Record<Action, string> = {
  answer: '发送回答',
  submit: '提交本题',
  previous: '上一题',
  rewrite: '重新回答',
  reuse: '补充原答',
  keep: '取消改答',
  repeat: '重复问题',
  clarify: '解释题意',
  skip: '跳过本题',
  finish: '结束面试',
  confirm: '确认操作',
  cancel: '取消操作',
}
