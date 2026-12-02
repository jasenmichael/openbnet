import { defineConfig } from 'vitest/config';

// Opt-in tests against a locally built openbnet-server. Never a live server.
export default defineConfig({
  test: { include: ['test/integration/**/*.test.ts'], environment: 'node', testTimeout: 60_000, hookTimeout: 120_000 },
});
