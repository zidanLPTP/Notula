import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const targetApi = process.env.VITE_API_TARGET ?? 'http://127.0.0.1:3001';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    headers: {
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Embedder-Policy': 'require-corp',
    },
    proxy: {
      '/api': {
        target: targetApi,
        changeOrigin: true,
      },
      '/health': {
        target: targetApi,
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('lottie-web') || id.includes('lottie-react')) return 'vendor-lottie';
          if (id.includes('@phosphor-icons')) return 'vendor-ikon';
          if (id.includes('react-dom') || id.includes('react-router')) return 'vendor-react';
          if (id.includes('@tanstack') || id.includes('zod')) return 'vendor-data';
          return undefined;
        },
      },
    },
  },
});
