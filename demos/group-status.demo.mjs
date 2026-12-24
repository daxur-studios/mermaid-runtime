import { expect } from '@playwright/test';
import { defineDemo } from '@daxur-studios/stop-motion-ui';
import { captureOptions, waitForStableGraph, waitForWholeGraphInView } from './capture-options.mjs';

/** The first page load compiles Mermaid's dependencies, which is slow on a busy machine. */
const FIRST_LOAD_TIMEOUT_MS = 90_000;

export default defineDemo({
  ...captureOptions(4221),
  viewport: { width: 1600, height: 960 },
  async run({ page, demo }) {
    await page.goto('/graph-interactions/subgraphs?scenario=stopped', { timeout: FIRST_LOAD_TIMEOUT_MS });
    const generation = await waitForStableGraph(page);
    await page.getByLabel('Direction').selectOption('LR');
    await waitForStableGraph(page, generation);
    await waitForWholeGraphInView(page, 5);
    const failed = page.locator('.graph-camera__scene .node.failed');
    const automatic = page.getByLabel('Automatic group status');
    await automatic.uncheck();
    await expect(failed).toHaveCount(3);
    await demo.capture({
      id: 'before',
      narration: 'This is the problem you photographed. Only Verify order failed, but both finished groups are red too.',
    });
    await demo.click(automatic, {
      id: 'after',
      narration: 'With automatic group status, the finished groups turn green. Only the step that really failed stays red.',
      ready: async () => expect(failed).toHaveCount(1),
    });
    await demo.capture({
      id: 'default',
      narration: 'This is now the default, so apps that keep the steps inside each group need no extra code.',
    });
  },
});
