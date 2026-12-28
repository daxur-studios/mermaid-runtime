import { defineConfig, devices } from '@playwright/test';

/** Leave capacity for Trip to launch its own Chromium within the live preview deadline. */
const LOCAL_WORKERS = 3;

export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/warm-demo.ts',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  retries: process.env['CI'] ? 1 : 0,
  workers: process.env['CI'] ? 1 : LOCAL_WORKERS,
  reporter: [
    ['list'],
    ['html', { open: 'never' }],
  ],
  use: {
    baseURL: 'http://127.0.0.1:4201',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    colorScheme: 'dark',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  webServer: {
    command: 'pnpm run demo --host 127.0.0.1 --port 4201',
    url: 'http://127.0.0.1:4201/testing/layout-regression',
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
