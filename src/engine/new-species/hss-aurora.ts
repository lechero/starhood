import { Color } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { STONE } from '../aurora/mesh';
import { ball, hoop, pipe, rod, spread, tube, type Span } from '../fitting/shapes';
import { ease, sides, stops } from '../hull-kit';
import { body, lay, lid, moved, nozzle, panel, thousandths, upon, upright, yard, type Yard } from './craft-kit';
import {
  block,
  cutMouth,
  decks,
  dockMouth,
  mainDrive,
  paint,
  turretPad,
  type Livery,
  type Mouth,
  type Place,
} from './us-kit';

// HSS Aurora, 3,000 m, the first human carrier: an asteroid that was hollowed
// out for a station and then given docks, guns and drives. Most of her is
// still raw rock. Where something had to be let in, the yard sawed the rock
// flat: one face on each side with four docks, a gun deck on top and one
// below. Today she is a museum, so her name is lit, a pier stands at her bow
// and one of her destroyers still lies in a dock. Everything is in metres.
const rock = [0x5a534a, 0x746c60, 0x453f39],
  sawn = [0x7f776c, 0x79716a];
/** The old white of her steel, under a century of dust. */
const steel: Livery = { plate: 0xb9bec2, pale: 0xd2d6d8, weathered: 0x9a917f, deep: 0x70777d };
const { plate, pale, weathered, deep } = steel;
/** The halls of the docks are darker, so that a white ship shows in them. */
const hall: Livery = { plate: 0x626a70, pale: 0x787f84, weathered: 0x6a6359, deep: 0x434a50 };

// ── The rock ────────────────────────────────────────────────────────────

/** Station, half beam and half height, before the lumps and the craters. */
const lump = [
  [170, 206, 174],
  [235, 304, 244],
  [370, 439, 346],
  [530, 513, 407],
  [900, 528, 418],
  [1500, 508, 415],
  [2060, 520, 415],
  [2300, 446, 363],
  [2480, 332, 270],
  [2560, 238, 195],
];
/** Where the saw went: from station to station, no farther out than this. The
 * crown is cut away as far as the bow and the keel as far as the drives, so
 * that the cannons above fire ahead and the ones below fire astern. */
const SIDE = { s: [540, 2080], wall: 470 },
  DECK = { s: [330, 1900], wall: 362 },
  KEEL = { s: [860, 2400], wall: 362 };
const within = (s: number, [from, to]: number[]) => s >= from && s <= to;

const smooth = (s: number, a: number): Vec3 => {
  const [, y, z] = ease(lump, s);
  return [s, y * Math.cos(a), z * Math.sin(a)];
};
const craters = (() => {
  const roll = random('hss-aurora');
  return Array.from({ length: 90 }, (_, i) => {
    const s = 230 + roll() * 2200,
      a = roll() * Math.PI * 2;
    return { s, a, at: smooth(s, a), r: i < 9 ? 90 + roll() * 80 : 22 + roll() * 46 };
  }).filter(({ s, a, r }) => {
    // None may reach into a sawn face, where it would leave a hole.
    const far = (span: number[]) => s < span[0] - r || s > span[1] + r;
    return (far(SIDE.s) || Math.abs(Math.cos(a)) < 0.72) && (far(DECK.s) || Math.abs(Math.sin(a)) < 0.72);
  });
})();
/** A point of the rock at a station and an angle from port, and whether the saw made it. */
function skin(s: number, a: number): { at: Vec3; sawn: boolean; deep: number } {
  const p = smooth(s, a),
    [u, v, w] = p.map((n) => n / 210);
  let out =
    30 * Math.sin(u * 1.7 + v * 1.3) * Math.cos(w * 1.1 - u * 0.6) +
    17 * Math.sin(v * 3.1 + w * 2.3 + u) * Math.sin(u * 2.9 - w * 1.7) +
    9 * Math.sin(u * 7.1 + w * 5.3) * Math.sin(v * 6.7 - u * 3.9) +
    5 * Math.sin(u * 15 + v * 11) * Math.sin(w * 14 - u * 9);
  let hollow = 0;
  for (const c of craters) {
    const d = Math.hypot(p[0] - c.at[0], p[1] - c.at[1], p[2] - c.at[2]) / c.r;
    if (d > 1.5) continue;
    out += c.r * (0.1 * Math.exp(-22 * (d - 1.02) ** 2) - 0.34 * Math.max(0, 1 - d * d));
    hollow = Math.max(hollow, 1 - d);
  }
  // The lumps fade out at both ends, where she was cut off.
  const rough = Math.min(1, (s - 170) / 90, (2560 - s) / 90),
    long = Math.hypot(p[1], p[2]),
    k = 1 + (out * rough) / long;
  let [y, z] = [p[1] * k, p[2] * k];
  const raw = [y, z];
  if (within(s, SIDE.s)) y = Math.max(-SIDE.wall, Math.min(SIDE.wall, y));
  if (within(s, DECK.s)) z = Math.min(DECK.wall, z);
  if (within(s, KEEL.s)) z = Math.max(-KEEL.wall, z);
  return { at: [s, y, z], sawn: raw[0] !== y || raw[1] !== z, deep: hollow };
}
/** A place on the rock. */
function onRock(y: Yard, s: number, a: number): Place {
  const [p, q, r, t] = [skin(s, a - 0.05), skin(s, a + 0.05), skin(s - 14, a), skin(s + 14, a)].map((v) => v.at);
  const [e, f] = [q.map((v, i) => v - p[i]), t.map((v, i) => v - r[i])];
  const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
  const [, v, z] = skin(s, a).at,
    out = Math.sign(n[1] * v + n[2] * z);
  // Stations run aft and x runs ahead.
  return upright(y, s, v, z, [-n[0] * out, n[1] * out, n[2] * out]);
}
/** A colour between two others, in few enough steps that neighbours share corners. */
const between = (a: number, b: number, t: number) =>
  new Color(a).lerp(new Color(b), Math.round(Math.max(0, Math.min(1, t)) * 12) / 12).getHex();
function crust({ b, k, x }: Yard) {
  const edges = [SIDE, DECK, KEEL].flatMap(({ s }) => [s[0] - 1.5, s[0], s[1], s[1] + 1.5]);
  const marks = [...stops(lump, 29), ...edges].sort((p, q) => p - q),
    n = 120;
  const spots = marks.map((s) => Array.from({ length: n }, (_, i) => skin(s, (i / n) * Math.PI * 2)));
  const rings = spots.map((row) => row.map(({ at }): Vec3 => [x(at[0]) * k, at[1] * k, at[2] * k]));
  const roll = random('hss-aurora dust');
  const dust = (j: number, i: number) => {
    const c = spots[j][i],
      d = spots[j + 1][(i + 1) % n];
    // The saw left broad bands, and dust lies dark in the craters.
    if (c.sawn && d.sawn) return sawn[Math.floor(c.at[0] / 70) % 2];
    const vein = Math.sin(c.at[0] / 90 + c.at[2] / 60) + Math.sin(c.at[1] / 74 - c.at[0] / 130) + roll() * 0.5;
    return between(between(rock[0], rock[1], vein / 4 + 0.45), rock[2], c.deep * 1.3);
  };
  b.shell(rings, dust, { glow: STONE });
  lid(b, rings[0], sawn[0], STONE);
  lid(b, rings.at(-1)!, sawn[1], STONE);
}

// ── The sides ───────────────────────────────────────────────────────────

const DOCKS = [730, 1115, 1500, 1885],
  DOCK_Z = -45;
/** A dock for a destroyer of 250 m. Two on the starboard side were shut for good. */
const dock = (y: Yard, s: number, side: number): Mouth => ({
  p: upon(y, s, side * SIDE.wall, DOCK_Z, [0, side, 0]),
  w: thousandths(y, 296),
  h: thousandths(y, 112),
  depth: thousandths(y, 170),
  proud: thousandths(y, 13),
  decks: 4,
  shut: side < 0 && s < 1200,
  livery: hall,
});
// Letters as strokes on a grid four wide and eight high, x before y.
const strokes: Record<string, string> = {
  H: '00 08|40 48|04 44',
  S: '48 08 04 44 40 00',
  A: '00 06 28 46 40|03 43',
  U: '08 00 40 48',
  R: '00 08 48 44 04|24 40',
  O: '00 40 48 08 00',
};
function letters(y: Yard, p: Place, text: string, height: number) {
  const k = height / 8;
  [...text].forEach((letter, i) => {
    for (const line of (strokes[letter] ?? '').split('|').filter(Boolean)) {
      const points = line.split(' ').map(([f, l]) => [(i * 6 + +f - text.length * 3 + 1) * k, (+l - 4) * k]);
      points.slice(1).forEach(([f, l], j) => {
        const [f0, l0] = points[j],
          long = Math.hypot(f - f0, l - l0),
          [c, d] = [(f - f0) / long, (l - l0) / long];
        const { o } = moved(y, p, (f + f0) / 2, (l + l0) / 2);
        const turn = (g: number, h: number) => p.f.map((v, n) => v * g + p.l[n] * h) as Vec3;
        panel(y, { o, f: turn(c, d), l: turn(-d, c), u: p.u }, long + k, k, [-1, 3], 0x24303a);
      });
    }
  });
}
function flank(y: Yard, side: number) {
  const { b, x } = y,
    wall = (s: number, z: number) => upon(y, s, side * SIDE.wall, z, [0, side, 0]),
    roll = random('hss-aurora side');
  for (const s of DOCKS) dockMouth(b, dock(y, s, side));
  // Steel between the docks, with the decks of the old station behind it.
  for (const s of [557, 922, 1307, 1692, 2062]) {
    const wide = s === 557 || s === 2062 ? 26 : 50;
    panel(y, wall(s, DOCK_Z), wide, 158, [-20, 16], plate, { round: 6, bevel: 4 });
    if (wide === 50) decks(b, moved(y, wall(s, DOCK_Z), 0, 0, 18), 10.4, 38, 26, 7, { seed: `pier ${s}`, drop: 1, livery: steel }); // prettier-ignore
  }
  // A beam over the docks and a walk under them, bolted down in lengths.
  for (const [z, high, out] of [
    [44, 26, 22],
    [-134, 20, 26],
  ])
    for (let s = 545; s < 2070; s += 191)
      panel(y, wall(s + 95, z), 188, high, [-20, out - roll() * 5], pick(roll, [plate, plate, pale, weathered]), { round: 3, bevel: 3 }); // prettier-ignore
  for (const s of spread(24, 575, 2045)) panel(y, moved(y, wall(s, -134), 0, 0, 22), 5, 3, [-2, 5], paint.window, { glow: 1.3 }); // prettier-ignore

  // Her name on a lit board, with six floodlights on arms under it.
  const board = wall(1307, 116);
  panel(y, board, 560, 84, [-30, 14], pale, { round: 6, bevel: 3, glow: 0.22 });
  letters(y, moved(y, board, 0, 0, 14), 'HSS AURORA', 56);
  for (const s of spread(6, 1077, 1537)) {
    const at = (out: number, z: number): Vec3 => [x(s), side * (SIDE.wall + out), z];
    pipe(y.pen, [at(10, 62), at(46, 66), at(52, 74)], 2, deep, { n: 6 });
    panel(y, upon(y, s, side * (SIDE.wall + 50), 78, [0, -side, 1]), 20, 9, [-4, 3], deep, { round: 2 });
    panel(y, upon(y, s, side * (SIDE.wall + 50), 78, [0, -side, 1]), 16, 6, [0, 4], paint.dock, { glow: 1.7 });
  }
}
/** One of her eight destroyers, 246 m, kept as she was on her last day. */
function destroyer(y: Yard) {
  const { b } = y,
    S = DOCKS[1],
    Y = SIDE.wall - 78,
    Z = DOCK_Z - 6;
  const hull = body(
    y,
    [
      [S - 123, 5, Z + 5, Z - 7, Z - 1, 3, 0],
      [S - 96, 13, Z + 12, Z - 13, Z - 1, 4, 0],
      [S - 30, 19, Z + 16, Z - 16, Z - 1, 5, 0],
      [S + 40, 20, Z + 17, Z - 17, Z - 1, 5, 0],
      [S + 84, 15, Z + 13, Z - 13, Z - 1, 5, 0],
      [S + 102, 19, Z + 16, Z - 16, Z, 4, 0],
    ],
    Y,
  );
  const red = 0xa8503c;
  lay(y, hull, (s, turn) => (turn > 0.5 ? deep : s > S - 60 && s < S - 48 ? red : pale), { step: 12, n: 24, seams: [S - 60, S - 48, S + 30], seam: 1, bow: pale, tail: deep }); // prettier-ignore
  for (const side of sides) nozzle(y, S + 123, Y + side * 9.5, Z, 8, 20, { petals: 8 });
  panel(y, upright(y, S + 34, Y, Z + 16, [0, 0, 1]), 40, 18, [-1, 9], plate, { round: 5, bevel: 2 });
  panel(y, upright(y, S + 30, Y, Z + 25, [0, 0, 1]), 22, 13, [-1, 6], pale, { round: 4, bevel: 2 });
  panel(y, upon(y, S + 34, Y + 9, Z + 21, [0, 1, 0]), 32, 2, [-1, 0.6], paint.window, { glow: 1.2 });
  for (const s of [S - 74, S - 36, S + 66]) {
    turretPad(b, upright(y, s, Y, Z + 17, [0, 0, 1]), 'M', y.metres);
    for (const v of [-1.6, 1.6]) rod(y.pen, [y.x(s), Y + v, Z + 20], [y.x(s) + 20, Y + v, Z + 21], 0.9, deep, { n: 6 });
    ball(y.pen, y.x(s), Y, Z + 19, 4.4, plate, 0, 10);
  }
  // Cradles under her, and a gangway for the visitors.
  for (const s of [S - 60, S + 20, S + 70]) panel(y, upright(y, s, Y, Z - 14, [0, 0, -1]), 12, 46, [0, 36], weathered);
  panel(y, upright(y, S + 6, Y + 38, Z + 4, [0, 0, 1]), 5, 42, [0, 3], pale);
  for (const s of spread(4, S - 90, S + 80)) panel(y, upright(y, s, Y - 60, Z + 50, [0, 0, -1]), 24, 8, [0, 3], paint.dock, { glow: 1.6 }); // prettier-ignore
}

// ── The gun decks ───────────────────────────────────────────────────────

const guns = { deck: [900, 1760], keel: [960, 1700], small: [1040, 1130, 1640], across: 120 };
function gunDeck(y: Yard, up: number) {
  const { b } = y,
    { wall } = up > 0 ? DECK : KEEL,
    big = up > 0 ? guns.deck : guns.keel,
    roll = random(`hss-aurora deck ${up}`);
  const at = (d: number, v: number, h = 0) => upright(y, d, v, up * (wall + h), [0, 0, up]);
  const paved = up > 0 ? [820, 1850] : [920, 1750];
  // Plates of many ages in three lanes, with bare rock at the ends.
  for (const [from, to] of [
    [-150, -56],
    [-52, 52],
    [56, 150],
  ])
    for (let d = paved[0]; d < paved[1] - 10;) {
      const next = Math.min(paved[1], d + 60 + roll() * 70);
      if (roll() > 0.09)
        panel(y, at((d + next) / 2, (from + to) / 2), next - d - 3, to - from, [-20, 3 + roll() * 2.4], pick(roll, [plate, plate, plate, pale, weathered, deep]), { bevel: 1.4 }); // prettier-ignore
      d = next;
    }
  for (const d of big) turretPad(b, at(d, 0, 9), 'L', y.metres, { drop: thousandths(y, 16), flare: 1.5, livery: steel }); // prettier-ignore
  for (const d of guns.small)
    for (const side of sides) panel(y, at(d, side * guns.across, 7), 9, 9, [-8, 0], pale, { round: 1.4, bevel: 0.8 });
}
/** A long gallery with a glass roof on the crown, where the visitors walk. It
 * lies beside the row of cannons and out of their line of fire. */
function gallery(y: Yard) {
  const { pen, m, x } = y,
    Z = DECK.wall + 5,
    side = -84,
    run: Span = [1190, 1470];
  panel(y, upright(y, 1330, side, Z, [0, 0, 1]), 292, 62, [-6, 10], plate, { round: 6, bevel: 2 });
  const arch = (s: number, r: number) =>
    Array.from({ length: 13 }, (_, i): Vec3 => {
      const a = (i * Math.PI) / 12;
      return [x(s), side + r * Math.cos(a), Z + 9 + r * 0.8 * Math.sin(a)];
    });
  const ribs = spread(15, run[0], run[1]);
  ribs.slice(1).forEach((s, i) => {
    if (i % 5 !== 3) m.patch([arch(ribs[i] + 1.6, 24), arch(s - 1.6, 24)], paint.window, 0.5);
    else m.patch([arch(ribs[i], 24), arch(s, 24)], 0x2c3a44);
  });
  for (const s of ribs) m.patch([arch(s - 1.6, 25), arch(s + 1.6, 25)], pale);
  for (const s of run) lid(m, arch(s, 25), plate);
  // The old control tower stands on the other side, dark but for its top floor.
  const tower = upright(y, 1560, 88, Z, [0, 0, 1]);
  panel(y, tower, 58, 44, [-6, 36], plate, { round: 6, bevel: 3 });
  panel(y, tower, 40, 32, [34, 52], weathered, { round: 5, bevel: 3 });
  panel(y, tower, 52, 40, [51, 60], pale, { round: 6, bevel: 2 });
  for (const [v, out] of [
    [108.4, 1],
    [67.6, -1],
  ])
    // prettier-ignore
    panel(y, upon(y, 1560, v, Z + 55.6, [0, out, 0]), 38, 3.4, [-2, 0.8], paint.window, { glow: 1.2 });
  rod(pen, [x(1572), 88, Z + 58], [x(1572), 88, Z + 96], 1.2, deep, { n: 6 });
  m.box(x(1572), 88, Z + 97, 2.6, 2.6, 2.6, paint.dock, 1.6);
}

// ── Bow and stern ───────────────────────────────────────────────────────

/** The visitors' pier: a truss with a walk through it and berths at its end. */
function pier(y: Yard) {
  const { pen, m, x } = y;
  const face = upon(y, 172, 0, 0, [1, 0, 0]);
  tube(pen, [[x(200), 214], [x(166), 206], [x(150), 178]], [plate, pale], { n: 24, cap: deep, ends: 'last' }); // prettier-ignore
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6;
    panel(y, { ...face, o: [x(172) * y.k, 205 * Math.cos(a) * y.k, 205 * Math.sin(a) * y.k] }, 16, 16, [0, 14], weathered, { round: 4, bevel: 3 }); // prettier-ignore
  }
  // Halls in the end wall, lit for the guests.
  for (const v of sides) {
    const hall = upon(y, 150, v * 92, 0, [1, 0, 0]);
    panel(y, hall, 62, 124, [-8, 5], plate, { round: 6, bevel: 2 });
    decks(y.b, moved(y, hall, 0, 0, 7), thousandths(y, 46), thousandths(y, 104), 18, 9, { seed: `bow ${v}`, drop: 1, livery: steel }); // prettier-ignore
  }
  tube(pen, [[x(152), 46], [x(128), 40], [x(120), 26]], [plate, pale], { n: 20, ends: 'last' }); // prettier-ignore
  tube(pen, [[x(126), 11], [x(8), 11]], paint.window, { n: 12, glow: 0.45, ends: 'none' }); // prettier-ignore
  for (const v of sides) for (const w of sides) rod(pen, [x(140), v * 20, w * 20], [x(6), v * 20, w * 20], 2.6, plate, { n: 6 }); // prettier-ignore
  for (const s of spread(8, 16, 114)) {
    hoop(pen, 'x', [x(s), 0, 0], 13, 5, 3, pale, { n: 16 });
    for (const a of [0.785, 2.356, 3.927, 5.498])
      rod(pen, [x(s), 12 * Math.cos(a), 12 * Math.sin(a)], [x(s), 28 * Math.cos(a), 28 * Math.sin(a)], 1.8, deep, { n: 5 }); // prettier-ignore
  }
  hoop(pen, 'x', [x(5), 0, 0], 24, 16, 10, pale, { n: 24, rim: weathered });
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    m.box(x(1.4), 24 * Math.cos(a), 24 * Math.sin(a), 2.6, 5, 5, paint.dock, 1.6);
  }
  // Two shuttles of 22 m at their berths.
  for (const v of sides) {
    const s = v > 0 ? 34 : 62;
    rod(pen, [x(s), v * 12, 0], [x(s), v * 40, 0], 3.4, plate, { n: 8 });
    const boat = body(y, [[s - 11, 0.8, 0, -2, -1, 2, 0], [s - 6, 4, 2.6, -3, 0, 3, 0], [s + 9, 4, 2.6, -3, 0, 3, 0], [s + 11, 3, 2, -2, 0, 3, 0]], v * 44); // prettier-ignore
    lay(y, boat, (_, turn) => (turn > 0.5 ? deep : 0xdfe8ef), { step: 4, n: 16, tail: paint.drive });
  }
}
/** The drives: a box bolted on a sawn end, tanks round it, and five bells that never matched. */
function drives(y: Yard) {
  const { b, m, pen, x } = y,
    roll = random('hss-aurora drives');
  const t = (v: number) => thousandths(y, v);
  const box = (s0: number, s1: number, v: number, z: number, tint: number, cap = deep) =>
    block(b, upon(y, s1, 0, 0, [-1, 0, 0]), [t(-v), t(v)], [t(-z), t(z)], [t(s0 - s1), 0], tint, { round: t(26), bevel: t(12), cap }); // prettier-ignore
  box(2400, 2500, 366, 300, weathered);
  box(2490, 2690, 330, 268, plate);
  box(2680, 2716, 352, 288, pale);
  box(2710, 2790, 250, 206, deep);
  // Slabs on its four walls, bands of windows for the engineers, and bolts as big as houses.
  for (const [out, half, across] of [
    [[0, 0, 1], 268, 300],
    [[0, 0, -1], 268, 300],
    [[0, 1, 0], 330, 236],
    [[0, -1, 0], 330, 236],
  ] as [Vec3, number, number][]) {
    const at = (s: number, v: number, h: number) =>
      upright(y, s, out[1] ? out[1] * h : v, out[2] ? out[2] * h : v, out);
    for (const s of [2538, 2592, 2646])
      for (const v of [-0.66, 0, 0.66])
        if (roll() > 0.12) panel(y, at(s, v * across, half), 48, across * 0.6, [-4, 4 + roll() * 9], pick(roll, [plate, pale, weathered, deep]), { round: 4, bevel: 3 }); // prettier-ignore
    for (const v of spread(6, -across, across)) {
      panel(y, at(2450, v, out[1] ? 366 : 300), 34, 34, [-4, 12], pale, { round: 8, bevel: 4 });
      panel(y, at(2450, v, out[1] ? 366 : 300), 16, 16, [10, 22], deep, { round: 5 });
    }
    // Braces from the box to the rock, and none in the line of fire of the keel.
    for (const v of [-0.75, -0.25, 0.25, 0.75]) {
      const a = Math.atan2(out[2] * 390 + (out[1] ? v * across : 0), out[1] * 470 + (out[2] ? v * across : 0)),
        foot = skin(2290, a).at;
      const head: Vec3 = [x(2420), out[1] ? out[1] * 350 : v * across, out[2] ? out[2] * 285 : v * across];
      rod(pen, [x(2290), foot[1], foot[2]], head, 11, deep, { n: 8 });
      ball(pen, x(2290), foot[1], foot[2], 20, weathered, 0, 8);
    }
  }
  for (const side of sides) {
    for (const z of [-96, 96]) {
      ball(pen, x(2752), side * 306, z, 82, z > 0 ? pale : plate, 0, 20);
      hoop(pen, 'x', [x(2752), side * 306, z], 82, 9, 12, weathered, { n: 24 });
      pipe(pen, [[x(2752), side * 232, z], [x(2790), side * 200, z], [x(2820), side * 176, z]], 9, deep, { n: 8 }); // prettier-ignore
    }
    for (const z of sides) mainDrive(b, 1000, side * t(150), z * t(120), t(212), t(212), t(230), { petals: 7, livery: steel }); // prettier-ignore
    for (const z of sides) rod(pen, [x(2700), side * 262, z * 214], [x(2920), side * 240, z * 196], 7, deep, { n: 6 });
    rod(pen, [x(2920), side * 240, -196], [x(2920), side * 240, 196], 7, deep, { n: 6 });
  }
  for (const z of sides) rod(pen, [x(2920), -240, z * 196], [x(2920), 240, z * 196], 7, deep, { n: 6 });
  mainDrive(b, 990, 0, 0, t(108), t(108), t(180), { petals: 5, livery: steel });
  for (const v of sides) m.box(x(2716), v * 340, 0, 8, 14, 14, paint.dock, 1.6);
}

// ── What holds her together ─────────────────────────────────────────────

/** Four girders run over the rock from end to end, between the sawn faces.
 * They are what keeps the drives from pushing the rock apart. */
function girders(y: Yard) {
  const { pen, k } = y,
    half = 30;
  for (const a of [0.72, Math.PI - 0.72, Math.PI + 0.72, -0.72]) {
    const nodes = spread(11, 300, 2430).map((s) => {
      // As high as the highest ground near by, so no hump swallows a beam.
      const [, v, z] = smooth(s, a),
        long = Math.hypot(v, z),
        reach = Math.max(...[-90, -45, 0, 45, 90].map((d) => Math.hypot(...skin(Math.max(171, s + d), a).at.slice(1)))),
        p = upright(y, s, (v * reach) / long, (z * reach) / long, [0, v, z]);
      return { p, at: (l: number, h: number) => moved(y, p, 0, l, h).o.map((n) => n / k) as Vec3 };
    });
    nodes.forEach(({ p, at }, i) => {
      panel(y, p, 46, 92, [-110, 6], weathered, { round: 8, bevel: 5 });
      for (const l of [-half, half]) panel(y, moved(y, p, 0, l), 30, 24, [0, 30], plate, { round: 5, bevel: 4 });
      const next = nodes[i + 1];
      if (!next) return;
      for (const l of [-half, half]) {
        rod(pen, at(l, 18), next.at(l, 18), 8, plate, { n: 6 });
        rod(pen, at(l, 16), next.at(-l, 16), 4, deep, { n: 5 });
      }
    });
  }
}
/** Patches over cracks, old dishes, and lamps that show how large she is. */
function repairs(y: Yard) {
  const { pen, m, k } = y,
    roll = random('hss-aurora repairs');
  for (let i = 0; i < 26; i++) {
    const s = 320 + ((i * 0.618) % 1) * 1960,
      // Beside the girders, and never on a sawn face.
      corner = 0.72 + (roll() < 0.5 ? -1 : 1) * (0.2 + roll() * 0.1),
      a = [corner, Math.PI - corner, Math.PI + corner, -corner][i % 4],
      p = onRock(y, s, a),
      [l, w] = [46 + roll() * 60, 34 + roll() * 40];
    if (skin(s, a).sawn) continue;
    if (i % 5 === 4) {
      // A dish that no longer listens to anything.
      const at = (h: number) => moved(y, p, 0, 0, h).o.map((n) => n / k) as Vec3;
      panel(y, p, 26, 26, [-16, 8], plate, { round: 5, bevel: 3 });
      rod(pen, at(4), at(30), 3.4, deep, { n: 6 });
      const ring = (r: number, h: number) =>
        Array.from({ length: 19 }, (_, j) => moved(y, p, r * Math.cos((j * Math.PI) / 9), r * Math.sin((j * Math.PI) / 9), h).o.map((n) => n / k) as Vec3); // prettier-ignore
      m.patch([ring(0.1, 30), ring(14, 33), ring(26, 42)], pale);
      continue;
    }
    panel(y, p, l, w, [-24, 7], pick(roll, [plate, pale, weathered, deep]), { round: 5, bevel: 3 });
    panel(y, moved(y, p, l * 0.3, w * 0.2), l * 0.7, w * 0.6, [-20, 12], pick(roll, [plate, weathered]), { round: 4, bevel: 3 }); // prettier-ignore
    if (i % 3 === 0) panel(y, moved(y, p, -l * 0.36, 0, 7), 4, 4, [-1, 5], paint.dock, { glow: 1.5 });
  }
}

export function geometry() {
  const y = yard(3000);
  crust(y);
  for (const side of sides) for (const s of DOCKS) cutMouth(y.b, dock(y, s, side));
  for (const side of sides) flank(y, side);
  destroyer(y);
  for (const up of sides) gunDeck(y, up);
  gallery(y);
  pier(y);
  drives(y);
  girders(y);
  repairs(y);
  return y.done();
}
