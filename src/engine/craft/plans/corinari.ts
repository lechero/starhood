import { sources } from '../../aurora/canon';
import { lengthM } from '../../aurora/airframes';
import { pair } from '../pair';
import type { CraftPlan } from '../types';

export const corinari: CraftPlan = {
  name: 'Corinari',
  faction: 'Corinair',
  kind: 'Strike fighter',
  role: 'Fixed, forward-swept wings carry two long strike pods. Twin canted fins frame the armored spine.',
  color: 0xff946a,
  metres: lengthM.corinari,
  basis: 'ours',
  sources: [{ title: 'Concept art on the author’s site', url: sources.concept }],
  mesh: 14.315,
  guns: pair(3.37, 0, 0.08, 4),
  weapon: {
    name: 'Strike pod cannons',
    bolt: 'rail',
    color: 0xff8046,
    cycle: 1.33,
    volleys: 4,
    gap: 0.26,
    speed: 480,
    range: 285,
    size: 1.24,
  },
  gun: { name: 'Strike cannon', part: 'rail-xs' },
  pylon: [50, 0, -26.2],
  bays: [],
  outline: [50, 0, 15, 8, 24, 37, 32, 40, 25, 45, -1, 41, -21, 15, -47, 21, -41, 5, -46, 0],
  wide: false,
  views: { muzzle: [117, -104, 6, 0.83, 1.18, 205] },
  ready: true,
};
