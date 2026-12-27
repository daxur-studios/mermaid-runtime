import { afterEach, describe, expect, it, vi } from 'vitest';
import { edgeBounds } from './edge-bounds';

describe('Activity preview edge clearance', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('uses the native SVG transform on a rendered path', () => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', 'M0,0L0,50L100,50');
    svg.append(path);
    document.body.append(svg);
    try {
      const boxes = edgeBounds(path, path.getBoundingClientRect());
      expect(boxes.length).toBe(2);
      expect(boxes[0].width).toBeCloseTo(0);
      expect(boxes[1].height).toBeCloseTo(0);
    } finally {
      svg.remove();
    }
  });

  const bounds = new DOMRect(10, 20, 200, 100);
  function measure(data: string, matrix: DOMMatrix | null = new DOMMatrix().translate(10, 20).scale(2)) {
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', data);
    vi.spyOn(path, 'getScreenCTM').mockReturnValue(matrix);
    return edgeBounds(path, bounds);
  }

  it('keeps straight legs and rounded corners clear under a translated zoom', () => {
    expect(measure('M0,0 L0,40 Q0,50 10,50 L100,50')).toEqual([
      { x: 10, y: 20, width: 0, height: 80 },
      { x: 10, y: 100, width: 20, height: 20 },
      { x: 30, y: 120, width: 180, height: 0 },
    ]);
  });

  it('includes cubic controls but clips them to the original measured bounds', () => {
    expect(measure('M0,0C10,-1,30,40,40,30L100,50')).toEqual([
      { x: 10, y: 20, width: 80, height: 80 },
      { x: 90, y: 80, width: 120, height: 40 },
    ]);
  });

  it('keeps a horizontal leg even when the browser rounds its position outwards', () => {
    const boxes = measure('M0,0 L0,50 L100,50', new DOMMatrix().translate(10, 20.00001).scale(2));
    expect(boxes[1]).toEqual({ x: 10, y: 120, width: 200, height: 0 });
  });

  it('falls back to the whole edge if any segment is unsupported or the transform is unavailable', () => {
    for (const d of ['M0,0 L10,10 l90,40', 'M0,0 L10,10 M80,45 L100,50', 'M0,0L20,30Q0,1',
      'M0,0L10,0L50,20 100,50', 'M0,0' + 'L10,10'.repeat(100)]) {
      expect(measure(d)).toEqual([bounds]);
    }
    expect(measure('M0,0L10,10L100,50', null)).toEqual([bounds]);
  });
});
