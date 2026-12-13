import { expect, test, type Locator } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

/** Minimum trace thickness in CSS pixels after the camera transform. */
const MIN_TRACE_PX = 2;
/** Default progress colour, independent of the success status palette. */
const SPRING_GREEN = 'rgb(0, 255, 127)';
const RUNNING = '.graph-camera__scene .graph-canvas__mermaid g.node.running';

/** Measure the stroke in screen pixels and the path in the shape's own coordinate space. */
async function measureTrace(node: Locator) {
  return node.evaluate(element => {
    const shape = element.querySelector<SVGGraphicsElement>('.label-container')!;
    const trace = element.querySelector<SVGPathElement>('.mr-node-progress-trace')!;
    const box = (item: SVGGraphicsElement) => {
      const { x, y, width, height } = item.getBBox();
      return [x, y, width, height];
    };
    const width = (item: SVGGraphicsElement) => parseFloat(getComputedStyle(item).strokeWidth) * item.getScreenCTM()!.a;
    return {
      bounds: box(shape),
      path: box(trace),
      aligned: shape.getAttribute('transform') === trace.getAttribute('transform'),
      borderPx: width(shape),
      tracePx: width(trace),
      percent: 1 - parseFloat(trace.style.strokeDashoffset) / trace.getTotalLength(),
    };
  });
}

test('overall progress follows the border at normal and distant zoom without replacing the graph', async ({ page }) => {
  await page.goto('/workflows/trip');
  const root = await waitForStableGraph(page);
  await page.getByRole('button', { name: 'Preview browser step' }).click();
  const node = page.locator(RUNNING);
  const trace = node.locator('.mr-node-progress-trace');
  await expect(trace).toHaveCount(2);
  await expect(trace.first()).toHaveCSS('stroke', SPRING_GREEN);
  await expect(trace.last()).toHaveClass(/mr-node-progress-trace--child/);
  const overview = await measureTrace(node);
  expect(overview.path).toEqual(overview.bounds);
  expect(overview.percent).toBeCloseTo(0.75);
  expect(await node.evaluate(element => {
    const path = element.querySelector('.mr-node-progress-trace')!;
    const badge = element.querySelector('.mr-node-subgraph-badge')!;
    return !!(path.compareDocumentPosition(badge) & Node.DOCUMENT_POSITION_FOLLOWING);
  }), 'the drill-down badge paints over the trace').toBe(true);

  await node.dblclick();
  const generation = await waitForStableGraph(page, root);
  await expect(trace).toHaveCount(1);
  await expect(trace).toHaveCSS('stroke', SPRING_GREEN);
  await expect.poll(async () => {
    await page.getByTitle('Zoom in').click();
    return (await measureTrace(node)).borderPx;
  }).toBeGreaterThan(MIN_TRACE_PX);
  // The border width transitions independently of the screen-space minimum.
  await expect.poll(async () => {
    const close = await measureTrace(node);
    return close.tracePx - close.borderPx;
  }).toBeCloseTo(0);
  expect((await measureTrace(node)).percent).toBeCloseTo(0.25);
  await page.getByRole('button', { name: 'Advance tick' }).click();
  await expect.poll(async () => (await measureTrace(node)).percent).toBeCloseTo(0.5);
  await expect.poll(async () => {
    await page.getByTitle('Zoom out').click();
    return (await measureTrace(node)).borderPx;
  }, { intervals: [100] }).toBeLessThan(MIN_TRACE_PX);
  await expect.poll(async () => (await measureTrace(node)).tracePx).toBeCloseTo(MIN_TRACE_PX);
  await page.locator('mr-graph-canvas').evaluate(canvas => {
    canvas.style.setProperty('--mr-progress-color', 'teal');
    canvas.style.setProperty('--mr-progress-min-width', '4px');
  });
  await expect(trace).toHaveCSS('stroke', 'rgb(0, 128, 128)');
  expect((await measureTrace(node)).tracePx).toBeCloseTo(4);
  await expect(page.locator('mr-graph-canvas')).toHaveAttribute('data-render-generation', String(generation));
});

test('the trace follows transformed polygon edges as well as rectangular steps', async ({ page }) => {
  await page.goto('/workflows/trip?titles=wrap');
  await waitForStableGraph(page);
  await page.getByRole('button', { name: 'Advance tick' }).click();
  const node = page.locator(RUNNING);
  await expect(node.locator('polygon.label-container')).toHaveCount(1);
  await expect(node.locator('.mr-node-progress-trace')).toHaveCount(1);
  const shape = await measureTrace(node);
  expect(shape.aligned).toBe(true);
  shape.path.forEach((value, index) => expect(value).toBeCloseTo(shape.bounds[index]));
  expect(shape.percent).toBeCloseTo(0.25);
});

test('child progress switches in place and matches the steps inside the subgraph', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs?scenario=progress');
  const generation = await waitForStableGraph(page);
  const node = page.locator(RUNNING).filter({ hasText: 'Sync order' });
  const paths = node.locator(':scope > .mr-node-progress-trace');
  await expect(paths).toHaveCount(3);
  await node.click();
  const selection = node.locator('.mr-node-outline-selected');
  await expect(selection).toHaveCount(1);
  const camera = () => page.locator('.graph-camera__scene').evaluate(scene => (scene as HTMLElement).style.transform);
  const original = await camera();
  const samples = [
    { name: 'Overall only', percentages: [50] },
    { name: '+ SQL 75%', percentages: [50, 75] },
    { name: '+ SQL 75% & Kafka 25%', percentages: [50, 75, 25] },
  ];
  for (const { name, percentages } of samples) {
    const button = page.getByRole('button', { name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(paths).toHaveCount(percentages.length);
    await expect(page.getByRole('progressbar', { name: 'Overall progress' })).toHaveAttribute('aria-valuenow', '50');
    const children = page.getByRole('progressbar', { name: /Child progress/ });
    await expect(children).toHaveCount(percentages.length - 1);
    expect(await children.evaluateAll(bars => bars.map(bar => Number(bar.getAttribute('aria-valuenow'))))).toEqual(percentages.slice(1));
    const overall = await measureTrace(node);
    expect(overall.path).toEqual(overall.bounds);
    expect(overall.tracePx).toBeCloseTo(Math.max(MIN_TRACE_PX, overall.borderPx));
    const rings = await paths.evaluateAll(elements => elements.map(element => {
      const path = element as SVGPathElement;
      return {
        percent: Math.round(100 * (1 - parseFloat(path.style.strokeDashoffset) / path.getTotalLength())),
        width: path.getBBox().width,
        stroke: parseFloat(getComputedStyle(path).strokeWidth),
      };
    }));
    expect(rings.map(ring => ring.percent)).toEqual(percentages);
    for (const [index, child] of rings.slice(1).entries()) {
      expect(child.stroke).toBeGreaterThan(2);
      expect(child.width - rings[index].width).toBeGreaterThan(child.stroke + rings[index].stroke);
    }
    const outlineWidth = await selection.evaluate(el => (el as SVGGraphicsElement).getBBox().width);
    expect(outlineWidth - rings[rings.length - 1].width).toBeGreaterThan(6);
    await expect(page.locator('mr-graph-canvas')).toHaveAttribute('data-render-generation', String(generation));
    expect(await camera()).toEqual(original);
  }
  await node.evaluate(element => (element as SVGGElement).style.setProperty('--mr-progress-child-ring-opacity', '0.4'));
  await expect(paths.last()).toHaveCSS('opacity', '0.4');
  await expect(paths.first()).toHaveCSS('opacity', '1');
  await node.dblclick();
  await waitForStableGraph(page, generation);
  const running = page.locator(RUNNING);
  await expect(running).toHaveCount(2);
  expect((await measureTrace(running.filter({ hasText: 'Poll SQL cache' }))).percent).toBeCloseTo(0.75);
  expect((await measureTrace(running.filter({ hasText: 'Await Kafka message' }))).percent).toBeCloseTo(0.25);
});

test('stack styling applies only to completed layers during live progress', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs?scenario=progress');
  const generation = await waitForStableGraph(page);
  const node = page.locator('.graph-camera__scene g.node').filter({ hasText: 'Sync order' });
  const done = node.locator('.mr-stack-card.done');
  const running = node.locator('.mr-stack-card.running');
  const front = node.locator(':scope > .label-container');
  const trace = node.locator('.mr-node-progress-trace');
  const style = page.getByLabel('Progress style');
  await expect(done).toHaveCount(2);
  await expect(running).toHaveCount(2);
  // Use the demo's dark theme colours so transitions cannot skew the baseline.
  const success = 'rgb(52, 211, 153)';
  const active = 'rgb(129, 140, 248)';
  await expect(done.first()).toHaveCSS('stroke', success);
  await expect(style).toHaveValue('dim');
  await expect(done.first()).toHaveCSS('opacity', '0.32');
  await style.selectOption('original');
  await expect(done.first()).toHaveCSS('opacity', '1');
  await style.selectOption('dim');
  await expect(done.last()).toHaveCSS('opacity', '0.32');
  await expect(running.first()).toHaveCSS('opacity', '1');
  await expect(front).toHaveCSS('stroke', active);
  await expect(trace.first()).toHaveCSS('stroke', SPRING_GREEN);
  await page.getByRole('button', { name: 'Overall only' }).click();
  const waiting = node.locator('.mr-stack-card:not(.done):not(.running)');
  await expect(waiting).toHaveCount(2);
  await expect(waiting.first()).toHaveCSS('opacity', '1');
  await expect(done.last()).toHaveCSS('opacity', '0.32');
  await page.getByRole('button', { name: '+ SQL 75% & Kafka 25%' }).click();
  await style.selectOption('fill');
  await expect(done.first()).toHaveCSS('opacity', '1');
  await expect(done.first()).not.toHaveCSS('stroke', success);
  await expect(running.last()).toHaveCSS('stroke', active);
  await style.selectOption('gold');
  await expect(trace.first()).toHaveCSS('stroke', 'rgb(255, 207, 87)');
  await expect(done.last()).toHaveCSS('stroke', success);

  // Apply all three overrides directly on the host, independent of the sample.
  await style.selectOption('original');
  await page.locator('mr-task-graph').evaluate(host => {
    host.style.setProperty('--mr-stack-progress-opacity', '0.5');
    host.style.setProperty('--mr-stack-progress-stroke', 'olive');
    host.style.setProperty('--mr-stack-progress-fill', 'navy');
  });
  await expect(done.first()).toHaveCSS('opacity', '0.5');
  await expect(done.first()).toHaveCSS('stroke', 'rgb(128, 128, 0)');
  await expect(done.first()).toHaveCSS('fill', 'rgb(0, 0, 128)');
  await page.getByRole('button', { name: 'Finished' }).click();
  await expect(trace).toHaveCount(0);
  await expect(done).toHaveCount(4);
  await expect(front).toHaveCSS('stroke', success);
  for (const card of await done.all()) {
    await expect(card).toHaveCSS('stroke', success);
    await expect(card).toHaveCSS('opacity', '1');
    await expect(card).not.toHaveCSS('fill', 'rgb(0, 0, 128)');
  }
  await expect(page.locator('mr-graph-canvas')).toHaveAttribute('data-render-generation', String(generation));
});

test('each running layer stays bright through the last step with a dark front', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs?scenario=progress&style=front');
  const generation = await waitForStableGraph(page);
  const node = page.locator('.graph-camera__scene g.node').filter({ hasText: 'Sync order' });
  const front = node.locator(':scope > .label-container');
  const activeLayers = node.locator('.mr-stack-card.running');
  const badge = node.locator('.mr-node-progress-badge');
  const trace = node.locator('.mr-node-progress-trace');
  await expect(activeLayers).toHaveCount(2);
  await expect(front).toHaveCSS('opacity', '0.32');
  await expect(activeLayers.last()).toHaveCSS('opacity', '1');
  await expect(trace.first()).toHaveCSS('opacity', '1');
  await expect(badge).toHaveText('50%');
  await page.getByRole('button', { name: 'Overall only' }).click();
  await expect(activeLayers).toHaveCount(0);
  await expect(front).toHaveCSS('opacity', '1');
  await page.getByRole('button', { name: '+ SQL 75%', exact: true }).click();
  await expect(activeLayers).toHaveCount(1);
  await expect(front).toHaveCSS('opacity', '0.32');
  await expect(activeLayers).toHaveCSS('opacity', '1');
  await page.getByRole('button', { name: 'Last step' }).click();
  await expect(badge).toHaveText('75%');
  await expect(front).toHaveCSS('opacity', '0.32');
  await expect(activeLayers).toHaveCSS('opacity', '1');
  await expect(node.locator('.mr-stack-card').last()).toHaveClass(/running/);
  await expect(node.locator('.mr-stack-card.done')).toHaveCount(3);
  await page.getByRole('button', { name: 'Finished' }).click();
  await expect(trace).toHaveCount(0);
  await expect(front).toHaveCSS('opacity', '1');
  await expect(node.locator('.mr-stack-card.done')).toHaveCount(4);
  await page.getByRole('button', { name: '+ SQL 75% & Kafka 25%' }).click();
  await expect(front).toHaveCSS('opacity', '0.32');
  await expect(activeLayers.first()).toHaveCSS('opacity', '1');
  await expect(page.locator('mr-graph-canvas')).toHaveAttribute('data-render-generation', String(generation));
});

test('pulse affects child brightness only and respects reduced motion', async ({ page }) => {
  await page.goto('/graph-interactions/subgraphs?scenario=progress&style=pulse');
  await waitForStableGraph(page);
  await expect(page.getByLabel('Progress style')).toHaveValue('pulse');
  const trace = page.locator(RUNNING).locator('.mr-node-progress-trace');
  const host = page.locator('mr-task-graph');
  await expect(host).not.toHaveCSS('animation-name', 'none');
  const setPhase = (phase: number) => host.evaluate((el, fraction) => {
    const animation = el.getAnimations()[0];
    animation.pause();
    animation.currentTime = Number(animation.effect!.getTiming().duration) * fraction;
  }, phase);
  await setPhase(0);
  await expect(trace.last()).toHaveCSS('opacity', '0.48');
  await expect(trace.first()).toHaveCSS('opacity', '1');
  await setPhase(1);
  await expect(trace.last()).toHaveCSS('opacity', '1');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(host).toHaveCSS('animation-name', 'none');
  await expect(trace.last()).toHaveCSS('opacity', '0.7');
});

test.describe('high-density displays', () => {
  test.use({ viewport: { width: 1600, height: 960 }, deviceScaleFactor: 2 });

  test('the fitted badge actually paints its percentage before any interaction', async ({ page }) => {
    await page.goto('/graph-interactions/subgraphs?scenario=progress');
    await waitForStableGraph(page);
    const badge = page.locator(RUNNING).locator('.mr-node-progress-badge');
    await expect(badge).toHaveText('50%');

    // At maximum zoom Chromium could report visible SVG text with normal bounds
    // while painting a blank pill. Only the digits are near-white on this dark badge.
    const png = await badge.screenshot();
    const ink = await page.evaluate(async data => {
      const image = new Image();
      image.src = 'data:image/png;base64,' + data;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let lightPixels = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        if (Math.min(pixels[i], pixels[i + 1], pixels[i + 2]) > 180) lightPixels++;
      }
      return lightPixels / (image.width * image.height);
    }, png.toString('base64'));
    expect(ink, 'percentage text should occupy at least 1% of the dark badge').toBeGreaterThan(0.01);
  });
});
