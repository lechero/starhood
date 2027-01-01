import { HULLS, blueprint, type Hull } from './shipyard';
import type { VisibleDesign } from './ship-model';

export const merchant = ['Hauler', 'Courier', 'Tanker', 'Prospector', 'Bulk freighter', 'Liner'] as const;
export type Merchant = (typeof merchant)[number];
export type Class = Merchant | Hull | 'Cutter' | 'Magpie';
export const classes: Class[] = [...merchant, 'Magpie', 'Cutter', 'Frigate', 'Destroyer', 'Cruiser', 'Carrier'];
export const isWarship = (name: Class): name is Hull => Object.hasOwn(HULLS, name);
export const isMerchant = (name: Class): name is Merchant => merchant.some((type) => type === name);

// Mass in tonnes. The commercial frames use the trade study's dry / tank / hold
// figures. Liner and cutter are provisional, pending a passenger and police sim.
interface RegistryEntry {
  code: string;
  role: string;
  operator: string;
  paint: string;
  dry: number;
  tank: number;
  hold: number;
  price?: number;
  description: string;
  fitting: string;
  assignment: string;
  /** The captain's own boat. No line flies her, no yard sells her and no fleet musters her. */
  playerOnly?: true;
}
const naval = { dry: 10, tank: 20, hold: 0 };
export const registry: Record<Class, RegistryEntry> = {
  Hauler: {
    code: 'FH',
    role: 'Modular freighter',
    operator: 'Meridian Lines',
    paint: '#ff9c43',
    dry: 14,
    tank: 30,
    hold: 40,
    price: 450000,
    description:
      'A reinforced spine carries interchangeable freight pods. Dock crews can swap the entire load without breaking the seal on the flight deck.',
    fitting: 'Container locks',
    assignment: 'Water and machinery',
  },
  Courier: {
    code: 'CX',
    role: 'Express transport',
    operator: 'Free captains',
    paint: '#87efff',
    dry: 6,
    tank: 14,
    hold: 8,
    price: 180000,
    description:
      'A pressurized vault sits between two long drive nacelles. Low dry mass leaves enough reserve to brake late on time-sensitive runs.',
    fitting: 'Secure vault',
    assignment: 'Priority parcels',
  },
  Tanker: {
    code: 'TK',
    role: 'Depot tender',
    operator: 'Selene Combine',
    paint: '#63d7bf',
    dry: 16,
    tank: 30,
    hold: 60,
    price: 520000,
    description:
      'Armored cradles isolate the cargo tanks from the ship’s own fuel. A dorsal transfer collar feeds depots and ships on station.',
    fitting: 'Transfer manifold',
    assignment: 'Propellant and water',
  },
  Prospector: {
    code: 'PS',
    role: 'Survey and extraction',
    operator: 'Halden Ore',
    paint: '#ffbd4f',
    dry: 12,
    tank: 24,
    hold: 30,
    price: 380000,
    description:
      'Twin cutting booms bracket a recessed ore intake. Outriggers hold the hull clear of loose material during a long stay at a claim.',
    fitting: 'Mining rig',
    assignment: 'Belt survey',
  },
  'Bulk freighter': {
    code: 'BF',
    role: 'Heavy transport',
    operator: 'Occator Water Company',
    paint: '#739fff',
    dry: 30,
    tank: 60,
    hold: 160,
    price: 1600000,
    description:
      'Four independent cargo frames carry ore and ice. At full load the captain trades range for volume and plans extra fuel stops.',
    fitting: 'Heavy cargo frames',
    assignment: 'Ore and ice',
  },
  Liner: {
    code: 'PL',
    role: 'Passenger transport',
    operator: 'Meridian Lines',
    paint: '#c6a9ff',
    dry: 24,
    tank: 42,
    hold: 10,
    description:
      'Stacked observation decks sit above a shielded service keel. A small express hold carries parcels between passenger terminals.',
    fitting: 'Habitat decks',
    assignment: 'Scheduled service',
  },
  Magpie: {
    code: 'MG',
    role: 'Light armed trader',
    operator: 'Free captains',
    paint: '#2fb5a8',
    dry: 8,
    tank: 12,
    hold: 1.6,
    price: 90000,
    description:
      'A wedge cabin and twin drives stand at the ends of an open keel beam. Thirty-two pods of three lengths ride in racks along it, an arm on a rail lifts them in and out, and two small craft hang in cradles under the stern. Every port can count her load before she docks.',
    fitting: 'Pod racks, a cargo arm and two cradles',
    assignment: 'Small loads, odd jobs',
    playerOnly: true,
  },
  Cutter: {
    ...naval,
    code: 'PC',
    role: 'Port security',
    operator: 'Orbital Guard',
    paint: '#57bfff',
    description:
      'Wide thrust vanes let this compact patrol craft turn quickly around a berth. A raised sensor bar watches the approach lane.',
    fitting: 'Inspection array',
    assignment: 'Orbital patrol',
  },
  Frigate: {
    ...naval,
    code: HULLS.Frigate.code,
    role: HULLS.Frigate.role,
    operator: 'Ironvale Security',
    paint: '#75e4ff',
    price: 600000,
    description:
      'Swept radiators mask the narrow hull as it coasts. An escort can wait off the shipping lane and close when a contact reveals itself.',
    fitting: 'Low signature hull',
    assignment: 'Convoy escort',
  },
  Destroyer: {
    ...naval,
    code: HULLS.Destroyer.code,
    role: HULLS.Destroyer.role,
    operator: 'Mars Navy',
    paint: '#ff7869',
    description:
      'A braced rail runs from the command island to the split bow. Its reinforced mount increases MAC damage by 14 points.',
    fitting: 'Reinforced rails',
    assignment: 'Rapid response',
  },
  Cruiser: {
    ...naval,
    code: HULLS.Cruiser.code,
    role: HULLS.Cruiser.role,
    operator: 'Earth Navy',
    paint: '#90b4ff',
    description:
      'Deep armor belts protect three engine rooms. The cruiser holds the exposed edge of a formation and covers ships as they brake.',
    fitting: 'Citadel armor',
    assignment: 'Fleet defense',
  },
  Carrier: {
    ...naval,
    code: HULLS.Carrier.code,
    role: HULLS.Carrier.role,
    operator: 'Earth Navy',
    paint: '#baa0ff',
    description:
      'Twin flight decks flank the command tower. Three drones launch in each strike wing to divide a target’s point defense.',
    fitting: 'Twin launch bays',
    assignment: 'Task group command',
  },
};

// The classes that work Sol's lanes: what a registry lists, a line flies and a
// yard sells. The captain's own boat is not among them.
export const laneClasses: Class[] = classes.filter((name) => !registry[name].playerOnly);

export function displayDesign(hull: Class, load = 0): VisibleDesign {
  return isWarship(hull) ? blueprint(hull) : { hull, load };
}
