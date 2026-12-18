import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// 本地开发和容器内都只使用同源 /api 路径，避免在前端暴露密钥或固定后端地址。
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        // React 依赖单独缓存。让打包器保留图表库的内部初始化顺序，报告页按需加载它。
        codeSplitting: {
          includeDependenciesRecursively: false,
          groups: [
            {
              name: 'react',
              test: /node_modules[\\/](?:react|react-dom|scheduler|react-router|react-router-dom)[\\/]/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    proxy: {
      // 只调试前端时，可以让 Vite 复用已运行的 Compose 后端。
      '/api': { target: process.env.AI_HR_DEV_API || 'http://127.0.0.1:8000', changeOrigin: false },
    },
  },
})
