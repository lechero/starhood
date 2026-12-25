import type { Vec3 } from '../../lib/astro/kepler';
import { sides, type P2 } from '../hull-kit';
import { lid, panel, upon, upright, yard } from '../new-species/craft-kit';
import {
  bed,
  belt,
  bridge,
  crest,
  cutRooms,
  engines,
  faceted,
  feet,
  flank,
  foot,
  hatch,
  hull,
  jets,
  lamp,
  launcher,
  lay,
  mast,
  navy,
  paint,
  plate,
  plating,
  room,
  spar,
  stripe,
  twin,
  windows,
  type Coat,
  type Room,
} from './navy-kit';

// The heavy corvette, 820 m: two long square beams side by side, and one short
// bridge between them. Both ends of each beam are open, with a floor that
// reaches out like a slipway, so that she can take a boat or a wreck on it.
// She works close to planets and moons, and wears green fields over the gray.
// Everything is in metres.

const GREEN = 0x4d6148,
  MOSS = 0x3a4a39;
const field: Coat = { ...navy, band: GREEN };
const BEAM = 108;
// Station, half width of the keel, keel, half beam, foot and head of the side,
// half width of the deck, and the deck.
const beam = [
  [72, 52, -61, 60, -52, 38, 50, 48],
  [330, 52, -61, 62, -51, 40, 50, 51],
  [560, 52, -61, 62, -51, 40, 50, 51],
  [742, 52, -61, 60, -52, 38, 50, 48],
];
const link = [
  [286, 26, -18, 50, -10, 6, 34, 12],
  [306, 36, -34, 50, -24, 14, 42, 21],
  [520, 36, -34, 50, -24, 14, 42, 21],
  [556, 26, -20, 50, -10, 8, 34, 14],
];
const doors = sides.map((side): Room => ({ s: 418, y: BEAM + 62, z: -8, side, w: 32, h: 15, deep: 34 }));

export function geometry(coat: Coat = field) {
  const y = yard(820),
    { m, x } = y,
    [under, over, , , , second] = coat.plates;
  const pair = twin(y, beam, faceted, BEAM, true),
    middle = hull(y, link, faceted, true);
  lay(pair, (_, face) => (face < 2 || face > 7 ? paint.recess : under), { bow: under, tail: paint.recess });
  lay(middle, (_, face) => (face < 2 ? paint.recess : under));

  // Plates in long rows. The green lies across them in slanting fields.
  const laps = { gap: 1.4, corner: 4, lift: [0.4, 1.9] as [number, number], step: 60 };
  const bare = [belt(pair, 112, 396, 9, 25), belt(pair, 446, 704, 9, 25), belt(pair, 398, 486, -18, 25)];
  const rows: [t: [number, number], shift: number][] = [
    [[1.05, 1.95], 0],
    [[2.03, 2.5], 24],
    [[2.5, 2.97], 48],
    [[3.06, 3.94], 70],
    [[4.03, 4.98], 92],
    [[5.02, 5.97], 128],
    [[6.06, 6.94], 156],
    [[7.05, 7.95], 184],
  ];
  for (const [t, shift] of rows)
    plating(pair, coat, { ...laps, seed: `heavy ${shift}`, courses: [t], long: 46, bare, bands: [[96, 196], [330, 410], [560, 690]].map(([a, b]) => [a + shift, b + shift]) }); // prettier-ignore
  plating(pair, { ...coat, plates: [under, second, under, MOSS] }, { ...laps, seed: 'heavy keel', courses: [[0.04, 0.96], [8.05, 8.95], [9.04, 9.96]], long: 60 }); // prettier-ignore
  plating(middle, coat, { ...laps, seed: 'heavy link', courses: [[1.05, 1.95], [4.05, 5.95], [-0.95, 0.95]], long: 42, bands: [[440, 556]] }); // prettier-ignore
  stripe(pair, [76, 738], 2.955, 3, 2.1, paint.stripe, { run: 60 });
  stripe(pair, [76, 738], 2.9, 0.7, 2.05, paint.pale, { run: 60 });

  // One thick plate on edge or lying: its outline by station and height, and its two sides.
  const board = (outline: P2[], y0: number, y1: number, tint: number) => {
    const [a, b] = [y0, y1].map((v) => outline.map(([s, z]): Vec3 => [x(s), v, z]));
    m.patch([[...a, a[0]], [...b, b[0]]], tint); // prettier-ignore
    lid(m, a, tint);
    lid(m, b, tint);
  };
  for (const side of sides) {
    const at = (v: number) => side * (BEAM + v);
    // The slipway at the bow. Its floor comes first and its roof last.
    board([[0, -61], [0, -56], [92, -46], [92, -57], [71, -61]], at(-52), at(52), over); // prettier-ignore
    for (const [a, b] of [[-60, -51], [51, 60]]) // prettier-ignore
      board([[4, -58], [30, 6], [52, 36], [73, 38], [73, -58]], at(a), at(b), under); // prettier-ignore
    board([[44, 36], [54, 48], [90, 48], [90, 36]], at(-54), at(54), over); // prettier-ignore
    for (const v of sides) {
      panel(y, upright(y, 47, at(v * 60.2), -16, [0, side * v, 0]), 46, 34, [-1, 1.7], v > 0 ? coat.band : over, { round: 4, bevel: 1 }); // prettier-ignore
      spar(y, [4, at(v * 26), -54], [90, at(v * 26), -44], 1.3, coat.trim);
      for (let i = 0; i < 7; i++)
        lamp(y, upright(y, 12 + i * 11, at(v * 43), -54.7 + i * 1.2, [0, 0, 1]), 3, paint.window, coat, i);
      for (let i = 0; i < 4; i++) lamp(y, upright(y, 42 + i * 9, at(v * 50.8), 8 + i * 4, [0, -side * v, 0]), 2.6, paint.engine); // prettier-ignore
      lamp(y, upright(y, 58, at(v * 40), 48, [0, 0, 1]), 3, paint.warn, coat);
    }
    // The gate at its end.
    const gate = upon(y, 71.8, at(0), -8, [1, 0, 0]);
    panel(y, gate, 78, 66, [-1, 1.4], second, { round: 6 });
    for (const v of [-1.5, -0.5, 0.5, 1.5])
      panel(y, upon(y, 70.4, at(v * 18), -10, [1, 0, 0]), 15, 52, [-1, 0.8], over, { round: 2, bevel: 0.6 });
    for (let i = -5; i <= 5; i++)
      panel(y, upon(y, 71.2, at(i * 6.4), 30, [1, 0, 0]), 3.4, 2.2, [-1, 0.6], paint.window, { glow: 1.6 });

    // The same box round the engines, shorter.
    board([[734, -57], [734, -54], [812, -54], [806, -61], [743, -61]], at(-52), at(52), over); // prettier-ignore
    board([[734, 40], [734, 48], [786, 48], [796, 40]], at(-52), at(52), over); // prettier-ignore
    for (const [a, b] of [[-60, -51], [51, 60]]) // prettier-ignore
      board([[741, -58], [741, 40], [788, 38], [800, 10], [808, -58]], at(a), at(b), under); // prettier-ignore
    for (const v of sides)
      panel(y, upright(y, 768, at(v * 60.2), -14, [0, side * v, 0]), 48, 40, [-1, 1.7], v > 0 ? coat.band : over, { round: 4, bevel: 1 }); // prettier-ignore
  }
  engines(y, sides.flatMap((side) => sides.map((v) => ({ s: 820, y: side * BEAM + v * 25, z: -7, r: 21.5, long: 74 }))), coat); // prettier-ignore
  engines(
    y,
    sides.flatMap((side) => [-44, 28].map((z) => ({ s: 802, y: side * BEAM, z, r: 8.5, long: 44 }))),
    coat,
  );

  cutRooms(y, doors);
  for (const door of doors) room(y, door, coat, { rim: 1.8, proud: 3, field: true });
  windows(pair, coat, { s: [116, 392], z: 12, decks: 4, wide: 2.2, step: 34, lift: 0.6 });
  windows(pair, coat, { s: [450, 700], z: 12, decks: 4, wide: 2.2, step: 34, lift: 0.6 });

  // The tower stands on the link and looks out over both beams.
  const tower = hull(y, [[352, 40, 0, 42, 10, 40, 34, 46], [366, 40, 0, 42, 10, 44, 36, 54], [452, 40, 0, 42, 10, 44, 36, 54], [480, 40, 0, 42, 10, 24, 34, 32]], faceted, true); // prettier-ignore
  lay(tower, under);
  plating(tower, coat, { ...laps, seed: 'heavy tower', courses: [[3.06, 3.94], [4.05, 5.95]], long: 34, bands: [[440, 480]] }); // prettier-ignore
  plate(tower, { a: [372, 446], t: [2.05, 2.3], lift: [0.8, 1.8], tint: over, corner: 3 });
  windows(tower, coat, { s: [372, 446], z: 25, decks: 5, wide: 2.2, step: 40, lift: 0.7 });
  bridge(y, { s: 364, z: 54, long: 58, wide: 54, high: 27 }, coat);
  mast(y, 398, -8, 78, 86.6, coat);
  mast(y, 404, 9, 76, 84, coat);
  for (const v of [-2, -1, 0, 1, 2])
    panel(y, upon(y, 351.6, v * 12, 34, [1, 0, 0]), 8, 14, [-1, 1], v % 2 ? second : over, { round: 1.4, bevel: 0.4 });

  // The heavy gun lies on the fore deck of the link and fires between the beams.
  panel(y, upright(y, 330, 0, 25, [0, 0, 1]), 52, 24, [-9, 0], over, { round: 3, bevel: 1.4 });
  for (const v of sides) panel(y, upright(y, 330, v * 10.4, 25, [0, 0, 1]), 46, 1.2, [-0.3, 0.8], coat.trim);
  for (const side of sides) {
    const deck = (s: number, rise = 7) => upright(y, s, side * BEAM, pair.point(s, 4.5)[2] + rise, [0, 0, 1]);
    foot(y, deck(138), 'M', coat, 9);
    foot(y, deck(604), 'M', coat, 9);
    foot(y, deck(300), 'M', coat, 9);
    launcher(y, deck(214, 8), 46, 28, 10, coat);
    launcher(y, deck(520, 8), 46, 28, 10, coat);
    bed(y, deck(690, 4), 34, 24, 6, coat);
    crest(y, flank(pair, 464, -8, side, 0.6), 22, coat);
    jets(y, pair.spot(92, 2.62, 2, side), 16, 7, coat);
    jets(y, pair.spot(722, 2.62, 2, side), 16, 7, coat);
    for (let i = 0; i < 9; i++) hatch(y, pair.spot(500 + i * 16, 2.3, 1.9, side), 3.4, coat, i);
  }
  feet(pair, [[176, 3.5], [402, 3.5], [664, 3.5], [150, 0.7], [400, 0.7], [660, 0.7]], 'S', 2, coat); // prettier-ignore
  return y.done();
}
