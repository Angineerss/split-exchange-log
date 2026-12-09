/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import type { Plugin } from 'vite'

/**
 * `npm run dev`에서도 /api/rates가 동작하게 한다 (Vercel에서는 api/rates.ts가 서버 함수로 배포된다).
 * .env.local에 KOREAEXIM_API_KEY가 있으면 실제 은행 API를, 없으면 api/_mock.ts의 가상 환율을 돌려준다.
 */
function devApi(): Plugin {
  return {
    name: 'dev-api-rates',
    configureServer(server) {
      server.middlewares.use('/api/rates', async (req, res) => {
        const url = new URL(req.originalUrl ?? '/api/rates', 'http://localhost')
        const env = loadEnv(server.config.mode, process.cwd(), '')
        let response: Response
        if (env.KOREAEXIM_API_KEY) {
          process.env.KOREAEXIM_API_KEY = env.KOREAEXIM_API_KEY
          const mod = await server.ssrLoadModule('/api/rates.ts')
          response = await mod.GET(new Request(url))
        } else {
          const { mockRates } = await server.ssrLoadModule('/api/_mock.ts')
          const date = url.searchParams.get('date') ?? ''
          response = /^\d{4}-\d{2}-\d{2}$/.test(date)
            ? Response.json(mockRates(date))
            : Response.json({ error: 'date' }, { status: 400 })
        }
        res.statusCode = response.status
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(await response.text())
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), devApi()],
  test: {
    // 도메인·저장 로직은 브라우저 없이 테스트한다 (localStorage는 테스트에서 가짜 객체를 넘긴다)
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
