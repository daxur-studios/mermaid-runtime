import { describe, expect, it } from 'vitest';
import { layoutPreviews, type PreviewTarget } from './preview-layout';

describe('Activity screen-space previews', () => {
  const area = { width: 1014, height: 549 };
  const chrome = [
    { x: 0, y: 0, width: 681, height: 44 },
    { x: 650, y: 255, width: 158, height: 39 },
    { x: 840, y: 255, width: 161, height: 39 },
    { x: 778, y: 495, width: 236, height: 54 },
  ];
  const pair: PreviewTarget[] = [
    { size: 'image', rect: { x: 479, y: 208, width: 139, height: 51 } },
    { size: 'list', rect: { x: 491, y: 290, width: 116, height: 51 } },
  ];

  it('keeps both cards apart and clear of the breadcrumb', () => {
    const [browser, sql] = layoutPreviews(area, chrome, pair);
    expect(browser.y).toBeGreaterThan(chrome[0].height);
    expect(sql.y - browser.y - browser.height).toBeGreaterThanOrEqual(12);
    expect(browser.x + browser.width).toBeLessThan(pair[0].rect.x);
  });

  it('keeps one large footprint with two accurate pointer positions', () => {
    const boxes = layoutPreviews(area, chrome, pair, { enlarge: 0 });
    expect(boxes.length).toBe(1);
    const [box] = boxes;
    expect(box.width).toBeGreaterThan(338);
    expect(box.side).toBe('right');
    expect(box.offsets.map(n => n + box.y)).toEqual([233.5, 315.5]);
  });

  it('holds tabs while moving and requires clearance to split again', () => {
    const close = [pair[0], { ...pair[1], rect: { ...pair[1].rect, y: 280 } }];
    expect(layoutPreviews(area, chrome, close)).toHaveLength(2);
    expect(layoutPreviews(area, chrome, close, { grouped: true })).toHaveLength(1);
    expect(layoutPreviews(area, chrome, pair, { grouped: true, moving: true })).toHaveLength(1);
    expect(layoutPreviews(area, chrome, pair, { grouped: true })).toHaveLength(2);
  });

  it('supports a horizontal pair with a downward pointer and avoids other nodes', () => {
    const row = pair.map((node, i) => ({ ...node, rect: { x: 370 + i * 170, y: 401, width: 128, height: 50 } }));
    const [box] = layoutPreviews(area, [], row, { enlarge: 0 });
    expect(box.side).toBe('bottom');
    expect(box.offsets.map(n => n + box.x)).toEqual([434, 604]);
    expect(layoutPreviews(area, [box], row, { enlarge: 0 })).toEqual([]);
  });

  it('defers to details for crowded, missing, offscreen or unsupported sets', () => {
    expect(layoutPreviews(area, [], [])).toEqual([]);
    expect(layoutPreviews(area, [], [...pair, ...pair, ...pair])).toEqual([]);
    expect(layoutPreviews(area, [{ ...area, x: 0, y: 0 }], pair)).toEqual([]);
    expect(layoutPreviews(area, [], [{ ...pair[0], rect: { ...pair[0].rect, x: -2 } }])).toEqual([]);
  });

  it('keeps visible steps anchored independently when another step leaves view', () => {
    const hidden = { ...pair[0], rect: { ...pair[0].rect, x: -50 } };
    expect(layoutPreviews(area, chrome, [hidden, ...pair]).map(b => b.indices)).toEqual([[1], [2]]);
    expect(layoutPreviews(area, chrome, [hidden, ...pair], { enlarge: 0 })).toEqual([]);
  });

  it('caps the subset after visibility filtering and protects even the excluded nodes', () => {
    const steps: PreviewTarget[] = Array.from({ length: 8 }, (_, i) => ({
      size: 'compact', rect: { x: 490, y: 80 + i * 50, width: 100, height: 30 },
    }));
    const hidden = { ...steps[0], rect: { ...steps[0].rect, x: -1 } };
    const targets = [hidden, ...steps];
    const place = (subsetOrder: number[], enlarge?: number) =>
      layoutPreviews(area, chrome, targets, { subsetOrder, enlarge }).flatMap(box => box.indices);
    expect(place([])).toEqual([1, 2, 3, 4, 5]);
    expect(place([0, 3, 8, 6])).toEqual([1, 2, 3, 4, 8]);
    expect(place([8], 6)).toContain(6);
    const [candidate] = layoutPreviews(area, chrome, targets, { subsetOrder: [] });
    targets[8] = { ...steps[7], rect: candidate };
    const boxes = layoutPreviews(area, chrome, targets, { subsetOrder: [] });
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) {
      expect(box.x >= candidate.x + candidate.width || box.x + box.width <= candidate.x ||
        box.y >= candidate.y + candidate.height || box.y + box.height <= candidate.y).toBe(true);
    }
  });

  it('never merges distant steps or points through an intervening obstacle', () => {
    const distant: PreviewTarget = { size: 'compact', rect: { x: 10, y: 20, width: 80, height: 40 } };
    const divider = { x: 450, y: 190, width: 10, height: 180 };
    const boxes = layoutPreviews(area, [divider], [...pair, distant], { enlarge: 0 });
    expect(boxes.length).toBeGreaterThan(0);
    for (const box of boxes) {
      if (box.indices.includes(2)) expect(box.indices).toEqual([2]);
      else expect(box.side).not.toBe('right');
    }
  });

  it('uses extra height only when the ordinary tabs cannot reach the fifth step', () => {
    const place = (gap: number) => {
      const steps = (['image', 'list', 'compact', 'table', 'compact', 'list'] as const).map((size, i) => ({
        size, rect: { x: 620, y: 85 + i * gap, width: 108, height: 35 },
      }));
      return layoutPreviews(area, [chrome[0], { x: 730, y: 85, width: 140, height: 380 }],
        steps, { subsetOrder: [], grouped: true, flow: 'LR' });
    };
    expect(place(65)[0].indices).toEqual([0, 1, 2, 3, 4]);
    expect(place(65)[0].height).toBeGreaterThan(place(49)[0].height);
  });

  it('bounds every card and pointer through 3–5 concurrent steps across sizes and zooms', () => {
    for (const count of [3, 4, 5]) {
      for (const width of [390, 854, 1014, 1600]) {
        for (const zoom of [0.5, 0.8, 1, 1.6]) {
          const height = width * 0.55;
          const targets = (['image', 'list', 'compact', 'table', 'compact'] as const).slice(0, count).map((size, i) => ({
            size, rect: { x: width / 2, y: height / 2 + (i - count / 2) * zoom * 95, width: 125 * zoom, height: 50 * zoom },
          }));
          const obstacle = { x: 0, y: 0, width: width / 2, height: 44 };
          const clear = (a: typeof obstacle, b: typeof obstacle) => a.x >= b.x + b.width || b.x >= a.x + a.width ||
            a.y >= b.y + b.height || b.y >= a.y + a.height;
          for (const enlarged of [false, true]) {
            const boxes = layoutPreviews({ width, height }, [obstacle], targets, enlarged ? { enlarge: 0 } : {});
            const covered = boxes.flatMap(box => box.indices);
            expect(new Set(covered).size).toBe(covered.length);
            if (width >= 1014 && zoom <= 1) expect(covered.length).toBe(count);
            boxes.forEach((box, i) => {
              expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height).toBe(true);
              expect([obstacle, ...targets.map(t => t.rect), ...boxes.slice(0, i)].every(rect => clear(box, rect))).toBe(true);
              const vertical = box.side === 'left' || box.side === 'right';
              box.indices.forEach((index, j) => {
                const rect = targets[index].rect;
                expect((vertical ? box.y : box.x) + box.offsets[j]).toBeCloseTo(
                  vertical ? rect.y + rect.height / 2 : rect.x + rect.width / 2);
              });
            });
          }
        }
      }
    }
  });
});
