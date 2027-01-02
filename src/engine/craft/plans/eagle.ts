import { sources } from '../../aurora/canon';
import { lengthM } from '../../aurora/airframes';
import { pair } from '../pair';
import type { CraftPlan } from '../types';

const sheet = 'https://frontierssaga.com/wp-content/uploads/2014/01/Development-Drawing-for-EDF-Fighter.jpg';

// Her hull is measured from the author's drawing: see docs/craft/eagle.md. The
// drawing has no scale, so how long she is stays ours.
export const eagle: CraftPlan = {
  name: 'Eagle',
  faction: 'EDF',
  kind: 'Carrier fighter',
  role: 'Her outer wings lie inside the inner ones in space and swing out to fly in air. Fans in ducts lift her off the ground.',
  color: 0x74d5ff,
  metres: lengthM.eagle,
  basis: 'ours',
  sources: [
    { title: 'The author’s drawing of the EDF fighter', url: sheet },
    { title: 'Concept art on the author’s site', url: sources.concept },
  ],
  mesh: 14.4,
  guns: pair(4.38, 0, 0.01, 0.57),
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
  pylon: [-55, 72, -3.4],
  bays: [
    {
      id: 'belly',
      name: 'Belly bay',
      at: [0.36, 0, -0.955],
      out: [0, 0, -1],
      length: 3.81,
      width: 1.016,
      depth: 0.847,
      doors: 'split',
      stations: 1,
      size: 'XS',
      module: 'bay-rack',
    },
  ],
  outline: [50, 0, 36, 4, 33, 8, 11, 14, -23, 23, -28, 24, -32, 9, -38, 11, -45, 16, -50, 8, -43, 8, -38, 4, -38, 0],
  wide: true,
  views: { Battery: [130, 0, 28, 0.62, 0.95, 190], muzzle: [165, -16, 4, 0.78, 1.12, 170] },
  ready: true,
};
