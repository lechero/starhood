import { pair } from '../pair';
import type { CraftPlan, WeaponBay } from '../types';

const sided = (side: 1 | -1) => (side > 0 ? 'port' : 'starboard');
const named = (side: 1 | -1) => (side > 0 ? 'Port' : 'Starboard');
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
  stations: 2,
  size: 'S',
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
});

// No drawing and no description of her was found, so every figure here is
// ours: see docs/craft/dragon.md. One unit is two meters.
export const superDragon: CraftPlan = {
  name: 'Super Dragon',
  faction: 'Alliance',
  kind: 'Heavy strike craft',
  role: 'The Dragon grown up: two throats, four wings, six drives and a pair of gun horns ahead of her shoulders. Six bays open below, abeam, above and astern. No drawing or description of her is known: her shape, her size and her place in the Alliance are our own.',
  color: 0xff6b3d,
  metres: 72,
  basis: 'ours',
  sources: [],
  mesh: 36,
  guns: [-1, 1].flatMap((side) => pair(11, 5 * side, 0.25, 0.36)),
  weapon: {
    name: 'Four horn rails',
    bolt: 'rail',
    color: 0xffc46a,
    cycle: 2.2,
    volleys: 3,
    gap: 0.16,
    speed: 610,
    range: 345,
    size: 2.1,
  },
  gun: { name: 'Horn rail', part: 'rail-s' },
  pylon: [-40, 90, 6],
  bays: [
    {
      id: 'keel',
      name: 'Keel bay',
      at: [-2.6, 0, -3.1],
      out: [0, 0, -1],
      length: 7,
      width: 1.5,
      depth: 1,
      doors: 'split',
      stations: 3,
      size: 'S',
    },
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
    },
  ],
  outline: [49, 0, 20, 10, 0, 24, -40, 42, -38, 30, -46, 0],
  wide: true,
  ready: true,
};
