// The ships that work at the balance points: those of the Still Watch, which
// keeps the peace there, and those that bring what the way stations sell. They
// are no class of the registry: nobody can buy one or fly one yet. The charts,
// the traffic, the encyclopedia and the models all read their sizes here.

export type PointShipId =
  | 'constable'
  | 'bailiff'
  | 'whistle'
  | 'truncheon'
  | 'matron'
  | 'turnkey'
  | 'clydesdale'
  | 'dromedary'
  | 'charabanc'
  | 'stork'
  | 'errand'
  | 'badger'
  | 'pickpocket';

export interface PointShip {
  id: PointShipId;
  /** The class. */
  name: string;
  role: string;
  /** Who has them: the Watch, anyone who pays for one, or nobody who will say so. */
  fleet: 'watch' | 'trade' | 'raider';
  /** What is painted on her. */
  number: string;
  metres: number;
  crew: number;
  carries: string;
  armament?: string;
  color: string;
}

export const pointShips: Record<PointShipId, PointShip> = {
  constable: {
    id: 'constable',
    name: 'Constable',
    role: 'Patrol cutter',
    fleet: 'watch',
    number: '12',
    metres: 92,
    crew: 24,
    carries: 'A launch, six cells and a kettle',
    armament: 'One deck gun and two searchlights',
    color: '#f2eee2',
  },
  bailiff: {
    id: 'bailiff',
    name: 'Bailiff',
    role: 'Corvette',
    fleet: 'watch',
    number: '3',
    metres: 168,
    crew: 70,
    carries: 'Two Whistles in the open',
    armament: 'Three turrets and 32 missile cells',
    color: '#f2eee2',
  },
  whistle: {
    id: 'whistle',
    name: 'Whistle',
    role: 'Interceptor',
    fleet: 'watch',
    number: '41',
    metres: 19,
    crew: 1,
    carries: 'A pilot and a sandwich',
    armament: 'Two cannons',
    color: '#ff8b3d',
  },
  truncheon: {
    id: 'truncheon',
    name: 'Truncheon',
    role: 'Heavy fighter',
    fleet: 'watch',
    number: '77',
    metres: 31,
    crew: 2,
    carries: 'Eight missiles',
    armament: 'One very large cannon and eight missiles',
    color: '#ff8b3d',
  },
  matron: {
    id: 'matron',
    name: 'Matron',
    role: 'Rescue tender',
    fleet: 'watch',
    number: '9',
    metres: 78,
    crew: 18,
    carries: '40 beds, two arms and no patience',
    color: '#ff8b3d',
  },
  turnkey: {
    id: 'turnkey',
    name: 'Turnkey',
    role: 'Armed transport',
    fleet: 'watch',
    number: '28',
    metres: 64,
    crew: 8,
    carries: '60 people, with or without their consent',
    armament: 'One twin turret',
    color: '#f2eee2',
  },
  clydesdale: {
    id: 'clydesdale',
    name: 'Clydesdale',
    role: 'Container ship',
    fleet: 'trade',
    number: '6',
    metres: 310,
    crew: 14,
    carries: '48 boxes',
    color: '#ffc978',
  },
  dromedary: {
    id: 'dromedary',
    name: 'Dromedary',
    role: 'Tanker',
    fleet: 'trade',
    number: '2',
    metres: 260,
    crew: 9,
    carries: 'Three tanks of hydrogen or water',
    color: '#9fe0ec',
  },
  charabanc: {
    id: 'charabanc',
    name: 'Charabanc',
    role: 'Passenger ferry',
    fleet: 'trade',
    number: '15',
    metres: 120,
    crew: 11,
    carries: '280 passengers under glass',
    color: '#ff9fb0',
  },
  stork: {
    id: 'stork',
    name: 'Stork',
    role: 'Heavy lifter',
    fleet: 'trade',
    number: '8',
    metres: 150,
    crew: 6,
    carries: 'One room of a station, already furnished',
    color: '#ffd873',
  },
  errand: {
    id: 'errand',
    name: 'Errand',
    role: 'Mail courier',
    fleet: 'trade',
    number: '50',
    metres: 38,
    crew: 2,
    carries: 'Four tonnes of post',
    color: '#ff7a68',
  },
  badger: {
    id: 'badger',
    name: 'Badger',
    role: 'Heavy tug',
    fleet: 'trade',
    number: '4',
    metres: 44,
    crew: 5,
    carries: 'Nothing. She pushes it',
    color: '#ffe27a',
  },
  pickpocket: {
    id: 'pickpocket',
    name: 'Pickpocket',
    role: 'Raider',
    fleet: 'raider',
    number: '0',
    metres: 70,
    crew: 20,
    carries: 'What was yours',
    armament: 'Two cannons and a pair of grapnels',
    color: '#ff6b6b',
  },
};
export const pointShipIds = Object.keys(pointShips) as PointShipId[];

/** The ones that somebody has met: the runs in `harbour.ts` are flown by these. A flight is two or three of them. */
export const pointNames: Partial<Record<PointShipId, string[]>> = {
  constable: [
    'Evening All',
    'Nothing to See',
    'Quiet Please',
    'Mind How You Go',
    'Move Along',
    'Lights Out',
    'Wrap Up Warm',
    'Now Then',
    'Hands Off',
    'Keep Off the Grass',
    'Who Goes There',
  ],
  bailiff: ['Long Arm', 'Last Warning'],
  whistle: ['Whistle flight', 'Kettle flight', 'Teaspoon flight', 'Chaperone flight'],
  truncheon: ['Truncheon flight', 'Doorstop flight'],
  matron: ['Hot Water Bottle', 'Bedside Manner', 'Chicken Soup'],
  turnkey: ['Strong Room', 'No Visitors'],
  clydesdale: [
    'Slow Sunday',
    'Shakedown',
    'Winter Stores',
    'Wooden Horse',
    'Beware of Gifts',
    'Greengrocer',
    'Beans Again',
    'Heavy Horses',
    'Sugar Lump',
    'Nosebag',
  ],
  dromedary: ['Long Drink', 'Nowhere Special', 'Cold Bottle', 'Second Hump', 'Last Straw', 'Oasis'],
  charabanc: ['Day Return', 'Weekend Away', 'Mystery Tour', 'Window Seat', 'Are We There Yet'],
  stork: ['Plate and Beam', 'Good as New', 'Long Tow', 'Special Delivery', 'Mind the Corners'],
  errand: [
    'Pica',
    'Night Post',
    'Halfway Mail',
    'Bridge Mail',
    'Peer Review',
    'Sunday Paper',
    'Viewing Day',
    'Sorry You Were Out',
    'Left With a Neighbor',
  ],
  badger: [
    'Hitch',
    'Bollard',
    'Snubber',
    'Anvil',
    'Tongs',
    'Bellows',
    'Hob',
    'Magnet',
    'Quench',
    'Nip',
    'Tuck',
    'Crowbar',
    'Second Helping',
    'Pallbearer',
    'Night Watchman',
    'Lamplighter',
    'Wick',
  ],
};
