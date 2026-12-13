import { layoutPreviews } from './preview-layout';

describe('Trip screen-space previews', () => {
  const area = { width: 1014, height: 549 };
  const chrome = [
    { x: 0, y: 0, width: 681, height: 44 },
    { x: 650, y: 255, width: 158, height: 39 },
    { x: 840, y: 255, width: 161, height: 39 },
    { x: 778, y: 495, width: 236, height: 54 },
  ];
  const pair = [
    { type: 'Playwright', rect: { x: 479, y: 208, width: 139, height: 51 } },
    { type: 'SQL', rect: { x: 491, y: 290, width: 116, height: 51 } },
  ];

  it('keeps both cards apart and clear of the breadcrumb', () => {
    const [browser, sql] = layoutPreviews(area, chrome, pair);
    expect(browser.y).toBeGreaterThan(chrome[0].height);
    expect(sql.y - browser.y - browser.height).toBeGreaterThanOrEqual(12);
    expect(browser.x + browser.width).toBeLessThan(pair[0].rect.x);
  });

  it('keeps one large footprint with two accurate pointer positions', () => {
    const boxes = layoutPreviews(area, chrome, pair, true);
    expect(boxes.length).toBe(1);
    const [box] = boxes;
    expect(box.width).toBeGreaterThan(338);
    expect(box.side).toBe('right');
    expect(box.offsets.map(n => n + box.y)).toEqual([233.5, 315.5]);
  });

  it('holds tabs while moving and requires clearance to split again', () => {
    const close = [pair[0], { ...pair[1], rect: { ...pair[1].rect, y: 280 } }];
    expect(layoutPreviews(area, chrome, close)).toHaveSize(2);
    expect(layoutPreviews(area, chrome, close, false, true)).toHaveSize(1);
    expect(layoutPreviews(area, chrome, pair, false, true, true)).toHaveSize(1);
    expect(layoutPreviews(area, chrome, pair, false, true)).toHaveSize(2);
  });

  it('supports a horizontal pair with a downward pointer and avoids other nodes', () => {
    const row = pair.map((node, i) => ({ ...node, rect: { x: 370 + i * 170, y: 401, width: 128, height: 50 } }));
    const [box] = layoutPreviews(area, [], row, true);
    expect(box.side).toBe('bottom');
    expect(box.offsets.map(n => n + box.x)).toEqual([434, 604]);
    expect(layoutPreviews(area, [box], row, true)).toEqual([]);
  });

  it('defers to details for crowded, missing, offscreen or unsupported sets', () => {
    expect(layoutPreviews(area, [], [])).toEqual([]);
    expect(layoutPreviews(area, [], [...pair, pair[0]])).toEqual([]);
    expect(layoutPreviews(area, [{ ...area, x: 0, y: 0 }], pair)).toEqual([]);
    expect(layoutPreviews(area, [], [{ ...pair[0], rect: { ...pair[0].rect, x: -2 } }])).toEqual([]);
  });
});
