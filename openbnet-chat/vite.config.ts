import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

// Where `npm run dev` sends /ws, /api and /bridge: a local openbnet-server and bridge by default.
const server = process.env.OPENBNET_HTTP ?? 'http://127.0.0.1:6180';
const bridge = process.env.OPENBNET_BRIDGE ?? 'http://127.0.0.1:6190';

export default defineConfig({
  // Relative paths, so dist/ works from any subpath, file:// and Capacitor.
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: { target: 'es2022', sourcemap: true },
  server: {
    proxy: {
      '/ws': { target: server, ws: true },
      '/api': { target: server },
      '/bridge': { target: bridge, ws: true },
    },
  },
});
