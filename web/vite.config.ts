/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/* The React app. Served by Vite on :5173 in development (API calls proxied to Express on :3000)
   and by Express at /app from web/dist once built. */
export default defineConfig({
  root: import.meta.dirname,
  base: '/app/',
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3000', '/favicon.svg': 'http://localhost:3000', '/vendor': 'http://localhost:3000' } },
  build: { outDir: 'dist', emptyOutDir: true },
  test: { environment: 'jsdom', setupFiles: [import.meta.dirname + '/src/test/setup.ts'], include: ['src/**/*.test.{ts,tsx}'] },
});
