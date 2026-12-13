import type { GraphRect } from '../graph-camera/graph-camera.component';
import type { MermaidRuntime } from '../task-graph-model';

type Side = 'top' | 'bottom' | 'left' | 'right';
type Size = Pick<GraphRect, 'width' | 'height'>;

/** A shared card must be able to point to each of its screen-space targets. */
export interface PreviewTarget {
  rect: GraphRect;
  size: NonNullable<MermaidRuntime.ActivityPreview['size']>;
}

/** Side names describe the edge of the card carrying the pointer. */
export interface PreviewBox extends GraphRect {
  side: Side;
  indices: number[];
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
/** Keep search bounded during camera gestures, including on an empty canvas. */
export const MAX_TARGETS = 5;
const MAX_LAYOUTS = 24;
/** Preferred dimensions and smaller readable alternatives, in screen pixels. */
const SIZES = {
  image: [[252, 236], [242, 202], [224, 184]],
  list: [[282, 206], [238, 154], [212, 132]],
  table: [[414, 224], [320, 206], [260, 174]],
  compact: [[232, 138], [212, 118]],
  tabs: [[338, 256], [310, 232], [284, 212], [260, 180]],
  tallTabs: [[338, 316]],
  largeGroup: [[462, 408]],
  large: [[462, 366], [396, 316], [330, 268], [292, 248]],
};
const SIDES: Side[] = ['bottom', 'top', 'right', 'left'];

function readable(target: PreviewTarget, box: PreviewBox): boolean {
  const minHeight = target.size === 'image' ? SIZES.image[1][1]
    : target.size === 'list' || target.size === 'table' ? SIZES.list[0][1] : SIZES.compact[1][1];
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
function candidates(area: Size, obstacles: GraphRect[], targets: PreviewTarget[], indices: number[], sizes: number[][]): PreviewBox[] {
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
      // A staggered row can leave an unrelated node between the pointer and its target.
      if (centers.some((center, i) => {
        const end = before ? distance + (horizontal ? height : width) : distance;
        const start = Math.min(edges[i], end);
        const length = Math.abs(edges[i] - end);
        const line = horizontal ? { x: center - 1, y: start, width: 2, height: length }
          : { x: start, y: center - 1, width: length, height: 2 };
        return obstacles.some(r => r !== targets[i].rect && overlaps(r, line, 0));
      })) continue;
      const length = horizontal ? width : height;
      const ideal = (Math.min(...centers) + Math.max(...centers) - length) / 2;
      const lo = Math.max(PADDING, Math.max(...centers) + POINTER_INSET - length, ideal - MAX_SHIFT);
      const hi = Math.min((horizontal ? area.width : area.height) - length - PADDING,
        Math.min(...centers) - POINTER_INSET, ideal + MAX_SHIFT);
      if (lo > hi) continue;
      for (const start of new Set([Math.min(hi, Math.max(lo, ideal)), lo, hi])) {
        const box = { x: horizontal ? start : distance, y: horizontal ? distance : start, width, height };
        if (!inside(box, area, PADDING) || obstacles.some(r => overlaps(r, box, PADDING))) continue;
        result.push({ ...box, side, indices, offsets: centers.map(c => c - start) });
      }
    }
  }
  return result;
}

interface LayoutOptions {
  /** The index requesting extra space. An omitted index uses the normal sizes. */
  enlarge?: number;
  /** Opt into a bounded subset. Most recently selected target indices first. */
  subsetOrder?: readonly number[];
  grouped?: boolean;
  moving?: boolean;
  flow?: 'LR' | 'TD';
}

interface Layout {
  boxes: PreviewBox[];
  covered: number;
  acrossFlow: number;
  readable: number;
  area: number;
}

function prefer(a: Layout, b: Layout): number {
  return b.covered - a.covered || a.acrossFlow - b.acrossFlow || b.readable - a.readable ||
    b.boxes.length - a.boxes.length || b.area - a.area;
}

/**
 * Try neighbouring branches in graph order. Prefer covering every visible step,
 * then keeping the path to the join clear, then readable independent cards.
 * Unplaced steps stay in details.
 * A bounded set of alternatives avoids exhaustive search on every camera frame.
 */
export function layoutPreviews(area: Size, obstacles: GraphRect[], targets: PreviewTarget[],
  { enlarge, subsetOrder, grouped, moving, flow }: LayoutOptions = {}): PreviewBox[] {
  if (!targets.length) return [];
  const blocked = [...obstacles, ...targets.map(t => t.rect)];
  const visible = targets.flatMap((target, i) => inside(target.rect, area, 0) ? [i] : []);
  if (!visible.length) return [];
  const crowded = visible.length > MAX_TARGETS;
  if (crowded) {
    if (!subsetOrder) return [];
    // Keep four neighbours stable. Only the last slot follows a later selection.
    // All nodes still block cards and pointers, including those left in details.
    const tail = visible.splice(MAX_TARGETS - 1);
    const overflow = new Set(tail);
    const selected = enlarge !== undefined && overflow.has(enlarge) ? enlarge : subsetOrder.find(i => overflow.has(i));
    visible.push(selected ?? tail[0]);
  }
  const layouts: Layout[][] = Array.from({ length: visible.length + 1 }, () => []);
  layouts[0].push({ boxes: [], covered: 0, acrossFlow: 0, readable: 0, area: 0 });
  for (let start = 0; start < visible.length; start++) {
    const previous = layouts[start].sort(prefer).slice(0, MAX_LAYOUTS);
    // Skipping a branch leaves its evidence in the host panel.
    layouts[start + 1].push(...previous);
    for (let end = start + 1; end <= visible.length; end++) {
      const indices = visible.slice(start, end);
      const group = indices.map(i => targets[i]);
      const size = group[0].size;
      const large = enlarge !== undefined && indices.includes(enlarge);
      const sizes = large ? (group.length > 2 ? [...SIZES.largeGroup, ...SIZES.large] : SIZES.large) : group.length > 1 ? SIZES.tabs :
        SIZES[size];
      let options = candidates(area, blocked, group, indices, sizes);
      // A vertical stack can span more than a standard tab card even with room
      // above and below it. Grow only when no standard size reaches all five.
      if (!options.length && crowded && !large && group.length === MAX_TARGETS) {
        options = candidates(area, blocked, group, indices, SIZES.tallTabs);
      }
      for (const box of options) {
        const legible = group.filter(t => readable(t, box)).length;
        const downstream = (flow === 'LR' && box.side === 'left') || (flow === 'TD' && box.side === 'top');
        for (const prior of previous) {
          if (prior.boxes.some(b => overlaps(b, box, grouped ? SPLIT_GAP : CARD_GAP))) continue;
          layouts[end].push({
            boxes: [...prior.boxes, box],
            covered: prior.covered + indices.length,
            acrossFlow: prior.acrossFlow + Number(downstream),
            readable: prior.readable + legible,
            area: prior.area + box.width * box.height,
          });
        }
      }
    }
  }
  const choices = layouts[visible.length].sort(prefer);
  if (enlarge !== undefined) {
    // Prioritise the requested preview. Fold nearby tabs into it before
    // sacrificing any distant previews that still have room.
    const eligible = choices.filter(l => l.boxes.some(b => b.indices.includes(enlarge)));
    const priority = (l: Layout) => l.boxes.find(b => b.indices.includes(enlarge))!;
    return eligible.sort((a, b) => b.covered - a.covered ||
      priority(b).indices.length - priority(a).indices.length ||
      priority(b).width - priority(a).width || prefer(a, b))[0]?.boxes ?? [];
  }
  if (grouped && moving) {
    const held = choices.find(l => l.covered === visible.length && l.boxes.length === 1);
    if (held) return held.boxes;
  }
  return choices[0].boxes;
}
