import { useEffect } from 'react'
import { useResource } from '../components/Common'
import { api } from '../services/request'

// 首页和历史记录复用同一个请求。正在出题、答复或评分时，离开面试页也要能看到结果。
// 只在上一条请求已返回且确有未完成任务时安排下一次刷新，静止的页面不轮询。
export function useSessions() {
  const result = useResource(api.list)
  const { data, error, reload } = result
  useEffect(() => {
    if (error || !data?.some((item) => item.busy)) return
    const next = window.setTimeout(reload, 2500)
    return () => window.clearTimeout(next)
  }, [data, error, reload])

  useEffect(() => {
    // 用户可能从另一个标签页答完一道题，切回时重新核对。
    const sync = () => {
      if (document.visibilityState === 'visible') reload()
    }
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [reload])
  return result
}
