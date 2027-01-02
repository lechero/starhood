import { yellowjacket } from './yorktown-ii-craft';
import type { Vec3 } from '../../../lib/astro/kepler';
import * as kit from '../../classes/kit';
import { at, border, cells, closeIn, coat, dashes, figures, flat, moved, paint, ports, raised, star, stripe, type Ctx, type Flat, type Place } from '../kit';
import { beam, block, crew, face, hazard, lens, level, offset, onWall, walls } from './yorktown-ii-parts';
import { drive, FLOOR, GALLERY, gates, hangar, lane, lift, lifts, plan, TOP, UNDER, whole } from './yorktown-ii-plan';

// One flight deck with all that stands on it, hangs under it and rides up to it. She
// has two, and the lower is the upper one rolled half a turn, so a pilot who comes in
// on either finds the lane, the lifts and the island at the same hand.

const PAINT = TOP + 0.12;
const rim = offset(plan, 0.5);
/** A spot on the upright edge of the deck, counted as the outline is. */
const edge = (i: number, t = 0.5): Place => {
  const [lo, hi] = [level(rim, 12.1), level(rim, 13.9)],
    k = (i + 1) % plan.length;
  return onWall(lo[i], lo[k], hi[i], hi[k], t);
};
/** Under her deck, as somebody reads it who looks up. */
const under = (s: number, y: number, z = UNDER) => flat(s, y, z, 'down');

const turn = Math.atan2(lane.to[1] - lane.from[1], lane.to[0] - lane.from[0]);
/** So far along the landing lane, and so far to port of its middle. */
const along = (d: number, side = 0): Flat => [
  lane.from[0] + Math.cos(turn) * d - Math.sin(turn) * side,
  lane.from[1] + Math.sin(turn) * d + Math.cos(turn) * side,
];
/** Where a line along the lane runs off the deck at the corner of the angle. */
const end = (side: number) => {
  const [a, b] = [plan[3], plan[4]],
    slope = (b[1] - a[1]) / (b[0] - a[0]);
  const [s, y] = along(0, side);
  return (a[1] - y + slope * (s - a[0])) / (Math.sin(turn) - slope * Math.cos(turn)) - 1.6;
};

function slab(c: Ctx) {
  const inner = offset(plan, -1.9);
  face(c, plan, ([s, y]) => [at(s), y, TOP], paint.deck);
  walls(c, [level(plan, TOP), level(rim, 13.9), level(rim, 12.1), level(inner, UNDER)], (j) => [paint.pale, paint.haze, paint.shaded][j], { turn: true });
  face(c, inner, ([s, y]) => [at(s), y, UNDER], paint.belt, { turn: true });
  // The gallery under it, where her people live and the wires run.
  const [head, foot] = [offset(whole, -5), offset(whole, -6)];
  walls(c, [level(head, UNDER), level(foot, GALLERY)], paint.shaded, { turn: true });
  face(c, foot, ([s, y]) => [at(s), y, GALLERY], paint.belt, { turn: true });
}

function markings(c: Ctx, number: string) {
  const { half } = lane;
  for (const side of [-half, half]) stripe(c, along(3, side), along(end(side), side), 0.85, PAINT, paint.white);
  dashes(c, along(20), along(end(0)), 0.7, PAINT, paint.yellow, c.fine ? 17 : 9);
  // The line that nobody crosses while somebody lands.
  dashes(c, along(14, -half - 3), along(end(-half) - 6, -half - 3), 0.7, PAINT, paint.alarm, c.fine ? 22 : 10);
  for (let i = 0; i < 6; i++) stripe(c, along(4, -7 + i * 2.8), along(14, -7 + i * 2.8), 1.25, PAINT, paint.white);
  // The wires, and the drums at their ends.
  for (let i = 0; i < 4; i++) {
    const d = 34 + i * 7.5;
    stripe(c, along(d, -half), along(d, half), 0.32, PAINT + 0.06, paint.tar, coat(2));
    if (c.fine) for (const side of [-half - 0.9, half + 0.9]) block(c, flat(...along(d, side), TOP, 'up'), 1, 1.5, 0.45, paint.shaded, { lean: 0.15 });
  }
  figures(c, number, 17, (a, u, l) => [at(212 + u), 0.5 - a, PAINT + 0.08 + l]);
  star(c, 5.5, (a, u, l) => [at(184 + u), -1.6 - a, TOP + 0.06 + l]);
  // The way from the lifts to the catapults.
  if (c.fine) {
    dashes(c, [116, -8.5], [156, -8.5], 0.4, PAINT, paint.yellow, 12);
    for (const [s, y] of [
      [122.5, -19],
      [163.5, -19],
    ])
      dashes(c, [s, y], [s, -8.5], 0.4, PAINT, paint.yellow, 4);
  }
}

/** The catapults: two over the bow, one in the lane and one beside it. Each has a screen behind it, which stands up when somebody is about to leave. */
const tracks: { from: Flat; to: Flat; ready: boolean }[] = [
  { from: [160, -8.6], to: [236.4, -5.4], ready: true },
  { from: [160, 4.4], to: [236.4, 6.4], ready: false },
  { from: along(92, 3.4), to: along(end(3.4) - 1, 3.4), ready: false },
  { from: along(106, 13), to: along(150, 12.6), ready: true },
];
function catapults(c: Ctx) {
  for (const { from, to, ready } of tracks) {
    stripe(c, from, to, 1.7, PAINT, paint.shaded);
    stripe(c, from, to, 0.5, PAINT + 0.06, paint.tar, coat(2));
    const way = Math.atan2(to[1] - from[1], to[0] - from[0]),
      long = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const on = (d: number, side: number): Flat => [from[0] + Math.cos(way) * d - Math.sin(way) * side, from[1] + Math.sin(way) * d + Math.cos(way) * side];
    if (c.fine) {
      // The coils beside the slot, and two rows of lamps that a pilot sees run ahead.
      for (let d = 8; d < long - 3; d += 4) stripe(c, on(d, -1.1), on(d, 1.1), 0.3, PAINT + 0.09, paint.pale, coat(3));
      for (let d = 10; d < long; d += 8) for (const side of [-1.5, 1.5]) lens(c, flat(...on(d, side), TOP, 'up'), 0.16, paint.hot, 1.8);
    }
    for (const side of [-2.2, 0, 2.2]) {
      const [a, b] = [on(-5, side - 1), on(-5, side + 1)],
        back = (p: Flat, d: number): Flat => [p[0] - Math.cos(way) * d, p[1] - Math.sin(way) * d];
      if (!ready) {
        const [d, e] = [back(a, 3.4), back(b, 3.4)];
        c.b.quad([at(a[0]), a[1], PAINT], [at(b[0]), b[1], PAINT], [at(e[0]), e[1], PAINT], [at(d[0]), d[1], PAINT], paint.shaded, coat(1));
        continue;
      }
      const up = (p: Flat, d: number, z: number): Vec3 => [at(back(p, d)[0]), back(p, d)[1], TOP + z];
      c.b.quad(up(a, 0, 0), up(b, 0, 0), up(b, 2, 3), up(a, 2, 3), paint.shaded);
      c.b.quad(up(b, 0.4, 0), up(a, 0.4, 0), up(a, 2.3, 2.9), up(b, 2.3, 2.9), paint.gap);
      if (c.fine) for (const p of [on(-5, side - 0.5), on(-5, side + 0.5)]) beam(c, up(p, 4.2, 0), up(p, 1.8, 2.2), 0.25, 0.25, paint.pale);
    }
  }
}

function liftAt(c: Ctx, s: number, down: boolean) {
  const { half, in: y1, out: y0 } = lift,
    m = (y0 + y1) / 2;
  if (!down) {
    c.b.quad([at(s - half), y0, PAINT], [at(s + half), y0, PAINT], [at(s + half), y1, PAINT], [at(s - half), y1, PAINT], paint.shaded, coat(1));
    border(c, s - half, s + half, y0 + 0.2, y1, PAINT + 0.05, 0.3, paint.gap);
    border(c, s - half + 0.7, s + half - 0.7, y0 + 0.9, y1 - 0.7, PAINT + 0.05, 0.5, paint.white);
  }
  // The rails that it climbs, and its weights.
  for (const side of [-1, 1]) {
    const x = s + side * 8.9;
    beam(c, [at(x), -hangar.y - 0.45, -UNDER], [at(x), -hangar.y - 0.45, UNDER], 0.9, 1.3, paint.gap);
    if (c.fine) for (const w of [-0.8, 0.8]) beam(c, [at(x + w), -hangar.y - 0.3, -UNDER], [at(x + w), -hangar.y - 0.3, UNDER], 0.6, 0.35, paint.pale);
  }
  if (!down) return;
  const z = -FLOOR;
  if (c.fine) kit.slab(c, s - half + 0.3, s + half - 0.3, m - 0.2, y1 - y0 - 0.4, z - 1.9, z, paint.haze, { round: 0.5, bevel: 0.4 });
  else c.b.box(at(s), m - 0.2, z - 0.95, 2 * half - 0.6, y1 - y0 - 0.4, 1.9, paint.haze);
  c.b.quad([at(s - half + 0.9), y0 + 0.8, z + 0.1], [at(s + half - 0.9), y0 + 0.8, z + 0.1], [at(s + half - 0.9), y1 - 0.9, z + 0.1], [at(s - half + 0.9), y1 - 0.9, z + 0.1], paint.deck, coat(1));
  border(c, s - half + 1.3, s + half - 1.3, y0 + 1.3, y1 - 1.3, z + 0.16, 0.5, paint.white);
  hazard(c, flat(s, y0 + 0.05, z - 0.95, 'starboard'), 13, 1.1, 12, 0.12);
  if (c.fine) for (const side of [-1, 1]) block(c, flat(s + side * (half - 0.9), y1 - 0.1, z, 'up'), 1.6, 1.4, 3, paint.yellow, { lean: 0.3 });
  yellowjacket(c, s, m - 0.3, z, -Math.PI / 2 + 0.05);
}

/** What stands ready on her deck. With the one on the lift there are twenty-four. */
function squadrons(c: Ctx) {
  for (let i = 0; i < 9; i++) yellowjacket(c, 112 + i * 5.4, -14.4, TOP, 2.42);
  for (let i = 0; i < 5; i++) yellowjacket(c, 23 + i * 5.8, -16.6 - i * 0.22, TOP, 0.85);
  for (let i = 0; i < 2; i++) yellowjacket(c, 68 + i * 5.6, -24.2, TOP, 0.95);
  for (let i = 0; i < 5; i++) yellowjacket(c, 64 + i * 6, 20 + i * 1.02, TOP, -0.75 + turn);
  for (const { from, to } of tracks.filter((t) => t.ready))
    yellowjacket(c, from[0] + 1.5, from[1] + 0.1, TOP, Math.atan2(to[1] - from[1], to[0] - from[0]), true);
}

/** The people who push, lift and put out: yellow tractors, one crane and the officers who wave. */
function deckGear(c: Ctx) {
  if (c.fine)
    for (const [s, y, a] of [
      [105.5, -11, 0.2],
      [153, -5.5, 1.3],
      [158.6, -12.8, 2.7],
      [58.5, -19, 0.1],
      [82, -16.6, 0],
      [98, 29.2, 0.2],
      [176, -12.5, 2],
    ]) {
      const on: Place = (u, v, l) => [at(s) + Math.cos(a) * v + Math.sin(a) * u, y + Math.sin(a) * v - Math.cos(a) * u, TOP + l];
      block(c, on, 0.9, 1.9, 0.5, paint.yellow, { lean: 0.08 });
      block(c, moved((u, v, l) => on(u, v, l + 0.5), 0, -0.4), 0.7, 0.7, 0.35, paint.gap, { lean: 0.1 });
    }
  // The crane, for the day when somebody has missed the wires.
  const [s, y] = [75.5, -17.6];
  block(c, flat(s, y, TOP + 0.35, 'up'), 2.4, 5, 1.2, paint.yellow, { lean: 0.2 });
  beam(c, [at(s - 1.6), y, TOP + 1.8], [at(s + 4.6), y, TOP + 5.2], 0.7, 0.6, paint.yellow);
  if (!c.fine) return;
  for (const u of [-1, 1]) for (const v of [-1.7, 0, 1.7]) kit.tube(c, [at(s + v), y + u * 1.25, TOP + 0.5], [at(s + v), y + u * 0.8, TOP + 0.5], 0.5, paint.tar, { seg: 10 });
  beam(c, [at(s + 4.5), y, TOP + 5], [at(s + 4.5), y, TOP + 2.8], 0.12, 0.12, paint.gap);
  block(c, flat(s - 1.5, y, TOP + 1.5, 'up'), 1.8, 1.6, 1, paint.gap, { lean: 0.2, top: paint.yellow });
}

/** A close-in gun. From across the harbor it is a white dome. */
function gun(c: Ctx, s: number, y: number, z: number, aim: number) {
  if (c.fine) return closeIn(c, s, y, z, 1.2, aim);
  kit.spin(c, s, y, z, [[1.3, 0], [1.1, 3], [0, 4.2]], paint.white, { seg: 6 });
}
/** Who is at work on her deck. Yellow moves a fighter, green launches it, purple fuels it and red arms it. */
function people(c: Ctx) {
  if (!c.fine) return;
  const [cat, side] = [tracks[0].from, tracks[3].from];
  crew(c, TOP, [
    [cat[0] + 4.6, cat[1] + 3.4, 'moves'],
    [cat[0] + 3, cat[1] + 4.2, 'launches'],
    [cat[0] + 1, cat[1] + 3.6, 'launches'],
    [cat[0] - 1, cat[1] - 3.3, 'launches'],
    [cat[0] + 2.4, cat[1] - 3.6, 'arms'],
    [side[0] + 5, side[1] - 3, 'moves'],
    [side[0] + 3, side[1] - 3.6, 'launches'],
    [side[0], side[1] - 3.3, 'launches'],
    [side[0] + 1.4, side[1] + 3.2, 'arms'],
    [32, 21.2, 'safety'],
    [33.4, 21.9, 'safety'],
    [34.6, 21.3, 'safety'],
    [79.4, -15.4, 'moves'],
    [72, -15.8, 'drives'],
    [111.2, -17.8, 'arms'],
    [111, -19, 'arms'],
    [115, -18, 'arms'],
    ...Array.from({ length: 9 }, (_, i): [number, number, 'minds' | 'fuels'] => [114.4 + i * 5.4, -11.4 - (i % 3) * 0.5, i % 3 ? 'minds' : 'fuels']),
    ...Array.from({ length: 5 }, (_, i): [number, number, 'minds' | 'fuels'] => [26 + i * 5.8, -14 - (i % 2), i % 2 ? 'fuels' : 'minds']),
    ...Array.from({ length: 5 }, (_, i): [number, number, 'minds' | 'drives'] => [67 + i * 6, 18.2 + i * 1.02, i % 2 ? 'drives' : 'minds']),
    ...Array.from({ length: 6 }, (_, i): [number, number, 'drives' | 'safety'] => [120 + i * 9, -7.4 + (i % 2), i % 2 ? 'drives' : 'safety']),
  ]);
}

/** At the edge: lamps for who comes in, guns, cells, lit ports and the nets. */
function border_(c: Ctx) {
  const n = plan.length;
  for (let i = 0; i < n; i++) {
    const [a, b] = [plan[i], plan[(i + 1) % n]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 9 || i === 8 || (i > 12 && i < 16)) continue;
    // Lit ports, but not where a lift goes by.
    if (i === 12) ports(c, edge(i, (91 - 66) / long), 44, 18, 0.5);
    else if (i && i !== 16) ports(c, edge(i), long - 3, Math.round(long / 2.4), 0.5);
    // Lamps flush with the deck along the edge.
    if (c.fine)
      for (let d = 4; d < long - 2; d += 9) {
        const t = d / long,
          [x, y] = offset(plan, -0.7)[i],
          [v, w] = offset(plan, -0.7)[(i + 1) % n];
        lens(c, flat(x + (v - x) * t, y + (w - y) * t, TOP, 'up'), 0.22, 0x6fd8ff, 1.9);
      }
  }
  // Yellow and black where the lifts are.
  for (const s of lifts.filter((_, i) => i !== lift.down)) hazard(c, moved(flat(s, lift.out - 0.5, 13, 'starboard'), 0, 0), 2 * lift.half, 1.2, 12, 0.14);
  // The lamps of the lane.
  for (let d = 6; d < end(lane.half); d += c.fine ? 7 : 24)
    for (const side of [-1, 1]) if (d < end(side * lane.half)) lens(c, flat(...along(d, side * (lane.half + 1)), TOP, 'up'), 0.24, paint.white, 2);
  // The glass that tells a pilot whether they come in too high, and the platform of who waves them off.
  const [s, y] = [88, plan[6][1] + ((88 - 58) * (plan[5][1] - plan[6][1])) / (plan[5][0] - plan[6][0]) + 0.6];
  const board = flat(s, y, TOP + 1.6, 'aft');
  block(c, flat(s + 0.3, y, TOP - 1, 'up'), 1, 0.8, 2, paint.shaded);
  c.b.box(at(s) + 0.4, y, TOP + 1.6, 0.5, 5, 2.6, paint.gap);
  for (let i = 0; i < 5; i++) lens(c, moved(board, 0, (i - 2) * 0.48), 0.19, i === 2 ? 0xffb020 : paint.alarm, i === 2 ? 2.6 : 1.1);
  if (c.fine) for (const side of [-1, 1]) for (let i = 0; i < 4; i++) lens(c, moved(board, side * (0.9 + i * 0.44), 0), 0.17, paint.starboard, 2.2);
  const wave = flat(33, 21.6, TOP - 1, 'up');
  block(c, wave, 2.6, 6, 0.4, paint.shaded);
  c.b.box(at(36), 21.6, TOP + 0.1, 0.25, 2.6, 1.5, paint.gap);

  // Guns forward on shelves beside the deck, and aft on the roofs of the drives.
  const roof = drive.h / 2;
  for (const [x, v, z, aim] of [
    [219, -16.9, 11, 1],
    [198, 19, 11, 1],
    [39, -30, roof, -1],
    [37, 29.4, roof, -1],
  ]) {
    if (z === 11) {
      const side = Math.sign(v);
      const shelf = (k: number, h: number): Vec3[] =>
        ([[x - 4.4 + k, v - side * 3], [x + 4.4 - k, v - side * 3], [x + 2.8 - k, v + side * (2.9 - k)], [x - 2.8 + k, v + side * (2.9 - k)]] as Flat[]).map(([p, q]) => [at(p), q, h]);
      walls(c, [shelf(2, 8.6), shelf(0, 10), shelf(0, z)], (j) => (j ? paint.haze : paint.shaded), { turn: side < 0 });
      const top = side > 0 ? shelf(0, z) : shelf(0, z).reverse();
      c.b.quad(top[0], top[1], top[2], top[3], paint.deck);
    } else raised(c, flat(x, v, z, 'up'), 7, 7.4, 0.5, paint.haze, { bevel: 0.5, rim: paint.shaded });
    gun(c, x, v, z === 11 ? z : z + 0.5, aim);
  }
  cells(c, flat(19, 29.4, roof, 'up'), 8.4, 16, 2, 8);
}

/** Under the overhang: brackets for the corner of the angle, boats in their cradles, pipes and work lamps. */
function shade(c: Ctx) {
  const reach = (s: number) => plan[6][1] + ((s - 58) * (plan[5][1] - plan[6][1])) / (plan[5][0] - plan[6][0]);
  const posts = [gates[0][1] + 1.75, gates[1][1] + 1.75, gates[2][1] + 1.75, gates[3][1] + 1.9];
  for (const s of posts) {
    const tip = reach(Math.min(s, 156)) - (s > 164 ? 11 : 4.4);
    const [aft, fore] = [at(s - 0.7), at(s + 0.7)];
    const sheet = (x: number): Vec3[] => [[x, hangar.y, 1.2], [x, hangar.y, UNDER], [x, tip, UNDER], [x, tip, UNDER - 1.3]];
    for (const [a, b, d, e] of [sheet(aft), sheet(fore).reverse()]) c.b.quad(a, b, d, e, paint.haze);
    c.b.quad([fore, hangar.y, 1.2], [aft, hangar.y, 1.2], [aft, tip, UNDER - 1.3], [fore, tip, UNDER - 1.3], paint.pale);
    c.b.quad([fore, tip, UNDER - 1.3], [aft, tip, UNDER - 1.3], [aft, tip, UNDER], [fore, tip, UNDER], paint.shaded);
  }
  // A lamp over every opening, on both sides of her.
  for (const [a, b] of gates) {
    const m = (a + b) / 2;
    for (const y of [hangar.y + 2.2, -hangar.y - 2.2]) {
      const on = under(m, y, GALLERY);
      if (c.fine) block(c, on, 1, 12, 0.35, paint.gap);
      c.b.quad(on(-0.35, -5.6, 0.4), on(0.35, -5.6, 0.4), on(0.35, 5.6, 0.4), on(-0.35, 5.6, 0.4), paint.warm, 1.7);
    }
  }
  // Two boats, orange, in case her people have to leave in a hurry.
  for (const s of [121.5, 142.5]) {
    const y = reach(s) - 3.6;
    if (!c.fine) {
      kit.tube(c, [at(s - 4), y, UNDER - 2], [at(s + 4), y, UNDER - 2], 1.3, 0xd06a2c, { seg: 6 });
      continue;
    }
    kit.drum(c, s - 4.4, s + 4.4, y, UNDER - 2, 1.35, 0xd06a2c, { seg: 18 });
    kit.drum(c, s - 1.9, s + 1.5, y, UNDER - 2.9, 0.75, paint.white, { seg: 14 });
    for (const d of [-2.6, 2.6]) beam(c, [at(s + d), y, UNDER], [at(s + d), y, UNDER - 2], 0.5, 3, paint.shaded);
  }
  if (!c.fine) return;
  // Ribs across the overhang, and the pipes that run along it.
  for (let s = 70; s < 156; s += 6.5) {
    if (posts.some((p) => Math.abs(p - s) < 2) || [121.5, 142.5].some((b) => Math.abs(b - s) < 6)) continue;
    const y = reach(s);
    if (y - 2.6 > 24) c.b.box(at(s), (y - 2.4 + y - 6.2) / 2, UNDER - 0.3, 0.7, 3.6, 0.6, paint.shaded);
  }
  for (const d of [1.2, 2]) beam(c, [at(70), reach(70) - 2.4 - d * 0.6, UNDER - 0.25], [at(154), reach(154) - 2.4 - d * 0.6, UNDER - 0.25], 0.3, 0.35, d < 2 ? paint.pale : paint.shaded);
  // Under the bow, where the catapults keep their coils.
  for (const y of [-5.4, 5.6]) raised(c, under(230.6, y), 4, 9, 0.5, paint.shaded, { bevel: 0.5 });
  // Hatches and housings along the starboard overhang, between the lifts.
  for (const s of [80, 89, 98, 107]) raised(c, under(s, -26, UNDER), 2.6, 5.4, 0.6, s === 89 ? paint.pale : paint.shaded, { bevel: 0.4 });
}

/** All of one flight deck. */
export function flightDeck(c: Ctx, number: string) {
  slab(c);
  markings(c, number);
  catapults(c);
  lifts.forEach((s, i) => liftAt(c, s, i === lift.down));
  deckGear(c);
  border_(c);
  shade(c);
  squadrons(c);
  people(c);
}
