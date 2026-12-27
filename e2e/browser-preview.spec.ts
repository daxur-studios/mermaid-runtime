import { chromium, expect, test, type Page } from '@playwright/test';
import type { Server } from 'node:http';
import { captureFrame, startTripBrowser } from '../scripts/trip-browser.cjs';
import { waitForStableGraph } from './fixtures/layout-probe';

function checkPort(server: Server): number {
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Expected a local TCP listener');
  return address.port;
}

/** Each test gets its own loopback server, independent of any manual demo. */
async function openTrip(page: Page, origin: string, launch?: Parameters<typeof startTripBrowser>[1]) {
  const server = await startTripBrowser(origin, launch);
  try {
    await page.goto('/workflows/trip?previewPort=' + checkPort(server));
    await waitForStableGraph(page);
    return server;
  } catch (error) {
    server.close();
    throw error;
  }
}

/** A double-click can return before the new generation replaces the overview. */
async function enterReadiness(page: Page) {
  const overview = await waitForStableGraph(page);
  await page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Feature readiness' }).dblclick();
  return waitForStableGraph(page, overview);
}

test('real Chromium actions update one graph and the last frame clears on success', async ({ page, baseURL }) => {
  const server = await openTrip(page, baseURL!);
  try {
    const generation = await enterReadiness(page);
    const svg = await page.locator('.graph-canvas__mermaid > svg').elementHandle();
    const step = page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Check legacy UI' });
    await page.getByRole('button', { name: 'Run live check' }).press('Enter');
    const card = page.getByRole('region', { name: 'Live Playwright check' });
    await expect(card).toContainText('Headless');
    await expect(step).toHaveClass(/\brunning\b/);
    await expect(page.getByRole('button', { name: 'Advance tick' })).toBeDisabled();
    const images = new Set<string>();
    for (const action of ['Open trip entry', 'Fill departure depot', 'Verify route availability']) {
      const image = card.getByRole('img', { name: action });
      await expect(image).toBeVisible({ timeout: 12_000 });
      const frame = await image.evaluate(async (element: HTMLImageElement) => {
        await element.decode();
        return { width: element.naturalWidth, src: element.src };
      });
      expect(frame.width).toBe(512);
      images.add(frame.src);
      expect(await svg!.evaluate(element => element.isConnected)).toBe(true);
    }
    expect(images.size).toBe(3);
    await expect(page.getByText('Browser check passed.')).toBeVisible();
    await expect(card).toHaveCount(0);
    await expect(step).toHaveClass(/\bdone\b/);
    expect(await waitForStableGraph(page)).toBe(generation);
    expect(await svg!.evaluate(element => element.isConnected)).toBe(true);
  } finally {
    server.close();
  }
});

test('the live card fits a phone and cancellation clears evidence without passing the step', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const server = await openTrip(page, baseURL!);
  try {
    await page.getByRole('button', { name: 'Run live check' }).click();
    const image = page.getByRole('region', { name: 'Live Playwright check' }).getByRole('img');
    await expect(image).toBeInViewport({ timeout: 12_000 });
    expect(await image.evaluate(element => element.getBoundingClientRect().right)).toBeLessThanOrEqual(390);
    await page.getByRole('button', { name: 'Cancel check' }).click();
    await expect(image).toHaveCount(0);
    await expect(page.locator('.runbar')).toContainText('Tick 3');
    await expect(page.getByRole('button', { name: 'Run live check' })).toBeEnabled();
    await expect(page.getByText('Browser check passed.')).toHaveCount(0);
    await expect(page.locator('.graph-canvas__mermaid .node.done')).toHaveCount(0);
  } finally {
    server.close();
  }
});

test('leaving readiness disconnects the active capture before the next level', async ({ page, baseURL }) => {
  const server = await openTrip(page, baseURL!);
  try {
    const step = page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Feature readiness' });
    const generation = await enterReadiness(page);
    let disconnected = false;
    server.once('request', (_request: unknown, response: import('node:http').ServerResponse) => {
      response.once('close', () => { disconnected = true; });
    });
    await page.getByRole('button', { name: 'Run live check' }).click();
    await expect(page.getByRole('img', { name: 'Open trip entry' })).toBeVisible({ timeout: 12_000 });
    expect(disconnected).toBe(false);
    await page.getByRole('button', { name: 'Back to overview' }).click();
    await expect.poll(() => disconnected).toBe(true);
    await waitForStableGraph(page, generation);
    await expect(page.getByRole('region', { name: 'Live Playwright check' })).toHaveCount(0);
    await expect(step).not.toHaveClass(/\bdone\b/);
    await expect(page.locator('.runbar .muted')).toHaveText(/Tick 3$/);
  } finally {
    server.close();
  }
});

test('switching live preview surfaces keeps one check and one image', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const server = await openTrip(page, baseURL!);
  let requests = 0;
  server.on('request', () => requests++);
  try {
    await page.getByRole('button', { name: 'Run live check' }).click();
    await page.getByRole('button', { name: /Open Feature readiness/ }).click();
    await expect(page.locator('section.activity-previews__bubble img')).toBeVisible({ timeout: 12_000 });
    await page.getByRole('button', { name: 'Move Playwright preview to sidebar' }).click();
    await expect(page.locator('.details img')).toHaveCount(1);
    await page.getByRole('button', { name: 'Allow Playwright preview near step' }).click();
    await expect(page.locator('section.activity-previews__bubble img')).toHaveCount(1);
    await page.getByRole('button', { name: 'Options', exact: true }).click();
    await page.getByLabel('Previews near steps').uncheck();
    await expect(page.locator('.details img')).toHaveCount(1);
    await page.getByRole('checkbox', { name: 'Step details' }).uncheck();
    await expect(page.getByRole('button', { name: 'Cancel check' })).toBeEnabled();
    await page.getByRole('button', { name: 'Show step details (1)' }).click();
    await expect(page.locator('.details img')).toHaveCount(1);
    await page.getByRole('button', { name: 'Cancel check' }).click();
    await expect(page.getByRole('region', { name: 'Live Playwright check' })).toHaveCount(0);
    expect(requests).toBe(1);
  } finally {
    server.close();
  }
});

test('an immediate retry waits for the cancelled page, then reuses the browser for a fresh preview on the same node', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  let release!: () => void;
  const closing = new Promise<void>(resolve => { release = resolve; });
  let launches = 0;
  let contexts = 0;
  let closes = 0;
  let browserClosed = false;
  const server = await openTrip(page, baseURL!, async options => {
    launches++;
    const browser = await chromium.launch(options);
    return {
      isConnected: () => browser.isConnected(),
      close: () => { browserClosed = true; return browser.close(); },
      newContext: async contextOptions => {
        const first = ++contexts === 1;
        const context = await browser.newContext(contextOptions);
        const close = context.close.bind(context);
        context.close = async () => {
          if (first) await closing;
          await close();
          closes++;
        };
        return context;
      },
    };
  });
  try {
    const generation = await enterReadiness(page);
    const run = page.getByRole('button', { name: 'Run live check' });
    const cancel = page.getByRole('button', { name: 'Cancel check' });
    const heading = page.locator('[data-preview-id]');
    const bubble = page.locator('section.activity-previews__bubble');
    await run.click();
    await expect(bubble.getByRole('img', { name: 'Fill departure depot' })).toBeVisible({ timeout: 12_000 });
    const firstId = await heading.getAttribute('data-preview-id');
    await page.getByRole('button', { name: 'Move Playwright preview to sidebar' }).click();
    await expect(page.locator('.details [data-preview-id]')).toHaveAttribute('data-preview-id', firstId!);
    await cancel.click();
    await expect(heading).toHaveCount(0);
    const reserved = new Promise<void>(resolve => server.once('request', () => resolve()));
    await run.click();
    await reserved;
    await expect(page.getByText('Opening Chromium…')).toBeVisible();
    await expect(heading).not.toHaveAttribute('data-preview-id', firstId!);
    await expect(page.locator('.live-screen img')).toHaveCount(0);
    expect(contexts).toBe(1);

    // A second caller cannot take the retry's reserved slot.
    const response = await fetch('http://127.0.0.1:' + checkPort(server) + '/check?headed=0', {
      headers: { Origin: baseURL!, Accept: 'text/event-stream' },
    });
    expect(await response.text()).toContain('event: busy');
    release();
    await expect(bubble.getByRole('img', { name: 'Open trip entry' })).toBeVisible({ timeout: 12_000 });
    expect(launches).toBe(1);
    expect(contexts).toBe(2);
    expect(closes).toBe(1);
    await expect(page.getByText('Browser check passed.')).toBeVisible({ timeout: 10_000 });
    expect(closes).toBe(2);
    await expect(heading).toHaveCount(0);
    expect(await waitForStableGraph(page)).toBe(generation);
  } finally {
    release();
    server.close();
  }
  // Nothing is left running once the helper stops.
  await expect.poll(() => browserClosed).toBe(true);
});

test('a delayed frame and result cannot revive an expired attempt or overwrite its retry', async ({ page }) => {
  // Control message delivery independently of timers, as during a background-tab stall.
  await page.addInitScript(() => {
    let attempts = 0;
    class Stream extends EventTarget {
      constructor() {
        super();
        window.addEventListener('deliver-' + attempts++, event => {
          const { action, sequence, stalled } = (event as CustomEvent).detail;
          const now = Date.now;
          try {
            if (stalled) Date.now = () => now() + 6000;
            if (!action) this.dispatchEvent(new Event('passed'));
            else {
              const png = document.createElement('canvas').toDataURL().split(',')[1];
              const data = JSON.stringify({ action, sequence, capturedAt: Date.now(), png });
              this.dispatchEvent(new MessageEvent('frame', { data }));
            }
          } finally {
            Date.now = now;
          }
        });
      }
      close() { /* Keep the callbacks to simulate messages already queued at close. */ }
    }
    Object.defineProperty(window, 'EventSource', { value: Stream });
  });
  const deliver = (index: number, action = '', sequence = 1, stalled = false) =>
    page.evaluate(({ index, ...detail }) => window.dispatchEvent(new CustomEvent('deliver-' + index, { detail })),
      { index, action, sequence, stalled });
  await page.goto('/workflows/trip?previewPort=50000');
  const generation = await enterReadiness(page);
  const run = page.getByRole('button', { name: 'Run live check' });
  const step = page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Check legacy UI' });
  await run.press('Enter');
  await deliver(0, 'Original');
  await expect(page.getByRole('img', { name: 'Original' })).toBeVisible();
  await deliver(0, '', 1, true);
  await expect(page.getByText('Preview expired. Check stopped.')).toBeVisible();
  await expect(page.locator('.live-screen img')).toHaveCount(0);
  await expect(step).not.toHaveClass(/\bdone\b/);
  await run.press('Enter');
  await deliver(1, 'Retry');
  await deliver(0, 'Late original', 3);
  await deliver(0);
  await expect(page.getByRole('img', { name: 'Retry' })).toBeVisible();
  await expect(page.locator('.runbar .muted')).toHaveText(/Tick 3\.25$/);
  await expect(step).toHaveClass(/\brunning\b/);
  await deliver(1);
  await expect(step).toHaveClass(/\bdone\b/);
  await expect(page.locator('.live-screen img')).toHaveCount(0);
  expect(await waitForStableGraph(page)).toBe(generation);
});

test('only a transient screenshot failure retries once, without replaying the action', async () => {
  const transient = new Error('page.screenshot: Protocol error (Page.captureScreenshot): Unable to capture screenshot');
  const controller = new AbortController();
  let attempts = 0;
  const image = Buffer.from('one frame');
  const page = { screenshot: async () => {
    if (++attempts === 1) throw transient;
    return image;
  } };
  expect(await captureFrame(page, controller.signal)).toBe(image);
  expect(attempts).toBe(2);

  attempts = 0;
  const failing = { screenshot: async () => { attempts++; throw transient; } };
  await expect(captureFrame(failing, controller.signal)).rejects.toBe(transient);
  expect(attempts).toBe(2);

  attempts = 0;
  const closed = { screenshot: async () => { attempts++; throw new Error('Page closed'); } };
  await expect(captureFrame(closed, controller.signal)).rejects.toThrow('Page closed');
  expect(attempts).toBe(1);

  attempts = 0;
  const capture = captureFrame(failing, controller.signal);
  controller.abort();
  await expect(capture).rejects.toThrow(/aborted/i);
  expect(attempts).toBe(1);
});
