import { expect, test } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

test('finished groups stay green when a later step fails, with no re-render', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs?scenario=stopped');
  await waitForStableGraph(page);
  const svg = page.locator('.graph-canvas__mermaid:not(.graph-canvas__render-sandbox) svg').first();
  const svgId = await svg.getAttribute('id');
  const node = (title: string) => page.locator('.graph-camera__scene .node').filter({ hasText: title });

  await expect(node('Prepare data')).toHaveClass(/\bdone\b/);
  await expect(node('Deploy services')).toHaveClass(/\bdone\b/);
  await expect(node('Verify order')).toHaveClass(/\bfailed\b/);
  await expect(page.locator('path.flowchart-link.edge-status--failed')).toHaveCount(1);

  await page.getByLabel('Automatic group status').uncheck();
  await expect(node('Prepare data')).toHaveClass(/\bfailed\b/);
  await expect(node('Deploy services')).toHaveClass(/\bfailed\b/);
  await expect(svg).toHaveAttribute('id', svgId!);
});
