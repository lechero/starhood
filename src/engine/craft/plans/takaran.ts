import { sources } from '../../aurora/canon';
import { lengthM } from '../../aurora/airframes';
import { pair } from '../pair';
import type { CraftPlan } from '../types';

export const takaran: CraftPlan = {
  name: 'Takaran',
  faction: 'Ta’Akar',
  kind: 'Interceptor',
  role: 'A narrow fixed delta with a glazed cockpit, twin intake shoulders and paired pursuit guns.',
  color: 0x76fff1,
  metres: lengthM.takaran,
  basis: 'ours',
  sources: [{ title: 'Concept art on the author’s site', url: sources.concept }],
  mesh: 14.475,
  guns: pair(2.51, 0, -0.04, 1.72),
  weapon: {
    name: 'Pursuit cannons',
    bolt: 'plasma',
    color: 0x39ffdf,
    cycle: 0.82,
    volleys: 6,
    gap: 0.13,
    speed: 459,
    range: 277,
    size: 1.02,
  },
  gun: { name: 'Pursuit cannon', part: 'plasma-xs' },
  pylon: [-30, 48, -25.3],
  bays: [],
  outline: [50, 0, 14, 8, -39, 38, -31, 14, -48, 9, -39, 0],
  wide: false,
  ready: true,
};
