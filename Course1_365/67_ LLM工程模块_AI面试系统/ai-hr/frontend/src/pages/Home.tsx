import { Link } from 'react-router-dom'
import {
  ArrowRightOutlined,
  BarChartOutlined,
  CalendarOutlined,
  RightOutlined,
  TrophyOutlined,
} from '@ant-design/icons'
import { Failure, Loading } from '../components/Common'
import { Records } from '../components/Records'
import { useSessions } from '../hooks/useSessions'
import { sessionLink } from '../services/local'

export default function Home() {
  const { data, error, reload } = useSessions()
  const records = data ?? []
  const unfinished = records.find((r) => r.status === 'interviewing')
  // 提前结束和进行中的面试没有正式分数，不能当作零分参与平均数。
  const scores = records.flatMap((r) => (r.overall_score === null ? [] : [r.overall_score]))
  const stats = [
    { title: '累计面试', value: records.length, unit: '次', icon: <CalendarOutlined />, color: 'blue' },
    {
      title: '平均成绩',
      value: scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '—',
      unit: '分',
      icon: <BarChartOutlined />,
      color: 'purple',
    },
    {
      title: '最高成绩',
      value: scores.length ? Math.max(...scores).toFixed(1) : '—',
      unit: '分',
      icon: <TrophyOutlined />,
      color: 'orange',
    },
  ]
  return (
    <div className="home-page">
      <section className="hero">
        <div className="hero-copy">
          <h1>
            准备好<span>下一场面试</span>了吗？
          </h1>
          <p>根据岗位和项目经历定制 5 道题，答完查看逐题反馈。</p>
          <div className="hero-links">
            <Link className="primary-link" to="/new">
              开始模拟面试 <ArrowRightOutlined />
            </Link>
            {unfinished && (
              <Link to={sessionLink(unfinished.id)}>
                继续上次面试 <RightOutlined />
              </Link>
            )}
          </div>
        </div>
        <img className="hero-art" src="/interviewer.svg" alt="" fetchPriority="high" />
      </section>
      <section className="stats" aria-label="面试概览">
        {stats.map((s) => (
          <article key={s.title} className="panel stat">
            <div className={`stat-icon ${s.color}`}>{s.icon}</div>
            <div>
              <h2>{s.title}</h2>
              <div className="metric">
                {!data ? '—' : s.value}
                <span>{s.unit}</span>
              </div>
            </div>
          </article>
        ))}
      </section>
      <section className="panel recent">
        <div className="section-title">
          <h2>最近面试</h2>
          <Link to="/history">
            全部记录 <RightOutlined />
          </Link>
        </div>
        {error ? (
          <Failure message={error} retry={reload} />
        ) : !data ? (
          <Loading />
        ) : (
          <Records rows={records.slice(0, 5)} />
        )}
      </section>
    </div>
  )
}
