import { defineConfig } from 'vitest/config';

// The config runs in Node, but browser tests deliberately exclude Node globals.
declare const process: { env: Record<string, string | undefined> };

/** Keep normal test output alongside optional local case timings. */
const TIMING_REPORTER = process.env['VITEST_TIMING_REPORTER'];

export default defineConfig({
  test: {
    ...(TIMING_REPORTER ? { reporters: ['default', TIMING_REPORTER] } : {}),
  },
});
