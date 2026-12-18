import { lazy, Suspense, useEffect, useState } from 'react'
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Drawer, Steps } from 'antd'
import { CheckCircleFilled, QuestionCircleOutlined, SafetyOutlined } from '@ant-design/icons'
import { Loading, Failure } from './components/Common'

const Home = lazy(() => import('./pages/Home'))
const Profile = lazy(() => import('./pages/Profile'))
const Interview = lazy(() => import('./pages/Interview'))
const Report = lazy(() => import('./pages/Report'))
const History = lazy(() => import('./pages/History'))

function Guide({ open, close }: { open: boolean; close: () => void }) {
  return (
    <Drawer title="使用指南" open={open} onClose={close} size={410}>
      <Steps
        orientation="vertical"
        current={-1}
        items={[
          {
            title: '填写求职资料',
            content:
              '从互联网岗位或 AI 公司岗位中选择求职意向。填写技能和项目经历，也可以点「填入示例」体验该岗位的五道题。',
          },
          {
            title: '发送回答或补充',
            content:
              '按 Enter 发送一段回答，Shift + Enter 换行。可多次发送，也可以直接点击“提交本题”一次答完。',
          },
          {
            title: '提交或修改',
            content: '提交后才会进入下一题。点击“上一题”可改写已提交的内容，返回时本题草稿会自动恢复。',
          },
          {
            title: '复盘成绩',
            content: '完整面试后可查看每题点评和参考答案。跳过的题目计 0 分，提前结束仅保存练习记录。',
          },
        ]}
      />
      <div className="guide-note">
        <SafetyOutlined /> 关于数据
        <p>
          单用户免登录，面试与报告保存在本机。求职资料和回答会发送给配置的 AI
          模型，请勿填写个人隐私或公司机密。
        </p>
        <p>面试用于个人练习，AI 的评价和参考答案仅供复盘。</p>
      </div>
    </Drawer>
  )
}

export default function App() {
  const { pathname } = useLocation()
  const [guide, setGuide] = useState(false)
  const inRoom = pathname.startsWith('/interviews/')
  const inReports = pathname.startsWith('/reports/')
  useEffect(() => {
    window.scrollTo(0, 0)
    document.title = `${inRoom ? '模拟面试' : inReports ? '面试报告' : pathname === '/new' ? '求职资料' : pathname === '/history' ? '历史记录' : '首页'} · AI 面试室`
  }, [pathname, inReports, inRoom])

  return (
    <>
      <header className="topbar">
        <div className="wrap header-content">
          <Link className="brand" to="/">
            <img src="/mark.svg" alt="" />
            AI 面试室
          </Link>
          <nav aria-label="主导航">
            <NavLink to="/" end>
              首页
            </NavLink>
            <NavLink className={({ isActive }) => (isActive || inRoom ? 'active' : '')} to="/new">
              模拟面试
            </NavLink>
            <NavLink className={({ isActive }) => (isActive || inReports ? 'active' : '')} to="/history">
              历史记录
            </NavLink>
          </nav>
          <div className="header-tools">
            <button className="help" onClick={() => setGuide(true)} aria-label="使用指南">
              <QuestionCircleOutlined />
              <span>使用指南</span>
            </button>
            <span className="local" title="单用户免登录，记录保存在本机">
              <CheckCircleFilled />
              本地模式
            </span>
          </div>
        </div>
      </header>
      <main className={`wrap ${inRoom ? 'room-main' : 'regular-main'}`}>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/new" element={<Profile />} />
            <Route path="/history" element={<History />} />
            <Route path="/interviews/:id" element={<Interview key={pathname} />} />
            <Route path="/reports/:id" element={<Report key={pathname} />} />
            <Route path="*" element={<Failure message="页面不存在" />} />
          </Routes>
        </Suspense>
      </main>
      <Guide open={guide} close={() => setGuide(false)} />
    </>
  )
}
