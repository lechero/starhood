import type { Vec3 } from '../../../lib/astro/kepler';
import { body } from '../../aurora/surfaces';
import * as kit from '../../classes/kit';
import { at, coat, flat, paint, radar, type Ctx, type Place } from '../kit';
import { brakes } from './yellowjacket-ii-drives';
import {
  belt,
  bottom,
  ENGINE,
  half,
  lanes,
  nacelle,
  onBack,
  onBelly,
  onFlank,
  onNacelle,
  onPodSide,
  shell,
  top,
} from './yellowjacket-ii-form';
import {
  block,
  both,
  decal,
  door,
  jets,
  lathe,
  lid,
  nostril,
  pipe,
  rounded,
  scribe,
  seam,
  sheet,
  type Spot,
} from './yellowjacket-ii-tools';

// Her body: the skin, the housings of her engines, the open troughs with her legs in
// them, the cannons, the nose, and what stands on her back and under her.

export const gray = {
  nose: 0x454c54,
  glare: 0x363c43,
  bone: 0xd5dbde,
  bright: 0xc23a2e,
  glass: 0x1f5a88,
  edge: 0x5d676f,
  top: paint.shaded,
  low: paint.haze,
} as const;
/** Where she comes apart: all ahead of it is a lifeboat for two. */
const JOINT = 147.6;
/** Where her nose ends and the radar in it begins. */
const RADOME = 214;

/** The place on her side that paint is asked about by its station: as `onBack`, from astern. */
const back = onBack(0, 0);
const spot = (s: number, y: number): Spot => [-y, s];

export const canopyHalf = (s: number) =>
  kit.ease(
    [
      [144, 6.9],
      [152, 7.3],
      [164, 7.4],
      [176, 6.8],
      [186, 5.2],
      [193, 3.2],
      [197.4, 1.3],
      [199, 0.3],
    ],
    Math.max(144, Math.min(199, s)),
  )[1];

/** Her skin, with the holes for the cockpit and the three legs. */
export function skin(c: Ctx) {
  shell(
    c,
    (s, y, upper) => {
      if (s > RADOME) return gray.nose;
      if (upper && s > 190 && Math.abs(y) < half(s) * 0.35) return gray.glare;
      return upper ? gray.top : gray.low;
    },
    [RADOME, 190, JOINT],
  );
  for (const k of kit.sides)
    body(
      c.b,
      nacelle.map(([s, ...r]) => [at(s), ...r]),
      (_, rise) => (rise < 0.72 ? gray.low : gray.top),
      { y: k * ENGINE.y, n: c.fine ? 36 : 12, step: c.fine ? 8 : 60, fore: 6 },
    );
  if (c.fine) {
    // The cuts come first: they are made in all that stands so far.
    const sill = [146.2, 152, 164, 176, 186, 193, 197.4];
    c.b.cutWell(
      [
        ...sill.map((s): [number, number] => [at(s), canopyHalf(s) - 0.5]),
        ...sill.reverse().map((s): [number, number] => [at(s), 0.5 - canopyHalf(s)]),
      ],
      4,
    );
    for (const w of wells) c.b.cutRoom([at(w.s), w.y, w.z], [0, 1, 0], [1, 0, 0], [0, 0, -1], w.wide, w.long, w.deep);
  }
  // The wall behind her, between the engines.
  const ys = Array.from({ length: 25 }, (_, i) => (half(52) * (i - 12)) / 12);
  sheet(
    c,
    [ys.map((y): Vec3 => [at(52), y, bottom(52, y)]), ys.map((y): Vec3 => [at(52), y, top(52, y)])],
    [-1, 0, 0],
    paint.belt,
  );
  for (const k of kit.sides) {
    const ring = Array.from({ length: 21 }, (_, i) => -12.9 + (25.8 * i) / 20);
    sheet(
      c,
      [ring.map((v): Vec3 => onNacelle(52, v, k)(0, 0, 0)), ring.map((v): Vec3 => [at(52), k * ENGINE.y + v, 4])],
      [-1, 0, 0],
      paint.belt,
    );
  }
}

// ---- Legs ----------------------------------------------------------------

/** The troughs that her legs lie in. They have no doors: there is no air to shut out. */
type Well = { s: number; y: number; z: number; long: number; wide: number; deep: number; on: Place };
const wells: Well[] = [
  { s: 173, y: 0, z: -9.6, long: 35, wide: 7.6, deep: 7.6, on: onBelly(173) },
  ...kit.sides.map((k) => ({
    s: 101,
    y: k * ENGINE.y,
    z: -13.6,
    long: 42,
    wide: 10,
    deep: 7.4,
    on: onNacelle(101, 0, k),
  })),
];
/** A foot with hooks that take hold of the rails in a deck. Seen here from below, folded: sole out. */
function claw(c: Ctx, s: number, y: number, z: number, size: number) {
  rounded(c, at(s), y, z, 7 * size, 4.6 * size, 1.8 * size, gray.bone, { n: 12, bevel: 0.5 });
  rounded(c, at(s), y, z - 0.9 * size, 5.6 * size, 3.4 * size, 0.9 * size, paint.tar, { n: 12, bevel: 0.2 });
  for (const [u, v] of [
    [3.4, 1.3],
    [3.4, -1.3],
    [-3.4, 0],
  ]) {
    const k = Math.sign(u) * size;
    const p = (out: number, down: number): Vec3 => [at(s + u * size + k * out), y + v * size, z - down * size];
    pipe(
      c,
      [p(-0.6, 0), p(0.9, 0.1), p(1.7, 0.9), p(1.5, 1.9), p(0.7, 2.3)],
      [0.72, 0.68, 0.58, 0.44, 0.2].map((r) => r * size),
      paint.yellow,
      6,
    );
  }
}
export function legs(c: Ctx) {
  for (const { s, y, z, long, wide, deep, on } of wells) {
    const roof = z + deep,
      [l, w] = [long / 2, wide / 2],
      n = 8;
    // Painted red at the rim, as the Navy paints everything that could take a hand off.
    if (!c.fine) {
      block(c, on, wide, long, paint.belt, { n: 1, lift: 0.5, cell: 1.5 });
      block(c, on, wide * 0.34, long * 0.76, gray.bone, { n: 2, lift: 0.8 });
      continue;
    }
    scribe(
      c,
      on,
      [
        [-w - 0.3, -l - 0.3],
        [w + 0.3, -l - 0.3],
        [w + 0.3, l + 0.3],
        [-w - 0.3, l + 0.3],
      ],
      0.6,
      gray.bright,
      { n: 2, closed: true },
    );
    const wall = (a: Spot, b: Spot, out: Vec3) => {
      const line = Array.from({ length: n + 1 }, (_, i): Vec3 =>
        on(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n, 0),
      );
      sheet(c, [line, line.map(([x, v]): Vec3 => [x, v, roof])], out, paint.pale, 0.06);
    };
    wall([-w, -l], [w, -l], [1, 0, 0]);
    wall([-w, l], [w, l], [-1, 0, 0]);
    wall([-w, -l], [-w, l], [0, 1, 0]);
    wall([w, -l], [w, l], [0, -1, 0]);
    sheet(
      c,
      [
        [
          [at(s - l), y - w, roof],
          [at(s + l), y - w, roof],
        ],
        [
          [at(s - l), y + w, roof],
          [at(s + l), y + w, roof],
        ],
      ],
      [0, 0, -1],
      paint.shaded,
      0.05,
    );
    // Ribs and pipes in the roof.
    for (let i = 0; i < 5; i++) c.b.box(at(s - l + (long * (i + 0.5)) / 5), y, roof - 0.35, 0.7, wide, 0.7, paint.pale);
    for (const v of [-0.36, 0.38])
      pipe(
        c,
        [
          [at(s - l + 0.4), y + v * wide, roof - 1.1],
          [at(s + l - 0.4), y + v * wide, roof - 1.1],
        ],
        0.36,
        v < 0 ? paint.tar : 0x8a6f3a,
        6,
      );
    // The leg: a pin, an outer and an inner tube, a brace and a foot.
    const main = y !== 0,
      size = main ? 1.16 : 0.92,
      deepness = roof - 3.4;
    const p = (ds: number, dy = 0, dz = 0): Vec3 => [at(s + ds), y + dy, deepness + dz];
    pipe(c, [p(l - 2.6, -w, 0.2), p(l - 2.6, w, 0.2)], 1.1, paint.shaded, 10);
    pipe(c, [p(l - 2.6), p(l - 15 * size)], 1.5 * size, gray.bone, 14);
    pipe(c, [p(l - 14.6 * size), p(l - 15.6 * size)], 1.75 * size, paint.shaded, 14);
    pipe(c, [p(l - 15 * size), p(-l + 7.4)], 0.95 * size, 0xdfe6ea, 12);
    pipe(
      c,
      [p(l - 13 * size, 1.5 * size, -0.3), p(l - 19 * size, 2.5 * size, -0.3), p(-l + 9, 1.3 * size, 0)],
      0.42,
      gray.bone,
      6,
    );
    pipe(c, [p(l - 4, -2.6 * size, 0.8), p(l - 16 * size, -1.4 * size, 0)], 0.6, paint.shaded, 8);
    claw(c, s - l + 6.2, y, deepness - 0.2, size);
    // The bar at her nose that a catapult pulls.
    if (!main)
      for (const v of [-1, 1])
        pipe(
          c,
          [p(l - 11, 1.9 * v, -0.8), p(l - 22, 1.9 * v, -1), p(l - 24.6, 0.5 * v, -1)],
          0.42,
          v > 0 ? paint.alarm : paint.white,
          6,
        );
  }
}

// ---- Cannons and nose ----------------------------------------------------

export const GUN = { y: 10.9, z: -3, muzzle: 223.6 };
export function nose(c: Ctx) {
  both(c, (c) => {
    const n = c.fine ? 20 : 8;
    // A long cheek with the cannon in it, and the barrel free beside her nose.
    body(
      c.b,
      [
        [at(174), 0.5, 0.5, -0.5],
        [at(182), 2.2, 2, -2.2],
        [at(192), 2.9, 2.5, -2.9],
        [at(203), 2.8, 2.4, -2.7],
        [at(208.6), 2.1, 1.9, -2],
      ],
      gray.low,
      { y: GUN.y, z: GUN.z, n, step: c.fine ? 4 : 12, capFore: paint.gap },
    );
    const m = GUN.muzzle;
    lathe(
      c,
      [at(0), GUN.y, GUN.z],
      [1, 0, 0],
      [
        [1.55, 206],
        [1.55, 212],
        [1.55, 212],
        [1.05, 213],
        [1.05, 213],
        [1, m - 4.4],
        [1, m - 4.4],
        [1.5, m - 4],
        [1.5, m - 4],
        [1.5, m],
        [1.5, m],
        [0.85, m],
        [0.85, m],
        [0.8, m - 3],
        [0, m - 3],
      ],
      (k) => (k < 4 ? paint.belt : k < 10 ? 0x33383e : paint.tar),
      { n: c.fine ? 20 : 8 },
    );
    if (!c.fine) return;
    // The brake at the muzzle has slots all round.
    for (let i = 0; i < 6; i++) {
      const t = (i * Math.PI) / 3;
      for (const s of [m - 3, m - 1.5])
        c.b.box(
          at(s),
          GUN.y + 1.46 * Math.cos(t),
          GUN.z + 1.46 * Math.sin(t),
          0.9,
          0.34 + 0.5 * Math.abs(Math.sin(t)),
          0.34 + 0.5 * Math.abs(Math.cos(t)),
          paint.tar,
        );
    }
    // Scorched steel beside it, and the lid that the belts go in by.
    const plate = onFlank(219, -3.2, 1);
    block(c, plate, 11, 4.4, 0x2c3136, { n: 1, lift: 0.16, cell: 1.1 });
  });
  if (c.fine) {
    belt(c, RADOME - 0.5, RADOME + 0.1, 0.12, paint.tar);
    // The small bells that turn her: two up, two down and two to each side.
    for (const k of kit.sides) {
      for (const s of [207.8, 211]) nostril(c, onFlank(s, 2.6, k), 0.95);
      nostril(c, onBack(209, k * 1.9), 0.95);
      nostril(c, onBelly(209, k * 1.9), 0.95);
      seam(c, onFlank(209.4, 2.6, k), door(7.6, 4.2));
    }
  }
  // An eye under her chin, cut like a stone, that sees heat.
  const s = 199,
    z = bottom(s, 0);
  lathe(
    c,
    [at(s), 0, z],
    [-0.1, 0, -1],
    [
      [4, -1.4],
      [4, 0.5],
      [4, 0.5],
      [3.7, 0.9],
      [3.7, 0.9],
      [2.3, 3],
      [2.3, 3],
      [0, 3.3],
    ],
    (k) => (k < 4 ? paint.shaded : gray.glass),
    { n: 8 },
  );
}

// ---- Her back ------------------------------------------------------------

/** A flat eight-sided radar on a foot that stands in the skin. */
function eye(c: Ctx, s: number, z: number, out: 1 | -1, w: number) {
  const r = (w * 1.1) / 2 / Math.cos(Math.PI / 8);
  // Turned by half a side, as the radar is.
  const ring = (k: number, lift: number): Vec3[] =>
    Array.from({ length: 9 }, (_, i) => {
      const a = ((i + 0.5) * Math.PI) / 4;
      return [at(s) + out * r * k * Math.cos(a), r * k * Math.sin(a), z + out * lift];
    });
  c.b.patch([ring(1.22, -2.6), ring(1, 0)], paint.shaded);
  const lid = ring(1, 0);
  c.b.patch([lid, lid.map((): Vec3 => [at(s), 0, z])], paint.shaded);
  radar(c, flat(s, 0, z, out > 0 ? 'up' : 'down'), w);
}
/** Slots that hot gas leaves by, in a frame. */
function louvers(c: Ctx, place: Place, w: number, h: number, n: number) {
  block(c, place, w + 1, h + 1, paint.shaded, { n: 1 });
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * h;
    block(c, (a, v, l) => place(a, v + u, l), w * 0.9, (h / n) * 0.52, paint.tar, { n: 2 });
    if (c.fine) {
      // Each has a lip that leans over it.
      const lip = [-0.45, 0, 0.45].map((t) => place(t * w, u + (h / n) * 0.3, 0.15));
      c.b.patch([[-0.45, 0, 0.45].map((t) => place(t * w, u - (h / n) * 0.1, 0.7)), lip], paint.haze);
    }
  }
}
export function dorsal(c: Ctx) {
  // The Yellowjacket's bands, across her whole back as an arrow.
  const bands: [number, number, number][] = [
    [88.4, 94.6, paint.yellow],
    [95.2, 97.4, 0x1b1e22],
    [98, 104.2, paint.yellow],
  ];
  const rake = (y: number) => -0.26 * Math.abs(y),
    // On the lanes of the skin, or it would sink into the hollows beside her spine.
    outs = lanes(c).filter((t) => t < 0.96);
  for (const [s0, s1, hex] of bands)
    for (const k of kit.sides)
      sheet(
        c,
        [s0, (s0 + s1) / 2, s1].map((s) =>
          outs.map((t) => back(...spot(s + rake(half(s) * t), k * half(s) * t), c.fine ? 0.1 : 0.7)),
        ),
        [0, 0, 1],
        hex,
        coat(1),
      );
  eye(c, 118, top(118, 0) + 0.5, 1, 9);
  const light = (s: number) => {
    const z = top(s, 0);
    lathe(
      c,
      [at(s), 0, z],
      [0, 0, 1],
      [
        [1.5, -0.6],
        [1.4, 0.4],
        [1.4, 0.4],
        [1, 1.3],
        [0, 1.7],
      ],
      (k) => (k < 2 ? paint.shaded : paint.alarm),
      { n: c.fine ? 14 : 6, glow: (k) => (k < 2 ? 0 : 2) },
    );
  };
  light(78);
  if (!c.fine) return;
  // Where a tanker puts its pipe in, with lines to aim along.
  const s = 133.6,
    port = onBack(s);
  const ring = (r: number, lift: number): Vec3[] =>
    Array.from({ length: 25 }, (_, i) =>
      port(r * Math.cos((i * Math.PI) / 12), r * Math.sin((i * Math.PI) / 12), lift),
    );
  c.b.patch([ring(2.5, 0), ring(2.2, 0.5), ring(1.7, 0.5)], gray.bone);
  c.b.patch([ring(1.7, 0.5), ring(1.5, 0.14)], paint.tar);
  c.b.patch([ring(1.5, 0.14), ring(0.01, 0.14)], paint.belt);
  for (const q of [0, 1, 2, 3]) {
    const [x, y] = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ][q];
    decal(
      c,
      port,
      [
        [x * 3.1 - y * 0.3, y * 3.1 + x * 0.3],
        [x * 3.1 + y * 0.3, y * 3.1 - x * 0.3],
        [x * 5.4 + y * 0.3, y * 5.4 - x * 0.3],
        [x * 5.4 - y * 0.3, y * 5.4 + x * 0.3],
      ],
      paint.white,
      { n: 2 },
    );
  }
  // Blades that listen.
  for (const [v, tall] of [
    [86, 4.6],
    [68, 3.4],
  ]) {
    const z = top(v, 0) - 0.4,
      rib = (k: number): Vec3[] => {
        const [f, a] = [at(v + 2.6 - 2.6 * k), at(v - 2 - 1.2 * k)];
        return [
          [f, 0, z + tall * k],
          [(f + a) / 2, 0.34 * (1 - 0.5 * k), z + tall * k],
          [a, 0, z + tall * k],
          [(f + a) / 2, -0.34 * (1 - 0.5 * k), z + tall * k],
        ];
      };
    c.b.shell([rib(0), rib(1)], gray.bone);
    kit.cap(c, rib(1), gray.bone);
  }
  both(c, (c) => {
    // The lid that an engine comes out by, and the vents of its pumps.
    seam(c, onBack(69, 21), door(17, 21));
    for (const [a, u] of [
      [-7, -8.6],
      [7, -8.6],
      [-7, 8.6],
      [7, 8.6],
      [-7.4, 0],
      [7.4, 0],
    ])
      lathe(
        c,
        onBack(69 + u, 21 - a)(0, 0, 0),
        [0, 0, 1],
        [
          [0.5, -0.1],
          [0.5, 0.16],
          [0, 0.2],
        ],
        paint.shaded,
        { n: 8 },
      );
    louvers(c, onBack(69.5, 21), 9, 9, 5);
    seam(c, onBack(116, 21), door(13, 15));
    seam(c, onBack(111, 27), door(4, 6));
    // A handhold, and the walkway beside her neck.
    seam(c, onBack(139, 14), door(7, 9));
  });
}

// ---- Under her -----------------------------------------------------------

export function ventral(c: Ctx) {
  eye(c, 144, bottom(144, 0) - 0.4, -1, 9);
  const z = bottom(128, 0);
  lathe(
    c,
    [at(128), 0, z],
    [0, 0, -1],
    [
      [1.5, -0.8],
      [1.4, 0.4],
      [1.4, 0.4],
      [1, 1.3],
      [0, 1.7],
    ],
    (k) => (k < 2 ? paint.shaded : paint.alarm),
    { n: c.fine ? 14 : 6, glow: (k) => (k < 2 ? 0 : 2) },
  );
  // Between the engines: a tail that holds the hook.
  body(
    c.b,
    [
      [at(11), 2.6, 5, -1.2, 3],
      [at(20), 4.6, 7.2, -2.4, 3.2],
      [at(40), 5.5, 9, -3, 3.4],
      [at(60), 5.6, 9.6, -3, 3.4],
    ],
    (_, rise) => (rise < 0.5 ? gray.low : gray.top),
    { aft: 2.4, step: c.fine ? 6 : 60, n: c.fine ? 28 : 8 },
  );
  // The hook, in black and white so that an officer on the deck can see whether it is down.
  const hook = (s: number): Vec3 => [at(s), 0, -4.5];
  if (c.fine) {
    const stops = Array.from({ length: 9 }, (_, i) => 56 - i * 4.1);
    pipe(c, stops.map(hook), 1.05, (k) => (k % 2 ? paint.tar : paint.white), 12);
    pipe(
      c,
      [
        [at(56.5), -3, -3.9],
        [at(56.5), 3, -3.9],
      ],
      1.3,
      paint.shaded,
      12,
    );
    pipe(
      c,
      [hook(23.4), [at(19.6), 0, -4.7], [at(16.6), 0, -5.8], [at(16.4), 0, -7.6], [at(18.4), 0, -8.4]],
      [1.1, 1.5, 1.4, 1, 0.5],
      0x9ba4a9,
      12,
    );
    rounded(c, at(25), 0, -3.4, 3, 4, 1.8, paint.shaded, { n: 12 });
  } else pipe(c, [hook(56), hook(17)], 1.1, paint.white, 5);
  lathe(
    c,
    [at(9.4), 0, 2],
    [-1, 0, 0],
    [
      [1.5, -1],
      [1.5, 0.5],
      [1.1, 1.3],
      [0, 1.6],
    ],
    (k) => (k < 1 ? paint.shaded : paint.white),
    { n: c.fine ? 14 : 6, glow: (k) => (k < 1 ? 0 : 2.2) },
  );
  both(c, (c) => {
    // A boom outside each engine. It carries a fin, a radiator and four small bells.
    const boom = body(
      c.b,
      [
        [at(10), 2.5, 4, -2.2, 3],
        [at(12), 3, 4.8, -2.9, 3],
        [at(24), 3.3, 5.6, -3.3, 3],
        [at(66), 3.5, 6.2, -3.6, 3],
        [at(88), 2.6, 5, -2.6, 2.6],
        [at(100), 1, 3.2, -0.4, 2.2],
        [at(104), 0.1, 2, 1.4, 2.2],
      ],
      (_, rise) => (rise < 0.42 ? gray.low : gray.top),
      { y: 35.8, step: c.fine ? 12 : 60, n: c.fine ? 24 : 8 },
    );
    lid(c, boom.rings[0], [-1, 0, 0], gray.edge);
    jets(c, flat(10.2, 35.8, 0.9, 'aft'), 2.5);
  });
  brakes(c);
  if (!c.fine) return;
  // Lids and seams, large and few.
  for (const k of kit.sides) {
    seam(c, onNacelle(133, 0, k), door(12, 12));
    seam(c, onNacelle(66, 0, k), door(15, 18));
    for (const [a, u] of [
      [-6, -7.4],
      [6, -7.4],
      [-6, 7.4],
      [6, 7.4],
    ])
      lathe(
        c,
        onNacelle(66 + u, a, k)(0, 0, 0),
        [0, 0, -1],
        [
          [0.5, -0.1],
          [0.5, 0.16],
          [0, 0.2],
        ],
        paint.shaded,
        { n: 8 },
      );
    louvers(c, onNacelle(66, 0, k), 7, 6, 4);
    // Two vents of the cooling loop low on the outer side.
    seam(c, onPodSide(143, -6, k), door(5, 5));
  }
  // What the crew of a deck needs: where to tie her down, where the power goes in.
  for (const [s, y] of [
    [153.4, 5.4],
    [153.4, -5.4],
    [192.6, 4.4],
    [192.6, -4.4],
  ])
    lathe(
      c,
      onBelly(s, y)(0, 0, 0),
      [0, 0, -1],
      [
        [1, -0.1],
        [1, 0.14],
        [0.6, 0.14],
        [0.5, 0.05],
        [0, 0.05],
      ],
      (k) => (k < 2 ? paint.yellow : paint.tar),
      { n: 12 },
    );
}

/** The line along which her front comes off, with everyone in it. */
export function joint(c: Ctx) {
  if (!c.fine) return;
  belt(c, JOINT - 1.5, JOINT + 1.5, 0.1, paint.shaded, 7.6);
  belt(c, JOINT - 0.3, JOINT + 0.3, 0.16, paint.tar, 7.6);
  for (const k of kit.sides) {
    // The bolts that burst, and a stripe that says so.
    for (const l of [5, 10.4]) {
      const on = onFlank(JOINT, l, k);
      for (const t of [-1, 1])
        lathe(
          c,
          on(1 * t, 0, 0),
          vecOut(on),
          [
            [0.42, -0.1],
            [0.42, 0.42],
            [0, 0.46],
          ],
          paint.alarm,
          { n: 8 },
        );
    }
    const on = onFlank(JOINT + 3.4, 7.4, k);
    for (let i = 0; i < 6; i++)
      decal(
        c,
        on,
        [
          [-0.8, -4.6 + i * 1.5],
          [0.8, -3.6 + i * 1.5],
          [0.8, -2.85 + i * 1.5],
          [-0.8, -3.85 + i * 1.5],
        ],
        i % 2 ? paint.tar : paint.yellow,
        { n: 2 },
      );
  }
}
const vecOut = (on: Place): Vec3 => {
  const [a, b] = [on(0, 0, 0), on(0, 0, 1)];
  return [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
};
