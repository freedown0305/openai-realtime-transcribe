import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  define: {
    global: 'globalThis',
  },
  server: {
    allowedHosts: [
      '.ngrok-free.app', // ngrok의 모든 서브도메인 허용
      'localhost'
    ],
    proxy: {
      '/openai': {
        target: 'http://localhost',
        changeOrigin: true,
      },
    },
    host: '0.0.0.0',
    // port: 3000,
    // strictPort: true,
  },
});