import { expect, test, type Page } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

async function openExample(page: Page, count = 2) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/workflows/trip');
  const generation = await waitForStableGraph(page);
  if (count !== 2) await page.getByLabel('Parallel steps', { exact: true }).selectOption({ label: count + ' steps' });
  await page.getByRole('button', { name: 'Preview parallel steps' }).click();
  await waitForStableGraph(page, generation);
  const cards = page.locator('section.activity-previews__bubble');
  if (count <= 5) await expect(cards).toHaveCount(2);
  else await checkLayout(page, 5);
  return cards;
}

async function checkPointer(page: Page, title: string) {
  // The tab event and Angular's next painted pointer can span two browser frames.
  await expect.poll(async () => {
    const pointer = await page.locator('.activity-previews__pointer').boundingBox();
    const target = await page.locator('.graph-canvas__mermaid .node').filter({ hasText: title }).boundingBox();
    if (!pointer || !target || pointer.x + pointer.width >= target.x) return Infinity;
    return Math.abs(pointer.y + pointer.height / 2 - (target.y + target.height / 2));
  }).toBeLessThan(6);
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
  const list = page.locator('.activity-previews__body:has(.rows)');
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

test('moving one tab to details keeps both steps running and restores the active tab', async ({ page }) => {
  const cards = await openExample(page);
  const svg = await page.locator('.graph-canvas__mermaid > svg').elementHandle();
  const camera = () => page.locator('.graph-camera__scene').evaluate(el => el.style.transform);
  const before = await camera();
  await page.getByTitle('Enlarge Playwright preview').click();
  const sql = page.getByRole('tab', { name: 'SQL' });
  await sql.click();
  const move = page.getByRole('button', { name: 'Move SQL preview to sidebar' });
  await move.press('Enter');
  const panel = page.getByRole('region', { name: 'SQL activity' });
  await expect(panel.locator('[data-preview-id]')).toBeFocused();
  await expect(panel).toContainText('No match');
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText('North depot');
  await expect(page.locator('.rows')).toHaveCount(1);
  await expect(page.locator('.graph-canvas__mermaid .node.running')).toHaveCount(2);
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect(panel).toBeVisible();
  await panel.getByRole('button', { name: 'Allow SQL preview near step' }).press('Enter');
  await expect(sql).toHaveAttribute('aria-selected', 'true');
  await expect(sql).toBeFocused();
  await checkPointer(page, 'Poll SQL cache');
  await expect(panel).toHaveCount(0);
  expect(await camera()).toBe(before);
  expect(await svg!.evaluate(el => el.isConnected)).toBe(true);
  await move.click();
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect(page.locator('[data-preview-id]')).toHaveCount(0);
});

test('a dismissed attempt survives changes of level, sidebar and zoom but expires on reset', async ({ page }) => {
  const cards = await openExample(page);
  const options = page.getByRole('button', { name: 'Options', exact: true });
  await options.click();
  await page.getByRole('checkbox', { name: 'Step details' }).uncheck();
  await options.click();
  const move = page.getByRole('button', { name: 'Move Playwright preview to sidebar' });
  await move.press('Enter');
  const show = page.getByRole('button', { name: 'Show step details (2)' });
  await expect(show).toBeFocused();
  await show.click();
  const restore = page.getByRole('button', { name: 'Allow Playwright preview near step' });
  await expect(restore).toBeVisible();
  await page.getByTitle('Zoom out').click();
  await page.getByTitle('Zoom in').click();
  await page.getByRole('button', { name: 'Back to overview' }).click();
  await page.getByRole('button', { name: /Open Parallel synchronization/ }).click();
  await waitForStableGraph(page);
  await expect(restore).toBeVisible();
  await options.click();
  await page.getByLabel('Previews near steps').uncheck();
  await expect(restore).toHaveCount(0);
  await page.getByLabel('Previews near steps').check();
  await options.click();
  await expect(restore).toBeVisible();
  await expect(move).toHaveCount(0);
  await page.getByRole('region', { name: 'Simulation controls' }).getByRole('button', { name: 'Reset' }).click();
  await waitForStableGraph(page);
  await page.getByRole('button', { name: 'Preview parallel steps' }).click();
  await expect(cards).toHaveCount(2);
  await expect(move).toBeVisible();
  await expect(restore).toHaveCount(0);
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
  await expect(page.locator('section.activity-previews__bubble')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Playwright activity' })).toContainText('North depot');
});

test('the host panel can enlarge evidence on its own and restore the same active graph', async ({ page }) => {
  const cards = await openExample(page);
  const svg = await page.locator('.graph-canvas__mermaid > svg').elementHandle();
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  const floating = page.getByLabel('Previews near steps');
  await floating.uncheck();
  await expect(cards).toHaveCount(0);
  const panel = page.getByRole('region', { name: 'SQL activity' });
  const enlarge = panel.getByTitle('Enlarge SQL preview');
  await enlarge.click();
  await expect(page.getByRole('dialog')).toContainText('No match');
  await expect(page.locator('.rows')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(enlarge).toBeFocused();
  await expect(panel).toContainText('No match');
  await floating.check();
  // Closing Options restores the original height and space for two cards.
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await expect(cards).toHaveCount(2);
  await expect(page.locator('.details .rows')).toHaveCount(0);
  expect(await svg!.evaluate(el => el.isConnected)).toBe(true);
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

/** Check actual SVG and overlay extents, including the wrapped phone breadcrumb. */
async function checkLayout(page: Page, expected: number) {
  await expect.poll(() => page.locator('.graph-canvas__viewport').evaluate((viewport, count) => {
    const area = viewport.getBoundingClientRect();
    const cards = Array.from(viewport.querySelectorAll('section.activity-previews__bubble'));
    const nodes = Array.from(viewport.querySelectorAll('.graph-canvas__mermaid .node'));
    const controls = Array.from(viewport.querySelectorAll('.graph-breadcrumb, .graph-camera__controls'));
    const touches = (a: DOMRect, b: DOMRect) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
    const steps = cards.reduce((sum, card) => sum + (card.querySelectorAll('[role=tab]').length || 1), 0);
    if (steps !== count) return 'shown ' + steps;
    for (const item of [...nodes, ...cards]) {
      const rect = item.getBoundingClientRect();
      if (rect.left < area.left || rect.top < area.top || rect.right > area.right || rect.bottom > area.bottom) return 'clipped';
      if ([...cards, ...controls].some(el => el !== item && touches(rect, el.getBoundingClientRect()))) return 'collision';
    }
    for (const card of cards) {
      const bounds = card.getBoundingClientRect();
      if (Array.from(card.querySelectorAll('button')).some(el => el.getBoundingClientRect().right > bounds.right)) return 'hidden button';
      const edge = card.querySelector('.activity-previews__pointer')?.getAttribute('data-side');
      if (edge !== 'right') return 'card over outgoing edges';
    }
    return 'clear';
  }, expected)).toBe('clear');
}

for (const count of [3, 4, 5]) {
  test(count + ' nested checks keep the join clear and return through both levels', async ({ page }) => {
    const cards = await openExample(page, count);
    await expect(page.locator('.graph-canvas__mermaid .node.running')).toHaveCount(count);
    await checkLayout(page, count);
    const trail = page.getByRole('navigation', { name: 'Subgraph path' });
    await trail.getByRole('button', { name: 'Parallel synchronization' }).click();
    await waitForStableGraph(page);
    await expect(cards).toHaveCount(0);
    await expect(page.locator('.details .activity')).toHaveCount(count);
    await page.getByRole('button', { name: 'Open Concurrent checks · ' + count + ' active' }).click();
    await waitForStableGraph(page);
    await expect(page.locator('.graph-canvas__mermaid .node.running')).toHaveCount(count);
    await page.getByRole('button', { name: 'Back to overview' }).click();
    await expect(page.getByRole('button', { name: 'Open Parallel synchronization · ' + count + ' active' })).toBeVisible();
    await page.getByRole('region', { name: 'Simulation controls' }).getByRole('button', { name: 'Reset' }).click();
    await expect(page.locator('.details .activity')).toHaveCount(0);
    await expect(page.locator('.runbar')).toContainText('24 total steps');
  });
}

test('five checks retain independent tabs and table scroll as other steps complete', async ({ page }) => {
  const cards = await openExample(page, 5);
  const svg = await page.locator('.graph-canvas__mermaid > svg').elementHandle();
  const tab = (name: string) => page.getByRole('tab', { name, exact: true });
  await tab('Cache').click();
  await tab('Depot').click();
  await expect(tab('Cache')).toHaveAttribute('aria-selected', 'true');
  await page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Poll SQL routes' }).click();
  await expect(tab('Routes')).toHaveAttribute('aria-selected', 'true');
  const table = page.locator('.activity-previews__body:has(table)');
  const position = () => table.evaluate(el => [el.scrollLeft, el.scrollTop]);
  await table.evaluate(el => el.scrollTo(38, 82));
  await expect.poll(position).toEqual([38, 82]);
  await tab('Depot').click();
  await tab('Routes').click();
  await expect.poll(position).toEqual([38, 82]);
  await tab('Playwright').click();
  await page.getByTitle('Enlarge Playwright preview').click();
  await expect(cards).toHaveCount(1);
  await checkLayout(page, 5);
  await tab('Playwright').press('End');
  await expect(tab('Depot')).toBeFocused();
  await checkPointer(page, 'Await depot event');
  await tab('Depot').press('ArrowLeft');
  await expect(tab('Routes')).toBeFocused();
  await checkPointer(page, 'Poll SQL routes');
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect(page.locator('.graph-canvas__mermaid .node.running')).toHaveCount(4);
  await expect(tab('Routes')).toHaveAttribute('aria-selected', 'true');
  await expect(tab('Trip')).toHaveCount(0);
  await expect(page.getByRole('table')).toBeVisible();
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect(cards).toHaveCount(0);
  expect(await svg!.evaluate(el => el.isConnected)).toBe(true);
});

test('five checks group on a laptop and fall back to details on a phone', async ({ page }) => {
  const cards = await openExample(page, 5);
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(cards).toHaveCount(1);
  await checkLayout(page, 5);
  await page.getByRole('tab', { name: 'Depot' }).click();
  await checkPointer(page, 'Await depot event');
  await expect(page.locator('.details h2')).toHaveText('Await depot event');
  await page.setViewportSize({ width: 390, height: 844 });
  await checkLayout(page, 0);
  await expect(page.locator('.details .activity')).toHaveCount(5);
  await expect(page.locator('.details table')).toBeAttached();
  await page.setViewportSize({ width: 1440, height: 900 });
  await checkLayout(page, 5);
  await expect(page.getByRole('tab', { name: 'Depot' })).toHaveAttribute('aria-selected', 'true');
});

for (const count of [6, 7]) {
  test(count + ' concurrent checks keep the wide route table accessible beside its step', async ({ page }) => {
    const cards = await openExample(page, count);
    await expect(page.locator('.details [data-preview-id]')).toHaveCount(count - 5);
    await page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Poll SQL routes' }).click();
    await expect(cards.getByRole('table')).toBeVisible();
    await checkLayout(page, 5);
  });
}

test('eight checks share five places without losing evidence or moving the camera', async ({ page }) => {
  const cards = await openExample(page, 8);
  const svg = await page.locator('.graph-canvas__mermaid > svg').elementHandle();
  const camera = () => page.locator('.graph-camera__scene').evaluate(el => el.style.transform);
  const before = await camera();
  const sidebar = page.locator('.details [data-preview-id]');
  const node = (name: string) => page.locator('.graph-canvas__mermaid .node').filter({ hasText: name });
  const ids = Array.from({ length: 8 }, (_, i) => 'trip-1-phase-4-step-' + i);
  const represented = () => page.locator('[data-preview-id]').evaluateAll(els =>
    els.map(el => el.getAttribute('data-preview-id')).sort());
  await expect(sidebar).toHaveText(['CLI', 'Logs', 'Check']);
  await node('Verify depot').click();
  await expect(sidebar).toHaveText(['Depot', 'CLI', 'Logs']);
  await expect(cards.filter({ hasText: 'Submit trip leg' })).toContainText('North depot');
  await checkLayout(page, 5);
  await expect.poll(represented).toEqual(ids);
  await node('Watch trip events').click();
  await expect(sidebar).toHaveText(['Depot', 'CLI', 'Check']);
  await expect(cards.filter({ hasText: '1042 received' })).toBeVisible();
  await page.getByTitle('Move Logs preview to sidebar').click();
  await expect(sidebar).toHaveText(['Depot', 'CLI', 'Logs']);
  await page.getByTitle('Allow Logs preview near step').click();
  await expect(sidebar).toHaveText(['Depot', 'CLI', 'Check']);
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect.poll(represented).toEqual(ids.filter(id => id !== ids[2]));
  await expect(cards.filter({ hasText: '1042 indexed' })).toBeVisible();
  await checkLayout(page, 5);
  expect(await camera()).toBe(before);
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect.poll(represented).toEqual([]);
  await expect(page.locator('.details')).toContainText('1042 saved');
  expect(await svg!.evaluate(el => el.isConnected)).toBe(true);
});

test('a crowded bookmark falls back on a phone and remembers the selection on return', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/workflows/trip?camera=v1~checks-8~LR~subflows~alternate~normal~10~trip-1-phase-4/trip-1-phase-4-checks~fit');
  await waitForStableGraph(page);
  await checkLayout(page, 5);
  await page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Verify depot' }).click();
  await expect(page.getByTitle('Move Check preview to sidebar')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await checkLayout(page, 0);
  await expect(page.locator('.details [data-preview-id]')).toHaveCount(8);
  await page.setViewportSize({ width: 1440, height: 900 });
  await checkLayout(page, 5);
  await expect(page.getByTitle('Move Check preview to sidebar')).toBeVisible();
});

test('a copied camera link reopens the five-step sample and its manual view', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/workflows/trip?camera=v1~checks-5~LR~subflows~alternate~normal~10~trip-1-phase-4/trip-1-phase-4-checks~fit');
  await waitForStableGraph(page);
  await checkLayout(page, 5);
  const camera = () => new URL(page.url()).searchParams.get('camera');
  await expect.poll(camera).toMatch(/checks-5~.*phase-4-checks~[^~]+,/);
  const initial = camera();
  await page.getByTitle('Zoom out').click();
  await expect.poll(camera).not.toBe(initial);
  const scene = page.locator('.graph-camera__scene');
  const scale = () => scene.evaluate(el => new DOMMatrix(getComputedStyle(el).transform).a);
  const before = await scale();
  const url = page.url();
  await page.goto('about:blank');
  await page.goto(url);
  await waitForStableGraph(page);
  await expect(page.locator('.graph-canvas__mermaid .node.running')).toHaveCount(5);
  await expect.poll(scale).toBeCloseTo(before, 4);
  await page.getByRole('region', { name: 'Simulation controls' }).getByRole('button', { name: 'Reset' }).click();
  await expect.poll(camera).toContain('~trip-1~');
});
