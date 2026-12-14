import { expect, test, type Locator } from '@playwright/test';

test.use({ viewport: { width: 1440, height: 900 } });

/** A point beyond typing, before the end of the local six-second recording. */
const SEEK_SECONDS = 4;

async function pauseAtResult(video: Locator) {
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  await video.evaluate((v: HTMLVideoElement, time) => {
    v.pause();
    v.currentTime = time;
  }, SEEK_SECONDS);
  await expectPaused(video);
}

async function expectPaused(video: Locator) {
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) =>
    v.readyState >= v.HAVE_CURRENT_DATA && !v.seeking && v.paused ? v.currentTime : -1)).toBeCloseTo(SEEK_SECONDS, 1);
}

test('three parallel cards display a still, animated pixels and playable video until completion', async ({ page }) => {
  await page.goto('/workflows/media');
  const cards = page.locator('section.activity-previews__bubble');
  await expect(cards).toHaveCount(3);
  const still = cards.getByRole('img', { name: /empty departure/ });
  const gif = cards.getByRole('img', { name: /Typing North/ });
  await expect(still).toHaveJSProperty('naturalWidth', 512);
  await expect(gif).toHaveJSProperty('naturalWidth', 512);
  const video = cards.locator('video');
  await expect(video).toHaveJSProperty('controls', true);
  await expect(video).toHaveJSProperty('muted', true);
  await expect(video).toHaveJSProperty('loop', true);
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.currentTime)).toBeGreaterThan(0);
  const first = await gif.screenshot();
  await expect.poll(async () => (await gif.screenshot()).equals(first)).toBe(false);

  const original = await video.elementHandle();
  const svg = await page.locator('.graph-canvas__mermaid > svg').elementHandle();
  await page.getByRole('button', { name: 'Finish checks' }).click();
  await expect(page.locator('mr-media-preview')).toHaveCount(0);
  expect(await original!.evaluate((v: HTMLVideoElement) => v.paused && !v.hasAttribute('src'))).toBe(true);
  expect(await svg!.evaluate(el => el.isConnected)).toBe(true);
  await page.getByRole('button', { name: 'Run again' }).click();
  await expect(cards).toHaveCount(3);
  await expect(video).toHaveJSProperty('paused', false);
});

test('video keeps its position through grouping, tab changes, enlargement and sidebar moves', async ({ page }) => {
  await page.goto('/workflows/media');
  const video = page.locator('mr-media-preview video');
  await pauseAtResult(video);
  await page.getByRole('button', { name: 'Group previews' }).click();
  const tab = page.getByRole('tab', { name: 'Video' });
  await tab.click();
  await expectPaused(video);
  await page.getByRole('tab', { name: 'GIF' }).click();
  await expect(video).toHaveCount(0);
  await expect(page.getByRole('img', { name: /Typing North/ })).toBeVisible();
  await tab.click();
  await expectPaused(video);
  const width = (await video.boundingBox())!.width;
  await page.getByRole('button', { name: 'Enlarge Video preview' }).click();
  await expectPaused(video);
  expect((await video.boundingBox())!.width).toBeGreaterThan(width);
  await page.getByRole('button', { name: 'Restore preview' }).click();
  await page.getByRole('button', { name: 'Move Video preview to sidebar' }).click();
  await expectPaused(page.locator('aside video'));
  await page.getByRole('button', { name: 'Enlarge Video preview' }).click();
  await expectPaused(page.getByRole('dialog').locator('video'));
  await page.keyboard.press('Escape');
  await expectPaused(page.locator('aside video'));
  await page.getByRole('button', { name: 'Allow Video preview near step' }).click();
  await expectPaused(page.locator('mr-activity-previews[overlay] video'));
  await page.getByRole('button', { name: 'Spread out' }).click();
  await expect(page.locator('section.activity-previews__bubble')).toHaveCount(3);
  await expectPaused(video);
});

test('reduced motion waits for the viewer to start GIF and video playback', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/workflows/media');
  const video = page.locator('video');
  await expect.poll(() => video.evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(0);
  await expect(video).toHaveJSProperty('paused', true);
  const gif = page.getByRole('img', { name: /Typing North/ });
  await expect(gif).toHaveCount(0);
  await page.getByRole('button', { name: 'Play GIF' }).click();
  await expect(gif).toHaveJSProperty('naturalWidth', 512);
  await page.getByRole('button', { name: 'Group previews' }).click();
  await page.getByRole('tab', { name: 'GIF' }).click();
  await expect(gif).toHaveJSProperty('naturalWidth', 512);
  await page.getByRole('button', { name: 'Hide GIF' }).click();
  await expect(gif).toHaveCount(0);
  await page.getByRole('tab', { name: 'Video' }).click();
  await page.getByRole('tab', { name: 'GIF' }).click();
  await expect(page.getByRole('button', { name: 'Play GIF' })).toBeVisible();
});

test('leaving a video tab releases the player and returning resumes playback', async ({ page }) => {
  await page.goto('/workflows/media');
  await page.getByRole('button', { name: 'Group previews' }).click();
  const tab = page.getByRole('tab', { name: 'Video' });
  await tab.click();
  const video = page.locator('video');
  await expect(video).toHaveJSProperty('paused', false);
  const player = await video.elementHandle();
  await page.getByRole('tab', { name: 'Screenshot' }).click();
  await expect(video).toHaveCount(0);
  expect(await player!.evaluate((v: HTMLVideoElement) => v.paused && !v.hasAttribute('src'))).toBe(true);
  await tab.click();
  await expect(video).toHaveJSProperty('paused', false);
});

test('a broken screenshot or recording can be retried without disturbing the other cards', async ({ page }) => {
  for (const path of ['entry.png', 'route.webm']) {
    await page.route('**/media/' + path, route => route.fulfill({ status: 404 }), { times: 1 });
  }
  await page.goto('/workflows/media');
  const failed = page.getByText(/Preview unavailable/);
  await expect(failed).toHaveCount(2);
  await expect(page.getByRole('img', { name: /Typing North/ })).toBeVisible();
  const retry = page.getByRole('button', { name: 'Retry' });
  await retry.first().click();
  await retry.first().click();
  await expect(failed).toHaveCount(0);
  await expect(page.getByRole('img', { name: /empty departure/ })).toHaveJSProperty('naturalWidth', 512);
  await expect(page.locator('video')).toHaveJSProperty('paused', false);
});
