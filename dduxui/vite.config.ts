import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

// Dev: `npm run dev:api` (API on 5220) + `npm run dev` (this, on 5221).
export default defineConfig({
  plugins: [vue()],
  server: { host: '127.0.0.1', port: 5221, strictPort: true, proxy: { '/api': 'http://127.0.0.1:5220', '/t': 'http://127.0.0.1:5220', '/thumbs': 'http://127.0.0.1:5220' } },
  build: { outDir: 'dist', chunkSizeWarningLimit: 900 },
});
