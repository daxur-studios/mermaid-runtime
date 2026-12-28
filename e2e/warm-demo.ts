import { chromium, type FullConfig } from '@playwright/test';

/** Allow for the dev server bundling its packages again after a dependency change. */
const WARM_UP_TIMEOUT_MS = 120_000;

/** Load the demo once before the tests, so the first test does not spend its own time limit on a cold server. */
export default async function warmDemo(config: FullConfig) {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ baseURL: config.projects[0].use.baseURL });
    await page.goto('/workflows/trip', { timeout: WARM_UP_TIMEOUT_MS });
    await page.locator('.graph-canvas__mermaid .node').first().waitFor({ timeout: WARM_UP_TIMEOUT_MS });
  } finally {
    await browser.close();
  }
}
