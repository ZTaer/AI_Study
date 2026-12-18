import axios from 'axios'
import type { Profile, Interview, Report, SessionSummary } from '../types'

const http = axios.create({ baseURL: '/api/interviews', timeout: 15000 })

export const api = {
  async create(profile: Profile, requestId: string) {
    const { data } = await http.post<SessionSummary>('', { ...profile, request_id: requestId })
    return data
  },
  async list() {
    return (await http.get<SessionSummary[]>('')).data
  },
  async get(id: string, signal?: AbortSignal) {
    return (await http.get<Interview>(encodeURIComponent(id), { signal })).data
  },
  async report(id: string) {
    return (await http.get<Report>(`${encodeURIComponent(id)}/report`)).data
  },
  async remove(id: string) {
    await http.delete(encodeURIComponent(id))
  },
}

export function explainError(error: unknown) {
  if (axios.isAxiosError(error)) return error.response?.data?.detail || '暂时连不上服务，请检查连接后重试。'
  return error instanceof Error ? error.message : '操作没有完成，请稍后重试。'
}
