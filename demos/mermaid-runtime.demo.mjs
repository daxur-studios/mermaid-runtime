import { expect } from '@playwright/test';
import { defineDemo, daxurSpeech } from '@daxur-studios/stop-motion-ui';
import { fileURLToPath } from 'node:url';

const BASE_URL = 'http://127.0.0.1:4201';
const GRAPH_SELECTOR = 'mr-graph-canvas';
const ANGULAR_CLI_ENTRY = fileURLToPath(new URL('../node_modules/@angular/cli/bin/ng.js', import.meta.url));

/** Waits for the visible graph's real render generation to settle. */
async function waitForStableGraph(page, afterGeneration = -1) {
  const canvas = page.locator(GRAPH_SELECTOR);
  await expect(canvas).toBeVisible();
  await page.waitForFunction(minimumGeneration => {
    const graph = document.querySelector('mr-graph-canvas');
    if (!graph) return false;
    if (graph.getAttribute('data-render-phase') === 'error') {
      throw new Error(`Graph render failed: ${graph.getAttribute('data-render-message') ?? 'unknown error'}`);
    }
    const generation = Number(graph.getAttribute('data-render-generation'));
    return graph.getAttribute('data-render-phase') === 'stable'
      && Number.isFinite(generation)
      && generation > minimumGeneration;
  }, afterGeneration, { timeout: 8_000 });

  await expect(canvas).toHaveAttribute('data-render-phase', 'stable');
  await expect(canvas.locator('.graph-canvas__viewport .graph-canvas__mermaid > svg')).toHaveCount(1);
  return Number(await canvas.getAttribute('data-render-generation'));
}

/** Waits until every overview node fits inside the graph viewport after a camera fit. */
async function waitForWholeGraphInView(page, expectedNodeCount) {
  await page.waitForFunction(count => {
    const viewport = document.querySelector('.graph-canvas__viewport');
    const nodes = Array.from(document.querySelectorAll('.graph-canvas__mermaid .node'));
    if (!viewport || nodes.length !== count) return false;
    const viewportRect = viewport.getBoundingClientRect();
    return nodes.every(node => {
      const rect = node.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0
        && rect.left >= viewportRect.left - 1
        && rect.right <= viewportRect.right + 1
        && rect.top >= viewportRect.top - 1
        && rect.bottom <= viewportRect.bottom + 1;
    });
  }, expectedNodeCount, { timeout: 8_000 });
}

export default defineDemo({
  baseURL: BASE_URL,
  viewport: { width: 1280, height: 800 },
  audioProvider: daxurSpeech({ voice: 'Fola' }),
  webServer: {
    command: [process.execPath, ANGULAR_CLI_ENTRY, 'serve', 'demo', '--host', '127.0.0.1', '--port', '4201'],
    url: `${BASE_URL}/workflows/trip`,
    timeoutMs: 120_000,
    reuseExistingServer: false,
  },
  async run({ page, demo }) {
    await page.goto('/workflows/trip');
    await waitForStableGraph(page);
    await page.getByRole('button', { name: 'Fit' }).click();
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

    const overviewGeneration = Number(await page.locator(GRAPH_SELECTOR).getAttribute('data-render-generation'));
    await demo.click(page.getByRole('button', { name: 'Open subflow' }), {
      id: 'open-readiness-subflow',
      narration: 'Open the phase to see its four individual checks.',
      ready: async page => {
        await waitForStableGraph(page, overviewGeneration);
        await expect(page.locator('.graph-canvas__mermaid .node')).toHaveCount(4);
        await expect(page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Assert environment' })).toBeVisible();
      },
    });

    const subflowGeneration = Number(await page.locator(GRAPH_SELECTOR).getAttribute('data-render-generation'));
    for (let tick = 0; tick < 4; tick++) {
      await page.getByRole('button', { name: 'Advance tick' }).click();
    }
    await expect(page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Assert environment' })).toHaveClass(/\bdone\b/);
    await expect(page.locator('.runbar')).toContainText('Tick 1');
    await expect(page.locator(GRAPH_SELECTOR)).toHaveAttribute('data-render-generation', String(subflowGeneration));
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
        await page.getByRole('button', { name: 'Fit' }).click();
        await waitForWholeGraphInView(page, 6);
      },
    });
  },
});
