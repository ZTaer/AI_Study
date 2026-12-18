import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App as AntApp, ConfigProvider } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import App from './App'
import './styles/base.css'
import './styles/pages.css'
import './styles/room.css'
import './styles/report.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#574bea',
          colorText: '#192139',
          colorTextSecondary: '#68708a',
          colorBorder: '#dce0ed',
          colorError: '#ce405a',
          borderRadius: 10,
          controlHeight: 40,
          fontSize: 14,
          fontFamily: 'inherit',
          colorBgLayout: '#f6f8fd',
          boxShadowSecondary: '0 10px 40px #2d34751a',
        },
        components: {
          Button: {
            primaryShadow: '0 4px 10px rgba(89,73,225,.17)',
            defaultShadow: 'none',
            fontWeight: 500,
          },
          Card: { borderRadiusLG: 18 },
          Modal: { borderRadiusLG: 18 },
        },
      }}
    >
      <AntApp>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AntApp>
    </ConfigProvider>
  </StrictMode>,
)
