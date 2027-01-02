import { pair } from '../pair';
import type { CraftPlan, WeaponBay } from '../types';

// 8 by 2.4 by 1.6 m, at 1.571 m to the unit.
const room = { length: 5.09, width: 1.53, depth: 1.02, stations: 1, size: 'S' } satisfies Partial<WeaponBay>;

// The name is from the books, the design is Starhood's own. docs/craft/others.md
// says how long she is, and why.
export const cobra: CraftPlan = {
  name: 'Cobra',
  faction: 'EDF',
  kind: 'Fast attack gunship',
  role: 'A small warship with a crew of six. Four torpedo cannons in her cheeks, two quad turrets on her neck and eight twin mounts. No drawing of her is known: this shape is our own.',
  color: 0xffd56b,
  metres: 66,
  basis: 'ours',
  sources: [
    {
      title: 'The author on scout ships and fast attack craft',
      url: 'https://frontierssaga.com/community/frontiers-saga-ship-designs/scout-ships-fast-attack-craft/',
    },
  ],
  mesh: 42,
  guns: [0.7, -0.7].flatMap((z) => pair(18.5, 0, z, 3.55)),
  weapon: {
    name: 'Torpedo cannons',
    bolt: 'plasma',
    color: 0xff9a5c,
    cycle: 1.6,
    volleys: 3,
    gap: 0.22,
    speed: 400,
    range: 300,
    size: 1.7,
  },
  gun: { name: 'Torpedo cannon', part: 'plasma-xs' },
  // Two quad turrets and eight twin mounts.
  turrets: 10,
  pylon: [-30, 0, -26.5],
  bays: [
    {
      ...room,
      id: 'bay-keel-fore',
      name: 'Fore keel bay',
      at: [9.4, 0, -2.7],
      out: [0, 0, -1],
      doors: 'split',
      module: 'bay-rotary',
      paint: 0x4b5661,
    },
    {
      ...room,
      id: 'bay-keel-aft',
      name: 'After keel bay',
      at: [2.3, 0, -2.7],
      out: [0, 0, -1],
      doors: 'split',
      module: 'bay-rotary',
      paint: 0x4b5661,
    },
    {
      ...room,
      id: 'bay-deck',
      name: 'Foredeck bay',
      at: [12.4, 0, 2.33],
      out: [0, 0, 1],
      doors: 'slide',
      module: 'bay-lance',
      paint: 0x76838f,
    },
  ],
  outline: [
    50, 2, 46, 5, 46, 9, 42, 11, 32, 13, 20, 12, 12, 10, 13, 13, 11, 15, 1, 14, -3, 11, -12, 15, -26, 17, -39, 16, -50,
    14, -50, 7, -46, 6, -46, 0,
  ],
  wide: true,
  ready: true,
};
