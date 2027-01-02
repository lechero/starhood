import { pair } from '../pair';
import type { CraftPlan } from '../types';

export const falcon: CraftPlan = {
  name: 'Falcon',
  faction: 'Karuzari',
  kind: 'Jump fighter',
  role: 'Twin field spines surround a tandem cockpit. This heavy craft uses Karuzara’s dedicated launch tunnel.',
  color: 0xcea4ff,
  metres: 39,
  basis: 'ours',
  sources: [],
  mesh: 17.465,
  guns: [-1, 1].flatMap((side) => pair(4.94, 3.92 * side, 0.21, 0.43)),
  weapon: {
    name: 'Four field-spine guns',
    bolt: 'pulse',
    color: 0xb89aff,
    cycle: 1.33,
    volleys: 4,
    gap: 0.13,
    speed: 537,
    range: 280,
    size: 1.02,
  },
  gun: { name: 'Field-spine gun', part: 'pulse-xs' },
  pylon: [-50, 90.3, -29.1],
  bays: [],
  outline: [49, 0, 20, 10, 39, 17, 42, 22, 7, 27, -16, 36, -44, 35, -35, 18, -48, 10, -41, 0],
  wide: true,
  views: { muzzle: [124, -84, 6, 0.73, 1.17, 209] },
  ready: true,
};
