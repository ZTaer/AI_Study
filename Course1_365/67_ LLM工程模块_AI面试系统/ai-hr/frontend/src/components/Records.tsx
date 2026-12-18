import { App, Button, Popconfirm, Tooltip } from 'antd'
import {
  ArrowRightOutlined,
  CodeOutlined,
  DeleteOutlined,
  FileTextOutlined,
  HistoryOutlined,
  PlayCircleOutlined,
} from '@ant-design/icons'
import { Link } from 'react-router-dom'
import { type SessionSummary } from '../types'
import { api, explainError } from '../services/request'
import { clearDrafts, dateText, reportLink, sessionLink } from '../services/local'
import { StateBadge } from './Common'

interface Props {
  rows: SessionSummary[]
  onDelete?: () => void
  filtered?: boolean
}

export function Records({ rows, onDelete, filtered }: Props) {
  const { message } = App.useApp()
  const remove = async (id: string) => {
    try {
      await api.remove(id)
      clearDrafts(id)
      message.success('面试记录已删除')
      onDelete?.()
    } catch (e) {
      message.error(explainError(e))
    }
  }
  if (!rows.length)
    return (
      <div className="empty-state">
        <div className="empty-icon">
          <HistoryOutlined />
        </div>
        <h3>{filtered ? '没有匹配的面试' : '还没有面试记录'}</h3>
        <p>{filtered ? '试试其他岗位名称或状态。' : '开始一次模拟面试，练习记录和报告会保存在这里。'}</p>
        {!filtered && onDelete && (
          <Link to="/new">
            开始模拟面试 <ArrowRightOutlined />
          </Link>
        )}
      </div>
    )
  return (
    <div className="records">
      <div className="record-head" aria-hidden="true">
        <span>求职岗位</span>
        <span>面试时间</span>
        <span>面试状态</span>
        <span>综合成绩</span>
        <span>操作</span>
      </div>
      {rows.map((row) => {
        const finished = row.status === 'completed'
        const ended = row.status === 'ended_early'
        const target = finished ? reportLink(row.id) : sessionLink(row.id)
        const label = finished
          ? '查看报告'
          : ended
            ? '查看记录'
            : row.status === 'failed'
              ? '处理异常'
              : row.busy
                ? '查看进度'
                : '继续面试'
        const Icon = finished ? FileTextOutlined : ended ? HistoryOutlined : PlayCircleOutlined
        return (
          <div className="record-row" key={row.id}>
            <Link className="job-cell" to={target}>
              <span className="job-icon">
                <CodeOutlined />
              </span>
              <span className="job-meta">
                <strong title={row.job_intention}>{row.job_intention}</strong>
                <small>{dateText(row.created_at)}</small>
              </span>
            </Link>
            <span className="record-date">{dateText(row.created_at)}</span>
            <div className="record-status">
              <StateBadge status={row.status} />
            </div>
            <div className="record-score">
              {row.overall_score != null ? (
                <>
                  <strong>{row.overall_score.toFixed(1)}</strong>
                  <span>{row.grade}</span>
                </>
              ) : (
                <span>{row.status === 'evaluating' ? 5 : row.answered_count} / 5 题</span>
              )}
            </div>
            <div className="record-actions">
              <Link to={target}>
                <Icon />
                {label}
              </Link>
              {onDelete && (
                <Popconfirm
                  title="删除这次面试？"
                  description="同时删除聊天、评分和进度，无法撤销。"
                  onConfirm={() => remove(row.id)}
                  okText="删除"
                  okButtonProps={{ danger: true }}
                  cancelText="取消"
                  disabled={row.busy}
                >
                  <Tooltip title={row.busy ? '请等待本轮处理完成' : '删除记录'}>
                    <Button
                      aria-label={`删除 ${row.job_intention}`}
                      type="text"
                      size="small"
                      icon={<DeleteOutlined />}
                      disabled={row.busy}
                    />
                  </Tooltip>
                </Popconfirm>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
