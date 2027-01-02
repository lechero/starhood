import { Matrix4 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { spaceNavy, sternName } from '../../../lib/world/space-navy';
import { HullBuilder } from '../../aurora/mesh';
import * as kit from '../../classes/kit';
import {
  at,
  bridge,
  coat,
  figures,
  flat,
  house,
  lettering,
  mounted,
  moved,
  paint,
  patch,
  raised,
  sides,
  star,
  type Ctx,
  type Frame,
  type Hull,
} from '../kit';
import type { Collar, SpaceHull } from '../types';
import { parkedMudskipper } from './mudskipper';
import { bell, facing, hazard, inside, octagon, pipe, plate, plateHull, rim, solid } from './mudskipper-parts';
import { topside, TRACK } from './tarawa-ii-deck';
import { anchor, cooler, door, eye, gun, jets, sleeper } from './tarawa-ii-parts';

// The assault ship, Flight II: docs/navy/tarawa-ii.md. A block of flats with engines.
// Six alcoves in each of her sides, each for one Mudskipper, and a dock between her
// drives. She carries twelve of them, and twelve can be counted: for every one on the
// deck or in the dock there is an alcove with nobody at home. A unit is 2.67 metres.

/** How long a lander is beside her. */
const LANDER = (spaceNavy.mudskipper.metres / spaceNavy['tarawa-ii'].metres) * 240;
/** Heights: the underside, the chine, the floor and the ceiling of the alcoves, and the knuckle below the windows. */
const KEEL = -26,
  CHINE = -15.4,
  SILL = -12.4,
  HEAD = -1.8,
  KNUCKLE = 2.6;
/** The middle of each alcove, from the stern, how wide it is, and how deep. */
const alcoves = [78, 98.6, 119.2, 139.8, 160.4, 181],
  PITCH = 20.6,
  WIDE = 18,
  DEEP = 11.4;
/** Who is out, counted from the stern. Three of the four are on the deck and one is in the dock. */
const away = { port: [1, 4], starboard: [2, 3] };
/** The dock: its gate, how far in it goes, its half beam, its floor and its ceiling. */
const GATE = 24,
  HALL = 64,
  DOCK = { w: 12, floor: -14, top: 2 };
/** The hatches in her belly: the middle of each pair, and which of them are open. */
const hatches = [74, 92, 110, 128, 146],
  HATCH = { long: 15, wide: 13, y: 8.3 };
const open: [pair: number, side: number][] = [
  [1, 1],
  [3, -1],
  [4, 1],
];

// ---- The hull --------------------------------------------------------------

/** Her side at a station, with the alcoves let in between the chine and the knuckle. */
type Spot = [y: number, z: number];
const section = (s: number, keel: Spot, chine: Spot, knuckle: Spot, top: Spot): Frame => {
  const on = (z: number): Spot => {
    const t = (z - CHINE) / (KNUCKLE - CHINE);
    return [chine[0] + (knuckle[0] - chine[0]) * t, chine[1] + (knuckle[1] - chine[1]) * t];
  };
  return [s, keel, chine, on(SILL), on(HEAD), knuckle, top];
};
const frames: Frame[] = [
  section(GATE, [17, KEEL], [30.4, CHINE], [32, KNUCKLE], [29.6, TRACK]),
  section(198, [17, KEEL], [30.4, CHINE], [32, KNUCKLE], [29.6, TRACK]),
  section(214, [10.6, -21], [20.6, -12], [25.8, KNUCKLE + 0.2], [26, TRACK]),
  section(228, [3.6, -13.4], [9.4, -7], [14.4, 3.4], [17, TRACK]),
  section(237.4, [0.5, -4.6], [0.9, -2], [1.5, 4.6], [3.4, TRACK]),
];
/** Her faces, counted from the keel: the lower flank, the sill, the alcoves, their heads, and the wall with the windows. */
const [FLANK, FOOT, ROW, LINTEL, WALL] = [0, 1, 2, 3, 4];

const mouths = alcoves.map((s): Spot => [s - WIDE / 2, s + WIDE / 2]),
  pits = [...new Set(open.map(([i]) => i))].map((i): Spot => [hatches[i] - HATCH.long / 2, hatches[i] + HATCH.long / 2]);
const within = (rooms: Spot[], s: number) => rooms.some(([a, b]) => s > a && s < b);
function body(c: Ctx): Hull {
  return plateHull(
    c,
    frames,
    (face, s) => {
      if ((face === ROW && within(mouths, s)) || (face === 'keel' && within(pits, s))) return -1;
      if (face === 'keel' || face === FLANK) return paint.belt;
      return face === 'deck' ? paint.deck : paint.haze;
    },
    { bevel: 0.45, marks: [...mouths, ...pits].flat(), ends: [-1, paint.pale] },
  );
}

/** The four walls, the floor and the ceiling of a room, each looking at its middle. A side that is left out is open. */
type Walls = Partial<Record<'floor' | 'ceiling' | 'back' | 'ends', [hex: number, glow: number]>>;
function room(c: Ctx, s: Spot, y: Spot, z: Spot, walls: Walls, mouth: Spot = [y[0], y[0]]) {
  // The mouth is at the first of the two y, which may lean: one for the floor and one for the ceiling.
  const middle = [at((s[0] + s[1]) / 2), (y[0] + y[1]) / 2, (z[0] + z[1]) / 2];
  const wall = (corners: [Vec3, Vec3, Vec3, Vec3], [hex, glow]: [number, number]) => {
    const mid = [0, 1, 2].map((k) => corners.reduce((sum, p) => sum + p[k] / 4, 0));
    facing(c, mid.map((v, k) => 2 * v - middle[k]) as Vec3, corners, hex, glow);
  };
  const [a, b] = [at(s[0]), at(s[1])],
    [f, h] = mouth;
  const { floor, ceiling, back, ends } = walls;
  if (floor) wall([[a, f, z[0]], [b, f, z[0]], [b, y[1], z[0]], [a, y[1], z[0]]], floor);
  if (ceiling) wall([[a, h, z[1]], [b, h, z[1]], [b, y[1], z[1]], [a, y[1], z[1]]], ceiling);
  if (ends) for (const x of [a, b]) wall([[x, f, z[0]], [x, h, z[1]], [x, y[1], z[1]], [x, y[1], z[0]]], ends);
  if (back) wall([[a, y[1], z[0]], [b, y[1], z[0]], [b, y[1], z[1]], [a, y[1], z[1]]], back);
}

// ---- The sides ---------------------------------------------------------------

/** One of the alcoves: a lit room with two arms that hold a lander by the eyes on her back, and swing her out. */
function alcove(c: Ctx, hull: Hull, s: number, side: number, number: number, home: boolean) {
  const [, , lo, hi] = hull.frame(s),
    back = lo[0] - DEEP,
    [s0, s1] = [s - WIDE / 2, s + WIDE / 2];
  room(
    c,
    [s0, s1],
    [side * lo[0], side * back],
    [SILL, HEAD],
    { floor: [paint.deck, 0.16], ceiling: [paint.belt, 0.14], back: [paint.shaded, 0.34], ends: [paint.belt, 0.2] },
    [side * lo[0], side * hi[0]],
  );
  // Lamps in the ceiling along the mouth and the back, and down both ends.
  for (const y of c.fine ? [lo[0] - 1.4, back + 1] : []) c.b.box(at(s), side * y, HEAD - 0.3, WIDE - 2, 0.55, 0.35, paint.warm, 1.6);
  for (const [x, way] of [
    [s0, 'fore'],
    [s1, 'aft'],
  ] as const)
    patch(c, flat(x, side * (lo[0] - 1.6), (SILL + HEAD) / 2, way), 0.7, 7, paint.warm, 1.35, 0.12);
  const rear = flat(s, side * back, (SILL + HEAD) / 2, side > 0 ? 'port' : 'starboard'),
    middle = side * (lo[0] - 5.9),
    hook = SILL + 1 + (32 + 41) * (LANDER / 240);
  for (const x of c.fine ? [-4.7, -0.95] : []) {
    c.b.box(at(s + x), middle, (hook + HEAD) / 2, 0.8, 0.8, HEAD - hook, paint.yellow);
    c.b.box(at(s + x), (middle + side * back) / 2, HEAD - 0.7, 1.1, Math.abs(middle - side * back), 1.1, paint.yellow);
  }
  if (home && c.fine) parkedMudskipper(c, s, middle, SILL + 1, LANDER, true);
  else if (home) sleeper(c, s, middle, SILL + 1, LANDER);
  else {
    // Nobody at home: her outline on the floor, and the door that the marines come through.
    for (const y of [-4.4, 4.4]) patch(c, flat(s, middle + y, SILL, 'up'), 0.5, WIDE - 3, paint.yellow);
    for (const x of [-7.5, 7.5]) patch(c, flat(s + x, middle, SILL, 'up'), 8.8, 0.5, paint.yellow);
    patch(c, moved(rear, 4.4, -1.4), 5, 7, paint.gap, coat(1), 0.1);
    patch(c, moved(rear, 4.4, 2.8), 5.6, 0.6, paint.warm, 1.6, 0.1);
    patch(c, moved(rear, -4, 0.6), 7, 2.4, paint.glass, 0.5, 0.1);
  }
  // Outside: a step to stand on, a sill in yellow and black, and the number over the door.
  hazard(c, hull.on(LINTEL, side, s, 0.16), WIDE, 0.9, c.fine ? 20 : 6);
  raised(c, hull.on(FOOT, side, s, 0.82), WIDE + 1, 0.7, 1.3, paint.pale, { bevel: 0.2, rim: paint.shaded });
  if (c.fine) figures(c, String(number), 2.5, hull.on(LINTEL, side, s - side * (WIDE / 2 - 3), 0.64));
}

/** The wall about the windows is dark, so that the lit ones can be counted in full sun. */
const FACADE = 0x4a535b;
/** The flats of eighteen hundred marines: a frame over each alcove, with three rows of windows in it. Not everybody is at home. */
function flats(c: Ctx, hull: Hull, s: number, side: number, n: number) {
  const place = hull.on(WALL, side, s, 0.47);
  raised(c, place, WIDE + 0.6, 7.6, 0.4, FACADE, { bevel: 0.2, rim: paint.pale });
  for (let row = 0; row < 3; row++) {
    const y = (row - 1) * 2.3;
    if (!c.fine) {
      patch(c, moved(place, 0, y), WIDE - 3, 0.8, paint.warm, 0.9, 0.5);
      continue;
    }
    for (let i = 0; i < 9; i++) {
      const dice = (i * 7 + row * 5 + n * 11 + (i * row * n) % 5) % 9,
        dark = dice > 5;
      patch(c, moved(place, (i - 4) * 1.95, y), 1.15, 1.05, dark ? paint.gap : dice === 2 ? paint.white : paint.warm, dark ? 0.02 : 1.25, 0.5);
    }
  }
}

function flanks(c: Ctx, hull: Hull, number: string) {
  for (const side of sides) {
    alcoves.forEach((s, i) => {
      // Even to port and odd to starboard, as doors have been on ships for five centuries.
      alcove(c, hull, s, side, 2 * (alcoves.length - i) - (side > 0 ? 0 : 1), !away[side > 0 ? 'port' : 'starboard'].includes(i));
      flats(c, hull, s, side, i + (side > 0 ? 0 : 3));
      // A radiator under each, folded flat against her and between ribs of armor.
      cooler(c, hull.on(FLANK, side, s, 0.52), PITCH - 2.4, 13);
    });
    for (let i = 0; i <= alcoves.length; i++) {
      const s = alcoves[0] + (i - 0.5) * PITCH;
      raised(c, hull.on(FLANK, side, s, 0.5), 1.9, 15.4, 1.9, paint.haze, { bevel: 0.45 });
      if (i && i < alcoves.length) raised(c, hull.on(ROW, side, s, 0.5), 1.3, 10.4, 0.7, paint.pale, { bevel: 0.3, rim: paint.shaded });
    }
    // Her number on both bows, and what lies about it.
    figures(c, number, 8, hull.on(WALL, side, 207, 0.48));
    anchor(c, hull.on(ROW, side, 222, 0.5), 8);
    jets(c, hull.on(WALL, side, 221.5, 0.5), 2.6);
    jets(c, hull.on(FLANK, side, 207, 0.5), 2.8);
    eye(c, hull.on(ROW, side, 210, 0.45), 8, 8);
    door(c, hull.on(ROW, side, 64.6, 0.5), 2.2);
    door(c, hull.on(ROW, side, 194, 0.5), 2.2);
    for (const s of [203, 219]) raised(c, hull.on(FLANK, side, s, 0.5), s > 210 ? 5 : 3, 8, 0.5, paint.shaded, { bevel: 0.3 });
  }
}

// ---- The stern ---------------------------------------------------------------

/** The hole in her stern: the dock between the drives, its gate let down, and the lander who leaves next. */
function dock(c: Ctx, number: string) {
  const { w, floor, top } = DOCK;
  // Her stern, round the hole.
  const stern = (y0: number, y1: number, z0: number, z1: number, y2 = y0, y3 = y1) =>
    facing(c, [at(GATE + 1), 0, 0], [[at(GATE), y0, z0], [at(GATE), y1, z0], [at(GATE), y3, z1], [at(GATE), y2, z1]], paint.haze);
  stern(-17, 17, KEEL, CHINE, -30, 30);
  stern(-30, 30, CHINE, floor);
  for (const side of sides) stern(side * w, side * 31, floor, top);
  stern(-31, 31, top, TRACK);
  // The hall behind it runs from the gate to where the trucks wait, and is open at this end.
  const s: Spot = [GATE, HALL];
  for (const side of sides) room(c, s, [0, side * w], [floor, top], { back: [paint.belt, 0.2] });
  room(c, s, [-w, w], [floor, top], { floor: [paint.deck, 0.18], ceiling: [paint.belt, 0.14] });
  facing(c, [at(HALL + 1), 0, 0], [[at(HALL), -w, floor], [at(HALL), w, floor], [at(HALL), w, top], [at(HALL), -w, top]], paint.shaded, 0.34);
  for (let i = 0; i < 4; i++) {
    const x = GATE + 4 + i * 10;
    c.b.box(at(x), 0, top - 0.25, 1, 2 * w - 4, 0.4, paint.warm, 1.7);
    for (const side of sides) c.b.box(at(x), side * (w - 0.2), -4, 0.8, 0.3, 9, paint.warm, 1.3);
  }
  const rear = flat(HALL, 0, -6, 'aft');
  patch(c, moved(rear, 0, 5.4), 17, 2.2, paint.glass, 0.6, 0.1);
  patch(c, moved(rear, 0, -2.6), 9, 9.6, paint.gap, 0.03, 0.1);
  for (const side of sides) {
    // A walk along each wall, and a frame about the gate.
    c.b.box(at((GATE + HALL) / 2), side * (w - 1), -7, HALL - GATE - 2, 2, 0.5, paint.haze);
    if (c.fine) pipe(c, [[at(GATE + 1), side * (w - 2), -5.6], [at(HALL - 1), side * (w - 2), -5.6]], 0.13, paint.yellow, 5);
    raised(c, flat(GATE, side * (w + 0.9), (floor + top) / 2, 'aft'), 1.8, top - floor + 1.8, 0.8, paint.pale, { bevel: 0.25, rim: paint.shaded });
    // Trucks in two rows, waiting for a lift.
    if (c.fine)
      for (const x of [50, 57]) {
        kit.slab(c, x, x + 4.6, side * 5.4, 2.6, floor + 0.5, floor + 1.9, 0x94845f, { round: 0.3 });
        kit.slab(c, x + 1, x + 3.2, side * 5.4, 2.1, floor + 1.8, floor + 3.1, 0x94845f, { round: 0.3 });
        c.b.box(at(x + 0.9), side * 5.4, floor + 2.5, 0.2, 1.7, 0.8, paint.glass, 0.7);
      }
  }
  hazard(c, flat(GATE, 0, top + 1.1, 'aft'), 2 * w + 3.6, 1.5, c.fine ? 18 : 8, 0.3);
  lettering(c, sternName(number, 'Kearsarge'), 3.3, flat(GATE, 0, 7.4, 'aft'));
  // The gate: the lower half of a door, let down to stand on.
  const tip: Vec3 = [at(5), 0, floor - 3],
    hinge: Vec3 = [at(GATE), 0, floor];
  const on = (t: number, y: number, up = 0): Vec3 => [hinge[0] + (tip[0] - hinge[0]) * t, y, hinge[2] + (tip[2] - hinge[2]) * t + up];
  plate(c, [on(0, -w, -1.3), on(0, w, -1.3), on(1, w - 0.6, -1.3), on(1, 0.6 - w, -1.3)], [0, 0, 1], 1.3, paint.deck, { rim: paint.haze, bevel: 0.25 });
  const face = (d: number) => (a: number, u: number, lift: number) => on((d - u) / 19, -a, lift);
  hazard(c, face(17.6), 22, 1.5, c.fine ? 14 : 7);
  for (const side of sides) {
    patch(c, moved(face(8), side * 7.4, 0), 0.6, 15, paint.yellow);
    pipe(c, [[at(GATE - 0.4), side * (w - 0.4), -3], on(0.62, side * (w - 0.9), 0.1)], 0.35, paint.white);
    patch(c, moved(flat(HALL - 20, side * 7.4, floor, 'up'), 0, 0), 0.6, 36, paint.yellow);
  }
  // She faces out, and has her legs down and her engines ready.
  const b = new HullBuilder();
  if (c.fine) parkedMudskipper({ ...c, b }, 120, 0, 0, LANDER, false);
  else sleeper({ ...c, b }, 120, 0, 1, LANDER);
  c.b.graft(b, new Matrix4().makeRotationZ(Math.PI).setPosition(at(GATE + 11), 0, floor));
}

/** One of the two blocks that push her: eight-sided armor with two bells in it, one above the other. */
const DRIVE = { y: 27, z: -6.6, w: 21, h: 37, fore: 50 };
function drive(c: Ctx, side: number) {
  const { y, z, w, h, fore } = DRIVE;
  const ring = (s: number, k: number, cut = 5.4, dy = 0): Vec3[] => octagon(w - 2 * k, h - 2 * k, cut).map(([a, b]): Vec3 => [at(s), side * (y + dy) + a, z + b]);
  solid(c, [ring(fore + 10, 4.6, 4, -4.4), ring(fore, 0), ring(9, 0), ring(6, 0.9, 5)], (j) => (j === 2 ? paint.shaded : paint.haze), { ends: [true, false] });
  rim(c, ring(6, 0.9, 5), ring(6, 2.1, 4.6), [-1, 0, 0], paint.pale);
  const bed = ring(22.8, 2.8, 4.4);
  solid(inside(c), [ring(6, 2.1, 4.6), bed], paint.gap, { ends: [false, false] });
  for (const [i, j, k, l] of [
    [0, 1, 6, 7],
    [1, 2, 5, 6],
    [2, 3, 4, 5],
  ])
    facing(c, [at(40), side * y, z], [bed[i], bed[j], bed[k], bed[l]], paint.tar);
  for (const up of [-8.6, 8.6]) bell(c, side * y, z + up, 7.7, { root: 20 });
  // A stay between the bells.
  if (c.fine) solid(c, [6.6, 23].map((s): Vec3[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [at(s), side * y + a * (w / 2 - 2.6), z + b * 0.5])), paint.belt);
  // Her outside: two plates of armor, a grille, the star, and thrusters above and below.
  const wall = flat(30, side * (y + w / 2), z, side > 0 ? 'port' : 'starboard'),
    aft = side; // On this wall the stern lies to the right from port and to the left from starboard.
  raised(c, moved(wall, -aft * 7, 0), 24, 22, 0.7, paint.haze, { bevel: 0.35, rim: paint.shaded });
  star(c, 6.6, moved((a, u, l) => wall(a, u, l + 0.7), -aft * 7, 0));
  raised(c, moved(wall, aft * 12.5, 0), 11, 22, 0.7, paint.shaded, { bevel: 0.35 });
  if (c.fine) for (let i = 0; i < 9; i++) patch(c, moved(wall, aft * 12.5, (i - 4) * 2.3), 9, 1, paint.gap, coat(1), 0.78);
  for (const up of [-1, 1]) jets(c, (a, u, l) => [at(14 + side * -a), side * (y + w / 2 - 2.7 + l * 0.707) - side * u * 0.707 * up, z + up * (h / 2 - 2.7 + l * 0.707) + u * 0.707], 2.6);
  for (const [u, hex] of [[1, side > 0 ? paint.port : paint.starboard], [-1, paint.white]] as const) c.b.box(at(6.4), side * (y + w / 2 - 1), z + u * 12, 0.7, 0.7, 0.7, hex, 2.4);
  // Top and bottom: a long plate each, and a lid that is lifted to reach the pumps.
  for (const way of ['up', 'down'] as const) {
    const z1 = z + (way === 'up' ? h / 2 : -h / 2);
    raised(c, flat(29, side * y, z1, way), 8.6, 34, 0.5, paint.shaded, { bevel: 0.3 });
    if (c.fine) for (const s of [18, 29, 40]) raised(c, flat(s, side * y, z1 + (way === 'up' ? 0.5 : -0.5), way), 6, 7.6, 0.4, paint.belt, { bevel: 0.25 });
  }
}

// ---- Below ---------------------------------------------------------------------

/** A pod for ten people or for eight tons of soup, with its nose down. */
function pod(c: Ctx, s: number, y: number, z: number) {
  const ring = (r: number, h: number): Vec3[] => Array.from({ length: 6 }, (_, i) => [at(s) + r * Math.cos((i * Math.PI) / 3), y + r * Math.sin((i * Math.PI) / 3), z - h]);
  solid(c, [ring(1.3, 0), ring(1.3, 3.2), ring(0.75, 4.3)], (j) => (j ? paint.ember : paint.white), { ends: [false, true] });
}
/** A pair of hatches, each shut or open. Behind an open one hang twelve pods. */
function hatch(c: Ctx, hull: Hull, pair: number) {
  const s = hatches[pair],
    { long, wide, y } = HATCH,
    pit = open.some(([i]) => i === pair);
  for (const side of sides) {
    const place = hull.keel(s, side * y),
      isOpen = open.some(([i, k]) => i === pair && k === side);
    if (pit) {
      // The belly round the hole that the row leaves.
      const fill = (y0: number, y1: number) =>
        facing(c, [at(s), 0, KEEL + 9], [[at(s - long / 2), y0, KEEL], [at(s + long / 2), y0, KEEL], [at(s + long / 2), y1, KEEL], [at(s - long / 2), y1, KEEL]], paint.belt);
      fill(side * (y + wide / 2), side * 17);
      fill(0, side * (isOpen ? y - wide / 2 : y + wide / 2));
    }
    if (!isOpen) {
      raised(c, place, wide, long, 0.7, paint.haze, { bevel: 0.35, rim: paint.shaded });
      patch(c, place, 0.35, long - 1, paint.gap, coat(1), 0.78);
      for (const e of sides) hazard(c, moved(place, 0, e * (long / 2 - 1.5)), wide - 2, 1, c.fine ? 10 : 3, 0.78);
      continue;
    }
    const [s0, s1] = [s - long / 2, s + long / 2],
      [y0, y1] = [side * y - wide / 2, side * y + wide / 2],
      deep = KEEL + 8;
    const wall = (corners: [Vec3, Vec3, Vec3, Vec3], hex: number, glow: number) => {
      const mid = corners.reduce((sum, p): Vec3 => [sum[0] + p[0] / 4, sum[1] + p[1] / 4, sum[2] + p[2] / 4], [0, 0, 0] as Vec3);
      facing(c, [2 * mid[0] - at(s), 2 * mid[1] - side * y, 2 * mid[2] - KEEL - 4], corners, hex, glow);
    };
    for (const x of [s0, s1]) wall([[at(x), y0, KEEL], [at(x), y1, KEEL], [at(x), y1, deep], [at(x), y0, deep]], paint.shaded, 0.2);
    for (const v of [y0, y1]) wall([[at(s0), v, KEEL], [at(s1), v, KEEL], [at(s1), v, deep], [at(s0), v, deep]], paint.shaded, 0.2);
    wall([[at(s0), y0, deep], [at(s1), y0, deep], [at(s1), y1, deep], [at(s0), y1, deep]], paint.belt, 0.3);
    for (const v of [y0, y1]) {
      c.b.box(at(s), v + Math.sign(side * y - v) * 0.3, KEEL + 1.6, long - 2, 0.35, 0.5, paint.warm, 1.6);
      // The two halves of the door hang open.
      c.b.box(at(s), v, KEEL - wide / 4, long, 0.5, wide / 2, paint.haze);
      hazard(c, flat(s, v + Math.sign(side * y - v) * 0.25, KEEL - wide / 2 + 0.8, side * y > v ? 'port' : 'starboard'), long - 1, 1, c.fine ? 12 : 5, 0.06);
    }
    if (c.fine) for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) pod(c, s0 + 2.4 + i * 3.4, y0 + 2.7 + j * 3.8, deep - 1);
    else patch(c, flat(s, side * y, deep - 3, 'down'), wide - 4, long - 4, paint.ember, coat(1));
  }
}
function belly(c: Ctx, hull: Hull, number: string) {
  hatches.forEach((_, i) => hatch(c, hull, i));
  for (const side of sides) raised(c, hull.keel(110, side * 16), 1.3, 166, 0.9, paint.shaded, { bevel: 0.3 });
  figures(c, number, 13, hull.keel(44));
  // Somebody has to see what falls: a room below her with windows all round.
  mounted(c, hull.keel(170), (k) => {
    const h = house(
      k,
      [
        { z: 0, s0: 109, s1: 131, w: 13, cut: 4 },
        { z: 2.4, s0: 110, s1: 130, w: 12, cut: 4 },
        { z: 2.6, s0: 109.4, s1: 130.6, w: 12.8, cut: 4.2 },
        { z: 6, s0: 111, s1: 129, w: 9.6, cut: 3.2 },
      ],
      paint.haze,
    );
    bridge(k, h, 2, 0.16, 0.84);
    kit.spin(k, 120, 0, 6, [[2.6, 0], [2.6, 0.9], [1.9, 2.1], [0, 2.6]], paint.white, { seg: c.fine ? 18 : 8 });
  });
  for (const s of [58, 188]) {
    raised(c, hull.keel(s), 5.4, 5.4, 0.7, paint.shaded, { bevel: 0.4 });
    mounted(c, moved(hull.keel(s), 0, 0), (k) => gun(k, 120, 0, 0.6, 1.35, s > 120 ? 1 : -1));
  }
  for (const side of sides) for (const s of [66, 156, 182]) patch(c, hull.keel(s, side * 11), 2.4, 1.5, paint.white, 2, 0.2);
  eye(c, hull.keel(203), 9);
}

function build(c: Ctx, number: string) {
  const hull = body(c);
  flanks(c, hull, number);
  dock(c, number);
  for (const side of sides) drive(c, side);
  belly(c, hull, number);
  topside(c, number, LANDER);
}

const collars: Collar[] = [64.6, 194].flatMap((s) => sides.map((side) => ({ s, y: side * 31.3, z: -7, out: side > 0 ? ('port' as const) : ('starboard' as const) })));

export const tarawaII: SpaceHull = { build, collars };
