import { MermaidRuntime } from '../task-graph-model';

/**
 * Maximum number of behind-cards drawn for a single subgraph node.
 *
 * VALUE: Keeps SVG DOM light even for very large subgraphs while still showing
 * individual slices for up to 50 child steps without a tiny visual cap.
 */
export const SUBGRAPH_STACK_MAX_CARDS = 50;

/**
 * Vertical offset (px) of the closest card directly behind the front card.
 *
 * VALUE: Gives a single-step or few-step subgraph a clear, readable stacked edge.
 */
export const SUBGRAPH_STACK_BASE_STEP_PX = 7;

/**
 * Geometric perspective decay factor applied to each deeper card's vertical slice.
 *
 * VALUE: Creates a 3D receding-deck feel where each additional step takes less
 * height than the one in front of it, keeping tall subgraphs compact in layout.
 */
export const SUBGRAPH_STACK_DECAY_RATIO = 0.88;

/**
 * Minimum visible vertical slice (px) for the deepest cards in a large stack.
 *
 * VALUE: Ensures even the earliest step in a 50-step subgraph remains a visible
 * sliver at the back of the stack so back-to-front status propagation is legible.
 */
export const SUBGRAPH_STACK_MIN_SLICE_PX = 0.5;

/**
 * Horizontal inset per side as a fraction of cumulative vertical depth.
 *
 * VALUE: Keeps the left and right edges of all stacked cards aligned along crisp
 * perspective vanishing lines.
 */
export const SUBGRAPH_STACK_INSET_TO_STEP_RATIO = 0.55;

/**
 * Minimum width of the deepest behind-card as a fraction of the front card's width.
 *
 * VALUE: Prevents narrow nodes with deep stacks from collapsing to a point.
 */
export const SUBGRAPH_STACK_MIN_WIDTH_RATIO = 0.52;

/**
 * Geometry of the front card's SVG `<rect>` before behind-cards are placed.
 *
 * VALUE: Decouples the pure geometry helper from SVG DOM elements so it is fast
 * and deterministic to unit test.
 */
export interface SubgraphStackFrontRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly rx: number;
}

/**
 * One empty behind-card to render beneath a subgraph node's front card.
 *
 * VALUE: Carries exact SVG `<rect>` coordinates and the resolved status CSS class
 * of its mapped child step so the canvas can paint or update classes in place.
 */
export interface SubgraphStackCard {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly rx: number;
  /** 1 = closest behind the front card; N = deepest / backmost card. */
  readonly depth: number;
  /** Resolved CSS class name from `statusStyles` (e.g. `'running'`, `'done'`), or null for default/idle. */
  readonly statusClass: string | null;
}

/** Status precedence when a >50-step subgraph buckets multiple steps into one card. */
const BUCKET_STATUS_PRIORITY: Readonly<Record<string, number>> = {
  running: 4,
  failed: 3,
  done: 2,
  skipped: 1,
};

/**
 * Computes the cumulative vertical offsets (px) for each card depth `1..count`,
 * where index `0` is depth `1` (closest to front) and the last element is the
 * total reserved height of the stack.
 *
 * VALUE: Used both before Mermaid renders (to reserve exact layout height in the
 * label spacer) and after render (to position each behind-card inside that space)
 * so the two can never drift out of sync.
 */
export function computeSubgraphStackOffsets(stepCount: number): number[] {
  const cardCount = Math.min(Math.max(0, Math.floor(stepCount)), SUBGRAPH_STACK_MAX_CARDS);
  if (cardCount === 0) return [];

  const offsets: number[] = [];
  let cumulative = 0;
  for (let depth = 1; depth <= cardCount; depth++) {
    const decayed = SUBGRAPH_STACK_BASE_STEP_PX * Math.pow(SUBGRAPH_STACK_DECAY_RATIO, depth - 1);
    const slice = Math.max(SUBGRAPH_STACK_MIN_SLICE_PX, decayed);
    cumulative += slice;
    offsets.push(roundToTenth(cumulative));
  }
  return offsets;
}

/**
 * Returns the exact vertical height (px) to reserve below a subgraph node's label
 * for its stacked behind-cards.
 *
 * VALUE: Lets Mermaid/dagre include the full stack envelope in node sizing and
 * arrow attachment so behind-cards never clip neighboring nodes or edges.
 */
export function computeSubgraphStackReservedHeight(stepCount: number): number {
  const offsets = computeSubgraphStackOffsets(stepCount);
  if (offsets.length === 0) return 0;
  return Math.ceil(offsets[offsets.length - 1]);
}

/**
 * Computes the behind-card rectangles and status classes for a subgraph node,
 * returned in SVG paint order (backmost / deepest card first, closest behind
 * the front card last).
 *
 * Child step 0 maps to the **backmost** card and the last child step maps to the
 * **closest** behind-card, so execution visually propagates from the back of the
 * stack toward the front card.
 *
 * VALUE: Pure, deterministic layout and status mapping that `GraphCanvasComponent`
 * can run on initial render and on live status ticks with zero Mermaid re-renders.
 */
export function computeSubgraphStackCards(
  frontRect: SubgraphStackFrontRect,
  childNodes: readonly Pick<MermaidRuntime.Node, 'status'>[],
  statusStyles: MermaidRuntime.StatusStyleMap,
): SubgraphStackCard[] {
  if (childNodes.length === 0 || frontRect.width <= 0 || frontRect.height <= 0) {
    return [];
  }

  const offsets = computeSubgraphStackOffsets(childNodes.length);
  const cardCount = offsets.length;
  const maxInsetPerSide = (frontRect.width * (1 - SUBGRAPH_STACK_MIN_WIDTH_RATIO)) / 2;
  const cards: SubgraphStackCard[] = [];

  // Paint back-to-front: depth = cardCount (backmost) down to depth = 1 (closest).
  for (let depth = cardCount; depth >= 1; depth--) {
    const offset = offsets[depth - 1];
    const inset = Math.min(maxInsetPerSide, offset * SUBGRAPH_STACK_INSET_TO_STEP_RATIO);
    const width = Math.max(1, roundToTenth(frontRect.width - inset * 2));
    const x = roundToTenth(frontRect.x + (frontRect.width - width) / 2);
    const y = roundToTenth(frontRect.y + offset);

    // Map child step 0 → backmost (depth = cardCount), last child → closest (depth = 1).
    const slotFromBack = cardCount - depth;
    const statusClass = resolveSlotStatusClass(childNodes, slotFromBack, cardCount, statusStyles);

    cards.push({
      x,
      y,
      width,
      height: roundToTenth(frontRect.height),
      rx: frontRect.rx,
      depth,
      statusClass,
    });
  }

  return cards;
}

/** Resolves the status CSS class for one back-to-front card slot, bucketing when steps > max cards. */
function resolveSlotStatusClass(
  childNodes: readonly Pick<MermaidRuntime.Node, 'status'>[],
  slotIndex: number,
  cardCount: number,
  statusStyles: MermaidRuntime.StatusStyleMap,
): string | null {
  const start = Math.floor((slotIndex * childNodes.length) / cardCount);
  const end = Math.max(start + 1, Math.floor(((slotIndex + 1) * childNodes.length) / cardCount));

  let winningClass: string | null = null;
  let winningPriority = -1;

  for (let i = start; i < end && i < childNodes.length; i++) {
    const status = childNodes[i].status;
    const cls = statusStyles[status]?.className ?? null;
    if (!cls) continue;
    const priority = BUCKET_STATUS_PRIORITY[cls] ?? BUCKET_STATUS_PRIORITY[status] ?? 0;
    if (priority > winningPriority) {
      winningPriority = priority;
      winningClass = cls;
    }
  }

  return winningClass;
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}
