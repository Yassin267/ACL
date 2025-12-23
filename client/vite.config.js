import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  build: {
    minify: 'terser',
    terserOptions: { compress: { drop_console: true } },
    rollupOptions: { output: { manualChunks: { 'vendor': ['react', 'react-dom', 'react-router-dom'] } } },
    chunkSizeWarningLimit: 1000,
    sourcemap: false
  },
  optimizeDeps: { include: ['react', 'react-dom', 'react-router-dom'] }
});
