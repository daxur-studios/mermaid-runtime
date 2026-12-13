import type { GraphRect } from '../graph-camera/graph-camera.component';

/** Bound the number of obstacles a single connection adds during camera gestures. */
const MAX_SEGMENTS = 32;
/** Mermaid emits explicit absolute commands. Other path syntax keeps the whole edge box. */
const POINT_COUNTS = { M: 1, L: 1, Q: 2, C: 3 };

/**
 * Bound each line or Bézier by its endpoints and control points. A curve stays
 * inside their convex hull, even after the SVG transform. This leaves usable
 * space inside bends without having to sample the path at every zoom level.
 */
export function edgeBounds(path: SVGPathElement, bounds: DOMRect): GraphRect[] {
  const data = path.getAttribute('d')?.trim();
  if (!data || !/^M[-.\d,\sLCQ]+$/.test(data)) return [bounds];
  const commands = data.split(/(?=[LCQ])/);
  if (commands.length < 3 || commands.length > MAX_SEGMENTS + 1) return [bounds];
  const matrix = path.getScreenCTM();
  if (!matrix) return [bounds];
  const boxes: GraphRect[] = [];
  let start: DOMPoint | undefined;
  for (const command of commands) {
    const count = POINT_COUNTS[command[0] as keyof typeof POINT_COUNTS];
    const coords = command.slice(1).trim().split(/[,\s]+/).map(Number);
    if (coords.length !== count * 2 || !coords.every(Number.isFinite)) return [bounds];
    const points: DOMPoint[] = start ? [start] : [];
    for (let i = 0; i < coords.length; i += 2) {
      points.push(new DOMPoint(coords[i], coords[i + 1]).matrixTransform(matrix));
    }
    if (start) {
      // Clip both ends. Rounding can put a horizontal or vertical leg a
      // fraction of a pixel beyond the measured bounds of the whole edge.
      const xs = points.map(p => Math.min(bounds.right, Math.max(bounds.left, p.x)));
      const ys = points.map(p => Math.min(bounds.bottom, Math.max(bounds.top, p.y)));
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      boxes.push({ x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y });
    }
    start = points[points.length - 1];
  }
  return boxes;
}
