import type { ActionRequest, Interview } from '../types'

type ServerEvent =
  | { type: 'status'; data: { message: string; phase?: string } }
  | { type: 'delta'; data: { content: string } }
  | { type: 'state'; data: Interview }
  | { type: 'done'; data: { success: true } }
  | { type: 'error'; data: { message: string } }

export class StreamError extends Error {
  status?: number
  constructor(message: string, status?: number) {
    super(message)
    this.status = status
  }
}

// 网络分块、SSE 事件、中文字符的边界三者可能完全不同。保留尚未完成的行，
// 使用流式 TextDecoder 还原中文；一次分块可以包含若干个完整事件和半个事件。
export async function readEvents(body: ReadableStream<Uint8Array>, onEvent: (event: ServerEvent) => void) {
  const reader = body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let gotState = false
  try {
    while (true) {
      const { value, done } = await reader.read()
      buffer += decoder.decode(value, { stream: !done })
      const blocks = buffer.split(/\r?\n\r?\n/)
      buffer = blocks.pop() ?? ''
      for (const block of blocks) {
        const lines = block.split(/\r?\n/)
        const type = lines
          .find((s) => s.startsWith('event:'))
          ?.slice(6)
          .trim()
        const parts = lines.filter((s) => s.startsWith('data:')).map((s) => s.slice(5).trimStart())
        if (!type || !parts.length) continue // 忽略心跳和注释
        const event = { type, data: JSON.parse(parts.join('\n')) } as ServerEvent
        if (event.type === 'error') throw new StreamError(event.data.message)
        if (event.type === 'state') gotState = true
        onEvent(event)
        if (event.type === 'done' && gotState) return
      }
      if (done) break
    }
    throw new StreamError('连接已中断，正在重新同步面试进度。')
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}

// 首次加载与主动刷新只订阅现有任务。按钮和回答使用 POST，绝不自动重放写操作。
export async function streamTurn(
  id: string,
  op: ActionRequest | 'listen' | 'retry',
  signal: AbortSignal,
  onEvent: (event: ServerEvent) => void,
) {
  const path = op === 'listen' ? 'stream' : op === 'retry' ? 'retry' : 'actions'
  const response = await fetch(`/api/interviews/${encodeURIComponent(id)}/${path}`, {
    method: op === 'listen' ? 'GET' : 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
    body: typeof op === 'object' ? JSON.stringify(op) : undefined,
    signal,
  })
  if (!response.ok || !response.body) {
    const data = await response.json().catch(() => ({}))
    throw new StreamError(data.detail || '服务暂时不可用，请重新同步。', response.status)
  }
  await readEvents(response.body, onEvent)
}
