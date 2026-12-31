import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// Scripts always run with cwd = apps/web (npm workspace or direct node).
const webRoot = process.cwd();
const repoRoot = path.resolve(webRoot, '../..');

// The API runs on :3001. In dev/preview we proxy API, health and websocket
// traffic so the app is same-origin (cookies / sockets / CORS stay simple).
const API_TARGET = process.env.VITE_API_TARGET || 'http://localhost:3001';
const proxy = {
  '/api': { target: API_TARGET, changeOrigin: true, ws: true },
  '/health': { target: API_TARGET, changeOrigin: true },
  '/socket.io': { target: API_TARGET, changeOrigin: true, ws: true },
};

export default defineConfig({
  // The project is accessed through the clean C:\dev\resolveiq junction while
  // the physical path contains "&". Preserving symlinks keeps module ids and
  // the dependency optimizer consistent in both dev and production builds.
  resolve: {
    preserveSymlinks: true,
    alias: {
      '@': path.resolve(webRoot, 'src'),
      '@resolveiq/shared': path.resolve(repoRoot, 'packages/shared/src/index.ts'),
    },
  },
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
    fs: { allow: [repoRoot] },
    proxy,
  },
  preview: {
    port: 4173,
    host: true,
    proxy,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1800,
  },
});
