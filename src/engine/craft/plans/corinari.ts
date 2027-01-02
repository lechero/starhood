import { lengthM } from '../../aurora/airframes';
import { pair } from '../pair';
import type { CraftPlan } from '../types';

// Starhood's own design, flown by the Corinari. See docs/craft/others.md.
export const corinari: CraftPlan = {
  name: 'Halberd',
  faction: 'Corinair',
  kind: 'Strike fighter',
  role: 'The axe of the Corinari wing. Forward-swept wings end in bladed gun pods, and two bays in line run down her keel.',
  color: 0xff946a,
  metres: lengthM.corinari,
  basis: 'ours',
  sources: [],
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
  pylon: [50, 0, -29.6],
  // 4.5 by 1.2 by 1.0 m each, at 1.467 m to the unit.
  bays: [
    {
      id: 'bay-fore',
      name: 'Fore keel bay',
      at: [0.42, 0, -1.05],
      out: [0, 0, -1],
      length: 3.07,
      width: 0.82,
      depth: 0.68,
      doors: 'split',
      stations: 2,
      size: 'XS',
    },
    {
      id: 'bay-aft',
      name: 'After keel bay',
      at: [-2.85, 0, -1.05],
      out: [0, 0, -1],
      length: 3.07,
      width: 0.82,
      depth: 0.68,
      doors: 'split',
      stations: 2,
      size: 'XS',
    },
  ],
  outline: [
    50, 0, 48, 2, 30, 4, 22, 14, 19, 14, 14, 5, 9, 15, 15, 24, 36, 27, 36, 29, 15, 31, -25, 29, -18, 21, -40, 20, -46,
    9, -46, 0,
  ],
  wide: false,
  views: { muzzle: [117, -104, 6, 0.83, 1.18, 205] },
  ready: true,
};
