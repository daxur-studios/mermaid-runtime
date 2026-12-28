import { defineConfig, mergeConfig } from 'vitest/config';
import shared from './vitest.browser.config.mjs';

/** Keep CPU use bounded when several checkouts run tests at once. */
const MAX_WORKERS = 3;

export default mergeConfig(shared, defineConfig({
  cacheDir: 'artifacts/vitest-cache',
  test: {
    include: ['projects/*/src/**/*.test.ts'],
    environment: 'node',
    pool: 'threads',
    maxWorkers: MAX_WORKERS,
  },
}));
