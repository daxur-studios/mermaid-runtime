import { expect, test, type Page } from '@playwright/test';
import { waitForStableGraph } from './fixtures/layout-probe';

/**
 * Most a label's text may poke out of its node box (screen px).
 *
 * VALUE: Absorbs sub-pixel rounding; a real overflow is several pixels (a
 * 4-line label measured as 5 lines spilled about 12).
 */
const MAX_LABEL_SPILL_PX = 1;

/** Fewest lines the longest step name must wrap onto, so the check proves wrapping happened. */
const MIN_WRAPPED_LINES = 3;

test('long step names wrap inside their nodes in both directions', async ({ page }) => {
  await page.goto('/large-flow');
  await page.getByRole('combobox', { name: 'Flow size', exact: true }).selectOption({ label: '24 steps · 1 trip' });
  await page.getByRole('combobox', { name: 'View', exact: true }).selectOption({ label: 'Grouped steps' });
  await page.getByRole('checkbox', { name: 'Long step names' }).check();

  for (const layout of ['TD', 'LR']) {
    await page.getByRole('combobox', { name: 'Layout', exact: true }).selectOption(layout);
    await waitForStableGraph(page);

    const labels = await page.evaluate(() => {
      const svg = document.querySelector('.graph-canvas__mermaid svg') as SVGSVGElement;
      return [...svg.querySelectorAll('g.node')].map((node) => {
        const label = node.querySelector('.nodeLabel')!;
        const paragraph = label.querySelector('p') ?? label;
        const box = [...node.querySelectorAll('rect, polygon, path')]
          .filter((shape) => !shape.classList.contains('mr-node-decoration'))
          .map((shape) => shape.getBoundingClientRect())
          .sort((a, b) => b.width * b.height - a.width * a.height)[0];
        const range = document.createRange();
        range.selectNodeContents(label);
        const text = range.getBoundingClientRect();
        const scale = svg.getBoundingClientRect().width / svg.viewBox.baseVal.width;
        return {
          title: label.textContent?.trim().slice(0, 30) ?? '',
          spill: Math.max(box.top - text.top, text.bottom - box.bottom, box.left - text.left, text.right - box.right),
          lines: Math.round(text.height / scale / parseFloat(getComputedStyle(paragraph).lineHeight)),
        };
      });
    });

    expect(labels.length, `${layout}: nodes`).toBe(24);
    for (const label of labels) {
      expect(label.spill, `${layout}: "${label.title}" spills out of its node`).toBeLessThanOrEqual(MAX_LABEL_SPILL_PX);
    }
    expect(Math.max(...labels.map((label) => label.lines)), `${layout}: longest name wraps`).toBeGreaterThanOrEqual(MIN_WRAPPED_LINES);
  }
});

test('command lines show under the title as typed, with quotes, angle brackets and braces intact', async ({ page }) => {
  await page.goto('/large-flow');
  await page.getByRole('combobox', { name: 'Flow size', exact: true }).selectOption({ label: '24 steps · 1 trip' });
  await page.getByRole('combobox', { name: 'View', exact: true }).selectOption({ label: 'Grouped steps' });
  await page.getByRole('checkbox', { name: 'Command lines' }).check();
  await waitForStableGraph(page);

  const commands = await page.evaluate(() => {
    const svg = document.querySelector('.graph-canvas__mermaid svg') as SVGSVGElement;
    return [...svg.querySelectorAll('g.node')].map((node) => {
      const subtitle = node.querySelector('.mr-node-subtitle');
      const title = node.querySelector('.nodeLabel')!.textContent!.replace(subtitle?.textContent ?? '', '').trim();
      return { title, params: [...node.querySelectorAll('.mr-node-param')].map((param) => param.textContent), command: subtitle?.textContent ?? null, below: subtitle ? subtitle.getBoundingClientRect().top >= node.querySelector('p')!.getBoundingClientRect().top : false };
    });
  });

  expect(commands.length).toBe(24);
  for (const { title, command, below, params } of commands) {
    expect(params, `"${title}": {{placeholders}} are highlighted`).toEqual([title.startsWith('Assert') ? '{{depotId}}' : '{{tripId}}']);
    expect(command, `"${title}" has a command line`).toMatch(/^tripcli /);
    expect(below, `"${title}": command is part of its label`).toBe(true);
  }
  expect(commands.find((entry) => entry.title === 'Assert trip mapping')?.command).toBe('tripcli assert assert-trip-mapping --expect "<public_guid>" --depot {{depotId}}');
});

test('compare full, wide and short titles with icons and keep the original in details', async ({ page }, info) => {
  await page.setViewportSize({ width: 1600, height: 960 });
  await page.goto('/workflows/trip?titles=wrap');
  let generation = await waitForStableGraph(page);
  const nodes = page.locator('.graph-canvas__mermaid g.node');
  await expect(nodes).toHaveCount(4);
  const sql = nodes.filter({ hasText: 'Check required tables' });
  const label = sql.locator('.nodeLabel');
  const shape = sql.locator('rect.label-container');
  const size = () => shape.evaluate(rect => {
    const { width, height } = (rect as SVGRectElement).getBBox();
    return { width, height };
  });
  const full = await size();
  const modes = page.getByLabel('Title style');
  for (const style of ['wrap', 'wide', 'short']) {
    if (style !== 'wrap') {
      await modes.selectOption(style);
      generation = await waitForStableGraph(page, generation);
    }
    await expect(sql.locator('.mr-node-icon svg')).toHaveCount(1);
    if (style === 'wide') expect((await size()).width).toBeGreaterThan(full.width);
    if (style === 'short') {
      expect((await size()).height).toBeLessThan(full.height);
      await expect(label).not.toContainText('public_guid_mapping');
    } else {
      await expect(label).toContainText('public_guid_mapping');
    }
    await sql.click();
    await expect(page.locator('.details h2')).toContainText('public_guid_mapping');
    await expectTitlesInsideNodes(page);
    await info.attach('titles-' + style, { body: await page.locator('mr-graph-canvas').screenshot(), contentType: 'image/png' });
  }
});

/** Check natural scene units so a distant zoom cannot conceal text outside the shape. */
async function expectTitlesInsideNodes(page: Page) {
  const nodes = page.locator('.graph-canvas__mermaid g.node');
  await expect(nodes).toHaveCount(4);
  const geometry = await nodes.evaluateAll(items => items.map(node => {
    const range = document.createRange();
    range.selectNodeContents(node.querySelector('.nodeLabel')!);
    const text = range.getBoundingClientRect();
    const box = node.querySelector('.label-container')!.getBoundingClientRect();
    const scale = (node as SVGGElement).getScreenCTM()!.a;
    return Math.max(box.left - text.left, text.right - box.right, box.top - text.top, text.bottom - box.bottom) / scale;
  }));
  expect(Math.max(...geometry)).toBeLessThanOrEqual(MAX_LABEL_SPILL_PX);
}

test('host paragraph overrides cannot widen or overflow measured node titles', async ({ page }) => {
  await page.goto('/workflows/trip?titles=wrap');
  let generation = await waitForStableGraph(page);
  await page.getByLabel('Command lines').check();
  generation = await waitForStableGraph(page, generation);
  const node = page.locator('.graph-canvas__mermaid .node').filter({ hasText: 'Check required tables' });
  await expect(node.locator('.mr-node-subtitle')).toContainText('tripcli');
  await expect(node.locator('.mr-node-icon svg')).toHaveCount(1);
  for (const rule of ['white-space: nowrap', 'font: 19px monospace']) {
    const host = await page.addStyleTag({ content: '.graph-canvas__mermaid p { ' + rule + ' }' });
    await expectTitlesInsideNodes(page);
    await host.evaluate(style => style.remove());
  }
  expect(await waitForStableGraph(page)).toBe(generation);
});
