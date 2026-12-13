import { expect, test, type Page } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';
import { expectWholeGraph } from './fixtures/graph-bounds';

const SCENE = '.graph-camera__scene';
const NODE = SCENE + ' .graph-canvas__mermaid g.node';
const link = (page: Page) => new URL(page.url()).searchParams.get('camera');

/** Read the visible transform in scene fractions, independent of viewport size. */
async function position(page: Page) {
  return page.locator(SCENE).evaluate(scene => {
    const rect = scene.getBoundingClientRect();
    const vp = scene.parentElement!.getBoundingClientRect();
    const scale = new DOMMatrix(getComputedStyle(scene).transform).a;
    return {
      x: +((vp.x + vp.width / 2 - rect.x) / rect.width).toFixed(3),
      y: +((vp.y + vp.height / 2 - rect.y) / rect.height).toFixed(3),
      scale: +scale.toFixed(4),
    };
  });
}

test('manual views survive Back, Forward, resize and a copied link without adding zoom entries', async ({ page }) => {
  await page.goto('/workflows/trip?keep=ok#note');
  let generation = await waitForStableGraph(page);
  await page.getByTitle('Zoom out').click();
  expect(link(page)).toBeNull();
  const options = page.getByRole('button', { name: 'Options', exact: true });
  await options.click();
  await page.getByLabel('Keep view in URL').check();
  await options.click();
  await expect.poll(() => link(page)).toContain('~root~');
  const box = (await page.locator('.graph-camera__viewport').boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + 90);
  await page.mouse.down();
  await page.mouse.move(box.x + 90, box.y + 75, { steps: 4 });
  await page.mouse.up();
  const root = await position(page);
  const history = await page.evaluate(() => window.history.length);
  await page.locator(NODE).filter({ hasText: 'Feature readiness' }).dblclick();
  generation = await waitForStableGraph(page, generation);
  await expect.poll(() => link(page)).toContain('~trip-1-phase-0~');
  await page.getByTitle('Zoom out').click();
  await page.getByTitle('Zoom out').click();
  await expect.poll(() => link(page)).toMatch(/~trip-1-phase-0~[^~]+,/);
  const child = await position(page);
  const url = page.url();
  expect(new URL(url).searchParams.get('keep')).toBe('ok');
  expect(new URL(url).hash).toBe('#note');
  expect(await page.evaluate(() => window.history.length)).toBe(history + 1);
  await page.setViewportSize({ width: 1410, height: 860 });
  await page.goBack();
  generation = await waitForStableGraph(page, generation);
  await expect.poll(() => position(page)).toEqual(root);
  await page.goForward();
  await waitForStableGraph(page, generation);
  await expect.poll(() => position(page)).toEqual(child);
  await page.goto('about:blank');
  await page.goto(url);
  await waitForStableGraph(page);
  await expect(page.locator(NODE)).toHaveCount(4);
  await expect.poll(() => position(page)).toEqual(child);
  await page.getByTitle('Fit all').click();
  await expect.poll(() => link(page)).toMatch(/~fit$/);
  await expectWholeGraph(page);
  await options.click();
  await page.getByLabel('Keep view in URL').uncheck();
  await expect.poll(() => link(page)).toBeNull();
  await expect(page).toHaveURL(/trip\?keep=ok#note$/);
});

test('random links keep the fixture and reject stale paths and cameras', async ({ page }) => {
  await page.goto('/workflows/trip?seed=4242&size=small&direction=TD&view=subflows&scenario=Playwright');
  let generation = await waitForStableGraph(page);
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await page.getByLabel('Keep view in URL').check();
  await page.locator(NODE).first().dblclick();
  generation = await waitForStableGraph(page, generation);
  await page.getByTitle('Zoom out').click();
  await expect.poll(() => link(page)).toMatch(/~rnd-4242-p\d+~[^~]+,/);
  const original = new URL(page.url());
  const camera = link(page)!;
  await page.reload();
  await waitForStableGraph(page);
  await expect(page.getByRole('navigation', { name: 'Subgraph path' })).toBeVisible();
  await expect.poll(() => link(page)).toBe(camera);
  await expect(page.getByLabel('Seed')).toHaveValue('4242');
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Layout', exact: true })).toHaveValue('TD');
  original.searchParams.set('camera', camera.replace(/~rnd-4242-p\d+~/, '~rnd-4242-p9999~'));
  await page.goto(original.toString());
  await waitForStableGraph(page);
  await expect(page.getByRole('navigation', { name: 'Subgraph path' })).toHaveCount(0);
  await expectWholeGraph(page);
  original.searchParams.set('camera', camera);
  original.searchParams.set('seed', '4243');
  await page.goto(original.toString());
  await waitForStableGraph(page);
  await expect(page.getByRole('navigation', { name: 'Subgraph path' })).toHaveCount(0);
  await expectWholeGraph(page);
});

test('follow frames running steps together, pauses on zoom and falls back on a narrow screen', async ({ page }) => {
  await page.setViewportSize({ width: 1840, height: 1120 });
  await page.goto('/graph-interactions/subgraphs');
  const generation = await waitForStableGraph(page);
  const running = page.locator(NODE + '.running');
  await expect(running).toHaveCount(3);
  const initial = await position(page);
  await page.getByLabel('Follow execution').check();
  await expect.poll(async () => (await position(page)).scale).toBeGreaterThan(initial.scale);
  const allVisible = () => running.evaluateAll(nodes => {
    const viewport = document.querySelector('.graph-camera__viewport')!.getBoundingClientRect();
    return nodes.every(node => {
      const rect = node.getBoundingClientRect();
      return rect.left >= viewport.left && rect.right <= viewport.right &&
        rect.top >= viewport.top && rect.bottom <= viewport.bottom;
    });
  });
  await expect.poll(allVisible).toBe(true);
  const banner = page.locator('mr-graph-banner');
  await expect(banner).not.toContainText('other steps running');
  await page.getByTitle('Zoom out').click();
  await expect(banner).toContainText('Following paused');
  const paused = await position(page);
  await page.getByRole('button', { name: 'Step forward' }).click();
  await expect.poll(() => position(page)).toEqual(paused);
  await banner.getByRole('button').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(banner).toContainText('2 other steps running');
  await page.setViewportSize({ width: 1840, height: 1120 });
  await expect(banner.locator('[data-banner]')).toHaveCount(0);
  await expect.poll(allVisible).toBe(true);
  expect(await waitForStableGraph(page)).toBe(generation);
});
