import { expect } from '@playwright/test';
import { defineDemo } from '@daxur-studios/stop-motion-ui';
import { captureOptions, waitForStableGraph, waitForWholeGraphInView } from './capture-options.mjs';

export default defineDemo({
  ...captureOptions(4218),
  async run({ page, demo }) {
    await page.goto('/workflows/trip?seed=4242&size=small');
    const generation = await waitForStableGraph(page);
    await waitForWholeGraphInView(page, 4);
    const nodes = page.locator('.graph-camera__scene .node');
    const failed = nodes.and(page.locator('.failed'));
    await demo.capture({
      id: 'seed',
      narration: 'This small workflow has fourteen steps. Keep the size and seed to reproduce the same graph.',
    });
    await page.getByRole('combobox', { name: 'Scenario', exact: true }).selectOption('Playwright');
    await demo.click(page.getByRole('button', { name: 'Jump to result' }), {
      id: 'failure',
      narration: 'Choose a missing Playwright locator and jump to the result. The failed group turns red.',
      ready: async () => {
        await expect(failed).toHaveCount(1);
        expect(await waitForStableGraph(page)).toBe(generation);
      },
    });
    await demo.click(failed, {
      id: 'inspect',
      narration: 'Select that group to inspect it.',
      ready: async () => expect(page.locator('.details .eyebrow')).toContainText('failed'),
    });
    let childGeneration;
    await demo.click(page.getByRole('button', { name: 'Open subflow' }), {
      id: 'open',
      narration: 'Open the group. The browser icon identifies the Playwright action.',
      ready: async () => {
        childGeneration = await waitForStableGraph(page, generation);
        await expect(failed.locator('.mr-node-icon svg')).toHaveCount(1);
        await waitForWholeGraphInView(page, await nodes.count());
      },
    });
    await demo.click(failed, {
      id: 'reason',
      narration: 'The inspector gives the reason for the simulated failure.',
      ready: async () => expect(page.locator('.details .error')).toContainText('Playwright locator missing'),
    });
    await demo.click(page.getByRole('region', { name: 'Scenario controls' }).getByRole('button', { name: 'Random graph', exact: true }), {
      id: 'shuffle',
      narration: 'One click generates a fresh graph, clears the failure, and fits the new overview.',
      ready: async () => {
        await waitForStableGraph(page, childGeneration);
        await expect(page.locator('.outcome')).toHaveText('Ready');
        await expect(page.getByRole('spinbutton', { name: 'Seed' })).not.toHaveValue('4242');
        await waitForWholeGraphInView(page, await nodes.count());
      },
    });
  },
});
