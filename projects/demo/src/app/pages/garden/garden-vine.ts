/** Distance between sampled points. Short enough for a smooth curl at the largest zoom. */
const SAMPLE_PX = 5;
/** Length of one full twist and its reach on either side of the routed path. */
const TWIST_PX = 74;
const TWIST_REACH_PX = 6;
/** Keep leaves clear of the petals at both ends. */
const LEAF_MARGIN_PX = 72;
const LEAF_SPACING_PX = 27;
/** Angle between a leaf and its stem. */
const LEAF_ANGLE_DEG = 52;

interface Leaf {
  transform: string;
  /** Fraction of the vine grown before this leaf unfolds. */
  at: number;
}

/** Two stems winding around one route, with leaves on alternate sides. */
export interface Vine {
  strands: [string, string];
  leaves: Leaf[];
}

/**
 * Turn a connector supplied by the library into a twisted vine.
 *
 * VALUE: Hosts can draw any artwork along the shared route without their own layout.
 */
export function growVine(route: string): Vine {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', route);
  const length = path.getTotalLength();
  const at = (distance: number) => {
    const here = path.getPointAtLength(distance);
    const before = path.getPointAtLength(Math.max(0, distance - 1));
    const after = path.getPointAtLength(Math.min(length, distance + 1));
    return { x: here.x, y: here.y, angle: Math.atan2(after.y - before.y, after.x - before.x) };
  };

  const steps = Math.max(1, Math.ceil(length / SAMPLE_PX));
  const strand = (side: 1 | -1) => Array.from({ length: steps + 1 }, (_, i) => {
    const distance = length * i / steps;
    const { x, y, angle } = at(distance);
    // Taper to nothing at both ends so the stems meet behind each flower.
    const offset = side * TWIST_REACH_PX * Math.sin(Math.PI * i / steps) * Math.sin(2 * Math.PI * distance / TWIST_PX);
    return `${i ? 'L' : 'M'}${(x - Math.sin(angle) * offset).toFixed(1)} ${(y + Math.cos(angle) * offset).toFixed(1)}`;
  }).join('');

  const leaves: Leaf[] = [];
  for (let distance = LEAF_MARGIN_PX; distance <= length - LEAF_MARGIN_PX; distance += LEAF_SPACING_PX) {
    const { x, y, angle } = at(distance);
    const side = leaves.length % 2 ? 1 : -1;
    const turn = angle * 180 / Math.PI + side * LEAF_ANGLE_DEG;
    leaves.push({ transform: `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn.toFixed(1)})`, at: distance / length });
  }
  return { strands: [strand(1), strand(-1)], leaves };
}
