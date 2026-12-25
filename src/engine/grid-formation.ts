import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';

export const gridShapes = ['Line', 'Wedge', 'Column', 'Ring', 'Stack'] as const;
export type GridShape = (typeof gridShapes)[number];
// All lengths use the caller's coordinates (km on the planetary chart, m in combat).
export type GridFormation = { shape: GridShape; spacing: number };

function centroid(points: Vec3[]): Vec3 {
  const center: Vec3 = [0, 0, 0];
  for (const p of points) for (let i = 0; i < 3; i++) center[i] += p[i] / points.length;
  return center;
}

// Adjacent slots are exactly one spacing apart. Center the entire group on
// the block, including for even counts, and orient it along its approach.
export function formationGoals(positions: Vec3[], target: Vec3, layout: GridFormation): Vec3[] | string {
  const n = positions.length;
  const { shape, spacing } = layout;
  if (!n || !gridShapes.includes(shape) || !Number.isFinite(spacing) || spacing <= 0) return 'Enter a positive spacing';
  if (n === 1) return [target];
  const start = centroid(positions);
  const approach = subtract(target, start);
  const yaw = Math.atan2(approach[1], approach[0]);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const slots = positions.map((_, i): Vec3 => {
    switch (shape) {
      case 'Line':
        return [0, i, 0];
      case 'Column':
        return [i, 0, 0];
      case 'Stack':
        return [0, 0, i];
      case 'Wedge': {
        const d = Math.ceil(i / 2) * Math.SQRT1_2;
        return [-d, i % 2 ? d : -d, 0];
      }
      case 'Ring': {
        const r = 0.5 / Math.sin(Math.PI / n);
        const a = (2 * Math.PI * i) / n;
        return [r * Math.sin(a), r * Math.cos(a), 0];
      }
    }
  });
  const mean = centroid(slots);
  const offsets = slots.map((slot): Vec3 => {
    const [x, y, z] = subtract(slot, mean);
    return [(x * c - y * s) * spacing, (x * s + y * c) * spacing, z * spacing];
  });
  // Assign ships to nearby slots in the group's own frame. Keep the output
  // in input order so the preview, burn and destination stay on the same hull.
  return positions.map((p): Vec3 => {
    const here = subtract(p, start);
    const distance = (v: Vec3) => Math.hypot(...subtract(here, v));
    let nearest = 0;
    for (let i = 1; i < offsets.length; i++) if (distance(offsets[i]) < distance(offsets[nearest])) nearest = i;
    const [x, y, z] = offsets.splice(nearest, 1)[0];
    return [target[0] + x, target[1] + y, target[2] + z];
  });
}
