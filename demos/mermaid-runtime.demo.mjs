import { expect } from '@playwright/test';
import { defineDemo } from '@daxur-studios/stop-motion-ui';
import { captureOptions, waitForStableGraph, waitForWholeGraphInView } from './capture-options.mjs';

export default defineDemo({
  ...captureOptions(4217),
  async run({ page, demo }) {
    await page.goto('/workflows/trip');
    await waitForStableGraph(page);
    await waitForWholeGraphInView(page, 6);
    await expect(page.getByRole('heading', { name: 'Trip creation E2E' })).toBeVisible();
    await expect(page.locator('.graph-canvas__mermaid .node')).toHaveCount(6);
    await demo.capture({
      id: 'workflow-overview',
      narration: 'This synthetic trip workflow checks feature readiness, prepares local data, and joins event and database evidence before cleanup.',
    });

    const readiness = page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Feature readiness' });
    await demo.click(readiness, {
      id: 'inspect-readiness',
      narration: 'Select Feature readiness to inspect the phase and its progress in the details panel.',
      ready: async page => expect(page.getByRole('heading', { name: 'Feature readiness' })).toBeVisible(),
    });

    const overviewGeneration = Number(await page.locator('mr-graph-canvas').getAttribute('data-render-generation'));
    await demo.click(page.getByRole('button', { name: 'Open subflow' }), {
      id: 'open-readiness-subflow',
      narration: 'Open the phase to see its four individual checks.',
      ready: async page => {
        await waitForStableGraph(page, overviewGeneration);
        await waitForWholeGraphInView(page, 4);
        await expect(page.locator('.graph-canvas__mermaid .node')).toHaveCount(4);
        await expect(page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Assert environment' })).toBeVisible();
      },
    });

    const subflowGeneration = Number(await page.locator('mr-graph-canvas').getAttribute('data-render-generation'));
    for (let tick = 0; tick < 4; tick++) {
      await page.getByRole('button', { name: 'Advance tick' }).click();
    }
    await expect(page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Assert environment' })).toHaveClass(/\bdone\b/);
    await expect(page.locator('.runbar')).toContainText('Tick 1');
    await expect(page.locator('mr-graph-canvas')).toHaveAttribute('data-render-generation', String(subflowGeneration));
    await demo.capture({
      id: 'deterministic-status-update',
      narration: 'One deliberate simulation tick completes the environment check while the existing SVG stays in place.',
    });

    await demo.click(page.getByRole('button', { name: 'Back to overview' }), {
      id: 'return-to-overview',
      narration: 'Return to the overview and keep the full workflow in view.',
      ready: async page => {
        await waitForStableGraph(page, subflowGeneration);
        await expect(page.locator('.graph-canvas__mermaid .node')).toHaveCount(6);
        await expect(page.getByRole('button', { name: 'Back to overview' })).toBeDisabled();
        await waitForWholeGraphInView(page, 6);
      },
    });
  },
});
