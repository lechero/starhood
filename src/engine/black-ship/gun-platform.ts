import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { block, drum, extrude, hoop, pipe, rod, spread } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { panel, upon, upright, yard } from '../new-species/craft-kit';
import { digits, flat, paint, stripes } from './civil-kit';
import { cornered, panes, skirt } from './craft-kit';

// A gun platform of Wood Shaft, 120 m: a slab of armor with a seat for one
// large turret on top, and the plant that feeds it hanging below. The armor
// is what other ships left behind, so its plates have many colors. Four
// people live in the hut at the edge. In metres.
const RED = 0x8a3328,
  BASE = 0x4d5052,
  { steel, work, recess, yellow, lamp, signal, mark } = paint,
  SCRAP = [work, work, 0x8f8a7c, 0x5f6264, 0x5f6264, 0x4a6478, 0x7a4a2c, 0x6a7550];
/** The slab and the raised armor on it: half its length, half its beam, its cut corners. */
const SLAB = cornered(59.2, 44.2, 21),
  DECK = cornered(47, 33.5, 15),
  [FOOT, LEDGE, TOP, SEAT] = [12.6, 24, 28.4, 30];
/** The plant below: its radius. */
const R = 14;

export function geometry() {
  const y = yard(120),
    { pen, m } = y,
    roll = random('gun platform');
  const scrap = () => pick(roll, SCRAP);
  /** A place on a deck, so far ahead of the middle and so far to port. */
  const deck = (a: number, b: number, z: number) => upright(y, 60 - a, b, z, [0, 0, 1]);

  // ── The slab ──
  extrude(pen, 'z', SLAB, [FOOT, LEDGE], BASE, { cut: 0.8 });
  // Two rows of plates, and stripes where a shuttle has to keep away.
  skirt(y, SLAB, [18.6, 23.2], 12.5, 0.8, scrap);
  skirt(y, SLAB, [13.4, 18.4], 15, 0.8, () => (roll() < 0.07 ? undefined : scrap()));
  extrude(pen, 'z', DECK, [LEDGE - 0.4, TOP], RED, { cut: 1.6, foot: true });
  for (const a of spread(7, -39, 39))
    for (const b of spread(5, -26, 26)) {
      // The corners are cut off, and the seat takes the middle.
      if (Math.hypot(a, b) < 27 || Math.abs(a) + Math.abs(b) > 57) continue;
      panel(y, deck(a, b, TOP), 12.2, 12.2, [-0.2, 0.3 + 0.3 * roll()], scrap(), { bevel: 0.15 });
    }
  for (const a of spread(6, -30, 30))
    for (const side of sides) if (side > 0 || Math.abs(a) > 13) panel(y, deck(a, side * 38.7, LEDGE), 11.2, 7.6, [-0.2, 0.35], scrap(), { bevel: 0.12 }); // prettier-ignore
  // The seat of the gun: a drum of steel, and two rings to turn on.
  drum(pen, [[TOP - 0.4, 22.4], [TOP + 0.5, 22.4], [SEAT - 0.3, 20.4], [SEAT, 19.6]], [steel, work, steel], { n: 36 }); // prettier-ignore
  for (const t of spread(12, 0, (Math.PI * 11) / 6))
    panel(y, deck(21.5 * Math.cos(t), 21.5 * Math.sin(t), TOP + 0.6), 1.2, 1.2, [-0.4, 0.5], t % 1 < 0.3 ? lamp : yellow, { glow: t % 1 < 0.3 ? 1.5 : 0 }); // prettier-ignore

  // ── The hut, and what stands about ──
  block(pen, [-11, 11], [-43, -35.4], [LEDGE - 0.2, LEDGE + 3.6], 0x8f8a7c, { cut: 0.6 });
  panes(y, upon(y, 60, -43, LEDGE + 1.8, [0, -1, 0]), [6, 1], { seed: 'gun platform', lit: 0.9 });
  for (const e of sides) panes(y, upon(y, 60 - e * 11, -39.2, LEDGE + 1.8, [e, 0, 0]), [2, 1], { pitch: 2.6, seed: `hut ${e}`, lit: 1 }); // prettier-ignore
  for (const e of sides) {
    // Stores that did not fit inside, lashed to the ledge.
    for (const [a, long] of [
      [22, 8],
      [31.5, 6],
    ])
      block(pen, [e * a - long / 2, e * a + long / 2], e > 0 ? [36, 41] : [-41, -36], [LEDGE, LEDGE + 2.6], scrap(), { cut: 0.4 }); // prettier-ignore
    // The seats of the two small guns look ahead and astern.
    drum(pen, [[LEDGE - 0.2, 3.6], [LEDGE + 0.7, 3.2]], steel, { x: e * 53.4, n: 18 }); // prettier-ignore
    const line = flat(y, deck(e * 49.2, -8, LEDGE), 0.05);
    stripes(y, 16, 1.4, (along, up) => line(-up, along));
    for (const b of sides) {
      const corner = deck(e * 46.6, b * 31.6, LEDGE);
      panel(y, corner, 3.4, 3.4, [-0.2, 1.1], steel, { bevel: 0.3 });
      panel(y, corner, 1.8, 1.8, [0, 1.7], b > 0 ? signal : 0x4dff9a, { glow: 1.6 });
      // Gas jets under the four corners hold it against the kick of the gun.
      const jet: Vec3 = [e * 44, b * 29, FOOT];
      drum(pen, [[FOOT - 3.4, 1.7], [FOOT - 2.4, 2.6], [FOOT + 0.4, 2.6]], [steel, work], { x: jet[0], y: jet[1], n: 14 }); // prettier-ignore
      rod(pen, [jet[0], jet[1], FOOT - 2], [jet[0] + e * 6, jet[1] + b * 5, FOOT - 2], 1.1, steel, { n: 10 });
    }
    digits(y, '09', 3.7, flat(y, upon(y, 60, e * 45, 19, [0, e, 0]), 0.08), mark);
  }

  // ── The plant ──
  for (const a of spread(7, -42, 42)) m.box(a, 0, FOOT - 0.5, 1.6, Math.abs(a) > 40 ? 52 : 80, 1.6, steel);
  drum(pen, [[-30, 4.6], [-28.6, 7.4], [-25, 9], [-22, R], [2, R], [6, 11], [FOOT + 0.4, 11]], [steel, work, steel, recess, steel, steel], { n: 28 }); // prettier-ignore
  const wall = (t: number, z: number, out = 0) =>
    upon(y, 60 - (R + out) * Math.cos(t), (R + out) * Math.sin(t), z, [Math.cos(t), Math.sin(t), 0]);
  const around = 14;
  for (const [low, high] of [
    [-21.4, -11.8],
    [-6.4, 1.4],
  ])
    for (let i = 0; i < around; i++)
      panel(y, wall(((i + 0.5) / around) * Math.PI * 2, (low + high) / 2, -0.15), 5.9, high - low, [-0.3, 0.5], scrap(), { bevel: 0.15 }); // prettier-ignore
  // Between the rows of plates the reactor glows through its slits.
  for (let i = 0; i < 28; i++) panel(y, wall(((i + 0.5) / 28) * Math.PI * 2, -9.1, -0.1), 1.5, 3.4, [-0.3, 0.2], 0xffa24a, { glow: 1.3 }); // prettier-ignore
  for (const z of [-11.2, -7]) hoop(pen, 'z', [0, 0, z], R + 0.2, 1.4, 1, RED, { n: 28 });
  panel(y, upright(y, 60, 0, -29.9, [0, 0, -1]), 6, 6, [-0.1, 0.1], 0xffa24a, { round: 2.8, glow: 1.4 });
  // Four walls of ribs carry its heat away.
  for (const e of sides) {
    for (const z of spread(7, -19, 5)) {
      m.box(e * 26, 0, z, 25, 3.4, 1.1, z > 4 ? work : recess);
      m.box(0, e * 24.5, z, 3.4, 22, 1.1, z > 4 ? work : recess);
    }
    m.box(e * 38, 0, -7, 1.6, 2.2, 26, work);
    m.box(0, e * 35.2, -7, 2.2, 1.6, 26, work);
    m.box(e * 26.5, 0, -7, 1.4, 1.4, 26, steel);
    m.box(0, e * 25, -7, 1.4, 1.4, 26, steel);
    for (const b of sides) {
      rod(pen, [e * 38, b * 25.7, FOOT + 1.6], [e * 8.4, b * 7, -20], 1.5, work, { n: 10 });
      pipe(pen, [[e * 9, b * 11.4, -4], [e * 12.6, b * 16, -4], [e * 12.6, b * 16, FOOT + 0.4]], 0.9, yellow, { n: 8 }); // prettier-ignore
    }
    panel(y, upon(y, 60 - e * 38.8, 0, -18, [e, 0, 0]), 1.4, 1.4, [-0.2, 0.5], lamp, { glow: 1.6 });
  }
  return y.done();
}
