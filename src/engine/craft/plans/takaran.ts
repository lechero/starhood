import { lengthM } from '../../aurora/airframes';
import { pair } from '../pair';
import type { CraftPlan } from '../types';

// The name is from the books, the design is Starhood's own. See docs/craft/others.md.
export const takaran: CraftPlan = {
  name: 'Takaran',
  faction: 'Ta’Akar',
  kind: 'Interceptor',
  role: 'One curve runs from her needle nose to her wing tips, with a lance in the root of each wing and a weapons bay under the keel. No drawing of her is known: this shape is our own.',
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
  pylon: [-30, 80, -2.3],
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
      stations: 1,
      size: 'XS',
      module: 'bay-swarm',
      paint: 0xb9c0cf,
    },
  ],
  outline: [
    50, 0, 44, 1, 36, 2, 29, 4, 20, 7, 16, 9, 28, 11, 28, 13, 10, 14, 3, 14, -5, 20, -15, 25, -25, 28, -34, 30, -43, 31,
    -49, 31, -48, 25, -46, 19, -50, 18, -50, 6, -47, 0,
  ],
  wide: false,
  ready: true,
};
