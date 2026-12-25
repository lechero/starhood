import type { Vec3 } from '../../lib/astro/kepler';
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
  rounded,
  spar,
  stripe,
  twin,
  windows,
  type Coat,
  type Room,
} from './navy-kit';

// The escort corvette, 620 m, and the strangest ship of the Navy: a round drum
// with a large disc before it, two long prongs that reach past the disc on
// both sides, and four engine pods in a square. The disc listens for the ships
// she escorts, and the guns on the prongs have nothing of her own in their way.
// Everything is in metres.

// Station, half beam, crown, keel, the height of the widest line, how square.
const drum = [
  [214, 50, 50, -50, 0, 2],
  [236, 60, 60, -60, 0, 2.15],
  [410, 61, 61, -61, 0, 2.15],
  [470, 55, 55, -55, 0, 2.1],
  [520, 41, 41, -41, 0, 2],
  [560, 24, 24, -24, 0, 2],
];
// Station, half width of the keel, keel, half beam, foot and head of the side,
// half width of the deck, and the deck.
const prong = [
  [0, 5, -8, 10, -4, 4, 5, 8],
  [26, 9, -14, 19, -7, 8, 10, 14],
  [120, 12, -19, 25, -9, 12, 15, 20],
  [300, 14, -22, 27, -10, 14, 17, 23],
  [390, 13, -20, 25, -9, 12, 15, 21],
  [424, 7, -12, 15, -5, 7, 8, 12],
];
const PRONG = 118;
// The pods stand in a square, so far out and so far up.
const [OUT, UP] = [52, 50];
const pod = (up: number) =>
  [
    [392, 5],
    [402, 15],
    [424, 26],
    [470, 31],
    [512, 31],
  ].map(([s, r]) => [s, r, up + r, up - r, up, 2]);
const doors = sides.map((side): Room => ({ s: 345, y: PRONG + 25.6, z: 1.2, side, w: 25, h: 12, deep: 24 }));

export function geometry(coat: Coat = navy) {
  const y = yard(620),
    { m, x } = y,
    [under, over, , , , second] = coat.plates;
  const body = hull(y, drum, rounded(12)),
    arm = twin(y, prong, faceted, PRONG, true),
    pods = sides.map((side) => twin(y, pod(side * UP), rounded(10), OUT));
  lay(body, under, { step: 12, bow: paint.recess, tail: paint.recess });
  lay(arm, (_, face) => (face < 2 || face > 7 ? paint.recess : under), { bow: over });

  // Hoops of plates round the drum, and long ones on the prongs.
  const laps = { gap: 1, corner: 3.4, lift: [0.6, 1.7] as [number, number] };
  const hoops = [262, 290, 322, 350, 382, 414, 446, 478, 508];
  const rooms = [belt(body, 262, 410, 13, 24.5)];
  plating(body, coat, { ...laps, lift: [1, 2.1], seed: 'escort drum', courses: [[1.1, 2.9], [3.1, 4.9], [7.75, 8.95], [9.1, 9.9], [10.1, 13.9]], long: hoops, step: 18, from: 232, to: 540, bands: [[380, 416]] }); // prettier-ignore
  plating(body, { ...coat, plates: [under, under, over, second] }, { ...laps, lift: [1, 2.1], seed: 'escort keel', courses: [[-0.9, 0.9]], long: hoops, step: 18, from: 232, to: 540 }); // prettier-ignore
  plating(body, coat, { ...laps, lift: [1, 2.1], seed: 'escort sides', courses: [[5.1, 7.65]], long: hoops, step: 18, from: 232, to: 540, bare: rooms }); // prettier-ignore
  const bays = [belt(arm, 60, 180, 1, 9), belt(arm, 302, 368, -8, 11), belt(arm, 196, 300, 1, 9)];
  plating(arm, coat, { ...laps, seed: 'escort prong', courses: [[2.04, 2.5], [2.5, 2.96]], long: 34, step: 40, from: 4, bare: bays, bands: [[4, 28]] }); // prettier-ignore
  plating(arm, coat, { ...laps, seed: 'escort prong deck', courses: [[3.05, 3.95], [4.05, 5.95], [6.05, 6.95], [7.05, 7.95]], long: 42, step: 40, from: 4, bands: [[4, 28], [380, 424]] }); // prettier-ignore
  plating(arm, { ...coat, plates: [under, second, over] }, { ...laps, seed: 'escort prong keel', courses: [[0.05, 0.95], [1.05, 1.95], [8.05, 8.95], [9.05, 9.95]], long: 50, step: 40, from: 4 }); // prettier-ignore
  stripe(arm, [6, 420], 2.9, 2.6, 1.8, paint.stripe, { run: 34 });
  stripe(arm, [6, 420], 2.79, 0.6, 1.75, paint.pale, { run: 34 });

  // Two decks of passage run out to each prong.
  for (const [s, long, high] of [
    [262, 38, 20],
    [372, 52, 24],
  ])
    // prettier-ignore
    for (const side of sides) {
      const p = upright(y, s, side * 76, high / 2, [0, 0, 1]);
      panel(y, p, long, 46, [-high, 0], under, { bevel: 3 });
      panel(y, p, long * 0.72, 40, [0, 1.4], over, { round: 3, bevel: 1 });
      panel(y, upright(y, s, side * 76, -high / 2, [0, 0, -1]), long * 0.72, 40, [0, 1.4], second, { round: 3, bevel: 1 }); // prettier-ignore
      for (let i = -3; i <= 3; i++)
        panel(y, upon(y, s - long / 2 - 0.1, side * (76 + i * 4), 0, [1, 0, 0]), 2.4, 1.8, [-0.3, 0.3], paint.window, { glow: 1.5 }); // prettier-ignore
    }

  // The disc: a dish of plates with a bright line round it and an ear in the middle.
  const n = 40;
  const ring = (r: number, s: number) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + 0.5) * Math.PI * 2) / n;
      return [x(s), r * Math.cos(a), r * Math.sin(a)];
    });
  type Row = [radius: number, station: number];
  const turn = (rows: Row[], tint: number | ((j: number, i: number) => number), glow = 0) =>
    m.shell(rows.map(([r, s]) => ring(r, s)), tint, { glow }); // prettier-ignore
  const fields = [over, under, over, over, second, over, under, over, over, under, second, over];
  turn([[14, 204], [15, 203.6]], coat.trim); // prettier-ignore
  turn(
    [
      [15, 203.6],
      [30, 200],
    ],
    (_, i) => fields[(i >> 3) % 12],
  );
  turn([[30, 200], [31, 199.8]], paint.recess); // prettier-ignore
  turn(
    [
      [31, 199.8],
      [48, 194],
    ],
    (_, i) => fields[((i >> 2) + 5) % 12],
  );
  turn([[48, 194], [49, 193.6]], paint.recess); // prettier-ignore
  turn(
    [
      [49, 193.6],
      [63, 187],
    ],
    (_, i) => fields[((i >> 1) + 2) % 12],
  );
  turn([[63, 187], [65, 185.6]], paint.engine, 1.1); // prettier-ignore
  turn([[65, 185.6], [66.5, 181], [69.5, 180]], over); // prettier-ignore
  turn([[69.5, 180], [71.5, 181.5]], coat.trim); // prettier-ignore
  turn([[71.5, 181.5], [73, 186], [73, 196]], over); // prettier-ignore
  turn([[73, 196], [72, 196.4], [72, 199.6], [73, 200]], paint.recess); // prettier-ignore
  turn([[73, 200], [73, 210], [69, 216]], over); // prettier-ignore
  turn(
    [
      [69, 216],
      [48, 226],
    ],
    (_, i) => fields[((i >> 2) + 3) % 12],
  );
  turn([[2, 166], [5, 170], [6, 178]], paint.engine, 0.9); // prettier-ignore
  turn([[6, 178], [9, 179], [10, 200], [15, 206]], second); // prettier-ignore
  for (let i = 0; i < 3; i++) {
    // Three legs hold the ear.
    const a = Math.PI * (0.5 + (i * 2) / 3),
      [c, d] = [Math.cos(a), Math.sin(a)];
    spar(y, [197, c * 42, d * 42], [177, c * 5, d * 5], 0.9, coat.trim);
  }
  for (let i = 0; i < 24; i++) {
    const a = ((i + 0.5) * Math.PI) / 12;
    lamp(y, upon(y, 198, 72 * Math.cos(a), 72 * Math.sin(a), [0, Math.cos(a), Math.sin(a)]), 2.4, i % 6 ? paint.window : paint.warn, coat, i); // prettier-ignore
  }

  // Four pods on thick arms. The upper two have the new engine with the bright ring.
  for (const [i, form] of pods.entries()) {
    lay(form, under, { step: 14, bow: coat.trim });
    plating(form, coat, { ...laps, seed: `escort pod ${i}`, courses: [[0.12, 3.88], [4.12, 7.88], [8.12, 11.88], [12.12, 15.88], [16.12, 19.88]], long: [434, 470], step: 24, from: 406, bands: [[434, 470]] }); // prettier-ignore
    for (const side of sides) {
      const up = i ? 1 : -1;
      panel(y, upright(y, 478, side * OUT * 0.66, up * UP * 0.66, [0, side * 0.7, up * 0.72]), 84, 30, [-26, 8], under, { bevel: 4 }); // prettier-ignore
    }
  }
  const four = (up: number) => sides.map((side) => ({ s: 620, y: side * OUT, z: up * UP, r: 29.8, long: 122 }));
  engines(y, four(1), coat, { ring: true });
  engines(y, four(-1), coat, { glow: 0x2f6ea8 });
  // The tail of the drum between them, with the vents of the reactor.
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4;
    panel(y, upon(y, 560, 15 * Math.cos(a), 15 * Math.sin(a), [-1, 0, 0]), 5, 5, [-1, 0.8], paint.engine, { round: 1.5, glow: 0.7 }); // prettier-ignore
  }

  cutRooms(y, doors);
  for (const door of doors) room(y, door, coat, { rim: 1.5, proud: 2.6, field: true });
  windows(arm, coat, { s: [62, 178], z: 3.2, decks: 2, step: 15, lift: 0.5 });
  windows(arm, coat, { s: [198, 298], z: 3.2, decks: 2, step: 15, lift: 0.5 });
  windows(body, coat, { s: [264, 408], z: 15.2, decks: 3, step: 9, lift: 1 });

  bridge(y, { s: 250, z: 60, long: 40, wide: 36, high: 21 }, coat);
  mast(y, 274, 0, 76, 83, coat);
  mast(y, 279, 9, 74, 82, coat);
  for (const side of sides) {
    const deck = (s: number) => upright(y, s, side * PRONG, arm.point(s, 4.5)[2] + 7, [0, 0, 1]);
    foot(y, deck(84), 'M', coat, 9);
    launcher(y, deck(172), 44, 26, 9, coat);
    foot(y, deck(262), 'M', coat, 9);
    bed(y, upright(y, 384, side * PRONG, 25, [0, 0, 1]), 26, 20, 6, coat);
    crest(y, flank(arm, 311, 2, side, 2), 12, coat);
    jets(y, arm.spot(44, 2.4, 1.8, side), 13, 5, coat);
    jets(y, arm.spot(398, 2.4, 1.8, side), 13, 5, coat);
    for (let i = 0; i < 8; i++) hatch(y, arm.spot(206 + i * 12, 1.6, 1.7, side), 3, coat, i);
    for (const s of [14, 60, 106, 152, 198]) lamp(y, arm.spot(s, 7.4, 1.9, side), 2.4, paint.engine);
  }
  feet(arm, [[36, 4.6], [216, 3.5], [70, 0.6], [300, 0.6]], 'S', 1.9, coat); // prettier-ignore
  feet(body, [[334, 9.1], [334, 2.9]], 'S', 1.9, coat); // prettier-ignore
  pods.forEach((form, i) => feet(form, [[482, i ? 7.6 : 2.4]], 'S', 1.9, coat));
  return y.done();
}
