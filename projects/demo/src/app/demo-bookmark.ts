import type { MermaidRuntime } from '@daxur-studios/mermaid-runtime';
import type { DemoView } from './work-demo-data';

/** Layout fields that affect the meaning of a saved position. */
interface ViewLayout {
  direction: 'LR' | 'TD';
  view: DemoView;
  groupFlow: 'alternate' | 'same';
  longLabels: boolean;
  titleMode: 'wrap' | 'wide' | 'short';
  shapes: boolean;
  commands: boolean;
}

/** A shareable demo location. A null camera requests a fresh fit. */
export interface DemoBookmark {
  layout: ViewLayout;
  path: string[];
  camera: MermaidRuntime.GraphView | null;
}

/** Keep subpixel precision on large graphs without writing floating point noise. */
const DECIMAL_PLACES = 6;
/** Reject oversized links before splitting path segments. */
const MAX_LINK_LENGTH = 512;
/** Only synthetic group IDs may be shared. */
const GROUP_ID = /^(?:trip-\d+-phase-\d+|trip-1-phase-4-checks|rnd-\d+-p\d+)$/;

/** Encode a versioned location without serialising labels, step data or run state. */
export function encodeBookmark(key: string, { layout, path, camera }: DemoBookmark): string {
  const { direction, view, groupFlow, longLabels, titleMode, shapes, commands } = layout;
  const pose = camera
    ? [camera.centerX, camera.centerY, camera.scale].map(value => Number(value.toFixed(DECIMAL_PLACES))).join(',')
    : 'fit';
  return ['v1', key, direction, view, groupFlow, longLabels ? titleMode : 'normal',
    `${Number(shapes)}${Number(commands)}`, path.join('/') || 'root', pose].join('~');
}

/** Reject stale graph identities and malformed layouts before touching the viewer. */
export function decodeBookmark(value: string | null, key: string): DemoBookmark | null {
  if (!value || value.length > MAX_LINK_LENGTH) return null;
  const [version, graph, direction, view, groupFlow, title, flags, level, pose, extra] = value.split('~');
  if (version !== 'v1' || graph !== key || extra !== undefined || !level || !pose ||
      (direction !== 'LR' && direction !== 'TD') ||
      (view !== 'subflows' && view !== 'flat' && view !== 'grouped') ||
      (groupFlow !== 'alternate' && groupFlow !== 'same') ||
      (title !== 'normal' && title !== 'wrap' && title !== 'wide' && title !== 'short') ||
      !/^[01]{2}$/.test(flags)) return null;
  const path = level === 'root' ? [] : level.split('/');
  if (path.length && (view !== 'subflows' || !path.every(id => GROUP_ID.test(id)))) return null;
  let camera: MermaidRuntime.GraphView | null = null;
  if (pose !== 'fit') {
    const parts = pose.split(',');
    if (parts.length !== 3 || !parts.every(part => /^-?\d+(?:\.\d+)?$/.test(part))) return null;
    const [centerX, centerY, scale] = parts.map(Number);
    if (![centerX, centerY, scale].every(Number.isFinite) || scale <= 0) return null;
    camera = { centerX, centerY, scale };
  }
  return {
    path, camera,
    layout: { direction, view, groupFlow, longLabels: title !== 'normal', titleMode: title === 'normal' ? 'wrap' : title,
      shapes: flags[0] === '1', commands: flags[1] === '1' },
  };
}

/** Validate against this fixture before requesting a path that could otherwise wait for late data. */
export function hasBookmarkPath(graph: MermaidRuntime.Graph, path: readonly string[]): boolean {
  for (const id of path) {
    const next = graph.nodes.find(node => node.id === id)?.subgraph;
    if (!next) return false;
    graph = next;
  }
  return true;
}
