import { Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { at, border, dashes, figures, flat, moved, paint, patch, ports, raised, stripe, thrusters, type Ctx, type Flat, type Place } from '../kit';
import { yellowjacket } from './yorktown-ii-craft';
import { array, beam, block, crew, eight, face, greatBell, hazard, lens, onWall, walls } from './yorktown-ii-parts';
import { drive, FLOOR, gates, hangar, tunnel, UNDER } from './yorktown-ii-plan';

// What lies between the two flight decks. `flank` is her port side, and the other side
// is the same rolled half a turn. The hangar has a floor above as well as below: those
// who fly from the lower deck stand on what the others call the ceiling.

// The bow: her side leans out to each deck, as the bow of a carrier does at sea, and
// so it meets in a stem half way between them. Each row is a place along her side, with
// a station and a half beam under the deck, and a station, a half beam and a height at
// the knuckle. Between the rows she is one smooth curve.
const bowLines = [
  [0, hangar.s1, hangar.y, hangar.s1, hangar.y, 2.8],
  [1, 189, 15.2, 190, 14.2, 2.8],
  [2, 211, 12.6, 208, 8, 2.5],
  [3, 236, 8.8, 227.5, 0.9, 2],
];
/** A point of her bow: how far along it, and from 0 at the knuckle to 1 under the deck. */
const bowPoint = (row: number, u: number, side: number, half: number): Vec3 => {
  const [, s1, y1, s0, y0, z0] = kit.ease(bowLines, Math.max(0, Math.min(3, row)));
  return [at(s0 + (s1 - s0) * u), side * (y0 + (y1 - y0) * u), half * (z0 + (UNDER - z0) * u)];
};
/** A spot on her bow, above or below her middle: paint that is laid here follows the curve. Up is up. */
export function bowSide(s: number, side: number, half: number, u = 0.5): Place {
  const row = (x: number, v: number) => {
    let [lo, hi] = [0, 3];
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (bowPoint(mid, v, side, half)[0] < x) lo = mid;
      else hi = mid;
    }
    return lo;
  };
  const tall = Math.hypot(5, UNDER - 2.6);
  return (a, h, lift) => {
    const v = u + (half * h) / tall,
      x = at(s - side * a),
      spot = (dx: number, dv: number) => new Vector3(...bowPoint(row(x + dx, v + dv), v + dv, side, half));
    const out = spot(0.5, 0).sub(spot(-0.5, 0)).cross(spot(0, 0.05).sub(spot(0, -0.05))).normalize();
    if (out.y * side < 0) out.negate();
    return spot(0, 0).addScaledVector(out, lift).toArray() as Vec3;
  };
}

function bow(c: Ctx) {
  const n = c.fine ? 20 : 9;
  const rows = Array.from({ length: n + 1 }, (_, i) => (3 * i) / n);
  for (const half of [-1, 1]) {
    const up = c.fine ? [0, 0.5, 1] : [0, 1];
    // From the lower edge to the upper one, above the knuckle and below it.
    c.b.shell(rows.map((r) => (half > 0 ? up : [...up].reverse()).map((u) => bowPoint(r, u, 1, half))), paint.haze, { open: true });
  }
  c.b.shell(rows.map((r) => [bowPoint(r, 0, 1, -1), bowPoint(r, 0, 1, 1)]), paint.belt, { open: true });
  // The stem, and a raked plate above and below it that looks ahead. Only the half to port is drawn here.
  for (const half of [-1, 1]) {
    const [lo, hi] = (half > 0 ? [0, 1] : [1, 0]).map((u) => bowPoint(3, u, 1, half));
    c.b.quad([lo[0], 0, lo[2]], lo, hi, [hi[0], 0, hi[2]], paint.pale);
  }
  const [lo, hi] = [bowPoint(3, 0, 1, -1), bowPoint(3, 0, 1, 1)];
  c.b.quad([lo[0], 0, lo[2]], lo, hi, [hi[0], 0, hi[2]], paint.belt);
  /** A spot in the band between the two knuckles. */
  const band = (r: number): Place => onWall(bowPoint(r + 0.1, 0, 1, -1), bowPoint(r - 0.1, 0, 1, -1), bowPoint(r + 0.1, 0, 1, 1), bowPoint(r - 0.1, 0, 1, 1));
  thrusters(c, band(1.5), 2.6);
  for (const half of [-1, 1]) if (c.fine) ports(c, bowSide(219, 1, half, 0.84), 13, 11, 0.42);
  if (!c.fine) return;
  for (const r of [1.02, 1.15, 1.28]) raised(c, band(r), 1.7, 3, 0.35, paint.shaded, { bevel: 0.3 });
  for (const r of [2, 2.14, 2.28]) lens(c, band(r), 0.42, paint.glass, 0.7);
}

/** The side wall of the hangar, with its four openings. The one aft has the shutter down in front of the lower floor. */
function gateWall(c: Ctx) {
  const { y, s0, s1, tall } = hangar,
    h = tall / 2;
  const holes = gates.map(([a, b]) => eight(a, b, -h, h, 3.6));
  const spot =
    (out: number) =>
    ([s, z]: Flat): Vec3 => [at(s), y + out, z];
  face(c, [[s0, -UNDER], [s1, -UNDER], [s1, UNDER], [s0, UNDER]], spot(0), paint.haze, { holes, turn: true });
  c.b.quad([at(s0), y, -UNDER], [at(s0), 14.6, -UNDER], [at(s0), 14.6, UNDER], [at(s0), y, UNDER], paint.haze);
  gates.forEach(([a, b], i) => {
    const m = (a + b) / 2;
    const lip = (k: number, out: number) => eight(a - k, b + k, -h - k, h + k, 3.6 + k * 0.6).map(spot(out));
    if (c.fine) walls(c, [lip(1, 0), lip(0.8, 0.5), lip(0, 0.5), lip(0, -3.2)], (j) => [paint.shaded, paint.pale, paint.haze][j], { turn: true });
    else walls(c, [lip(0, 0), lip(0, -3.2)], paint.pale, { turn: true });
    const post = flat(b + 1.75, y, 0, 'port');
    if (c.fine) figures(c, String(i + 1), 2, moved(post, 0, 0.4), false);
    if (c.fine) for (const z of [-5.4, 5.4]) lens(c, moved(post, 0, z), 0.34, paint.warm, 2);
    // The leaves of the door wait at the foot and the head.
    if (i === 0) {
      const leaf = flat(m, y - 1.6, -h / 2 - 0.6, 'port');
      raised(c, leaf, b - a, h - 1.2, 0.5, paint.shaded, { bevel: 0.2 });
      const n = c.fine ? 7 : 0;
      for (let k = 0; k < n; k++) raised(c, moved(leaf, ((k + 0.5) / n - 0.5) * (b - a - 1), 0), ((b - a) / n) * 0.66, h - 2.6, 0.95, paint.belt, { bevel: 0.3 });
      hazard(c, moved(leaf, 0, h / 2 - 1.1), b - a - 4, 0.7, 12, 1.08);
    }
  });
}

/** One gill: a dark panel that leans aft, and is hottest where it grows out of her. */
function gill(c: Ctx, s: number, y: number, first: boolean) {
  const spot = (u: number, v: number, lift: number): Vec3 => [at(s - 4.6 * u + lift), y + 9.4 * u + lift * 0.49, (8.2 - 1.2 * u) * v];
  const heat: [number, number, number][] = [
    [0, paint.ember, 0.9],
    [0.07, 0xd24d22, 0.6],
    [0.14, 0x9a3a1e, 0.45],
    [0.22, 0x62291a, 0.3],
    [0.32, paint.panel, 0],
  ].filter((_, i) => c.fine || i % 2 === 0) as [number, number, number][];
  // Ahead of the first stands a cover of armor, or somebody in front of her would see the heat.
  if (first) {
    const plate = (u: number, v: number): Vec3 => spot(u, v, 0.9);
    c.b.quad(plate(0, -1), plate(0.96, -1), plate(0.96, 1), plate(0, 1), paint.haze);
    c.b.quad(plate(0.96, 1), plate(0.96, -1), spot(1, -1, 0.25), spot(1, 1, 0.25), paint.pale);
  }
  for (const k of [-0.25, 0.25]) {
    // The front of each side looks away from the other.
    const sheet = (u0: number, u1: number, v0: number, v1: number, lift: number, hex: number, glow = 0) => {
      const [a, b] = k > 0 ? [u0, u1] : [u1, u0];
      c.b.quad(spot(a, v0, lift), spot(b, v0, lift), spot(b, v1, lift), spot(a, v1, lift), hex, glow);
    };
    heat.forEach(([u, hex, glow], i) => sheet(u, heat[i + 1]?.[0] ?? 1, -1, 1, k, hex, glow));
    if (c.fine) for (let i = 1; i < 6; i++) {
      const v = (i / 6) * 2 - 1;
      sheet(0.3, 0.97, v - 0.03, v + 0.03, k * 1.5, paint.shaded);
    }
  }
  for (const v of [-1, 1]) c.b.quad(spot(0, v, -0.25 * -v), spot(1, v, -0.25 * -v), spot(1, v, 0.25 * -v), spot(0, v, 0.25 * -v), paint.shaded);
  c.b.quad(spot(1, -1, -0.25), spot(1, 1, -0.25), spot(1, 1, 0.25), spot(1, -1, 0.25), paint.shaded);
}
/** Behind the hangar: gills that lose her heat, deep in the shade of the decks. */
function gills(c: Ctx) {
  const y = 14.6;
  c.b.quad([at(hangar.s0), y, -UNDER], [at(50), y, -UNDER], [at(50), y, UNDER], [at(hangar.s0), y, UNDER], paint.gap);
  const n = c.fine ? 10 : 4;
  for (let i = 0; i < n; i++) gill(c, 86 - (i * 28) / (n - 1), y, i === 0);
  // The mains that feed them, above and below.
  for (const z of [-9.1, 9.1]) kit.tube(c, [at(54), y + 1.2, z], [at(hangar.s0), y + 1.2, z], 0.8, paint.shaded, { seg: c.fine ? 12 : 6 });
  for (const z of [-7.6, 7.6]) beam(c, [at(54), 21.6, z], [at(hangar.s0), 21.6, z], 0.5, 0.5, paint.pale);
}

/** A block of armor about two bells. */
function drives(c: Ctx) {
  const { y, w, h, s1 } = drive;
  const ring = (s: number, k: number, y0 = y - w / 2, y1 = y + w / 2, z = h / 2, cut = 6) =>
    eight(y0 + k, y1 - k, -z + k, z - k, cut - k * 0.5).map(([v, u]): Vec3 => [at(s), v, u]);
  const rings = [ring(60, 0, 11.4, 20.6, 9.2, 3), ring(s1, 0.9), ring(s1 - 0.9, 0), ring(5.4, 0), ring(3.2, 1.2)];
  walls(c, rings, (j) => [paint.shaded, paint.pale, paint.haze, paint.shaded][j], { turn: true });
  const inner = [ring(3.2, 2.1), ring(15.5, 2.7)];
  walls(c, [rings[4], inner[0]], paint.pale, { turn: true });
  walls(c, inner, paint.gap, { turn: true });
  kit.cap(c, [...inner[1]].reverse(), paint.tar);
  for (const z of [-6.3, 6.3]) greatBell(c, y, z, 5.8, 15);
  // A wall between the two bells, and ribs in the mouth.
  c.b.box(at(10), y, 0, 10, w - 5.4, 0.7, paint.belt);
  if (c.fine) for (const side of [-1, 1]) for (const z of [-9, -6.3, -3.6, 3.6, 6.3, 9]) c.b.box(at(10.5), y + side * (w / 2 - 2.8), z, 9, 0.7, 0.5, paint.shaded);
  // Armor in sheets over her quarter, and the nozzles that turn her.
  const out = flat(25.6, y + w / 2, 0, 'port');
  for (const [a, long] of [
    [-10.7, 16.6],
    [5.8, 13.6],
  ])
    if (c.fine || a > 0) raised(c, moved(out, a, 0), long, h - 14.4, 0.6, paint.haze, { bevel: 0.6, rim: paint.shaded });
  thrusters(c, moved(out, 16.5, 0), 2.8);
  /** The two slopes at her corners outboard. */
  const cut = (z: number): Place => {
    const [r, q] = [ring(s1 - 0.9, 0), ring(5.4, 0)],
      i = z > 0 ? 3 : 1;
    return onWall(r[i], q[i], r[i + 1], q[i + 1]);
  };
  if (c.fine) for (const z of [-1, 1]) for (const a of [-12, 0, 12]) raised(c, moved(cut(z), a, 0), 10.6, 5.6, 0.45, a ? paint.haze : paint.pale, { bevel: 0.45, rim: paint.shaded });
}

/** The gate in her stern, which a fighter may use when the lanes are full. */
function sternGate(c: Ctx, name: (place: Place) => void) {
  const s = tunnel.s0,
    w = tunnel.y,
    wide = drive.y - drive.w / 2 + 0.4;
  const spot =
    (out: number) =>
    ([y, z]: Flat): Vec3 => [at(s - out), y, z];
  const hole = (k: number) => eight(-w - k, w + k, -FLOOR - k, FLOOR + k, 3.4 + k * 0.6);
  face(c, [[-wide, -UNDER - 1], [wide, -UNDER - 1], [wide, UNDER + 1], [-wide, UNDER + 1]], spot(0), paint.haze, { holes: [hole(0)], turn: true });
  walls(c, [hole(1).map(spot(0)), hole(0.8).map(spot(0.6)), hole(0).map(spot(0.6)), hole(0).map(spot(-0.5)), hole(0).map(spot(-4))], (j) => [paint.shaded, paint.pale, paint.yellow, paint.belt][j], { turn: true });
  for (const k of [-1, 1]) {
    hazard(c, flat(s - 0.6, 0, k * (FLOOR + 0.4), 'aft'), 2 * w - 7, 0.6, 14, 0.12);
    // Her name, on a board under the end of each deck.
    const board = flat(8.2, 0, k * 11.9, 'aft');
    raised(c, board, 25.2, 4.4, 0.9, paint.haze, { bevel: 0.35, rim: paint.shaded });
    name((a, u, l) => board(a, u, l + 0.9));
    if (c.fine) for (const y of [-1, 1]) for (let i = 0; i < 3; i++) lens(c, flat(s, y * (w + 0.9), k * (1.2 + i * 1.9), 'aft'), 0.34, i ? paint.starboard : paint.white, 2.2);
  }
}

/** The room between the decks: two floors that face each other, a rail of lamps half way, and what stands there. */
function inside(c: Ctx) {
  const { y, s0, s1 } = hangar,
    w = tunnel.y,
    glow = 0.3;
  const wall = y - 0.3;
  const floor: Flat[] = [[tunnel.s0, -w], [s0, -w], [s0, -wall], [s1, -wall], [s1, wall], [s0, wall], [s0, w], [tunnel.s0, w]];
  face(c, floor, ([s, v]) => [at(s), v, -FLOOR], paint.belt, { glow });
  const z = -FLOOR + 0.1;
  // Lines on the floor: the lane from the gate, and a box for each fighter.
  for (const v of [-w + 1.4, w - 1.4]) stripe(c, [12, v], [s0 - 1, v], 0.45, z, paint.white);
  dashes(c, [12, 0], [s0 + 4, 0], 0.5, z, paint.yellow, 12);
  for (const v of [-7.2, 7.2]) stripe(c, [s0 + 2, v], [s1 - 2, v], 0.4, z, paint.yellow);
  if (c.fine) for (const [a, b] of gates) for (const v of [-1, 1]) border(c, a + 2, b - 2, v * 8 - (v < 0 ? 9.6 : 0), v * 8 + (v > 0 ? 9.6 : 0), z, 0.35, paint.white);
  // The wall of the tunnel to port, the corner where it opens, and the bulkhead forward.
  c.b.quad([at(tunnel.s0), w, -FLOOR], [at(s0), w, -FLOOR], [at(s0), w, FLOOR], [at(tunnel.s0), w, FLOOR], paint.belt, glow);
  c.b.quad([at(s0), w, -FLOOR], [at(s0), wall, -FLOOR], [at(s0), wall, FLOOR], [at(s0), w, FLOOR], paint.haze, glow);
  c.b.quad([at(s1), wall, -FLOOR], [at(s1), 0, -FLOOR], [at(s1), 0, FLOOR], [at(s1), wall, FLOOR], paint.haze, glow);
  // Ribs on the tunnel wall with lamps between them.
  const n = c.fine ? 10 : 4;
  for (let i = 0; i < n; i++) {
    const s = 17 + (i * 66) / (n - 1);
    c.b.box(at(s), w - 0.35, 0, 1.2, 0.7, 2 * FLOOR, paint.shaded, glow);
    if (i) for (const k of [-4.6, 4.6]) patch(c, flat(s - 3.7, w, k, 'starboard'), 4.4, 0.6, paint.warm, 1.7, 0.1);
  }
  // A door to the magazines, lit ports over it, and the foot of each post of the wall.
  const door = flat(s1, 9.6, -FLOOR + 3, 'aft');
  raised(c, door, 9, 5.6, 0.4, paint.shaded, { bevel: 0.4, glow: 0.12 });
  patch(c, moved(door, 0, 3.6), 9, 0.5, paint.warm, 1.7, 0.15);
  if (!c.fine) return;
  hazard(c, moved(door, 0, -2), 8, 0.7, 8, 0.5);
  // The gallery from where the hangar is run, and lamps along the foot and the head of the wall.
  for (const out of ['aft', 'fore'] as const) {
    const on = flat(out === 'aft' ? s1 : s0, out === 'aft' ? 8.2 : 15, 0, out);
    block(c, on, out === 'aft' ? 15 : 6.4, 2.6, 1.6, paint.shaded, { lean: 0.3, glow: 0.1 });
    const n = out === 'aft' ? 8 : 3;
    for (let i = 0; i < n; i++) patch(c, moved(on, (i - (n - 1) / 2) * 1.75, 0.1), 1.3, 1.2, paint.glass, 0.8, 1.7);
  }
  for (const [a, b] of gates) patch(c, flat((a + b) / 2, wall, -FLOOR + 0.5, 'starboard'), 9, 0.3, paint.warm, 1.6, 0.1);
  crew(c, -FLOOR, [
    [97, 8, 'moves'],
    [105, 15.6, 'minds'],
    [119, 16, 'fuels'],
    [126, 9, 'arms'],
    [127.4, 8.4, 'arms'],
    [139, 15, 'minds'],
    [147.6, 10, 'drives'],
    [160, 9, 'fuels'],
    [168, 14.6, 'minds'],
    [172, 6, 'safety'],
    [60, 3, 'moves'],
    [36, 4, 'safety'],
  ]);
}
/** What there is once, half way between the two floors: a rail with lamps, and its stays. */
function rail(c: Ctx) {
  const r = 0.9;
  c.b.box(at(96), 0, 0, 152, 2 * r, 2 * r, paint.shaded, 0.1);
  for (const out of ['port', 'starboard', 'up', 'down'] as const) {
    const [y, z] = { port: [r, 0], starboard: [-r, 0], up: [0, r], down: [0, -r] }[out];
    const n = c.fine ? 15 : 5;
    for (let i = 0; i < n; i++) {
      const on = flat(26 + (i * 142) / (n - 1), y, z, out);
      const [a, b] = out === 'up' || out === 'down' ? [0.9, 7] : [7, 0.9];
      patch(c, on, a, b, paint.white, 1.5, 0.08);
    }
  }
  if (c.fine) for (const s of [91, ...gates.map(([, b]) => b + 1.75)]) {
    beam(c, [at(s), -hangar.y + 1, 0], [at(s), hangar.y - 1, 0], 0.9, 0.7, paint.haze, 0.1);
    beam(c, [at(s), 0, -FLOOR], [at(s), 0, FLOOR], 0.9, 0.7, paint.haze, 0.1);
  }
}
/** Twelve fighters on each of the two floors, of which the harbor sees four. */
function squadron(c: Ctx) {
  for (const [i, [a, b]] of gates.entries())
    for (const side of [-1, 1])
      if (c.fine || side === (i % 2 ? 1 : -1)) yellowjacket(c, (a + b) / 2 + (i % 2 ? 0.6 : -0.8), side * 12.6, -FLOOR, side * (Math.PI / 2) + (i - 1.5) * 0.05);
  if (c.fine) for (const [s, y] of [[30, -5], [52, 5], [74, -5], [102, 3.4]]) yellowjacket(c, s, y, -FLOOR, Math.PI);
}

/** Her port side. The half to starboard is this one, rolled. */
export function flank(c: Ctx) {
  bow(c);
  gateWall(c);
  gills(c);
  drives(c);
  inside(c);
  squadron(c);
}
/** What there is once between the decks. */
export function core(c: Ctx, number: string, name: (place: Place) => void) {
  sternGate(c, name);
  rail(c);
  for (const side of [-1, 1])
    for (const half of [-1, 1]) {
      // Everybody outside has the same up, so these are not rolled.
      // A ship in the harbor has a coarser bow, so her number lies further out.
      const plate = bowSide(199, side, half, 0.52);
      figures(c, number, 6, (a, u, l) => plate(a, u, l + (c.fine ? 0 : 0.3)));
    }
  for (const half of [-1, 1]) array(c, frontPlate(half), 5.6);
}
/** The raked plate at her bow, above or below the stem. */
const frontPlate = (half: number): Place => {
  const at_ = (u: number, side: number) => bowPoint(3, u, side, half);
  const spot = (u: number, side: number): Vec3 => [at_(u, 1)[0], side * 4, at_(u, 1)[2]];
  return half > 0 ? onWall(spot(0, -1), spot(0, 1), spot(1, -1), spot(1, 1), 0.5, 0.62) : onWall(spot(1, -1), spot(1, 1), spot(0, -1), spot(0, 1), 0.5, 0.38);
};
