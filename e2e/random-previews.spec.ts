import { expect, test, type Page } from '@playwright/test';
import { generateRandomFlow, hasActivity, previewMoment, type RandomSize } from '../projects/demo/src/app/random-demo-data';
import type { DemoView } from '../projects/demo/src/app/work-demo-data';
import { waitForStableGraph } from './fixtures/layout-probe';

const CARDS = 'section.activity-previews__bubble';
const INLINE = '.details .activity-previews__inline';
const PREVIEW = 'Preview activity';

/** Compare painted geometry with the actual SVG, independently of the runtime's scene coordinates. */
async function checkPreviews(page: Page, ids: string[]) {
  await expect.poll(() => page.locator('.graph-canvas__layout').evaluate((layout, expected) => {
    const all = (selector: string) => Array.from(layout.querySelectorAll(selector));
    const seen = all('[data-preview-id]').map(el => el.getAttribute('data-preview-id')).sort();
    if (JSON.stringify(seen) !== JSON.stringify(expected)) return { expected, seen };
    const cards = all('section.activity-previews__bubble');
    const viewport = layout.querySelector('.graph-canvas__viewport')!.getBoundingClientRect();
    const obstacles = all('.graph-canvas__mermaid .node, .graph-breadcrumb, .graph-camera__controls, .graph-canvas__minimap, .context-actions, .graph-canvas__mermaid .flowchart-link, .graph-canvas__mermaid .edgeLabel');
    for (const card of cards) {
      const box = card.getBoundingClientRect();
      if (box.left < viewport.left || box.right > viewport.right ||
          box.top < viewport.top || box.bottom > viewport.bottom) return 'clipped';
      for (const obstacle of [...obstacles, ...cards]) {
        if (card === obstacle) continue;
        const rect = obstacle.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        if (box.left < rect.right && box.right > rect.left && box.top < rect.bottom && box.bottom > rect.top) {
          // A card can sit inside a bend. Independently sample the rendered path
          // every two screen pixels, leaving clearance for its stroke.
          if (obstacle instanceof SVGPathElement && obstacle.matches('.flowchart-link')) {
            const matrix = obstacle.getScreenCTM();
            if (!matrix) return 'missing edge transform';
            const length = obstacle.getTotalLength();
            const scale = Math.max(Math.hypot(matrix.a, matrix.b), Math.hypot(matrix.c, matrix.d));
            const samples = Math.max(1, Math.ceil(length * scale / 2));
            const clearance = 4;
            for (let i = 0; i <= samples; i++) {
              const { x, y } = obstacle.getPointAtLength(length * i / samples).matrixTransform(matrix);
              if (x >= box.left - clearance && x <= box.right + clearance &&
                  y >= box.top - clearance && y <= box.bottom + clearance) return 'collision with edge ' + obstacle.id;
            }
            continue;
          }
          return 'collision with ' + obstacle.getAttribute('class');
        }
      }
    }
    const labels = all('header [role=tab], header strong').map(el => el.textContent!.trim());
    return new Set(labels).size === expected.length ? 'clear' : labels;
  }, [...ids].sort())).toBe('clear');
}

type Case = [number, RandomSize, DemoView, 'LR' | 'TD'];
const cases: Case[] = [
  [4242, 'small', 'subflows', 'LR'], // grouped SQL + browser
  [777, 'small', 'subflows', 'LR'], // same tool twice
  [14, 'medium', 'subflows', 'LR'], // three different tools
  [43, 'large', 'subflows', 'LR'], // partial fallback
  [7, 'large', 'subflows', 'TD'], // previously covered three edges
  [95, 'large', 'flat', 'LR'], // concurrent phases
  [14, 'medium', 'grouped', 'TD'],
];

// Optional reproducible sweep. Reuse the existing layout matrix with consecutive seeds.
const extra = Number(process.env['PREVIEW_ROUNDS'] ?? 0);
if (!Number.isSafeInteger(extra) || extra < 0) throw new Error('PREVIEW_ROUNDS must be a non-negative integer');
const sweep = Array.from({ length: extra }, (_, seed): Case => {
  const [, size, view, direction] = cases[seed % cases.length];
  return [seed, size, view, direction];
});

for (const example of [...cases, ...sweep]) {
  const [seed, size, view, direction] = example;
  const fixed = cases.includes(example);
  const name = [size, seed, view, direction].join('-');
  test((fixed ? 'generated previews ' : 'preview sweep ') + name, async ({ page }, info) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const flow = generateRandomFlow(seed, size);
    const moment = previewMoment(flow, view, false);
    const query = new URLSearchParams({ seed: String(seed), size, view, direction });
    await page.goto('/workflows/trip?' + query);
    const before = await waitForStableGraph(page);
    const preview = page.getByRole('button', { name: PREVIEW });
    if (!moment) {
      expect(fixed).toBe(false);
      await expect(preview).toBeDisabled();
      expect(errors).toEqual([]);
      return;
    }
    const ids = flow.steps.filter(step => hasActivity(step, true) && step.startTick < moment.tick &&
      step.startTick + step.durationTicks > moment.tick &&
      (!moment.path.length || flow.phases[step.phase].id === moment.path[0])).map(step => step.id);
    expect(ids.length).toBeGreaterThan(fixed ? 1 : 0);
    await preview.click();
    const generation = await waitForStableGraph(page, moment.path.length ? before : -1);
    await expect(page.locator('.outcome')).toHaveText('Paused');
    await expect(page.locator('.runbar')).toContainText('Tick ' + moment.tick);
    const cards = page.locator(CARDS);
    if (fixed && view === 'subflows') await expect(cards.first()).toBeVisible();
    if (fixed && seed === 43) {
      await expect(page.getByRole('tab')).toHaveCount(2);
      await expect(page.locator(INLINE)).toHaveCount(2);
    }
    await checkPreviews(page, ids);
    const body = await page.locator('.graph-canvas__layout').screenshot({
      path: 'artifacts/graphs/preview-' + name + '.png', animations: 'disabled',
    });
    await info.attach('preview-' + name, { body, contentType: 'image/png' });

    if (fixed && seed === 4242) {
      await page.getByRole('tab', { name: 'Playwright' }).click();
      await expect(page.locator('.details h2')).toHaveText('Fill trip parameters');
      await page.locator('.graph-canvas__mermaid .node.running').last().click({ button: 'right' });
      await expect(page.locator('.context-actions')).toBeVisible();
      await checkPreviews(page, ids);
      await page.getByRole('button', { name: 'Dismiss', exact: true }).click();
      await expect(page.getByRole('tab')).toHaveCount(2);
    }
    const scene = page.locator('.graph-camera__scene');
    const transform = await scene.evaluate(el => getComputedStyle(el).transform);
    await page.getByTitle('Zoom in', { exact: true }).click();
    await expect.poll(() => scene.evaluate(el => getComputedStyle(el).transform)).not.toBe(transform);
    await checkPreviews(page, ids);
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator(INLINE)).toHaveCount(ids.length);
    await checkPreviews(page, ids);
    await page.getByRole('button', { name: 'Jump to result' }).click();
    await expect(page.locator('[data-preview-id]')).toHaveCount(0);
    expect(await waitForStableGraph(page)).toBe(generation);
    expect(errors).toEqual([]);
  });
}

for (const [seed, size, view, zoom, dx, dy, tool] of [
  [14, 'medium', 'grouped', 5, 0, -90, 'Playwright'],
  [43, 'large', 'subflows', 4, 170, 0, 'SQL'],
] as const) {
  test('uses the space inside a bend after zoom and pan, seed ' + seed, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`/workflows/trip?seed=${seed}&size=${size}&view=${view}&direction=TD`);
    const before = await waitForStableGraph(page);
    await page.getByRole('button', { name: PREVIEW }).click();
    const generation = await waitForStableGraph(page, view === 'subflows' ? before : -1);
    const attempts = page.locator('[data-preview-id]');
    await expect(attempts).toHaveCount(seed === 14 ? 3 : 4);
    const ids = await attempts.evaluateAll(items => items.map(el => el.getAttribute('data-preview-id')!));
    for (let i = 0; i < zoom; i++) await page.getByTitle('Zoom in', { exact: true }).click();
    const viewport = (await page.locator('.graph-canvas__viewport').boundingBox())!;
    await page.mouse.move(viewport.x + 100, viewport.y + 180);
    await page.mouse.down();
    await page.mouse.move(viewport.x + 100 + dx, viewport.y + 180 + dy, { steps: 6 });
    await page.mouse.up();
    const card = page.locator(CARDS).filter({ hasText: tool }).first();
    await expect(card).toBeVisible();
    await expect.poll(() => card.evaluate(el => {
      const box = el.getBoundingClientRect();
      return Array.from(document.querySelectorAll('.graph-canvas__mermaid .flowchart-link')).some(path => {
        const r = path.getBoundingClientRect();
        return box.left < r.right && box.right > r.left && box.top < r.bottom && box.bottom > r.top;
      });
    })).toBe(true);
    await checkPreviews(page, ids);
    expect(await waitForStableGraph(page)).toBe(generation);
  });
}

test('an ineligible seed offers no jump and a new graph clears its predecessor’s evidence', async ({ page }) => {
  await page.goto('/workflows/trip?seed=105&size=small');
  const before = await waitForStableGraph(page);
  const preview = page.getByRole('button', { name: PREVIEW });
  await expect(preview).toBeDisabled();
  const seed = page.getByRole('spinbutton', { name: 'Seed' });
  await seed.fill('4242');
  await seed.press('Enter');
  const changed = await waitForStableGraph(page, before);
  await preview.click();
  const active = await waitForStableGraph(page, changed);
  await expect(page.locator('[data-preview-id]')).toHaveCount(2);
  await page.getByRole('region', { name: 'Scenario controls' }).getByRole('button', { name: 'Random graph', exact: true }).click();
  await waitForStableGraph(page, active);
  await expect(page.locator('[data-preview-id]')).toHaveCount(0);
  await expect(page.locator('.outcome')).toHaveText('Ready');
});
