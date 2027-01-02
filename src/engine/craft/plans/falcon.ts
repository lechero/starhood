import { pair } from '../pair';
import type { CraftPlan, WeaponBay } from '../types';

// One long bay in each side of the belly, as the author's sheet draws them.
const bellyBay = (side: 1 | -1): WeaponBay => ({
  id: side > 0 ? 'belly-port' : 'belly-starboard',
  name: side > 0 ? 'Port belly bay' : 'Starboard belly bay',
  at: [-6.5, side * 2.16, -1.08],
  out: [0, 0, -1],
  length: 7.3,
  width: 1.5,
  depth: 1.05,
  doors: 'split',
  stations: 1,
  size: 'XS',
  module: side > 0 ? 'bay-rack' : 'bay-decoy',
  paint: 0x353a43,
});

export const falcon: CraftPlan = {
  name: 'Falcon',
  faction: 'Karuzari',
  kind: 'Jump fighter',
  role: 'A lifting body with drooped wingtips and a ball turret under the nose. Two crew, four lift fans, and a weapon bay in each side of the belly.',
  color: 0xcea4ff,
  metres: 23,
  basis: 'measured',
  sources: [
    {
      title: 'The author’s development drawing',
      url: 'https://frontierssaga.com/wp-content/uploads/2014/01/Development-Drawing-FalconIsometric-01-15-14.jpg',
    },
    {
      title: 'The author’s ship size reference',
      url: 'https://frontierssaga.com/wp-content/uploads/2015/09/Ships-Size-Reference.jpg',
    },
    {
      title: 'The Falcon in action',
      url: 'https://frontierssaga.com/wp-content/uploads/2014/01/Falcon-Action-Shot-1-29-14.jpg',
    },
  ],
  mesh: 23,
  guns: pair(8.3, 0, -1.3, 0.2),
  weapon: {
    name: 'Twin-gun ball turret',
    bolt: 'pulse',
    color: 0xb89aff,
    cycle: 1.33,
    volleys: 4,
    gap: 0.13,
    speed: 537,
    range: 280,
    size: 1.02,
  },
  gun: { name: 'Turret gun', part: 'pulse-xs' },
  pylon: [-34, 106, -3.1],
  bays: [bellyBay(1), bellyBay(-1)],
  outline: [50, 0, 48, 2, 34, 9, -13, 45, -15, 47, -33, 47, -35, 35, -48, 13, -50, 0],
  // A smooth shell, as the author draws her. The stage shows a craft at a few
  // hundred-thousandths of her size, and a seam gets deeper by as much.
  coat: { lamps: 0, open: 0, worn: 0, plated: 1, relief: 0.0001 },
  wide: true,
  views: { muzzle: [132, 0, -10, 0.86, 1.68, 150] },
  ready: true,
};
