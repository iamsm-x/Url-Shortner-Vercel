import { fileURLToPath } from 'node:url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const projectRoot = fileURLToPath(new URL('../', import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, '');
  const apiPort = env.PORT ?? '5001';
  const publicBaseUrl = env.PUBLIC_BASE_URL?.replace(/\/+$/, '') ?? '';

  return {
    plugins: [react()],
    define: {
      'import.meta.env.VITE_PUBLIC_BASE_URL': JSON.stringify(publicBaseUrl)
    },
    server: {
      port: 5173,
      proxy: {
        '/api': `http://localhost:${apiPort}`
      }
    }
  };
});
