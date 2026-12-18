import { Component, lazy, Suspense, useCallback } from 'react'
import { Collapse, Button, Progress, Tag } from 'antd'
import { BulbOutlined, CommentOutlined, RedoOutlined } from '@ant-design/icons'
import { Link, useNavigate, useParams } from 'react-router-dom'
import type { Review } from '../types'
import { api } from '../services/request'
import { axisValues, type AxisValue } from '../services/score'
import { dateText, sessionLink } from '../services/local'
import { Back, Failure, Loading, useResource } from '../components/Common'

// 图表组件只在打开报告时下载，避免让图形库增加首次进入首页的等待时间。
const ScoreChart = lazy(() => import('../components/ScoreChart'))

// 图表库有独立的异步加载过程。即使静态资源下载失败，文字反馈和各项得分仍然可读。
class AbilityChart extends Component<{ data: AxisValue[] }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    const { data } = this.props
    if (this.state.failed)
      return (
        <div className="chart-values">
          {data.map((d) => (
            <div key={d.label}>
              {d.label}
              <Progress percent={d.percent} showInfo={false} strokeColor="#594aea" />
            </div>
          ))}
        </div>
      )
    return (
      <Suspense fallback={<Loading message="正在绘制雷达图" />}>
        <ScoreChart data={data} />
      </Suspense>
    )
  }
}

function Points({ name, items }: { name: string; items: string[] }) {
  if (!items.length) return null
  return (
    <div className="analysis-list">
      <h4>{name}</h4>
      <ul>
        {items.map((x, i) => (
          <li key={i}>{x}</li>
        ))}
      </ul>
    </div>
  )
}

function Detail({ row: r }: { row: Review }) {
  const s = r.score_details
  return (
    <div className="review-body">
      <h4>我的回答</h4>
      <p>{r.status === 'skipped' ? '本题已跳过，按 0 分计入总成绩。' : r.answer}</p>
      <div className="score-parts">
        <span>
          正确性 <b>{s.accuracy}/4</b>
        </span>
        <span>
          完整性 <b>{s.completeness}/3</b>
        </span>
        <span>
          深度 <b>{s.depth}/2</b>
        </span>
        <span>
          表达 <b>{s.expression}/1</b>
        </span>
      </div>
      <Points name="回答亮点" items={r.strengths} />
      <Points name="可以改进" items={r.weaknesses} />
      <Points name="练习建议" items={r.suggestions} />
      <div className="reference">
        <h4>
          <BulbOutlined />
          参考答案
        </h4>
        <p>{r.reference_answer}</p>
      </div>
    </div>
  )
}

export default function Report() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data: r, error, reload } = useResource(useCallback(() => api.report(id), [id]))
  if (error)
    return (
      <>
        <Back />
        <Failure message={error} retry={reload} />
      </>
    )
  if (!r) return <Loading message="正在加载报告" />
  return (
    <div className="report">
      <Back />
      <div className="page-title">
        <div>
          <h1>面试报告</h1>
          <p>
            {r.job_intention}　·　{dateText(r.created_at)}
          </p>
        </div>
        <div className="report-actions">
          <Link to={sessionLink(id)}>
            <CommentOutlined />
            回顾对话
          </Link>
          <Button
            type="primary"
            icon={<RedoOutlined />}
            onClick={() => navigate('/new', { state: { profile: r.profile } })}
          >
            再练一次
          </Button>
        </div>
      </div>
      <div className="report-grid">
        <section className="panel overview">
          <div className="score-summary">
            <Progress
              type="circle"
              percent={r.overall_score * 10}
              size={126}
              strokeWidth={8}
              strokeColor={{ '0%': '#5252e7', '100%': '#a18bfc' }}
              railColor="#eeedfa"
              format={() => (
                <div className="score-value">
                  {r.overall_score.toFixed(1)}
                  <small>/ 10</small>
                </div>
              )}
            />
            <div>
              <h2>综合成绩</h2>
              <b className={r.overall_score < 6 ? 'low-grade' : 'grade'}>{r.grade}</b>
              <span>5 题等权平均</span>
            </div>
          </div>
          <h3>AI 综合评价</h3>
          <p>{r.summary}</p>
        </section>
        <section className="panel chart-panel">
          <h2>能力分析</h2>
          <AbilityChart data={axisValues(r.question_evaluations)} />
        </section>
      </div>
      <section className="panel details">
        <div className="section-title">
          <h2>逐题分析</h2>
          <span>点击题目查看点评与参考答案</span>
        </div>
        <Collapse
          ghost
          defaultActiveKey={['1']}
          expandIconPlacement="end"
          items={r.question_evaluations.map((row) => ({
            key: String(row.question_id),
            label: (
              <div className="question-name">
                <b>0{row.question_id}</b>
                <Tag>{row.category}</Tag>
                <strong>{row.question}</strong>
                <span>
                  {row.status === 'skipped' ? '跳过 · ' : ''}
                  {row.score}
                  <small> / 10</small>
                </span>
              </div>
            ),
            children: <Detail row={row} />,
          }))}
        />
      </section>
      <section className="panel advice">
        <h2>
          <BulbOutlined />
          下一步练习
        </h2>
        <ol>
          {r.improvement_suggestions.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ol>
      </section>
      <p className="report-note">报告由 AI 生成，仅供模拟面试复盘与学习参考。</p>
    </div>
  )
}
