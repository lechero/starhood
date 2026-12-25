import { sides } from '../hull-kit';
import { panel, upon, upright, yard } from '../new-species/craft-kit';
import {
  bed,
  bridge,
  casemate,
  crest,
  cutRooms,
  engines,
  faceted,
  feet,
  flank,
  foot,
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
  rounded,
  stripe,
  twin,
  windows,
  type Area,
  type Coat,
  type Form,
  type Room,
} from './navy-kit';

// The battleship, 5,800 m, the mark of a real fleet. A clean spearhead: sharp
// at the bow and broad at the stern, with three terraces that climb to a low
// command block. Her largest guns stand in one line on the back and in one on
// the belly. She is so large that no plate shows it, so thousands of small blue
// lights do: every one is a room. Everything is in metres.

/** Deep blue-gray. */
const deep: Coat = {
  ...navy,
  plates: [0x323f4f, 0x465669, 0x3d4b5e, 0x465669, 0x2b3748, paint.blue],
};
const ICE = 0x8fc2ff;

// Station, half width of the keel, keel, half beam, foot and head of the side,
// half width of the deck, and the deck.
const spear = [
  [0, 3, -14, 8, -6, 6, 3, 12],
  [300, 40, -74, 92, -28, 28, 46, 58],
  [1600, 230, -230, 500, -80, 84, 290, 180],
  [3300, 480, -372, 1078, -140, 150, 640, 300],
  [4800, 560, -424, 1106, -150, 165, 700, 360],
  [5270, 490, -380, 1000, -130, 150, 610, 325],
];
// A terrace: station, half width, foot and roof.
const terrace = (rows: [s: number, half: number, foot: number, top: number][]) =>
  rows.map(([s, half, low, top]) => [s, half, low, half, low + 1, top - 14, Math.max(2, half - 18), top]);
const steps = [
  terrace([[1960, 20, 170, 226], [2400, 124, 200, 296], [3300, 334, 270, 372], [4800, 434, 330, 432], [5080, 384, 310, 404]]), // prettier-ignore
  terrace([[2580, 20, 290, 330], [3300, 224, 350, 434], [4700, 324, 410, 494], [4950, 284, 400, 474]]), // prettier-ignore
  terrace([[3160, 20, 400, 440], [3600, 160, 430, 506], [4540, 214, 470, 548], [4740, 186, 470, 530]]), // prettier-ignore
];
const blister = [
  [4520, 40],
  [4640, 190],
  [4820, 296],
  [4980, 318],
  [5290, 318],
].map(([s, r]) => [s, r, r - 4, -r - 4, -4, 2]);
const OUT = 762;
// The gun ports and the hangar mouths stand where the flanks run straight.
const wide = (s: number) => 1078 + ((s - 3300) * 28) / 1500;
const ports = Array.from({ length: 8 }, (_, i) => 3362 + i * 86).flatMap((s) => sides.map((side): Room => ({ s, y: wide(s) + 5, z: -20, side, w: 27, h: 23, deep: 62 }))); // prettier-ignore
const doors = [4186, 4530].flatMap((s) => sides.map((side): Room => ({ s, y: wide(s) + 6, z: 2, side, w: 236, h: 76, deep: 190 }))); // prettier-ignore

export function geometry(coat: Coat = deep) {
  const y = yard(5800),
    [under, over, second, , dark] = coat.plates;
  const body = hull(y, spear, faceted, true),
    decks = steps.map((knots) => hull(y, knots, faceted, true)),
    pods = twin(y, blister, rounded(12), OUT);
  lay(body, (_, face) => (face < 2 ? paint.recess : under), { tail: paint.recess });
  decks.forEach((deck, i) => lay(deck, (_, face) => (face > 2 ? under : [over, second, over][i])));
  lay(pods, under, { step: 60, tail: paint.recess });

  const laps = { gap: 8, corner: 26, lift: [2, 9] as [number, number], step: 320 };
  const bare: Area[] = [
    [620, 2830, 2, 3],
    [3320, 4680, 2, 3],
  ];
  plating(body, coat, { ...laps, seed: 'battleship side', courses: [[2.03, 2.5], [2.5, 2.92]], long: 210, from: 90, bare }); // prettier-ignore
  plating(body, coat, { ...laps, seed: 'battleship shoulder', courses: [[3.03, 3.34], [3.34, 3.66], [3.66, 3.98]], long: 240, from: 90 }); // prettier-ignore
  plating(body, coat, { ...laps, seed: 'battleship deck', courses: [[4.02, 4.36], [4.36, 4.7]], long: 250, from: 90, bands: [[4800, 5270]] }); // prettier-ignore
  plating(body, coat, {
    ...laps,
    seed: 'battleship fore deck',
    courses: [[4.72, 5.28]],
    long: 250,
    from: 90,
    to: 2060,
  });
  plating(body, { ...coat, plates: [under, dark, paint.blue, second] }, { ...laps, seed: 'battleship keel', courses: [[1.03, 1.5], [1.5, 1.97], [0.5, 0.97], [-0.47, 0.47]], long: 300, from: 90 }); // prettier-ignore
  decks.forEach(
    (deck, i) =>
    plating(deck, coat, { ...laps, lift: [1, 5], corner: 18, seed: `battleship terrace ${i}`, courses: [[4.04, 5.96]], long: 230 }), // prettier-ignore
  );
  plating(pods, coat, { ...laps, seed: 'battleship blister', courses: [[0.1, 3.9], [4.1, 7.9], [8.1, 11.9], [12.1, 15.9], [16.1, 19.9], [20.1, 23.9]], long: 240, step: 90, from: 4660 }); // prettier-ignore
  stripe(body, [80, 5250], 2.965, 7, 9.4, coat.trim, { run: 190 });

  cutRooms(y, [...ports, ...doors]);
  for (const port of ports) casemate(y, port, coat);
  for (const door of doors) room(y, door, coat, { rim: 9, proud: 13, field: true });

  // The lights. A run of rooms steps up wherever the deck under it does.
  const rooms = (f: Form, [s0, s1]: [number, number], low: number, high: number, run = 170) => {
    const n = Math.round((s1 - s0) / run);
    for (let i = 0; i < n; i++) {
      const [a, b] = [i, i + 1].map((j) => s0 + ((s1 - s0) * j) / n),
        foot = Math.max(...[a, b].map((s) => f.point(s, 2)[2])) + low,
        head = Math.min(...[a, b].map((s) => f.point(s, 3)[2])) - high,
        count = Math.min(9, Math.floor((head - foot) / 3));
      if (count > 0) windows(f, coat, { s: [a + 7, b - 7], z: foot + 3, decks: count, wide: 7, pitch: 15, step: 90, lift: 1.2, tint: ICE }); // prettier-ignore
    }
  };
  rooms(body, [640, 1590], 14, 22, 190);
  rooms(body, [1610, 2810], 34, 46, 200);
  rooms(body, [3330, 4050], 176, 34, 180);
  rooms(decks[0], [2420, 3290], 42, 6);
  rooms(decks[0], [3310, 4790], 42, 6);
  rooms(decks[1], [2800, 3290], 30, 6);
  rooms(decks[1], [3310, 4690], 30, 6);
  rooms(decks[2], [3620, 4530], 26, 6);

  // The low command block on the highest terrace.
  const lit = { glass: ICE };
  house(y, { s: 3690, y: 0, z: 506, long: 700, wide: 236, high: 48 }, coat, lit);
  house(y, { s: 3740, y: 0, z: 552, long: 330, wide: 168, high: 34 }, coat, { ...lit, tint: second });
  house(y, { s: 4140, y: 0, z: 552, long: 180, wide: 120, high: 40 }, coat, { ...lit, tint: second });
  bridge(y, { s: 3776, z: 584, long: 126, wide: 140, high: 54 }, coat);
  mast(y, 3880, 0, 626, 664, coat);
  for (const side of sides) mast(y, 4200, side * 36, 590, 650, coat);

  // Two great engines outside, and four between them.
  const at = (list: number[], s: number, r: number, long: number) =>
    engines(y, list.flatMap((out) => sides.map((side) => ({ s, y: side * out, z: -4, r, long }))), coat, { glow: paint.violet, ring: true }); // prettier-ignore
  at([OUT], 5800, 270, 800);
  at([122, 340], 5640, 96, 400);
  for (const v of [-1.5, -0.5, 0.5, 1.5]) for (const z of [190, -210]) panel(y, upon(y, 5270, v * 190, z, [-1, 0, 0]), 130, 60, [-8, 12], over, { round: 12, bevel: 5 }); // prettier-ignore

  // The largest guns: two on the back, the second firing over the first, and two on the belly.
  const deck = (s: number, z: number, up = 1) => upright(y, s, 0, z, [0, 0, up]);
  foot(y, deck(1180, 166), 'XL', coat, 40);
  foot(y, deck(1640, 236), 'XL', coat, 62);
  foot(y, deck(1660, -262, -1), 'XL', coat, 36);
  foot(y, deck(2300, -326, -1), 'XL', coat, 44);
  const row = (n: number, s: number, step: number, t: number) => Array.from({ length: n }, (_, i): [number, number] => [s + i * step, t]); // prettier-ignore
  feet(body, [...row(4, 2080, 330, 4.25), ...row(4, 3500, 360, 4.2)], 'L', 18, coat);
  feet(body, [...row(2, 2620, 330, 0.62), ...row(3, 3500, 420, 0.62)], 'L', 18, coat);
  for (const [s] of row(10, 3400, 128, 0))
    for (const side of sides) launcher(y, decks[0].spot(s, 4.115, 13, side), 48, 30, 14, coat);
  for (const s of [860, 1330]) for (const side of sides) bed(y, body.spot(s, s < 1000 ? 0.52 : 1.5, 16, side), 90, 50, 22, coat); // prettier-ignore

  // Point defense in long rows.
  feet(body, row(11, 1700, 150, 3.5), 'S', 10, coat);
  feet(body, row(11, 3390, 134, 3.5), 'S', 10, coat);
  feet(body, row(11, 1700, 150, 1.5), 'S', 10, coat);
  feet(body, row(11, 3390, 134, 1.5), 'S', 10, coat);
  feet(body, row(6, 420, 170, 0.86), 'S', 10, coat);
  feet(body, row(5, 4860, 80, 4.3), 'S', 10, coat);
  feet(body, row(6, 420, 170, 4.4), 'S', 10, coat);
  feet(decks[1], row(9, 3560, 120, 4.1), 'S', 7, coat);

  for (const side of sides) {
    crest(y, flank(body, 3040, 0, side, 10), 170, coat);
    jets(y, body.spot(380, 2.5, 9.4, side), 90, 26, coat);
    jets(y, body.spot(5120, 2.5, 9.4, side), 110, 44, coat);
    for (let i = 0; i < 40; i++) lamp(y, body.spot(150 + i * 126, 3.02, 7, side), 9, i % 8 ? ICE : paint.warn);
    for (let i = 0; i < 26; i++) lamp(y, body.spot(380 + i * 180, 1.03, 11, side), 9, ICE);
  }
  return y.done();
}
