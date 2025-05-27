import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: {
    global: 'globalThis',     // 👈 전역 치환
  },
  server: {
    proxy: {
      '/openai': {
        target: 'http://localhost', // Laravel
        changeOrigin: true,
      },
    },
    host: '0.0.0.0', // 모든 네트워크 인터페이스에서 접근 허용
    // port: 3000,
    // strictPort: true,
  },
});
