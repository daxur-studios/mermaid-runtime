import { expect, type Page, test } from '@playwright/test';

const flower = (page: Page, id: string) => page.locator(`.flower[data-id=${id}]`);
const vine = (page: Page, from: string, to: string) => page.locator(`.vine[data-from=${from}][data-to=${to}]`);
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function openGarden(page: Page) {
  await page.goto('/custom-nodes/garden');
  await expect(page.locator('.flower')).toHaveCount(10);
  await expect(page.locator('.vine')).toHaveCount(12);
}

test('opening buds grows their vines and unlocks a flower once every vine arrives', async ({ page }) => {
  await openGarden(page);
  await expect(page.locator('.flower[data-growth=bud]')).toHaveCount(3);
  // Growth must pose the existing artwork, not replace it.
  await page.evaluate(() => document.querySelectorAll('.flower, .vine').forEach(el => el.setAttribute('data-original', '')));

  await flower(page, 'daisy').click();
  await expect(flower(page, 'daisy')).toHaveAttribute('data-growth', 'bloom');
  await expect(vine(page, 'daisy', 'wildrose')).toHaveClass(/grown/);
  await expect(vine(page, 'daisy', 'wildrose').locator('.strand').first()).toHaveCSS('stroke-dashoffset', '0px');
  await expect(vine(page, 'violet', 'wildrose')).not.toHaveClass(/grown/);

  await flower(page, 'wildrose').click();
  await expect(flower(page, 'wildrose')).toHaveAttribute('data-growth', 'seed');
  await expect(page.locator('.card')).toContainText('Open Violet first.');

  await flower(page, 'violet').click();
  await expect(flower(page, 'wildrose')).toHaveAttribute('data-growth', 'bud');
  await expect(flower(page, 'poppy')).toHaveAttribute('data-growth', 'seed');

  await button(page, 'Open all').click();
  await expect(page.locator('.flower[data-growth=bloom]')).toHaveCount(10);
  await expect(page.locator('.vine.grown')).toHaveCount(12);
  await expect(button(page, 'Open next bud')).toBeDisabled();
  await button(page, 'Replant').click();
  await expect(page.locator('.count')).toHaveText('2 of 10 in bloom');
  await expect(page.locator('[data-original]')).toHaveCount(22);
});

test('the keyboard opens a bud without losing focus', async ({ page }) => {
  await openGarden(page);
  await button(page, 'Replant').focus();
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab');
  await expect(flower(page, 'violet')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(flower(page, 'violet')).toHaveAccessibleName('Violet, In bloom');
  await expect(flower(page, 'violet')).toBeFocused();
});

test('changing direction fits the whole garden and keeps what is open', async ({ page }) => {
  await openGarden(page);
  await flower(page, 'violet').click();
  await button(page, 'Switch to top-to-bottom layout').click();
  // The scene is briefly empty while the new layout is measured.
  await expect.poll(() => page.evaluate(() => {
    const [first, last] = ['snowdrop', 'moonflower'].map(id => document.querySelector(`.flower[data-id=${id}]`));
    return first && last ? last.getBoundingClientRect().y - first.getBoundingClientRect().y : 0;
  })).toBeGreaterThan(300);
  await expect(page.locator('.flower[data-growth=bloom]')).toHaveCount(3);
  for (const id of ['snowdrop', 'moonflower']) await expect(flower(page, id)).toBeInViewport({ ratio: .98 });
});

test('a phone shows every flower clear of the information card, without motion when asked', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGarden(page);
  await expect(flower(page, 'moonflower')).toBeInViewport({ ratio: .98 });
  const card = (await page.locator('.card').boundingBox())!;
  // The camera buttons sit in the bar, so nothing floats over the map.
  await expect(page.locator('mr-graph-camera .graph-camera__controls')).toHaveCount(0);
  const bottoms = await page.locator('.plate').evaluateAll(all => all.map(el => el.getBoundingClientRect().bottom));
  expect(Math.max(...bottoms)).toBeLessThanOrEqual(card.y);
  await expect(page.locator('.petal').first()).toHaveCSS('transition-duration', '0s');
  await expect(page.locator('.strand').first()).toHaveCSS('transition-duration', '0s');
});
