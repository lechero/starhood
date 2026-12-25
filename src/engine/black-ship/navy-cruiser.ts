import { sides } from '../hull-kit';
import { panel, upon, upright, yard, type Yard } from '../new-species/craft-kit';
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
  house,
  hull,
  jets,
  lamp,
  launcher,
  lay,
  mast,
  navy,
  paint,
  plating,
  room,
  sail,
  stripe,
  twin,
  windows,
  type Coat,
  type Room,
} from './navy-kit';

// The cruiser, 2,500 m: a long wedge that widens slowly, wings low at the stern
// with raised tips, and bright blue lines on every edge. Her bridge deck is on
// the outside, on a block of its own, and four Hawks and a mine take it off.
// So the block is a piece of its own here as well. Everything is in metres.

/** Blue-gray. */
const line: Coat = {
  ...navy,
  plates: [paint.shade, paint.gray, 0x4f5e70, paint.gray, 0x3a4859, paint.blue],
};
// Station, half width of the keel, keel, half beam, foot and head of the side,
// half width of the deck, and the deck.
const wedge = [
  [0, 5, -13, 10, -4, 4, 5, 10],
  [120, 22, -36, 40, -13, 13, 24, 28],
  [900, 90, -94, 142, -31, 36, 86, 74],
  [1700, 150, -140, 232, -46, 54, 140, 114],
  [2140, 150, -142, 240, -48, 57, 142, 120],
  [2322, 120, -112, 206, -38, 45, 112, 94],
];
// Metres out, leading and trailing station, thickness and height.
const wing: [number, number, number, number, number][] = [
  [176, 1480, 2330, 66, -72],
  [420, 1790, 2392, 48, -84],
  [600, 2010, 2424, 32, -70],
  [682, 2116, 2442, 22, -22],
  [734, 2206, 2452, 9, 66],
];
// One shroud holds each pair of engines.
const shroud = [
  [2170, 70, -84, 100, -50, 26, 70, 60],
  [2250, 88, -84, 120, -52, 32, 92, 66],
  [2342, 84, -76, 114, -48, 28, 88, 58],
];
const PAIR = 128;
const doors = sides.map((side): Room => ({ s: 1636, y: 226, z: 3, side, w: 176, h: 46, deep: 130 }));
// The deck that the bridge block stands on.
const BLOCK = { s: 1500, z: 106 };

/** The bridge block. It is drawn in the place where it stands. */
function block(y: Yard, coat: Coat) {
  const { s, z } = BLOCK;
  panel(y, upright(y, s + 142, 0, z + 14, [0, 0, 1]), 312, 196, [-16, 0], coat.plates[4], { round: 26, bevel: 5 });
  house(y, { s: s + 6, y: 0, z: z + 12, long: 268, wide: 156, high: 60 }, coat);
  house(y, { s: s + 34, y: 0, z: z + 70, long: 196, wide: 120, high: 42 }, coat, { tint: coat.plates[2] });
  house(y, { s: s + 176, y: 34, z: z + 110, long: 44, wide: 30, high: 38 }, coat, { tint: coat.plates[2] });
  bridge(y, { s: s + 48, z: z + 110, long: 104, wide: 112, high: 66 }, coat);
  stripe(hull(y, [[s + 30, 79, z, 79, z + 14, z + 20, 70, z + 30], [s + 262, 79, z, 79, z + 14, z + 20, 70, z + 30]], faceted, true), [s + 32, s + 260], 2.5, 3, 0.6, paint.engine, { run: 230, glow: 1.3 }); // prettier-ignore
  mast(y, s + 122, 0, z + 170, z + 204, coat);
  for (const side of sides) mast(y, s + 200, side * 34, z + 146, z + 190, coat);
}
/** The block alone, for the day it comes off. `geometry` without it shows the bare deck. */
export function bridgeBlock(coat: Coat = line) {
  const y = yard(2500);
  block(y, coat);
  return y.done();
}

export function geometry(coat: Coat = line, whole = true) {
  const y = yard(2500),
    [under, over, , , dark, second] = coat.plates;
  const body = hull(y, wedge, faceted, true),
    sheet = sail(y, wing),
    cowl = twin(y, shroud, faceted, PAIR, true);
  lay(body, (_, face) => (face < 2 ? paint.recess : under), { tail: paint.recess });
  lay(sheet, (_, face) => (face > 2 ? paint.recess : under));
  lay(cowl, under, { tail: paint.recess });

  const laps = { gap: 3.6, corner: 12, lift: [1, 4.4] as [number, number], step: 150 };
  const bare = [belt(body, 560, 1440, -10, 14), [1440, 1800, 2, 3] as [number, number, number, number], belt(body, 1800, 2130, -10, 22)]; // prettier-ignore
  plating(body, coat, { ...laps, seed: 'cruiser side', courses: [[2.03, 2.5], [2.5, 2.9]], long: 104, from: 30, bare }); // prettier-ignore
  plating(body, coat, { ...laps, seed: 'cruiser shoulder', courses: [[3.04, 3.5], [3.5, 3.97]], long: 112, from: 30 }); // prettier-ignore
  plating(body, coat, { ...laps, seed: 'cruiser deck', courses: [[4.03, 4.72], [4.74, 5.26]], long: 134, from: 30, bands: [[1160, 1300], [2180, 2322]] }); // prettier-ignore
  plating(body, { ...coat, plates: [under, dark, second, over] }, { ...laps, seed: 'cruiser keel', courses: [[1.04, 1.96], [0.3, 0.97], [-0.28, 0.28]], long: 160, from: 30 }); // prettier-ignore
  const thin = { ...laps, lift: [0.8, 3] as [number, number] };
  plating(sheet, coat, { ...thin, seed: 'cruiser wing', courses: [[0.3, 0.95], [1.03, 1.5], [1.5, 1.97], [2.05, 2.92]], long: 84, bands: [[640, 734]] }); // prettier-ignore
  plating(sheet, { ...coat, plates: [under, dark, second] }, { ...thin, seed: 'cruiser under wing', courses: [[4.08, 4.95], [5.03, 5.97], [6.05, 6.7]], long: 104 }); // prettier-ignore
  plating(cowl, coat, { ...thin, seed: 'cruiser cowl', courses: [[1.1, 1.9], [2.05, 2.95], [3.05, 3.95], [4.05, 5.95], [9.05, 9.95]], long: 80 }); // prettier-ignore

  // The bright lines: on the widest edge of the wedge and on the fronts of the wings.
  stripe(body, [40, 1540], 2.95, 5, 4.6, paint.engine, { run: 110, glow: 1.3 });
  stripe(body, [1740, 2310], 2.95, 5, 4.6, paint.engine, { run: 110, glow: 1.3 });
  stripe(sheet, [250, 732], 0.22, 5, 3.4, paint.engine, { run: 60, glow: 1.3 });
  cutRooms(y, doors);
  for (const door of doors) room(y, door, coat, { rim: 6, proud: 9, field: true });
  windows(body, coat, { s: [566, 1434], z: -6, decks: 6, wide: 7, step: 110, lift: 1.4 });
  windows(body, coat, { s: [1806, 2124], z: -6, decks: 9, wide: 7, step: 80, lift: 1.4 });

  engines(y, sides.flatMap((side) => [72, 184].map((out) => ({ s: 2500, y: side * out, z: -10, r: 48, long: 236 }))), coat, { ring: true }); // prettier-ignore

  // Low houses on the back before and behind the block.
  house(y, { s: 1206, y: 0, z: 84, long: 236, wide: 84, high: 30 }, coat);
  house(y, { s: 1262, y: 0, z: 110, long: 120, wide: 48, high: 24 }, coat, { tint: coat.plates[2] });
  house(y, { s: 1838, y: 0, z: 112, long: 372, wide: 128, high: 36 }, coat);
  house(y, { s: 1880, y: 34, z: 146, long: 150, wide: 34, high: 28 }, coat, { tint: coat.plates[2] });
  mast(y, 1330, 0, 130, 172, coat);
  if (whole) block(y, coat);
  // What is left of the deck under the block.
  panel(y, upright(y, BLOCK.s + 142, 0, 121, [0, 0, 1]), 240, 120, [-14, 0], paint.recess, { round: 8 });

  const deck = (s: number, out: number, z: number, up = 1) => upright(y, s, out, z, [0, 0, up]);
  foot(y, deck(770, 0, 86), 'L', coat, 26);
  foot(y, deck(1000, 0, 112), 'L', coat, 40);
  feet(body, [[1180, 3.5], [1290, 1.5], [1370, 3.5]], 'L', 13, coat); // prettier-ignore
  feet(body, [[620, 3.5]], 'M', 8, coat); // prettier-ignore
  feet(sheet, [[330, 1.35]], 'M', 8, coat); // prettier-ignore
  for (const s of [850, 940]) for (const side of sides) launcher(y, body.spot(s, 3.55, 9, side), 48, 28, 12, coat);
  bed(y, deck(960, 0, -112, -1), 84, 46, 16, coat);
  feet(body, [[260, 3.5], [380, 3.5], [500, 3.5], [720, 3.12], [890, 3.12], [1060, 3.12]], 'S', 5, coat); // prettier-ignore
  feet(body, [[1480, 3.3], [1800, 3.5], [1960, 3.5], [2110, 3.5]], 'S', 5, coat); // prettier-ignore
  feet(body, [[400, 0.6], [600, 0.6], [820, 0.7], [1080, 1.5], [1460, 0.85], [1640, 0.7], [1840, 0.7], [2060, 0.7]], 'S', 5, coat); // prettier-ignore
  feet(sheet, [[500, 1.4], [640, 1.4], [420, 5.4], [560, 5.4]], 'S', 4, coat); // prettier-ignore

  for (const side of sides) {
    crest(y, flank(body, 1496, 2, side, 2), 62, coat);
    jets(y, body.spot(240, 2.3, 4.6, side), 40, 14, coat);
    jets(y, sheet.spot(700, 1.5, 4, side), 40, 18, coat);
    for (let i = 0; i < 14; i++) hatch(y, body.spot(1020 + i * 28, 1.86, 4.6, side), 6, coat, i);
    for (let i = 0; i < 16; i++) lamp(y, body.spot(90 + i * 84, 4.15, 4.8, side), 5, i % 5 ? paint.window : paint.warn);
    for (let i = 0; i < 12; i++) lamp(y, sheet.spot(300 + i * 34, 1.9, 3.4, side), 5, paint.window, coat, i);
    lamp(y, sheet.spot(728, 1.5, 3, side), 9, side > 0 ? paint.warn : paint.engine);
  }
  for (const v of [-1, 0, 1]) panel(y, upon(y, 2322, v * 5, -10 + v * 26, [-1, 0, 0]), 16, 18, [-3, 4], paint.engine, { round: 5, glow: 0.6 }); // prettier-ignore
  return y.done();
}
