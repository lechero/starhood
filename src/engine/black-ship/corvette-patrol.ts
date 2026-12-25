import { sides } from '../hull-kit';
import { panel, upon, upright, yard } from '../new-species/craft-kit';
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
  plating,
  room,
  sail,
  stripe,
  twin,
  windows,
  type Coat,
  type Room,
} from './navy-kit';

// The patrol corvette, 400 m, long and slim. Her nose is split: two blades
// with a gap between them, and her eyes sit at the root of the gap. Two rows
// of plates run down each side with a blue stripe over them, and that stripe
// is what a smuggler sees first. Everything is in metres.

// Station, half width of the keel, keel, half beam, foot and head of the side,
// half width of the deck, and the deck.
const body = [
  [94, 4, -9, 9, -4, 4, 4, 8],
  [128, 12, -18, 25, -8, 8, 11, 15],
  [180, 18, -25, 36, -10, 12, 18, 23],
  [250, 21, -28, 41, -11, 14, 21, 28],
  [320, 21, -27, 40, -11, 14, 21, 27],
  [354, 18, -22, 35, -9, 12, 18, 22],
  [370, 15, -17, 29, -7, 10, 15, 17],
];
// One blade of the nose, the same way about its own keel line.
const blade = [
  [0, 0.8, -3, 1.8, -1.5, 0.5, 0.8, 1.4],
  [26, 3, -8, 6, -4, 3, 3, 6],
  [90, 6, -14, 11.5, -7, 6.5, 6, 12],
  [170, 7, -18, 14, -8, 11, 7, 17],
];
const BLADE = 18;
// Metres out, leading and trailing station, thickness and height. The wings
// lie low and hang a little.
const wing: [number, number, number, number, number][] = [
  [30, 206, 352, 9, -15],
  [52, 252, 360, 5.6, -18],
  [68, 288, 364, 2.6, -21],
  [75, 312, 366, 1, -22.4],
];
const doors = sides.map((side): Room => ({ s: 258, y: 41, z: 0.6, side, w: 24, h: 11.5, deep: 22 }));

export function geometry(coat: Coat = navy) {
  const y = yard(400),
    [under, over, , , , second] = coat.plates;
  const skin = hull(y, body, faceted, true),
    nose = twin(y, blade, faceted, BLADE, true);
  lay(skin, (_, face) => (face < 2 ? paint.recess : under), { tail: paint.recess, bow: paint.recess });
  lay(nose, (_, face) => (face < 2 || face > 7 ? paint.recess : under), { bow: over });

  // Two rows of plates on the side, and larger ones above and below.
  const laps = { gap: 0.8, corner: 2.6, lift: [0.3, 1.2] as [number, number] };
  const rows = [
    ...[[150, 238], [290, 350]].map(([s0, s1]) => belt(skin, s0, s1, 0.8, 8.4)), // prettier-ignore
    belt(skin, 243, 273, -7, 8.2),
  ];
  plating(skin, coat, { ...laps, seed: 'patrol side', courses: [[2.04, 2.46], [2.46, 2.86]], long: 24, from: 112, bare: rows }); // prettier-ignore
  plating(skin, coat, { ...laps, seed: 'patrol back', courses: [[3.05, 3.95], [4.04, 5.96]], long: 32, from: 112, bands: [[312, 338]] }); // prettier-ignore
  plating(skin, { ...coat, plates: [under, under, over, second] }, { ...laps, seed: 'patrol keel', courses: [[1.05, 1.95], [-0.95, 0.95]], long: 36, from: 112 }); // prettier-ignore
  plating(nose, coat, { ...laps, seed: 'patrol nose', courses: [[2.05, 2.8], [3.05, 3.95], [4.05, 5.95], [6.05, 6.95], [7.05, 7.95]], long: 27, from: 4, to: 158, bands: [[4, 22]] }); // prettier-ignore
  plating(nose, { ...coat, plates: [under, second] }, { ...laps, seed: 'patrol chin', courses: [[0.05, 0.95], [1.05, 1.95], [8.05, 8.95], [9.05, 9.95]], long: 40, from: 4, to: 158 }); // prettier-ignore

  // The stripe, from the tips of the blades to the engines, with a thin pale line under it.
  stripe(nose, [6, 156], 2.86, 2.6, 1.3, paint.stripe, { run: 22 });
  stripe(skin, [152, 368], 2.92, 3.6, 1.35, paint.stripe, { run: 26 });
  stripe(skin, [152, 368], 2.8, 0.6, 1.3, paint.pale, { run: 26 });

  const sheet = sail(y, wing);
  lay(sheet, (_, face) => (face > 2 ? paint.recess : under));
  const thin = { ...laps, from: 41, to: 74, lift: [0.15, 0.6] as [number, number], corner: 1.8 };
  plating(sheet, coat, { ...thin, seed: 'patrol wing', courses: [[0.2, 0.96], [1.04, 1.96], [2.05, 2.95]], long: 12, bands: [[64, 75]] }); // prettier-ignore
  plating(sheet, { ...coat, plates: [under, second] }, { ...thin, seed: 'patrol under wing', courses: [[4.04, 4.96], [5.04, 5.96]], long: 15 }); // prettier-ignore

  cutRooms(y, doors);
  for (const door of doors) room(y, door, coat, { rim: 1.3, proud: 2.2, field: true });
  windows(skin, coat, { s: [162, 236], z: 3, decks: 2, step: 12, lift: 0.4 });
  windows(skin, coat, { s: [292, 348], z: 3, decks: 2, step: 12, lift: 0.4 });

  // Her eyes in the gap: a dark lens with a ring, and a comb of small ones.
  const eye = upon(y, 93.6, 0, 0, [1, 0, 0]);
  panel(y, eye, 13, 11, [-3, 1.2], over, { round: 4, bevel: 1 });
  panel(y, eye, 9, 8, [1, 1.7], coat.trim, { round: 3.4 });
  panel(y, eye, 7, 6, [1.6, 2], paint.engine, { round: 2.6, glow: 0.7 });
  for (const s of [40, 62, 84, 106])
    for (const side of sides) lamp(y, upright(y, s, side * (BLADE - 4 - s * 0.075), 0, [0, -side, 0]), 1.6, paint.engine); // prettier-ignore

  bridge(y, { s: 208, z: 25.5, long: 30, wide: 27, high: 15.5 }, coat);
  mast(y, 226, 0, 38, 47.4, coat);
  mast(y, 231, 6, 36, 43, coat);

  foot(y, upright(y, 164, 0, 25.5, [0, 0, 1]), 'M', coat, 7);
  foot(y, upright(y, 326, 0, 32, [0, 0, 1]), 'M', coat, 7);
  // The missile box hangs under her, where nothing stands in its way.
  launcher(y, upright(y, 214, 0, -31.6, [0, 0, -1]), 42, 25, 7, coat);
  feet(nose, [[70, 4.6]], 'S', 1.8, coat);
  feet(skin, [[196, 3.5], [338, 3.5], [286, 0.82]], 'S', 1.8, coat); // prettier-ignore
  for (const side of sides) {
    bed(y, upright(y, 318, side * 53, -14.6, [0, 0, 1]), 24, 15, 3, coat);
    crest(y, flank(skin, 281.5, 1, side, 1.6), 8.5, coat);
    for (let i = 0; i < 6; i++) hatch(y, skin.spot(158 + i * 9, 1.6, 1.2, side), 2.6, coat, i);
    for (let i = 0; i < 9; i++) lamp(y, sheet.spot(44 + i * 3.6, 0.3, 0.5, side), 1.4, paint.window, coat, i);
    jets(y, nose.spot(44, 2.35, 1.2, side), 9, 3.4, coat);
    jets(y, skin.spot(359, 2.4, 1.2, side), 10, 5, coat);
  }

  // Three engines in one row, the middle one larger.
  const three = [
    { s: 398, y: -25.5, z: -0.5, r: 10, long: 34 },
    { s: 400, y: 0, z: 0, r: 13, long: 40 },
    { s: 398, y: 25.5, z: -0.5, r: 10, long: 34 },
  ];
  engines(y, three, coat);
  return y.done();
}
