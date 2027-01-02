import type { Fit, Refit } from './refits';
import type { Game } from './types';

// The old ships that change hands at the balance points, and what the hull
// works make of them. Plain tables: old-ships.ts has the rules, and
// src/engine/old-hulls.ts draws them.

export const hullIds = ['mule', 'pelican', 'starling', 'ox', 'cathedral', 'whippet', 'parasol', 'centipede', 'abacus', 'windjammer', 'albatross', 'scarab', 'samovar', 'dormouse'] as const;
export type HullId = (typeof hullIds)[number];
export const useIds = ['freighter', 'tanker', 'liner', 'greenhouse', 'laboratory', 'drydock', 'habitat'] as const;
export type UseId = (typeof useIds)[number];

/** How a ship flies a line of ours. */
export interface Trim {
  /** The pods she carries, or the berths of a liner. */
  pods: number;
  /** Her speed between two worlds, where a Mule's is one. */
  pace: number;
  /** Credits a day for her crew. */
  wage: number;
  /** What she burns, where a Mule burns one. */
  fuel: number;
  /** The time she takes at a stop, where a Mule takes one. */
  turn: number;
}
/** What a class of the far lanes does on a long way, and no other does. Days are those of a Mule. The rules are in far-lanes.ts. */
export interface Deep {
  /** After so many days she has way on and shuts her engine off: so much faster from then on, no fuel, and this share of her crew awake. */
  coast?: { after: number; pace: number; wage: number };
  /** She ropes a piece of a rock of ours: pods for each day of the way to the next stop, how many at most, and what is left of her speed when the net is full. */
  net?: { aDay: number; most: number; drag: number };
  /** She makes propellant of the ice aboard while she flies: pods of ice a day, and what comes out of one. She burns some of it herself. */
  still?: { aDay: number; gives: number };
  /** Her passengers sleep, on a way of so many days or more. How long they wait for a berth, their share of a ticket, and the berths she has for people who stay awake. */
  sleep?: { from: number; patience: number; fare: number; awake: number };
  /** The same in a sentence, for a card. */
  word: string;
}
export interface HullClass {
  name: string;
  /** What she was. */
  was: string;
  metres: number;
  /** How much she holds, where a Mule is one. Work on her, a tow and what she earns go by it. */
  size: number;
  /** As good as new, which none of them is. */
  price: number;
  /** What can be made of her. */
  uses: UseId[];
  /** How she flies a line. Left out: she stays where she is put. */
  trim?: Trim;
  /** Berths, where she takes people and there are fewer of them than pods. */
  berths?: number;
  /** Only what can lie in the open. */
  bulk?: boolean;
  /** What she is good for, in a line. */
  suits?: string;
  /** What she does on a long way. */
  deep?: Deep;
  /** What the dealer says. One of them is true. */
  lore: string[];
}
export const hullClasses: Record<HullId, HullClass> = {
  mule: {
    name: 'Mule',
    was: 'short-haul freighter',
    metres: 90,
    size: 1,
    price: 4_200,
    uses: ['freighter', 'laboratory'],
    trim: { pods: 100, pace: 1, wage: 12, fuel: 1, turn: 1 },
    suits: 'A bit of everything, anywhere.',
    lore: [
      'Thirty years on the Moon run, and only ever late.',
      'One careful owner, and then eleven more.',
      'The dent is from a pier. The pier came off worse.',
    ],
  },
  pelican: {
    name: 'Pelican',
    was: 'tanker',
    metres: 120,
    size: 1.3,
    price: 6_000,
    uses: ['tanker', 'greenhouse'],
    trim: { pods: 195, pace: 0.95, wage: 14, fuel: 0.9, turn: 1 },
    suits: 'Ice and propellant, and little else.',
    lore: [
      'She flew water, so the tanks are clean. Cleaner than the crew was.',
      'Two spheres are new. Ask me which two.',
      'Never leaked. Sweated a little.',
    ],
  },
  starling: {
    name: 'Starling',
    was: 'liner',
    metres: 110,
    size: 1.15,
    price: 5_200,
    uses: ['liner', 'laboratory'],
    trim: { pods: 60, pace: 1.4, wage: 34, fuel: 1.5, turn: 1 },
    suits: 'People, between two ports that like each other.',
    lore: [
      'The ballroom still has its chandelier. It hangs sideways.',
      'A minister was sick in cabin nine.',
      'Forty cabins, all with a view. Of each other, mostly.',
    ],
  },
  ox: {
    name: 'Ox',
    was: 'ore carrier',
    metres: 210,
    size: 2,
    price: 9_500,
    uses: ['freighter', 'greenhouse', 'drydock'],
    trim: { pods: 200, pace: 1, wage: 24, fuel: 2, turn: 1 },
    suits: 'Twice what a Mule does, and twice the bill.',
    lore: [
      'You could drop her on a rock. They did, twice.',
      'There is still ore in the corners. I throw it in for free.',
      'Ugly, I grant you. So is money in the bank.',
    ],
  },
  cathedral: {
    name: 'Cathedral',
    was: 'colony transport',
    metres: 420,
    size: 3.4,
    price: 16_000,
    uses: ['habitat', 'drydock', 'greenhouse'],
    lore: [
      'She took nine hundred people to Mars and brought back their piano.',
      'Nobody builds them like this any more. Nobody can afford to.',
      'The echo in the main hall is included.',
    ],
  },
  whippet: {
    name: 'Whippet',
    was: 'mail courier',
    metres: 74,
    size: 0.7,
    price: 3_600,
    uses: ['freighter', 'liner'],
    trim: { pods: 50, pace: 2.2, wage: 13, fuel: 1.2, turn: 0.5 },
    berths: 22,
    suits: 'Little of it, dear, and there by Tuesday.',
    lore: [
      'She outran every customs boat but one. That one had a better lunch.',
      'Mostly engine. The pilot sits where there was room.',
      'She still has a letter aboard. I never looked. It is for a Mrs Odell.',
    ],
  },
  parasol: {
    name: 'Parasol',
    was: 'gas carrier',
    metres: 190,
    size: 2.2,
    price: 9_800,
    uses: ['tanker', 'habitat'],
    trim: { pods: 380, pace: 0.85, wage: 20, fuel: 1.6, turn: 1 },
    suits: 'A whole rock’s ice at a time.',
    lore: [
      'The parasol is original. So is the hole in it.',
      'Keep her in the shade and she boils off nothing. Keep the crew in the shade and they complain.',
      'She carried hydrogen for the torch ships. You can still hear her being careful.',
    ],
  },
  centipede: {
    name: 'Centipede',
    was: 'ore train',
    metres: 330,
    size: 2.6,
    price: 11_500,
    uses: ['freighter', 'greenhouse'],
    trim: { pods: 520, pace: 0.7, wage: 20, fuel: 1.9, turn: 0.5 },
    bulk: true,
    suits: 'Ore, by the hill. Nothing that minds the cold.',
    lore: [
      'Eight barges and a pusher. They sold her as nine ships, twice.',
      'She does not stop. She is given notice.',
      'Barge five leaks. It is ore, so nobody knows how.',
    ],
  },
  abacus: {
    name: 'Abacus',
    was: 'container ship',
    metres: 250,
    size: 2.6,
    price: 21_000,
    uses: ['freighter'],
    trim: { pods: 270, pace: 1.25, wage: 18, fuel: 2.8, turn: 0.5 },
    suits: 'Long loops with many stops. She counts, and never rounds.',
    lore: [
      'Four people fly her, and one of them is only there to sign.',
      'The boxes slide along the rods. Nobody has found out who moves them at night.',
      'She loads herself. The dockers sent flowers.',
    ],
  },
  windjammer: {
    name: 'Windjammer',
    was: 'flagship',
    metres: 520,
    size: 5,
    price: 58_000,
    uses: ['freighter'],
    trim: { pods: 640, pace: 1.15, wage: 60, fuel: 1.2, turn: 1.5 },
    suits: 'Everything at once, and everybody looking.',
    lore: [
      'The sails do a tenth of the work and are in all of the photographs.',
      'She has a brass band. It was cheaper than a horn.',
      'Nobody needs a ship like this. That is what she is for.',
    ],
  },
  // Four for the far lanes, where a trip is counted in seasons.
  albatross: {
    name: 'Albatross',
    was: 'long hauler',
    metres: 300,
    size: 3.6,
    price: 32_000,
    uses: ['freighter'],
    trim: { pods: 420, pace: 0.8, wage: 52, fuel: 3.4, turn: 2 },
    suits: 'Freight to where the Sun is a star.',
    deep: { coast: { after: 30, pace: 1.9, wage: 0.3 }, word: 'After 30 days she has way on. Then her engine is off, most of the crew is asleep, and she is nearly twice as fast.' },
    lore: [
      'She has not had her engine on since March. Listen. Lovely, isn’t it?',
      'The crew signed on for two trips. That was eleven years ago. It was two trips.',
      'Slow to start, like my uncle. And then you could not stop my uncle either.',
    ],
  },
  scarab: {
    name: 'Scarab',
    was: 'comet tug',
    metres: 140,
    size: 2.4,
    price: 17_500,
    uses: ['freighter'],
    trim: { pods: 60, pace: 1.25, wage: 26, fuel: 2.6, turn: 1.5 },
    suits: 'A piece of our own rock, and the way home.',
    deep: { net: { aDay: 5, most: 800, drag: 0.55 }, word: 'At a rock of ours she ropes a piece of it: 5 pods for each day of the way, up to 800. With a full net she flies at half her speed.' },
    lore: [
      'She never carried anything in her life. She pushes, and the thing goes.',
      'The dent in front is from a comet. You should see the comet.',
      'Small ship, big opinions. Look at what she drags home.',
    ],
  },
  samovar: {
    name: 'Samovar',
    was: 'ice breaker',
    metres: 200,
    size: 2.7,
    price: 17_500,
    uses: ['tanker'],
    trim: { pods: 420, pace: 1, wage: 18, fuel: 2, turn: 1 },
    suits: 'Ice at one end, propellant at the other.',
    deep: { still: { aDay: 5, gives: 0.95 }, word: 'She makes propellant of the ice aboard, 5 pods a day, and flies on some of it. The longer the way, the more is done.' },
    lore: [
      'Ice goes in at the front. Mind your fingers, and your coat.',
      'There has been tea on since she was launched. Nobody has dared to stop it.',
      'She hums. When she stops humming, leave. She never stopped. I checked every morning.',
    ],
  },
  dormouse: {
    name: 'Dormouse',
    was: 'sleeper liner',
    metres: 230,
    size: 3,
    price: 26_000,
    uses: ['liner'],
    trim: { pods: 180, pace: 1, wage: 24, fuel: 2.2, turn: 3 },
    suits: 'People with a long way to go and a book they have read.',
    deep: { sleep: { from: 40, patience: 300, fare: 0.8, awake: 16 }, word: 'On a way of 40 days or more her passengers sleep, pay four fifths of a ticket, and wait up to 300 days for a berth. Awake she has room for 16.' },
    lore: [
      'A hundred and eighty beds, and not one complaint about the food.',
      'They found a man in berth ninety who had missed his stop by six years. He was very good about it.',
      'The nurse reads to them at night. She says they like the sea stories.',
    ],
  },
};

export interface Use {
  name: string;
  /** A ship flies a line with a crew of her own. A platform stays where it is put. */
  platform: boolean;
  /** Credits, a unit of size. */
  price: number;
  /** Days in the works, for a Mule. */
  days: number;
  /** Credits a day after wages and fuel, a unit of size. */
  earns: number;
  does: string;
  /** What else it is good for, as long as one of them works for us. */
  perk?: string;
}
export const uses: Record<UseId, Use> = {
  freighter: {
    name: 'Freighter',
    platform: false,
    price: 3_200,
    days: 12,
    earns: 80,
    does: 'Flies freight on a line of her own, with a hired crew.',
  },
  tanker: {
    name: 'Fuel tender',
    platform: false,
    price: 2_900,
    days: 10,
    earns: 62,
    does: 'Carries fuel from the tank farms to the buoys.',
    perk: 'A quarter off our fuel at every way station',
  },
  liner: {
    name: 'Excursion liner',
    platform: false,
    price: 4_400,
    days: 16,
    earns: 86,
    does: 'Shows people the Earth from behind the Moon, with lunch.',
  },
  greenhouse: {
    name: 'Greenhouse',
    platform: true,
    price: 3_000,
    days: 24,
    earns: 44,
    does: 'Glass in place of plates, and beans in place of ore.',
    perk: 'Cheaper stores at every way station',
  },
  laboratory: {
    name: 'Laboratory',
    platform: true,
    price: 3_800,
    days: 28,
    earns: 48,
    does: 'Quiet rooms for people with grants.',
    perk: 'Experiments pay us half again',
  },
  drydock: {
    name: 'Floating dock',
    platform: true,
    price: 3_400,
    days: 24,
    earns: 42,
    does: 'Her hold is opened at both ends, and smaller ships are mended inside.',
    perk: 'Cheaper hull repairs at every way station',
  },
  habitat: {
    name: 'Habitat',
    platform: true,
    price: 5_200,
    days: 40,
    earns: 74,
    does: 'Flats, a school and a bakery, in what was a hold.',
  },
};

/** Her picture as she is found, or as what she was made into. Both are drawn from the models. */
export const hullPicture = (hull: HullId, use?: UseId) =>
  '/uncharted/way/hull-' + hull + (use ? '-' + use : '') + '.webp';
/** Every picture the boards of the dealers and the works show. */
export const hullPictures = hullIds.flatMap((hull) => [
  hullPicture(hull),
  ...hullClasses[hull].uses.map((use) => hullPicture(hull, use)),
]);

/** A ship bought from a dealer, until she is sold or scrapped. */
export interface OldShip {
  id: string;
  hull: HullId;
  name: string;
  /** How much of her was sound when she was bought, in percent. */
  sound: number;
  /** Everything she has cost us. */
  cost: number;
  /** The hull works she was towed to, and the second she gets there. */
  works: string;
  due: number;
  /** What she is made into, and the second that is done. */
  use?: UseId;
  ready?: number;
  /** What she earned is paid up to this second. */
  paid?: number;
  /** The world she lies at, once she has flown for the company or came off a slip of ours. */
  berth?: string;
  /** What she was refitted with, and the order for what comes next. */
  fit?: Fit;
  refit?: Refit;
  /** Her frames are titanium: she came off a slip of ours that way. */
  light?: boolean;
}

/** What she is made into, in a sentence: a freighter, an excursion liner. */
export const madeInto = (use: UseId) => {
  const name = uses[use].name.toLowerCase();
  return (/^[aeiou]/.test(name) ? 'an ' : 'a ') + name;
};
export const working = (game: Pick<Game, 'at'>, ship: OldShip) => ship.ready !== undefined && ship.ready <= game.at;
/** Whether something of this kind works for us by now. */
export const have = (game: Pick<Game, 'at' | 'oldShips'>, use: UseId) =>
  !!game.oldShips?.some((ship) => ship.use === use && working(game, ship));
