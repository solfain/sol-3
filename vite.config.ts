import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
  },
  preview: { host: '0.0.0.0', port: 4173, allowedHosts: true },
  build: {
    /* hls.js is deliberately its own lazy chunk (~584 kB raw, ~165 kB gzip)
       and only loads when a player mounts. */
    chunkSizeWarningLimit: 700,
    target: 'es2020',
    cssTarget: 'chrome100',
  },
});
