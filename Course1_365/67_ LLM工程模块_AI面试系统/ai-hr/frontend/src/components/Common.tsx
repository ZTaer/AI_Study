import { useCallback, useEffect, useState } from 'react'
import { Button, Result, Spin } from 'antd'
import { Link } from 'react-router-dom'
import { ArrowLeftOutlined, ReloadOutlined } from '@ant-design/icons'
import { explainError } from '../services/request'
import { statusLabels, type Status } from '../types'

export function Loading({ message = '正在载入' }: { message?: string }) {
  return (
    <div className="loading" role="status">
      <Spin />
      <span>{message}</span>
    </div>
  )
}

export function Failure({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <Result
      status="warning"
      title={message}
      extra={
        retry ? (
          <Button onClick={retry} icon={<ReloadOutlined />}>
            重新加载
          </Button>
        ) : (
          <Link to="/">回到首页</Link>
        )
      }
    />
  )
}

export function Back({ to = '/history', label = '历史记录' }: { to?: string; label?: string }) {
  return (
    <Link className="back" to={to}>
      <ArrowLeftOutlined />
      {label}
    </Link>
  )
}

export function StateBadge({ status }: { status: Status }) {
  return (
    <span className={`badge badge-${status}`}>
      <i />
      {statusLabels[status]}
    </span>
  )
}

// 适合只读列表和报告。切换路由或主动刷新时，无视迟到的前一个响应。
export function useResource<T>(fetcher: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [token, setToken] = useState(0)
  const reload = useCallback(() => setToken((t) => t + 1), [])
  useEffect(() => {
    let valid = true
    setError('')
    fetcher()
      .then((result) => {
        if (valid) setData(result)
      })
      .catch((e) => {
        if (valid) setError(explainError(e))
      })
    return () => {
      valid = false
    }
  }, [fetcher, token])
  return { data, error, reload }
}
