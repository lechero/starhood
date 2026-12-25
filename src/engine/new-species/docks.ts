import type { Vec3 } from '../../lib/astro/kepler';
import { dock, hangar, kitDock, kitHangar } from '../bay-rows';
import type { Bay } from '../exforce/docking';

// The docks of The New Species, in metres. The builders draw the doors. A
// carrier has ships of her own in some docks and keeps the others shut, so
// these bays belong to a second look at her, with every door open and nobody
// in. The looks are in looks.ts.

const sides = [1, -1] as const;
const word = (side: number) => (side > 0 ? 'Port' : 'Starboard');

/** Valor and Armstrong: a small shuttle bay in each side, with a bulkhead between them. */
const shuttle = { s: 91.2, y: 18.08, z: -4.16, w: 13.12, h: 7.52 };
export const frigate = kitHangar(160, { ...shuttle, deep: 17.76 }, { name: 'Shuttle bay' });
/** With the bulkhead folded away one hall runs through her, 36 m long. */
export const frigateThrough = kitHangar(160, { ...shuttle, deep: 35.2 }, { name: 'Shuttle bay', sides: [1] }).map(
  (bay): Bay => ({ ...bay, id: 'shuttle-bay', name: 'Shuttle bay, right through her' }),
);

/** The landing deck of Liberty is open to both sides. The free pads are the
 * painted ones, and a shuttle stands on each with her nose over the edge. */
export const liberty = hangar(300, {
  name: 'Landing deck',
  s: 235.2,
  y: 26.4,
  floor: -7,
  wide: 16,
  high: 10.4,
  deep: [0, 25.1],
  sill: 0.2,
});

/** Thanatos: five docks for frigates and a slot for fighters in each side. */
export const thanatos = sides.flatMap((side): Bay[] => [
  ...[
    [892.8, 237.2],
    [1084.8, 289.16],
    [1276.8, 259.77],
    [1468.8, 292.28],
    [1660.8, 289.15],
  ].map(([s, y], i) =>
    kitDock(2400, { s, y: side * y, z: 0, w: 60, h: 50, deep: 190 }, `${word(side)} dock ${i + 1}`, 'out'),
  ),
  ...kitHangar(
    2400,
    { s: 571.2, y: 268.66, z: 0, w: 145, h: 16, deep: 62 },
    { name: 'Fighter bay', places: 6, sides: [side] },
  ),
]);

/** Leviathan: three rows of five docks for destroyers in each side, and fighter
 * bays between the slabs over and under them, whose doors look up and down. A
 * line of lamps runs along the roof of each. */
const rows: [name: string, z: number, doors: [s: number, y: number][]][] = [
  ['upper', 126.9, [[2235.6, 687.39], [2462.4, 701.36], [2689.2, 707.39], [2916, 703.73], [3142.8, 693.64]]],
  ['middle', 0, [[2192.4, 683.83], [2419.2, 699.17], [2646, 707.05], [2872.8, 705], [3099.6, 695.94]]],
  ['lower', -126.9, [[2235.6, 687.39], [2462.4, 701.36], [2689.2, 707.39], [2916, 703.73], [3142.8, 693.64]]],
]; // prettier-ignore
const seams: [name: string, s: number, y: number, z: number, tilt: number][] = [
  ['Upper fighter bay 1', 2440.8, 609.18, 303.03, 47.8],
  ['Upper fighter bay 2', 2602.8, 616.37, 303.75, 47.8],
  ['Upper fighter bay 3', 2764.8, 617.33, 303.52, 47.8],
  ['Lower fighter bay 1', 2764.8, 631.21, -302.29, -44.2],
  ['Lower fighter bay 2', 2926.8, 626.97, -300.14, -44.2],
];
export const leviathan = sides.flatMap((side): Bay[] => [
  ...rows.flatMap(([name, z, doors]) =>
    doors.map(([s, y], i) =>
      kitDock(5400, { s, y: side * y, z, w: 110, h: 80, deep: 345 }, `${word(side)} ${name} dock ${i + 1}`, 'out'),
    ),
  ),
  ...seams.flatMap(([name, s, y, z, tilt]) =>
    kitHangar(5400, { s, y, z, w: 145, h: 18, deep: 62, tilt }, { name, places: 5, high: 14.9, sides: [side] }),
  ),
]);

/** One dock in one side only, where a frigate lies along the ship. */
export const lacedaemon = [
  kitDock(5000, { s: 1875, y: 182, z: -12.5, w: 225, h: 62, deep: 84 }, 'State dock', 'ahead'),
];
export const nidhogg = [
  kitDock(9600, { s: 6144, y: 777.6, z: 0, w: 259.2, h: 80.6, deep: 86.4 }, 'Service dock', 'ahead'),
];

/** The four shuttle docks of Tripoli. */
export const tripoli = [
  { s: 932.8, name: 'Forward shuttle dock' },
  { s: 2932.8, name: 'After shuttle dock' },
].flatMap(({ s, name }) =>
  kitHangar(4800, { s, y: 142.08, z: 0, w: 60, h: 24, deep: 50 }, { name, places: 2 }),
);

/** The low hangar in each side of the Gont's cruiser. */
export const gontCruiser = kitHangar(1000, { s: 336, y: 73, z: -33, w: 52, h: 13, deep: 46 }, { places: 2 });

/** The old station HSS Aurora. Two of her eight docks were shut for good, and
 * her last destroyer lies in a third. */
export const hssAurora = [
  [1, 730],
  [1, 1500],
  [1, 1885],
  [-1, 1500],
  [-1, 1885],
].map(([side, s]) =>
  kitDock(
    3000,
    { s, y: side * 470, z: -45, w: 296, h: 112, deep: 170 },
    `${word(side)} dock ${[730, 1115, 1500, 1885].indexOf(s) + 1}`,
    'ahead',
  ),
);

/** The cells of the Omni carrier: three rows of four in each side. Behind the
 * throat of a cell is room for a frigate, whose ram stands in the opening. */
export const omniCarrier = sides.flatMap((side) =>
  (['Upper', 'Middle', 'Lower'] as const).flatMap((name, row) =>
    [0, 1, 2, 3].map((n) =>
      dock(1300, {
        name: `${name} ${side > 0 ? 'port' : 'starboard'} cell ${n + 1}`,
        s: 650 - (row === 1 ? 35.5 : 74.5) + 78 * n,
        y: side * 218,
        z: 60 - 60 * row,
        wide: 44,
        high: 36,
        deep: 160,
        bow: 'out',
      }),
    ),
  ),
);

/** Station Urona 3 has cradles like open hands, on arms round her middle. A
 * ship backs in between the ribs, stern to the lock at the inner end. The planks
 * curve up on both sides of her, so she lies high over the clamp. */
type Cradle = {
  name: string;
  /** As `bays` in urona-3.ts has them, in metres from her middle. */
  turn: number;
  z: number;
  out: number;
  long: number;
  tall: number;
  /** What is free between the planks: to each side, down and up from the middle. */
  half: number;
  low: number;
  high: number;
  /** So far to starboard of the middle, seen by the guest. */
  off?: number;
};
function cradle({ name, turn, z, out, long, tall, half, low, high, off = 0 }: Cradle): Bay {
  const [c, d] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)],
    k = 400 / 900,
    inside = (long - 12) / 2,
    face = 4 - tall / 2;
  const at = (r: number): Vec3 => [(r * c + off * d) * k, (r * d - off * c) * k, (z + face) * k];
  return {
    id: name.toLowerCase().replaceAll(' ', '-'),
    name,
    kind: 'clamp',
    at: at(out - inside),
    out: [0, 0, 1],
    ahead: [c, d, 0],
    room: { fore: inside, aft: inside, half, clear: face + low, height: high - face },
    reach: 24,
    lane: [at(out + 2.5 * long)],
  };
}
// The first is the bay of Lowelana. Her gangway reaches in from port. The
// cradle astern is broken.
export const urona3 = [
  cradle({ name: 'Starboard repair bay', turn: -102, z: 22, out: 440, long: 162, tall: 54, half: 19.4, low: 14, high: 18.2, off: 1 }), // prettier-ignore
  cradle({ name: 'Port repair bay', turn: 76, z: -14, out: 452, long: 238, tall: 66, half: 27.1, low: 17, high: 24.5 }),
];

/** A dock for a scout in each wing of Ninel. It is a frame of 58 by 18 m and only
 * 5 m deep, so the mast of the clamp stands in it and the head is just over the
 * rim. The scout lies along the wing, outside. */
export const ninel = sides.map((side): Bay => {
  const out: Vec3 = [0.2068, side * 0.9778, -0.0326],
    foot: Vec3 = [13.33, side * 35.57, -2.54];
  return {
    id: side > 0 ? 'port-scout-dock' : 'starboard-scout-dock',
    name: side > 0 ? 'Port scout dock' : 'Starboard scout dock',
    kind: 'clamp',
    at: foot.map((v, i) => v + (out[i] * 14.5) / 3) as Vec3,
    out,
    ahead: [0.9784, side * -0.2069, 0],
    room: { fore: 120, aft: 120, half: 35, clear: -2 },
    reach: 24,
  };
});
