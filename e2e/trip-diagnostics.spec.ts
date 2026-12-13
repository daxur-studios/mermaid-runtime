import { expect, test, type Page } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

const checks = '/workflows/trip?camera=v1~diagnostics-check~LR~subflows~alternate~normal~10~trip-1-phase-4/trip-1-phase-4-checks~fit';

async function openDiagnostics(page: Page, scenario?: string) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/workflows/trip');
  const generation = await waitForStableGraph(page);
  if (scenario) await page.getByRole('combobox', { name: 'Scenario', exact: true }).selectOption(scenario);
  await page.getByRole('button', { name: 'Preview diagnostics' }).click();
  await waitForStableGraph(page, generation);
  await expect(page.locator('.graph-canvas__mermaid .node.running')).toHaveCount(3);
  await expect(page.locator('[data-preview-id]')).toHaveCount(3);
}

test('CLI output and log observations advance in place and completed evidence remains inspectable', async ({ page }) => {
  await openDiagnostics(page);
  const advance = page.getByRole('button', { name: 'Advance tick' });
  const svg = await page.locator('.graph-canvas__mermaid > svg').elementHandle();
  const cards = page.locator('section.activity-previews__bubble');
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Reading DEMO-1042');
  await expect(cards.last()).toContainText('Waiting…');
  await advance.click();
  await expect(cards.first()).toContainText('Found 1 trip leg');
  await expect(cards.last().locator('dd')).toHaveText(['North depot', 'North depot']);
  await page.getByRole('tab', { name: 'Logs' }).click();
  await expect(cards.first()).toContainText('DEMO-1041 saved');
  await expect(cards.first()).toContainText('0 matches');
  await advance.click();
  await expect(cards.first()).toContainText('DEMO-1042 indexed');
  await expect.poll(() => cards.locator('.activity-previews__body').evaluateAll(elements =>
    elements.every(el => el.scrollHeight <= el.clientHeight && el.scrollWidth <= el.clientWidth))).toBe(true);
  await advance.click();
  await expect(page.locator('[data-preview-id]')).toHaveCount(0);
  await expect(page.locator('aside .diagnostic')).toContainText('1 match');
  await expect(page.locator('aside .diagnostic .match')).toContainText('DEMO-1042 saved');
  await page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Export receipt' }).click();
  await expect(page.locator('aside .diagnostic')).toContainText('Exit code 0');
  await expect(page.locator('aside .diagnostic')).not.toContainText('Reading DEMO-1042');
  expect(await svg!.evaluate(node => node.isConnected)).toBe(true);
});

for (const [scenario, reason, output] of [
  ['diagnostics-cli', 'exit code 1', 'Write denied'],
  ['diagnostics-log', 'No matching saved event', '0 matches'],
  ['diagnostics-check', 'submitted depot differs', 'South depot'],
]) {
  test(scenario + ' clears previews and selects the failed check with its last observation', async ({ page }) => {
    await openDiagnostics(page, scenario);
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect(page.locator('.outcome')).toHaveText('Failed');
    await expect(page.locator('[data-preview-id]')).toHaveCount(0);
    await expect(page.locator('aside .error')).toContainText(reason);
    await expect(page.locator('aside .diagnostic')).toContainText(output);
    await expect(page.locator('.graph-canvas__mermaid .node.failed')).toHaveCount(1);
    await page.getByRole('region', { name: 'Simulation controls' }).getByRole('button', { name: 'Reset' }).click();
    await expect(page.locator('aside .diagnostic')).toHaveCount(0);
  });
}

test('a phone opens a linked diagnostic example in details and enlarges output before reset', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(checks);
  await waitForStableGraph(page);
  await expect(page.locator('aside .diagnostic')).toHaveCount(3);
  await expect(page.locator('section.activity-previews__bubble')).toHaveCount(0);
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect(page.locator('aside .diagnostic dd')).toHaveText(['North depot', 'South depot']);
  await page.getByTitle('Enlarge CLI preview').click();
  await expect(page.getByRole('dialog')).toContainText('Found 1 trip leg');
  await page.keyboard.press('Escape');
  await page.getByRole('region', { name: 'Simulation controls' }).getByRole('button', { name: 'Reset' }).click();
  await expect(page.locator('.diagnostic')).toHaveCount(0);
});
