import { useEffect, useRef } from 'react'
import { Alert, Button, Modal, Progress, Spin, Tooltip } from 'antd'
import {
  CheckOutlined,
  CloseOutlined,
  HistoryOutlined,
  ReloadOutlined,
  RightOutlined,
  UserOutlined,
} from '@ant-design/icons'
import { Link, useParams } from 'react-router-dom'
import { useInterview } from '../hooks/useInterview'
import { actionLabels, type Interview as Session } from '../types'
import { reportLink } from '../services/local'
import { Back, Failure, Loading, StateBadge } from '../components/Common'
import AnswerEditor from '../components/AnswerEditor'

function ProgressPanel({ s, scoring }: { s: Session; scoring: boolean }) {
  const answered = scoring ? 5 : s.answered_count
  return (
    <aside className="panel progress-panel">
      <div className="progress-title">
        <h2>面试进度</h2>
        <strong>
          {answered} <small>/ 5</small>
        </strong>
      </div>
      <Progress percent={answered * 20} size="small" showInfo={false} strokeColor="#5a51ed" />
      <ol className="progress-items">
        {s.progress?.map((p) => {
          const current = p.question_id === s.current_question && !s.finished_at
          const done = p.status !== 'pending'
          return (
            <li
              key={p.question_id}
              aria-current={current ? 'step' : undefined}
              className={current ? 'current' : done ? 'finished' : ''}
            >
              <b>
                {current || !done ? (
                  p.question_id
                ) : p.status === 'skipped' ? (
                  <CloseOutlined />
                ) : (
                  <CheckOutlined />
                )}
              </b>
              <div>
                <strong>{p.category}</strong>
                <small>
                  {current
                    ? scoring
                      ? '正在评分'
                      : s.original
                        ? '正在改答'
                        : '正在作答'
                    : p.status === 'answered'
                      ? '已提交'
                      : p.status === 'skipped'
                        ? '已跳过'
                        : s.finished_at
                          ? '未作答'
                          : '待作答'}
                </small>
              </div>
            </li>
          )
        })}
      </ol>
      <p className="progress-note">
        <HistoryOutlined />
        已发送的内容自动保存，可以在历史记录中继续。
      </p>
    </aside>
  )
}

function Bubble({
  role,
  content,
  question,
  n,
  streaming = false,
}: {
  role: 'user' | 'assistant'
  content: string
  question?: string | null
  n?: number
  streaming?: boolean
}) {
  return (
    <div className={`chat-line ${role}`}>
      {role === 'assistant' ? (
        <img src="/mark.svg" width={34} height={34} alt="AI 面试官" />
      ) : (
        <span className="user-avatar" aria-label="我">
          <UserOutlined />
        </span>
      )}
      <div className="bubble">
        {content}
        {streaming && <i className="cursor" />}
        {question && (
          <div className="bubble-question">
            <b>第 {n} 题</b>
            {question}
          </div>
        )}
      </div>
    </div>
  )
}

export default function Interview() {
  const { id = '' } = useParams()
  const {
    session: s,
    phase,
    evaluating,
    busy,
    warning,
    reply,
    send,
    reload,
    retry,
    pending,
  } = useInterview(id)
  const log = useRef<HTMLDivElement>(null)
  const follow = useRef(true)
  const waiting = pending || s?.pending
  const pendingUser =
    waiting && waiting.action !== 'start' ? waiting.content || actionLabels[waiting.action] : ''
  useEffect(() => {
    const area = log.current
    if (area && (follow.current || !busy)) area.scrollTop = area.scrollHeight
  }, [s, reply, pendingUser, phase, busy])

  // 输入框随行数自动增高、切换屏幕尺寸时，仍然让最后一条消息留在视野内。
  // 如果用户已经上滑查看历史记录，就不要抢回滚动位置。
  const hasQuestion = !!s?.current_question
  useEffect(() => {
    const area = log.current
    if (!area) return
    const observer = new ResizeObserver(() => {
      if (follow.current) area.scrollTop = area.scrollHeight
    })
    observer.observe(area)
    return () => observer.disconnect()
  }, [hasQuestion])

  if (!s)
    return warning ? <Failure retry={reload} message={warning} /> : <Loading message="正在同步面试进度" />
  const ended = !!s.finished_at
  const failed = s.status === 'failed'
  const preparing = !s.current_question
  const scoring = s.status === 'evaluating' || evaluating
  const confirmSkip = s.confirm === 'skip'
  return (
    <>
      <div className="room-title">
        <Back />
        <h1 title={s.job_intention}>{s.job_intention}</h1>
        <StateBadge status={scoring ? 'evaluating' : s.status} />
        <div className="end-actions">
          {!ended && !failed && !preparing && (
            <Button danger size="small" disabled={busy || !!s.confirm} onClick={() => send('finish')}>
              结束面试
            </Button>
          )}
          {s.status === 'completed' && (
            <Link to={reportLink(id)}>
              查看报告 <RightOutlined />
            </Link>
          )}
        </div>
      </div>
      {warning && (
        <Alert
          type="warning"
          title={warning}
          showIcon
          action={
            <Button size="small" onClick={reload}>
              同步进度
            </Button>
          }
        />
      )}
      {preparing ? (
        <section className="panel preparing">
          <img src="/interviewer.svg" alt="" />
          {failed ? (
            <Failure message={s.error || '生成失败'} retry={retry} />
          ) : (
            <>
              <h2>
                <Spin /> {phase || '正在准备面试'}
              </h2>
              <p>{reply || '面试官将围绕你的技能和项目经历，准备五道问题。'}</p>
            </>
          )}
        </section>
      ) : (
        <div className="interview-grid">
          <ProgressPanel s={s} scoring={scoring} />
          <section className="panel chat-panel" aria-label="面试对话">
            {!ended && (
              <div className="current-question">
                <span>第 {s.current_question} / 5 题</span>
                <Tooltip title={s.question}>
                  <h2>{s.question}</h2>
                </Tooltip>
              </div>
            )}
            <div
              className="messages"
              role="log"
              ref={log}
              onScroll={(e) => {
                const area = e.currentTarget
                follow.current = area.scrollHeight - area.scrollTop - area.clientHeight < 60
              }}
            >
              {s.messages.map((m) => (
                <Bubble
                  key={m.id}
                  role={m.role}
                  content={m.content}
                  question={m.question}
                  n={m.question_id}
                />
              ))}
              {!!pendingUser && <Bubble role="user" content={pendingUser} />}
              {busy && reply && <Bubble role="assistant" content={reply} streaming />}
              {busy && !reply && !scoring && (
                <span className="responding">
                  <Spin size="small" />
                  {phase}…
                </span>
              )}
            </div>
            {scoring ? (
              <div className="scoring">
                <Spin />
                正在逐题分析回答，生成面试报告…
              </div>
            ) : failed ? (
              <div className="chat-footer">
                <Alert
                  showIcon
                  type="error"
                  title={s.error}
                  action={
                    <Button icon={<ReloadOutlined />} loading={busy} onClick={retry}>
                      重试本步
                    </Button>
                  }
                />
              </div>
            ) : ended ? (
              <div className="chat-footer">
                {s.status === 'completed' ? (
                  <Link to={reportLink(id)}>
                    已完成五道题，查看面试报告 <RightOutlined />
                  </Link>
                ) : (
                  '本次面试提前结束，保留对话记录，不计算成绩。'
                )}
              </div>
            ) : (
              <AnswerEditor
                key={`${s.current_question}-${s.version}`}
                session={s}
                busy={busy || s.busy}
                send={send}
              />
            )}
          </section>
        </div>
      )}

      <Modal
        open={!!s.confirm && !failed && !ended && !scoring}
        title={confirmSkip ? '跳过本题？' : '提前结束本次面试？'}
        okText={confirmSkip ? '确认跳过' : '确认结束'}
        cancelText="继续作答"
        okButtonProps={{ danger: true, loading: busy }}
        cancelButtonProps={{ disabled: busy }}
        closable={!busy}
        onOk={() => send('confirm')}
        onCancel={() => send('cancel')}
      >
        {confirmSkip
          ? '当前题将按 0 分记录，清除本题草稿。完成面试后仍可查看参考答案。'
          : '已发送的内容会保存在历史记录里。提前结束后无法继续作答，也不会生成评分报告。'}
      </Modal>
    </>
  )
}
