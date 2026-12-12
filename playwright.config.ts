import { defineConfig } from '@playwright/test';

// Stage 01 preparation e2e smoke: serves the BUILT auris-app shell and
// asserts the honest prep labelling. Requires the Chromium browser build:
//   pnpm exec playwright install chromium   (default cache path; the
//   external-SSD volume fails Playwright's __dirlock — do not use it)
// If browsers are not installed this fails clearly (see docs/HANDOFF.md).
export default defineConfig({
  testDir: './tests/e2e',
  testIgnore: ['**/._*'],
  use: { baseURL: 'http://127.0.0.1:4173' },
  webServer: {
    command: 'pnpm --filter @auris/app exec vite preview --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
