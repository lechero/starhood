import { magpie } from './ship';
import type { Game, PlaceId, TownId } from './types';

// The story "Uncharted": six chapters, each a card to read and orders that
// tick themselves off from what the game shows. They can be met in any
// order, and the story can be left without losing the flight.

export interface Order {
  id: string;
  text: string;
  hint: string;
  /** Where it is done: a place of a town, the town itself, the course sheet or a board aboard. */
  go?: PlaceId | 'town' | 'course' | 'ship';
  at?: TownId;
  /** For the course sheet: the world to lay the course to. */
  to?: string;
  /** True once the game shows it done. */
  met: (game: Game) => boolean;
  /** True when it can no longer be done: it is not asked for then. */
  moot?: (game: Game) => boolean;
}
export interface Chapter {
  n: number;
  title: string;
  where: string;
  card: string;
  orders: Order[];
}

const been = (game: Game, town: TownId) => game.tally.visited.includes(town);
const seenPlace = (game: Game, place: PlaceId) => game.tally.places.includes(place);
const earned = (game: Game) => game.ledger.some((r) => (r.kind === 'Fare' || r.kind === 'Freight') && r.amount > 0);
/** She has left a port since the story began. */
const sailed = (game: Game) => game.tally.casts > 0;

export const chapters: Chapter[] = [
  {
    n: 1,
    title: 'Papers',
    where: 'Highport',
    card:
      'The money came from a mine you never saw, sold by an aunt you met twice. It bought the ' +
      magpie.name +
      ': a Magpie, a hundred and forty metres of second-hand freighter with a bench in her workshop and a shuttle in her cradle. Four people signed on knowing you have never commanded anything. Sefa says the first thing a captain does is go ashore and sign for the ship. Highport is outside the lock. Start there.',
    orders: [
      { id: 'ashore', text: 'Go ashore at Highport', hint: 'Visit the harbour office to pay your berth and buy fuel. You can also send the Wren on paid runs from Earn.', go: 'town', met: (g) => g.tally.ashore > 0 },
      { id: 'harbour', text: 'See the harbour master', hint: 'The harbour office sells fuel and stores and takes the berth fee.', go: 'harbour', met: (g) => seenPlace(g, 'harbour') },
      {
        id: 'moon-job', text: 'Take a job for the Moon', hint: 'The job board has two for Shackleton Port. Take one, or both: she has the room.', go: 'jobs',
        met: (g) => g.jobs.some((j) => j.to === 'shackleton') || g.taken.some((id) => id === 'first-survey' || id === 'first-machinery'),
        moot: (g) => been(g, 'shackleton'),
      },
      {
        id: 'stores', text: 'Fill tanks and provisions', hint: 'The Moon is a day away: about a tonne of fuel and three days of stores is plenty.', go: 'harbour',
        met: (g) => (g.fuel ?? 0) >= 900 && g.provisions >= 3 * (g.crew.length + 1),
        moot: sailed,
      },
      { id: 'cast-off', text: 'Cast off', hint: 'Lay a course for the Moon and execute it. The berth must be paid first.', go: 'course', to: 'moon', met: sailed },
    ],
  },
  {
    n: 2,
    title: 'Shakedown',
    where: 'Earth to the Moon',
    card:
      'A day to the Moon. Nothing on this run can hurt you, which is why every new captain flies it first. Junia will lay the course if you ask, and will not say a word if you lay it badly. At Shackleton Port somebody is waiting for what you carry, and four people aboard are waiting for the first wages you have ever paid. Hand over the job. Pay the crew. Then she is a working ship.',
    orders: [
      { id: 'reach-moon', text: 'Reach Shackleton Port', hint: 'Lay a course for the Moon.', go: 'course', to: 'moon', met: (g) => been(g, 'shackleton') },
      { id: 'paid', text: 'Hand over the job', hint: 'A job is handed over at the job board of the port it is for.', go: 'jobs', at: 'shackleton', met: earned },
      { id: 'wages', text: 'Pay the crew', hint: 'Wages are settled when she comes in, if the purse allows. The harbour office pays what is still owed.', go: 'harbour', met: (g) => g.ledger.some((r) => r.kind === 'Wages') },
    ],
  },
  {
    n: 3,
    title: 'Red freight',
    where: 'The Moon to Mars',
    card:
      'Mars is weeks out. How many depends on where the two worlds stand this month, and the board says it before you sign. The Moon sells the one thing Mars is always short of. This is the first run that costs real money before it pays any: tanks, stores, weeks of wages. Sefa wants a full hold. Mirela wants the shuttle flown before anybody needs it in a hurry. Load for Phobos Yard and go.',
    orders: [
      {
        id: 'mars-cargo', text: 'Take a cargo for Mars', hint: 'A job for Phobos Yard, or propellant of your own from the exchange.', go: 'jobs', at: 'shackleton',
        met: (g) => g.jobs.some((j) => j.to === 'phobos-yard') || g.hold.some((l) => l.goods === 'propellant' && !l.job),
        moot: (g) => been(g, 'phobos-yard'),
      },
      { id: 'shuttle', text: 'Launch and recover the shuttle', hint: 'Every trip ashore is flown in the Wren. Go ashore and come back aboard.', go: 'town', met: (g) => g.tally.shuttleRuns > 0 },
      { id: 'reach-mars', text: 'Reach Phobos Yard', hint: 'Lay a course for Mars. Count the days against her stores.', go: 'course', to: 'mars', met: (g) => been(g, 'phobos-yard') },
    ],
  },
  {
    n: 4,
    title: 'The long leg',
    where: 'Mars to Ceres',
    card:
      'Ceres is the longest leg she flies: five weeks from Mars in a good month, sixteen in a bad one. Count the days against her stores. The patrols stop at 1.9 AU, and past that line a ship with a full hold is worth following. Dov has counted the rounds twice. Mirela says to spend money on her before the trip rather than after it. The belt eats, so food pays. If a shadow comes up astern you have three answers, and none of them is wrong.',
    orders: [
      { id: 'upgrade', text: 'Fit one upgrade', hint: 'Phobos Yard fits any line. Tier 1 takes six hours on the slip.', go: 'yard', met: (g) => g.tally.refits > 0 },
      {
        id: 'food', text: 'Load food for the belt', hint: 'The job board has a cargo of food for Occator, and the exchange sells it by the pod.', go: 'jobs', at: 'phobos-yard',
        met: (g) => g.hold.some((l) => l.goods === 'food'),
        moot: (g) => been(g, 'occator'),
      },
      { id: 'shadow', text: 'Answer the shadow astern', hint: 'Run, fight or pay. The card shows the odds of each before you choose.', met: (g) => g.tally.meetings > 0, moot: (g) => been(g, 'occator') },
      { id: 'reach-ceres', text: 'Reach Occator Exchange', hint: 'Lay a course for Ceres. Buy stores for every day of it.', go: 'course', to: 'ceres', met: (g) => been(g, 'occator') },
    ],
  },
  {
    n: 5,
    title: 'First claim',
    where: 'Ceres',
    card:
      'Occator Exchange: a water town on a dwarf world, and in its claims office a cabinet of paper for ground nobody is working. This is what the money was for. A deed costs what the paper says. What is in the ground is another matter: an assay tells you more, for a fee. Buy one claim. Fit the Wren with a drill, bring ore aboard, and sell it. Then you are no longer carrying other people’s profit.',
    orders: [
      { id: 'office', text: 'Visit the claims office', hint: 'Occator Exchange has the registrar’s office.', go: 'claims', at: 'occator', met: (g) => seenPlace(g, 'claims') },
      { id: 'deed', text: 'Buy a claim', hint: 'The cheapest paper in the cabinet is ground on Ceres itself.', go: 'claims', at: 'occator', met: (g) => g.deeds.length > 0 || g.tally.dug > 0 },
      { id: 'ore', text: 'Bring the first ore aboard', hint: 'The outfitter fits a drill pack to the Wren. Send her out from the Ship board.', go: 'ship', met: (g) => g.tally.dug > 0 },
      { id: 'sold', text: 'Sell it', hint: 'The exchange hall buys ice and ore. Mars and Earth pay more.', go: 'exchange', met: (g) => g.tally.oreSold > 0 },
    ],
  },
  {
    n: 6,
    title: 'Your own account',
    where: 'Anywhere',
    card:
      'No more orders. Three things worth wanting, in any order: three claims under your name, a drive that shortens the long legs, and Vesta, which has no port: she must carry the way back, and cannot today. The yards sell the answer to that. The crew will tell you what they think. They have opinions now, and you have earned the right to ignore them. The belt is work. It is yours.',
    orders: [
      { id: 'three', text: 'Own three claims', hint: 'The office changes its list every six days.', go: 'claims', at: 'occator', met: (g) => g.deeds.length >= 3 },
      { id: 'drive', text: 'Fit a tier 2 drive', hint: 'Highport and Phobos Yard fit tier 2 and 3.', go: 'yard', met: (g) => (g.upgrades.drive ?? 0) >= 2 },
      { id: 'vesta', text: 'Reach Vesta', hint: 'No port at Vesta: she carries stores and fuel for the way back. Saddle tanks and a larger store room come first.', go: 'course', to: 'vesta', met: (g) => g.tally.far.includes('vesta') },
    ],
  },
];
