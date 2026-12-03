/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    // 도메인·저장 로직은 브라우저 없이 테스트한다 (localStorage는 테스트에서 가짜 객체를 넘긴다)
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
})
