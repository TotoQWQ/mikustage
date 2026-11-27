import { defineConfig } from 'vite';

export default defineConfig({
  base: './',                 // 相对路径:兼容 GitHub Pages 子路径部署
  server: {
    port: 5173,
    host: '127.0.0.1'
  },
  build: {
    chunkSizeWarningLimit: 4096
  }
});
