// 尚未发送的编辑内容按场次和题号分开。浏览器禁止本地存储时，当前会话仍可继续。
// 用 sessionStorage 隔离同一面试的不同标签页，页面刷新后仍然可用。
export const cache = {
  load(key: string) {
    try {
      return sessionStorage.getItem(key) || ''
    } catch {
      return ''
    }
  },
  save(key: string, value: string) {
    try {
      if (value) sessionStorage.setItem(key, value)
      else sessionStorage.removeItem(key)
    } catch {
      /* 用户禁用存储时，保留 React 内存中的内容即可。 */
    }
  },
}
export const draftKey = (id: string, n: number) => `ai-hr:input:${id}:${n}`
export function clearDrafts(id: string) {
  for (let i = 1; i <= 5; i++) {
    cache.save(draftKey(id, i), '')
    cache.save(draftKey(id, i) + ':request', '')
  }
}

export const sessionLink = (id: string) => `/interviews/${id}`
export const reportLink = (id: string) => `/reports/${id}`
export const dateText = (iso: string) =>
  new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso))
