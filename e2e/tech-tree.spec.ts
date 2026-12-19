import { expect, test } from '@playwright/test';

test('the three views share a camera, a research priority and the selected discovery', async ({ page }) => {
  await page.goto('/tech-tree');
  const buttons = (name: string) => page.getByRole('button', { name, exact: true });
  const selected = page.locator('aside h2');
  const irrigation = page.locator('.piece[data-id=irrigation]');
  await expect(buttons('Eras')).toHaveAttribute('aria-pressed', 'true');
  await expect(irrigation).toHaveCount(1);
  await buttons('Compare').click();
  await expect(irrigation).toHaveCount(3);
  await expect(page.locator('mr-graph-canvas')).toHaveCount(0);
  const scenes = page.locator('mr-flowchart-scene');
  await expect(scenes).toHaveCount(3);
  expect(await scenes.evaluateAll(rows => rows.map(row => [row.clientWidth, row.clientHeight])))
    .toEqual([[2484, 228], [2484, 228], [2484, 228]]);
  const branch = await scenes.evaluateAll(rows => rows.map(row =>
    row.querySelector('.roads.traced path')?.getAttribute('d')));
  expect(branch[0]).toContain(' V');
  expect(branch[1]).toContain(' C');
  expect(branch[2]).toBe(branch[1]);
  await expect(page.locator('.piece[data-id=preservation]').first()).toBeInViewport();
  await page.locator('.choice button').last().click();
  await expect(selected).toHaveText('Preservation');
  await expect(page.locator('.piece[data-id=preservation][data-state=running]')).toHaveCount(3);
  await page.locator('.related button').last().click();
  await expect(selected).toHaveText('Markets');
  await expect(page.locator('.related button')).toHaveCount(3);

  const x = (index: number) => irrigation.nth(index).evaluate(el => {
    const rect = el.getBoundingClientRect();
    return rect.x + rect.width / 2;
  });
  const initial = await x(0);
  await page.locator('.manuscript').hover({ position: { x: 280, y: 45 } });
  await page.mouse.wheel(0, -100);
  await expect.poll(() => x(0)).not.toEqual(initial);
  await expect.poll(() => x(1)).toBeCloseTo(await x(0));
  await expect.poll(() => x(2)).toBeCloseTo(await x(0));
  const before = await x(0);
  await buttons('Eras').click();
  await buttons('Atlas').click();
  await expect.poll(() => x(0)).toBeCloseTo(before);
  await expect(selected).toHaveText('Markets');
  await buttons('Intelligence').click();
  await expect(selected).toHaveText('Artificial intelligence');
  await buttons('11 techs').click();
  await expect(page.locator('.piece')).toHaveCount(29);
  await buttons('Arrange top to bottom').click();
  await expect.poll(() => scenes.evaluate(el => el.clientHeight)).toBe(1140);
  await expect.poll(() => page.locator('.piece[data-id=ai]').evaluate(el =>
    el.getBoundingClientRect().y - el.closest('mr-flowchart-scene')!.getBoundingClientRect().y)).toBeGreaterThan(500);
  await buttons('Fit whole tree').click();
  await expect(page.locator('.piece[data-id=gather]')).toBeInViewport();
  await expect(page.locator('.piece[data-id=extra17]')).toBeInViewport();
});

test('a phone can inspect a choice and return without losing the selection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tech-tree');
  await page.getByRole('button', { name: 'Atlas', exact: true }).click();
  await page.locator('.atlas [data-id=preservation]').click();
  await page.locator('.drawer').click();
  await expect(page.locator('aside h2')).toHaveText('Preservation');
  await page.locator('.drawer').click();
  await expect(page.locator('.atlas [data-id=preservation][aria-pressed=true]')).toBeInViewport();
});

test('Manuscript frames follow the era and Compare preserves the preferred theme', async ({ page }) => {
  await page.goto('/tech-tree');
  const theme = (name: string) => page.getByRole('button', { name, exact: true });
  await theme('Manuscript').click();
  const seals = page.locator('.manuscript .piece');
  await expect(seals).toHaveCount(11);
  const frames = await seals.evaluateAll(nodes => nodes.map(node => {
    const label = node.querySelector<HTMLElement>('.copy')!;
    const icon = node.querySelector<HTMLElement>('.emblem')!;
    return {
      era: node.getAttribute('data-era'),
      border: Array.from(node.querySelectorAll('.ray'), ray => ray.getAttribute('d')).join(' '),
      gap: label.offsetLeft - icon.offsetLeft - icon.offsetWidth,
    };
  }));
  const byEra = new Map(frames.map(frame => [frame.era, frame.border]));
  expect(new Set(byEra.values()).size).toBe(7);
  for (const frame of frames) {
    expect(frame.border).toBeTruthy();
    expect(frame.border).toEqual(byEra.get(frame.era));
    expect(frame.gap).toBeGreaterThanOrEqual(6);
  }
  await theme('Compare').click();
  await page.reload();
  await expect(theme('Manuscript')).toHaveAttribute('aria-pressed', 'true');
  await expect(seals).toHaveCount(11);
  await expect(page.locator('article')).toHaveCount(1);
});
