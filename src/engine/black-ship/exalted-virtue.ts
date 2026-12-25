import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { fillet, sides, type P2 } from '../hull-kit';
import { lid, moved, panel, upright, yard } from '../new-species/craft-kit';
import {
  belt,
  bridge,
  crest,
  cutRooms,
  engines,
  foot,
  hull,
  lamp,
  launcher,
  lay,
  navy,
  paint,
  plate,
  plating,
  room,
  windows,
  type Area,
  type Coat,
  type Form,
  type Room,
} from './navy-kit';

// The Exalted Virtue, 2,900 m, flagship of Prince Astor and the ship of state
// of a poor kingdom. She is one long curve: a slim raised prow that swells into
// broad shoulders and closes again over four engines. A brass line runs along
// her widest edge from stem to stern, and her guns stand in even rows in the
// curve. Everything is in metres.

// Station, half beam, crown, keel, height of the widest line, half width of
// the flat deck, half width of the flat keel.
const curve = [
  [0, 3, 34, 16, 26, 1, 1],
  [70, 17, 46, -12, 22, 6, 4],
  [200, 40, 60, -46, 15, 17, 12],
  [500, 80, 88, -90, 4, 42, 26],
  [900, 134, 118, -125, -4, 66, 42],
  [1300, 220, 144, -152, -9, 90, 60],
  [1700, 345, 163, -170, -13, 116, 78],
  [2050, 446, 170, -178, -15, 132, 88],
  [2260, 476, 167, -174, -15, 134, 88],
  [2430, 462, 158, -162, -13, 126, 82],
  [2580, 408, 141, -140, -8, 108, 70],
  [2712, 326, 116, -110, 0, 86, 56],
];
// Two quarter curves that meet in an edge, with a flat deck above and a flat keel below.
const ARC = 7;
const arcs =
  (bulge: number) =>
  ([, half, crown, keel, waist, deck, foot]: number[]): P2[] => {
    const quarter = (from: number, inner: number, end: number) =>
      Array.from({ length: ARC + 1 }, (_, i): P2 => {
        const a = ((from ? i : ARC - i) / ARC) * (Math.PI / 2),
          [c, d] = [Math.cos(a), Math.sin(a)].map((v) => Math.max(0, v) ** (2 / bulge));
        return [inner + (half - inner) * c, waist + (end - waist) * d];
      });
    return [[0, keel], ...quarter(0, foot, keel), ...quarter(1, deck, crown).slice(1), [0, crown]];
  };
// Round her: 0 is the keel line, EDGE the widest line and 16 the crown line.
const EDGE = 1 + ARC;

// The citadel under the bridge, a long drop shape on the deck.
const drop = [
  [1440, 6, 164, 120, 140, 2, 2],
  [1560, 38, 188, 120, 140, 18, 2],
  [1720, 72, 221, 120, 140, 46, 2],
  [1900, 84, 232, 120, 140, 56, 2],
  [2060, 74, 222, 120, 140, 46, 2],
  [2210, 30, 180, 120, 140, 14, 2],
];

// The hangars lie in a gallery along the widest part of each side. The middle
// mouth takes the royal yacht and a hauler side by side.
const gallery = [
  [1880, 380, 12],
  [2010, 452, 30],
  [2100, 494, 43],
  [2130, 500, 46],
  [2400, 500, 46],
  [2430, 494, 43],
  [2530, 440, 28],
  [2640, 350, 10],
];
const DECK = -14;
const mouths = [
  [2153, 48],
  [2265, 150],
  [2377, 48],
].flatMap(([s, w]) => sides.map((side): Room => ({ s, y: 500, z: DECK, side, w, h: 46, deep: 118 })));

// Her guns, as station and way round. Every row has even steps.
const row = (n: number, s0: number, s1: number, t: number) =>
  Array.from({ length: n }, (_, i): [number, number] => [s0 + ((s1 - s0) * i) / (n - 1), t]);
export const guns = {
  upper: row(12, 420, 2575, 11.6),
  lower: row(12, 420, 2575, 4.4),
  deck: row(4, 330, 1290, 14.7),
  keel: row(4, 560, 2360, 1.7),
  heavy: row(3, 1290, 1830, 13.1),
  light: row(3, 980, 1580, 2.8),
  free: row(2, 1130, 2180, 13.3),
};
/** Thicknesses of the feet, so that the guns look over the plates. */
export const RISE = { S: 7, M: 9, L: 15 };

// The missile boxes lean back, so that a Hawk leaves over the bridge.
const TILT: Vec3 = [-0.5, 0, 0.866];

// The prince's paint: bluer and darker than the fleet, with pale edges.
const state: Coat = { ...navy, plates: [0x3a4654, 0x4d5b6c, 0x43526a, 0x4d5b6c, 0x3f4d60, paint.blue], band: 0x31435c };

export function geometry(coat: Coat = state) {
  const y = yard(2900),
    { x, m } = y,
    [under, over, second] = coat.plates;
  const skin = hull(y, curve, arcs(1.75));
  lay(skin, (_, face) => (face < EDGE ? 0x2c3541 : under), { step: 32, tail: paint.recess });

  // Long plates in calm rows, and dark bands that follow the ribs.
  const lines = [
    [980, 1912, 8],
    [980, 1890, -34],
  ];
  const bare: Area[] = [...lines.map(([s0, s1, z]) => belt(skin, s0, s1, z - 3, z + 16)), [1930, 2590, 6.55, 9.4]];
  const laps = { gap: 5, corner: 14, step: 46, lift: [2.2, 5.4] as [number, number], from: 26, long: 190, bands: [[596, 690], [2470, 2600]] as [number, number][], bare }; // prettier-ignore
  plating(skin, coat, { ...laps, seed: 'virtue upper', courses: [[8.25, 9.4], [9.4, 11], [11, 12.9], [12.9, 14.95]] }); // prettier-ignore
  plating(skin, coat, { ...laps, seed: 'virtue deck', courses: [[15.06, 16.94]], from: 60, long: 150 });
  plating(skin, { ...coat, plates: [under, under, over, paint.blue] }, { ...laps, seed: 'virtue lower', courses: [[6.55, 7.75], [4.8, 6.55], [3, 4.8], [1.06, 3], [-0.94, 0.94]] }); // prettier-ignore
  // The brass line along her edge, and a thinner one beside the deck.
  const line = (f: Form, a0: number, a1: number, t: number, half: number, lift: number, tint = coat.trim) => {
    // The line keeps its width while the hull swells, so it is laid in short runs.
    const n = Math.ceil((a1 - a0) / 70);
    for (let i = 0; i < n; i++) {
      const [p, q] = [i, i + 1].map((j) => a0 + ((a1 - a0) * j) / n),
        wide = Math.hypot(...f.point((p + q) / 2, t + 0.2).map((v, k) => v - f.point((p + q) / 2, t - 0.2)[k])) / 0.4;
      plate(f, { a: [p, q], t: [t - half / wide, t + half / wide], lift: [lift, lift], tint, step: 24 });
    }
  };
  line(skin, 8, 2706, EDGE, 4.5, 6);
  line(skin, 200, 2690, 15, 2.2, 6.4);
  line(skin, 200, 2690, 1, 2, 6);

  // The gallery of the hangars, then its mouths cut through everything.
  const rings = gallery.map(([s, out, half]) =>
    sides.map((side) =>
      fillet(
        [
          [300, DECK - half],
          [out, DECK - half],
          [out, DECK + half],
          [300, DECK + half],
        ],
        half * 0.5,
        4,
      ).map(
        // prettier-ignore
        ([v, z]): Vec3 => [x(s), side * v, z],
      ),
    ),
  );
  for (const i of [0, 1]) m.skin(rings.map((pair) => pair[i]), over); // prettier-ignore
  cutRooms(y, mouths);
  for (const mouth of mouths) {
    room(y, mouth, coat, { rim: 5, proud: 5, field: true });
    // Raptors on the hangar floor, 20 m long, with their noses to the door.
    const { s, side, w } = mouth,
      floor = DECK - 23;
    for (let i = 0; i < Math.floor(w / 24); i++)
      for (const deep of [24, 52]) {
        const at = (ahead: number, v: number, up: number): Vec3 => [x(s - w / 2 + 14 + i * 24 + v), side * (500 - deep + ahead), floor + 1.4 + up]; // prettier-ignore
        const [nose, port, starboard, back, tail] = [at(10, 0, 0.6), at(-7, 8.9, 0.6), at(-7, -8.9, 0.6), at(-5, 0, 3.6), at(-10, 0, 1)]; // prettier-ignore
        m.quad(nose, port, back, nose, paint.pale);
        m.quad(nose, starboard, back, nose, paint.gray);
        m.quad(tail, port, back, tail, paint.gray);
        m.quad(tail, starboard, back, tail, paint.gray);
      }
  }
  // A brass line over and under the gallery, and lamps for those who come home.
  for (const side of sides) {
    for (const z of [DECK + 36, DECK - 36]) m.box(x(2265), side * 499, z, 268, 5, 2.6, coat.trim);
    for (let i = 0; i < 12; i++) lamp(y, upright(y, 2139 + i * 23, side * 500, DECK + 41 - 0.5, [0, side, 0]), 5, paint.window, coat, i); // prettier-ignore
  }

  // Rows of lit cabins along both flanks, five decks of 3 m.
  for (const [s0, s1, z] of lines) windows(skin, coat, { s: [s0, s1], z, decks: 5, wide: 31, pitch: 34, step: 30, lift: 2 }); // prettier-ignore

  // The citadel, with cabins of its own, and the bridge on top of it.
  const keep = hull(y, drop, arcs(2.2));
  lay(keep, over, { step: 24 });
  const rooms = [[1690, 2090, 186]].map(([s0, s1, z]) => belt(keep, s0, s1, z - 3, z + 13));
  plating(keep, coat, { seed: 'virtue keep', courses: [[9.6, 11.6], [11.6, 14.9], [15.05, 16.95]], from: 1470, to: 2190, long: 96, lift: [1.6, 4.2], gap: 4, corner: 10, step: 24, bare: rooms }); // prettier-ignore
  windows(keep, coat, { s: [1690, 2090], z: 186, decks: 4, wide: 17, pitch: 20, step: 20, lift: 1.8 });
  line(keep, 1470, 2190, 15, 1.6, 5);
  bridge(y, { s: 1712, z: 233, long: 188, wide: 112, high: 62 }, coat);
  // Three slim masts behind the watch deck.
  for (const [s, v, top] of [
    [1862, 0, 332],
    [1876, 22, 314],
    [1876, -22, 314],
  ]) {
    m.box(x(s), v, (top + 262) / 2, 5, 3.4, top - 262, coat.trim);
    m.box(x(s), v, 284, 10, 7, 40, over);
    for (const [i, z] of [top - 8, top - 18].entries()) m.box(x(s), v, z, 2.4, 34 - i * 12, 2.4, paint.pale);
    lamp(y, upright(y, s, v, top, [0, 0, 1]), 5, paint.warn);
  }

  // The crest on the foredeck, 110 m across, to be read by whoever comes in from above.
  const [, , fore] = skin.point(1080, 16);
  crest(y, { ...upright(y, 1080, 0, fore + 8, [0, 0, 1]), f: [0, -1, 0], l: [1, 0, 0] }, 104, coat);

  // Feet for her guns.
  for (const s of [610, 850]) foot(y, upright(y, s, 0, skin.point(s, 16)[2] + RISE.L, [0, 0, 1]), 'L', coat, 24);
  const seat = (list: [number, number][], size: 'S' | 'M' | 'L') => {
    for (const [s, t] of list)
      for (const side of sides) foot(y, skin.spot(s, t, RISE[size], side), size, coat, RISE[size] + 5);
  };
  for (const list of [guns.upper, guns.lower, guns.deck, guns.keel]) seat(list, 'S');
  seat(guns.heavy, 'L');
  seat(guns.light, 'M');
  seat(guns.free, 'M');
  // The quarterdeck, with three missile boxes a side, and the torpedo beds under the bow.
  panel(y, upright(y, 2366, 0, 172, [0, 0, 1]), 262, 190, [-40, 0], over, { round: 26, bevel: 5 });
  panel(y, upright(y, 2366, 0, 172, [0, 0, 1]), 236, 5, [-1, 1.6], coat.trim);
  for (const side of sides) {
    for (let i = 0; i < 3; i++) launcher(y, upright(y, 2286 + i * 80, side * 52, 190, TILT), 46, 30, 26, coat);
    const bed = skin.spot(820, 6.1, 10, side);
    panel(y, bed, 92, 46, [-22, 0], over, { round: 9, bevel: 2 });
    for (const l of sides) panel(y, moved(y, bed, 0, l * 20.4), 80, 2.4, [-1, 1.5], coat.trim);
  }
  // The door of the shuttles, in her belly.
  const belly = upright(y, 1900, 0, -186, [0, 0, -1]);
  panel(y, belly, 128, 76, [-24, 0], over, { round: 12, bevel: 3 });
  for (const side of sides) {
    panel(y, moved(y, belly, 0, side * 34), 108, 2.6, [-1, 1.4], paint.field, { glow: 1.2 });
    for (const f of [-52, 52]) lamp(y, moved(y, belly, f, side * 22), 5, paint.window);
  }

  // Small things that show her size: hatches, vents, lamps and thrusters.
  const roll = random('virtue deck things');
  for (let i = 0; i < 44; i++) {
    const s = 250 + i * 27 + roll() * 12;
    // Clear of the two turrets and of the crest.
    if ([610, 850].some((v) => Math.abs(s - v) < 92) || Math.abs(s - 1080) < 78 || s > 1425) continue;
    const v = skin.point(s, 15)[1] * (0.25 + 0.5 * roll()),
      size = 8 + 12 * roll();
    for (const side of sides)
      panel(y, upright(y, s, side * v, skin.point(s, 16)[2] + 3, [0, 0, 1]), size * 1.5, size, [-4, 3 + 5 * roll()], [second, under, paint.pale][Math.floor(roll() * 2.12)], { round: 1.5, bevel: 1 }); // prettier-ignore
  }
  for (const side of sides) {
    for (let i = 0; i < 20; i++) {
      const s = 330 + i * 80;
      lamp(y, skin.spot(s, EDGE + 0.32, 5.5, side), 5, paint.window, coat, i);
      // Round ports for ferries and life pods under the line.
      if (i % 2) panel(y, skin.spot(s, 7.2, 5, side), 13, 13, [-5, 2.4], i % 6 === 1 ? paint.pale : coat.trim, { round: 5, bevel: 1.5 }); // prettier-ignore
    }
    for (const [s, t] of [
      [150, 10.5],
      [260, 5.5],
      [2640, 10.2],
      [2640, 5.4],
    ]) {
      const jets = skin.spot(s, t, 5, side);
      panel(y, jets, 58, 24, [-9, 2], over, { round: 5, bevel: 2 });
      for (const f of [-18, -6, 6, 18]) panel(y, moved(y, jets, f, 0, 2), 7, 16, [-0.5, 0.8], paint.engine, { glow: 0.9 }); // prettier-ignore
    }
  }

  // Louvres over the engine rooms, twelve a side, 70 m long.
  for (const side of sides)
    for (let i = 0; i < 12; i++) {
      const slot = skin.spot(2196 + i * 21, 10, 6.4, side);
      panel(y, slot, 15, 74, [-5, 0], i % 4 === 3 ? second : under, { round: 2, bevel: 1 });
      panel(y, slot, 7, 64, [0, 0.7], paint.recess);
    }

  // Four engines in the tail. A pale rib stands between them.
  const four = [-262, -96, 96, 262].map((v) => ({ s: 2900, y: v, z: 2, r: Math.abs(v) > 200 ? 62 : 84, long: 226 }));
  engines(y, four, coat);
  for (const { y: v, r } of four) {
    // Vanes across the throat, and a collar where the engine leaves the hull.
    const ring = (s: number, k: number) => Array.from({ length: 32 }, (_, i): Vec3 => [x(s), v + r * k * Math.cos((i * Math.PI) / 16), 2 + r * k * Math.sin((i * Math.PI) / 16)]); // prettier-ignore
    m.skin([ring(2690, 1.2), ring(2716, 1.24), ring(2736, 1.2)], over, under);
    m.skin([ring(2736.5, 1.17), ring(2744, 1.17)], coat.trim);
    lid(m, ring(2712.8, 1.1), paint.recess);
  }
  return y.done();
}
