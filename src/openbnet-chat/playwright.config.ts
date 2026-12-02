import { defineConfig, devices } from '@playwright/test';

// End-to-end tests against the fakes (test/fakes/serve.ts): fake openbnet /ws and /api, and the real bridge to a
// fake PvPGN bot server. Never a live server.
const port = 4174;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: `http://127.0.0.1:${port}/`, trace: 'retain-on-failure' },
  webServer: {
    command: 'npx vite build --logLevel error && node test/fakes/serve.ts',
    url: `http://127.0.0.1:${port}/servers.json`,
    env: { FAKE_PORT: String(port) },
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
    { name: 'phone', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } } },
  ],
});
