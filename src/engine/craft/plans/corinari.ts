import { lengthM } from '../../aurora/airframes';
import { pair } from '../pair';
import type { CraftPlan, WeaponBay } from '../types';

const belly = (side: number): Omit<WeaponBay, 'id' | 'name'> => ({
  at: [-0.984, side * 0.856, 0.0852],
  out: [0, side * 0.1483, -0.9889],
  length: 5.2,
  width: 1.386,
  depth: 0.97,
  doors: 'split',
  stations: 1,
  size: 'XS',
  module: 'bay-rack',
  paint: 0x8d9297,
});

// Measured from the author's drawing, apart from her size: see docs/craft/corinari.md.
export const corinari: CraftPlan = {
  name: 'Corinari',
  faction: 'Corinair',
  kind: 'Strike fighter',
  role: 'A short, broad fighter with an engine through each drooping wing and two weapons bays side by side in her belly. Her shape is measured from the author’s drawing. It gives no scale, so her length is ours.',
  color: 0xff946a,
  metres: lengthM.corinari,
  basis: 'ours',
  sources: [
    {
      title: 'The author’s drawing of the Corinari fighter',
      url: 'https://frontierssaga.com/wp-content/uploads/2014/03/Development-Drawing-for-Website-Corinari-Fighter-03-15-14.jpg',
    },
  ],
  mesh: 10.161,
  guns: pair(-1.216, 0, 0.819, 2.496),
  weapon: {
    name: 'Strike cannons',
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
  pylon: [-104, 205, 1],
  bays: [
    { ...belly(1), id: 'bay-fore', name: 'Port belly bay' },
    { ...belly(-1), id: 'bay-aft', name: 'Starboard belly bay' },
  ],
  outline: [50, 0, 46, 3, 42, 7, 36, 11, 28, 15, 20, 19, 15, 21, -28, 79, -50, 87, -50, 0],
  wide: true,
  // She is nearly twice as broad as she is long, so the cameras stand further back still.
  views: {
    Hull: [-20, 0, 6, 0.64, 0.85, 930],
    Battery: [95, 0, 24, 0.62, 0.95, 205],
    Bays: [-120, 0, 6, -1.02, 1.05, 620],
    muzzle: [20, -98, 32, 0.78, 1.15, 175],
  },
  ready: true,
};
