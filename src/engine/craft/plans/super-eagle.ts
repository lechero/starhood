import { pair } from '../pair';
import type { CraftPlan, WeaponBay } from '../types';

// Our own design. No drawing of her was found: see docs/craft/eagle.md for what
// the author says of her, which is only the floor she takes and her lift fans.

const belly = (side: 1 | -1): WeaponBay => ({
  id: side > 0 ? 'belly-port' : 'belly-starboard',
  name: side > 0 ? 'Port belly bay' : 'Starboard belly bay',
  at: [-1.08, side * 0.582, -1.042],
  out: [0, 0, -1],
  length: 3.81,
  width: 1.016,
  depth: 0.847,
  doors: 'split',
  stations: 1,
  size: 'XS',
  module: side > 0 ? 'bay-rack' : 'bay-railpod',
  paint: 0x474f5b,
});
// In the flat wall of each cheek, behind the intake. The duct has gone inboard by then.
const cheek = (side: 1 | -1): WeaponBay => ({
  id: side > 0 ? 'cheek-port' : 'cheek-starboard',
  name: side > 0 ? 'Port cheek bay' : 'Starboard cheek bay',
  at: [-0.14, side * 2.206, -0.458],
  out: [0, side, 0],
  length: 3.81,
  width: 1,
  depth: 0.847,
  doors: 'split',
  stations: 1,
  size: 'XS',
  module: side > 0 ? 'bay-swarm' : 'bay-decoy',
  paint: 0x3a4558,
});

export const superEagle: CraftPlan = {
  name: 'Super Eagle',
  faction: 'EDF',
  kind: 'Heavy carrier fighter',
  role: 'Our own idea of the Eagle that came after. Two seats, two engines with nozzles that turn, four guns and four weapons bays, and she still folds into an Eagle’s stand.',
  color: 0x9be4ff,
  metres: 18.4,
  basis: 'ours',
  sources: [
    {
      title: 'The author on a Super Eagle with a jump drive',
      url: 'https://frontierssaga.com/community/frontiers-saga-ship-designs/jump-drive-equipped-super-eagle/',
    },
  ],
  mesh: 15.58,
  // The chines of the nose, then the shoulders.
  guns: [...pair(4.66, 0, 0.1, 0.79), ...pair(0.62, 0, 0.7, 1.57)],
  weapon: {
    name: 'Four railguns',
    bolt: 'rail',
    color: 0xffbe55,
    cycle: 1,
    volleys: 5,
    gap: 0.19,
    speed: 580,
    range: 270,
    size: 1.1,
  },
  gun: { name: 'Railgun', part: 'rail-xs' },
  pylon: [-58, 84, 2.5],
  bays: [belly(1), belly(-1), cheek(1), cheek(-1)],
  outline: [
    50, 0, 39, 5, 30, 7, 29, 11, 11, 15, -16, 39, -18, 39, -25, 26, -38, 11, -46, 19, -50, 20, -50, 11, -47, 8, -47, 0,
  ],
  wide: true,
  views: { Battery: [116, 0, 30, 0.62, 0.95, 205], muzzle: [150, -20, 6, 0.78, 1.12, 190] },
  ready: true,
};
