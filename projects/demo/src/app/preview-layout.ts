import type { GraphRect } from '@daxur-studios/mermaid-runtime';

type Side = 'top' | 'bottom' | 'left' | 'right';
type Size = Pick<GraphRect, 'width' | 'height'>;

/** One or two screen-space targets. A shared card must be able to point to either. */
export interface PreviewTarget {
  rect: GraphRect;
  type: string;
}

/** Side names describe the edge of the card carrying the pointer. */
export interface PreviewBox extends GraphRect {
  side: Side;
  offsets: number[];
}

/** Protect the rounded corners and keep the arrow clear of the progress trace. */
const POINTER_INSET = 24;
const NODE_GAP = 26;
/** Keep card shadows off neighbouring nodes and graph controls. */
const PADDING = 10;
/** More clearance is needed to separate tabs than to keep cards apart. */
const CARD_GAP = 12;
const SPLIT_GAP = 32;
/** Allow some displacement along the node edge to fit neighbouring previews. */
const MAX_SHIFT = 80;
/** Allow the shorter node in a pair to sit a little farther from the pointer. */
const MAX_STAGGER = 84;
/** Preferred dimensions and smaller readable alternatives, in screen pixels. */
const SIZES = {
  browser: [[252, 236], [242, 202], [224, 184]],
  list: [[282, 206], [238, 154], [212, 132]],
  message: [[232, 138], [212, 118]],
  tabs: [[338, 256], [284, 212], [260, 180]],
  large: [[462, 366], [396, 316], [330, 268], [292, 248]],
};
const SIDES: Side[] = ['bottom', 'top', 'right', 'left'];

function readable(target: PreviewTarget, box: PreviewBox): boolean {
  const minHeight = target.type === 'Playwright' ? SIZES.browser[1][1]
    : target.type === 'SQL' ? SIZES.list[0][1] : SIZES.message[1][1];
  return box.height >= minHeight;
}

function overlaps(a: GraphRect, b: GraphRect, gap: number): boolean {
  return a.x < b.x + b.width + gap && b.x < a.x + a.width + gap &&
    a.y < b.y + b.height + gap && b.y < a.y + a.height + gap;
}

function inside(r: GraphRect, area: Size, margin: number): boolean {
  return r.x >= margin && r.y >= margin && r.x + r.width <= area.width - margin && r.y + r.height <= area.height - margin;
}

/** Try centred and offset placements. Reject a group if either tab would point past a corner. */
function candidates(area: Size, obstacles: GraphRect[], targets: PreviewTarget[], sizes: number[][]): PreviewBox[] {
  const result: PreviewBox[] = [];
  for (const [width, height] of sizes) {
    for (const side of SIDES) {
      const horizontal = side === 'bottom' || side === 'top';
      const before = side === 'bottom' || side === 'right';
      const centers = targets.map(({ rect: r }) => horizontal ? r.x + r.width / 2 : r.y + r.height / 2);
      const edges = targets.map(({ rect: r }) => horizontal
        ? before ? r.y : r.y + r.height
        : before ? r.x : r.x + r.width);
      if (Math.max(...edges) - Math.min(...edges) > MAX_STAGGER) continue;
      const distance = before ? Math.min(...edges) - NODE_GAP - (horizontal ? height : width)
        : Math.max(...edges) + NODE_GAP;
      const length = horizontal ? width : height;
      const ideal = (Math.min(...centers) + Math.max(...centers) - length) / 2;
      const lo = Math.max(PADDING, Math.max(...centers) + POINTER_INSET - length, ideal - MAX_SHIFT);
      const hi = Math.min((horizontal ? area.width : area.height) - length - PADDING,
        Math.min(...centers) - POINTER_INSET, ideal + MAX_SHIFT);
      if (lo > hi) continue;
      for (const start of new Set([Math.min(hi, Math.max(lo, ideal)), lo, hi])) {
        const box = { x: horizontal ? start : distance, y: horizontal ? distance : start, width, height };
        if (!inside(box, area, PADDING) || obstacles.some(r => overlaps(r, box, PADDING))) continue;
        result.push({ ...box, side, offsets: centers.map(c => c - start) });
      }
    }
  }
  return result;
}

/**
 * Choose readable placements without changing the graph. Empty means use the host panel.
 * A single box for two targets is a tab group with a stable footprint.
 */
export function layoutPreviews(area: Size, obstacles: GraphRect[], targets: PreviewTarget[],
  enlarged = false, grouped = false, moving = false): PreviewBox[] {
  if (!targets.length || targets.length > 2 || targets.some(t => !inside(t.rect, area, 0))) return [];
  const blocked = [...obstacles, ...targets.map(t => t.rect)];
  const single = (t: PreviewTarget) => candidates(area, blocked, [t],
    t.type === 'Playwright' ? SIZES.browser : t.type === 'SQL' ? SIZES.list : SIZES.message);
  if (enlarged) return candidates(area, blocked, targets, SIZES.large).slice(0, 1);
  if (targets.length === 1) return single(targets[0]).slice(0, 1);

  const tabs = candidates(area, blocked, targets, SIZES.tabs).slice(0, 1);
  if (grouped && moving && tabs.length) return tabs;
  const second = single(targets[1]);
  const firstChoices = single(targets[0]);
  let compact: PreviewBox[] = [];
  for (const first of firstChoices) {
    const other = second.find(box => !overlaps(first, box, grouped ? SPLIT_GAP : CARD_GAP));
    if (other) {
      // Prefer shared tabs over a tiny list or clipped browser form.
      if (readable(targets[0], first) && readable(targets[1], other)) return [first, other];
      if (!compact.length) compact = [first, other];
    }
  }
  return tabs.length ? tabs : compact;
}
