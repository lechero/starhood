import { Vector3, type BufferGeometry } from 'three';
import type { WeaponBay } from '../types';
import type { Skyline } from './actions';
import { bayFrame, roomOf } from './frame';

// What stands in the way of a shot: her own nose, a wing beside a flank bay,
// a fin. The hull is looked at from the bay, and every cell of a grid keeps
// the highest point of it over the skin. Anything under a wing counts as wing,
// so a way that is clear here is clear on her. The camera asks it too.

/** The cells across the length of a bay, and how far the grid goes ahead and to each side, in lengths of the bay. */
const CELLS = 12,
  AHEAD = 10,
  BEHIND = 7,
  ASIDE = 3;

/** The hull as it is drawn, with its bays open. `scale` is the one of bayFrame. */
export function skylineOf(hull: BufferGeometry, bay: WeaponBay, scale = 1): Skyline {
  const { l } = roomOf(bay),
    cell = l / CELLS,
    long = (AHEAD + BEHIND) * CELLS,
    wide = 2 * ASIDE * CELLS,
    high = new Float32Array(long * wide).fill(-Infinity);
  const { array } = hull.getAttribute('position'),
    index = hull.index?.array,
    count = index?.length ?? array.length / 3,
    into = bayFrame(bay, scale).invert(),
    [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];

  /** In cells from the corner of the grid. A triangle that is larger than a cell is cut in two on its longest side. */
  function fill(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
  ) {
    const top = Math.max(az, bz, cz),
      west = Math.min(ax, bx, cx),
      east = Math.max(ax, bx, cx),
      south = Math.min(ay, by, cy),
      north = Math.max(ay, by, cy);
    if (top < 0.02 || east < 0 || west >= long || north < 0 || south >= wide) return;
    if (east - west < 1 && north - south < 1) {
      for (let i = Math.max(0, Math.floor(west)); i <= Math.min(long - 1, Math.floor(east)); i++)
        for (let j = Math.max(0, Math.floor(south)); j <= Math.min(wide - 1, Math.floor(north)); j++)
          high[i * wide + j] = Math.max(high[i * wide + j], top);
      return;
    }
    const ab = (ax - bx) ** 2 + (ay - by) ** 2,
      bc = (bx - cx) ** 2 + (by - cy) ** 2,
      ca = (cx - ax) ** 2 + (cy - ay) ** 2;
    if (bc >= ab && bc >= ca) return fill(bx, by, bz, cx, cy, cz, ax, ay, az);
    if (ca > ab) return fill(cx, cy, cz, ax, ay, az, bx, by, bz);
    const x = (ax + bx) / 2,
      y = (ay + by) / 2,
      z = (az + bz) / 2;
    fill(ax, ay, az, x, y, z, cx, cy, cz);
    fill(x, y, z, bx, by, bz, cx, cy, cz);
  }
  const read = (to: Vector3, i: number) => {
    const at = 3 * (index ? index[i] : i);
    to.set(array[at], array[at + 1], array[at + 2]).applyMatrix4(into);
    to.x = to.x / cell + BEHIND * CELLS;
    to.y = to.y / cell + ASIDE * CELLS;
  };
  for (let i = 0; i < count; i += 3) {
    read(a, i);
    read(b, i + 1);
    read(c, i + 2);
    fill(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  return (x, y) => {
    const i = Math.floor(x / cell) + BEHIND * CELLS,
      j = Math.floor(y / cell) + ASIDE * CELLS;
    return i < 0 || i >= long || j < 0 || j >= wide ? -Infinity : high[i * wide + j];
  };
}
