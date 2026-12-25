import type { Vec3 } from '../../lib/astro/kepler';
import {
  amber,
  at,
  beacon,
  bell,
  blade,
  cap,
  carbon,
  container,
  ease,
  glass,
  glazed,
  green,
  ice,
  mirror,
  navy,
  outline,
  pearl,
  pillar,
  pit,
  point,
  red,
  shade,
  sides,
  silver,
  slab,
  slate,
  spin,
  steel,
  stencil,
  sweep,
  tube,
  turn,
  white,
  windows,
  type Built,
  type Ctx,
} from './kit';

// The Hauler, Meridian Lines' modular freighter. A drive block and a crew
// module stand at the ends of a long keel spine. Four frames divide the spine
// into bays, and each bay cradles one container a side, so the load shows as
// it is carried: port before starboard, the after bays first.

// Station, half beam, crown, keel and corner radius.
const drive = [
  [20, 31, 11.5, -11.5, 5],
  [25, 33.5, 12.5, -12.5, 5.5],
  [44, 33.5, 12.5, -12.5, 5.5],
  [51, 25, 11, -11, 4.5],
  [57, 8, 8.5, -8.5, 3],
];
const crew = [
  [190, 15, 10.5, -10, 3.5],
  [195, 20, 13.5, -12, 5],
  [214, 20, 13.5, -12, 5],
  [225, 15.5, 11, -9.5, 4.5],
  [233, 8, 6.2, -5.4, 3],
];
// A chamfered section: flat keel, flared bilge, upright wall with a paint
// band marked on it, chamfered shoulder and flat deck.
const section =
  (k: number) =>
  ([, half, top, bottom, radius]: number[]) => {
    const h = top - bottom;
    return outline(
      mirror([
        [half * 0.52, bottom, radius * 0.7],
        [half, bottom + h * 0.26],
        [half, bottom + h * 0.56, 0],
        [half, bottom + h * 0.68, 0],
        [half, top - h * 0.2],
        [half * 0.62, top, radius * 0.7],
      ]),
      radius,
      k,
    );
  };
// The paint of one cell: a band of the operator's colour on the wall, pale
// plating above it and darker frames under the bilge.
const livery =
  (knots: number[][], paint: number, aft = 0) =>
  (s: number, y: number, z: number) => {
    const [, half, top, bottom] = ease(knots, s),
      f = (z - bottom) / (top - bottom);
    if (s < aft) return slate;
    if (Math.abs(y) > half * 0.97 && f > 0.56 && f < 0.68) return paint;
    return f < 0.2 ? steel : f < 0.5 ? silver : f > 0.94 ? pearl : white;
  };

const bays = [58, 91, 124, 157],
  bayLength = 31,
  cradle = 18.6,
  boxWidth = 21.6;

export function hauler(c: Ctx): Built {
  const { b, paint } = c;
  const engines = [-22, 0, 22];
  const k = c.fine ? 4 : c.mid ? 2 : 1;

  // The drive block, closed aft by the thrust bulkhead the bells hang on.
  const block = sweep(c, drive, section(k), livery(drive, paint, 25), { step: c.fine ? 3 : c.step });
  cap(c, block[0], carbon);
  cap(c, block.at(-1)!, steel);
  for (const y of engines) bell(c, y, 9.4, { root: 22.5 });

  // The keel spine and the frames that divide it into bays.
  slab(c, 54, 193, 0, 12, -7.5, 7.5, silver, { round: 2.6, bevel: 0 });
  for (const s of [...bays.map((bay) => bay - 1.5), 189.5]) {
    slab(c, s - 1.2, s + 1.2, 0, 62, -13, 13, slate, { round: 2.4, bevel: 0.5 });
    if (c.fine) for (const side of sides) for (const y of [8.5, 28.5]) b.box(at(s), side * y, 13.2, 3.4, 3, 0.9, amber);
  }
  // Cradle rails under each row of containers, and the service lines on top.
  if (c.mid)
    for (const side of sides) {
      for (const y of [8.2, 29]) slab(c, 55, 191, side * y, 1.7, -13.2, -11.4, steel, { round: 0.4, bevel: 0 });
      tube(c, point(52, side * 3.1, 8.3), point(194, side * 3.1, 8.3), 1.05, side > 0 ? pearl : steel);
    }
  if (c.fine) {
    slab(c, 56, 191, 0, 2.6, 7.4, 8.2, navy, { round: 0.2, bevel: 0 });
    for (let s = 62; s < 190; s += 8) b.box(at(s), 0, 8.4, 1.6, 8.4, 0.5, slate);
  }

  // The freight: a container where the hold is filled, an open cradle where
  // it is not.
  bays.forEach((s0, bay) => {
    for (const side of sides) {
      const y = side * cradle,
        loaded = 2 * bay + (side === 1 ? 0 : 1) < c.racks,
        mark = bay + (side === 1 ? 0 : 2);
      if (loaded) {
        container(c, s0 + 0.6, s0 + bayLength - 2.4, y, boxWidth, -11, 11.4, mark % 3 === 1 ? white : paint);
        continue;
      }
      if (!c.mid) continue;
      // Two bearers across the cradle and a lock pin at each corner.
      for (const s of [s0 + 5, s0 + bayLength - 7])
        slab(c, s - 0.8, s + 0.8, y, boxWidth, -11.6, -10.4, steel, { round: 0.3, bevel: 0 });
      if (c.fine)
        for (const s of [s0 + 1.6, s0 + bayLength - 3.6])
          for (const edge of sides) b.box(at(s), y + edge * (boxWidth / 2 - 1), -10.6, 1.4, 1.4, 1.8, amber);
    }
  });

  // The crew module, with the docking collar on its nose.
  const module = sweep(c, crew, section(k), livery(crew, paint), { step: c.fine ? 3 : c.step });
  cap(c, module[0], steel);
  cap(c, module.at(-1)!, silver);
  turn(
    c,
    0,
    0.4,
    [
      [232.6, 6.3],
      [235.4, 6.3],
      [236.3, 5.5],
      [236.3, 4.3],
      [234.2, 4.3],
    ],
    silver,
  );
  turn(
    c,
    0,
    0.4,
    [
      [234.4, 4.3],
      [234.6, 0],
    ],
    navy,
  );
  if (c.fine)
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4 + Math.PI / 8;
      b.box(at(236.3), 4.9 * Math.cos(a), 0.4 + 4.9 * Math.sin(a), 0.5, 0.8, 0.8, amber);
    }
  const half = (s: number) => ease(crew, s)[1];
  windows(c, half, 197, 223, 8.6, 12, { size: 1.2 });
  windows(c, half, 198, 220, -3.4, 8, { size: 1, skip: 3 });

  // The bridge: two stepped houses, glazed across the front and down the
  // sides, under a mast.
  pillar(
    c,
    [
      { z: 12.6, s0: 198, s1: 225, w: 25 },
      { z: 15.2, s0: 198.6, s1: 224.2, w: 24 },
      { z: 18, s0: 199.4, s1: 222.4, w: 22.4 },
      { z: 20.8, s0: 201.5, s1: 219, w: 18.6 },
    ],
    (level) => (level === 1 ? glass : level === 2 ? pearl : white),
    { roof: pearl, glow: glazed(1) },
  );
  if (c.fine) {
    b.box(at(210.3), 0, 20.86, 11.6, 9, 0.1, navy);
    stencil(c, 'FH', 210.3, -3, 20.95, 6);
  }
  tube(c, point(203.5, 0, 20.6), point(203.5, 0, 30.5), 0.55, silver);
  if (c.mid) {
    slab(c, 202.9, 204.1, 0, 12, 27.2, 28.2, white, { round: 0.3, bevel: 0.2 });
    spin(
      c,
      214.5,
      -5.6,
      20.8,
      [
        [0.5, 0],
        [0.7, 1.4],
        [3.1, 2.5],
        [3.3, 2.9],
        [0.6, 1.9],
        [0, 1.9],
      ],
      white,
    );
    beacon(c, 203.5, 0, 31, red, 0.9);
  }

  // The reactor house on the drive block, two radiators and a dorsal port.
  pillar(
    c,
    [
      { z: 11.8, s0: 26, s1: 48, w: 34 },
      { z: 15.6, s0: 27.5, s1: 46.5, w: 31 },
      { z: 17.2, s0: 29.5, s1: 44, w: 27 },
    ],
    (level) => (level ? silver : steel),
    { roof: silver },
  );
  spin(
    c,
    36.5,
    0,
    17.1,
    [
      [6, 0],
      [6, 1.7],
      [5, 2.4],
      [3.6, 2.4],
      [3.6, 1],
    ],
    white,
  );
  spin(
    c,
    36.5,
    0,
    17.1,
    [
      [3.6, 1.1],
      [0, 1.1],
    ],
    navy,
  );
  for (const side of sides) {
    const up: Vec3 = [0, -side * 0.62, 0.78];
    blade(
      c,
      [
        { lead: point(47, side * 19, 15.4), trail: point(25, side * 19, 15.4), thick: 1.5 },
        { lead: point(41, side * 32, 31.6), trail: point(23, side * 32, 31.6), thick: 0.7 },
      ],
      up,
      shade(slate, -0.2),
      paint,
    );
    if (c.fine) slab(c, 27, 45, side * 19, 3.4, 14.6, 16.6, steel, { round: 0.6 });
  }

  // Docking jaws and a hatch under the keel.
  for (const side of sides)
    blade(
      c,
      [
        { lead: point(76, side * 5.6, -7), trail: point(50, side * 5.6, -7), thick: 1.6 },
        { lead: point(70, side * 7.2, -17.5), trail: point(57, side * 7.2, -17.5), thick: 0.9 },
      ],
      [0, 1, 0],
      silver,
      amber,
    );
  if (c.fine) {
    spin(
      c,
      208,
      0,
      -12,
      [
        [4.6, 0],
        [4.6, -1.2],
        [3.4, -1.6],
        [0, -1.6],
      ],
      steel,
    );
    for (const s of [28, 42]) for (const side of sides) b.box(at(s), side * 33.7, -4, 5, 0.6, 5, pit);
    for (const side of sides) for (const s of [199, 221]) b.box(at(s), side * 20.2, 1.2, 2.2, 0.6, 2.2, carbon);
  }

  // Red to port and green to starboard on the shoulders of the drive block,
  // and a white light on the bow.
  const lights = sides.map((side) => beacon(c, 36, side * 33.9, 7, side > 0 ? red : green));
  beacon(c, 232, 0, 7.2, ice, 0.8);
  return { engines, lights };
}
