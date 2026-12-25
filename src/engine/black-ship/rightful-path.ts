import type { Vec3 } from '../../lib/astro/kepler';
import { sides } from '../hull-kit';
import { lid, panel, upon, upright, yard, type Yard } from '../new-species/craft-kit';
import {
  bed,
  belt,
  bridge,
  casemate,
  cayston,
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
  paint,
  plating,
  room,
  spar,
  twin,
  windows,
  type Area,
  type Coat,
  type Room,
} from './navy-kit';

// The Rightful Path, 3,400 m, battlecruiser of House Cayston. The Navy cruiser
// of a century ago: thicker, straight, and without wings. Her bow is armored
// like the front of a locomotive, with a smokebox door, two lamps and a plow.
// Broadside guns stand in a long box on each flank, and three rows of turrets
// on her back. Three of their rings are empty, because the guns were sold.
// Her sister, the Grace of Divination, is the same hull in clean paint.
// Everything is in metres.

// Station, half width of the keel, keel, half beam, foot and head of the side,
// half width of the deck, and the deck.
const hold = [
  [58, 150, -168, 236, -112, 72, 176, 122],
  [330, 200, -206, 332, -138, 92, 240, 152],
  [900, 240, -226, 430, -150, 112, 304, 176],
  [2300, 262, -231, 486, -152, 122, 336, 190],
  [2950, 250, -216, 476, -142, 112, 316, 180],
  [3190, 210, -192, 420, -118, 92, 262, 158],
];
// The box on each flank.
const OUT = 498;
const box = [
  [640, 30, -58, 52, -40, 30, 34, 46],
  [780, 48, -86, 72, -62, 48, 48, 72],
  [2700, 48, -86, 72, -62, 48, 48, 72],
  [2860, 30, -58, 50, -40, 30, 32, 46],
];
const PORTS = [960, 1180, 1400, 1620];
const ports = PORTS.flatMap((s) => sides.map((side): Room => ({ s, y: OUT + 73, z: -26, side, w: 27, h: 23, deep: 62 }))); // prettier-ignore
const doors = sides.map((side): Room => ({ s: 2330, y: OUT + 73, z: -8, side, w: 196, h: 62, deep: 150 }));
/** The three rows of rings on her back: station, how far out, and how high the foot stands. */
const RINGS = {
  middle: [[330, 0, 14], [500, 0, 34], [680, 0, 20], [866, 0, 14], [2310, 0, 14], [2540, 0, 30], [2790, 0, 14]], // prettier-ignore
  side: [[560, 200, 14], [800, 212, 14], [2420, 224, 14], [2670, 224, 14]], // prettier-ignore
};

export function geometry(coat: Coat = cayston) {
  const y = yard(3400),
    [under, over, second, , , old] = coat.plates;
  const body = hull(y, hold, faceted, true),
    boxes = twin(y, box, faceted, OUT, true);
  lay(body, (s, face) => (s > 2950 ? 0x24272a : face < 2 ? paint.recess : under), { tail: 0x1d1e1f });
  lay(boxes, (_, face) => (face < 2 || face > 7 ? paint.recess : under), { bow: second });

  // Square plates of three ages, with three broad bands of the House.
  const bands: [number, number][] = [
    [150, 560],
    [1500, 1880],
    [2760, 3010],
  ];
  const laps = { gap: 5, lift: [1.4, 6] as [number, number], step: 220, bands };
  const bare: Area[] = [belt(body, 150, 600, -36, 6)];
  plating(body, coat, { ...laps, seed: 'path side', courses: [[2.03, 2.34], [2.34, 2.66], [2.66, 2.97]], long: 150, from: 64, bare }); // prettier-ignore
  plating(body, coat, {
    ...laps,
    seed: 'path shoulder',
    courses: [
      [3.04, 3.5],
      [3.5, 3.97],
    ],
    long: 170,
    from: 64,
  });
  plating(body, coat, { ...laps, seed: 'path deck', courses: [[4.03, 4.5], [4.5, 4.86], [4.88, 5.12]], long: 160, from: 64 }); // prettier-ignore
  plating(body, { ...coat, plates: [under, second, old, under] }, { ...laps, seed: 'path keel', courses: [[1.04, 1.96], [0.52, 0.97], [-0.5, 0.5]], long: 210, from: 64 }); // prettier-ignore
  const lit: Area[] = [
    belt(boxes, 800, 2160, 8, 34),
    ...PORTS.map((s): Area => [s - 26, s + 26, 2, 3]),
    [2214, 2446, 2, 3],
  ];
  plating(boxes, coat, {
    ...laps,
    seed: 'path box',
    courses: [
      [2.04, 2.62],
      [2.62, 2.96],
    ],
    long: 120,
    bare: lit,
  });
  plating(boxes, coat, { ...laps, seed: 'path box deck', courses: [[3.06, 3.94], [4.04, 5.96], [6.06, 6.94]], long: 150 }); // prettier-ignore
  plating(boxes, { ...coat, plates: [under, second, old] }, { ...laps, seed: 'path box keel', courses: [[1.06, 1.94], [0.04, 0.96], [9.04, 9.96]], long: 180 }); // prettier-ignore
  cutRooms(y, [...ports, ...doors]);
  for (const port of ports) casemate(y, port, coat);
  for (const door of doors) room(y, door, coat, { rim: 8, proud: 11, field: true });
  windows(boxes, coat, { s: [806, 2154], z: 10, decks: 8, wide: 9, step: 200, lift: 1.6 });
  windows(body, coat, { s: [156, 594], z: -34, decks: 13, wide: 9, step: 150, lift: 1.6 });
  // Iron straps hold the boxes to the hull.
  for (const side of sides)
    for (let s = 860; s < 2700; s += 262)
      panel(y, upright(y, s, side * 470, 76, [0, side * 0.12, 1]), 26, 150, [-30, 9], s % 3 ? over : old, { bevel: 3 });

  bow(y, coat);

  // The tower, in steps, with two funnels for the heat of old reactors.
  house(y, { s: 1030, y: 0, z: 176, long: 1130, wide: 330, high: 48 }, coat);
  house(y, { s: 1090, y: 0, z: 222, long: 470, wide: 216, high: 34 }, coat, { tint: second });
  house(y, { s: 1650, y: 0, z: 222, long: 420, wide: 190, high: 30 }, coat, { tint: old });
  house(y, { s: 1330, y: 70, z: 254, long: 120, wide: 56, high: 32 }, coat);
  bridge(y, { s: 1128, z: 254, long: 124, wide: 134, high: 54 }, coat);
  for (const s of [1500, 1790]) {
    const ring = (r: number, z: number) =>
      Array.from({ length: 20 }, (_, i): Vec3 => {
        const a = ((i + 0.5) * Math.PI) / 10;
        return [y.x(s + (z - 250) * 0.2) + 1.35 * r * Math.cos(a), r * Math.sin(a), z];
      });
    const turn = (rows: [number, number][], tint: number) => y.m.shell(rows.map(([r, z]) => ring(r, z)), tint); // prettier-ignore
    turn([[44, 240], [38, 282]], over); // prettier-ignore
    turn([[39, 278], [38, 296]], coat.band); // prettier-ignore
    turn([[37, 294], [36, 306]], 0x1d1e1f); // prettier-ignore
    turn([[36, 306], [31, 306], [30, 288]], 0x1d1e1f); // prettier-ignore
    lid(y.m, ring(30, 288), 0x5a2a18, 0.7);
  }
  mast(y, 1290, 0, 254, 326, coat);
  mast(y, 1660, 0, 250, 316, coat);
  mast(y, 2030, 0, 250, 300, coat);

  // Six engines. The second is of another make.
  const six = [230, 0, -230].flatMap((out) => [74, -106].map((z) => ({ s: 3400, y: out, z, r: 80, long: 300 })));
  engines(y, six, coat);
  for (const side of sides) for (const z of [-70, 0, 70]) panel(y, upright(y, 3140, side * 450, z - 10, [0, side, 0]), 90, 44, [-20, 10], z ? over : coat.band, { bevel: 4 }); // prettier-ignore

  // Three rows of rings. The older feet are square.
  const ring = (s: number, out: number, rise: number, side = 1) => {
    const z = body.point(s, 4.5)[2] + rise;
    if (s % 40 === 0) panel(y, upright(y, s, side * out, z - rise * 0.35, [0, 0, 1]), 66, 66, [-rise, 0], old, { bevel: 4 }); // prettier-ignore
    foot(y, upright(y, s, side * out, z, [0, 0, 1]), 'L', coat, rise + 4);
  };
  for (const [s, out, rise] of RINGS.middle) ring(s, out, rise);
  for (const [s, out, rise] of RINGS.side) for (const side of sides) ring(s, out, rise, side);

  for (const i of [0, 1, 2, 3])
    for (const side of sides) launcher(y, upright(y, 1010 + i * 90, side * (OUT + 14), 82, [0, 0, 1]), 48, 30, 14, coat); // prettier-ignore
  for (const side of sides) bed(y, upright(y, 620, side * 120, -232, [0, 0, -1]), 88, 50, 26, coat);
  const row = (n: number, s: number, step: number, t: number) => Array.from({ length: n }, (_, i): [number, number] => [s + i * step, t]); // prettier-ignore
  feet(boxes, row(7, 970, 262, 3.5), 'S', 7, coat);
  feet(boxes, row(7, 830, 262, 1.5), 'S', 7, coat);
  feet(body, [[200, 3.5], [420, 3.4], [640, 3.4]], 'S', 7, coat); // prettier-ignore
  feet(body, [[2900, 3.5], [3060, 3.5]], 'S', 7, coat); // prettier-ignore
  feet(body, [[240, 0.7], [440, 0.8], [800, 0.8], [1100, 0.8], [1400, 0.8], [1700, 0.8], [2000, 0.8], [2300, 0.8], [2600, 0.8], [2880, 0.8], [3080, 0.8]], 'S', 7, coat); // prettier-ignore

  for (const side of sides) {
    crest(y, flank(boxes, 2560, -8, side, 7), 74, coat);
    jets(y, body.spot(120, 2.6, 6, side), 50, 18, coat);
    jets(y, body.spot(3040, 2.8, 6, side), 60, 22, coat);
    for (let i = 0; i < 16; i++) hatch(y, body.spot(260 + i * 34, 1.8, 6, side), 7, coat, i);
    for (let i = 0; i < 24; i++) lamp(y, body.spot(120 + i * 126, 4.1, 6.4, side), 6, i % 6 ? paint.window : paint.warn, coat, i); // prettier-ignore
    for (let i = 0; i < 4; i++)
      spar(y, [2920 + i * 14, side * 210, 170 - i * 8], [3176, side * (228 - i * 26), 150 - i * 6], 5, i % 2 ? old : coat.trim); // prettier-ignore
  }
  return y.done();
}

/** The front of a locomotive: a round door with its bolts, two lamps, a brow of
 * slabs, and a plow below. */
function bow(y: Yard, coat: Coat) {
  const { m, x } = y,
    [under, over, second, , , old] = coat.plates,
    Z = -4;
  const ring = (r: number, s: number, n = 36) =>
    Array.from({ length: n }, (_, i): Vec3 => {
      const a = ((i + 0.5) * Math.PI * 2) / n;
      return [x(s), r * Math.cos(a), Z + r * Math.sin(a)];
    });
  const turn = (rows: [r: number, s: number][], tint: number, glow = 0) => m.shell(rows.map(([r, s]) => ring(r, s)), tint, { glow }); // prettier-ignore
  turn([[0, 13], [44, 16], [84, 25]], second); // prettier-ignore
  turn([[84, 25], [88, 25], [88, 34]], coat.trim); // prettier-ignore
  turn([[88, 32], [110, 32]], over); // prettier-ignore
  turn([[110, 32], [116, 38], [116, 64]], coat.band); // prettier-ignore
  for (let i = 0; i < 20; i++) {
    const a = ((i + 0.5) * Math.PI) / 10;
    panel(y, upon(y, 31, 99 * Math.cos(a), Z + 99 * Math.sin(a), [1, 0, 0]), 11, 11, [-1, 5], i % 7 === 3 ? old : coat.trim, { round: 4, bevel: 1.4 }); // prettier-ignore
  }
  // Two straps across the door, and the lamp in the middle of it.
  for (const z of [-34, 34]) panel(y, upon(y, 21, 0, Z + z, [1, 0, 0]), 172, 13, [-6, 4], over, { bevel: 1.6 });
  panel(y, upon(y, 14, 0, Z, [1, 0, 0]), 40, 40, [-4, 7], coat.trim, { round: 18, bevel: 2 });
  panel(y, upon(y, 8, 0, Z, [1, 0, 0]), 28, 28, [-1, 1.6], paint.window, { round: 13, glow: 1.8 });
  for (const side of sides) {
    // One lamp of the two still burns.
    panel(y, upright(y, 62, side * 124, 128, [0, 0, 1]), 56, 44, [-20, 34], over, { bevel: 4 });
    panel(y, upon(y, 33.6, side * 124, 144, [1, 0, 0]), 32, 28, [-2, 3], coat.trim, { round: 12 });
    panel(y, upon(y, 30.8, side * 124, 144, [1, 0, 0]), 24, 20, [-1, 1.4], side > 0 ? paint.window : paint.recess, { round: 9, glow: side > 0 ? 1.8 : 0 }); // prettier-ignore
    // Slabs of armor on both cheeks, bolted on year after year.
    for (const [z, high, wide, thick, tint] of [
      [44, 52, 92, 26, coat.band],
      [-14, 56, 100, 20, over],
      [-74, 54, 88, 30, old],
    ])
      panel(y, upon(y, 58, side * (120 + wide / 2), z, [1, 0, 0]), wide, high, [-10, thick], tint, { bevel: 5 });
    panel(y, upon(y, 58, side * 62, 92, [1, 0, 0]), 112, 34, [-10, 18], side > 0 ? second : over, { bevel: 4 });
  }
  // The plow: a sharp shoe and the bars that lean back from it.
  const shoe = hull(y, [[0, 2, -234, 4, -230, -214, 2, -208], [74, 186, -234, 198, -230, -214, 186, -206], [150, 204, -230, 216, -226, -204, 200, -196]], faceted, true); // prettier-ignore
  lay(shoe, (_, face) => (face === 3 || face === 4 ? over : under), { bow: over });
  for (let i = -7; i <= 7; i++) {
    const out = i * 25;
    spar(y, [14 + Math.abs(out) * 0.36, out, -212], [54, out * 0.94, -96], 6, i % 4 === 2 ? old : i % 2 ? coat.band : over, 5); // prettier-ignore
  }
  panel(y, upon(y, 54, 0, -102, [1, 0, 0]), 366, 22, [-10, 9], over, { bevel: 4 });
}
