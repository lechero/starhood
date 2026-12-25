import {
  amber,
  at,
  beacon,
  bell,
  cap,
  carbon,
  drum,
  ease,
  glass,
  glazed,
  green,
  ice,
  lamp,
  mirror,
  navy,
  outline,
  oval,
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

// The Bulk freighter, the Occator Water Company's heavy transport. The
// bridge stands aft over four drives. Ahead of it four hopper frames carry
// the cargo open to the sky, ore in two and ice in two, each frame loaded a
// side at a time. A gantry crane spans the frames, and a pair of drop tanks
// on the quarters carries the fuel for the extra stops a full load needs.

// Station, half beam, crown, keel and corner radius.
const drive = [
  [20, 39, 11.5, -11.5, 5],
  [26, 42, 13, -13, 5.5],
  [50, 42, 13, -13, 5.5],
  [58, 40, 12, -15, 4],
];
const bow = [
  [213, 39, 12, -15, 4],
  [222, 35, 11, -13, 4.5],
  [231, 23, 8, -8.5, 4],
  [237, 12, 4.5, -4.5, 2.5],
];
const section =
  (k: number) =>
  ([, half, top, bottom, radius]: number[]) => {
    const h = top - bottom;
    return outline(
      mirror([
        [half * 0.56, bottom, radius * 0.7],
        [half, bottom + h * 0.26],
        [half, bottom + h * 0.56, 0],
        [half, bottom + h * 0.68, 0],
        [half, top - h * 0.2],
        [half * 0.68, top, radius * 0.7],
      ]),
      radius,
      k,
    );
  };
// The hopper frames: where each begins, and how long it is.
const frames = [60.5, 98.9, 137.3, 175.7],
  frameLength = 36,
  rim = 12;
const ore = [0x7b6148, 0x5c4a3a, 0x8a7258],
  frost = [0xe8f4fb, 0xbfe4f5, 0xd6eef9];

export function bulkFreighter(c: Ctx): Built {
  const { b, paint } = c;
  const engines = [-31, -10, 10, 31];
  const k = c.fine ? 4 : c.mid ? 2 : 1;
  const livery =
    (knots: number[][], aft = 0) =>
    (s: number, y: number, z: number) => {
      const [, half, top, bottom] = ease(knots, s),
        f = (z - bottom) / (top - bottom);
      if (s < aft) return slate;
      if (Math.abs(y) > half * 0.97 && f > 0.56 && f < 0.68) return paint;
      return f < 0.2 ? steel : f < 0.5 ? silver : f > 0.94 ? pearl : white;
    };

  // The drive block and its four bells.
  const block = sweep(c, drive, section(k), livery(drive, 25), { step: c.fine ? 3 : c.step });
  cap(c, block[0], carbon);
  cap(c, block.at(-1)!, steel);
  for (const y of engines) bell(c, y, 9.6, { root: 22.4 });
  // The drop tanks on the quarters.
  for (const side of sides) {
    drum(c, 24, 57, side * 48.4, 0, 4.9, white, { seg: c.fine ? 18 : c.mid ? 10 : 8, head: 5 });
    slab(c, 33, 48, side * 43.4, 4, -1.6, 1.6, steel, { round: 0.6, bevel: 1.2 });
    if (c.mid)
      turn(
        c,
        side * 48.4,
        0,
        [
          [38, 5.05],
          [38, 5.5],
          [43, 5.5],
          [43, 5.05],
        ],
        paint,
        { seg: c.fine ? 18 : 10 },
      );
  }

  // The bridge: a deckhouse the width of the ship, the wheelhouse glazed all
  // round above it, and wings out to the sides for a view down the frames.
  pillar(
    c,
    [
      { z: 12.4, s0: 24, s1: 55, w: 50 },
      { z: 17.6, s0: 25, s1: 54, w: 48 },
      { z: 18.2, s0: 26.4, s1: 53, w: 46 },
    ],
    (level) => (level ? pearl : white),
    { roof: pearl, round: 4 },
  );
  pillar(
    c,
    [
      { z: 18.2, s0: 32, s1: 53, w: 34 },
      { z: 19.4, s0: 32.4, s1: 52.6, w: 33.4 },
      { z: 22.6, s0: 33.2, s1: 51.6, w: 32 },
      { z: 23.8, s0: 34.4, s1: 50, w: 29 },
    ],
    (level) => (level === 1 ? glass : white),
    { roof: pearl, glow: glazed(1), round: 3 },
  );
  slab(c, 46.4, 51.4, 0, 62, 18.2, 19.5, white, { round: 0.5, bevel: 0.8 });
  for (const side of sides) {
    // A stack either side of the deckhouse, capped in the operator's paint.
    tube(c, point(29.5, side * 19, 17.8), point(25.5, side * 19, 27.6), 2.6, silver, {
      r2: 2.2,
      seg: c.fine ? 14 : 8,
      ends: pit,
    });
    if (c.mid)
      tube(c, point(26.5, side * 19, 25.2), point(25.4, side * 19, 27.9), 2.5, paint, {
        r2: 2.3,
        seg: c.fine ? 14 : 8,
        ends: pit,
      });
  }
  tube(c, point(42, 0, 23.6), point(42, 0, 32), 0.55, silver);
  const half = (s: number) => ease(drive, s)[1];
  windows(c, half, 28, 54, 7.2, 9, { size: 1.2 });
  if (c.mid) {
    windows(c, () => 24.2, 28, 52, 15.2, 8, { size: 1.1, tint: lamp });
    slab(c, 41.4, 42.6, 0, 11, 28.4, 29.3, white, { round: 0.3, bevel: 0.2 });
    spin(
      c,
      37.5,
      8,
      23.8,
      [
        [0.5, 0],
        [0.7, 1.3],
        [3, 2.3],
        [3.2, 2.7],
        [0.6, 1.8],
        [0, 1.8],
      ],
      white,
    );
    beacon(c, 42, 0, 32.6, red, 0.9);
  }
  if (c.fine) {
    b.box(at(43.5), -6, 23.86, 10.6, 8, 0.1, navy);
    stencil(c, 'BF', 43.5, -8.6, 23.94, 5.4);
    for (const side of sides) for (const s of [30, 46]) b.box(at(s), side * 42.2, -4, 5, 0.6, 5, pit);
  }

  // The hopper frames. Each is a trough, wide at the coaming and narrow at
  // the keel, with the operator's paint along the sheer strake.
  const trough = outline(
    mirror([
      [21, -15.5, 2.6],
      [40, -2.5, 2.2],
      [40, 8, 0],
      [40, rim, 0.7],
      [36.6, rim, 0],
    ]),
    0,
    k,
  );
  frames.forEach((s0, frame) => {
    const s1 = s0 + frameLength,
      cargo = frame % 2 ? ore : frost;
    const hopper = sweep(
      c,
      [
        [s0, 0],
        [s1, 0],
      ],
      () => trough,
      (s, y, z) => {
        if (z > rim - 0.06) return Math.abs(y) > 36 ? silver : pit;
        if (z > 8) return paint;
        const rib = Math.floor((s - s0) / 4.5) % 2;
        return z < -2.4 ? (rib ? slate : shade(slate, -0.16)) : rib ? steel : shade(steel, 0.12);
      },
      { step: c.fine ? 4.5 : c.mid ? 9 : 18 },
    );
    if (c.mid) {
      cap(c, hopper[0], slate);
      cap(c, hopper.at(-1)!, slate);
    }
    for (const side of sides) {
      const y = side * 18.4,
        loaded = 2 * frame + (side === 1 ? 0 : 1) < c.racks;
      if (loaded)
        // The load, heaped above the coaming.
        sweep(
          c,
          [
            [s0 + 1.6, 6, 1.2],
            [s0 + 9, 17.2, 6.6],
            [s1 - 9, 17.2, 6.6],
            [s1 - 1.6, 6, 1.2],
          ],
          ([, w, h]) => oval(w, rim + h, rim - h * 0.4, 2, c.fine ? 20 : c.mid ? 12 : 8),
          (s, v, z) => cargo[Math.abs(Math.floor(s * 1.3 + v * 0.9 + z * 2.1)) % 3],
          { y, step: c.fine ? 3 : c.mid ? 6 : 30 },
        );
      else if (c.fine)
        // An empty hold: the hatch beams across the dark of it.
        for (const s of [s0 + 7, s0 + 18, s0 + 29]) b.box(at(s), y, rim + 0.1, 1, 34, 0.3, steel);
    }
  });
  // The bulkheads between the frames, the keel girders and the side rails.
  for (const s of [...frames.map((s0) => s0 - 1.2), frames[3] + frameLength + 1.2])
    slab(c, s - 1.1, s + 1.1, 0, 85, -17, 14.6, slate, { round: 3, bevel: 0.5 });
  if (c.mid)
    for (const side of sides) {
      slab(c, 58, 214, side * 13, 5, -18.6, -14.6, steel, { round: 1, bevel: 0 });
      tube(c, point(58, side * 41.4, 13.6), point(214, side * 41.4, 13.6), 1, silver, { seg: 6 });
    }
  if (c.mid) slab(c, 58, 214, 0, 3.4, rim - 0.2, rim + 1.4, slate, { round: 0.4, bevel: 0 });

  // The gantry crane that works the frames.
  for (const side of sides)
    tube(c, point(156, side * 41.4, 13.6), point(156, side * 41.4, 26), 1.3, steel, { seg: c.fine ? 10 : 6 });
  slab(c, 154, 158, 0, 88, 25, 28, paint, { round: 0.8, bevel: 0.6 });
  if (c.mid) {
    slab(c, 153.4, 158.6, 14, 6, 22.6, 25, slate, { round: 0.6, bevel: 0.5 });
    tube(c, point(156, 14, 22.6), point(156, 14, 19.4), 0.3, silver, { seg: 5 });
    b.box(at(156), 14, 18.8, 3.4, 3.4, 1.2, amber);
    for (const y of [-30, -10, 30]) b.box(at(158.1), y, 26.5, 0.4, 5, 1.2, lamp, 1.6);
  }

  // The bow block: a blunt entry with the mooring collar in its face.
  const prow = sweep(c, bow, section(k), livery(bow), { step: c.fine ? 3 : c.step });
  cap(c, prow[0], steel);
  cap(c, prow.at(-1)!, silver);
  turn(
    c,
    0,
    0,
    [
      [236.6, 4.2],
      [238.8, 4.2],
      [239.6, 3.4],
      [239.6, 2.4],
      [238, 2.4],
    ],
    silver,
    { seg: c.fine ? 20 : c.mid ? 12 : 8 },
  );
  turn(
    c,
    0,
    0,
    [
      [238.2, 2.4],
      [238.4, 0],
    ],
    navy,
    { seg: c.fine ? 20 : c.mid ? 12 : 8 },
  );
  if (c.mid) {
    slab(c, 216, 226, 0, 30, 11.2, 13.4, pearl, { round: 0.8, bevel: 1.4 });
    for (const side of sides) b.box(at(226.2), side * 10, 12.3, 0.5, 5, 1.2, ice, 1.5);
    beacon(c, 235, 0, 5.4, ice, 0.8);
  }

  // Red to port and green to starboard on the drop tanks.
  const lights = sides.map((side) => beacon(c, 40, side * 53.9, 0, side > 0 ? red : green));
  return { engines, lights };
}
