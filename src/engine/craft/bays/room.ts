import type { Vec3 } from '../../../lib/astro/kepler';
import { HullBuilder, black, bronze, gold, ice, navy, red } from '../../aurora/mesh';
import { block, brass, pipe, rod, type Pen } from '../../fitting/shapes';
import type { WeaponBay } from '../types';
import { roomOf } from './frame';
import { CARRIAGE } from './trapeze';

// The room behind the doors, in the space of frame.ts. It is pale inside, as
// bays are, so that whoever loads one sees a leak or a loose cable at once.

const wall = 0x9faab2,
  roof = 0x87929b,
  rib = 0x68737d,
  deep = 0x3a444e;
/** The lining gives back a little light of its own, or an open bay would be a black hole. */
const LIT = 0.16;
/** How far the frames stand into the room. Nothing that moves may come closer to a wall. */
export const RIB = 0.045;
/** Width of the rails that the feet of the trapeze run on, and how far they stand from the middle of a station. */
export const railAt = (size: WeaponBay['size']) => (size === 'XS' ? 0.2 : 0.36);

const penOf = (b: HullBuilder): Pen => ({ b, detail: 'near', near: true, steps: 10 });

export function roomGeometry(bay: WeaponBay) {
  const b = new HullBuilder(),
    pen = penOf(b),
    { l, w, d, lanes } = roomOf(bay);
  const x1 = l / 2,
    y1 = w / 2,
    sill = -0.005;
  const face = (p: Vec3, q: Vec3, r: Vec3, s: Vec3, paint: number, glow = LIT) => b.quad(p, q, r, s, paint, glow);

  // Roof, side walls and the two bulkheads.
  face([-x1, -y1, -d], [x1, -y1, -d], [x1, y1, -d], [-x1, y1, -d], roof, 0.1);
  for (const s of [-1, 1]) {
    face([-x1, s * y1, -d], [x1, s * y1, -d], [x1, s * y1, sill], [-x1, s * y1, sill], wall);
    face([s * x1, -y1, -d], [s * x1, y1, -d], [s * x1, y1, sill], [s * x1, -y1, sill], wall);
  }

  // Frames up both walls and over the roof, with stringers between them.
  const n = Math.max(6, Math.round(l / 0.56));
  for (let i = 0; i <= n; i++) {
    const x = (i / n - 0.5) * (l - 0.09);
    for (const s of [-1, 1]) {
      b.box(x, s * (y1 - RIB / 2), -d / 2 - 0.05, 0.05, RIB, d - 0.12, rib);
      b.box(x, s * (y1 - RIB - 0.002), -d / 2 - 0.05, 0.085, 0.008, d - 0.14, wall, 0.06);
    }
    b.box(x, 0, 0.02 - d, 0.05, w, 0.04, rib);
  }
  for (const s of [-1, 1]) {
    for (const z of [-0.14, -d * 0.52]) b.box(0, s * (y1 - 0.014), z, l, 0.028, 0.045, rib);
    // The sill: a seal, and marks that say how far a hand may reach in.
    b.box(0, s * (y1 - 0.008), -0.03, l, 0.016, 0.05, black);
    const marks = Math.round(l / 0.24);
    for (let i = 0; i < marks; i++)
      b.box(
        ((i + 0.5) / marks - 0.5) * l,
        s * (y1 - 0.02),
        -0.088,
        0.11,
        0.012,
        0.035,
        i % 2 ? gold : navy,
        i % 2 ? 0.25 : 0,
      );
  }

  // Cables along one wall, and the lines of the hydraulics along the other.
  for (const [k, paint] of [deep, 0x2b4e74, 0x7c3f35].entries()) {
    const y = y1 - 0.055 - 0.004 * k,
      z = -d + 0.14 + 0.045 * k;
    pipe(
      pen,
      [
        [-x1 + 0.03, y, z],
        [-l * 0.2, y, z],
        [-l * 0.16, y, z + 0.07],
        [l * 0.24, y, z + 0.07],
        [l * 0.28, y, z],
        [x1 - 0.03, y, z],
      ],
      0.014,
      paint,
      { n: 5 },
    );
  }
  for (const k of [0, 1]) {
    const y = -y1 + 0.056,
      z = -d * 0.62 + 0.05 * k;
    pipe(
      pen,
      [
        [-x1 + 0.03, y, z],
        [-l * 0.08, y, z],
        [-l * 0.05, y, z + 0.11],
        [x1 - 0.03, y, z + 0.11],
      ],
      0.012,
      k ? brass : bronze,
      { n: 5 },
    );
  }
  for (const [x, s] of [
    [-0.34, 1],
    [0.1, 1],
    [0.37, -1],
    [-0.16, -1],
  ]) {
    block(
      pen,
      [x * l - 0.13, x * l + 0.13],
      [s > 0 ? y1 - 0.075 : 0.045 - y1, s > 0 ? y1 - 0.045 : 0.075 - y1],
      [-d * 0.5, -d * 0.5 + 0.17],
      deep,
    );
    b.box(x * l + 0.07, s * (y1 - 0.078), -d * 0.5 + 0.13, 0.03, 0.008, 0.018, ice, 1.1);
  }

  // Bulkheads: a plate with lightening holes, and the plug the module takes its power from.
  for (const s of [-1, 1]) {
    b.box(s * (x1 - 0.012), 0, -d * 0.5, 0.024, w * 0.86, 0.05, rib);
    for (const y of [-0.3, 0, 0.3])
      b.lathe(
        s * (x1 - 0.004),
        y * w,
        -d * 0.72,
        [
          [0.085, 0],
          [0.085, -s * 0.014],
          [0.062, -s * 0.014],
          [0.058, 0],
        ],
        deep,
        0,
        'x',
        12,
      );
  }
  for (const y of lanes) {
    const top = -d + 0.1;
    block(pen, [-x1 + 0.03, -x1 + 0.16], [y - 0.1, y + 0.1], [top, top + 0.13], deep);
    rod(pen, [-x1 + 0.16, y, top + 0.06], [-x1 + 0.2, y, top + 0.06], 0.035, brass, { n: 8 });
    // Rails of the trapeze, on feet.
    for (const side of [-1, 1]) {
      const rail = y + side * railAt(bay.size);
      b.box(0, rail, -d + 0.055, l * 0.9, 0.05, 0.03, 0xaab4bc, 0.05);
      b.box(0, rail, -d + 0.03, l * 0.9, 0.02, 0.05, deep);
    }
  }

  // Work lights in the corners under the roof. The red ones burn whenever a module is live.
  const lamps = Math.max(2, Math.round(l / 1.7));
  for (let i = 0; i < lamps; i++)
    for (const s of [-1, 1]) {
      const x = ((i + 0.5) / lamps - 0.5) * l;
      b.box(x, s * (y1 - 0.06), -d + 0.05, 0.34, 0.05, 0.05, deep);
      b.box(x, s * (y1 - 0.075), -d + 0.073, 0.28, 0.03, 0.012, 0xfff0d2, 1.5);
    }
  for (const s of [-1, 1]) b.box(s * (x1 - 0.03), 0, -0.2, 0.03, 0.16, 0.03, red, 0.9);
  return b.geometry();
}

/** The rim that stays when the doors are off: a dark joint round the opening, flush with the skin. */
export function rimGeometry(bay: WeaponBay) {
  const b = new HullBuilder(),
    { l, w } = roomOf(bay),
    wide = 0.05;
  for (const s of [-1, 1]) {
    b.box(0, s * (w / 2 + wide / 2), -0.01, l + 2 * wide, wide, 0.032, black);
    b.box(s * (l / 2 + wide / 2), 0, -0.01, wide, w, 0.032, black);
  }
  return b.geometry();
}

/** The carriage of the trapeze, as long as its module. The module stands on z = 0. */
export function carriageGeometry(size: WeaponBay['size'], long: number) {
  const b = new HullBuilder(),
    pen = penOf(b),
    y = railAt(size);
  for (const s of [-1, 1]) {
    block(pen, [-long / 2, long / 2], [s * y - 0.03, s * y + 0.03], [-CARRIAGE, -0.005], 0x7d8894, { cut: 0.012 });
    b.box(0, s * (y + 0.032), -CARRIAGE / 2, long * 0.9, 0.006, 0.012, bronze);
  }
  for (const x of [-0.42, -0.14, 0.14, 0.42])
    block(pen, [x * long - 0.06, x * long + 0.06], [-y, y], [-CARRIAGE + 0.01, -0.012], deep, { cut: 0.01 });
  // Claws that hold the module, and the plug that comes with it.
  for (const x of [-0.28, 0.28])
    for (const s of [-1, 1]) b.box(x * long, s * (y - 0.045), 0.004, 0.12, 0.03, 0.05, gold);
  return b.geometry();
}

/** A rod of length 1 along +X and a radius of 1, for legs and rams that change their length. */
export function barGeometry() {
  const b = new HullBuilder();
  b.lathe(
    0,
    0,
    0,
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ],
    0xb4bec6,
    0.03,
    'x',
    8,
  );
  return b.geometry();
}
