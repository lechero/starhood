import { pick, random } from '../../lib/world/random';
import { block, pipe, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { moved, panel, upon, upright, yard, type Yard } from '../new-species/craft-kit';
import { digits, engine, flat, hull, lamp, paint, round, run, stripes, wide, worn } from './civil-kit';
import { panes, spar } from './craft-kit';

// The freighter, 320 m, of the type of the Allure of Jass. A cabin block in
// front, a long spine, three engines, and between them six blocks that a dock
// can change in a day. The same hull is a hauler this week and a school the
// next, and one green stripe goes over whatever she carries. In metres.
const GREEN = 0x2c7a56,
  { work, steel, recess, mark } = paint,
  LIGHT = 0x979a99,
  DULL = 0x666a6c;

/** What a block can be. Passengers get no windows. */
export type Load = 'containers' | 'tanks' | 'passengers' | 'hospital';
/** Three on port from the bow aft, then three on starboard. */
const school: Load[] = ['passengers', 'containers', 'tanks', 'passengers', 'hospital', 'containers'];

// A block: its length, from the spine out, and from its foot to its deck.
const LONG = 56,
  FIRST = 76,
  PITCH = 61,
  [INNER, OUTER] = [10, 44.4],
  [LOW, HIGH] = [-31, 27];
/** The height of the middle of the stripe, and how high it is. */
const STRIPE = { z: 2.4, high: 9 };

/** One block at a station, on one side of the spine. */
function cargo(y: Yard, load: Load, s0: number, side: number, seed: string) {
  const { m, pen, x } = y,
    roll = random(seed),
    middle = s0 + LONG / 2,
    v = (INNER + OUTER) / 2,
    s1 = s0 + LONG;
  const wall = (s: number, z: number, out = OUTER) => upon(y, s, side * out, z, [0, side, 0]);
  // The frame that every block has, so that every clamp fits it.
  for (const a of [INNER + 1, OUTER - 1])
    for (const s of [s0 + 1, s1 - 1]) m.box(x(s), side * a, (LOW + HIGH) / 2, 2, 2, HIGH - LOW, steel);
  for (const z of [LOW + 0.8, HIGH - 0.8]) {
    for (const a of [INNER + 1, OUTER - 1]) m.box(x(middle), side * a, z, LONG - 4, 1.8, 1.6, steel);
    for (const s of [s0 + 1, s1 - 1]) m.box(x(s), side * v, z, 1.8, OUTER - INNER - 4, 1.6, steel);
  }
  // The deck on top, where a crane or a lander can set something down.
  block(pen, run(y, s0 + 5, s1 - 5), wide(side, INNER + 3, OUTER - 3), [HIGH - 1.2, HIGH + 1], DULL, { cut: 1 });
  for (const e of sides) stripes(y, 26, 1.6, flat(y, upright(y, middle + 13, side * (v + e * 13.2) - 0.8, HIGH + 1, [0, 0, 1]), 0.1)); // prettier-ignore
  const inside = (tint: number) =>
    block(pen, run(y, s0 + 1.6, s1 - 1.6), wide(side, INNER + 1.4, OUTER - 1.4), [LOW + 1, HIGH - 0.8], tint, { cut: 1.2 }); // prettier-ignore
  const face = OUTER - 1.4;
  const band = (tint = GREEN) => {
    panel(y, wall(middle, STRIPE.z, face), LONG - 5, STRIPE.high, [-0.3, 0.3], tint);
    for (const e of sides) panel(y, upon(y, middle + e * (LONG / 2 - 1.6), side * v, STRIPE.z, [-e, 0, 0]), OUTER - INNER - 5, STRIPE.high, [-0.3, 0.3], tint); // prettier-ignore
  };

  if (load === 'containers') {
    // Four long, three wide and six high. Children once hid here for an hour.
    m.box(x(middle), side * v, -2, LONG - 10, OUTER - INNER - 14, 52, recess);
    for (let k = 0; k < 6; k++)
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 4; i++) {
          if (j && k > 0 && k < 5 && i > 0 && i < 3) continue;
          const tint = k === 3 ? GREEN : pick(roll, [work, LIGHT, DULL, 0x7a6a58, 0x5a6670, work]),
            s = middle + (i - 1.5) * 12.9,
            out = OUTER - 5.8 - j * 9.6,
            z = -25.2 + k * 9.2;
          m.box(x(s), side * out, z, 12, 9, 8.8, tint);
          if (j) continue;
          // Ribs in the wall, and the bars of the doors.
          const rib = flat(y, wall(s, z, out + 4.5), 0.08);
          for (const e of [-4.2, -2.1, 0, 2.1, 4.2]) m.quad(rib(e - 0.3, -3.7), rib(e + 0.3, -3.7), rib(e + 0.3, 3.7), rib(e - 0.3, 3.7), k === 3 ? 0x225f43 : steel); // prettier-ignore
        }
  } else if (load === 'tanks') {
    m.box(x(middle), side * v, -2, LONG - 14, 4, 50, steel);
    for (const [k, z] of [-20.9, -1.6, 17.6].entries())
      for (const a of [INNER + 9.3, OUTER - 9]) {
        const tint = k === 1 ? GREEN : LIGHT,
          r = 8.4;
        round(y, [side * a, z], [[s0 + 2.4, 2], [s0 + 3.6, 5.6], [s0 + 6.6, r], [s1 - 6.6, r], [s1 - 3.6, 5.6], [s1 - 2.4, 2]], [tint, tint, tint, tint, tint], { n: 18, cap: steel }); // prettier-ignore
        for (const s of [s0 + 12, middle, s1 - 12]) round(y, [side * a, z], [[s - 0.9, r + 0.3], [s + 0.9, r + 0.3]], steel, { n: 18 }); // prettier-ignore
      }
    pipe(pen, [[x(s0 + 8), side * 43.6, -11], [x(s1 - 8), side * 43.6, -11], [x(s1 - 8), side * 43.6, 8]], 0.7, paint.yellow, { n: 8 }); // prettier-ignore
  } else if (load === 'passengers') {
    inside(work);
    // Plates between the frames, and never a window.
    for (let i = 0; i < 4; i++)
      for (const [z, high] of [
        [-22.6, 12],
        [-9.2, 11.4],
        [16.6, 14.6],
      ])
        if (roll() > 0.12) panel(y, wall(s0 + 9.4 + i * 12.4, z, face), 11.4, high, [-0.3, 0.35], pick(roll, [LIGHT, work, DULL, LIGHT])); // prettier-ignore
    band();
    // Air ducts, wide enough for a child.
    for (const z of [10.2, 23.6]) {
      pipe(pen, [[x(s0 + 4), side * (OUTER - 0.4), z], [x(s1 - 14), side * (OUTER - 0.4), z], [x(s1 - 10), side * (OUTER - 0.4), z - 4]], 0.8, DULL, { n: 8 }); // prettier-ignore
    }
    for (const s of [s0 + 15, s0 + 28, s0 + 41]) block(pen, run(y, s - 1.4, s + 1.4), wide(side, OUTER - 1.6, OUTER + 0.4), [10.4, 23.4], DULL, { cut: 0.4 }); // prettier-ignore
    // Eight pods for a bad day, each behind a round lid.
    for (const s of spread(8, s0 + 7, s1 - 7)) {
      const lid = wall(s, -15.9, face + 0.35);
      panel(y, lid, 3.8, 3.8, [-0.3, 0.3], 0xb4472e, { round: 1.8 });
      panel(y, lid, 3, 3, [0, 0.45], mark, { round: 1.4 });
    }
    door(y, wall(middle, -26.6, face + 0.35));
  } else {
    inside(0xc6c9c5);
    band();
    for (const z of [-20, 17]) panes(y, wall(middle, z, face), [14, 2], { seed, tint: 0xe8f3ff });
    // The mark of the house of healing: three lozenges in a ring.
    for (const p of [wall(s0 + 11, -8.2, face), wall(s1 - 11, -8.2, face)]) {
      panel(y, p, 8, 8, [-0.2, 0.35], GREEN, { round: 3.8 });
      panel(y, p, 6.8, 6.8, [0, 0.5], mark, { round: 3.2 });
      for (const e of [-1, 0, 1]) panel(y, moved(y, p, e * 1.7, 0), 1, 3.2 - Math.abs(e), [0, 0.65], GREEN, { round: 0.3 }); // prettier-ignore
    }
    // An airlock wide enough for a stretcher and four hands.
    const lock = wall(middle, -8.6, face);
    panel(y, lock, 10, 9, [-0.3, 0.8], steel, { round: 2, bevel: 0.3 });
    panel(y, lock, 7.6, 6.6, [0, 0.9], recess, { round: 1.4 });
    panel(y, lock, 0.4, 6.6, [0, 1.1], work);
    for (const e of sides) lamp(y, moved(y, lock, e * 6.6, 3), 0.7, paint.lamp);
  }
  // Two arms of the spine hold it, and a lamp says that they are shut.
  for (const s of [s0 + 12, s1 - 12])
    for (const z of [-17, 13]) {
      block(pen, run(y, s - 3, s + 3), wide(side, 5, INNER + 1.6), [z - 2.6, z + 2.6], paint.yellow, { cut: 0.8 });
      panel(y, upright(y, s, side * 8.6, z + 2.6, [0, 0, 1]), 1.4, 1.4, [-0.1, 0.4], 0x7dff9a, { glow: 1.5 });
    }
}
/** A door for people, 1 by 2 m, in a frame, with a lamp over it and a step. */
function door(y: Yard, p: ReturnType<typeof upon>) {
  panel(y, p, 2, 2.9, [-0.2, 0.2], paint.yellow);
  panel(y, p, 1.3, 2.2, [0, 0.35], steel);
  lamp(y, moved(y, p, 0, 2.1), 0.3, paint.lamp);
}

export function geometry(loads: Load[] = school) {
  const y = yard(320),
    { m, pen, x } = y;
  const at = (s: number, v: number, z: number) => upright(y, s, v, z, [0, 0, 1]);

  // ── The cabin block ──
  const rows = [
    [1.6, 17, 9, -17],
    [3.4, 21.6, 13, -22],
    [10, 29, 18, -28],
    [20, 32, 20, -30],
    [62, 32, 20, -30],
    [66, 29, 17, -27],
  ];
  hull(y, rows, { deck: 0.84, keel: 0.8, belt: 0.18, chine: 0.2, round: 2 }, work, DULL);
  const tier = (s0: number, s1: number, half: number, z0: number, z1: number, tint: number, cut = 2.4) =>
    block(pen, run(y, s0, s1), [-half, half], [z0, z1], tint, { cut });
  tier(15, 63, 25.6, 18, 27, LIGHT);
  tier(21, 60, 20, 26, 35, work);
  // The bridge looks out over both sides, so that somebody can see the clamps.
  tier(17, 39, 27, 34.4, 41, LIGHT);
  tier(18.4, 37, 24, 40.6, 42.4, steel);
  panes(y, upon(y, 17, 0, 37.8, [1, 0, 0]), [15, 1], { seed: 'bridge', lit: 1 });
  for (const side of sides) {
    const wall = (s: number, v: number, z: number) => upon(y, s, side * v, z, [0, side, 0]);
    panes(y, wall(28, 27, 37.8), [5, 1], { seed: `wing ${side}`, lit: 1 });
    panes(y, wall(39, 25.6, 22.4), [13, 2], { seed: `cabins ${side}` });
    panes(y, wall(41, 20, 30.4), [10, 2], { seed: `mess ${side}` });
    panes(y, wall(41, 32, -9.6), [12, 2], { seed: `crew ${side}` });
    // The stripe begins here and goes on over the blocks.
    panel(y, wall(41, 32, STRIPE.z), 41, STRIPE.high, [-0.6, 0.3], GREEN);
    digits(y, '4117', 5.6, flat(y, wall(41, 32.3, STRIPE.z - 2.8), 0.12), mark);
    // Plates low on the flank, and the anchors of the crane.
    for (const [i, s] of [25, 36.4, 47.8, 58].entries()) panel(y, wall(s, 32, -16.6), i === 3 ? 7.6 : 10.4, 4.6, [-0.4, 0.3], i % 2 ? DULL : LIGHT); // prettier-ignore
    door(y, wall(24, 32, -4.2));
    // Boats of the crew, under covers on the roof of the second deck.
    for (const s of [27, 38, 49]) {
      spar(y, [[s - 4, side * 23.2, 0.7, 28.6, 27], [s - 2.4, side * 23.2, 1.6, 29.6, 27], [s + 2.4, side * 23.2, 1.6, 29.6, 27], [s + 4, side * 23.2, 0.7, 28.6, 27]], 0xb4472e); // prettier-ignore
    }
    // Lamps on the bow, like the eyes of an old lorry.
    const eye = upon(y, 1.6, side * 11.4, -4, [1, 0, 0]);
    panel(y, eye, 4.6, 4.6, [-1, 0.8], steel, { round: 2.2 });
    panel(y, eye, 3.6, 3.6, [0, 1], paint.lamp, { round: 1.7, glow: 1.5 });
  }
  // The port in the bow where a tug or a tunnel takes hold.
  round(y, [0, -4], [[0, 5.4], [0.8, 6], [6, 6]], [steel, steel], { n: 24, cap: recess }); // prettier-ignore
  stripes(y, 24, 1.8, flat(y, upon(y, 1.6, -12, 4.6, [1, 0, 0]), 0.1));
  // A mast with its two dishes, and the cooler of the galley.
  rod(pen, [x(31), 0, 42], [x(31), 0, 48.6], 0.5, steel, { n: 8 });
  for (const [z, w] of [
    [45, 9],
    [47.4, 5],
  ])
    m.box(x(31), 0, z, 0.6, w, 0.5, LIGHT);
  lamp(y, at(31, 0, 48.5), 0.8, paint.signal);
  tier(44, 56, 8, 35, 38.4, DULL, 1);
  for (const s of spread(6, 45.4, 54.6)) m.box(x(s), 0, 38.5, 0.8, 13, 0.5, recess);

  // ── The spine ──
  block(pen, run(y, 60, 270), [-7.4, 7.4], [-19, 14], DULL, { cut: 1.6 });
  for (const s of spread(16, 73, 257)) block(pen, run(y, s - 1.2, s + 1.2), [-8.4, 8.4], [-20.2, 15.2], steel, { cut: 1.4 }); // prettier-ignore
  for (const v of [-4.4, -2.4, 3.6]) pipe(pen, [[x(64), v, 16.4], [x(258), v, 16.4]], v < -4 ? 1 : 0.7, v > 0 ? paint.yellow : LIGHT, { n: 8 }); // prettier-ignore
  for (const s of spread(12, 79, 251)) panel(y, at(s, 0.8, 14), 1.8, 1.8, [-0.1, 0.5], paint.lamp, { glow: 1.5 });

  // ── The blocks ──
  loads.forEach((load, i) => cargo(y, load, FIRST + (i % 3) * PITCH, i < 3 ? 1 : -1, `${load} ${i}`));

  // ── The engines ──
  const FIRE = { drive: paint.drive, core: paint.core, nose: steel, band: paint.yellow };
  hull(y, [[259, 17, 16, -19], [264, 22, 22, -24], [294, 22, 22, -24], [301, 17, 17, -18]], { deck: 0.8, keel: 0.8, belt: 0.2, chine: 0.2, round: 2 }, work, steel); // prettier-ignore
  engine(y, [280, 320], 0, -1, 13.4, LIGHT, { ...FIRE, n: 24 });
  m.lathe(x(320), 0, -1, [[10.48, -0.01], [9.8, 0.8]], paint.drive, 1.4, 'x', 24); // prettier-ignore
  for (const side of sides) {
    engine(y, [260, 318], side * 31, -1, 13, GREEN, { ...FIRE, n: 24 });
    m.lathe(x(318), side * 31, -1, [[10.16, -0.01], [9.5, 0.8]], paint.drive, 1.4, 'x', 24); // prettier-ignore
    for (const z of [-9, 7]) block(pen, run(y, 268, 286), wide(side, 18, 26), [z - 2.4, z + 2.4], steel, { cut: 0.8 });
    // Fins that carry the heat away, above and below.
    for (const s of spread(7, 268, 288)) m.box(x(s), side * 11, -25.4, 1, 14, 4, recess);
    lamp(y, upon(y, 300.6, side * 13.6, 13, [-1, 0, 0]), 1, side > 0 ? paint.signal : 0x4dff9a);
  }
  block(pen, run(y, 264, 294), [-19.4, 19.4], [21.4, 23], DULL, { cut: 1.4 });

  // Plates that were changed, and paint that went. Nobody washes a freighter.
  worn(
    y,
    'allure',
    46,
    (roll) => {
      const side = roll() > 0.5 ? 1 : -1;
      if (roll() > 0.45) return upon(y, 24 + roll() * 34, side * 32, [-13.6, -6, 8.6][Math.floor(roll() * 3)] + roll(), [0, side, 0]); // prettier-ignore
      return at(266 + roll() * 25, side * (3 + roll() * 14), 23);
    },
    [1.2, 3.4],
    [DULL, LIGHT, paint.rust, work, 0x5c5f60],
  );
  return y.done();
}
