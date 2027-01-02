import { pair } from '../pair';
import type { CraftPlan, WeaponBay } from '../types';

const sided = (side: 1 | -1) => (side > 0 ? 'port' : 'starboard');
const named = (side: 1 | -1) => (side > 0 ? 'Port' : 'Starboard');
// Two rooms in line in the keel trunk, as wide as it allows.
const keel = (id: string, name: string, x: number, module: string): WeaponBay => ({
  id,
  name,
  at: [x, 0, -3.1],
  out: [0, 0, -1],
  length: 4,
  width: 1.2,
  depth: 0.8,
  doors: 'split',
  stations: 1,
  size: 'S',
  module,
  paint: 0x11161d,
});
// The outer wall of each throat trunk, under the wing.
const flank = (side: 1 | -1): WeaponBay => ({
  id: 'flank-' + sided(side),
  name: named(side) + ' flank bay',
  at: [-3, 4.2 * side, -1.85],
  out: [0, side, 0],
  length: 4,
  width: 1.2,
  depth: 0.8,
  doors: 'fold',
  stations: 1,
  size: 'S',
  module: 'bay-rotary',
  paint: 0x2a313b,
});
// On top of each gun horn, where the rounds leave upward.
const shoulder = (side: 1 | -1): WeaponBay => ({
  id: 'shoulder-' + sided(side),
  name: named(side) + ' shoulder bay',
  at: [0.6, 5 * side, 1.5],
  out: [0, 0, 1],
  length: 2.25,
  width: 0.6,
  depth: 0.5,
  doors: 'slide',
  stations: 1,
  size: 'XS',
  module: 'bay-swarm',
  paint: 0x444d59,
});

// No drawing and no description of her was found, so every figure here is
// ours: see docs/craft/dragon.md. One unit is two meters.
export const superDragon: CraftPlan = {
  name: 'Super Dragon',
  faction: 'Alliance',
  kind: 'Heavy strike craft',
  role: 'The Dragon grown up: two throats, four wings, six drives and a pair of gun horns ahead of her shoulders. Seven bays open below, abeam, above and under the tail. No drawing or description of her is known: her shape, her size and her place in the Alliance are our own.',
  color: 0xff6b3d,
  metres: 72,
  basis: 'ours',
  sources: [],
  mesh: 36.06,
  guns: [-1, 1].flatMap((side) => pair(11, 5 * side, 0.25, 0.36)),
  weapon: {
    name: 'Four horn rails',
    bolt: 'rail',
    color: 0xffc46a,
    cycle: 2,
    volleys: 3,
    gap: 0.16,
    speed: 610,
    range: 345,
    size: 2.1,
  },
  gun: { name: 'Horn rail', part: 'rail-xs' },
  pylon: [-40, 90, 12],
  bays: [
    keel('keel-fore', 'Forward keel bay', -0.4, 'bay-lance'),
    keel('keel-aft', 'After keel bay', -4.8, 'bay-torpedo'),
    flank(1),
    flank(-1),
    shoulder(1),
    shoulder(-1),
    {
      id: 'tail',
      name: 'Tail bay',
      at: [-14.4, 0, -0.62],
      out: [0, 0, -1],
      length: 2.25,
      width: 0.6,
      depth: 0.5,
      doors: 'slide',
      stations: 1,
      size: 'XS',
      module: 'bay-decoy',
      paint: 0x11161d,
    },
  ],
  // Traced from the built hull, seen from above.
  outline: [
    50, 0, 40, 5, 20, 5, 19, 12, 38, 12, 38, 16, 21, 16, 21, 20, 24, 21, 8, 28, 5, 28, 14, 17, 0, 25, 6, 27, -3, 27,
    -18, 37, -37, 44, -42, 43, -36, 37, -37, 33, -32, 29, -34, 26, -31, 17, -40, 16, -37, 13, -37, 3, -50, 8, -47, 1,
    -49, 0,
  ],
  wide: true,
  views: {
    Battery: [137, 0, 14, 0.6, 0.95, 140],
    Bays: [-135, 0, 6, -2.4, 1.05, 330],
    muzzle: [150, -55, 2, 0.78, 1.15, 180],
  },
  ready: true,
};
