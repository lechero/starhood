import { pair } from '../pair';
import type { CraftPlan, WeaponBay } from '../types';

// Two long bays under the engines for the heavy weapons, and two short ones
// under the cockpit for what has to be out of the door first.
const strikeBay = (side: 1 | -1): WeaponBay => ({
  id: side > 0 ? 'strike-port' : 'strike-starboard',
  name: side > 0 ? 'Port strike bay' : 'Starboard strike bay',
  at: [-4.7, side * 1.55, -1.24],
  out: [0, 0, -1],
  length: 8,
  width: 2.2,
  depth: 1.5,
  doors: 'split',
  stations: 1,
  size: 'S',
  module: 'bay-rotary',
  paint: 0x2c313a,
});
const cheekBay = (side: 1 | -1): WeaponBay => ({
  id: side > 0 ? 'cheek-port' : 'cheek-starboard',
  name: side > 0 ? 'Port cheek bay' : 'Starboard cheek bay',
  at: [2.55, side * 1.34, -1.2],
  out: [0, 0, -1],
  length: 4.4,
  width: 1.2,
  depth: 1,
  doors: 'split',
  stations: 1,
  size: 'XS',
  module: side > 0 ? 'bay-rack' : 'bay-decoy',
  paint: 0x2c313a,
});

export const superFalcon: CraftPlan = {
  name: 'Super Falcon',
  faction: 'Karuzari',
  kind: 'Heavy jump fighter',
  role: 'The Falcon’s successor. Twin engines along the spine, a field coil between them, two fixed cannons beside the ball turret, and four weapon bays.',
  color: 0xe0b8ff,
  metres: 25,
  basis: 'ours',
  sources: [
    {
      title: 'The author on the floor space each craft takes',
      url: 'https://frontierssaga.com/community/frontiers-saga-ship-designs/question-fighter-alleys/',
    },
  ],
  mesh: 25,
  // The ball turret, then the cannons in the wing roots.
  guns: [...pair(8.95, 0, -1.2, 0.2), ...pair(2.9, 0, 0.06, 3.02)],
  weapon: {
    name: 'Ball turret and root cannons',
    bolt: 'pulse',
    color: 0xd59aff,
    cycle: 1.05,
    volleys: 5,
    gap: 0.11,
    speed: 560,
    range: 300,
    size: 1.25,
  },
  gun: { name: 'Falcon gun', part: 'pulse-xs' },
  pylon: [-74, 112, -2.1],
  bays: [strikeBay(1), strikeBay(-1), cheekBay(1), cheekBay(-1)],
  outline: [50, 0, 46, 2, 29, 7, 6, 14, -20, 38, -36, 42, -41, 42, -45, 15, -50, 8, -47, 0],
  // A smooth shell, as the author draws the Falcon. The stage shows a craft at a few
  // hundred-thousandths of her size, and a seam gets deeper by as much.
  coat: { lamps: 0, open: 0, worn: 0, plated: 1, relief: 0.0001 },
  wide: true,
  views: { muzzle: [108, -24, -6, 0.8, 1.5, 176] },
  ready: true,
};
