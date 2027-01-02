import { lengthM } from '../../aurora/airframes';
import { pair } from '../pair';
import type { CraftPlan } from '../types';

// Starhood's own design, flown by the Takaran wing. See docs/craft/others.md.
export const takaran: CraftPlan = {
  name: 'Rapier',
  faction: 'Ta’Akar',
  kind: 'Interceptor',
  role: 'The blade of the Takaran wing. One curve runs from her needle nose to her wing tips, with a lance in the root of each wing.',
  color: 0x76fff1,
  metres: lengthM.takaran,
  basis: 'ours',
  sources: [],
  mesh: 14.475,
  guns: pair(2.51, 0, -0.04, 1.72),
  weapon: {
    name: 'Pursuit lances',
    bolt: 'plasma',
    color: 0x39ffdf,
    cycle: 0.82,
    volleys: 6,
    gap: 0.13,
    speed: 459,
    range: 277,
    size: 1.02,
  },
  gun: { name: 'Pursuit lance', part: 'plasma-xs' },
  pylon: [-30, 80, -7],
  // 4.5 by 1.2 by 1.0 m, at 1.589 m to the unit.
  bays: [
    {
      id: 'bay-keel',
      name: 'Keel bay',
      at: [-0.9, 0, -0.93],
      out: [0, 0, -1],
      length: 2.83,
      width: 0.76,
      depth: 0.63,
      doors: 'split',
      stations: 2,
      size: 'XS',
    },
  ],
  outline: [
    50, 0, 43, 1, 33, 4, 23, 8, 15, 10, 7, 15, -1, 20, -11, 25, -21, 29, -31, 31, -46, 31, -44, 24, -41, 19, -47, 18,
    -47, 6, -45, 0,
  ],
  wide: false,
  ready: true,
};
