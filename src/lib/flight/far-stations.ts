import type { Design } from './ship-stations';
import { farWorlds } from './far-worlds';

// What goes round the five worlds beyond the belt. The first berth is the port
// itself, in a design of its own. The rest is thin, and gets thinner on the way
// out: eight berths at Jupiter, and at Pluto a lamp and seven buoys.

export const farDesigns = {
  icehall: {
    name: 'Ice hall',
    role: 'A harbour under a roof of ice four metres thick. Jupiter shines in every colour that kills.',
    modules: ['iceroof'],
  },
  ferryhead: {
    name: 'Ferry head',
    role: 'Landers go down to the methane seas from here, and come back up full.',
    modules: ['ferry'],
  },
  pumpmast: {
    name: 'Pumping station',
    role: 'A kilometre of mast between two tank farms. Skimmers bring it helium-3 out of Uranus.',
    modules: ['pumps'],
  },
  longdock: {
    name: 'Long dock',
    role: 'An open dock for the long ships, which are home for a year and away for eight.',
    modules: ['longslip'],
  },
  lamphouse: {
    name: 'Lamp house',
    role: 'A light for whoever is still out there. Eleven people keep it lit.',
    modules: ['lamp'],
  },
} as const;
export type FarDesign = keyof typeof farDesigns;

const slots: Record<string, Design[]> = {
  callisto: ['icehall', 'bunker', 'roadstead', 'terminal', 'rescue', 'bunker', 'research', 'roadstead'],
  titan: ['ferryhead', 'bunker', 'research', 'terminal', 'buoy', 'bunker', 'relay', 'buoy'],
  titania: ['pumpmast', 'bunker', 'buoy', 'deepwatch', 'bunker', 'buoy', 'buoy', 'buoy'],
  triton: ['longdock', 'bunker', 'mothballs', 'buoy', 'research', 'buoy', 'mothballs', 'buoy'],
  pluto: ['lamphouse', 'buoy', 'buoy', 'deepwatch', 'buoy', 'buoy', 'buoy', 'buoy'],
};
export const farNetworks = farWorlds.map((world) => ({ ...world, slots: slots[world.id] }));
