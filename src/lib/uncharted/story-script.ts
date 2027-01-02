import { bays, hasBay, isTown, working } from './bays';
import { OWN_HULL, rankOf } from './company';
import { built } from './engine-room';
import { listed } from './engineering';
import { hauls } from './lines';
import { PATROLLED_AU } from './raiders';
import { ringBook, stages } from './ring-orders';
import { isRock, rockOf } from './rocks';
import { hasRoom, kitPods, missing, RIG, roomFor } from './rooms';
import { magpie } from './ship';
import { townOn, towns } from './towns';
import { DAY, workIds, type Game, type Job, type PlaceId, type TownId } from './types';

// The story "Uncharted": thirteen chapters, each a card to read and orders that
// tick themselves off from what the game shows. They can be met in any
// order, and the story can be left without losing the flight.

export interface Order {
  id: string;
  text: string;
  hint: string;
  /** Where it is done: a place of a town, the town itself, the course sheet or a board aboard. */
  go?: PlaceId | 'town' | 'course' | 'ship' | 'belt' | 'engine' | 'company' | 'lines' | 'bases';
  at?: TownId;
  /** For the course sheet: the world to lay the course to. */
  to?: string;
  /** The page turns without it. It stays on the list through the chapters after, until it is done. */
  side?: boolean;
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
      { id: 'tug', text: 'Put a tug on the ore run', hint: 'The claims office at Occator Exchange sends one. She sells our ore every week, and we are paid at the next berth.', go: 'claims', at: 'occator', met: (g) => !!g.company || g.deeds.some((d) => d.outpost?.tug) },
      { id: 'full', text: 'Open every room a rock will hold', hint: 'The bigger the rock, the more rooms it takes. One is cut at a time, and the drill goes on while we fly.', side: true, go: 'belt', at: 'occator', met: (g) => rocks(g).some((d) => (d.base?.cut ?? 0) > roomFor(rockOf(d.site)?.metres ?? Infinity)) },
      { id: 'three', text: 'Have three rocks at work', hint: 'Each wants a claim, a rig and a tug of its own. When we can pay for the next one, I’ll say so.', side: true, go: 'belt', at: 'occator', met: (g) => g.deeds.filter((d) => d.outpost?.tug).length >= 3 },
      { id: 'drive', text: 'Fit a tier 2 drive', hint: 'Highport and Phobos Yard fit tier 2 and 3.', side: true, go: 'yard', met: (g) => (g.upgrades.drive ?? 0) >= 2 },
      { id: 'vesta', text: 'Reach Vesta', hint: 'Lay a course for Vesta. Rheasilvia Works sells fuel and stores for the way back.', side: true, go: 'course', to: 'vesta', met: (g) => been(g, 'rheasilvia') || g.tally.far.includes('vesta') },
      { id: 'list', text: 'Finish the engineer’s list', hint: 'Everything on it is built from what is in the bunker, one thing at a time. Some of it asks for an engineer who has grown into the job.', side: true, go: 'engine',
        met: (g) => workIds.every((id) => built(g, id)) },
    ],
  },
  {
    n: 9,
    title: 'Letterhead',
    where: 'Occator Exchange',
    card:
      'Your aunt ran her mine from a kitchen table, Captain. The registrar would like something more official.\n\nA company has a name and an account of its own. Its ships fly without us, and what they earn goes where it’s needed. An old ore carrier called Auntie Vi is for sale at Occator. I asked how old. They asked how much I had.',
    orders: [
      { id: 'enter', text: 'Enter a company', hint: 'The registrar at Occator Exchange asks 500 cr. Open Company, choose a name and it is ours.', go: 'company', at: 'occator', met: (g) => !!g.company },
      { id: 'vi', text: 'Get a ship that can fly a line', hint: 'Auntie Vi lies at Occator Exchange. Any old ship of ours that is a freighter or a fuel tender will do as well.', go: 'company', at: 'occator', met: (g) => !!g.oldShips?.some(hauls) },
      { id: 'line', text: 'Give her a line', hint: 'Open Company, then Lines. The first loop on the list is the one that pays best today.', go: 'lines', met: (g) => !!g.company?.lines.length },
      { id: 'payday', text: 'See her first cargo sold', hint: 'It goes into the company’s account. Skip ahead, or fly a job of our own in the meantime.', go: 'lines', met: (g) => !!g.company?.weeks.some((w) => (w.sold ?? 0) + (w.ring ?? 0) + (w.fares ?? 0) > 0) },
    ],
  },
  {
    n: 10,
    title: 'The lights stay on',
    where: 'A base of our own',
    card:
      'A mine is a hole with a purpose. A base is a hole with a kettle.\n\nWe cut a gallery off the shaft, hang mirrors outside for power and open a habitat. Six people move in. They’ll want food, clean air and something to do, and a ship of ours has to bring all three. I’ve put a kettle on the list. It counts as machinery.',
    orders: [
      { id: 'calls', text: 'Let a ship call at a base', hint: 'A loop with one of our bases as a stop. She brings what it needs and takes what it makes. The rock needs a shaft.', go: 'lines', met: (g) => !!g.company?.lines.some((l) => l.stops.some((s) => hasRoom(g.deeds.find((d) => d.site === s.at), 'shaft'))) },
      { id: 'sun', text: 'Open a sun field', hint: 'Order it from the Bases page, from anywhere. The parts come with the next ship that calls.', go: 'bases', met: (g) => g.deeds.some((d) => hasBay(d, 'sun', g.at) || hasBay(d, 'reactor', g.at)) },
      { id: 'habitat', text: 'Open a habitat', hint: 'It wants metals, air filters and food. Occator’s outfitter has all of it, and Highport sells food and filters for a third of his price.', go: 'bases', met: (g) => g.deeds.some((d) => hasBay(d, 'habitat', g.at)) },
      { id: 'fed', text: 'Keep them well for a month', hint: 'Food and filters have to last until the next ship. The Bases page says what is short.', go: 'bases', met: (g) => g.deeds.some((d) => !d.gallery?.short && d.gallery?.bays.some((b) => b.id === 'habitat' && b.ready !== undefined && b.ready + 30 * DAY <= g.at)) },
    ],
  },
  {
    n: 11,
    title: 'Made here',
    where: 'A base of our own',
    card:
      'Everything we’ve sold so far was lying about in the sky. I’d like to sell something we made.\n\nA plant needs light, hands and the right ore: iron for a smelter, basalt for a kiln, ice for a greenhouse or a still. I’ve designed a label. It says Made Here. Mirela asked where “here” is, so there’s a second label with a map.',
    orders: [
      { id: 'plant', text: 'Open a plant', hint: 'Look at what the rock gives, then choose. A workshop wants a smelter beside it, and electronics from Highport.', go: 'bases', met: (g) => g.deeds.some((d) => working(d, g.at).some((b) => bays[b.id].to)) },
      { id: 'made', text: 'Sell something we made', hint: 'What a plant makes goes home with the ship that calls there. Somebody on her loop has to want it: tiles sell near the Earth and not at Ceres.', go: 'lines', met: (g) => !!g.company?.made },
      { id: 'second', text: 'Put a second ship on a line', hint: 'Old freighters are sold in Mothball Row and on the Dust Roads. Two ships on one short run get in each other’s way.', go: 'lines', met: (g) => (g.company?.lines.length ?? 0) > 1 },
    ],
  },
  {
    n: 12,
    title: 'Two addresses',
    where: 'More than one rock',
    card:
      'People write home from our rock now. One of them complained about the tea, so it’s a real place.\n\nOne base is a mine with manners. Two can feed each other: ice in one becomes dinner in the other. Find the ore the first one hasn’t got, let a place grow until it deserves a name, and have the bank spell ours correctly.',
    orders: [
      { id: 'two', text: 'Open a gallery in a second rock', hint: 'Basalt makes tiles, ice makes food and propellant, and iron-nickel makes metal. A company wants all three.', go: 'bases', met: (g) => g.deeds.filter((d) => d.gallery?.bays.some((b) => b.ready !== undefined)).length > 1 },
      { id: 'town', text: 'Let twelve people live in one rock', hint: 'Two habitats and enough to eat. Then it is a town: give it a name, and ships that are not ours pay to dock.', go: 'bases', met: (g) => g.deeds.some((d) => isTown(d, g.at)) },
      { id: 'house', text: 'Be worth 80,000 cr', hint: 'The purse, the account, the ships, the bases and what is in store all count. It brings more lines and papers for more ships.', go: 'company', met: (g) => rankOf(g).n >= 2 },
      { id: 'hull', text: 'Build a ship of our own', hint: 'A slip, and then metals, machinery and electronics for the hull. It takes a big rock.', side: true, go: 'bases', met: (g) => !!g.oldShips?.some((s) => s.id.startsWith(OWN_HULL)) },
    ],
  },
  {
    n: 13,
    title: 'The Ring',
    where: 'Highport',
    card:
      'From our first berth you could see where the Ring stops. I’ve looked at that gap every time we came home.\n\nThe Accord will close it with metal, tiles, machines and food from the belt, as long as we made them ourselves. There are four stages. After the last one a person can walk round the world without going outside. I’ve picked out shoes. I know, Captain. It’s the thought.',
    orders: [
      { id: 'first', text: 'Bring the Ring its first pods', hint: 'Let a ship load “for the Ring” at a base, with Highport on her loop. Our own hold will do too.', go: 'lines', met: (g) => ringBook(g).pods > 0 },
      ...stages.map((stage, i) => ({ id: 'stage-' + (i + 1), text: i < stages.length - 1 ? 'Close ' + stage.name[0].toLowerCase() + stage.name.slice(1) : 'Set the last plate', hint: stage.word + ' The Company page shows what is still to come.', go: 'company' as const, met: (g: Game) => ringBook(g).stage > i })),
      { id: 'mogul', text: 'Be worth a million', hint: 'Nobody has to. It would look good on the letterhead.', side: true, go: 'company', met: (g) => rankOf(g).n >= 4 },
    ],
  },
];
