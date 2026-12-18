import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, explainError } from '../services/request'
import { streamTurn, StreamError } from '../services/stream'
import { cache, clearDrafts, draftKey, reportLink } from '../services/local'
import type { Action, ActionRequest, Interview } from '../types'

type Operation = ActionRequest | 'listen' | 'retry'

// 页面只负责订阅，刷新或切换路由时中止本地读取，不会中断后端正在执行的 LangGraph。
export function useInterview(id: string) {
  const [session, setSession] = useState<Interview>()
  const [phase, setPhase] = useState('')
  const [evaluating, setEvaluating] = useState(false)
  const [reply, setReply] = useState('')
  const [pending, setPending] = useState<ActionRequest>()
  const [busy, setBusy] = useState(false)
  const [warning, setWarning] = useState('')
  const controller = useRef<AbortController | null>(null)
  const navigate = useNavigate()

  const run = useCallback(
    async (op: Operation) => {
      if (controller.current) return
      const request = new AbortController()
      controller.current = request
      const signal = request.signal
      const apply = (s: Interview) => {
        if (signal.aborted) return
        // 仅在服务端确认写入后删除对应输入框的缓存，防止断网时丢字。
        if (s.status === 'completed' || s.status === 'ended_early') clearDrafts(id)
        for (const m of s.messages) {
          const key = draftKey(id, m.question_id)
          if (m.role === 'user' && cache.load(key + ':request') === m.request_id) {
            cache.save(key, '')
            cache.save(key + ':request', '')
          }
        }
        setSession(s)
        setEvaluating(s.status === 'evaluating')
        setPending(undefined)
        setReply('')
      }
      setBusy(true)
      setWarning('')
      setReply('')
      setPhase(op === 'listen' ? '正在同步进度' : '正在处理')
      if (typeof op === 'object') {
        setPending(op)
        // 这些操作成功后，本题编辑框就应该清空。上一题、解释题意和取消跳过则保留原文。
        if (op.content || ['confirm', 'keep', 'rewrite'].includes(op.action)) {
          cache.save(draftKey(id, op.question_id) + ':request', op.request_id)
        }
      }
      let completed = false
      const read = async (operation: Operation) => {
        await streamTurn(id, operation, signal, (event) => {
          if (signal.aborted) return
          if (event.type === 'status') {
            setPhase(event.data.message)
            if (event.data.phase === 'evaluating') setEvaluating(true)
          }
          if (event.type === 'delta') {
            // 追加真实的模型增量；内容结束后以数据库中的完整消息替换临时气泡。
            setReply((before) => before + event.data.content)
          }
          if (event.type === 'state') {
            completed = event.data.status === 'completed'
            apply(event.data)
          }
        })
      }
      try {
        if (op === 'listen') {
          const current = await api.get(id, signal)
          apply(current)
          if (!current.busy) return
        }
        await read(op)
      } catch (e) {
        if (signal.aborted) return
        // 409 表示其他标签页已推进状态。只读取服务端快照，不自动再发送同一份回答。
        try {
          const current = await api.get(id, signal)
          apply(current)
          if (current.busy) {
            await read('listen')
          } else if (!current.error) {
            const accepted =
              typeof op === 'object' && current.messages.some((m) => m.request_id === op.request_id)
            if (!accepted) setWarning(e instanceof StreamError ? e.message : '连接已恢复，请核对本轮进度。')
            completed = accepted && current.status === 'completed'
          }
        } catch (reconnectError) {
          if (!signal.aborted) setWarning(explainError(reconnectError))
        }
      } finally {
        if (!signal.aborted) {
          controller.current = null
          setBusy(false)
          setPending(undefined)
          setPhase('')
          if (completed) navigate(reportLink(id), { replace: true })
        }
      }
    },
    [id, navigate],
  )

  useEffect(() => {
    void run('listen')
    return () => {
      controller.current?.abort()
      controller.current = null
    }
  }, [run])

  function send(action: Action, content = '') {
    if (!session || busy || controller.current || session.status !== 'interviewing') return
    void run({
      request_id: crypto.randomUUID(),
      question_id: session.current_question,
      version: session.version,
      action,
      content,
    })
  }

  return {
    session,
    phase,
    evaluating,
    reply,
    busy,
    warning,
    pending,
    send,
    reload: () => run('listen'),
    retry: () => run('retry'),
  }
}
