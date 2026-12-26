import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

const repoRoot = path.resolve(__dirname, '..');

export default defineConfig(({ mode }) => {
  // Read the repo-root .env directly (third arg '' = no prefix filter) so the
  // proxy target tracks the same PORT the Express server binds to. The server
  // defaults to 3000 when PORT is unset, so mirror that default here.
  const env = loadEnv(mode, repoRoot, '');
  const serverPort = env.PORT || '3000';

  return {
    plugins: [react()],
    root: __dirname,
    server: {
      port: 5173,
      proxy: {
        // Regex anchor + trailing slash so the proxy only catches API routes
        // like /api/todos and NOT source files such as /api.ts (which Vite
        // serves from the client/ folder during dev).
        '^/api/': `http://localhost:${serverPort}`,
      },
    },
    build: {
      outDir: path.resolve(__dirname, '..', 'public'),
      emptyOutDir: true,
    },
  };
});
