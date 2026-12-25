import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: '/ORBITAL-Education-project/',
  plugins: [react()],
  // Some Windows editors truncate a module before writing its new contents.
  // Wait for a complete file so HMR never caches a transient empty module.
  server: { watch: { awaitWriteFinish: { stabilityThreshold: 120, pollInterval: 25 } } },
  build: {
    rollupOptions: { output: { manualChunks: { three: ['three'], react: ['react', 'react-dom'] } } },
    chunkSizeWarningLimit: 650,
  },
})
