import { expect, test, type Page } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

/** How far (px) a step's centre may sit from the middle of the viewer. */
const CENTRE_TOLERANCE_PX = 12;

const PHONE = { width: 390, height: 844 };

const failures = (page: Page) => page.getByRole('group', { name: 'Failed steps' });
const search = (page: Page) => page.getByRole('combobox', { name: 'Find a step' });
const results = (page: Page) => page.getByRole('listbox', { name: 'Matching steps' }).getByRole('option');
const breadcrumb = (page: Page) => page.locator('mr-graph-breadcrumb');

/** The step is selected and sits in the middle of the viewer. */
async function expectShown(page: Page, title: string): Promise<void> {
  await expect(page.locator('.graph-camera__scene .node.selected')).toContainText(title);
  await expect.poll(() => page.evaluate(() => {
    const viewport = document.querySelector('.graph-canvas__viewport')?.getBoundingClientRect();
    const node = document.querySelector('.graph-camera__scene .node.selected .label-container')?.getBoundingClientRect();
    return viewport && node
      ? Math.max(Math.abs(node.x + node.width / 2 - viewport.x - viewport.width / 2), Math.abs(node.y + node.height / 2 - viewport.y - viewport.height / 2))
      : Infinity;
  }), `${title} is centred`).toBeLessThan(CENTRE_TOLERANCE_PX);
}

test('the failure buttons open every failed step, at any depth, and go round', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs?scenario=failures');
  await waitForStableGraph(page);
  await failures(page).getByRole('button', { name: 'Show 3 failures' }).click();
  await expectShown(page, 'Charge the card');
  await expect(breadcrumb(page)).toContainText('Release checks');
  await expect(breadcrumb(page)).toContainText('Pay by card');
  await expect(page.locator('mr-graph-inspector')).toContainText('Payment service timed out');
  await expect(failures(page)).toContainText('Failure 1 of 3');

  const next = failures(page).getByRole('button', { name: 'Next failure' });
  await next.click();
  await expectShown(page, 'Compare totals');
  await next.click();
  await expectShown(page, 'Send summary');
  await expect(breadcrumb(page)).toHaveCount(0);
  await next.click();
  await expectShown(page, 'Charge the card');
  await failures(page).getByRole('button', { name: 'Previous failure' }).click();
  await expectShown(page, 'Send summary');
});

test('a run without failures shows no failure buttons', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs');
  await waitForStableGraph(page);
  await expect(failures(page)).toHaveCount(0);
  const width = async () => (await search(page).boundingBox())!.width;
  expect(await width(), 'search rests as an icon').toBeLessThan(40);
  await search(page).click();
  await expect.poll(width, 'and widens to type in').toBeGreaterThan(180);
});

test('search finds a nested step with the keyboard, and keeps the text for the next pick', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs?scenario=failures');
  await waitForStableGraph(page);
  await search(page).fill('orders');
  await expect(results(page)).toHaveCount(3);
  await expect(results(page).nth(0)).toContainText('Prepare database');
  await search(page).press('ArrowDown');
  await search(page).press('ArrowDown');
  await expect(results(page).nth(2)).toHaveAttribute('aria-selected', 'true');
  await search(page).press('Enter');
  await expectShown(page, 'Compare totals');
  await expect(results(page)).toHaveCount(0);
  await expect(search(page)).toHaveValue('orders');

  await search(page).fill('nothing like this');
  await expect(page.getByText('No matching steps')).toBeVisible();
  await search(page).press('Escape');
  await expect(page.getByText('No matching steps')).toBeHidden();
  await search(page).press('Escape');
  await expect(search(page)).toHaveValue('');
});

test('a clicked result opens on the level already shown, without redrawing it', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs?scenario=failures');
  const generation = await waitForStableGraph(page);
  await search(page).fill('summary');
  await results(page).first().click();
  await expectShown(page, 'Send summary');
  await expect(page.locator('mr-graph-canvas')).toHaveAttribute('data-render-generation', String(generation));
});

test('the failed run banner opens the step and pauses follow, so the camera stays', async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto('/work-e2e');
  await waitForStableGraph(page);
  await page.getByRole('combobox', { name: 'Scenario', exact: true }).selectOption({ label: 'SQL timeout' });
  await page.getByRole('button', { name: 'Options', exact: true }).click();
  await page.getByRole('combobox', { name: 'Update cadence', exact: true }).selectOption({ label: '10 / second' });
  await page.getByRole('button', { name: 'Run simulation' }).click();
  const banner = page.locator('[data-banner="run-failed"]').getByRole('button');
  await expect(banner).toContainText('Show failure', { timeout: 30_000 });
  await banner.click();
  await expect(page.locator('.graph-camera__scene .node.selected.failed')).toHaveCount(1);
  await expect(breadcrumb(page)).toBeVisible();
  await expect(failures(page)).toContainText('Failure 1 of 1');
});

test('on a phone, search and the failure buttons fit clear of the breadcrumb', async ({ page }) => {
  await page.setViewportSize(PHONE);
  await page.goto('/graph-interactions/subgraphs?scenario=failures');
  await waitForStableGraph(page);
  await failures(page).getByRole('button', { name: 'Show 3 failures' }).click();
  await expectShown(page, 'Charge the card');
  const crumbs = (await page.locator('.graph-breadcrumb').boundingBox())!;
  const box = (await search(page).boundingBox())!;
  const buttons = (await failures(page).boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(crumbs.y + crumbs.height);
  expect(buttons.y).toBeGreaterThanOrEqual(box.y + box.height);
  for (const { x, width } of [crumbs, box, buttons]) {
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x + width).toBeLessThanOrEqual(PHONE.width);
  }
  await search(page).fill('card');
  const list = (await page.locator('.mr-graph-find__results').boundingBox())!;
  expect(list.x).toBeGreaterThanOrEqual(0);
  await results(page).filter({ hasText: 'Refund the card' }).click();
  await expectShown(page, 'Refund the card');
});
