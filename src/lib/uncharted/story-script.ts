import { built } from './engine-room';
import { listed } from './engineering';
import { PATROLLED_AU } from './raiders';
import { isRock, rockOf } from './rocks';
import { hasRoom, kitPods, missing, RIG, roomFor } from './rooms';
import { magpie } from './ship';
import { townOn, towns } from './towns';
import { workIds, type Game, type Job, type PlaceId, type TownId } from './types';

// The story "Uncharted": eight chapters, each a card to read and orders that
// tick themselves off from what the game shows. They can be met in any
// order, and the story can be left without losing the flight.

export interface Order {
  id: string;
  text: string;
  hint: string;
  /** Where it is done: a place of a town, the town itself, the course sheet or a board aboard. */
  go?: PlaceId | 'town' | 'course' | 'ship' | 'belt' | 'engine';
  at?: TownId;
  /** For the course sheet: the world to lay the course to. */
  to?: string;
  /** True once the game shows it done. */
  met: (game: Game) => boolean;
  /** True when it can no longer be done: it is not asked for then. `bound` is the world she is under way to. */
  moot?: (game: Game, bound?: string) => boolean;
}
export interface Chapter {
  n: number;
  title: string;
  where: string;
  card: string;
  orders: Order[];
  /** Where and card for a captain who came to it another way. */
  other?: { when: (game: Game) => boolean; where: string; card: string };
}

const been = (game: Game, town: TownId) => game.tally.visited.includes(town);
const seenPlace = (game: Game, place: PlaceId) => game.tally.places.includes(place);
const earned = (game: Game) => game.ledger.some((r) => (r.kind === 'Fare' || r.kind === 'Freight') && r.amount > 0);
export const moonDelivery = (j: Job) => j.first && j.loaded && !j.recipient && j.from === 'highport' && j.to === 'shackleton';
/** She has left a port since the story began. */
const sailed = (game: Game) => game.tally.casts > 0;
const inBelt = (town: TownId) => towns[town].au > PATROLLED_AU;
/** She is past the Moon, or on her way there: nobody asks for the first Moon jobs any more. */
const pastMoon = (game: Game, bound?: string) =>
  [...game.tally.visited, townOn(bound ?? '')?.id].some((town) => town === 'phobos-yard' || (town && inBelt(town)));
/** She went to the belt without calling at Mars, or is on her way there. */
const pastMars = (game: Game, bound?: string) =>
  !been(game, 'phobos-yard') && [...game.tally.visited, townOn(bound ?? '')?.id].some((town) => town && inBelt(town));
/** The rocks she found and filed herself. */
const rocks = (game: Game) => game.deeds.filter((d) => isRock(d.site));

export const chapters: Chapter[] = [
  {
    n: 1,
    title: 'Papers',
    where: 'Highport',
    card:
      `You bought ${magpie.name} with the money from your aunt’s mine. She’s a second-hand ${magpie.class} freighter, ${magpie.metres} metres long, with a workshop and two shuttles. I’m Pip. I came with the ship, and so did two big containers nobody claimed.`,
    orders: [
      { id: 'ashore', text: 'Go ashore at Highport', hint: 'The Job board has work for the Moon. You can also send a shuttle on paid runs from Earn.', go: 'town', met: (g) => g.tally.ashore > 0, moot: pastMoon },
      {
        id: 'moon-job', text: 'Take a job for the Moon', hint: 'I found two jobs for Shackleton Port. We can carry the machinery and the survey team together.', go: 'jobs',
        met: (g) => g.jobs.some((j) => j.to === 'shackleton') || g.taken.some((id) => id === 'first-survey' || id === 'first-machinery'),
        moot: (g, bound) => been(g, 'shackleton') || pastMoon(g, bound),
      },
      { id: 'harbour', text: 'See the harbour master', hint: 'The harbour office puts docking fees, wages, fuel and food on one bill.', go: 'harbour', met: (g) => seenPlace(g, 'harbour'), moot: pastMoon },
      {
        id: 'stores', text: 'Fill tanks and provisions', hint: 'The Moon is a day away: about a tonne of fuel and three days of stores is plenty.', go: 'harbour',
        met: (g) => (g.fuel ?? 0) >= 900 && g.provisions >= 3 * (g.crew.length + 1),
        moot: sailed,
      },
      { id: 'cast-off', text: 'Cast off', hint: 'Lay a course for the Moon and execute it. Pay docking fees first.', go: 'course', to: 'moon', met: sailed },
    ],
  },
  {
    n: 2,
    title: 'Shakedown',
    where: 'Earth to the Moon',
    card:
      'I’ve flown to the Moon before, Captain. This is the first time I’ve written your name in the log.\n\nJunia flies and docks the ship. I count the crates. You can sit back until Shackleton Port, or skip ahead when the view gets old.',
    orders: [
      { id: 'reach-moon', text: 'Reach Shackleton Port', hint: 'Lay a course for the Moon.', go: 'course', to: 'moon', met: (g) => been(g, 'shackleton'), moot: pastMoon },
      { id: 'paid', text: 'Hand over the Moon jobs', hint: 'Choose Hand over at Shackleton Port’s Job board.', go: 'jobs', at: 'shackleton',
        met: (g) => earned(g) && !g.jobs.some(moonDelivery), moot: pastMoon },
      { id: 'wages', text: 'Pay the crew', hint: 'Wages are settled when she comes in, if the purse allows. The harbour office pays what is still owed.', go: 'harbour', met: (g) => g.ledger.some((r) => r.kind === 'Wages'), moot: pastMoon },
      { id: 'engineer', text: 'Look in on Engineering', hint: 'Our engineer keeps the drives, and has a list of things to build. Go aft while we coast, and see what keeps us going.', go: 'engine',
        met: (g) => !!g.engineering?.seen, moot: (g, bound) => been(g, 'shackleton') || pastMoon(g, bound) },
    ],
  },
  {
    n: 3,
    title: 'Red freight',
    where: 'The Moon to Mars',
    card:
      'Our first freight is paid for, Captain. The crew has stopped asking whether I’ve done this before.\n\nMars is next: weeks of fuel, food and wages before we see a credit. Sefa likes propellant for Phobos Yard. We can take a contract, or buy our own at the exchange.',
    other: {
      when: (g) => !been(g, 'shackleton'),
      where: 'Earth to Mars',
      card:
        'We’ve left the Moon for later, Captain. It isn’t going anywhere, and I checked.\n\nMars is weeks of fuel, food and wages before we see a credit. Phobos Yard buys machinery, electronics and propellant, and its job board has work for the belt.',
    },
    orders: [
      {
        id: 'mars-cargo', text: 'Take a cargo for Mars', hint: 'A job for Phobos Yard, or propellant of your own from the exchange.', go: 'jobs', at: 'shackleton',
        met: (g) => g.jobs.some((j) => j.to === 'phobos-yard') || g.hold.some((l) => l.goods === 'propellant' && !l.job),
        moot: (g, bound) => been(g, 'phobos-yard') || !been(g, 'shackleton') || pastMars(g, bound),
      },
      { id: 'shuttle', text: 'Launch and recover the shuttle', hint: 'Every trip ashore is flown by shuttle. Go ashore and come back aboard.', go: 'town', met: (g) => g.tally.shuttleRuns > 0, moot: pastMars },
      { id: 'reach-mars', text: 'Reach Phobos Yard', hint: 'Lay a course for Mars. Count the days against her stores.', go: 'course', to: 'mars', met: (g) => been(g, 'phobos-yard'), moot: pastMars },
      {
        id: 'mars-paid', text: 'Hand over the Mars cargo', hint: 'Choose Hand over at Phobos Yard’s Job board. The next leg is paid for with this one.', go: 'jobs', at: 'phobos-yard',
        met: (g) => been(g, 'phobos-yard') && !g.jobs.some((j) => j.to === 'phobos-yard'),
        moot: (g, bound) => been(g, 'occator') || pastMars(g, bound),
      },
      { id: 'hum', text: 'Hear what Engineering hears', hint: 'The crossing is long and quiet. If something in the stern sounds wrong, we’ll hear of it a few days out.', go: 'engine',
        met: (g) => listed(g, 'collar'), moot: (g, bound) => been(g, 'phobos-yard') || pastMars(g, bound) },
    ],
  },
  {
    n: 4,
    title: 'The long leg',
    where: 'Mars to Ceres',
    card:
      'Dov has counted the rounds twice. I checked his arithmetic both times.\n\nCeres is next. The patrols stop at 1.9 AU, and a full hold is worth following out there. They hunt by heat: seal the radiators while they listen, open them while they burn. First an upgrade here, and food for the belt.',
    // Nobody comes to this chapter without Phobos Yard but by flying past it.
    other: {
      when: (g) => !been(g, 'phobos-yard'),
      where: 'Straight to Ceres',
      card:
        'We’re going straight past Mars, Captain. I’ve drawn a line through it in the log, very neatly.\n\nCeres is next, and nobody sells fuel or food on the way. The patrols stop at 1.9 AU, and a full hold is worth following out there. They hunt by heat: seal the radiators while they listen, open them while they burn.',
    },
    orders: [
      { id: 'upgrade', text: 'Fit one upgrade', hint: 'Phobos Yard fits any line. Tier 1 takes six hours on the slip.', go: 'yard', met: (g) => g.tally.refits > 0, moot: (g) => !been(g, 'phobos-yard') },
      {
        id: 'food', text: 'Load food for the belt', hint: 'The job board has a cargo of food for Occator, and the exchange sells it by the pod.', go: 'jobs', at: 'phobos-yard',
        met: (g) => g.hold.some((l) => l.goods === 'food'),
        moot: (g) => been(g, 'occator') || !been(g, 'phobos-yard'),
      },
      { id: 'shadow', text: 'Answer the shadow astern', hint: 'Somebody may pick up our trail past 1.9 AU. Seal the radiators while they listen, and let the heat out while they burn.', met: (g) => g.tally.meetings > 0, moot: (g) => been(g, 'occator') },
      { id: 'reach-ceres', text: 'Reach Occator Exchange', hint: 'Lay a course for Ceres. Buy stores for every day of it.', go: 'course', to: 'ceres', met: (g) => been(g, 'occator') },
      { id: 'collar', text: 'Put a collar on the coupling', hint: 'Two pods of metals from an exchange go into the bunker, and Engineering does the rest, under way too.', go: 'engine',
        met: (g) => built(g, 'collar'), moot: (g) => been(g, 'occator') || !listed(g, 'collar') },
    ],
  },
  {
    n: 5,
    title: 'First claim',
    where: 'Ceres',
    card:
      'The claims office is at Occator Exchange, and they still keep the deeds on paper. I’ll need you to go in, Captain.\n\nAn assay costs extra, but it tells us what we’re buying. Then we fit the Wren with a drill, send her out from the Belt board, and sell a cargo we dug ourselves.',
    orders: [
      { id: 'office', text: 'Visit the claims office', hint: 'Occator Exchange has the registrar’s office.', go: 'claims', at: 'occator', met: (g) => seenPlace(g, 'claims') },
      { id: 'deed', text: 'Buy a claim', hint: 'The cheapest paper in the cabinet is ground on Ceres itself.', go: 'claims', at: 'occator', met: (g) => g.deeds.length > 0 || g.tally.dug > 0 },
      { id: 'ore', text: 'Bring the first ore aboard', hint: 'The outfitter fits a drill pack to the Wren. Send her out from the Belt board.', go: 'belt', met: (g) => g.tally.dug > 0 },
      { id: 'sold', text: 'Sell it', hint: 'The exchange hall buys ice and ore. Mars and Earth pay more.', go: 'exchange', met: (g) => g.tally.oreSold > 0 },
    ],
  },
  {
    n: 6,
    title: 'Off the paper',
    where: 'The Ceres drift',
    card:
      'Everyone at the claims office buys from the same cabinet, Captain. The rocks that aren’t in it cost less, because nobody has looked.\n\nThree regions round Ceres are close enough for a shuttle. A survey marks every spot that looks like something. Our drones land there and listen for veins, and a core settles it. If it’s worth having, we file it and it’s ours.',
    orders: [
      { id: 'survey', text: 'Survey a region round Ceres', hint: 'Open the Belt board and send a shuttle to The Shallows. She needs no drill to look.', go: 'belt', at: 'occator', met: (g) => !!g.prospects?.finds.length },
      { id: 'map', text: 'Land the drones on a rock', hint: 'Pick a rock that turns fast: it is one solid piece. Open it on the Belt board and send the three drones to its strongest signs.', go: 'belt', at: 'occator', met: (g) => !!g.prospects?.finds.some((f) => f.sounded?.length || f.cored) },
      { id: 'core', text: 'Bring back a core', hint: 'A vein on the map is worth a drill. The Wren needs her drill pack for this.', go: 'belt', at: 'occator', met: (g) => !!g.prospects?.finds.some((f) => f.cored) },
      { id: 'file', text: 'Put your own rock on paper', hint: 'When a core shows ore, the registrar at Occator Exchange files the rock in your name.', go: 'claims', at: 'occator', met: (g) => rocks(g).length > 0 },
    ],
  },
  {
    n: 7,
    title: 'A roof of stone',
    where: 'A rock with your name on it',
    card:
      'The office won’t send builders to a rock it has never heard of, so we’ll raise the rig ourselves. The outfitter at Occator Exchange has every part.\n\nThen we cut a shaft and open rooms off it. A few metres of stone stop as much radiation as all the air over Earth. Nobody has lived in that rock before. I’d like to be the one who logs the first door.',
    orders: [
      { id: 'parts', text: 'Get the parts for a rig', hint: 'Three machinery, three metals and one power cell. The outfitter at Occator Exchange sells what we lack.', go: 'yard', at: 'occator', met: (g) => !kitPods(missing(g, RIG)) || rocks(g).some((d) => d.outpost) },
      { id: 'rig', text: 'Raise the rig on your rock', hint: 'Open the Belt board, pick your rock and choose Raise the rig. It digs by itself once it stands.', go: 'belt', at: 'occator', met: (g) => rocks(g).some((d) => d.outpost) },
      { id: 'shaft', text: 'Cut a shaft', hint: 'One machinery and two metals. Only a solid rock takes a shaft.', go: 'belt', at: 'occator', met: (g) => rocks(g).some((d) => hasRoom(d, 'shaft')) },
      { id: 'room', text: 'Open the first room', hint: 'A vault keeps ore from jumpers. Quarters let miners live in and dig more.', go: 'belt', at: 'occator', met: (g) => rocks(g).some((d) => (d.base?.cut ?? 0) > 1) },
    ],
  },
  {
    n: 8,
    title: 'Your own account',
    where: 'Anywhere',
    card:
      `I’ve kept the receipt for ${magpie.name}. You bought a ship with the proceeds of a mine, and now the ship has found you one of your own.\n\nA mine should earn while its owner is elsewhere, so put a tug on the ore run first. After that: fill every room your rock will hold, have three rocks at work, fit a faster drive and call at Rheasilvia Works on Vesta. Where to, Captain?`,
    orders: [
      { id: 'tug', text: 'Put a tug on the ore run', hint: 'The claims office at Occator Exchange sends one. She sells our ore every week, and we are paid at the next berth.', go: 'claims', at: 'occator', met: (g) => g.deeds.some((d) => d.outpost?.tug) },
      { id: 'full', text: 'Open every room a rock will hold', hint: 'The bigger the rock, the more rooms it takes. One is cut at a time, and the drill goes on while we fly.', go: 'belt', at: 'occator', met: (g) => rocks(g).some((d) => (d.base?.cut ?? 0) > roomFor(rockOf(d.site)?.metres ?? Infinity)) },
      { id: 'three', text: 'Have three rocks at work', hint: 'Each wants a claim, a rig and a tug of its own. When we can pay for the next one, I’ll say so.', go: 'belt', at: 'occator', met: (g) => g.deeds.filter((d) => d.outpost?.tug).length >= 3 },
      { id: 'drive', text: 'Fit a tier 2 drive', hint: 'Highport and Phobos Yard fit tier 2 and 3.', go: 'yard', met: (g) => (g.upgrades.drive ?? 0) >= 2 },
      { id: 'vesta', text: 'Reach Vesta', hint: 'Lay a course for Vesta. Rheasilvia Works sells fuel and stores for the way back.', go: 'course', to: 'vesta', met: (g) => been(g, 'rheasilvia') || g.tally.far.includes('vesta') },
      { id: 'list', text: 'Finish the engineer’s list', hint: 'Everything on it is built from what is in the bunker, one thing at a time. Some of it asks for an engineer who has grown into the job.', go: 'engine',
        met: (g) => workIds.every((id) => built(g, id)) },
    ],
  },
];
