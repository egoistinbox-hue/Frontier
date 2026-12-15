import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  plugins: mode === 'standalone' ? [viteSingleFile()] : [],
  resolve: { dedupe: ['three'] },
  server: { host: '0.0.0.0', allowedHosts: ['.e2b.app', '.arena.site'] },
  build: {
    modulePreload: mode === 'standalone' ? false : undefined,
    outDir: mode === 'standalone' ? 'dist-standalone' : 'dist',
    rollupOptions: mode === 'standalone' ? {} : {
      output: { manualChunks: { three: ['three'] } },
    },
  },
}));
