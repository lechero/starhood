import { portFamily } from '../flight/ship-stations';
import type { SpaceNavyId } from './space-navy';

// The bases of the Earth Navy away from Norfolk. Each keeps station beside the
// berths of one world or balance point, and is drawn at every one of them. The
// models, the encyclopedia and the tests all read who lies where from here.

export type NavyBaseId = 'midway' | 'little-creek' | 'holy-loch' | 'bremerton' | 'ulithi' | 'rota' | 'adak' | 'mcmurdo';

/** A ship that lies there, by her number. What she is called is in `shipNames`. */
export interface Resident {
  ship: SpaceNavyId;
  number: string;
  /** What she does there, where that is more than lying at a pier. */
  note?: string;
}
export interface NavyBaseSheet {
  id: NavyBaseId;
  name: string;
  /** The world or the balance point whose stations it keeps beside. */
  world: string;
  /** How one says where that is. */
  where: string;
  role: string;
  /** How many people live there, without the crews of the ships. */
  people: number;
  /** From end to end, in metres. */
  metres: number;
  ships: Resident[];
  /** Small craft that live there. */
  craft: string;
}

export const navyBases: Record<NavyBaseId, NavyBaseSheet> = {
  midway: {
    id: 'midway',
    name: 'Midway',
    world: 'earth-moon-l1',
    where: 'Halfway, between the Earth and the Moon',
    role: 'Fighter station',
    people: 1400,
    metres: 1610,
    ships: [{ ship: 'decatur-ii', number: '107', note: 'Fetches the pilots who miss' }],
    craft: '126 cells for Yellowjackets Block II',
  },
  'little-creek': {
    id: 'little-creek',
    name: 'Little Creek',
    world: 'moon',
    where: 'The Moon, above Shackleton',
    role: 'Landing craft base',
    people: 2100,
    metres: 1350,
    ships: [{ ship: 'tarawa-ii', number: '5' }],
    craft: 'Nine Mudskippers',
  },
  'holy-loch': {
    id: 'holy-loch',
    name: 'Holy Loch',
    world: 'earth-moon-l2',
    where: 'Magpie Bridge, behind the Moon',
    role: 'Boat base',
    people: 600,
    metres: 1540,
    ships: [
      { ship: 'barracuda-ii', number: '32' },
      { ship: 'barracuda-ii', number: '33' },
      { ship: 'barracuda-ii', number: '35' },
      { ship: 'barracuda-ii', number: '36', note: 'Comes and goes' },
    ],
    craft: 'Harbor boats',
  },
  bremerton: {
    id: 'bremerton',
    name: 'Bremerton',
    world: 'earth-moon-l5',
    where: 'O’Neill Yards, behind the Moon on its orbit',
    role: 'Building yard',
    people: 7800,
    metres: 2030,
    ships: [{ ship: 'yorktown-ii', number: '17', note: 'Being built' }],
    craft: 'Yard boats with plates',
  },
  ulithi: {
    id: 'ulithi',
    name: 'Ulithi',
    world: 'sun-earth-l2',
    where: 'Behind the Earth, 1.5 million kilometers out',
    role: 'Fleet anchorage',
    people: 3300,
    metres: 2190,
    ships: [
      { ship: 'yorktown-ii', number: '18' },
      { ship: 'decatur-ii', number: '104' },
      { ship: 'decatur-ii', number: '106' },
    ],
    craft: 'Mudskippers to the beach, and a flight of Yellowjackets',
  },
  rota: {
    id: 'rota',
    name: 'Rota',
    world: 'mars',
    where: 'Mars, by treaty',
    role: 'Forward base',
    people: 900,
    metres: 1820,
    ships: [
      { ship: 'decatur-ii', number: '100' },
      { ship: 'decatur-ii', number: '101' },
      { ship: 'decatur-ii', number: '103' },
    ],
    craft: 'Two Mudskippers for the mail',
  },
  adak: {
    id: 'adak',
    name: 'Adak',
    world: 'callisto',
    where: 'Callisto, at Jupiter',
    role: 'Listening post',
    people: 210,
    metres: 1530,
    ships: [
      { ship: 'decatur-ii', number: '96' },
      { ship: 'barracuda-ii', number: '37' },
    ],
    craft: 'One lander, which is always about to leave',
  },
  mcmurdo: {
    id: 'mcmurdo',
    name: 'McMurdo',
    world: 'titan',
    where: 'Titan, at Saturn',
    role: 'Ice station and hospital',
    people: 380,
    metres: 1420,
    ships: [{ ship: 'tarawa-ii', number: '19', note: 'A hospital ship, and white' }],
    craft: 'Four Mudskippers',
  },
};
export const navyBaseIds = Object.keys(navyBases) as NavyBaseId[];

const at = new Map(navyBaseIds.map((id) => [navyBases[id].world, navyBases[id]]));
/** The base beside the stations of a world, if there is one. */
export const navyBaseAt = (world: string) => at.get(world);
/** The stations it keeps beside, as their family is called. */
export const stationsBeside = (id: NavyBaseId) => portFamily(navyBases[id].world);
