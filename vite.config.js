import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0',
    allowedHosts: true, // Arena preview host is dynamic (*.e2b.app)
  },
  preview: {
    host: '0.0.0.0',
    allowedHosts: true,
  },
});
