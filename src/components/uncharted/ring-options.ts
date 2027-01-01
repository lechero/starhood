import { fresh, rumoursAt } from '~/lib/uncharted/bar';
import { sellsParts } from '~/lib/uncharted/bases';
import { captainOf } from '~/lib/uncharted/captains';
import { listing } from '~/lib/uncharted/claims';
import { looking, stationNames } from '~/lib/uncharted/crew';
import { faces } from '~/lib/uncharted/faces';
import { ownPods, usedPods } from '~/lib/uncharted/goods';
import { berthFee, daysAboard } from '~/lib/uncharted/harbour';
import { postings } from '~/lib/uncharted/joint';
import { relayHold, relayOf, type Guest } from '~/lib/uncharted/lounge';
import { officeName, type StationOwner } from '~/lib/uncharted/owners';
import { detailOf, fillerOf, freightOf, propOf } from '~/lib/uncharted/port-kit';
import { WORN_HULL } from '~/lib/uncharted/port-step';
import { procurement } from '~/lib/uncharted/procurement';
import { findsAt } from '~/lib/uncharted/prospecting';
import { rumourTarget } from '~/lib/uncharted/destinations';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { LOUNGE, representative, type Door, type StationScene } from '~/lib/uncharted/stations';
import { chapterOf } from '~/lib/uncharted/story';
import { keepers, placeName, type Town } from '~/lib/uncharted/towns';
import { cr, daysOf, type Game, type Job } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { captainFace } from './captain-art';
import { counterAction, type JobTab } from './job-board';
import type { IconName } from './icons';
import type { Ui } from './play';
import { podSigns, type RingItem } from './PodArt';

// What each station of the fan has to offer, as pods for the ring, with the
// one figure that tells whether it is worth the walk. A key is the tab or the
// section it opens, so a pod and its counter can not drift apart.

/** The ship's own stations with a ring, and the ships in the same orbit. */
export const deskKeys = ['ship', 'crew', 'ledger', 'log', 'near'] as const;
export type DeskKey = (typeof deskKeys)[number];
export type RingKey = Door | DeskKey;
export const isDesk = (key: string | undefined): key is DeskKey => deskKeys.some((one) => one === key);

export interface RingPage {
  page: RingKey;
  title: string;
  /** Who is there, or how things stand. */
  sub: string;
  /** What the gold key in the middle says. */
  word: string;
  lamp: string;
  icon: IconName;
  items: RingItem[];
}

/** The Windfall over the Earth, as the home page shows her. */
export const shipPicture = '/windfall-home.webp';

const count = (n: number, one: string, many = one + 's') => n + ' ' + (n === 1 ? one : many);
const tonnes = (kg: number) => (Math.floor(kg / 100) / 10).toFixed(1);
/** A face large enough for a pod. */
const faceOf = (id: string) => (faces[id] ? [faces[id].card ?? faces[id].file] : []);
const percent = (game: Game) => Math.round((100 * game.hull) / sheet(game).hullPoints) + '%';
/** The load of a job as it stands on the quay, and crates for a job with people. */
const loadOf = (job?: Job) => (job?.goods ? freightOf(job.goods).small : propOf('crates').small);

interface Port {
  town: Town;
  station?: StationScene;
  owner: StationOwner;
  guests: readonly Guest[];
  fuel: number;
  /** Jobs on the board today. */
  offers: number;
}

const counters: Record<Door, (game: Game, port: Port) => RingItem[]> = {
  harbour(game, { town, fuel }) {
    const fee = game.call?.berthPaid ? 0 : berthFee(game, town.id), due = fee + Math.round(game.owed), { tankKg, provisionsDays } = sheet(game);
    return [
      { key: 'fees', label: 'Fees', note: due ? cr(due) : 'Paid', title: due ? 'Docking fees and wages · ' + cr(due) + ' due' : 'Docking fees and wages · Paid', icon: 'purse', lamp: '#ffd974', thing: freightOf('pgm').small, waits: !!fee },
      { key: 'fuel', label: 'Fuel', note: tonnes(fuel) + ' / ' + tonnes(tankKg) + ' t', title: 'Fuel · ' + tonnes(fuel) + ' of ' + tonnes(tankKg) + ' tonnes aboard', icon: 'fuel', lamp: '#ffb170', thing: freightOf('propellant').small },
      { key: 'stores', label: 'Stores', note: daysOf(Math.floor(daysAboard(game))), title: 'Provisions · ' + Math.floor(daysAboard(game)) + ' of ' + daysOf(provisionsDays), icon: 'provisions', lamp: '#8ff0b4', thing: freightOf('food').small },
      { key: 'status', label: 'Our ship', note: 'Hull ' + percent(game), title: 'Ship status · Hull ' + percent(game), icon: 'hull', lamp: '#edece8', scene: shipPicture },
    ];
  },
  exchange(game, { town }) {
    const own = town.wants.filter((goods) => ownPods(game, goods)), pods = own.reduce((n, goods) => n + ownPods(game, goods), 0);
    return [
      { key: 'buy', label: 'Buy', note: count(town.sells.length, 'good'), title: 'Buy cargo · ' + count(town.sells.length, 'good') + ' for sale', icon: 'pod', lamp: '#6bffc1', thing: freightOf(town.sells[0]).small },
      { key: 'sell', label: 'Sell', note: pods ? count(pods, 'pod') : 'None aboard', title: 'Sell cargo · ' + (pods ? count(pods, 'pod') + ' of ours they want' : 'Nothing of ours they want'), icon: 'purse', lamp: '#ffd974', thing: freightOf(own[0] ?? town.wants[0]).small, waits: !!pods },
      { key: 'prices', label: 'Prices', note: 'Every port', title: 'What every port pays', icon: 'ledger', lamp: '#d8d5cd', thing: propOf('notice-stand').small },
    ];
  },
  yard(game, { town }) {
    const fitted = Object.values(game.upgrades).reduce<number>((n, tier) => n + (tier ?? 0), 0);
    return [
      { key: 'repairs', label: 'Repairs', note: 'Hull ' + percent(game), title: 'Repairs · Hull ' + percent(game), icon: 'hull', lamp: '#ffb170', thing: detailOf('repairs').small, waits: game.hull < sheet(game).hullPoints * WORN_HULL },
      ...(town.yard > 0 ? [{ key: 'upgrades', label: 'Upgrades', note: fitted ? fitted + ' fitted' : 'None yet', title: 'Refits of the ship · ' + (fitted ? fitted + ' fitted' : 'None yet'), icon: 'yard', lamp: '#ffd974', thing: freightOf('machinery').small } as const] : []),
      ...(town.yard >= 2 ? [{ key: 'systems', label: 'Systems', note: 'Guns, decoys', title: 'Weapons, decoys and sensors', icon: 'raider', lamp: '#ff8b76', thing: freightOf('cells').small } as const] : []),
      { key: 'craft', label: 'Craft', note: game.craft.length + ' of ' + sheet(game).cradles, title: 'Shuttles and craft · ' + game.craft.length + ' of ' + sheet(game).cradles + ' cradles taken', icon: 'wren', lamp: '#d8d5cd', thing: detailOf('shackleton').small },
      ...(sellsParts(town.id) ? [{ key: 'parts', label: 'Parts', note: 'For bases', title: 'Parts for a base', icon: 'pod', lamp: '#8ff0b4', thing: freightOf('filters').small } as const] : []),
    ];
  },
  bar(game, { town }) {
    const heard = fresh(game, town.id).length, here = looking(game, town.id), known = rumoursAt(game, town.id).length;
    return [
      { key: 'rumours', label: 'Rumours', note: heard ? heard + ' new' : known ? 'All heard' : 'Quiet', title: 'Rumours · ' + (heard ? heard + ' we have not heard' : 'Nothing new'), icon: 'bar', lamp: '#ff8b76', thing: detailOf('mail').small, waits: !!heard && !game.call?.rounds },
      { key: 'hire', label: 'Hiring', note: here.length ? count(here.length, 'person', 'people') : 'Nobody', title: 'People looking for a berth · ' + here.length, icon: 'cabin', lamp: '#ffd974', faces: here.flatMap((one) => faceOf(one.id)), ...(here.length ? {} : { thing: propOf('walkers-a').small }) },
      { key: 'crew', label: 'Our crew', note: game.crew.length + ' of ' + sheet(game).bunks, title: 'Our crew · ' + game.crew.length + ' of ' + sheet(game).bunks + ' bunks', icon: 'crew', lamp: '#c3abff', faces: game.crew.flatMap((mate) => faceOf(mate.id)) },
    ];
  },
  jobs(game, { town, offers }) {
    const due = game.jobs.find((job) => counterAction(job, town.id)), out = runsOf(game).length;
    return [
      { key: 'postings', label: 'Postings', note: count(offers, 'job'), title: count(offers, 'job') + ' posted', icon: 'jobs', lamp: '#ffd974', thing: propOf('notice-stand').small },
      { key: 'hand', label: 'In hand', note: due ? (due.loaded ? 'Deliver' : 'Load') : game.jobs.length + ' of 3', title: 'Jobs in hand · ' + game.jobs.length + ' of 3' + (due ? ' · One to ' + (due.loaded ? 'hand over' : 'load') + ' here' : ''), icon: 'pod', lamp: '#6bffc1', thing: loadOf(due ?? game.jobs[0]), waits: !!due },
      { key: 'local', label: 'Local runs', note: out ? out + ' flying' : 'By shuttle', title: 'Local runs by shuttle' + (out ? ' · ' + out + ' flying' : ''), icon: 'wren', lamp: '#d8d5cd', thing: propOf('cart').small },
    ];
  },
  claims(game, { town }) {
    const sites = listing(game).length, finds = findsAt(game).length;
    return [
      { key: 'sites', label: 'Sites', note: sites ? sites + ' for sale' : 'None today', title: 'Claims for sale · ' + sites, icon: 'claim', lamp: '#d3a2ff', thing: freightOf('iron-nickel').small },
      { key: 'finds', label: 'Finds', note: finds ? finds + ' on file' : 'None yet', title: 'Rocks we found · ' + finds, icon: 'bench', lamp: '#8ff0b4', thing: detailOf('pallas-freehold').small },
      { key: 'deeds', label: 'Deeds', note: count(game.deeds.length, 'deed'), title: 'Our deeds · ' + game.deeds.length, icon: 'deed', lamp: '#ffd974', thing: detailOf('psyche-deep').small },
      { key: 'map', label: 'Map', note: town.worldName.replace(/^the /, ''), title: 'The map of the claims', icon: 'decks', lamp: '#d8d5cd', globe: town.world },
    ];
  },
  office(game, { town, owner }) {
    const { orders, trust } = procurement(game, town.id, owner), ready = orders.filter((order) => !order.hold).length;
    return [
      { key: 'orders', label: 'Orders', note: ready ? ready + ' we can fill' : count(orders.length, 'order'), title: 'Supply orders · ' + (ready ? ready + ' we can fill now' : orders.length), icon: 'pod', lamp: '#6bffc1', thing: propOf('pods').small, waits: !!ready },
      { key: 'leads', label: 'Trade leads', note: 'What to bring', title: 'Trade leads', icon: 'exchange', lamp: '#ffd974', thing: detailOf('mail').small },
      { key: 'trust', label: 'Standing', note: trust + ' trust', title: 'Our standing with ' + owner.name + ' · ' + trust + ' trust', icon: 'reputation', lamp: owner.ink },
    ];
  },
  lounge(game, { station, guests, town }) {
    const joint = station ? postings(game, station.key).length : 0;
    return [
      ...guests.map((guest): RingItem => {
        const { visitor } = guest, run = guest.withUs ? undefined : relayOf(game, guest);
        return {
          key: 'guest/' + visitor.id, label: visitor.ship, note: run ? 'Has a run' : undefined, title: 'Captain ' + visitor.name + ' of ' + visitor.ship + (run ? ' · Has a run to pass on' : ''),
          icon: 'lounge', lamp: visitor.paint, faces: [captainFace(visitor)], waits: !!run && !relayHold(game, run),
        };
      }),
      { key: 'joint', label: 'Joint work', note: count(joint, 'contract'), title: 'Joint contracts · ' + joint, icon: 'convoy', lamp: '#ffd974', thing: fillerOf(town.id === 'phobos-yard' ? 'works' : 'core').small },
    ];
  },
};

/** What is behind one door of the port. */
export function counterPage(game: Game, door: Door, port: Port): RingPage {
  const items = counters[door](game, port);
  if (door === 'lounge') return {
    page: door, title: LOUNGE, sub: port.guests.length ? count(port.guests.length, 'captain') + ' in port' : 'No other ship in port', word: 'Take a seat', lamp: podSigns.lounge[0], icon: 'lounge', items,
  };
  const keeper = keepers[port.town.keepers[door === 'office' ? representative(port.owner) : door] ?? 'agent'];
  // The two clerks are called by what they do.
  const clerk = keeper.id === 'agent' || keeper.id === 'broker';
  return {
    page: door, items, icon: door === 'office' ? 'reputation' : podSigns[door][1], lamp: door === 'office' ? port.owner.ink : podSigns[door][0],
    title: door === 'office' ? officeName(port.owner) : placeName(port.town, door),
    sub: door === 'office' ? port.owner.name : clerk ? keeper.name : keeper.name + ' · ' + keeper.role,
    word: 'Step in',
  };
}

interface Aboard {
  /** Work is found at a port or beside another ship. */
  work: boolean;
  /** Claims, rocks and bases. */
  belt: boolean;
  /** The ships in this orbit. */
  ships: readonly string[];
  /** Who of them waits for an answer. */
  calling?: string;
}

const desks: Record<DeskKey, (game: Game, aboard: Aboard) => RingPage> = {
  ship(game) {
    const { pods, cradles } = sheet(game), fitted = Object.values(game.upgrades).reduce<number>((n, tier) => n + (tier ?? 0), 0);
    return {
      page: 'ship', title: game.name, sub: 'Hull ' + percent(game) + ' · ' + count(game.crew.length, 'hand'), word: 'Ship status', lamp: '#edece8', icon: 'hull',
      items: [
        { key: 'ship/status', label: 'Status', note: 'Hull ' + percent(game), title: 'Ship status · Hull ' + percent(game), icon: 'hull', lamp: '#edece8', scene: shipPicture },
        { key: 'ship/refits', label: 'Refits', note: fitted ? fitted + ' fitted' : 'As built', title: 'Refits · ' + (fitted ? fitted + ' fitted' : 'As she was built'), icon: 'yard', lamp: '#ffb170', thing: freightOf('machinery').small },
        { key: 'ship/craft', label: 'Craft', note: game.craft.length + ' of ' + cradles, title: 'Shuttles and craft · ' + game.craft.length + ' of ' + cradles + ' cradles', icon: 'wren', lamp: '#d8d5cd', thing: detailOf('shackleton').small },
        { key: 'ship/bench', label: 'Bench', note: game.bench.queue.length ? game.bench.queue.length + ' in work' : 'Idle', title: 'Bench fabricator', icon: 'bench', lamp: '#ffd974', thing: detailOf('repairs').small },
        { key: 'ship/hold', label: 'Hold', note: usedPods(game) + ' of ' + pods, title: 'In the hold · ' + usedPods(game) + ' of ' + pods + ' pods', icon: 'pod', lamp: '#6bffc1', thing: loadOf(game.jobs.find((job) => job.loaded)) },
      ],
    };
  },
  crew(game) {
    return {
      page: 'crew', title: 'The crew', sub: game.crew.length + ' of ' + sheet(game).bunks + ' bunks', word: 'Crew board', lamp: '#c3abff', icon: 'crew',
      items: game.crew.map((mate) => ({
        key: 'crew/' + mate.id, label: mate.name.split(' ')[0], note: stationNames[mate.station], title: mate.name + ' · ' + stationNames[mate.station], icon: 'crew', lamp: '#c3abff',
        faces: faceOf(mate.id),
      })),
    };
  },
  ledger(game, { work, belt }) {
    return {
      page: 'ledger', title: cr(game.purse), sub: game.owed >= 1 ? 'We owe the crew ' + cr(Math.round(game.owed)) : 'Nothing owed', word: 'Open the ledger', lamp: '#ffe08a', icon: 'purse',
      items: [
        { key: 'ledger/', label: 'Ledger', note: 'In and out', title: 'The ledger: what came in and what went out', icon: 'ledger', lamp: '#ffe08a', thing: freightOf('pgm').small },
        { key: 'jobs/', label: 'Jobs', note: game.jobs.length + ' of 3', title: 'Jobs in hand · ' + game.jobs.length + ' of 3', icon: 'jobs', lamp: '#ffd277', thing: loadOf(game.jobs[0]) },
        ...(work ? [{ key: 'earn/', label: 'Earn', note: runsOf(game).length ? runsOf(game).length + ' out' : 'Local work', title: 'Work that pays today', icon: 'wren', lamp: '#87f0c4', thing: propOf('cart').small } as const] : []),
        ...(belt ? [{ key: 'belt/', label: 'Claims', note: game.deeds.length ? count(game.deeds.length, 'deed') : 'Survey', title: 'Claims, rocks and bases', icon: 'claim', lamp: '#d3a2ff', thing: detailOf('psyche-deep').small } as const] : []),
      ],
    };
  },
  log(game) {
    const chapter = chapterOf(game), heard = game.rumours.filter((lead) => rumourTarget(lead, game.at)).length;
    return {
      page: 'log', title: chapter ? 'Chapter ' + chapter.n : 'Our own account', sub: chapter?.title ?? 'The flight is our own', word: chapter ? 'Our orders' : 'Open the log', lamp: '#ffb994', icon: 'story',
      items: [
        ...(chapter ? [{ key: 'log/orders', label: 'Orders', note: 'Chapter ' + chapter.n, title: 'Orders of chapter ' + chapter.n + ' · ' + chapter.title, icon: 'story', lamp: '#ffb994', thing: detailOf('mail').small } as const] : []),
        ...(heard ? [{ key: 'log/heard', label: 'Heard', note: count(heard, 'report'), title: 'Heard on the way · ' + count(heard, 'report'), icon: 'echo', lamp: '#d3a2ff', thing: detailOf('pallas-freehold').small } as const] : []),
        { key: 'log/log', label: 'Ship’s log', note: count(game.log.length, 'entry', 'entries'), title: 'The ship’s log', icon: 'ledger', lamp: '#d8d5cd', thing: propOf('notice-stand').small },
      ],
    };
  },
  near(_, { ships, calling }) {
    return {
      page: 'near', title: 'Nearby', sub: ships.length ? count(ships.length, 'ship') + ' in this orbit' : 'No other ship in this orbit', word: 'See them all', lamp: '#ddd9d2', icon: 'convoy',
      items: ships.flatMap((to): RingItem[] => {
        const captain = captainOf(to);
        return captain ? [{
          key: 'near/' + to, label: captain.ship.name, note: calling === to ? 'Calling' : undefined, title: captain.ship.name + ' · Captain ' + captain.name + (calling === to ? ' is calling' : ''),
          icon: 'wren', lamp: '#ddd9d2', faces: [captain.portrait], waits: calling === to,
        }] : [];
      }),
    };
  },
};

/** The counter opens at what the pod stood for: a captain in the lounge, a tab of the job board, or a tab or section by its name. */
export function atPart(ui: Ui, door: Door, part?: string) {
  if (!part) return;
  ui.setPart(part);
  if (door === 'lounge' && part.startsWith('guest/')) ui.setGuest(part.slice(6));
  if (door === 'jobs') ui.setJobView(part as JobTab);
}

/** What one of the ship's own stations has to show. */
export const deskPage = (game: Game, key: DeskKey, aboard: Aboard): RingPage => desks[key](game, aboard);
