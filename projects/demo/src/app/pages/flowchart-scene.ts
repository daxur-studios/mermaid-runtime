import type { GraphRect, MermaidRuntime } from '@daxur-studios/mermaid-runtime';

export type Point = { x: number; y: number };
export type Direction = 'LR' | 'TD';

/**
 * Keep Mermaid's ranks, branch order and offsets while spacing the centres for
 * fixed-size artwork. Intended for adjacent ranks in a simple layered graph.
 */
export function placePieces(
  measured: readonly { id: string; rect: GraphRect }[],
  direction: Direction,
  pitch: Point,
) {
  const across = direction === 'LR';
  const centres = measured.map(({ id, rect }) => ({
    id, x: rect.x + rect.width / 2, y: rect.y + rect.height / 2,
  }));
  const ranks = [...new Set(centres.map(p => Math.round(across ? p.x : p.y)))].sort((a, b) => a - b);
  const offsets = centres.map(p => across ? p.y : p.x);
  const origin = Math.min(...offsets);
  let gap = Infinity;
  for (const rank of ranks) {
    const lanes = centres.filter(p => Math.round(across ? p.x : p.y) === rank)
      .map(p => across ? p.y : p.x).sort((a, b) => a - b);
    for (let i = 1; i < lanes.length; i++) gap = Math.min(gap, lanes[i] - lanes[i - 1]);
  }
  const positions = new Map<string, Point>();
  for (const p of centres) {
    const rank = ranks.indexOf(Math.round(across ? p.x : p.y));
    const lane = ((across ? p.y : p.x) - origin) / gap;
    positions.set(p.id, {
      x: (0.5 + (across ? rank : lane)) * pitch.x,
      y: (0.5 + (across ? lane : rank)) * pitch.y,
    });
  }
  return positions;
}

/** Draw each connection through the clear space between two ranks. */
export function routes(positions: Map<string, Point>, links: MermaidRuntime.Transition[], direction: Direction) {
  return links.flatMap(({ from, to }) => {
    const a = positions.get(from);
    const b = positions.get(to);
    if (!a || !b) return [];
    const x = (a.x + b.x) / 2;
    const y = (a.y + b.y) / 2;
    const horizontal = direction === 'LR';
    const start = `M${a.x} ${a.y}`;
    const end = `L${b.x} ${b.y}`;
    const smooth = horizontal
      ? `${start} H${a.x + 91} C${x} ${a.y} ${x} ${b.y} ${b.x - 91} ${b.y} ${end}`
      : `${start} C${a.x} ${y} ${b.x} ${y} ${b.x} ${b.y}`;
    const elbow = horizontal
      ? `${start} H${x} V${b.y} ${end}`
      : `${start} V${y} H${b.x} ${end}`;
    return [{ from, to, x, y, smooth, elbow }];
  });
}
