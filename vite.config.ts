import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  // 상대 경로로 빌드해 하위 경로(GitHub Pages 등)에서도 그대로 동작한다.
  base: './',
  plugins: [react()],
  build: { chunkSizeWarningLimit: 1200 },
})
