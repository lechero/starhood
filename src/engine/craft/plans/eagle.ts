import { sources } from '../../aurora/canon';
import { lengthM } from '../../aurora/airframes';
import { pair } from '../pair';
import type { CraftPlan } from '../types';

export const eagle: CraftPlan = {
  name: 'Eagle',
  faction: 'EDF',
  kind: 'Carrier fighter',
  role: 'Folding wingtips clear Aurora’s launch tubes and deploy after the nose clears the hull.',
  color: 0x74d5ff,
  metres: lengthM.eagle,
  basis: 'ours',
  sources: [{ title: 'Concept art on the author’s site', url: sources.concept }],
  mesh: 14.4,
  guns: pair(2.24, 0, 0.03, 1.72),
  weapon: {
    name: 'Twin railguns',
    bolt: 'rail',
    color: 0xffbe55,
    cycle: 1,
    volleys: 5,
    gap: 0.19,
    speed: 556,
    range: 255,
    size: 1.04,
  },
  gun: { name: 'Railgun', part: 'rail-xs' },
  pylon: [-70, 133, -0.7],
  bays: [],
  outline: [50, 0, 27, 7, 11, 9, -17, 44, -30, 43, -26, 17, -47, 22, -40, 6, -45, 0],
  wide: true,
  ready: true,
};
