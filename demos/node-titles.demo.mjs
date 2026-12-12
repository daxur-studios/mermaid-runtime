import { expect } from '@playwright/test';
import { defineDemo } from '@daxur-studios/stop-motion-ui';
import { captureOptions, waitForStableGraph, waitForWholeGraphInView } from './capture-options.mjs';

export default defineDemo({
  ...captureOptions(4219),
  viewport: { width: 1600, height: 960 },
  async run({ page, demo }) {
    await page.goto('/workflows/trip?titles=wrap');
    let generation = await waitForStableGraph(page);
    const sql = page.locator('.graph-camera__scene .node').filter({ hasText: 'Check required tables' });
    const inspector = page.locator('.details h2');
    const titleStyle = page.getByLabel('Title style');
    await waitForWholeGraphInView(page, 4);
    await demo.capture({
      id: 'wrap',
      narration: 'Here are four steps with long titles. Wrapping keeps every word, but the database check needs several lines.',
    });
    await demo.click(sql, {
      id: 'full-title',
      narration: 'Select that check. The full table name also appears on the right.',
      ready: async () => expect(inspector).toContainText('public_guid_mapping'),
    });
    await titleStyle.selectOption('wide');
    generation = await waitForStableGraph(page, generation);
    await waitForWholeGraphInView(page, 4);
    await demo.capture({
      id: 'wide',
      narration: 'Wider nodes need fewer lines. To fit them all, the camera has to zoom out.',
    });
    await titleStyle.selectOption('short');
    await waitForStableGraph(page, generation);
    await waitForWholeGraphInView(page, 4);
    await expect(sql).not.toContainText('public_guid_mapping');
    await expect(inspector).toContainText('public_guid_mapping');
    await demo.capture({
      id: 'short',
      narration: 'My choice for a runner is a short action on each node. The icon and tool name stay visible, and the full title stays in details.',
    });
    await demo.click(page.getByRole('button', { name: 'Advance tick' }), {
      id: 'run',
      narration: 'As the run advances, the labels and your selection stay in place.',
      ready: async () => {
        await expect(page.locator('.graph-camera__scene .node.running')).toHaveCount(1);
        await expect(inspector).toContainText('public_guid_mapping');
      },
    });
  },
});
