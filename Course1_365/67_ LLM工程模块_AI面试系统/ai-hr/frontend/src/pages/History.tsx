import { Input, Pagination, Select } from 'antd'
import { PlusOutlined, SearchOutlined } from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { Records } from '../components/Records'
import { Failure, Loading } from '../components/Common'
import { useSessions } from '../hooks/useSessions'
import { statusLabels } from '../types'

const pageSize = 8
export default function History() {
  const { data, error, reload } = useSessions()
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [page, setPage] = useState(1)
  const items = (data ?? []).filter(
    (r) =>
      (filter === 'all' || r.status === filter) &&
      r.job_intention.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const current = Math.min(page, Math.max(1, Math.ceil(items.length / pageSize)))
  return (
    <>
      <div className="page-title">
        <div>
          <h1>历史记录</h1>
          <p>继续未完成的练习，或回顾之前的面试表现。</p>
        </div>
        <Link className="primary-link small" to="/new">
          <PlusOutlined />
          新建面试
        </Link>
      </div>
      <section className="panel all-records">
        <div className="history-filters">
          <Input
            allowClear
            aria-label="搜索岗位"
            placeholder="搜索岗位名称"
            value={query}
            prefix={<SearchOutlined />}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(1)
            }}
          />
          <Select
            aria-label="筛选状态"
            value={filter}
            onChange={(v) => {
              setFilter(v)
              setPage(1)
            }}
            options={[
              { value: 'all', label: '全部状态' },
              ...Object.entries(statusLabels).map(([value, label]) => ({ value, label })),
            ]}
          />
        </div>
        {error ? (
          <Failure message={error} retry={reload} />
        ) : !data ? (
          <Loading />
        ) : (
          <Records
            rows={items.slice((current - 1) * pageSize, current * pageSize)}
            filtered={!!query || filter !== 'all'}
            onDelete={reload}
          />
        )}
        {!!items.length && (
          <div className="pagination">
            <span>共 {items.length} 场面试</span>
            <Pagination
              current={current}
              total={items.length}
              pageSize={pageSize}
              showSizeChanger={false}
              hideOnSinglePage
              onChange={setPage}
            />
          </div>
        )}
      </section>
    </>
  )
}
