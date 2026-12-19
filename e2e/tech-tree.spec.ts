import { expect, test } from '@playwright/test';

test('the three views share a camera, a research priority and the selected discovery', async ({ page }) => {
  await page.goto('/tech-tree');
  const buttons = (name: string) => page.getByRole('button', { name, exact: true });
  const selected = page.locator('aside h2');
  const irrigation = page.locator('.piece[data-id=irrigation]');
  await expect(irrigation).toHaveCount(3);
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
  await expect.poll(() => page.locator('.piece[data-id=ai]').evaluate(el => el.offsetTop)).toBeGreaterThan(700);
  await buttons('Fit whole tree').click();
  await expect(page.locator('.piece[data-id=gather]')).toBeInViewport();
  await expect(page.locator('.piece[data-id=extra17]')).toBeInViewport();
});

test('a phone can inspect a choice and return without losing the selection', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/tech-tree');
  await page.locator('.atlas [data-id=preservation]').click();
  await page.locator('.drawer').click();
  await expect(page.locator('aside h2')).toHaveText('Preservation');
  await page.locator('.drawer').click();
  await expect(page.locator('.atlas [data-id=preservation][aria-pressed=true]')).toBeInViewport();
});
