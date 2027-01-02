import { lengthM } from '../../aurora/airframes';
import { pair } from '../pair';
import type { CraftPlan } from '../types';

// The author has drawn her. This shape is Starhood's own: see docs/craft/others.md.
export const corinari: CraftPlan = {
  name: 'Corinari',
  faction: 'Corinair',
  kind: 'Strike fighter',
  role: 'Forward-swept wings end in bladed gun pods, and two weapons bays in line run down her keel. The author has drawn his Corinari fighter; this shape is our own.',
  color: 0xff946a,
  metres: lengthM.corinari,
  basis: 'ours',
  sources: [
    {
      title: 'The author’s drawing of the Corinari fighter',
      url: 'https://frontierssaga.com/wp-content/uploads/2014/03/Development-Drawing-for-Website-Corinari-Fighter-03-15-14.jpg',
    },
  ],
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
      stations: 1,
      size: 'XS',
      module: 'bay-rack',
      paint: 0x30353d,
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
      stations: 1,
      size: 'XS',
      module: 'bay-rack',
      paint: 0x30353d,
    },
  ],
  outline: [
    50, 1, 47, 3, 33, 4, 24, 14, 21, 14, 20, 5, 11, 15, 2, 19, 11, 26, 16, 27, 34, 27, 34, 29, 16, 30, 2, 31, -17, 30,
    -25, 28, -15, 26, -31, 21, -44, 20, -50, 18, -50, 7, -45, 4, -49, 0,
  ],
  wide: false,
  views: { muzzle: [117, -104, 6, 0.83, 1.18, 205] },
  ready: true,
};
