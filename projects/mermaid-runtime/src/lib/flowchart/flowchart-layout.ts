import type { MermaidRuntime as MR } from '../task-graph-model';

type Direction = 'LR' | 'TD';

/**
 * Reserve one cell around each centre while keeping Mermaid's branch order.
 *
 * VALUE: Every theme shares the same coordinates even when its artwork differs.
 */
export function arrangeFlowchart(
  centres: ReadonlyMap<string, MR.FlowchartPoint>,
  links: readonly MR.Transition[],
  direction: Direction,
  cell: MR.FlowchartCell,
): MR.FlowchartLayout {
  const { width, height, curveInset = 0 } = cell;
  const horizontal = direction === 'LR';
  const step = horizontal ? width : height;
  if (![width, height, curveInset].every(Number.isFinite) || width <= 0 || height <= 0 ||
      curveInset < 0 || curveInset > step / 2) {
    throw new Error('Use positive cell dimensions and a curve inset between zero and half the flow step.');
  }

  // Work in flow/cross axes so vertical and horizontal layouts use the same routing rules.
  const point = (flow: number, cross: number) => horizontal ? { x: flow, y: cross } : { x: cross, y: flow };
  const lanes = new Map<number, number[]>();
  const nodes = Array.from(centres, ([id, p]) => {
    const rank = Math.round(horizontal ? p.x : p.y);
    const offset = horizontal ? p.y : p.x;
    if (!lanes.has(rank)) lanes.set(rank, []);
    lanes.get(rank)!.push(offset);
    return { id, rank, offset };
  });
  const ranks = new Map([...lanes.keys()].sort((a, b) => a - b).map((rank, i) => [rank, i]));
  let gap = Infinity;
  let origin = Infinity;
  for (const offsets of lanes.values()) {
    offsets.sort((a, b) => a - b);
    origin = Math.min(origin, offsets[0]);
    for (let i = 1; i < offsets.length; i++) gap = Math.min(gap, offsets[i] - offsets[i - 1]);
  }
  const positions = new Map<string, MR.FlowchartPoint>();
  let extent = 0;
  const stride = horizontal ? height : width;
  for (const { id, rank, offset } of nodes) {
    const lane = (offset - origin) / gap;
    positions.set(id, point((ranks.get(rank)! + 0.5) * step, (lane + 0.5) * stride));
    extent = Math.max(extent, (lane + 1) * stride);
  }

  // A shortcut across ranks must leave the occupied lanes before crossing them.
  // Adjacent ranks keep the compact, symmetric bend used for splits and joins.
  const gutter = stride / 2;
  let bypass = false;
  const connectors = links.map(({ from, to }) => {
    const a = positions.get(from)!;
    const b = positions.get(to)!;
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    const start = `M${a.x} ${a.y}`;
    const end = `L${b.x} ${b.y}`;
    const along = horizontal ? b.x - a.x : b.y - a.y;
    const ranksApart = Math.round(along / step);
    if (Math.abs(ranksApart) !== 1) {
      bypass = true;
      const sign = along < 0 ? -1 : 1;
      const rail = extent + gutter / 2;
      const path = horizontal
        ? `${start} H${a.x + sign * step / 2} V${rail} H${b.x - sign * step / 2} V${b.y} ${end}`
        : `${start} V${a.y + sign * step / 2} H${rail} V${b.y - sign * step / 2} H${b.x} ${end}`;
      return { from, to, ...point(horizontal ? x : y, rail), smooth: path, elbow: path };
    }
    const inset = ranksApart * curveInset;
    const smooth = horizontal
      ? `${start} H${a.x + inset} C${x} ${a.y} ${x} ${b.y} ${b.x - inset} ${b.y} ${end}`
      : `${start} V${a.y + inset} C${a.x} ${y} ${b.x} ${y} ${b.x} ${b.y - inset} ${end}`;
    const elbow = horizontal ? `${start} H${x} V${b.y} ${end}` : `${start} V${y} H${b.x} ${end}`;
    return { from, to, x, y, smooth, elbow };
  });
  const size = point(ranks.size * step, extent + (bypass ? gutter : 0));
  return { width: size.x, height: size.y, positions, connectors };
}
