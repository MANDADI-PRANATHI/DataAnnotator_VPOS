import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Local: BASE_PATH=/ or empty → serve at root. College server: BASE_PATH=shri/vipos
const raw = process.env.BASE_PATH ?? 'shri/vipos';
const isRoot = raw === '/' || raw === '';
const basePath = isRoot ? '/' : (raw.startsWith('/') ? raw : `/${raw}`);
const base = basePath.endsWith('/') ? basePath : `${basePath}/`;

export default defineConfig({
  plugins: [react()],
  base,

  server: {
    proxy: {
      "/api": {
        target: "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
});

