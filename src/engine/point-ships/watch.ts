import type { Vec3 } from '../../lib/astro/kepler';
import * as kit from '../classes/kit';
import {
  alarm,
  ash,
  at,
  bar,
  bell,
  bone,
  brass,
  cream,
  dome,
  form,
  glass,
  gold,
  gun,
  lamp,
  lit,
  mark,
  mast,
  onDeck,
  onSide,
  patch,
  running,
  sash,
  searchlight,
  sides,
  signal,
  slate,
  tar,
  type Yard,
} from './yard';

// The Still Watch: cream over a dark bottom, one orange sash that leans aft with
// a thin gold one before it, and a blue lamp over the bridge.

/** The sash of the Watch, and the gold line before it. */
function colors(
  c: Yard,
  hull: ReturnType<typeof form>,
  s: number,
  wide: number,
  lean: number,
  o: Parameters<typeof sash>[6] = {},
) {
  sash(c, hull, s, s + wide, lean, signal, o);
  sash(c, hull, s + wide * 1.3, s + wide * 1.5, lean, gold, o);
}

/** The patrol cutter: a stout hull between two drive pods, a wheelhouse all glass, and her launch on the after deck. */
export function constable(c: Yard, number: string) {
  const hull = form(
    c,
    [
      [13, 15, 13, -13, 3],
      [40, 21, 15.5, -17, 3.2],
      [104, 24, 16, -19, 3.4],
      [156, 22, 15.5, -18, 3.2],
      [196, 14.5, 13.5, -13, 2.7],
      [224, 6.6, 9.4, -6, 2.3],
      [239.4, 0.6, 3.6, 1.8, 2],
    ],
    (_s, _y, z) => (z > 12.4 ? slate : z < -8.6 ? tar : z < -6.6 ? gold : cream),
    { stern: gun, levels: [-8.6, -6.6, 12.4] },
  );
  colors(c, hull, 176, 13, 0.55);
  // Rubbing strakes, ports, and a big number.
  for (const side of sides) {
    for (const z of [4.6]) {
      const run = [44, 80, 120, 160, 186].map((s): Vec3 => [at(s), side * (hull.half(s, z) + 0.5), z]);
      for (let i = 0; i + 1 < run.length; i++) kit.tube(c, run[i], run[i + 1], 1, gun, { seg: 6 });
    }
    mark(c, number, 11, onSide(142, -1.6, side, hull.half), tar);
    mark(c, 'WATCH', 6.2, onSide(212 - 8, 1.5, side, hull.half), slate);
  }
  kit.windows(c, (s) => hull.half(s, 8.6), 66, 160, 8.6, 18, { tint: lit, size: 1.5 });
  // The house: a casing, the wheelhouse with glass all round, and a fire director on its roof.
  kit.pillar(
    c,
    [
      { z: 14, s0: 86, s1: 160, w: 31 },
      { z: 22, s0: 89, s1: 156, w: 27 },
      { z: 22.2, s0: 88, s1: 158, w: 28.4 },
      { z: 23.4, s0: 88, s1: 158, w: 28.4 },
    ],
    (level) => (level === 2 ? signal : cream),
    { round: 7, roof: slate },
  );
  kit.pillar(
    c,
    [
      { z: 23.2, s0: 112, s1: 149, w: 23 },
      { z: 26.4, s0: 111, s1: 150.5, w: 24.4 },
      { z: 31.4, s0: 109, s1: 154, w: 27 },
      { z: 32.4, s0: 108, s1: 155, w: 28 },
      { z: 34, s0: 110, s1: 152, w: 24.6 },
    ],
    (level) => (level === 1 ? glass : cream),
    { round: 7, roof: bone, glow: kit.glazed(1, 0.5) },
  );
  if (c.mid)
    for (const side of sides)
      for (let i = 0; i < 6; i++) c.b.box(at(116 + i * 6.6), side * 12.9, 28.9, 0.8, 1.6, 5.2, cream);
  if (c.mid) for (const y of [-7.6, -2.6, 2.6, 7.6]) c.b.box(at(152.3), y, 28.9, 2.2, 0.8, 5.2, cream);
  kit.slab(c, 121, 134, 0, 11, 33.6, 37.6, ash, { round: 1.6 });
  dome(c, 127, 0, 38.4, 4);
  mast(c, 113, 0, 33.6, 20, { rake: 5, lamp: true });
  for (const side of sides) searchlight(c, 147, side * 9, 38, 2.2);
  // The blue lamp over the door, as at any station house.
  c.b.box(at(152.8), 0, 33.6, 3, 5, 2, lamp, 3);
  kit.turret(c, 184, 0, hull.crown(184) - 0.6, 7, { paint: cream, trim: gun, barrels: 1, reach: 2.1, bore: 0.15 });
  // Her launch in its cradle under the davits, with a ramp down to the stern.
  kit.slab(c, 20, 78, 0, 22, 13.4, 15.6, tar, { round: 1.4 });
  const boat = form(
    c,
    [
      [34, 5.6, 7, -3, 3],
      [44, 7, 7.4, -4, 3],
      [62, 6.6, 7, -3.6, 2.8],
      [73, 3, 5.6, 0, 2.2],
      [77, 0.4, 4.4, 3, 2],
    ],
    (_s, _y, z) => (z > 4.6 ? slate : signal),
    { z: 19.6, levels: [4.6], stern: tar, n: c.fine ? 20 : 12 },
  );
  kit.slab(c, 46, 58, 0, 8.6, 19.6 + boat.crown(50) - 1, 30, cream, { round: 1.8 });
  c.b.box(at(58.4), 0, 27.8, 1, 7, 2.4, glass, 0.8);
  for (const s of [40, 66]) {
    for (const side of sides) {
      kit.tube(c, [at(s), side * 13, 14], [at(s), side * 12.4, 33], 1.2, ash, { seg: 6 });
      kit.tube(c, [at(s), side * 12.4, 33], [at(s), side * 5, 36.6], 1.2, ash, { seg: 6 });
    }
    kit.tube(c, [at(s), -5, 36.6], [at(s), 5, 36.6], 1.2, signal, { seg: 6 });
    kit.tube(c, [at(s), 0, 36.6], [at(s), 0, 31], 0.35, tar, { seg: 5 });
  }
  // Drive pods on short wings.
  for (const side of sides) {
    kit.slab(c, 40, 84, side * 25, 16, -7.4, -1.6, bone, { round: 2.4 });
    kit.turn(
      c,
      side * 35,
      -4.5,
      [
        [16, 7.6],
        [20, 9.8],
        [34, 11],
        [70, 11],
        [92, 9.4],
        [103, 6],
        [106, 0],
      ],
      cream,
      { coat: (s) => (s > 92 ? signal : s > 84 && s < 90 ? gold : s < 32 ? gun : cream) },
    );
    bell(c, side * 35, -4.5, 8.4, { root: 18 });
    for (let i = 0; i < 4; i++) c.b.box(at(46 + i * 8), side * 46, -4.5, 5, 1, 8, slate);
  }
  bell(c, 0, -2, 7.4, { root: 15 });
  running(c, 90, 46.4, -4.5, 1.8, [16, 15.4]);
  kit.beacon(c, 236, 0, 5.6, 0xffffff, 1.2);
}

/** The corvette: long and low, turrets before and behind a stepped house, and a fighter on each shoulder. */
export function bailiff(c: Yard, number: string) {
  const knots = [
    [12, 17, 10.5, -11],
    [50, 20, 12, -14],
    [120, 20, 12.6, -14.6],
    [168, 16.4, 12, -13],
    [206, 9.6, 10.4, -8.6],
    [230, 3.6, 8, -2.6],
    [239.6, 0.5, 6.4, 5],
  ];
  const k = c.fine ? 3 : 1;
  const shape = (v: number[]) =>
    kit.armored(v[1], v[2], v[3], { deck: 0.66, keel: 0.44, belt: 0.34, chine: 0.36, radius: 1.8, k });
  const rings = kit.sweep(c, knots, shape, (s, y, z) => {
    const [, , top, bottom] = kit.ease(knots, s);
    if (z > top - 0.7) return slate;
    return z < bottom + (top - bottom) * 0.34 ? (Math.abs(y) > 1 ? tar : slate) : cream;
  });
  kit.cap(c, rings[0], gun);
  const half = (s: number, z: number) => {
    const [, h, top, bottom] = kit.ease(knots, s),
      shoulder = top - (top - bottom) * 0.34;
    return z > shoulder ? h * (1 - (0.34 * (z - shoulder)) / (top - shoulder)) : h;
  };
  const skin = {
    knots,
    n: rings[0].length,
    shape,
    half,
    crown: (s: number) => kit.ease(knots, s)[2],
    keel: (s: number) => kit.ease(knots, s)[3],
  };
  sash(c, skin, 184, 195, 0.6, signal, { above: -4 });
  sash(c, skin, 198, 200.4, 0.6, gold, { above: -4 });
  for (const side of sides) {
    mark(c, number, 9.5, onSide(174, -0.4, side, half), tar);
    mark(c, 'WATCH', 4.6, onSide(44, 0, side, half), slate);
  }
  kit.windows(c, (s) => half(s, 1.6), 62, 160, 1.6, 30, { tint: lit, size: 1.1 });
  // Stepped house with flat radars in its corners.
  kit.pillar(
    c,
    [
      { z: 11.6, s0: 78, s1: 152, w: 25 },
      { z: 18, s0: 82, s1: 147, w: 20 },
    ],
    cream,
    { round: 4, roof: slate },
  );
  kit.pillar(
    c,
    [
      { z: 17.8, s0: 112, s1: 144, w: 18.6 },
      { z: 20, s0: 111, s1: 145.6, w: 19.6 },
      { z: 23.4, s0: 110.4, s1: 147, w: 20.6 },
      { z: 24.2, s0: 110, s1: 147.6, w: 21.2 },
      { z: 25, s0: 113, s1: 143, w: 17 },
      { z: 33, s0: 119, s1: 135, w: 10 },
      { z: 34, s0: 118.6, s1: 135.4, w: 10.4 },
    ],
    (level) => (level === 1 ? glass : level === 3 ? signal : cream),
    { round: 3.6, roof: gun, glow: kit.glazed(1, 0.5) },
  );
  for (const side of sides)
    for (const [s, lean] of [
      [138, 1],
      [116, -1],
    ]) {
      const p = (ds: number, u: number): Vec3 => [
        at(s + ds * 3.4 - lean * u * 2.2),
        side * (8 - u * 2.1 - Math.abs(ds) * 0.1),
        27.6 + u * 4.4,
      ];
      patch(c, [p(-1, 0.12), p(-0.5, 0), p(0.5, 0), p(1, 0.12), p(1, 0.88), p(0.5, 1), p(-0.5, 1), p(-1, 0.88)], bone);
    }
  mast(c, 124, 0, 33.6, 17, { rake: 4, lamp: true });
  dome(c, 100, 0, 19.4, 3.8);
  // Two stacks that breathe heat, with dark louvers.
  for (const s of [90]) {
    kit.pillar(
      c,
      [
        { z: 17.6, s0: s - 8, s1: s + 4, w: 15 },
        { z: 26, s0: s - 7, s1: s + 1, w: 10.6 },
        { z: 27, s0: s - 7.2, s1: s + 1.2, w: 11 },
      ],
      (l) => (l ? tar : cream),
      { round: 2.4, roof: tar },
    );
    for (const y of [-2.6, 2.6]) c.b.box(at(s - 3), y, 27.2, 6, 3, 0.4, 0xff7a30, 0.9);
  }
  // Missile cells before the bridge, turrets on three steps.
  kit.slab(c, 153, 167, 0, 15, 11.4, 13.4, gun, { round: 0.8 });
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      c.b.box(at(155.4 + i * 3.1), -5.1 + j * 3.4, 13.6, 2.4, 2.7, 0.3, (i + j) % 3 ? bone : slate);
  kit.turret(c, 196, 0, kit.ease(knots, 196)[2] - 0.5, 6.2, { paint: cream, trim: gun, reach: 2.2 });
  kit.turret(c, 177, 0, 12.6, 6.4, { paint: cream, trim: gun, reach: 2.2 });
  kit.turret(c, 62, 0, 11.6, 6.4, { paint: cream, trim: gun, reach: 2.2, aim: -1 });
  // A Whistle on each shoulder, held by two arms. They are small enough to be drawn by hand.
  const long = (19 / 168) * 240;
  for (const side of sides) {
    const y = side * 29,
      s = 104;
    for (const d of [-7, 7]) kit.tube(c, [at(s + d), side * 18, 4], [at(s + d), y, 2.6], 1, gun, { seg: 6 });
    kit.turn(
      c,
      y,
      4.6,
      [
        [s - long * 0.45, 1.1],
        [s - long * 0.2, 1.7],
        [s + long * 0.2, 1.4],
        [s + long * 0.42, 0.6],
        [s + long * 0.5, 0],
      ],
      cream,
      { seg: c.fine ? 14 : 8, coat: (v) => (v > s + long * 0.3 ? signal : cream) },
    );
    kit.turn(
      c,
      y,
      4.6,
      [
        [s - long * 0.46, 3.9],
        [s - long * 0.3, 4.3],
        [s - long * 0.26, 3.9],
        [s - long * 0.46, 3.6],
      ],
      signal,
      { seg: c.fine ? 20 : 10 },
    );
    c.b.box(at(s + 3.4), y, 6, 4, 1.3, 1, glass, 0.5);
    for (const [v, w] of [
      [1, 0],
      [0, 1],
    ])
      c.b.box(at(s - long * 0.37), y, 4.6, 3, 0.4 + v * 7.4, 0.4 + w * 7.4, bone);
  }
  // Radiators aft, and four bells.
  for (const side of sides)
    kit.blade(
      c,
      [
        { lead: [at(66), side * 18, -4], trail: [at(26), side * 17, -4], thick: 2.2 },
        { lead: [at(54), side * 42, -9], trail: [at(24), side * 42, -9], thick: 1.2 },
      ],
      [0, side * 0.2, 0.98],
      bone,
      signal,
    );
  for (const y of [-8, 8]) for (const z of [-6.2, 4.6]) bell(c, y, z, 4.7);
  running(c, 40, 42.6, -9, 1.5, [14, 11.4]);
  kit.beacon(c, 236, 0, 8.6, 0xffffff, 1);
  c.b.box(at(147.4), 0, 24.6, 1.4, 3.6, 1.2, lamp, 3);
  patch(
    c,
    [0, 1, 2, 3, 4, 5, 6, 7].map((i): Vec3 => [
      at(38 + 7 * Math.cos((i * Math.PI) / 4)),
      7 * Math.sin((i * Math.PI) / 4),
      11.9,
    ]),
    gun,
  );
  mark(c, 'H', 7, onDeck(38, 0, 12.1), cream);
}

/** The interceptor: a needle with one engine, and a ring round it instead of wings. */
export function whistle(c: Yard, number: string) {
  const hull = form(
    c,
    [
      [10, 12, 12, -12, 2],
      [34, 15, 15, -15, 2.1],
      [84, 16, 16.6, -14.6, 2.2],
      [128, 14.6, 15.4, -12.4, 2.3],
      [170, 10, 11.4, -9, 2.2],
      [208, 5.2, 6.4, -4.8, 2.1],
      [232, 1.8, 2.4, -1.8, 2],
      [240, 0, 0.2, 0.2, 2],
    ],
    (s, _y, z) => (s > 204 ? signal : s > 199 ? gold : s < 26 ? gun : z < -7 ? slate : cream),
    { stern: tar, levels: [-7] },
  );
  // The seat under a bubble, with a dark fairing behind it.
  const bubble: [number, number, number, number, number][] = [
    [90, 3, 15, 6, 2],
    [112, 6.6, 22.6, 6, 2],
    [132, 7.8, 25, 6, 2],
    [152, 6.8, 21, 5, 2],
    [170, 3, 13, 5, 2],
    [177, 0.4, 10, 7, 2],
  ];
  const canopy = form(c, bubble, (s) => (s < 113 ? cream : 0x86621f), {
    step: c.fine ? 3 : 7,
    n: c.fine ? 24 : 12,
    glow: (s) => (s < 113 ? 0 : 0.2),
  });
  for (const s of [114, 142]) c.b.box(at(s), 0, canopy.crown(s) - 2.4, 1.8, 11, 5.6, slate);
  // The ring: a short wing bent round on itself, on four stays that carry the jets.
  const R = 43;
  const duct = [
    [16, R - 2.6],
    [20, R + 0.6],
    [32, R + 2.6],
    [52, R + 2],
    [64, R - 0.6],
    [67, R - 2],
    [64, R - 3.2],
    [44, R - 4],
    [26, R - 4],
    [16, R - 2.6],
  ];
  kit.turn(c, 0, 0, duct, signal, {
    seg: c.fine ? 56 : 28,
    coat: (s, i) => (s > 60 ? gold : Math.floor((i / (c.fine ? 56 : 28)) * 8) % 2 ? signal : cream),
  });
  for (const [y, z] of [
    [1, 1],
    [-1, 1],
    [-1, -1],
    [1, -1],
  ]) {
    const u = y * Math.SQRT1_2,
      v = z * Math.SQRT1_2;
    kit.blade(
      c,
      [
        { lead: [at(92), u * 12, v * 12], trail: [at(24), u * 12, v * 12], thick: 4 },
        { lead: [at(60), u * (R - 3), v * (R - 3)], trail: [at(24), u * (R - 3), v * (R - 3)], thick: 2.4 },
      ],
      [0, -v, u],
      cream,
      slate,
    );
    c.b.box(at(40), u * (R + 3.6), v * (R + 3.6), 12, 4, 4, slate);
  }
  for (const side of sides) {
    // Small planes by the nose, and a cannon under each.
    kit.blade(
      c,
      [
        { lead: [at(186), side * 7, 0], trail: [at(160), side * 9, 0], thick: 2.6 },
        { lead: [at(166), side * 31, 2], trail: [at(154), side * 31, 2], thick: 1 },
      ],
      [0, 0, 1],
      cream,
      signal,
    );
    kit.slab(c, 118, 156, side * 12.6, 6.6, -12, -5, gun, { round: 2 });
    kit.tube(c, [at(154), side * 12.6, -8.6], [at(198), side * 12.6, -8.6], 1.3, tar, { seg: 8 });
    kit.tube(c, [at(190), side * 12.6, -8.6], [at(199), side * 12.6, -8.6], 1.9, ash, { seg: 8 });
    mark(c, number, 9, onSide(98, 3, side, hull.half), tar);
    kit.beacon(c, 166, side * 32, 2, side > 0 ? 0xff3b30 : 0x35e08a, 2.4);
  }
  c.b.box(at(96), 0, 17.4, 6, 3, 2, lamp, 3);
  bell(c, 0, 0, 11.4, { root: 24 });
}

/** The heavy fighter: two long booms, a blunt pod for two between them, and a cannon as long as the pod. */
export function truncheon(c: Yard, number: string) {
  const pod = form(
    c,
    [
      [46, 9, 9, -8, 2.6],
      [70, 16, 15, -13, 2.8],
      [120, 19, 18, -15, 2.9],
      [160, 17.6, 15, -14, 2.8],
      [186, 12, 8, -11, 2.5],
      [199, 4, 1, -7, 2.2],
      [202, 0.4, -2.4, -3.6, 2],
    ],
    (s, _y, z) => (z < -6 ? slate : s < 62 ? gun : cream),
    { stern: tar, levels: [-6] },
  );
  const cover = form(
    c,
    [
      [92, 5, 17, 8, 2.2],
      [116, 11, 25, 8, 2.3],
      [140, 12.6, 26, 7, 2.3],
      [162, 11, 20, 5, 2.3],
      [184, 5, 9.4, 3, 2.1],
      [190, 0.6, 6, 4.4, 2],
    ],
    (s) => (s < 117 ? cream : 0x86621f),
    { step: c.fine ? 3 : 8, n: c.fine ? 26 : 14, glow: (s) => (s < 117 ? 0 : 0.18) },
  );
  for (const s of [118, 147]) c.b.box(at(s), 0, cover.crown(s) - 3, 2, 18, 7, slate);
  c.b.box(at(150), 0, cover.crown(150) - 2, 40, 1.6, 5, slate);
  // The cannon hangs under the pod and sticks out a long way.
  kit.slab(c, 92, 172, 0, 15, -25, -12, gun, { round: 4 });
  kit.turn(
    c,
    0,
    -18.6,
    [
      [168, 5.4],
      [176, 5.4],
      [177, 3.6],
      [212, 3.4],
      [213, 4.6],
      [232, 4.6],
      [232, 3],
      [224, 2.6],
      [223, 0],
    ],
    tar,
    { seg: c.fine ? 20 : 10 },
  );
  for (let i = 0; i < 4; i++)
    kit.turn(
      c,
      0,
      -18.6,
      [
        [182 + i * 7, 3.6],
        [183 + i * 7, 4.7],
        [185 + i * 7, 4.7],
        [186 + i * 7, 3.6],
      ],
      ash,
      { seg: c.fine ? 20 : 10 },
    );
  // One thick wing through everything.
  for (const side of sides) {
    kit.blade(
      c,
      [
        { lead: [at(150), side * 10, -1], trail: [at(76), side * 10, -1], thick: 9 },
        { lead: [at(136), side * 42, -1], trail: [at(72), side * 42, -1], thick: 7 },
        { lead: [at(112), side * 84, 5], trail: [at(74), side * 84, 5], thick: 2.4 },
      ],
      [0, 0, 1],
      cream,
      slate,
    );
    const boom = form(
      c,
      [
        [13, 10, 10.5, -10.5, 2.6],
        [34, 12, 12.6, -12, 2.8],
        [110, 12, 12.6, -12, 2.8],
        [164, 9.6, 10, -9.4, 2.6],
        [204, 5, 5.4, -5, 2.3],
        [222, 0.6, 0.8, -0.6, 2],
      ],
      (s, _y, z) => (s > 190 ? signal : s > 184 ? gold : s < 30 ? gun : z < -5 ? slate : cream),
      { y: side * 42, stern: tar, levels: [-5], n: c.fine ? 28 : 14 },
    );
    sash(c, boom, 86, 102, 0.6, signal, { y: side * 42 });
    sash(c, boom, 106, 109, 0.6, gold, { y: side * 42 });
    mark(
      c,
      number,
      9.6,
      (a, u) => [at(146 - side * a), side * (42 + boom.half(146 - side * a, 1 + u) + 0.35), 1 + u],
      tar,
    );
    bell(c, side * 42, 0, 9.4, { root: 21 });
    // Upright fin on each boom and a plane from the one to the other.
    kit.blade(
      c,
      [
        { lead: [at(66), side * 42, 10], trail: [at(20), side * 42, 10], thick: 3.4 },
        { lead: [at(38), side * 47, 42], trail: [at(10), side * 47, 42], thick: 1.4 },
      ],
      [0, 1, -side * 0.15],
      cream,
      slate,
    );
    // Missiles under the wing, two and two.
    for (const [y, s] of [
      [58, 100],
      [70, 92],
    ])
      for (const z of [-6, -12.6]) {
        kit.turn(
          c,
          side * y,
          z,
          [
            [s - 26, 0],
            [s - 26, 2.4],
            [s + 22, 2.4],
            [s + 31, 1.3],
            [s + 34, 0],
          ],
          bone,
          { seg: c.fine ? 12 : 7, coat: (v) => (v > s + 18 ? alarm : bone) },
        );
        for (const [v, w] of [
          [1, 0],
          [0, 1],
        ])
          c.b.box(at(s - 21), side * y, z, 7, 0.5 + v * 9, 0.5 + w * 9, slate);
      }
    for (const y of [58, 70]) c.b.box(at(y > 60 ? 92 : 100), side * y, -4, 18, 1.6, 12, gun);
    kit.beacon(c, 94, side * 86, 5, side > 0 ? 0xff3b30 : 0x35e08a, 2.2);
  }
  kit.blade(
    c,
    [
      { lead: [at(36), -47, 40.6], trail: [at(12), -47, 40.6], thick: 2.6 },
      { lead: [at(36), 47, 40.6], trail: [at(12), 47, 40.6], thick: 2.6 },
    ],
    [0, 0, 1],
    signal,
    slate,
  );
  c.b.box(at(100), 0, pod.crown(100) + 1.6, 7, 4, 2.4, lamp, 3);
}

/** The rescue tender: an orange lifeboat grown large, with a ward on her back and two long arms before her. */
export function matron(c: Yard, number: string) {
  const hull = form(
    c,
    [
      [14, 24, 12, -18, 3.4],
      [40, 29, 15, -22, 3.6],
      [110, 31, 16, -23, 3.8],
      [162, 28, 16, -21, 3.5],
      [196, 18, 14, -14, 2.9],
      [214, 7, 10, -5, 2.4],
      [219, 1, 7, 2, 2],
    ],
    (_s, _y, z) => (z > 12.6 ? slate : z < -15 ? tar : z > 2 && z < 6 ? cream : signal),
    { stern: gun, levels: [-15, 2, 6, 12.6], n: c.fine ? 44 : 22 },
  );
  // A fender as thick as a mattress, all the way round.
  const edge = [18, 44, 80, 120, 158, 184, 203, 215, 219.6];
  for (const side of sides) {
    const run = edge.map((s): Vec3 => [at(s), side * (hull.half(s, -2.4) + 1.6) * (s > 219 ? 0 : 1), -2.4]);
    for (let i = 0; i + 1 < run.length; i++) kit.tube(c, run[i], run[i + 1], 3, tar, { seg: c.fine ? 10 : 6 });
    mark(c, number, 12, onSide(178, 4.4 - 15.6, side, hull.half), cream);
    mark(c, 'RESCUE', 6.6, onSide(64, 9.2, side, hull.half), cream);
    // A heart, which is what she has instead of a gun.
    const heart = Array.from(
      { length: c.fine ? 28 : 16 },
      (_, i, t = (i / (c.fine ? 28 : 16)) * 2 * Math.PI): [number, number] => [
        0.62 * 16 * Math.sin(t) ** 3,
        0.62 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)),
      ],
    );
    const on = (a: number, u: number): Vec3 => [at(132 - side * a * 0.8), side * (23 - u * 0.08), 26 + u * 0.8];
    patch(
      c,
      heart.map(([a, u]) => on(a, u)),
      alarm,
    );
  }
  // The ward: a long white house with rounded ends and two rows of warm windows.
  kit.pillar(
    c,
    [
      { z: 14, s0: 48, s1: 168, w: 45 },
      { z: 16, s0: 46, s1: 170, w: 47 },
      { z: 36, s0: 50, s1: 164, w: 43 },
      { z: 38.6, s0: 54, s1: 158, w: 36 },
    ],
    (level) => (level === 0 ? signal : cream),
    { round: 12, roof: bone },
  );
  for (const z of [21, 31]) {
    const w = (v: number) => 23.5 - ((v - 16) / 20) * 2;
    for (const side of sides)
      for (let i = 0; i < 13; i++) {
        const s = 66 + i * 7.6;
        if (s > 118 && s < 147) continue;
        c.b.box(at(s), side * (w(z) + 0.1), z, 4.6, 0.7, 4, i % 4 === 2 ? glass : lit, 1.3);
      }
  }
  // The bridge looks over the arms. Lamps above it light whatever she is pulling out.
  kit.pillar(
    c,
    [
      { z: 15, s0: 160, s1: 192, w: 27 },
      { z: 24, s0: 158, s1: 192, w: 27 },
      { z: 27, s0: 156, s1: 193, w: 28.6 },
      { z: 33, s0: 154, s1: 195, w: 31 },
      { z: 35.6, s0: 154, s1: 194, w: 30 },
    ],
    (level) => (level === 2 ? glass : cream),
    { round: 8, roof: signal, glow: kit.glazed(2, 0.55) },
  );
  c.b.box(at(190), 0, 38.4, 3, 30, 3, gun);
  for (let i = 0; i < 6; i++) c.b.box(at(192), -12.5 + i * 5, 38.4, 1.4, 3.6, 3, 0xfff3d2, 2.4);
  mast(c, 162, 0, 35.4, 17, { lamp: true, rake: 2 });
  // Two arms, each with an elbow and a hand of three fingers.
  for (const side of sides) {
    const root: Vec3 = [at(196), side * 21, -6],
      elbow: Vec3 = [at(215), side * 35, 3],
      wrist: Vec3 = [at(231), side * 21, -3];
    kit.turn(
      c,
      side * 21,
      -6,
      [
        [188, 0],
        [188, 6.6],
        [201, 6.6],
        [201, 0],
      ],
      gun,
    );
    kit.tube(c, root, elbow, 2.8, gold, { seg: c.fine ? 12 : 7 });
    kit.tube(c, elbow, wrist, 2.2, gold, { seg: c.fine ? 12 : 7 });
    for (const [p, r] of [
      [elbow, 4],
      [wrist, 3],
    ] as [Vec3, number][])
      kit.spin(
        c,
        p[0] + 120,
        p[1],
        p[2],
        [
          [0, -r],
          [r, -r * 0.6],
          [r, r * 0.6],
          [0, r],
        ],
        gun,
      );
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3 + 0.5,
        out: Vec3 = [wrist[0] + 4, wrist[1] + 3.4 * Math.cos(a), wrist[2] + 3.4 * Math.sin(a)];
      kit.tube(c, wrist, out, 0.9, ash, { seg: 6 });
      kit.tube(c, out, [wrist[0] + 8.4, wrist[1] + 1.6 * Math.cos(a), wrist[2] + 1.6 * Math.sin(a)], 0.8, ash, {
        r2: 0.4,
        seg: 6,
      });
    }
    // Docking collars along her side, for whoever still has a door.
    for (const s of [76, 118]) {
      const y = side * (hull.half(s, -11) + 0.4);
      kit.tube(c, [at(s), y - side * 2, -11], [at(s), y + side * 4, -11], 6, bone, {
        seg: c.fine ? 20 : 10,
        ends: tar,
      });
      kit.tube(c, [at(s), y + side * 4, -11], [at(s), y + side * 4.6, -11], 4.6, glass, {
        seg: c.fine ? 20 : 10,
        glow: 0.8,
      });
    }
    bell(c, side * 13, 1.6, 7.6, { root: 17 });
    bell(c, side * 13, -12, 6.2, { root: 17 });
  }
  dome(c, 72, 0, 40, 5);
  kit.slab(c, 88, 124, 0, 20, 38, 40.4, signal, { round: 1 });
  mark(c, 'H', 12, onDeck(106, 0, 40.7), cream);
  running(c, 150, 33.6, 2, 1.8, [14, 13]);
}

/** The armed transport: a strongbox with a ramp, four engines that swivel, and bars before the windows. */
export function turnkey(c: Yard, number: string) {
  const hull = form(
    c,
    [
      [20, 18, 14, -18, 4],
      [36, 24, 19, -22, 4.6],
      [150, 25, 20, -23, 5],
      [186, 22, 17, -21, 4],
      [216, 13, 8, -15, 3],
      [234, 4, -1, -9, 2.4],
      [239.6, 0.5, -4, -6, 2],
    ],
    (s, _y, z) => (z > 16 ? slate : z < -14 ? tar : s < 30 ? gun : cream),
    { stern: tar, levels: [-14, 16] },
  );
  sash(c, hull, 158, 172, 0.5, signal);
  sash(c, hull, 177, 180, 0.5, gold);
  // A glazed brow, and behind it a hold for sixty.
  const brow = form(
    c,
    [
      [176, 13, 20, 10, 2.8],
      [192, 15, 21, 6, 2.8],
      [210, 11, 14, 0, 2.5],
      [224, 4, 5, -3, 2.2],
      [228, 0.5, 1.4, 0, 2],
    ],
    (s) => (s < 190 ? cream : glass),
    { step: c.fine ? 3 : 8, n: c.fine ? 26 : 14, glow: (s) => (s < 190 ? 0 : 0.5) },
  );
  for (const y of [-6.4, 0, 6.4]) bar(c, brow, 191, 226, y, 0.7, slate);
  for (const side of sides) {
    for (let i = 0; i < 6; i++) {
      const s = 62 + i * 15,
        y = side * (hull.half(s, 5) + 0.3);
      c.b.box(at(s), y, 5, 8, 0.8, 5, lit, 1.2);
      for (const d of [-2.4, 0, 2.4]) c.b.box(at(s + d), y + side * 0.5, 5, 0.7, 0.7, 6, slate);
    }
    mark(c, number, 10, onSide(194, -5, side, hull.half), tar);
    mark(c, 'WATCH', 6.4, onSide(106, -7.6, side, hull.half), slate);
    // Engines fore and aft on short wings. The after pair drives, and the fore pair holds her up.
    for (const [s, y, z, r] of [
      [58, 46, 8, 12.6],
      [160, 42, 9, 9.4],
    ]) {
      kit.slab(c, s - 14, s + 12, side * (y * 0.66), y * 0.68, z - 3, z + 3, bone, { round: 1.8 });
      if (s < 100) {
        kit.turn(
          c,
          side * y,
          z,
          [
            [20, r * 0.74],
            [24, r * 0.92],
            [40, r],
            [76, r],
            [92, r * 0.82],
            [100, r * 0.4],
            [101, 0],
          ],
          cream,
          { coat: (v) => (v > 88 ? signal : v > 80 && v < 86 ? gold : v < 36 ? gun : cream) },
        );
        bell(c, side * y, z, r * 0.74, { root: 22 });
      } else {
        kit.spin(
          c,
          s,
          side * y,
          z - 10,
          [
            [r * 0.7, 0],
            [r * 0.95, 2],
            [r, 8],
            [r, 14],
            [r * 0.7, 19],
            [0, 20.4],
          ],
          cream,
        );
        kit.spin(
          c,
          s,
          side * y,
          z - 10.4,
          [
            [r * 0.66, 0],
            [r * 0.5, 2.4],
            [0, 3],
          ],
          0x9fdcff,
          { glow: 0.9 },
        );
      }
    }
    // Skids.
    kit.slab(c, 60, 156, side * 17, 5, -30, -26, gun, { round: 1.6 });
    for (const s of [74, 142]) kit.tube(c, [at(s), side * 15, -21], [at(s), side * 17, -27], 1.7, ash, { seg: 7 });
  }
  // The ramp at her stern, with the light on behind it.
  c.b.box(at(19.4), 0, -3, 1.4, 25, 21, tar);
  c.b.box(at(18.6), 0, 5.6, 1, 21, 1.6, lit, 1.8);
  for (const y of [-11.5, 11.5])
    for (let i = 0; i < 4; i++) c.b.box(at(18.6), y, -11 + i * 4.4, 1, 1.6, 2.2, i % 2 ? gold : tar);
  kit.slab(c, 92, 128, 0, 22, 19, 22, gun, { round: 2 });
  kit.turret(c, 110, 0, 21.8, 9, { paint: cream, trim: gun, reach: 1.7 });
  dome(c, 150, 0, 21.4, 5);
  mast(c, 74, 0, 19, 15, { lamp: true, rake: 3 });
  kit.slab(c, 40, 62, 0, 20, 18.4, 21, brass, { round: 1 });
  for (let i = 0; i < 5; i++) c.b.box(at(42.6 + i * 4.3), 0, 21.2, 2, 17, 0.7, slate);
  running(c, 58, 59.4, 8, 2, [22, 16.4]);
  kit.beacon(c, 236, 0, -3.4, 0xffffff, 1.6);
}
