import { Matrix4, Vector3, type BufferGeometry } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { HullBuilder } from '../../aurora/mesh';
import * as kit from '../../classes/kit';
import {
  at,
  blink,
  coat,
  collar,
  figures,
  flat,
  lamp,
  lettering,
  moved,
  paint,
  patch,
  radar,
  radiator,
  raised,
  sides,
  star,
  thrusters,
  turned,
  type Ctx,
  type Frame,
  type Hull,
} from '../kit';
import type { SpaceHull } from '../types';
import { bell, facing, hazard, inside, joint, member, octagon, pipe, plate, plateHull, rim, solid, swung } from './mudskipper-parts';

// The lander of the new assault ships: docs/navy/mudskipper.md. A box with a mouth.
// The pilots sit in two glass eyes on top of her head, one each. She stands on four
// folded legs that kick her off the ground before the engines light, and the four
// engines on her shoulders and her haunches swing from behind her to below her.
// A metre is 5.2 units.

/** Where she stands. */
const GROUND = -44;
/** The floor of her hold, and its ceiling. */
const FLOOR = -19,
  CEILING = 17;
/** The hinge of her ramp, her upper lip, and the side door. */
const HINGE = 200,
  LIP = 236,
  DOOR: [number, number] = [105, 127];
const seat = 0xb5532a,
  sand = 0x94845f;

const frames: Frame[] = [
  // The sides of a plate run the same way at both of its ends, so that every plate is flat.
  [20, [23, -18.4], [31, -8], [31, 14], [22, 27.1]],
  [40, [26, -23], [36, -10], [36, 16], [25, 32]],
  [164, [26, -23], [36, -10], [36, 16], [25, 32]],
  [HINGE, [30, -23], [40, -10], [40, 15], [29, 31]],
  [LIP, [28.5, 1], [31, 4.2], [31, 8.4], [26.4, 15]],
];

/** Her hull, with the mouth and both side doors open. */
function body(c: Ctx): Hull {
  return plateHull(
    c,
    frames,
    (face, s) => {
      if (face === 'keel') return s > HINGE ? -1 : paint.belt;
      if (face === 1 && s > DOOR[0] && s < DOOR[1]) return -1;
      return face === 0 ? paint.belt : paint.haze;
    },
    { bevel: 1.1, marks: DOOR, ends: [paint.shaded, paint.pale] },
  );
}

/** What is behind the mouth and the doors: a hold with seats, lamps and a truck. */
function hold(c: Ctx) {
  const room = (corners: [Vec3, Vec3, Vec3, Vec3], hex: number, glow = 0.08) => {
    // Away from a point far behind the wall is towards the middle of the room.
    const mid = corners.reduce((sum, p) => sum.add(new Vector3(...p)), new Vector3()).divideScalar(4);
    facing(c, [mid.x, 3 * mid.y, 3 * mid.z], corners, hex, glow);
  };
  const w = 27.6,
    s0 = 38,
    s1 = 186;
  room([[at(s0), -w, FLOOR], [at(s1), -w, FLOOR], [at(s1), w, FLOOR], [at(s0), w, FLOOR]], paint.deck);
  room([[at(s1), -w, FLOOR], [at(HINGE + 0.6), -w, -22.2], [at(HINGE + 0.6), w, -22.2], [at(s1), w, FLOOR]], paint.deck);
  room([[at(s0), -w, CEILING], [at(HINGE), -w, CEILING], [at(HINGE), w, CEILING], [at(s0), w, CEILING]], paint.belt);
  room([[at(HINGE), -w, CEILING], [at(LIP - 1), -w, 5.4], [at(LIP - 1), w, 5.4], [at(HINGE), w, CEILING]], paint.belt);
  facing(c, [at(0), 0, 0], [[at(s0), -w, FLOOR], [at(s0), w, FLOOR], [at(s0), w, CEILING], [at(s0), -w, CEILING]], paint.shaded, 0.16);
  for (const side of sides) {
    const y = side * w,
      hull = side * 36;
    for (const [a, b] of [
      [s0, DOOR[0]],
      [DOOR[1], HINGE],
    ])
      room([[at(a), y, FLOOR], [at(b), y, FLOOR], [at(b), y, CEILING], [at(a), y, CEILING]], paint.shaded, 0.12);
    // Under the sill of the door, and the frame about it.
    room([[at(DOOR[0]), y, FLOOR], [at(DOOR[1]), y, FLOOR], [at(DOOR[1]), y, -10], [at(DOOR[0]), y, -10]], paint.shaded);
    room([[at(DOOR[0]), hull, -10], [at(DOOR[1]), hull, -10], [at(DOOR[1]), y, -10], [at(DOOR[0]), y, -10]], paint.deck, 0.1);
    room([[at(DOOR[0]), hull, 16], [at(DOOR[1]), hull, 16], [at(DOOR[1]), y, CEILING], [at(DOOR[0]), y, CEILING]], paint.belt, 0.1);
    for (const s of DOOR) facing(c, [at(2 * s - (DOOR[0] + DOOR[1]) / 2), y, 0], [[at(s), hull, -10], [at(s), y, -10], [at(s), y, CEILING], [at(s), hull, 16]], paint.shaded, 0.1);
    // The inside of her cheek, up to the lip.
    room([[at(HINGE), y, -22.2], [at(LIP - 1), y, 2], [at(LIP - 1), y, 5.4], [at(HINGE), y, CEILING]], paint.shaded, 0.12);
    // Lamps along the ceiling, and arches of them that somebody sees who looks in at the mouth or the door.
    patch(c, flat(118, side * 11, CEILING, 'down'), 3, 152, paint.warm, 1.7, 0.3);
    for (const s of c.fine ? [52, 76, 100, 134, 158, 182, 206] : [76, 158, 206]) {
      const top = s > HINGE ? CEILING - ((s - HINGE) * 11.6) / 35 : CEILING;
      patch(c, flat(s, y, top - 5.5, side > 0 ? 'starboard' : 'port'), 1.6, 9, paint.warm, 1.5, 0.3);
      patch(c, flat(s, side * (w - 5), top, 'down'), 8, 1.6, paint.warm, 1.5, 0.35);
    }
    if (!c.fine) continue;
    // Seats along both walls, with their backs to the hull.
    for (let s = 46; s < 186; s += 6.4) {
      if (s > DOOR[0] - 5 && s < DOOR[1] + 4) continue;
      kit.slab(c, s, s + 5.2, side * 23.2, 6, FLOOR + 3.6, FLOOR + 5.4, seat, { round: 0.7, bevel: 0.5 });
      kit.slab(c, s, s + 5.2, side * 26, 1.8, FLOOR + 5, FLOOR + 15, seat, { round: 0.6, bevel: 0.5 });
      c.b.box(at(s + 2.6), side * 25, FLOOR + 1.8, 0.8, 0.8, 3.6, paint.gap);
    }
    pipe(c, [[at(44), side * 21, CEILING - 2], [at(196), side * 21, CEILING - 2]], 0.7, paint.pale);
    for (const y2 of [12, 18]) patch(c, flat(118, side * y2, FLOOR, 'up'), 0.8, 136, paint.yellow);
  }
  // The door to the engine room.
  patch(c, flat(s0, 0, -4, 'fore'), 11, 24, paint.gap, 0.05, 0.3);
  patch(c, flat(s0, 0, 12, 'fore'), 30, 3, paint.warm, 1.5, 0.3);
  truck(c, 166);
}

/** The truck that she brings: six wheels, a blunt nose and a hoist. */
function truck(c: Ctx, s: number) {
  const z = FLOOR,
    shape = (w: number, pts: [number, number][]): Vec3[][] =>
      [-1, 1].map((k) => pts.map(([x, u]): Vec3 => [at(s + x), (k * w) / 2, z + u]));
  solid(c, shape(17, [[-19, 4], [15, 4], [19, 8], [18, 12], [8, 13], [-19, 13]]), sand);
  solid(c, shape(15, [[-6, 12.8], [9, 12.8], [5, 21], [-5, 21]]), sand);
  for (const side of sides) {
    for (const x of [-13, 0, 12]) joint(c, [at(s + x), side * 6.4, z + 4.6], [at(s + x), side * 10.6, z + 4.6], 4.6, paint.tar, paint.belt);
    c.b.box(at(s + 18.8), side * 5.6, z + 10, 0.8, 2.6, 1.6, paint.white, 2);
    c.b.quad([at(s + 6), side * 7.6, z + 14], [at(s - 4.2), side * 7.6, z + 14], [at(s - 4), side * 7.6, z + 19], [at(s + 4.4), side * 7.6, z + 19], paint.glass, 0.5);
  }
  c.b.quad([at(s + 8.9), -6.2, z + 13.6], [at(s + 8.9), 6.2, z + 13.6], [at(s + 5.7), 6.2, z + 20], [at(s + 5.7), -6.2, z + 20], paint.glass, 0.6);
}

/** Her lower jaw: the ramp, down on the ground. */
function ramp(c: Ctx) {
  const foot = [at(HINGE), -22.8] as const,
    tip = [at(239.6), GROUND + 0.9] as const;
  const long = Math.hypot(tip[0] - foot[0], tip[1] - foot[1]),
    dx = (tip[0] - foot[0]) / long,
    dz = (tip[1] - foot[1]) / long;
  const on = (d: number, y: number, up: number): Vec3 => [foot[0] + dx * d - dz * up, y, foot[1] + dz * d + dx * up];
  plate(c, [on(0, -28, -2), on(long - 1.4, -26.6, -2), on(long - 1.4, 26.6, -2), on(0, 28, -2)], [-dz, 0, dx], 2.4, paint.deck, { rim: paint.haze, bevel: 0.6 });
  // Its skin, which is the underside of her head when it is shut.
  plate(c, [on(2, -27.4, -2), on(2, 27.4, -2), on(long - 3, 26, -2), on(long - 3, -26, -2)], [dz, 0, -dx], 1, paint.belt, { bevel: 0.5 });
  const face = (d: number) => (a: number, u: number, lift: number) => on(d + u, -a, 0.4 + lift);
  hazard(c, face(long - 5), 50, 4, 12);
  patch(c, face(20), 0.9, 30, paint.yellow, coat(1), 0.1);
  if (c.fine) for (let d = 5; d < long - 9; d += 3.4) for (const y of sides) c.b.box(...on(d, y * 10.4, 0.6), 0.8, 14, 0.5, paint.shaded);
  for (const side of sides) {
    patch(c, moved(face(20), side * 20, 0), 0.9, 30, paint.yellow);
    // The rams that let it down.
    const top: Vec3 = [at(214), side * 26, 3],
      end = on(24, side * 24.4, 0.6),
      knee: Vec3 = [(top[0] + end[0]) / 2, (top[1] + end[1]) / 2, (top[2] + end[2]) / 2];
    pipe(c, [top, knee], 1.7, paint.shaded);
    pipe(c, [knee, end], 1, paint.white);
    joint(c, [end[0], end[1] - 1.6, end[2]], [end[0], end[1] + 1.6, end[2]], 1.9, paint.belt);
  }
}

/** Two glass eyes that bulge out of her head, and lean out and down so that each pilot sees the ground on one side. */
const EYE = { s: 203, y: 20, z: 31.4 };
function eyes(c: Ctx) {
  for (const side of sides) {
    const b = new HullBuilder(),
      k: Ctx = { ...c, b };
    const ring = (w: number, l: number, cut: number, z: number, x = 0): Vec3[] => octagon(l, w, cut).map(([dx, dy]) => [x + dx, dy, z]);
    solid(k, [ring(27, 33, 8, -16), ring(27, 33, 8, -0.4), ring(30, 36, 9, 0.8), ring(30, 36, 9, 2.8), ring(28, 34, 8.4, 3.6)], (j) => (j === 2 ? paint.pale : j === 0 ? paint.shaded : paint.haze), { ends: [false, true] });
    // Glass all round in two rows, except at her back where the seat and the hatch are.
    const rings = [ring(27, 33, 8, 3.6), ring(24.6, 30, 7.2, 10.4, -0.5), ring(17, 20, 5, 16.2, -1.6)];
    solid(k, rings, (_, i) => (i === 5 ? paint.haze : paint.glass), { ends: [false, false], glow: (j, i) => (i === 5 ? 0 : (i === 1 ? 0.42 : 0.3) - 0.06 * j) });
    solid(k, [ring(18.6, 21.6, 5.5, 15.9, -1.6), ring(18.6, 21.6, 5.5, 17, -1.6), ring(13, 15.6, 3.8, 18.4, -1.6)], paint.haze, { ends: [false, true] });
    for (let j = 0; j < 2; j++)
      for (let i = 0; i < 8; i++) {
        if (c.fine) pipe(k, [rings[j][i], rings[j + 1][i]], 0.7, paint.shaded, 6);
        if (c.fine && !j && i !== 5) pipe(k, [rings[1][i], rings[1][(i + 1) % 8]], 0.5, paint.shaded, 5);
      }
    if (c.fine) {
      patch(k, flat(104.2, 0, 7, 'aft'), 8, 6, paint.gap, coat(1), 0.2);
      // A lamp on the roof of the eye, that turns with the head of whoever sits below it.
      kit.spin(k, 120, 0, 18.3, [[2.6, 0], [2.6, 1.4], [1.6, 2.2], [0, 2.4]], paint.pale, { seg: 12 });
    }
    const place = new Matrix4()
      .makeTranslation(at(EYE.s), side * EYE.y, EYE.z)
      .multiply(new Matrix4().makeRotationX(-side * 0.2))
      .multiply(new Matrix4().makeRotationY(0.17));
    c.b.graft(b, place);
  }
  // The brow behind them carries the mast.
  const brow = (z: number, s0: number, s1: number, w: number): Vec3[] => [
    [at(s1), -w, z],
    [at(s1), w, z],
    [at(s0), w, z],
    [at(s0), -w, z],
  ];
  solid(c, [brow(26, 180, 212, 7), brow(36, 181, 204, 5), brow(38, 183, 202, 3.6)], paint.haze, { ends: [false, true] });
  kit.tube(c, [at(187), 0, 37], [at(182), 0, 58], 0.9, paint.shaded, { r2: 0.4, seg: 6 });
  c.b.box(at(182), 0, 58.6, 1.6, 1.6, 1.6, paint.alarm, 2.4);
  if (c.fine) for (const [z, w] of [[47, 6], [53, 4]]) kit.tube(c, [at(184.6), -w, z], [at(184.6), w, z], 0.35, paint.shaded, { seg: 5 });
}

/** One of her engines: an eight-sided pod on a bearing, that swings from behind her to below her. Built with its bell to the stern. */
function pod(c: Ctx, side: number) {
  const ring = (r: number, x: number, cut = r * 0.58): Vec3[] => octagon(2 * r, 2 * r, cut).map(([y, z]) => [x, y, z]);
  solid(c, [ring(10.6, -17), ring(13.4, -12), ring(13.4, 12), ring(10.4, 19)], (j) => (j === 0 ? paint.shaded : paint.haze), { ends: [true, false], cap: paint.gap });
  // A belt of armor where the bearing takes hold, and slots that let the heat out.
  solid(c, [ring(13.3, -5.6), ring(14.5, -4.4), ring(14.5, 5.4), ring(13.3, 6.6)], paint.pale, { ends: [false, false] });
  rim(c, ring(10.4, 19), ring(8.6, 19), [1, 0, 0], paint.pale);
  solid(inside(c), [ring(8.6, 19), ring(8.2, 13)], paint.gap, { ends: [false, false] });
  const cold = ring(8.2, 13);
  c.b.patch([[...cold, cold[0]], [...cold, cold[0]].map((): Vec3 => [13, 0, 0])], paint.tar);
  // The cooler behind its bars: a hot hub, and blades that take the heat away.
  joint(c, [13, 0, 0], [17.4, 0, 0], 3, paint.shaded, paint.belt);
  if (c.fine)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        arm = (r: number, d: number, x: number): Vec3 => [x, r * Math.cos(a) - d * Math.sin(a), r * Math.sin(a) + d * Math.cos(a)];
      c.b.quad(arm(2.8, -0.9, 14), arm(8.2, -1.4, 14), arm(8.2, 1.4, 17), arm(2.8, 0.9, 17), i % 2 ? paint.shaded : paint.belt);
      c.b.quad(arm(3, -0.5, 13.3), arm(7.6, -0.5, 13.3), arm(7.6, 0.5, 13.3), arm(3, 0.5, 13.3), paint.ember, 0.7);
    }
  if (c.fine)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      for (const x of [-10.2, -8]) {
        const spot = (u: number, d: number): Vec3 => [x + d, 13.5 * Math.cos(a) - u * Math.sin(a), 13.5 * Math.sin(a) + u * Math.cos(a)];
        facing(c, [x, 0, 0], [spot(-3.8, 0), spot(3.8, 0), spot(3.8, 1.1), spot(-3.8, 1.1)], paint.gap, coat(1));
      }
    }
  joint(c, [0, -side * 18.4, 0], [0, -side * 14, 0], 8.4, paint.shaded);
  if (c.fine)
    for (const [turn, hex] of [[1, paint.pale], [-1, paint.haze]] as const) {
      // Lids over what has to be reached with a spanner.
      const a = (side > 0 ? 0 : Math.PI) + (turn * Math.PI) / 4,
        [y, z] = [Math.cos(a), Math.sin(a)];
      raised(c, (p, q, l) => [9.4 - p, (13.4 + l) * y - q * z, (13.4 + l) * z + q * y], 3.6, 7, 0.5, hex, { bevel: 0.3, rim: paint.shaded });
    }
  c.b.box(8.6, side * 13.9, 0, 2.2, 1.6, 2.2, side > 0 ? paint.port : paint.starboard, 2.4);
  // Her number of yards to keep away, on the outside.
  hazard(c, (a, u, l) => [-side * a, side * (14.5 + l), u], 9.4, 3, 4);
  bell(c, 0, 0, 10.4, { mouth: 84, root: 105 });
}
const pods: [s: number, turn: number][] = [
  [180, 1.12],
  [44, 1.12],
];
const POD = { y: 69, z: 15 };
function engines(c: Ctx) {
  for (const [s, turn] of pods)
    for (const side of sides) {
      member(c, [at(s), side * 30, 7], [at(s), side * 52, POD.z], [26, 15], [15, 11], paint.haze, { cut: 0.28 });
      swung(c, [at(s), side * POD.y, POD.z], turn, (k) => pod(k, side));
      if (c.fine) pipe(c, [[at(s - 9), side * 34, 15], [at(s - 7), side * 44, 20], [at(s - 4), side * 52, 21]], 1, paint.gap);
    }
}

/** A foot with three toes and a web between them, so that she stands on mud as she stands on a deck. */
function foot(c: Ctx, s: number, y: number, side: number, size: number) {
  const splay = side * 0.2;
  const spot = (a: number, d: number, up: number): Vec3 => [
    at(s) + d * Math.cos(a + splay) * size,
    y + d * Math.sin(a + splay) * size,
    GROUND + up,
  ];
  // The web is a thin apron, and the toes lie on it.
  plate(c, [spot(-1.7, 6, 0.3), spot(-0.62, 15.4, 0.3), spot(-0.3, 14.2, 0.3), spot(0.3, 14.2, 0.3), spot(0.62, 15.4, 0.3), spot(1.7, 6, 0.3)], [0, 0, 1], 1.1, paint.belt, { bevel: 0.3 });
  for (const a of [-0.6, 0, 0.6]) {
    const toe = (d: number, w: number, up: number): Vec3[] => [
      [d, -w, 0],
      [d, w, 0],
      [d, w * 0.66, up],
      [d, -w * 0.66, up],
    ].map(([u, v, z]): Vec3 => {
      const [p, q] = [u * Math.cos(a + splay) - v * Math.sin(a + splay), u * Math.sin(a + splay) + v * Math.cos(a + splay)];
      return [at(s) + p * size, y + q * size, GROUND + z];
    });
    solid(c, [toe(2, 2.6, 4.4), toe(13, 2, 2.8), toe(17, 2.5, 2.4), toe(18.6, 1.6, 1.4)], (j) => (j > 0 ? paint.shaded : paint.haze), { ends: [false, true] });
  }
  const heel = Array.from({ length: 8 }, (_, i) => spot(((i + 0.5) * Math.PI) / 4, 7, 0));
  plate(c, heel, [0, 0, 1], 4.6, paint.haze, { bevel: 1.2 });
}
/** A leg as a frog has it: out to the knee, back to the ankle, and a long foot. */
function leg(c: Ctx, hip: Vec3, knee: Vec3, ankle: Vec3, size: number) {
  const side = Math.sign(hip[1]);
  const shift = (p: Vec3, d: number): Vec3 => [p[0], p[1] + d, p[2]];
  joint(c, shift(hip, -side * 3), shift(hip, side * 5), 7 * size, paint.shaded);
  member(c, shift(hip, side * 4), knee, [8 * size, 12 * size], [6.4 * size, 9 * size], paint.haze, { cut: 0.26 });
  joint(c, shift(knee, -5.4 * size), shift(knee, 5.4 * size), 5.8 * size, paint.belt);
  member(c, knee, ankle, [7 * size, 9.4 * size], [4.8 * size, 6 * size], paint.pale, { cut: 0.26 });
  // The ram that kicks: from under the thigh to the middle of the shin.
  const on = (a: Vec3, b: Vec3, t: number, up: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t + up];
  const from = on(hip, knee, 0.34, -6 * size),
    to = on(knee, ankle, 0.66, 0),
    half = on(from, to, 0.55, 0);
  pipe(c, [from, half], 1.9 * size, paint.shaded);
  pipe(c, [half, to], 1.15 * size, paint.white);
  joint(c, shift(ankle, -3.6 * size), shift(ankle, 3.6 * size), 3.8 * size, paint.belt);
  kit.tube(c, ankle, [ankle[0], ankle[1], GROUND + 2], 2.6 * size, paint.shaded, { r2: 3.4 * size, seg: c.fine ? 12 : 6 });
  foot(c, ankle[0] + 120, ankle[1], side, size);
}
function legs(c: Ctx) {
  for (const side of sides) {
    leg(c, [at(64), side * 35, -7], [at(98), side * 57, 3], [at(68), side * 60, -35], 1.42);
    leg(c, [at(158), side * 35, -8], [at(136), side * 52, -12], [at(150), side * 57, -37], 1.02);
  }
}

/** Two bells in a block of armor. */
function stern(c: Ctx) {
  const ring = (w: number, h: number, s: number): Vec3[] => octagon(w, h, 11).map(([y, z]) => [at(s), y, 4 + z]);
  solid(c, [ring(62, 42, 30), ring(62, 42, 8), ring(58, 38, 5)], (j) => (j ? paint.shaded : paint.haze), { ends: [false, false] });
  rim(c, ring(58, 38, 5), ring(54, 34, 5), [-1, 0, 0], paint.pale);
  solid(inside(c), [ring(54, 34, 5), ring(52, 32, 22)], paint.gap, { ends: [false, false] });
  facing(c, [at(40), 0, 4], [[at(22), -26, -12], [at(22), 26, -12], [at(22), 26, 20], [at(22), -26, 20]], paint.tar);
  for (const side of sides) {
    // Louvres on the block, a lamp at each corner, and a stay between the bells.
    raised(c, flat(19, side * 31, 4, side > 0 ? 'port' : 'starboard'), 17, 15, 0.9, paint.shaded, { bevel: 0.5 });
    if (c.fine) for (let i = -2; i <= 2; i++) patch(c, flat(19, side * 31, 4 + i * 2.8, side > 0 ? 'port' : 'starboard'), 14, 1.1, paint.gap, coat(1), 1);
    c.b.box(at(5.4), side * 21, 23.4, 1.6, 3, 1.4, paint.alarm, 2);
  }
  raised(c, flat(19, 0, 25, 'up'), 34, 15, 0.9, paint.shaded, { bevel: 0.5 });
  c.b.box(at(12), 0, 4, 20, 1.4, 31, paint.belt);
  for (const y of [-13.4, 13.4]) bell(c, y, 4, 11.6, { root: 24 });
}

/** Along her back: the spine that she hangs by, two radiators, a hatch and her number. */
function back(c: Ctx, hull: Hull, number: string) {
  const top = 32;
  const spine = (z: number, s0: number, s1: number, w: number): Vec3[] => [
    [at(s1), -w, z],
    [at(s1), w, z],
    [at(s0), w, z],
    [at(s0), -w, z],
  ];
  solid(c, [spine(top - 1, 40, 124, 5), spine(top + 5, 42, 120, 4), spine(top + 6, 44, 118, 3)], paint.haze, { ends: [false, true] });
  for (const s of [56, 82, 108]) {
    joint(c, [at(s), -1.6, top + 7.6], [at(s), 1.6, top + 7.6], 3, paint.yellow, paint.gap);
  }
  for (const side of sides) {
    const root: [Vec3, Vec3] = [[at(118), side * 6, top + 1.6], [at(44), side * 6, top + 1.6]],
      tip: [Vec3, Vec3] = [[at(112), side * 24, top + 3.4], [at(50), side * 24, top + 3.4]];
    // The order of its corners says which face is up.
    radiator(c, side < 0 ? [root[0], tip[0], tip[1], root[1]] : [root[1], tip[1], tip[0], root[0]], 1, 9);
  }
  collar(c, hull.deck(139, 0), 7);
  figures(c, number, 20, hull.deck(166, 0));
}

function belly(c: Ctx, hull: Hull, number: string) {
  // The rails that she slides home on, and a hatch between them for a sling.
  for (const side of sides) raised(c, hull.keel(118, side * 19), 5, 150, 1.6, paint.shaded, { bevel: 0.8 });
  raised(c, hull.keel(112), 26, 34, 1, paint.haze, { bevel: 0.6 });
  patch(c, hull.keel(112), 0.7, 32, paint.gap, coat(1), 1.05);
  for (const side of sides) hazard(c, turned(moved(hull.keel(112), side * 10.4, 0), 1), 30, 2.4, 9, 1.05);
  figures(c, number, 18, hull.keel(72));
  for (const side of sides) for (const s of [46, 186]) patch(c, hull.keel(s, side * 9), 5, 3, paint.white, 2, 0.3);
  radar(c, hull.keel(160), 16);
  if (!c.fine) return;
  for (const side of sides) for (const s of [54, 90, 142, 178]) raised(c, hull.on(0, side, s), 15, 9, 0.7, paint.shaded, { bevel: 0.4 });
}

function flanks(c: Ctx, hull: Hull, number: string) {
  for (const side of sides) {
    // The door, slid back, and the gun in it.
    raised(c, hull.on(1, side, 92.4), 22, 25, 1.8, paint.haze, { bevel: 0.7 });
    patch(c, hull.on(1, side, 92.4, 0.68), 9, 6, paint.glass, 0.5, 1.9);
    raised(c, hull.on(1, side, 104, 0.96), 46, 1.6, 2.2, paint.shaded);
    hazard(c, hull.on(1, side, 116, -0.03), 22, 1.8, 11, 0.25);
    const s = 121;
    kit.tube(c, [at(s), side * 34, -10], [at(s), side * 34, -1], 1, paint.shaded, { seg: 8 });
    c.b.box(at(s), side * 35, 0.4, 3.2, 7, 3.2, paint.belt);
    for (const d of [-1.2, 1.2]) kit.tube(c, [at(s + d), side * 38, 0.6], [at(s + d), side * 54, 0.6], 0.7, paint.gap, { seg: c.fine ? 8 : 4 });
    figures(c, number, 13.5, hull.on(1, side, 148, 0.66));
    star(c, 7.4, hull.on(2, side, 66, 0.5));
    lettering(c, 'MARINES', 8.6, hull.on(2, side, 118, 0.5), paint.gap);
    // Thrusters at her four corners, and a radar on each cheek.
    thrusters(c, hull.on(2, side, 30, 0.5), 5);
    radar(c, hull.on(1, side, 208, 0.52), 13, 12);
  }
  // Her lip, and a lamp under each eye.
  hazard(c, flat(LIP, 0, 7, 'fore'), 46, 3.4, 13, 0.12);
  radar(c, hull.deck(226), 13, 12);
  for (const side of sides) {
    raised(c, hull.deck(227, side * 17), 11, 6, 1.2, paint.shaded, { bevel: 0.5 });
    patch(c, hull.deck(227, side * 17), 8.6, 3.8, paint.white, 2, 1.3);
  }
}

function build(c: Ctx, number: string) {
  const hull = body(c);
  hold(c);
  ramp(c);
  eyes(c);
  engines(c);
  legs(c);
  stern(c);
  back(c, hull, number);
  belly(c, hull, number);
  flanks(c, hull, number);
}

/**
 * One on a deck or in an alcove, with few triangles: her feet at a height, and so many
 * units long. Folded she has her engines behind her and close to her sides, and her
 * legs drawn in. With `c.fine` she has a bit more, for a ship that is looked at up close.
 */
export function parkedMudskipper(c: Ctx, s: number, y: number, z: number, long: number, folded: boolean, level: Level = c.fine ? 2 : 1) {
  const b = new HullBuilder(),
    k = long / 240;
  small({ ...c, b, fine: false }, folded, level);
  c.b.graft(b, new Matrix4().makeScale(k, k, k).setPosition(at(s), y, z));
}
/** How much of a small one is drawn: 0 is for the air, 1 for the harbor and 2 for a close look. */
type Level = 0 | 1 | 2;
/** The same in units of her own, with her feet at 0. */
function small(c: Ctx, folded: boolean, level: Level) {
  const up = folded ? 32 : -GROUND,
    fine = level === 2,
    z = (v: number) => v + up;
  const box = (rings: Vec3[][], hex: number | ((j: number, i: number) => number), glow?: (j: number, i: number) => number) =>
    solid(c, rings, hex, { ends: [false, false], glow });
  const face = (p: Vec3, q: Vec3, r: Vec3, s: Vec3, hex: number, glow = 0) => facing(c, [0, 0, z(0)], [p, q, r, s], hex, glow);
  // Her body: eight plates round, in three lengths, with both ends shut.
  const shape = (s: number, pts: [number, number][]): Vec3[] => [...pts.map(([y, w]): Vec3 => [at(s), y, z(w)]), ...[...pts].reverse().map(([y, w]): Vec3 => [at(s), -y, z(w)])];
  const ring = (i: number, s = frames[i][0]) => shape(s, frames[i].slice(1) as [number, number][]);
  const body = [ring(0, 6), ring(1), ring(3), ring(4)];
  box(body, (j, i) => (i === 0 || i === 6 || i === 7 ? paint.belt : j === 2 && i === 3 ? paint.pale : paint.haze));
  for (const [r, hex] of [
    [body[0], paint.tar],
    [body[3], paint.yellow],
  ] as const) {
    face(r[0], r[1], r[6], r[7], hex);
    face(r[1], r[2], r[5], r[6], hex);
    face(r[2], r[3], r[4], r[5], hex);
  }
  for (const side of sides) {
    const eye = (w: number, l: number, h: number, x: number): Vec3[] => [
      [at(203 + x + l), side * 20 - w, z(h)],
      [at(203 + x + l), side * 20 + w, z(h)],
      [at(203 + x - l), side * 20 + w, z(h)],
      [at(203 + x - l), side * 20 - w, z(h)],
    ];
    const [low, high] = [eye(13, 16, 27, 0), eye(8, 9, 48, -2)];
    box(fine ? [low, eye(13, 16, 33, 0), high] : [low, high], (j, i) => (i === 2 || (fine && !j) ? paint.haze : paint.glass), (j, i) => (i === 2 || (fine && !j) ? 0 : 0.4));
    face(high[0], high[1], high[2], high[3], paint.haze);
    for (const [s] of pods) {
      const n = fine ? 8 : level ? 6 : 5,
        out = side * (folded ? 52 : POD.y),
        turn = folded ? 0 : 1.12;
      const round = (r: number, x: number, m = n): Vec3[] => Array.from({ length: m }, (_, i) => [x, r * Math.cos(((i + 0.5) * 2 * Math.PI) / m), r * Math.sin(((i + 0.5) * 2 * Math.PI) / m)]);
      swung(c, [at(s), out, z(POD.z)], turn, (p) => {
        const k = (rings: Vec3[][], hex: number) => solid(p, rings, hex, { ends: [false, false] });
        k(fine ? [round(11, -16), round(14.6, -11), round(14.6, 11), round(10.4, 19)] : [round(13.6, -15), round(13.6, 16)], paint.haze);
        const bell = fine ? 8 : 4;
        k([round(10.6, -35, bell), round(6, -13, bell)], paint.belt);
        // The cooler at the other end.
        const cold = round(fine ? 10.4 : 13.6, fine ? 19 : 16);
        for (let i = 1; i + 1 < n; i += 2) p.b.quad(cold[0], cold[i], cold[i + 1], cold[(i + 2) % n], paint.gap);
        patch(p, (a, u, l) => [u, side * (14 + l), a * side], 6, 6, side > 0 ? paint.port : paint.starboard, 1.8, 0.4);
      });
      if (!folded && level) solid(c, [[at(s), side * 34], [at(s), side * 56]].map(([x, y]): Vec3[] => [[x + 10, y, z(6)], [x + 10, y, z(17)], [x - 10, y, z(17)], [x - 10, y, z(6)]]), paint.pale, { ends: [false, false] });
    }
    // Her legs, out on the ground or drawn in.
    for (const [s, r, lean] of [
      [84, 1, 15],
      [146, 0.8, -10],
    ]) {
      const fy = side * (folded ? 30 : 58),
        ky = side * (folded ? 31 : 55),
        knee: Vec3 = [at(s + lean), ky, z(folded ? -16 : 1)],
        sole = [at(s - 15 * r), at(s + 13 * r)];
      const bar = (a: Vec3, b: Vec3, t: number) => solid(c, [a, b].map(([x, y, h]): Vec3[] => [[x + t, y - t, h], [x + t, y + t, h], [x - t, y + t, h], [x - t, y - t, h]]), paint.pale, { ends: [false, false] });
      if (!folded && level) solid(c, [[at(s - lean * 1.2), side * 33, z(-6)] as Vec3, knee].map(([x, y, h]): Vec3[] => [[x, y - 5, h - 5], [x, y + 5, h - 5], [x, y + 5, h + 5], [x, y - 5, h + 5]]), paint.shaded, { ends: [false, false] });
      if (!folded || level) bar([at(s - 8 * r), fy, 2], knee, 3.4 * r);
      const toes = (h: number): [Vec3, Vec3, Vec3, Vec3] => [[sole[0], fy - 5, h], [sole[0], fy + 5, h], [sole[1], fy + 10 * r, h], [sole[1], fy - 10 * r, h]];
      c.b.quad(...toes(level ? 3 : 0.5), paint.shaded);
      if (level) solid(c, [toes(0), toes(3)], paint.shaded, { ends: [true, false] });
    }
    // Her back: two radiators, the spine between them, and her number as a white bar that nobody can read from there.
    patch(c, flat(80, side * 15, z(32), 'up'), 17, 64, paint.panel, coat(1), 0.6);
  }
  patch(c, flat(80, 0, z(32), 'up'), 6, 74, paint.yellow, coat(1), 0.7);
  if (!fine) return patch(c, flat(150, 0, z(32), 'up'), 30, 14, paint.white, coat(1), 0.6);
  figures({ ...c, fine: false }, '07', 24, (a, u, l) => [at(150 + u), -a, z(32.4) + 2 * l]);
  for (const side of sides) star(c, 9, (a, u, l) => [at(112) - side * a, side * (36.3 + 2 * l), z(3) + u]);
}

/** In the air, in metres about the spot that she stands on. */
function far(): BufferGeometry {
  const b = new HullBuilder(),
    whole = new HullBuilder(),
    k = 46 / 240;
  small({ ...kit.quality('flight'), b: whole, paint: paint.haze, racks: 0 }, false, 0);
  b.graft(whole, new Matrix4().makeScale(k, k, k));
  b.patch(lamp(-4, 0, 15.6, 0.7), paint.alarm, blink(0.5));
  b.patch(lamp(11.5, 16.4, 12, 0.6), paint.port, 2);
  b.patch(lamp(11.5, -16.4, 12, 0.6), paint.starboard, 2);
  b.patch(lamp(21, 0, 11.2, 0.7), paint.white, 2.4);
  return b.geometry();
}

export const mudskipper: SpaceHull = { build, far, collars: [] };
