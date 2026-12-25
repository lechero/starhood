import type { Vec3 } from '../../lib/astro/kepler';
import { rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { yard } from '../new-species/craft-kit';
import {
  bent, box, burner, cage, clad, CROWN, eye, face, festoon, level, mast, paint, panes, plated, plumbing, PORT, scatter, scrawl, seat, slab, STARBOARD, tank, warned, type Row,
} from './pirate-kit'; // prettier-ignore

// The pirate heavy freighter, 560 m, in metres: a mountain at the stern and a
// long flat hold before it, with a ramp for raiders at the bow and boilers
// along both sides. A whole gang lives in her.
const hold: Row[] = [
  [38, 0, 56, -2, -56, 9, 9],
  [58, 0, 64, 5, -60, 10, 11],
  [312, 0, 66, 5, -60, 10, 11],
  [326, 0, 68, 5, -60, 10, 11],
];
const base: Row[] = [
  [314, 0, 60, 30, -60, 12, 14],
  [338, 0, 74, 42, -60, 14, 16],
  [430, 0, 76, 46, -60, 14, 16],
  [496, 0, 74, 40, -58, 14, 16],
  [512, 0, 66, 30, -52, 12, 14],
];
/** The mountain: every storey stands a little aside from the one under it. */
const storeys: Row[][] = [
  [[334, 6, 40, 62, 38, 8, 9], [350, 6, 52, 76, 38, 10, 11], [440, 6, 52, 78, 38, 10, 11], [474, 6, 42, 62, 34, 8, 9]], // prettier-ignore
  [[356, -8, 28, 94, 70, 6, 8], [368, -8, 36, 104, 70, 7, 8], [430, -8, 34, 104, 70, 7, 8], [446, -8, 26, 90, 70, 6, 8]], // prettier-ignore
  [[374, 4, 16, 116, 98, 4, 5], [382, 4, 21, 124, 98, 4, 5], [414, 4, 21, 124, 98, 4, 5], [424, 4, 16, 112, 98, 4, 5]], // prettier-ignore
];
const gang = [paint.rust, paint.ember, paint.tar, paint.oil, paint.ash, paint.sand] as const;
/** An honest owner paints her: cream and gray, and the green of a trade guild. */
const guild = [0xbdb7a6, 0xb2ad9e, 0x9a9b95, 0xbdb7a6, 0x3f6f5c, 0xa9a698] as const;

/** As the pirates keep her, or as she was sold: whole, painted and unarmed. */
export function geometry(honest = false) {
  const tints = honest ? guild : gang,
    whole = honest ? { holes: 0, mended: 0.02 } : {};
  const y = yard(560),
    { x, pen } = y,
    hull = box(y, hold),
    stern = box(y, base);
  plated(y, hull, { seed: 'heavy freighter', size: [48, 29], thick: 1.3, tints, ends: false, ...whole });
  plated(y, stern, { seed: 'heavy freighter stern', size: [36, 26], thick: 1.3, tints, holes: 0.08, ...whole });

  // ── The mouth and the ramp ──
  const mouth = level(y, 38, 0, -29);
  const wall = face([[x(38), 47, -47], [x(38), -47, -47]], [[x(38), 47, -8], [x(38), -47, -8]], [x(60), 0, -29]); // prettier-ignore
  y.m.quad(wall.at(0, 0), wall.at(1, 0), wall.at(1, 1), wall.at(0, 1), paint.hollow);
  for (const side of sides) {
    // The cheeks beside the mouth, its posts, and the chains that hold the ramp.
    clad(y, face([[x(38), side * 34, -54], [x(38), side * 56, -50]], [[x(38), side * 34, -4], [x(38), side * 56, -10]], [x(60), 0, -29]), { seed: `cheek ${side}`, size: [12, 12], thick: 1.2, tints }); // prettier-ignore
    slab(y, level(y, 38, side * 33, -54), [-1, 4], [-2, 2], [0, 49], paint.warning);
    bent(
      y,
      [
        [x(36), side * 32, -12],
        [x(14), side * 32, -34],
        [x(4), side * 32, -53],
      ],
      0.7,
      paint.bare,
    );
    for (const s of [40, 48]) slab(y, level(y, s, side * 22, -9), [-1, 1], [-6, 6], [-0.6, 0.6], paint.lamp, 1.5);
  }
  slab(y, level(y, 38, 0, -7), [-1, 4], [-35, 35], [0, 5], paint.tar);
  warned(y, (a, b, c) => mouth(4 + c, a, b + 24.5), 66, 3.4, 0.4);
  // The hold behind the mouth: a floor with light on it.
  for (const [i, s] of spread(4, 41, 56).entries()) slab(y, level(y, s, 0, -53), [-1.6, 1.6], [-31, 31], [0, 0.6], i % 2 ? paint.ash : paint.steel, 0.25); // prettier-ignore
  const ramp = face(
    [
      [x(38), 31, -53],
      [x(38), -31, -53],
    ],
    [
      [x(2), 31, -59],
      [x(2), -31, -59],
    ],
    [x(20), 0, -70],
  );
  clad(y, ramp, { seed: 'ramp', size: [16, 9], thick: 0.9, tints: [paint.ash, paint.steel, paint.tar], holes: 0, mended: 0.3 }); // prettier-ignore
  y.m.quad([x(38), 31, -55.4], [x(38), -31, -55.4], [x(2), -31, -60], [x(2), 31, -60], paint.oil);
  slab(y, level(y, 0, 0, -60.4), [0, 5], [-32, 32], [0, 2.6], paint.warning);
  for (const side of sides) slab(y, (a, b, c) => ramp.at(0.5, 0.5, 0).map((v, i) => v + [-a, side * 31 + b, c + a * -0.1667][i]) as Vec3, [-18, 18], [-1, 1], [-1.6, 2.2], paint.rust); // prettier-ignore

  // ── The mountain ──
  const levels = storeys.map((rows) => box(y, rows, 0.1));
  for (const [i, form] of levels.entries()) {
    plated(y, form, { seed: `heavy freighter ${i}`, size: [26 - 5 * i, 18 - 4 * i], thick: 1.1 - 0.15 * i, tints, holes: 0.08 }); // prettier-ignore
    const [from, to] = [form.rows[1][0], form.rows[2][0]];
    for (const side of [PORT, STARBOARD]) panes(y, form, side, [from, to], [0.2, 0.5, 0.8], { seed: `mountain ${i} ${side}`, pitch: 5, size: [2, 1.5], lit: 0.3, lift: 1.6, tint: paint.lamp }); // prettier-ignore
    panes(y, form, CROWN, [form.rows[0][0], from], [0.2, 0.35, 0.5, 0.65, 0.8], { seed: `front ${i}`, pitch: 4, size: [1.2, 3], lit: 0.5, lift: 1.7, tint: paint.lamp }); // prettier-ignore
  }
  for (const side of [PORT, STARBOARD]) {
    panes(y, stern, side, [340, 494], [0.3, 0.62, 0.86], { seed: `stern ${side}`, pitch: 6, size: [2.2, 1.5], lit: 0.22, lift: 1.9, tint: paint.lamp }); // prettier-ignore
    panes(y, hull, side, [64, 306], [0.82], {
      seed: `hold ${side}`,
      pitch: 6,
      size: [2.2, 1.4],
      lit: 0.4,
      lift: 1.9,
      tint: paint.lamp,
    });
  }
  // Chimneys and masts on the summit.
  for (const [s, v, z, tall, r] of [
    [436, 24, 78, 26, 4],
    [448, 14, 74, 18, 3.2],
    [452, -14, 72, 24, 3.6],
    [416, -26, 100, 14, 2.4],
  ]) {
    // prettier-ignore
    rod(pen, [x(s), v, z - 6], [x(s), v, z + tall], r, paint.tar, { n: 10 });
    rod(pen, [x(s), v, z + tall - 3], [x(s), v, z + tall], r * 1.2, paint.ember, { n: 10 });
    rod(pen, [x(s), v, z + tall], [x(s), v, z + tall + 0.4], r * 0.85, paint.lamp, { n: 10, glow: 0.8 });
  }
  mast(y, [x(398), 6, 122], [x(402), 7, 143], 1.1, { bars: 5, lamp: paint.alarm, seed: 'heavy' });
  mast(y, [x(386), -8, 122], [x(378), -16, 138], 0.7, { bars: 3, seed: 'heavy two' });
  mast(y, [x(362), 44, 74], [x(352), 58, 100], 0.8, { bars: 3, lamp: paint.lamp, seed: 'heavy three' });

  // ── The boilers ──
  for (const side of sides)
    for (const [i, s] of [102, 190, 278].entries()) {
      const r = side > 0 || i !== 1 ? 20.5 : 16,
        v = side * (99 - r),
        tint = honest ? guild[(i + 4) % 5] : [paint.ember, paint.sand, paint.rust][(i + (side > 0 ? 0 : 1)) % 3];
      tank(y, [s - 39, s + 39], [v, -27], r, tint, 22);
      for (const e of [-26, 0, 26]) {
        // A saddle, a feed pipe over the top, and a gauge that glows.
        slab(y, level(y, s + e, side * 66, -30), [-2.4, 2.4], [-10, 10], [-10, 10], paint.steel);
        bent(y, [[x(s + e + 5), v, r - 28], [x(s + e + 5), v, r - 21], [x(s + e + 5), side * 58, r - 21], [x(s + e + 5), side * 58, 3]], 1.4, paint.bare); // prettier-ignore
      }
      const front = level(y, s - 39, v, -27);
      rod(pen, front(-1.4, 0, 0), front(0, 0, 0), r * 0.36, paint.steel, { n: 12 });
      rod(pen, front(-1.7, 0, 0), front(-1.4, 0, 0), r * 0.26, paint.lamp, { n: 12, glow: 1.3 });
    }

  // ── The engines: four large below, five small above ──
  const fire = 0xff8a2c,
    core = 0xffd9a0;
  for (const [v, r, cowl] of [[-50, 14, paint.tar], [-17, 15.4, paint.rust], [17, 15.4, paint.ash], [50, 14, paint.ember]]) burner(y, [496, 560], [v, -33], r, { fire, core, cowl, n: 24 }); // prettier-ignore
  for (const [v, r, cowl] of [[-46, 5.6, paint.rust], [-23, 6.2, paint.sand], [0, 6.2, paint.tar], [23, 6.2, paint.ember], [46, 5.6, paint.tar]]) burner(y, [502, 540], [v, 4], r, { fire, core, cowl, n: 16 }); // prettier-ignore

  // ── Seats for the guns ──
  if (!honest) {
    for (const [s, v, z, way] of heavy) {
      const p = level(y, s, v, z);
      seat(y, p, 7, 3.4);
      if (way) cage(y, p, 15, 9, way);
    }
    for (const [s, v, z] of light) seat(y, level(y, s, v, z), 2.8, 2.6);
  }
  for (const [s, v] of lugs) seat(y, level(y, s, v, -60, -1), 6.6, 2);

  // ── What was welded on ──
  plumbing(y, hull, { seed: 'heavy pipes', count: 7, span: [60, 310], on: [1, 3, 5, 7], r: 1.2, lift: 1.7 });
  plumbing(y, stern, { seed: 'heavy stern pipes', count: 7, span: [320, 500], on: [PORT, 1, 3, STARBOARD], r: 1.2, lift: 1.7 }); // prettier-ignore
  if (!honest) {
    const word = (s: number, side: number) => side === PORT && s > 372 && s < 470;
    scatter(y, stern, { seed: 'heavy junk', count: 50, span: [320, 500], size: [2, 5], on: [PORT, 1, 3, STARBOARD, 5, 7], tints, lift: 1.5, clear: (s, side) => !word(s, side) }); // prettier-ignore
    scatter(y, levels[0], { seed: 'heavy storey', count: 24, span: [340, 470], size: [1.6, 4], on: [PORT, 1, 3, STARBOARD], tints, lift: 1.2 }); // prettier-ignore
    scatter(y, levels[1], { seed: 'heavy second', count: 20, span: [360, 444], size: [1.4, 3], on: [PORT, 1, CROWN, 3, STARBOARD], tints, lift: 1 }); // prettier-ignore
    scatter(y, hull, { seed: 'heavy keel', count: 16, span: [64, 300], size: [2, 4.6], on: [5, 7], tints, lift: 1.5 });
  }
  // Lamps on cables over the deck, orange as everything here.
  for (const side of sides) {
    for (const s of [62, 146, 230]) mast(y, [x(s), side * 48, 5], [x(s), side * 49, 31], 0.7, { bars: 1, lamp: paint.lamp, seed: `deck ${s}` }); // prettier-ignore
    festoon(y, [x(62), side * 49, 30], [x(146), side * 49, 30], 1.1, 5);
    festoon(y, [x(146), side * 49, 30], [x(230), side * 49, 30], 1.1, 5);
    festoon(y, [x(230), side * 49, 30], [x(336), side * 50, 46], 1.1, 6);
  }
  festoon(y, [x(396), 5, 136], [x(478), 20, 62], 1, 9, { sag: 0.08 });
  for (const v of spread(6, 0.12, 0.88)) eye(y, stern.on(326, CROWN, v), 1.6, paint.lamp);

  // ── Words ──
  if (!honest) {
    scrawl(y, 'GROMB', stern.on(420, PORT, 0.5), 21, { way: -1, lift: 2.2 });
    scrawl(y, 'BLORP', levels[1].on(400, STARBOARD, 0.5), 12, { lift: 1.8 });
  }
  return y.done();
}
/** Where the large turrets stand: station, y, height of the skin, and which way the cage looks. */
const heavy = [
  [344, 57, 42.5, 0],
  [344, -52, 42.5, 0],
  [484, 0, 43, 0],
];
/** The small ones: station, y and height of the skin. */
const light = [
  [66, 50, 5],
  [66, -50, 5],
  [188, 50, 5],
  [188, -50, 5],
  [304, 42, 5],
  [304, -42, 5],
  [358, 6, 76],
  [462, 40, 45],
  [462, -40, 45],
  [410, 4, 124],
];
/** Lugs under the stern. */
const lugs = [
  [350, 40],
  [350, -40],
  [470, 40],
  [470, -40],
];
