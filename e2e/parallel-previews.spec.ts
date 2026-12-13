import { expect, test, type Page } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

async function openExample(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/workflows/trip');
  const generation = await waitForStableGraph(page);
  await page.getByRole('button', { name: 'Preview parallel steps' }).click();
  await waitForStableGraph(page, generation);
  const cards = page.locator('section.bubble');
  await expect(cards).toHaveCount(2);
  return cards;
}

async function checkPointer(page: Page, title: string) {
  const pointer = await page.locator('.pointer').boundingBox();
  const target = await page.locator('.graph-canvas__mermaid .node').filter({ hasText: title }).boundingBox();
  expect(pointer!.x + pointer!.width).toBeLessThan(target!.x);
  expect(Math.abs(pointer!.y + pointer!.height / 2 - (target!.y + target!.height / 2))).toBeLessThan(6);
}

test('enlarge, switch and restore preserve the graph and each scrolling preview', async ({ page }) => {
  const cards = await openExample(page);
  const svg = await page.locator('.graph-canvas__mermaid > svg').elementHandle();
  const camera = page.locator('.graph-camera__scene');
  const before = await camera.evaluate(el => el.style.transform);
  await page.getByTitle('Enlarge Playwright preview').click();
  await expect(cards).toHaveCount(1);
  const bounds = await cards.boundingBox();
  await checkPointer(page, 'Verify trip in UI');
  const sql = page.getByRole('tab', { name: 'SQL' });
  const browser = page.getByRole('tab', { name: 'Playwright' });
  await browser.press('ArrowRight');
  await expect(sql).toBeFocused();
  await expect(sql).toHaveAttribute('aria-selected', 'true');
  await checkPointer(page, 'Poll SQL cache');
  expect(await cards.boundingBox()).toEqual(bounds);
  const list = page.locator('.body:has(.rows)');
  await list.hover();
  await page.mouse.wheel(0, 90);
  await expect.poll(() => list.evaluate(el => el.scrollTop)).toBe(90);
  await browser.click();
  await sql.click();
  await expect.poll(() => list.evaluate(el => el.scrollTop)).toBe(90);
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect(sql).toHaveAttribute('aria-selected', 'true');
  await page.getByTitle('Restore preview').click();
  await expect(cards).toHaveCount(2);
  await expect.poll(() => list.evaluate(el => el.scrollTop)).toBe(90);
  await expect(page.getByTitle('Enlarge SQL preview')).toBeFocused();
  expect(await camera.evaluate(el => el.style.transform)).toBe(before);
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect(cards).toHaveCount(0);
  await expect(page.locator('.graph-canvas__mermaid .node.running')).toHaveCount(0);
  expect(await svg!.evaluate(el => el.isConnected)).toBe(true);
});

test('zoom merges and separates cards, panning off screen falls back to details', async ({ page }) => {
  const cards = await openExample(page);
  await page.getByTitle('Zoom out').click();
  await page.getByTitle('Zoom out').click();
  await expect(page.getByRole('tab', { name: 'SQL' })).toBeVisible();
  await page.getByRole('tab', { name: 'SQL' }).click();
  await checkPointer(page, 'Poll SQL cache');
  await page.getByTitle('Zoom in').click();
  await page.getByTitle('Zoom in').click();
  await expect(cards).toHaveCount(2);
  const area = (await page.locator('.graph-canvas__viewport').boundingBox())!;
  await page.mouse.move(area.x + 100, area.y + 100);
  await page.mouse.down();
  await page.mouse.move(area.x + 820, area.y + 100, { steps: 12 });
  await page.mouse.up();
  await expect(cards).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'SQL activity' })).toContainText('No match');
  await expect(page.getByRole('region', { name: 'Playwright activity' })).toContainText('North depot');
  await page.getByRole('button', { name: 'Back to overview' }).click();
  await expect(page.getByRole('button', { name: /Open Parallel synchronization/ })).toBeVisible();
  await page.getByRole('region', { name: 'Simulation controls' }).getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('.activity')).toHaveCount(0);
});

test('a single preview with no space to grow enlarges on request and closes on Escape', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/workflows/trip');
  const generation = await waitForStableGraph(page);
  await page.getByRole('button', { name: 'Preview browser step' }).click();
  await page.getByRole('button', { name: /Open Feature readiness/ }).click();
  await waitForStableGraph(page, generation);
  const enlarge = page.getByTitle('Enlarge Playwright preview');
  await enlarge.click();
  await expect(page.getByRole('dialog')).toContainText('North depot');
  await page.keyboard.press('Escape');
  await expect(enlarge).toBeFocused();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('section.bubble')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Playwright activity' })).toContainText('North depot');
});

test('the opening comparison stays in view when a desktop becomes a phone', async ({ page }) => {
  const cards = await openExample(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(cards).toHaveCount(1);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(cards).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'SQL activity' })).toContainText('No match');
  const nodes = page.locator('.graph-canvas__mermaid .node');
  await expect(nodes).toHaveCount(4);
  // Chromium rounds SVG intersection ratios just below one at fractional scale.
  for (const node of await nodes.all()) await expect(node).toBeInViewport({ ratio: 0.99999 });
});
