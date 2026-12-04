import { expect, test } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

test('stacked subgraph cards render 3D stacks without clipping and propagate status back-to-front with zero Mermaid re-render', async ({ page }) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));

  await page.goto('/graph-interactions/subgraphs');
  await waitForStableGraph(page);

  // Measure stacked cards on the 4 subgraph nodes (2, 4, 10, 50 steps)
  const initial = await page.evaluate(() => {
    const svg = document.querySelector('.graph-canvas__mermaid:not(.graph-canvas__render-sandbox) svg') as SVGSVGElement;
    const svgId = svg?.id ?? '';
    const nodes = [...svg.querySelectorAll<SVGGElement>('g.node')].map((node) => {
      const label = node.textContent?.trim() ?? '';
      const frontRect = node.querySelector<SVGRectElement>('.label-container');
      const cards = [...node.querySelectorAll<SVGRectElement>(':scope > .mr-node-subgraph-stack > rect.mr-stack-card')];
      const frontBox = frontRect?.getBoundingClientRect();
      const deepestBox = cards[0]?.getBoundingClientRect();
      return {
        label,
        cardCount: cards.length,
        backmostClasses: cards[0] ? [...cards[0].classList] : [],
        closestClasses: cards.length > 0 ? [...cards[cards.length - 1].classList] : [],
        frontHeight: frontRect ? frontRect.height.baseVal.value : 0,
        frontWidth: frontRect ? frontRect.width.baseVal.value : 0,
        backmostWidth: cards[0] ? cards[0].width.baseVal.value : 0,
        envelopeRect: frontBox && deepestBox
          ? {
              left: Math.min(frontBox.left, deepestBox.left),
              right: Math.max(frontBox.right, deepestBox.right),
              top: frontBox.top,
              bottom: Math.max(frontBox.bottom, deepestBox.bottom),
            }
          : frontBox
            ? { left: frontBox.left, right: frontBox.right, top: frontBox.top, bottom: frontBox.bottom }
            : null,
      };
    });
    return { svgId, nodes };
  });

  const sg2 = initial.nodes.find((n) => n.label.includes('2 steps'))!;
  const sg4 = initial.nodes.find((n) => n.label.includes('4 steps'))!;
  const sg10 = initial.nodes.find((n) => n.label.includes('10 steps'))!;
  const sg50 = initial.nodes.find((n) => n.label.includes('50 steps'))!;

  expect(sg2.cardCount, '2-step subgraph renders 2 behind-cards').toBe(2);
  expect(sg4.cardCount, '4-step subgraph renders 4 behind-cards').toBe(4);
  expect(sg10.cardCount, '10-step subgraph renders 10 behind-cards').toBe(10);
  expect(sg50.cardCount, '50-step subgraph renders 50 behind-cards').toBe(50);

  // Backmost cards are narrower than front cards (3D perspective taper)
  expect(sg4.backmostWidth).toBeLessThan(sg4.frontWidth);
  expect(sg50.backmostWidth).toBeLessThan(sg4.backmostWidth);

  // At tick 1, sg-4 has child 0 done (backmost) and child 1 running
  expect(sg4.backmostClasses).toContain('done');
  expect(sg4.closestClasses).not.toContain('done');

  // Verify no two node envelopes (including their behind-cards) overlap in screen coordinates
  const rects = initial.nodes.map((n) => n.envelopeRect).filter((r): r is NonNullable<typeof r> => !!r);
  for (let i = 0; i < rects.length; i++) {
    for (let j = i + 1; j < rects.length; j++) {
      const a = rects[i];
      const b = rects[j];
      const overlapsX = a.left < b.right - 1 && a.right > b.left + 1;
      const overlapsY = a.top < b.bottom - 1 && a.bottom > b.top + 1;
      expect(overlapsX && overlapsY, `nodes ${i} and ${j} must not overlap`).toBe(false);
    }
  }

  // Click "Step forward" twice and verify status propagates toward the front card with ZERO Mermaid re-render
  await page.getByRole('button', { name: 'Step forward' }).click();
  await page.getByRole('button', { name: 'Step forward' }).click();

  await expect.poll(async () => {
    return page.evaluate(() => {
      const svg = document.querySelector('.graph-canvas__mermaid:not(.graph-canvas__render-sandbox) svg') as SVGSVGElement;
      const sg4Node = [...svg.querySelectorAll<SVGGElement>('g.node')].find((n) => n.textContent?.includes('4 steps'));
      const cards = [...(sg4Node?.querySelectorAll<SVGRectElement>(':scope > .mr-node-subgraph-stack > rect.mr-stack-card') ?? [])];
      return {
        svgId: svg?.id ?? '',
        doneCount: cards.filter((c) => c.classList.contains('done')).length,
        runningIndex: cards.findIndex((c) => c.classList.contains('running')),
      };
    });
  }).toEqual({
    svgId: initial.svgId,
    doneCount: 3,
    runningIndex: 3,
  });

  // Toggling Stacked cards off removes behind-card groups cleanly
  await page.getByRole('checkbox', { name: 'Stacked cards' }).uncheck();
  await waitForStableGraph(page);
  await expect(page.locator('.graph-canvas__mermaid:not(.graph-canvas__render-sandbox) .mr-node-subgraph-stack')).toHaveCount(0);

  expect(pageErrors).toEqual([]);
});
