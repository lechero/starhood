import { pair } from '../pair';
import type { CraftPlan, WeaponBay } from '../types';

// The flank bays lie in the flat sides of the trunk under her wings.
const flank = (side: 1 | -1): WeaponBay => ({
  id: side > 0 ? 'flank-port' : 'flank-starboard',
  name: side > 0 ? 'Port flank bay' : 'Starboard flank bay',
  at: [-1.6, 1.9 * side, -1.62],
  out: [0, side, 0],
  length: 2.25,
  width: 0.6,
  depth: 0.5,
  doors: 'fold',
  stations: 1,
  size: 'XS',
  module: side > 0 ? 'bay-rack' : 'bay-decoy',
  paint: 0x2a313b,
});

// No drawing and no description of her was found, so every figure here is
// ours: see docs/craft/dragon.md. One unit is about two meters.
export const dragon: CraftPlan = {
  name: 'Dragon',
  faction: 'Alliance',
  kind: 'Strike craft',
  role: 'A heavy hitter for targets a fighter cannot hurt. Her crew rides at the end of a long armored neck, her wings are radiators, and three bays hold her weapons. No drawing or description of her is known: her shape, her size and her place in the Alliance are our own.',
  color: 0xff9a4d,
  metres: 55,
  basis: 'ours',
  sources: [],
  mesh: 27.54,
  guns: pair(4, 0, -0.3, 2.5),
  weapon: {
    name: 'Two heavy plasma guns',
    bolt: 'plasma',
    color: 0xff8a2e,
    cycle: 1.9,
    volleys: 3,
    gap: 0.42,
    speed: 430,
    range: 310,
    size: 1.9,
  },
  gun: { name: 'Heavy plasma gun', part: 'plasma-xs' },
  pylon: [-40, 69, 12],
  bays: [
    {
      id: 'belly',
      name: 'Belly bay',
      at: [-2.4, 0, -2.5],
      out: [0, 0, -1],
      length: 4,
      width: 2.4,
      depth: 0.8,
      doors: 'split',
      stations: 2,
      size: 'S',
      module: 'bay-torpedo',
      paint: 0x2a313b,
    },
    flank(1),
    flank(-1),
  ],
  // Traced from the built hull, seen from above.
  outline: [
    50, 0, 39, 4, 20, 5, 8, 11, -3, 22, 3, 24, -6, 25, -29, 41, -44, 47, -50, 47, -42, 40, -45, 36, -38, 29, -42, 23,
    -37, 15, -46, 14, -46, 4, -47, 0,
  ],
  wide: true,
  views: {
    Battery: [146, 0, 16, 0.6, 0.95, 150],
    Bays: [-140, 0, 6, -2.4, 1.1, 310],
    muzzle: [86, -38, -4, 0.78, 1.15, 140],
  },
  ready: true,
};
