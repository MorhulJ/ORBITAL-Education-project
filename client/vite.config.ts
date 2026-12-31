import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { distributionNotices } from './tools/notices.mjs'
export default defineConfig({
  base: '/ORBITAL-Education-project/',
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  plugins: [react(), distributionNotices()],
  // Some Windows editors truncate a module before writing its new contents.
  // Wait for a complete file so HMR never caches a transient empty module.
  server: { watch: { awaitWriteFinish: { stabilityThreshold: 120, pollInterval: 25 } } },
  build: {
    rollupOptions: { output: { manualChunks: { three: ['three'], react: ['react', 'react-dom'] } } },
    chunkSizeWarningLimit: 650,
  },
})
