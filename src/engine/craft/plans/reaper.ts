import { pair } from '../pair';
import type { CraftPlan } from '../types';

// The name is from the books, the design is Starhood's own. See docs/craft/others.md.
export const reaper: CraftPlan = {
  name: 'Reaper',
  faction: 'EDF',
  kind: 'Multirole jump craft',
  role: 'Two hulls with a pod in the open between them. Change the pod and she scouts, strikes or lands twelve soldiers. No drawing of her is known: this shape is our own.',
  color: 0xa8ffb0,
  metres: 28,
  basis: 'ours',
  sources: [],
  mesh: 18.8,
  guns: [1.45, 1.79].flatMap((y) => pair(6.6, 0, -0.26, y)),
  weapon: {
    name: 'Four cheek guns',
    bolt: 'pulse',
    color: 0xffb06a,
    cycle: 1.2,
    volleys: 4,
    gap: 0.14,
    speed: 500,
    range: 270,
    size: 1.05,
  },
  gun: { name: 'Cheek gun', part: 'pulse-xs' },
  pylon: [-70, 113, -7.5],
  // 8 by 2.4 by 1.6 m each, at 1.489 m to the unit.
  bays: [-1, 1].map((side) => ({
    id: side < 0 ? 'bay-starboard' : 'bay-port',
    name: side < 0 ? 'Starboard hull bay' : 'Port hull bay',
    at: [-1.2, side * 2.45, -1.12],
    out: [0, 0, -1],
    length: 5.37,
    width: 1.61,
    depth: 1.07,
    doors: 'fold' as const,
    stations: 1,
    size: 'S' as const,
    module: 'bay-rotary',
    paint: 0xc8c9b4,
  })),
  outline: [
    50, 3, 47, 5, 42, 6, 46, 8, 46, 10, 34, 11, 27, 14, 20, 17, 12, 19, 11, 21, 10, 23, 0, 24, -6, 26, -15, 34, -9, 35,
    -12, 36, -29, 36, -31, 34, -29, 26, -33, 19, -50, 17, -50, 9, -40, 8, -40, 0,
  ],
  wide: true,
  ready: true,
};
