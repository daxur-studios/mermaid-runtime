import { expect, test } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

test('replay can step, rewind and exit without replacing the graph', async ({ page }) => {
  await page.goto('/graph-interactions/replay');
  const generation = await waitForStableGraph(page);
  const player = page.locator('mr-task-graph-replay');
  const nodes = page.locator('.graph-canvas__mermaid .node');
  const first = nodes.filter({ hasText: 'Read brief' });
  const replay = player.getByRole('button', { name: /Replay timeline/ });
  await replay.click();
  // First step also pauses playback, regardless of how fast the browser started.
  await player.getByTitle('First step').click();
  await player.getByTitle('Step forward').click();
  await expect(first).toHaveClass(/\brunning\b/);
  await player.getByTitle('Step forward').click();
  await expect(first).toHaveClass(/\bdone\b/);
  await player.getByTitle('Step back').click();
  await expect(first).toHaveClass(/\brunning\b/);
  await player.getByTitle('Step forward').click();
  await player.getByTitle('Step forward').click();
  await expect(player).toContainText('Traversed to research.');
  await player.getByTitle('Last step').click();
  await player.getByTitle('Step back').click();
  await player.getByTitle('Last step').click();
  await expect(page.locator('[data-banner="run-complete"]')).toHaveCount(0);
  await expect(nodes.filter({ hasText: 'Deliver' })).toHaveClass(/\bdone\b/);
  await player.getByRole('button', { name: 'Exit Replay' }).click();
  await expect(replay).toBeVisible();
  await expect(nodes.and(page.locator('.running, .done'))).toHaveCount(0);
  await expect(page.locator('mr-graph-canvas')).toHaveAttribute('data-render-generation', String(generation));
});
