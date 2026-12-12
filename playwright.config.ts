import { defineConfig } from '@playwright/test';

// Production shell via preview, development gallery on a separate server
// Tests verify WebGL2 glass rendering, CSS fallback,
// Sweep theme transitions, interactive controls, and responsive screenshots.
export default defineConfig({
  testDir: './tests/e2e',
  testIgnore: ['**/._*'],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    launchOptions: {
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader-webgl',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
      ],
    },
  },
  webServer: [
    {
      command: 'cd backend && .venv/bin/python -m tests.serve',
      url: 'http://127.0.0.1:48731/health',
      reuseExistingServer: false,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
    },
    {
      command: 'pnpm --filter @auris/app exec vite --port 4175 --host 127.0.0.1',
      url: 'http://127.0.0.1:4175',
      timeout: 60000,
    },
    {
      command: 'pnpm --filter @auris/app exec vite preview --port 4173 --host 127.0.0.1',
      url: 'http://127.0.0.1:4173',
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
