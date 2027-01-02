import { black, navy, steel, type HullBuilder } from '../aurora/mesh';
import type { WeaponBay } from './types';

// The one way a hull and her weapons bays meet. A hull shuts a bay with
// `shutDoors`, so a craft on a chart or in a parked row needs nothing more.
// With `openBays` she leaves the doors off and the skin open, and what moves
// is built here: the room, its doors and the modules inside.

/** Shut doors, flush with the skin: two leaves, a seam between them and a dark joint round the edge. */
export function shutDoors(b: HullBuilder, { at: [x, y, z], out, length, width }: WeaponBay) {
  const [, side, up] = out;
  // The doors lie in the plane across `out`: under or over the hull, or on a flank.
  const flat = Math.abs(up) >= Math.abs(side);
  const leaf = (along: number, across: number, lift: number, l: number, w: number, paint: number) =>
    flat
      ? b.box(x + along, y + across, z + Math.sign(up) * lift, l, w, 0.03, paint)
      : b.box(x + along, y + Math.sign(side) * lift, z + across, l, 0.03, w, paint);
  leaf(0, 0, 0, length + 0.12, width + 0.12, black);
  for (const s of [-1, 1]) {
    leaf(0, (s * width) / 4, 0.02, length, width / 2 - 0.03, steel);
    leaf(0, (s * width) / 4, 0.03, length * 0.82, width / 4, navy);
  }
}
