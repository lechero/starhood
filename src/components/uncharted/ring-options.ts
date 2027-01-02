import { fresh, rumoursAt } from '~/lib/uncharted/bar';
import { sellsParts } from '~/lib/uncharted/bases';
import { metalKg } from '~/lib/uncharted/bench';
import { askHere } from '~/lib/uncharted/fab-bench';
import { engineWord, roundsWord } from '~/lib/uncharted/engine-desk';
import { humCard } from '~/lib/uncharted/hum';
import { captainOf } from '~/lib/uncharted/captains';
import { alerts, COMPANY_TOWN } from '~/lib/uncharted/company';
import { companyShown, pressing } from '~/lib/uncharted/company-views';
import { listing } from '~/lib/uncharted/claims';
import { isMoonTown } from '~/lib/uncharted/moon-office';
import { looking, stationNames } from '~/lib/uncharted/crew';
import { cutOut, faces, pipPortrait } from '~/lib/uncharted/faces';
import { ownPods, usedPods } from '~/lib/uncharted/goods';
import { berthFee, daysAboard } from '~/lib/uncharted/harbour';
import { forHere } from '~/lib/uncharted/jobs';
import { postings } from '~/lib/uncharted/joint';
import { relayHold, relayOf, type Guest } from '~/lib/uncharted/lounge';
import { warnings } from '~/lib/uncharted/outposts';
import { officeName, type StationOwner } from '~/lib/uncharted/owners';
import { detailOf, fillerOf, freightOf, propOf } from '~/lib/uncharted/port-kit';
import { WORN_HULL } from '~/lib/uncharted/port-step';
import { procurement } from '~/lib/uncharted/procurement';
import { findsAt } from '~/lib/uncharted/prospecting';
import { rumourTarget } from '~/lib/uncharted/destinations';
import { deskNames, pagesOf, roomAt, seatIds, holed, speakerAt, type DeskId, type PageId } from '~/lib/uncharted/ship-desks';
import { runsOf } from '~/lib/uncharted/shuttle-roster';
import { LOUNGE, representative, type Door, type StationScene } from '~/lib/uncharted/stations';
import { chapterOf } from '~/lib/uncharted/story';
import { keepers, placeName, type Town } from '~/lib/uncharted/towns';
import { cr, daysOf, type Game, type Job } from '~/lib/uncharted/types';
import { lines, sheet, tierOf, type Dept } from '~/lib/uncharted/upgrades';
import { captainFace } from './captain-art';
import { counterAction, type JobTab } from './job-board';
import type { IconName } from './icons';
import type { Ui } from './play';
import { podSigns, type RingItem } from './PodArt';
import { tank, tonnes } from '~/lib/uncharted/readings';

// What each station of the fan has to offer, as pods for the ring, with the
// one figure that tells whether it is worth the walk. A key is the tab or the
// section it opens, so a pod and its counter can not drift apart.

/** The crew's desks, and the ships in the same orbit. The company has no ring of its own: it is a pod of Operations. */
export type DeskKey = Exclude<DeskId, 'company'>;
export type RingKey = Door | DeskKey;
export const isDesk = (key: string | undefined): key is DeskKey => key !== undefined && key !== 'company' && Object.hasOwn(pagesOf, key);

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
      { key: 'fuel', label: 'Fuel', note: tank(fuel, tankKg), title: 'Fuel · ' + tonnes(fuel, 'down') + ' of ' + tonnes(tankKg) + ' aboard', icon: 'fuel', lamp: '#ffb170', thing: freightOf('propellant').small },
      { key: 'stores', label: 'Stores', note: daysOf(Math.floor(daysAboard(game))), title: 'Provisions · ' + Math.floor(daysAboard(game)) + ' of ' + daysOf(provisionsDays), icon: 'provisions', lamp: '#8ff0b4', thing: freightOf('food').small },
      { key: 'status', label: 'Our ship', note: 'Hull ' + percent(game), title: 'Ship status · Hull ' + percent(game), icon: 'hull', lamp: '#edece8', scene: shipPicture },
    ];
  },
  exchange(game, { town }) {
    const own = town.wants.filter((goods) => ownPods(game, goods)), pods = own.reduce((n, goods) => n + ownPods(game, goods), 0);
    return [
      { key: 'buy', label: 'Buy', note: count(town.sells.length, 'good'), title: 'Buy cargo · ' + count(town.sells.length, 'good') + ' for sale', icon: 'pod', lamp: '#6bffc1', thing: freightOf(town.sells[0]).small },
      { key: 'sell', label: 'Sell', note: pods ? count(pods, 'pod') : 'None aboard', title: 'Sell cargo · ' + (pods ? count(pods, 'pod') + ' of ours they want' : 'Nothing of ours they want'), icon: 'purse', lamp: '#ffd974', thing: freightOf(own[0] ?? town.wants[0]).small, waits: !!pods },
      { key: 'runs', label: 'Runs', note: 'Port by port', title: 'Runs with our own cargo · What each port in reach would leave us', icon: 'route', lamp: '#ffb170', thing: propOf('pods').small },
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
    // A port by a moon keeps its own moons and nothing else: no rock is filed there, and there is no belt to map.
    if (isMoonTown(town.id)) return [
      { key: 'sites', label: 'Ground', note: sites ? sites + ' to let' : 'None left', title: 'Ground on the moons here · ' + sites, icon: 'claim', lamp: '#d3a2ff', globe: town.world },
      { key: 'deeds', label: 'Deeds', note: count(game.deeds.length, 'deed'), title: 'Our deeds · ' + game.deeds.length, icon: 'deed', lamp: '#ffd974', thing: detailOf('psyche-deep').small },
    ];
    return [
      { key: 'sites', label: 'Sites', note: sites ? sites + ' for sale' : 'None today', title: 'Claims for sale · ' + sites, icon: 'claim', lamp: '#d3a2ff', thing: freightOf('iron-nickel').small },
      { key: 'finds', label: 'Finds', note: finds ? finds + ' on file' : 'None yet', title: 'Rocks we found · ' + finds, icon: 'bench', lamp: '#8ff0b4', thing: detailOf('pallas-freehold').small },
      { key: 'deeds', label: 'Deeds', note: count(game.deeds.length, 'deed'), title: 'Our deeds · ' + game.deeds.length, icon: 'deed', lamp: '#ffd974', thing: detailOf('psyche-deep').small },
      { key: 'map', label: 'Map', note: town.worldName.replace(/^the /, ''), title: 'The map of the claims', icon: 'decks', lamp: '#d8d5cd', globe: town.world },
      ...(town.id === COMPANY_TOWN && !game.company ? [{ key: 'register', label: 'Register', note: 'A company', title: 'Enter a company of our own', icon: 'company', lamp: '#ffdc89', thing: detailOf('mail').small } as const] : []),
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
    page: door, title: LOUNGE, sub: port.guests.length ? count(port.guests.length, 'captain') + ' in port' : 'No other ship in port', word: 'Step in', lamp: podSigns.lounge[0], icon: 'lounge', items,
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

/** What only the deck knows of her. */
export interface Aboard {
  fuel: number;
  /** The world on the other end of a course under way. */
  bound?: string;
  /** She can be taken in hand now. */
  stick: boolean;
  /** Work is found at a port or beside another ship, or waits at the next one. */
  work: boolean;
  /** Claims, rocks and bases. */
  belt: boolean;
  /** The ships in this orbit. */
  ships: readonly string[];
  /** Who of them waits for an answer. */
  calling?: string;
}

// A pod of a desk is called by its page and the section on it: `hold/craft`.
// Two of the helm's and one of the engineer's are orders in place of a page.
export const orders = { course: 'go/course', stick: 'go/stick', aft: 'go/aft' } as const;

/** Whoever has the desk, and the refits of the department at the foot of the page. */
function officer(game: Game, page: PageId): RingItem {
  const who = speakerAt(game, page);
  return {
    key: page + '/watch', label: who.id ? who.name.split(' ')[0] : 'Nobody', note: who.skill ? 'Skill ' + who.skill : 'Empty desk', title: who.id ? 'What ' + who.name + ' brings to the ship' : 'Nobody has this desk',
    icon: 'crew', lamp: '#d9c8ff', faces: who.id ? [cutOut(who.id, true)] : [],
  };
}
function refits(game: Game, page: PageId, dept: Dept): RingItem {
  const n = Object.values(lines).reduce((sum, line) => sum + (line.dept === dept ? tierOf(game, line.id) : 0), 0);
  return { key: page + '/refits', label: 'Refits', note: n ? n + ' fitted' : 'As built', title: 'Refits for ' + dept + ' · ' + (n ? n + ' fitted' : 'As she was built'), icon: 'yard', lamp: '#ffb170', thing: freightOf('machinery').small };
}

/** A captain in port asks for a part, and has no answer yet. */
const asked = (game: Game) => !game.fab?.ask && !!askHere(game);
const benchNote = (game: Game) => (asked(game) ? 'Somebody asks' : game.bench.queue.length ? game.bench.queue.length + ' in work' : 'Free');
const pods: Record<DeskKey, (game: Game, aboard: Aboard) => RingItem[]> = {
  helm: (game, { fuel, bound, stick }) => [
    { key: orders.course, label: bound ? 'Our course' : 'Plot a course', note: bound ? 'Under way' : 'Every port', title: bound ? 'See our course' : 'Plot a course', icon: 'route', lamp: '#87f0c4', ...(bound ? { globe: bound } : { faces: [pipPortrait] }) },
    { key: orders.stick, label: 'Take the helm', note: 'By hand', title: stick ? 'Take the helm and fly her by hand · H' : 'The helm is not free at this moment', icon: 'wheel', lamp: '#ffd98a', scene: roomAt('helm'), off: !stick },
    { key: 'helm/fuel', label: 'Fuel', note: tank(fuel, sheet(game).tankKg), title: 'Fuel, the drive and our mass · ' + tonnes(fuel, 'down') + ' of ' + tonnes(sheet(game).tankKg), icon: 'fuel', lamp: '#ffb170', thing: freightOf('propellant').small, waits: fuel < 0.25 * sheet(game).tankKg },
    officer(game, 'helm'), refits(game, 'helm', 'Helm'),
  ],
  tactical: (game) => [
    { key: 'tactical/hull', label: 'Hull', note: percent(game), title: 'Hull · ' + percent(game), icon: 'hull', lamp: '#edece8', scene: shipPicture, waits: holed(game) },
    { key: 'tactical/fight', label: 'Arms', note: count(game.bench.belts, 'pack'), title: 'In a fight · ' + count(game.bench.belts, 'ammo pack') + ', ' + count(game.bench.decoys, 'decoy'), icon: 'rounds', lamp: '#ff8b76', thing: freightOf('cells').small },
    { key: 'tactical/heat', label: 'Our heat', note: game.quiet ? 'Quiet' : 'Normal', title: 'How far off a stranger sees us' + (game.quiet ? ' · Running quiet' : ''), icon: 'unseen', lamp: '#ffa48e', scene: roomAt('tactical') },
    officer(game, 'tactical'), refits(game, 'tactical', 'Tactical'),
  ],
  engineer: (game) => [
    { key: orders.aft, label: 'Engine room', note: engineWord(game), title: 'Go aft to the engine room · ' + roundsWord(game), icon: 'engine', lamp: '#ffc79a', scene: roomAt('ship'), waits: !!humCard(game) },
    { key: 'ship/status', label: 'Our ship', note: 'Hull ' + percent(game), title: 'Ship status · Hull ' + percent(game), icon: 'hull', lamp: '#edece8', scene: shipPicture, waits: holed(game) },
    { key: 'bench/bunker', label: 'Bunker', note: Math.round(metalKg(game)) + ' kg metal', title: 'The bunker · ' + Math.round(metalKg(game)) + ' kg of metal', icon: 'metal', lamp: '#d8d5cd', thing: freightOf('iron-nickel').small },
    { key: 'bench/bench', label: 'Bench', note: benchNote(game), title: 'The bench · ' + benchNote(game), icon: 'bench', lamp: '#ffd974', thing: detailOf('repairs').small, waits: asked(game) },
    officer(game, 'ship'), refits(game, 'bench', 'Engineering'),
  ],
  operations(game, { work, belt }) {
    const { pods: room, cradles } = sheet(game), here = forHere(game).length, out = runsOf(game).length, calls = alerts(game), c = game.company;
    const firm = companyShown(game);
    return [
      { key: 'ledger/', label: 'Purse', note: cr(game.purse), title: 'The purse · ' + cr(game.purse), icon: 'purse', lamp: '#ffe08a', thing: freightOf('pgm').small },
      { key: 'jobs/', label: 'Jobs', note: here ? here + ' to hand over' : game.jobs.length + ' of 3', title: 'Jobs in hand · ' + game.jobs.length + ' of 3' + (here ? ' · ' + here + ' to hand over here' : ''), icon: 'jobs', lamp: '#ffd277', thing: loadOf(game.jobs[0]), waits: here > 0 },
      { key: 'hold/hold', label: 'Hold', note: usedPods(game) + ' of ' + room, title: 'In the hold · ' + usedPods(game) + ' of ' + room + ' pods', icon: 'pod', lamp: '#6bffc1', thing: propOf('pods').small },
      ...(work ? [{ key: 'earn/', label: 'Shuttles', note: out ? out + ' out' : 'Local work', title: 'Shuttle runs' + (out ? ' · ' + out + ' out' : ''), icon: 'wren', lamp: '#87f0c4', thing: propOf('cart').small } as const] : []),
      // With a company the cradles give up their place: eight pods are one turn of the ring, and they are on the page of the hold.
      ...(firm ? [{
        key: 'company/', label: 'Company', note: !c ? 'Not yet' : calls.length ? count(calls.length, 'call') : cr(c.account), icon: 'company', lamp: '#ffdc89', scene: roomAt('company'), waits: pressing(calls).length > 0,
        title: !c ? 'A company of our own' : c.name + ' · ' + cr(c.account) + ' in the account' + (calls.length ? ' · ' + count(calls.length, 'thing') + ' to look at' : ''),
      } as const] : [{ key: 'hold/craft', label: 'Cradles', note: game.craft.length + ' of ' + cradles, title: 'Cradles · ' + game.craft.length + ' of ' + cradles + ' taken', icon: 'cradle', lamp: '#d8d5cd', thing: detailOf('shackleton').small } as const]),
      ...(belt ? [{ key: 'belt/', label: 'Belt', note: game.deeds.length ? count(game.deeds.length, 'claim') : 'Survey', title: 'Claims, rocks and bases' + (warnings(game).length ? ' · Jumpers are on their way' : ''), icon: 'claim', lamp: '#d3a2ff', thing: detailOf('psyche-deep').small, waits: warnings(game).length > 0 } as const] : []),
      officer(game, 'hold'), refits(game, 'hold', 'Operations'),
    ];
  },
  crew(game) {
    const chapter = chapterOf(game), heard = game.rumours.filter((lead) => rumourTarget(lead, game.at)).length;
    return [
      { key: 'log/', label: 'Story', note: chapter ? 'Chapter ' + chapter.n : 'Our own', title: chapter ? 'Chapter ' + chapter.n + ' · ' + chapter.title : 'The flight is our own', icon: 'story', lamp: '#ffb994', thing: detailOf('mail').small },
      { key: 'news/' + (heard ? 'heard' : 'log'), label: 'News', note: heard ? count(heard, 'lead') : 'Ship’s log', title: 'What we heard, and the ship’s log' + (heard ? ' · ' + count(heard, 'lead') : ''), icon: 'news', lamp: '#d8d5cd', thing: propOf('notice-stand').small },
      ...game.crew.map((mate): RingItem => ({
        key: 'crew/' + mate.id, label: mate.name.split(' ')[0], note: stationNames[mate.station], title: mate.name + ' · ' + stationNames[mate.station], icon: 'crew', lamp: '#c3abff', bare: true, faces: [cutOut(mate.id, true)],
      })),
    ];
  },
  near: (_, { ships, calling }) => ships.flatMap((to): RingItem[] => {
    const captain = captainOf(to);
    return captain ? [{
      key: 'near/' + to, label: captain.ship.name, note: calling === to ? 'Calling' : undefined, title: captain.ship.name + ' · Captain ' + captain.name + (calling === to ? ' is calling' : ''),
      icon: 'wren', lamp: '#ddd9d2', faces: [captain.portrait], waits: calling === to,
    }] : [];
  }),
};
/** The light of each desk and its sign, as on the fan. */
export const deskSigns: Record<DeskKey, readonly [lamp: string, icon: IconName]> = {
  helm: ['#ffd98a', 'wheel'], tactical: ['#ffa48e', 'shield'], engineer: ['#ffb170', 'bench'], operations: ['#ffe08a', 'purse'], crew: ['#d9c8ff', 'crew'], near: ['#ddd9d2', 'convoy'],
};
/** The desks beside each other on the fan. Pip's between them has the ring of the destinations. */
export const deskRow = seatIds.filter((seat) => seat !== 'navigation');

/** The counter opens at what the pod stood for: a captain in the lounge, a tab of the job board, or a tab or section by its name. */
export function atPart(ui: Ui, door: Door, part?: string) {
  if (!part) return;
  ui.setPart(part);
  if (door === 'lounge' && part.startsWith('guest/')) ui.setGuest(part.slice(6));
  if (door === 'jobs') ui.setJobView(part as JobTab);
}

/** What one of the crew's desks has to show. */
export function deskPage(game: Game, key: DeskKey, aboard: Aboard): RingPage {
  const [lamp, icon] = deskSigns[key], who = speakerAt(game, pagesOf[key][0]);
  return {
    page: key, title: deskNames[key], lamp, icon, items: pods[key](game, aboard),
    sub: key === 'near' ? (aboard.ships.length ? count(aboard.ships.length, 'ship') + ' in this orbit' : 'No other ship in this orbit')
      : key === 'crew' ? game.crew.length + ' of ' + sheet(game).bunks + ' bunks' : who.name,
    word: key === 'near' ? 'See them all' : 'Step in',
  };
}
