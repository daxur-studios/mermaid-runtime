import { expect, test } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';
import { expectWholeGraph } from './fixtures/graph-bounds';

const NODES = '.graph-camera__scene .graph-canvas__mermaid g.node';

test('drill-down, return, resize and changing the fixture fit automatically', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('/workflows/trip');
  let generation = await waitForStableGraph(page);
  await expectWholeGraph(page);
  await expect(page.locator('mr-minimap')).toHaveCount(0);
  const scene = page.locator('.graph-camera__scene');
  const transform = () => scene.evaluate(element => (element as HTMLElement).style.transform);
  const initial = await transform();
  await page.locator(NODES).filter({ hasText: 'Feature readiness' }).dblclick();
  generation = await waitForStableGraph(page, generation);
  await expectWholeGraph(page);
  const fitted = await transform();
  await page.getByTitle('Zoom in').click();
  await expect.poll(transform).not.toBe(fitted);
  const manual = await transform();
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect(page.locator(NODES + '.running')).toHaveCount(1);
  expect(await transform()).toBe(manual);
  await page.getByRole('button', { name: 'Back to overview' }).click();
  generation = await waitForStableGraph(page, generation);
  await expectWholeGraph(page);
  expect(await transform()).toBe(initial);
  await page.setViewportSize({ width: 390, height: 844 });
  await expectWholeGraph(page);
  await expect(page.locator('.details')).toBeInViewport();
  await page.getByRole('button', { name: 'Random graph', exact: true }).click();
  await waitForStableGraph(page, generation);
  await expectWholeGraph(page);
});

test('a replacement discards stale crumbs and subsequent nested paths remain usable', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs');
  let generation = await waitForStableGraph(page);
  const crumbs = page.getByRole('navigation', { name: 'Subgraph path' });
  const enter = async (title: string) => {
    await page.locator(NODES).filter({ hasText: title }).dblclick();
    generation = await waitForStableGraph(page, generation);
    await expectWholeGraph(page);
  };
  await enter('Build pipeline');
  await page.getByLabel('Scenario', { exact: true }).selectOption('publishing');
  generation = await waitForStableGraph(page, generation);
  await expect(crumbs).toHaveCount(0);
  await enter('Run content pipeline');
  await enter('Fact check');
  await expect(crumbs.getByRole('button')).toHaveCount(3);
  await expect(page.locator(NODES)).toHaveCount(2);
  await crumbs.getByRole('button').first().click();
  generation = await waitForStableGraph(page, generation);
  await expectWholeGraph(page);
  await enter('Run content pipeline');
  await enter('Fact check');
  await page.getByLabel('Scenario', { exact: true }).selectOption('stacked');
  await waitForStableGraph(page, generation);
  await expect(crumbs).toHaveCount(0);
  await expectWholeGraph(page);
});

test('inline thumbnails update status in place and disappear when disabled', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs');
  const generation = await waitForStableGraph(page);
  const toggle = page.getByLabel('Inline preview');
  await toggle.check();
  const previewGeneration = await waitForStableGraph(page, generation);
  const preview = page.locator(NODES).filter({ hasText: 'Build pipeline' }).locator('.gp-simple-root svg');
  await expect(preview.locator('.node.done')).toHaveCount(1);
  const original = await preview.elementHandle();
  const active = preview.locator('.node.running circle');
  const colour = await active.evaluate(circle => getComputedStyle(circle).fill);
  const completed = await preview.locator('.node.done circle').evaluate(circle => getComputedStyle(circle).fill);
  expect(completed).not.toBe(colour);
  await page.getByRole('button', { name: 'Step forward' }).click();
  await expect(preview.locator('.node.done')).toHaveCount(2);
  // The status class changes before the fill transition finishes.
  await expect(preview.locator('.node.done circle').last()).toHaveCSS('fill', completed);
  expect(await preview.evaluate((svg, first) => svg === first, original)).toBe(true);
  expect(await waitForStableGraph(page)).toBe(previewGeneration);
  await toggle.uncheck();
  await waitForStableGraph(page, previewGeneration);
  await expect(page.locator('.gp-simple-root')).toHaveCount(0);
});

test('Trip remembers each manual view and discards both on a fresh run', async ({ page }) => {
  await page.goto('/workflows/trip');
  let generation = await waitForStableGraph(page);
  const transform = () => page.locator('.graph-camera__scene').evaluate(scene => (scene as HTMLElement).style.transform);
  const original = await transform();
  const enter = async () => {
    await page.locator(NODES).filter({ hasText: 'Feature readiness' }).dblclick();
    generation = await waitForStableGraph(page, generation);
  };
  await page.getByTitle('Zoom out').click();
  await expect.poll(transform).not.toBe(original);
  const zoomed = await transform();
  const viewport = page.locator('.graph-camera__viewport');
  const box = (await viewport.boundingBox())!;
  await page.mouse.move(box.x + 50, box.y + 90);
  await page.mouse.down();
  await page.mouse.move(box.x + 95, box.y + 70, { steps: 4 });
  await page.mouse.up();
  await expect.poll(transform).not.toBe(zoomed);
  const parent = await transform();
  await enter();
  const childFit = await transform();
  await page.getByTitle('Zoom in').click();
  // The click can resolve before Angular writes the new transform to the scene.
  await expect.poll(transform).not.toBe(childFit);
  const child = await transform();
  await page.getByRole('navigation', { name: 'Subgraph path' }).getByRole('button').first().click();
  generation = await waitForStableGraph(page, generation);
  await expect.poll(transform).toBe(parent);
  await enter();
  await expect.poll(transform).toBe(child);
  await page.getByRole('region', { name: 'Simulation controls' }).getByRole('button', { name: 'Reset', exact: true }).click();
  generation = await waitForStableGraph(page, generation);
  await expect.poll(transform).toBe(original);
  await enter();
  await expect.poll(transform).toBe(childFit);
});

test('the wrapper restores nested views after skipping a level in the breadcrumb', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs');
  let generation = await waitForStableGraph(page);
  await page.getByLabel('Scenario', { exact: true }).selectOption('publishing');
  generation = await waitForStableGraph(page, generation);
  const enter = async (title: string) => {
    await page.locator(NODES).filter({ hasText: title }).dblclick();
    generation = await waitForStableGraph(page, generation);
  };
  const transform = () => page.locator('.graph-camera__scene').evaluate(scene => (scene as HTMLElement).style.transform);
  const manuallyZoom = async () => {
    const before = await transform();
    await page.getByTitle('Zoom out').click();
    await expect.poll(transform).not.toBe(before);
    return transform();
  };
  const root = await manuallyZoom();
  await enter('Run content pipeline');
  const middle = await manuallyZoom();
  await enter('Fact check');
  const inner = await manuallyZoom();
  await page.getByRole('navigation', { name: 'Subgraph path' }).getByRole('button').first().click();
  generation = await waitForStableGraph(page, generation);
  await expect.poll(transform).toBe(root);
  await enter('Run content pipeline');
  await expect.poll(transform).toBe(middle);
  await enter('Fact check');
  await expect.poll(transform).toBe(inner);
});
