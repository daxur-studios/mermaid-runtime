import { describe, expect, it } from 'vitest';
import { decodeBookmark, DemoBookmark, encodeBookmark, hasBookmarkPath } from './demo-bookmark';

describe('demo camera links', () => {
  const key = 'trip-1';
  const example: DemoBookmark = {
    layout: { direction: 'LR', view: 'subflows', groupFlow: 'alternate', shapes: true, commands: false,
      longLabels: true, titleMode: 'wide' },
    path: ['trip-1-phase-0'],
    camera: { centerX: -0.25, centerY: 1.3, scale: 1.25 },
  };
  const link = encodeBookmark(key, example);
  it('round-trips the path, layout and manual camera including centres outside the drawing', () => {
    expect(decodeBookmark(link, key)).toEqual(example);
    const root = { ...example, path: [], camera: null };
    expect(decodeBookmark(encodeBookmark(key, root), key)).toEqual(root);
  });

  it('rejects stale fixtures, malformed positions and unrelated data', () => {
    expect(decodeBookmark(link, 'trip-5')).toBeNull();
    for (const bad of ['0,0,Infinity', '0,0,-1', '1,2,0', ',,', '0x1,0,1', '1,1,1~extra', '0,1,1,1']) {
      expect(decodeBookmark(link.replace(/[^~]+$/, bad), key)).toBeNull();
    }
    for (const bad of [link.replace('v1', 'v2'), link.replace('LR', 'sideways'), link.replace('trip-1-phase-0', 'label'),
      link.replace('subflows', 'flat'), link + '0'.repeat(512)]) {
      expect(decodeBookmark(bad, key)).toBeNull();
    }
  });

  it('walks only drillable nodes in the loaded graph', () => {
    const graph = { nodes: [{ id: 'a', title: 'A', status: 'complete', subgraph: {
      nodes: [{ id: 'b', title: 'B', status: 'complete' }] } }] };
    expect(hasBookmarkPath(graph, [])).toBe(true);
    expect(hasBookmarkPath(graph, ['a'])).toBe(true);
    expect(hasBookmarkPath(graph, ['a', 'b'])).toBe(false);
    expect(hasBookmarkPath(graph, ['missing'])).toBe(false);
  });
});
