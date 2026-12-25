import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { ball, pipe, rod as strut, spread, type Span } from '../fitting/shapes';
import { HullBuilder } from '../aurora/mesh';
import { U, at, fillet, mirror, sides, sweep, type P2 } from '../hull-kit';
import { yard, type Yard } from './craft-kit';
import {
  block,
  cutMouth,
  decks,
  dockMouth,
  hatch,
  hullNumber,
  jet,
  mainDrive,
  on,
  paint,
  place,
  rod,
  shift,
  turretPad,
  type Mouth,
  type Place,
} from './us-kit';

// The insurrection cruiser, 1,000 m, so a thousandth is one metre. She is the
// battleship's squared bar cut short, from the plans of a class the United
// Systems gave up. The rebels welded her from two hulls of different widths.
// Between them is a thin waist round the reactors with hardly any armor on
// it, and that is where she breaks. Guns stand in one row on each face.
const rust = 0xb5662c,
  bone = 0xe3d7b9,
  primer = 0x7a5a44,
  WELD = 0xf0bf68;

/** A stretch of bar: where it runs, half its beam and height, and how high its middle lies. */
type Bar = { s: Span; y: number; z: number; mid: number; cut: number };
const fore: Bar = { s: [46, 470], y: 73, z: 60, mid: 0, cut: 17 },
  aft: Bar = { s: [636, 952], y: 78, z: 61, mid: -3, cut: 8 };
const waist = { s: [462, 644] as Span, y: 45, z: 36 };
const collars: { s: number; bar: Bar; lift: number }[] = [
  { s: 100, bar: fore, lift: 10 },
  { s: 262, bar: fore, lift: 9 },
  { s: 424, bar: fore, lift: 10 },
  { s: 668, bar: aft, lift: 6 },
  { s: 834, bar: aft, lift: 7 },
  { s: 948, bar: aft, lift: 5 },
];
const section = ([, y, z, cut]: number[]) =>
  fillet(
    mirror([
      [y - cut, -z],
      [y, cut - z],
      [y, z - cut],
      [y - cut, z],
    ]),
    3,
    2,
  );

/** One of the four faces. A spot on it is a station, a way across and a height over the bar. */
type Face = { name: string; out: Vec3; deck: boolean };
const faces: Face[] = [
  { name: 'deck', out: [0, 0, 1], deck: true },
  { name: 'keel', out: [0, 0, -1], deck: true },
  { name: 'port', out: [0, 1, 0], deck: false },
  { name: 'starboard', out: [0, -1, 0], deck: false },
];
const spot = ({ out, deck }: Face, bar: Bar, s: number, across: number, h = 0): Place =>
  deck ? place(s, across, bar.mid + out[2] * (bar.z + h), out) : place(s, out[1] * (bar.y + h), bar.mid + across, out);
/** The same on a side, for lettering. */
const board = (face: Face, bar: Bar, s: number, across: number, h: number): Place => {
  const p = spot(face, bar, s, across, h);
  return face.out[1] > 0 ? { ...p, f: [-1, 0, 0], l: [0, 0, 1] } : { ...p, l: [0, 0, 1] };
};

/** The row of guns on every face: stations of the seats, and their height over
 * the bar. They are low, so each gun can fire dead ahead over the next. */
const row = {
  mac: { s: [195, 780], h: 3 },
  mini: { s: [64, 300, 380, 905], h: 3 },
  small: { s: [122, 240, 340, 705, 930, 84, 408, 860], h: 2.6 },
};

// ── Rebel paint ─────────────────────────────────────────────────────────

/** One pull of a wide brush: from and to as station and way across, and how wide. */
type Stroke = { faces: string[]; from: P2; to: P2; wide: number; tint: number };
const strokes: Stroke[] = [
  { faces: ['port', 'starboard'], from: [138, -62], to: [226, 62], wide: 34, tint: rust },
  { faces: ['port', 'starboard'], from: [186, -62], to: [274, 62], wide: 20, tint: bone },
  { faces: ['port', 'starboard'], from: [330, 34], to: [452, 24], wide: 30, tint: rust },
  { faces: ['port', 'starboard'], from: [690, -8], to: [944, 6], wide: 46, tint: bone },
  { faces: ['port', 'starboard'], from: [742, -38], to: [900, -42], wide: 16, tint: rust },
  { faces: ['deck'], from: [110, -66], to: [250, 66], wide: 44, tint: rust },
  { faces: ['deck'], from: [180, -66], to: [320, 66], wide: 22, tint: bone },
  { faces: ['deck'], from: [676, 40], to: [930, 32], wide: 36, tint: rust },
  { faces: ['keel'], from: [660, -30], to: [900, 34], wide: 40, tint: bone },
];
/** The hairs of a brush: thin strips side by side that start and stop where they like. */
const hairs = strokes.flatMap(({ from, to, wide, tint, faces: on }, j) => {
  const roll = random(`stroke-${j}`),
    long = Math.hypot(to[0] - from[0], to[1] - from[1]),
    [c, d] = [(to[0] - from[0]) / long, (to[1] - from[1]) / long],
    n = Math.round(wide / 4.4);
  return Array.from({ length: n }, (_, i) => {
    const near = (i / n - 0.5) * wide,
      far = ((i + 0.99) / n - 0.5) * wide,
      start = -roll() * 22,
      end = long + roll() * 30 - 8;
    const corner = (f: number, l: number): P2 => [from[0] + f * c - l * d, from[1] + f * d + l * c];
    return { on, tint, ring: [corner(start, near), corner(end, near), corner(end, far), corner(start, far)] };
  });
});
/** What of a strip lies on a plate: the strip cut back along the plate's four edges. */
function clip(ring: P2[], s: Span, l: Span) {
  let left = ring;
  for (const [axis, limit, side] of [
    [0, s[0], 1],
    [0, s[1], -1],
    [1, l[0], 1],
    [1, l[1], -1],
  ])
    left = left.flatMap((p, i) => {
      const q = left[(i + 1) % left.length],
        a = (p[axis] - limit) * side,
        c = (q[axis] - limit) * side,
        t = a / (a - c);
      const meet: P2[] = a * c < 0 ? [[p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]] : [];
      return a >= 0 ? [p, ...meet] : meet;
    });
  return left;
}

// ── Plating ─────────────────────────────────────────────────────────────

const { plate, pale, weathered, deep } = paint;
const stock = [plate, plate, plate, plate, pale, pale, weathered, weathered, deep, deep],
  scrap = [...stock, primer, 0x9a927f];
/** Lanes of slabs on one face. No two yards sent the same plates, and some never came. */
function plating(b: HullBuilder, face: Face, bar: Bar, rebel: boolean) {
  const roll = random(`cruiser-${face.name}-${bar.s[0]}`),
    reach = (face.deck ? bar.y : bar.z) - bar.cut - 1;
  const lanes = bar === fore ? [-1, -0.62, -0.2, 0.2, 0.62, 1] : [-1, -0.5, 0, 0.5, 1];
  lanes.slice(1).forEach((end, i) => {
    const l: Span = [lanes[i] * reach + 0.5, end * reach - 0.5];
    let s = bar.s[0] + 2;
    while (s < bar.s[1] - 6) {
      const to = Math.min(bar.s[1] - 1, s + 16 + roll() * 30),
        run: Span = [s + 0.5, to - 0.5],
        middle = (s + to) / 2,
        half = (run[1] - run[0]) / 2,
        h = 1 + roll() * 1.6;
      s = to;
      const tint = pick(roll, rebel ? scrap : stock);
      if (rebel && roll() < 0.07) {
        // A gap, with the pipes of the ship showing through.
        for (const k of [-0.28, 0.02, 0.3])
          rod(b, spot(face, bar, middle, (l[0] + l[1]) / 2 + k * (l[1] - l[0]), 0.3), [-half, half], 1 + roll(), pick(roll, [primer, paint.weathered, paint.pale]), { n: 6 }); // prettier-ignore
        continue;
      }
      block(b, spot(face, bar, middle, 0), [-half, half], l, [-1, h], tint, { round: 0, bevel: 0.6 });
      if (!rebel) continue;
      for (const { on: where, ring, tint: color } of hairs) {
        if (!where.includes(face.name)) continue;
        const left = clip(ring, [run[0] + 0.6, run[1] - 0.6], [l[0] + 0.6, l[1] - 0.6]);
        const points = left.map(([f, a]) => spot(face, bar, f, a, h + 0.14).o);
        for (let j = 1; j < points.length - 1; j += 2)
          b.quad(points[0], points[j], points[j + 1], points[Math.min(j + 2, points.length - 1)], color);
      }
    }
  });
}
/** The four long edges: slabs on the cut corners of the fore hull, heavy rods on the after one. */
function edges(b: HullBuilder, bar: Bar) {
  const roll = random(`edge-${bar.s[0]}`);
  for (const y of sides)
    for (const z of sides) {
      const p = (s: number) => place(s, y * (bar.y - bar.cut / 2), bar.mid + z * (bar.z - bar.cut / 2), [0, y, z]);
      for (let s = bar.s[0] + 1; s < bar.s[1] - 4;) {
        const to = Math.min(bar.s[1], s + 34 + roll() * 40),
          half = (to - s) / 2 - 0.6,
          tint = pick(roll, stock);
        if (bar === fore)
          block(b, p((s + to) / 2), [-half, half], [-10.6, 10.6], [-1, 1.4 + roll()], tint, { round: 0, bevel: 0.6 }); // prettier-ignore
        else rod(b, p((s + to) / 2), [-half, half], 6.4, tint, { n: 10 });
        s = to;
      }
    }
}
/** The end wall of a hull: slabs round whatever comes out of it, and braces
 * to the beams of the waist. The last pair is
 * half the opening, and `ahead` is 1 for a wall that looks forward. */
function bulkhead(b: HullBuilder, bar: Bar, s: number, ahead: number, [y, z]: P2) {
  const p = place(s, 0, bar.mid, [ahead, 0, 0], [0, 1, 0]),
    roll = random(`wall-${s}`);
  const slab = (f: Span, l: Span) =>
    block(b, p, f, l, [-1, 1.4 + roll() * 1.8], pick(roll, stock), { round: 0, bevel: 0.6 });
  const top = bar.z - 2,
    out = bar.y - 2;
  for (const side of sides) {
    const span = (a: number, c: number): Span => (side > 0 ? [a, c] : [-c, -a]);
    for (let i = 0; i < 4; i++) {
      const w = (out - bar.cut) / 2;
      slab([(i - 2) * w + 0.6, (i - 1) * w - 0.6], span(z, top));
    }
    for (let i = 0; i < 3; i++) {
      const h = (z * 2) / 3;
      slab(span(y, out), [i * h - z + 0.6, (i + 1) * h - z - 0.6]);
    }
    decks(b, shift(p, side * (y + out) * 0.5, 0, 3.4), (out - y) * 0.6, 10.5, 3, 5, { seed: `wall-${s}`, drop: 2 });
  }
}
/** A raised collar: slabs and corner posts, with the jets that turn her in every other one. */
function collar(b: HullBuilder, { s, bar, lift }: (typeof collars)[number], i: number, rebel: boolean) {
  const size = [bar.y + 2.4, bar.z + 2.4, bar.cut];
  sweep(b, [[s - 7.4, ...size], [s + 7.4, ...size]], section, paint.recess, { step: 20, z: bar.mid }); // prettier-ignore
  for (const y of sides)
    for (const z of sides) {
      const post = place(s, y * (bar.y - bar.cut / 2), bar.mid + z * (bar.z - bar.cut / 2), [0, y, z]);
      block(b, post, [-8, 8], [-bar.cut * 0.5 - 5, bar.cut * 0.5 + 5], [-2, bar === fore ? 6 : 4.4], paint.pale, { round: 2, bevel: 1.4 }); // prettier-ignore
    }
  for (const face of faces) {
    const p = spot(face, bar, s, 0),
      reach = (face.deck ? bar.y : bar.z) - bar.cut - 4;
    for (const side of sides) {
      const cheek = (a: number, c: number): Span => (side > 0 ? [a, c] : [-c, -a]);
      // One slab of the last fore collar was never fitted, so its frame shows.
      if (rebel && i === 2 && face.name === 'deck' && side < 0) {
        for (const l of spread(5, 8, reach - 4))
          rod(b, shift(p, 0, side * l, 3.4), [-7, 7], 1.6, l > 30 ? primer : paint.weathered, { n: 6 });
        continue;
      }
      const tint = rebel && (i + (side > 0 ? 1 : 0)) % 3 === 1 ? 0x9a927f : paint.plate;
      block(b, p, [-8, 8], cheek(7, reach), [-0.5, lift], tint, { round: 1.6, bevel: 1.4 });
      if (i % 2) {
        const bed = shift(p, 0, side * (reach * 0.54), lift);
        block(b, bed, [-6, 6], [-8.4, 8.4], [-0.5, 0.5], paint.deep, { round: 0, bevel: 0.4, cap: paint.weathered });
        for (const f of sides) jet(b, shift(bed, 0, f * 4.2, 0.4), 2.7, { n: 10 });
      } else {
        block(b, p, [-4.6, 4.6], cheek(12, reach - 7), [lift - 0.5, lift + 0.7], paint.weathered, { round: 0, bevel: 0.5 }); // prettier-ignore
        block(b, shift(p, 0, side * reach * 0.5, lift + 0.7), [-3, 3], [-0.4, 0.4], [-0.1, 0.3], paint.dock, { round: 0, glow: 1.4 }); // prettier-ignore
      }
    }
  }
}

// ── The waist ───────────────────────────────────────────────────────────

const COOLANT = 0x4d86b8;
/** Three reactors in an open frame, a few thin plates and all her pipes. */
function middle(y: Yard, rebel: boolean) {
  const { b, pen, x } = y,
    [s0, s1] = waist.s,
    roll = random('cruiser-waist');
  const core = [waist.y - 9, waist.z - 8, 12];
  sweep(b, [[s0, ...core], [s1, ...core]], section, paint.recess, { step: 60 }); // prettier-ignore
  // Every reactor is a drum across the ship, with coolant that glows at its rim.
  const cells = [492, 552, 612];
  for (const s of cells)
    for (const side of sides) {
      const face = place(s, side * (waist.y - 9), 0, [0, side, 0]);
      const ring = (r: number, u: number) =>
        Array.from({ length: 25 }, (_, i) =>
          on(face, r * Math.cos((i * Math.PI) / 12), r * Math.sin((i * Math.PI) / 12), u),
        );
      b.patch([ring(22, -2), ring(22, 6), ring(20, 8)], paint.plate);
      b.patch([ring(20, 8), ring(17.4, 8)], COOLANT, 0.7);
      b.patch([ring(17.4, 8), ring(15, 10), ring(6, 11)], paint.weathered);
      b.patch([ring(6, 11), ring(5, 12), ring(0.01, 12)], paint.pale);
      for (const a of spread(4, 0.8, 5.5))
        block(b, shift(face, 11 * Math.cos(a), 11 * Math.sin(a), 10.2), [-1.6, 1.6], [-1.6, 1.6], [-1, 1.4], paint.deep, { round: 0.4 }); // prettier-ignore
    }
  // Frames and four long beams carry the whole ship.
  for (const s of [472, 522, 582, 636]) {
    const size = [waist.y + 4, waist.z + 4, 14];
    sweep(b, [[s - 4, ...size], [s + 4, ...size]], section, paint.weathered, { step: 20, cap: paint.deep }); // prettier-ignore
  }
  for (const v of sides)
    for (const w of sides) {
      const beam = place((s0 + s1) / 2, v * (waist.y - 1), w * (waist.z - 1), [0, v, w]);
      block(b, beam, [-92, 92], [-6, 6], [-5, 4], paint.pale, { round: 1.4, bevel: 1 });
      for (const f of [-62, -28, 30, 60]) block(b, beam, [f - 4, f + 4], [-7, 7], [-5, 5.2], paint.deep, { round: 1 });
    }
  // Braces from the end walls, so that the beams do not tear out of them.
  for (const v of sides)
    for (const w of sides)
      for (const [wall, foot, bar] of [
        [470, 500, fore],
        [636, 606, aft],
      ] as [number, number, Bar][]) {
        const tip: Vec3 = [x(wall), v * (bar.y - 14), w * (bar.z - 6) + bar.mid];
        strut(pen, tip, [x(foot), v * (waist.y + 2), w * (waist.z + 1)], 2.4, paint.deep, { n: 6 });
      }
  // Seats for shield emitters along the crown. The rebels had none left to put on them.
  for (const s of [497, 552]) block(b, place(s, 0, 39), [-3.4, 3.4], [-3.4, 3.4], [-6, 0], paint.pale, { round: 0.6, bevel: 0.4, cap: paint.deep }); // prettier-ignore
  // Thin plates over some bays of the crown and the keel, and none over others.
  for (const face of faces.slice(0, 2))
    for (const [s, half] of [
      [497, 21],
      [552, 26],
      [609, 23],
    ])
      for (const side of sides) {
        if (rebel && roll() < 0.4) continue;
        const l: Span = side > 0 ? [1, waist.y - 10] : [10 - waist.y, -1];
        const p = place(s, 0, face.out[2] * (waist.z - 3), face.out);
        block(b, p, [-half, half], l, [-1, 1.6], pick(roll, rebel ? scrap : stock), { round: 0, bevel: 0.5 });
      }
  // The pipes: laid in a hurry, round everything that was in the way.
  const run = (side: number, points: number[][], r: number, tint: number) =>
    pipe(pen, points.map(([s, v, z]): Vec3 => [x(s), side * v, z]), r, tint, { n: 8 }); // prettier-ignore
  for (const side of sides) {
    run(side, [[454, 66, 30], [478, 66, 30], [492, 58, 25], [596, 58, 25], [612, 64, 32], [650, 64, 32]], 2.6, rebel ? rust : paint.weathered); // prettier-ignore
    run(side, [[454, 60, -34], [500, 60, -26], [650, 60, -26]], 3.2, paint.pale); // prettier-ignore
    run(side, [[454, 67, 22], [484, 60, 18], [560, 60, 18], [574, 60, -18], [650, 66, -18]], 1.6, primer); // prettier-ignore
    run(side, [[456, 24, 52], [476, 24, 46], [632, 24, 46], [650, 24, 50]], 2.2, paint.weathered); // prettier-ignore
    run(side, [[456, 14, -52], [482, 14, -45], [640, 14, -45]], 2.8, primer); // prettier-ignore
    for (const s of [508, 548, 588]) strut(pen, [x(s), side * 60, -26], [x(s), side * 48, -30], 1.2, paint.deep);
    // One shield emitter on each side, where the plans ask for six.
    const seat = place(536, side * 50, 34, [0, side, 1]);
    block(b, seat, [-5, 5], [-5, 5], [-6, 2], paint.deep, { round: 1.4, bevel: 0.8 });
    ball(pen, ...(on(seat, 0, 0, 3.4).map((v) => v / y.k) as Vec3), 2.6, COOLANT, 0.8, 12);
  }
}

/** The bead where the two hulls were joined: thick, bright and never straight. */
function weld(b: HullBuilder) {
  const roll = random('cruiser-weld'),
    s = 640.5;
  const outline = section([0, waist.y + 9, waist.z + 9, 15]);
  // Fine enough that no lump is longer than a few metres.
  const loop = outline.flatMap((p, i) => {
    const q = outline[(i + 1) % outline.length],
      n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3.4));
    return Array.from({ length: n }, (_, j): P2 => [p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]);
  });
  const ring = (off: number, lift: number) => {
    const spots = loop.map(([y, z]): Vec3 => {
      const k = 1 + (lift + roll() * 2.4) / Math.hypot(y, z);
      return [at(s + off + (roll() - 0.5) * 2.6), y * k * U, z * k * U];
    });
    return [...spots, spots[0]];
  };
  b.patch([ring(-7, -7), ring(-3.4, 0), ring(0, 2), ring(3.4, 0), ring(5, -7)], WELD, 0.12);
}

// ── Bow, stern and small things ─────────────────────────────────────────

/** The cannon comes out of the bow between four jaws. */
function bow(b: HullBuilder, rebel: boolean) {
  const tube = (r: number, s0: number, r1: number, s1: number, tint: number, glow = 0) =>
    b.lathe(0, 0, 0, [[r * U, at(s0)], [r1 * U, at(s1)]], tint, glow, 'x', 28); // prettier-ignore
  tube(18, 0, 23, 3, paint.pale);
  tube(23, 3, 23, 13, paint.plate);
  tube(23, 13, 19.4, 15, paint.deep);
  for (const s of [15, 25, 35]) {
    tube(19.4, s, 19.4, s + 4, paint.deep);
    tube(19.4, s + 4, 19.4, s + 5.4, paint.drive, 0.7);
    tube(19.4, s + 5.4, 21, s + 6, paint.weathered);
    tube(21, s + 6, 21, s + 10, paint.weathered);
    tube(21, s + 10, 19.4, s + 10.01, paint.deep);
  }
  tube(18, 0, 13, 2, paint.plate);
  for (let i = 0; i < 6; i++) {
    const s = 2 + i * 9;
    tube(13, s, 13, s + 7, i % 2 ? paint.deep : paint.recess);
    tube(13, s + 7, 12, s + 7.4, paint.deep);
    tube(12, s + 7.4, 12, s + 8.6, paint.drive, 0.9 - i * 0.13);
    tube(12, s + 8.6, 13, s + 9, paint.deep);
  }
  tube(13, 56, 0.01, 56.2, paint.recess);
  const front = place(46, 0, 0, [1, 0, 0], [0, 1, 0]);
  for (const side of sides) {
    const span = (a: number, c: number): Span => (side > 0 ? [a, c] : [-c, -a]);
    // Above and below, then to both sides. The jaws are not of one make.
    block(b, front, [-44, 44], span(25, 57), [-4, 25], paint.plate, { round: 6, bevel: 5, cap: paint.deep });
    block(b, front, [-30, 30], span(30, 50), [20, 27.6], side > 0 && rebel ? bone : paint.weathered, { round: 4, bevel: 2 }); // prettier-ignore
    block(b, front, span(27, 70), [-21, 21], [-4, 19], side > 0 || !rebel ? paint.plate : 0x9a927f, { round: 6, bevel: 4, cap: paint.deep }); // prettier-ignore
    for (const l of [-9, 0, 9])
      block(b, shift(front, side * 49, l, 19), [-14, 14], [-2, 2], [-1, 1.2], paint.weathered, { round: 1 });
    for (const w of sides)
      block(b, shift(front, side * 36, w * 41, 25), [-1.4, 1.4], [-1.4, 1.4], [-1, 0.8], paint.dock, { round: 0, glow: 1.6 }); // prettier-ignore
  }
}
/** Two square drives from the plans, and two round ones from some other ship. */
function stern(b: HullBuilder, rebel: boolean) {
  for (const side of sides) mainDrive(b, 1000, side * 46, aft.mid, 58, 96, 62, { square: 1 });
  for (const z of [27, -33]) {
    mainDrive(b, 990, 0, z, 34, 34, 56, { petals: rebel ? 5 : 8, square: rebel ? 0 : 1 });
    for (const side of sides) rod(b, place(956, side * 10, z), [-16, 16], 2, rebel ? primer : paint.weathered);
  }
}
/** A hatch for people on four legs: 6 m wide and 2.8 m high, with a sill and a lamp. */
function gontHatch(b: HullBuilder, p: Place) {
  block(b, p, [-4, 4], [-2.2, 2.4], [-3, 0.6], paint.pale, { round: 1.1, bevel: 0.4 });
  block(b, p, [-3, 3], [-1.4, 1.4], [0, 0.9], paint.recess, { round: 0.8, bevel: 0 });
  for (const side of sides) block(b, p, side > 0 ? [0.1, 2.8] : [-2.8, -0.1], [-1.2, 1.2], [0.5, 1.2], paint.weathered, { round: 0.5, bevel: 0.2 }); // prettier-ignore
  block(b, shift(p, 0, -2.6), [-4, 4], [-0.4, 0.4], [-2, 2.4], paint.deep, { round: 0.2 });
  block(b, shift(p, 0, 3), [-1.8, 1.8], [-0.25, 0.25], [-2, 0.9], paint.window, { round: 0, glow: 1.4 });
}
/** A wide low hangar in each side, for shuttles and for a crowd on four legs. */
const hangar = (face: Face): Mouth => ({ p: board(face, fore, 336, -33, 0), w: 52, h: 13, depth: 46, proud: 4, decks: 1 }); // prettier-ignore

/** As the insurrection flies her, or as the class the United Systems retired. */
export function geometry(rebel = true) {
  const y = yard(1000),
    { b } = y;
  for (const bar of [fore, aft]) {
    const size = [bar.y, bar.z, bar.cut];
    sweep(b, [[bar.s[0], ...size], [bar.s[1], ...size]], section, paint.recess, { step: 80, z: bar.mid, cap: paint.deep }); // prettier-ignore
    for (const face of faces) plating(b, face, bar, rebel);
    edges(b, bar);
  }
  bulkhead(b, fore, 46, 1, [30, 27]);
  bulkhead(b, fore, 470, -1, [waist.y + 5, waist.z + 5]);
  bulkhead(b, aft, 636, 1, [waist.y + 11, waist.z + 11]);
  b.cutBore(0, 0, 13 * U, at(60), at(40), 24);
  for (const face of faces.slice(2)) cutMouth(b, hangar(face));
  bow(b, rebel);
  middle(y, rebel);
  if (rebel) weld(b);
  stern(b, rebel);
  collars.forEach((c, i) => collar(b, c, i, rebel));

  for (const face of faces) {
    const bar = (s: number) => (s < 500 ? fore : aft);
    for (const s of row.mac.s) turretPad(b, spot(face, bar(s), s, 0, row.mac.h), 'L', 1000, { drop: 7, flare: 1.36 });
    for (const s of row.mini.s) turretPad(b, spot(face, bar(s), s, 0, row.mini.h), 'M', 1000, { drop: 4, flare: 1.4 });
    for (const s of row.small.s)
      block(b, spot(face, bar(s), s, 0, row.small.h), [-3, 3], [-3, 3], [-3, 0], paint.pale, { round: 0.6, bevel: 0.5, cap: paint.deep }); // prettier-ignore

    // Lit decks, 3.5 m apart, vents and lockers. Both sides carry the same ones.
    const roll = random(`cruiser-kit-${face.deck}`);
    for (const [s, across] of [
      [150, 38],
      [292, -36],
      [350, 34],
      [724, -36],
      [880, 36],
    ])
      // prettier-ignore
      decks(b, spot(face, bar(s), s, across, 3.2), 22, 10.5, 3, 11, { seed: `${face.deck}-${s}`, drop: 3 });
    for (let i = 0; i < 26; i++) {
      const s = i < 14 ? 116 + i * 22 : 690 + (i - 14) * 21,
        across = (roll() < 0.5 ? -1 : 1) * (24 + roll() * 22),
        [l, w] = [2 + roll() * 4, 1.4 + roll() * 2];
      if (!face.deck && s > 300 && s < 370) continue;
      block(b, spot(face, bar(s), s, across, 1), [-l, l], [-w, w], [-1, 2 + roll() * 2], pick(roll, rebel ? scrap : stock), { round: 0.5, bevel: 0.5, cap: paint.deep }); // prettier-ignore
    }
  }
  for (const face of faces.slice(2)) {
    dockMouth(b, hangar(face));
    for (const [bar, s, across] of [
      [fore, 128, -34],
      [fore, 284, 37],
      [fore, 446, -20],
      [aft, 694, -44],
      [aft, 816, 40],
    ] as [Bar, number, number][])
      gontHatch(b, board(face, bar, s, across, 2.6));
    // Her old number, half under the new paint.
    const old = board(face, fore, 398, 33, 3);
    block(b, old, [-19, 19], [-9.4, 9.4], [-3, 0], paint.deep, { round: 2, bevel: 0.6 });
    hullNumber(b, old, '17', 13);
    if (rebel)
      for (const [l, from, to] of [
        [5.4, -19, 1],
        [1.2, -21, -4],
        [-3, -18, 2],
        [-7, -20, -5],
      ])
        // prettier-ignore
        block(b, shift(old, 0, l, 0.6), [from, to], [-1.9, 1.9], [-0.1, 0.2], rust, { round: 0 });
  }
  // The bridge is buried. The watch has a low hump before the waist, off the row of guns.
  const deck = spot(faces[0], fore, 448, 0);
  block(b, deck, [-13, 13], [-30, 30], [-1, 5], paint.plate, { round: 5, bevel: 2 });
  block(b, deck, [-9, 8], [-20, 20], [4, 8.6], rebel ? bone : paint.weathered, { round: 4, bevel: 1.6 });
  const watch: Place = { o: on(deck, 8.1, 0, 6.2), f: [0, -1, 0], l: [0, 0, 1], u: [1, 0, 0] };
  decks(b, watch, 26, 1.8, 1, 14, { seed: 'watch', drop: 1 });
  hatch(b, shift(deck, 0, 25, 5), 2.2);
  return y.done();
}
