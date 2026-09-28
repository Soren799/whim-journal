import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    host: '127.0.0.1',
    // 暂时关闭 HMR：彻底断掉「Vite 客户端 → 服务端」的 WebSocket 重连链路。
    // 这条链路一旦连不上，客户端会每隔几秒轮询 __vite_ping，成功一次就 location.reload()，
    // 表现就是页面自己定期刷新。关掉之后页面不会再自己刷新，改完代码手动刷一次即可。
    // （确认问题解决后，把这一行删掉就能恢复热更新。）
    hmr: false,
  },
})
