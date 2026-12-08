import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    // the live-preview proxy serves the app from a *.e2b.app host
    allowedHosts: true,
    hmr: { clientPort: 443, protocol: 'wss' },
  },
  build: { target: 'es2020', outDir: 'dist', assetsInlineLimit: 0 },
});
