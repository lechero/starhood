import { callers, captainOf, type Captain } from './captains';
import { fares } from './fares';
import { commonWants, goodsNames, listPrice } from './goods';
import { WINDOW_DAYS } from './jobs';
import { jointJob } from './partners';
import { duty, homePort } from './shipboard';
import { wren } from './ship';
import { stationNamed, townAt, visitorOf, visitsAt, type Visit } from './visitors';
import { stations, type StationScene } from './stations';
import { towns } from './towns';
import { DAY, dayOf, HOUR, fareIds, pick, roll, type FareId, type Game, type GoodsId, type TownId } from './types';

// Lifts: work between the other stations and ships of one orbit. A port has
// its own two runs a day (`shuttle.ts`). These come from everybody else, who
// has people or pods that must cross and no boat to take them. They are
// posted afresh with every supply run, the same for the same save, and a lot
// too big for one boat is flown in parts.

/** One end of a run: a station, a ship in her own orbit, or a ship docked at a station. */
export interface End {
  /** Who it is: a chart key, or the id of a docked captain. */
  key: string;
  name: string;
  /** Where the boat goes: a chart key. */
  at: string;
}
export interface Lift {
  id: string;
  town: TownId;
  from: End;
  to: End;
  /** Who asks and pays: one of the two ends. */
  client: string;
  /** What they lack, in two words, and in a sentence. */
  lack: string;
  why: string;
  party?: FareId;
  goods?: GoodsId;
  /** What one flight carries. */
  heads: number;
  pods: number;
  /** How many flights the whole lot takes. */
  flights: number;
  /** What one flight pays, before fuel. */
  pay: number;
  /** Hours for the round trip of a Wren with nobody but the watch at the stick. */
  hours: number;
  /** The voyage second at which the offer ends. */
  by: number;
  /** A rush call: the second it came in. It pays double, and is gone in a few hours. */
  rush?: number;
}

export const liftPeriod = (at: number) => Math.floor(dayOf(at) / WINDOW_DAYS);

type Lack = readonly [short: string, why: string];
/** What a ship in orbit cannot move herself, and why not. By her trade. */
const lacks: Record<Captain['bridge'], { people: Lack; pods: Lack }> = {
  command: { people: ['Boats out', 'Both of her launches are on patrol.'], pods: ['No clamps', 'Her launches carry people. They have no clamps for a pod.'] },
  citadel: { people: ['No seats', 'Her boats carry guns where the seats were.'], pods: ['No clamps', 'Her boats are armed, and the cargo clamps are gone.'] },
  cruiser: { people: ['Boat in parts', 'Her launch lies in parts on the deck.'], pods: ['No clamps', 'Her launch was never built to carry a pod.'] },
  watch: { people: ['Boat on watch', 'She has one launch, and it is on watch.'], pods: ['No hold', 'She is all sensors. There is no hold.'] },
  tender: { people: ['No seats', 'Her boats are tankers. Nobody rides in a tank.'], pods: ['Tanks only', 'Her clamps fit tanks and nothing else.'] },
  mining: { people: ['One seat', 'Her cutters seat one pilot and a drill.'], pods: ['Boats out', 'Every cutter she has is out on the rock.'] },
  scout: { people: ['Two seats', 'Her boat seats two, and both of them fly it.'], pods: ['No hold', 'She has a locker where other ships have a hold.'] },
  research: { people: ['No seats', 'Her boat is full of instruments up to the hatch.'], pods: ['No clamps', 'Her boat carries instruments. It has no clamps for a pod.'] },
  garden: { people: ['Boat full', 'Her one boat is full of seedlings.'], pods: ['No clamps', 'Her one boat has no clamps.'] },
  trawler: { people: ['No seats', 'Her boats haul ice. Nobody put seats in them.'], pods: ['Boats full', 'Her boats are loaded with ice until the next supply run.'] },
  skimmer: { people: ['No seats', 'She has one deck, and her crew fills it.'], pods: ['No racks', 'She was built light. There are no racks.'] },
  kiln: { people: ['Boat grounded', 'Her boat waits for a new heat shield.'], pods: ['Arm down', 'Her loading arm is down for repairs.'] },
  quarry: { people: ['One seat', 'Her tugs have a seat for the pilot and no more.'], pods: ['Tugs out', 'All of her tugs are on the ore run.'] },
  separator: { people: ['Boat grounded', 'Her boat is in the shop.'], pods: ['Boat too small', 'Her boat is too small for a pod.'] },
  salvage: { people: ['No cabin', 'Her boat has a claw and no cabin.'], pods: ['Claw only', 'Her claw would crush a pod.'] },
  slip: { people: ['Tugs only', 'Her tugs push hulls. They carry nobody.'], pods: ['Tugs only', 'Her tugs push hulls. They have no clamps.'] },
};
/** The same for the ships at the berths: small ones, and none of them with a boat to spare. */
const visitorLacks: Record<Visit['berth'], { people: Lack; pods: Lack }> = {
  trader: { people: ['No cabins', 'She is all hold. There is no cabin for anybody.'], pods: ['No boat', 'She has no boat of her own, and the crane only reaches the dock.'] },
  lighter: { people: ['No cabins', 'She carries freight. There is no cabin for anybody.'], pods: ['No boat', 'She is a row of racks with an engine behind it. There is no boat.'] },
  courier: { people: ['No boat', 'She was built to be fast, and her boat was the first thing to go.'], pods: ['No boat', 'She was built to be fast, and her boat was the first thing to go.'] },
  cutter: { people: ['Boat on watch', 'Her boat is on watch outside the harbour.'], pods: ['No clamps', 'Her boat has a gun where the clamps would be.'] },
};
const ferries: readonly Lack[] = [
  ['Ferry full', 'The ferry round the ring is full for days.'],
  ['Launch broken', 'The station’s launch is in the yard.'],
  ['No ferry', 'The ferry does not call here this week.'],
];
const barges: readonly Lack[] = [
  ['Barge booked', 'The cargo barge is booked for days.'],
  ['Barge too late', 'The next barge comes too late for this.'],
  ['No barge', 'No barge calls at a pier this small.'],
];

/** Who steps aboard for each kind of station, where the fares of the port do not fit. */
const crews: Partial<Record<StationScene['role'], FareId>> = {
  Shipyard: 'engineers', Drydock: 'engineers', 'Industrial yard': 'engineers', Observatory: 'survey', 'Mining port': 'miners',
};

const stationEnd = (s: StationScene): End => ({ key: s.key, name: s.name, at: s.key });
const shipEnd = (c: Captain): End => ({ key: c.to, name: c.ship.name, at: c.to });
const visitEnd = ({ visitor, station }: Visit): End => ({ key: visitor.id, name: visitor.ship, at: station });

/** How far a boat flies between two ends, as hours on top of the shortest hop. Eight berths lie round the ring, and some stations on a wider one. */
function farther(seed: readonly (string | number)[], a: End, b: End) {
  const berth = (end: End) => {
    const slot = /^station\/.+\/(\d+)$/.exec(end.at)?.[1];
    return slot === undefined ? undefined : Number(slot);
  };
  const [p, q] = [berth(a), berth(b)];
  const outer = [p, q].filter((slot) => slot !== undefined && slot >= 8).length;
  const round = p === undefined || q === undefined || outer ? 4 * roll(...seed, 'round') : Math.min(Math.abs(p - q), 8 - Math.abs(p - q));
  return 0.12 * round + 0.15 * outer;
}

/** How many a port posts with each supply run: the more traffic, the more is left standing. */
export const liftsPosted = (town: TownId) => {
  const ships = callers.filter((c) => homePort(c) === town).length;
  return ships >= 8 ? 6 : ships >= 4 ? 5 : 4;
};
type Sort = 'ships' | 'visitor' | 'stations' | 'ship';
const order: readonly Sort[] = ['ships', 'visitor', 'stations', 'ship', 'visitor', 'stations'];
/** Where no ship is at home, as at the far ports: the stations, and whoever has docked. */
const bare: readonly Sort[] = ['stations', 'visitor', 'stations', 'stations'];

/** The docked ships with something to move: in port when the work is posted, and for a day and a half at least. */
function docked(game: Game, town: TownId, since: number) {
  const away = new Set([...(jointJob(game)?.joint?.partners ?? []), ...(game.moored?.ships ?? [])].map((ship) => ship.id));
  return stations.filter((s) => s.town === town).flatMap((s) => visitsAt(s.key, since))
    .filter((v) => v.until > since + 1.5 * DAY && !away.has(v.visitor.id));
}

function makeLift(game: Game, town: TownId, period: number, n: number, earlier: readonly Lift[]): Lift | undefined {
  const id = ['lift', town, period, n].join('/');
  const seed = [game.seed, id] as const;
  const since = period * WINDOW_DAYS * DAY, end = since + WINDOW_DAYS * DAY;
  const fleet = callers.filter((c) => homePort(c) === town);
  const piers = stations.filter((s) => s.town === town);
  const sort = (fleet.length ? order : bare)[n];
  const people = roll(...seed, 'people') < 0.5;
  /** Towards the client, or away from them. */
  const inbound = roll(...seed, 'way') < 0.5;
  const pier = (not?: string) => pick(piers.filter((s) => s.key !== not), ...seed, 'pier');
  let client: End, other: End, lack: Lack, party: FareId | undefined, load: GoodsId | undefined, by = end;
  const homeFares = fareIds.filter((fare) => fares[fare].found.includes(town));

  if (sort === 'ships' || sort === 'ship') {
    if (!fleet.length || (sort === 'ships' && fleet.length < 2)) return;
    const captain = pick(fleet, ...seed, 'ship');
    const { stock, wants } = duty(captain);
    client = shipEnd(captain);
    lack = lacks[captain.bridge][people ? 'people' : 'pods'];
    const mate = sort === 'ships' ? pick(fleet.filter((c) => c !== captain), ...seed, 'mate') : undefined;
    other = mate ? shipEnd(mate) : stationEnd(pier());
    party = people ? duty(captain).work.map((w) => w[4]).find(Boolean) ?? pick(homeFares, ...seed, 'party') : undefined;
    // What she sells goes out, and what she is short of comes in.
    load = people ? undefined : pick(inbound ? wants : stock, ...seed, 'goods')[0];
  } else if (sort === 'visitor') {
    const guests = docked(game, town, since);
    if (!guests.length) return;
    const visit = pick(guests, ...seed, 'guest');
    client = visitEnd(visit);
    lack = visitorLacks[visit.berth][people ? 'people' : 'pods'];
    other = fleet.length && roll(...seed, 'mate') < 0.4 ? shipEnd(pick(fleet, ...seed, 'mate')) : stationEnd(pier(visit.station));
    party = people ? pick(homeFares, ...seed, 'party') : undefined;
    load = people ? undefined : pick(inbound ? commonWants(town) : towns[town].sells, ...seed, 'goods');
    by = Math.min(end, visit.until);
  } else {
    const home = pier();
    client = stationEnd(home);
    other = stationEnd(pier(home.key));
    lack = pick(people ? ferries : barges, ...seed, 'lack');
    party = people ? crews[home.role] ?? pick(homeFares, ...seed, 'party') : undefined;
    load = people ? undefined : pick([...towns[town].sells, ...commonWants(town)], ...seed, 'goods');
  }

  // Work often begins where other work of the same board ends. One boat can fly both without coming home.
  const place = inbound && earlier.length && roll(...seed, 'chain') < 0.6 ? pick(earlier, ...seed, 'chained').to : undefined;
  if (place && place.at !== client.at) other = place;

  const fare = party && fares[party];
  const flights = roll(...seed, 'lot') < (people ? 0.2 : 0.45) ? 2 + Math.floor(roll(...seed, 'flights') * (people ? 1 : 2)) : 1;
  const heads = fare ? fare.heads[0] + Math.floor(roll(...seed, 'heads') * (Math.min(wren.seats, fare.heads[1]) - fare.heads[0] + 1)) : 0;
  const pods = load ? (flights > 1 ? wren.pods : 1 + Math.floor(roll(...seed, 'pods') * wren.pods)) : 0;
  const hours = Math.round((1.1 + farther(seed, client, other)) * 10) / 10;
  const [from, to] = inbound ? [other, client] : [client, other];
  return {
    id, town, from, to, client: client.key, lack: lack[0], why: lack[1], party, goods: load, heads, pods, flights, hours, by,
    pay: payFor(town, hours, heads, pods, party, load),
  };
}

/** By the load, as the port pays for its own runs, and something for the way. */
function payFor(town: TownId, hours: number, heads: number, pods: number, party?: FareId, load?: GoodsId, rate = 1) {
  const base = party ? 28 + 0.55 * fares[party].boarding * heads : 26 + pods * (15 + 0.045 * Math.min(600, listPrice(town, load!) ?? 150));
  return Math.round(base * (0.7 + 0.3 * hours) * rate);
}

const rushes: { people: readonly Lack[]; pods: readonly Lack[] } = {
  people: [
    ['Shift is short', 'The next shift cannot start without them.'],
    ['Missed the ferry', 'They missed the last ferry, and the work will not wait.'],
    ['Needed now', 'Something broke over there, and these are the people who can mend it.'],
  ],
  pods: [
    ['Running out', 'They have enough for a few hours, and no more.'],
    ['Work stopped', 'A whole deck stands still until this is there.'],
    ['Wrong delivery', 'The first delivery was the wrong one. There is no time for a third.'],
  ],
};
/** How long somebody waits for a rush call to be answered. */
export const RUSH_HOURS = 8;
const RUSH_RATE = 2;
/** The rush call of a day. One comes in at every port, some time before the afternoon. */
export function rushOn(game: Pick<Game, 'seed'>, town: TownId, day: number): Lift | undefined {
  const id = ['lift', town, liftPeriod(day * DAY), 'rush' + day].join('/');
  const seed = [game.seed, id] as const;
  const fleet = callers.filter((c) => homePort(c) === town);
  const ends = [...stations.filter((s) => s.town === town).map(stationEnd), ...fleet.map(shipEnd)];
  if (ends.length < 2) return;
  const to = pick(ends, ...seed, 'to');
  const from = pick(ends.filter((end) => end.at !== to.at), ...seed, 'from');
  const people = roll(...seed, 'people') < 0.5;
  const lack = pick(rushes[people ? 'people' : 'pods'], ...seed, 'lack');
  const party: FareId | undefined = people ? pick(['engineers', 'survey'] as const, ...seed, 'party') : undefined;
  const goods = people ? undefined : pick(commonWants(town), ...seed, 'goods');
  const heads = party ? Math.min(wren.seats, fares[party].heads[0]) : 0;
  const pods = goods ? wren.pods : 0;
  const hours = Math.round((1.1 + farther(seed, from, to)) * 10) / 10;
  const rush = day * DAY + (2 + Math.floor(11 * roll(...seed, 'hour'))) * HOUR;
  return {
    id, town, from, to, client: to.key, lack: lack[0], why: lack[1], party, goods, heads, pods, flights: 1, hours,
    pay: payFor(town, hours, heads, pods, party, goods, RUSH_RATE), rush, by: rush + RUSH_HOURS * HOUR,
  };
}
/** When the next call comes in, after this second. */
export function nextRush(game: Pick<Game, 'seed'>, town: TownId, at: number) {
  return [0, 1].map((n) => rushOn(game, town, dayOf(at) + n)?.rush).find((rush) => rush !== undefined && rush > at);
}

const kept = new Map<string, Lift[]>();
/** Everything posted in an orbit with the supply run of a moment. */
export function liftsAt(game: Game, town: TownId, at = game.at): Lift[] {
  const period = liftPeriod(at);
  // Drawn from the seed alone but for who is away with us, so the boards may ask on every frame.
  const key = [game.seed, town, period, jointJob(game)?.id, game.moored?.since].join('|');
  const before = kept.get(key);
  if (before) return before;
  const lifts: Lift[] = [];
  for (let n = 0; n < liftsPosted(town); n++) {
    const lift = makeLift(game, town, period, n, lifts);
    if (lift) lifts.push(lift);
  }
  if (kept.size > 12) kept.clear();
  kept.set(key, lifts);
  return lifts;
}

/** What a lift moves, in a few words. */
export const liftLoad = (lift: Pick<Lift, 'party' | 'goods'>) => lift.party ? fares[lift.party].name : goodsNames[lift.goods!];

export interface Client {
  key: string;
  kind: 'captain' | 'visitor' | 'station';
  /** Who signs. */
  name: string;
  /** Their ship, or who owns the station. */
  of: string;
  town?: TownId;
}
/** Whoever a run is flown for, by the key in its manifest. */
export function clientOf(key: string | undefined): Client | undefined {
  if (!key) return;
  const captain = captainOf(key);
  if (captain) return { key, kind: 'captain', name: captain.name, of: captain.ship.name, town: homePort(captain) };
  const visitor = visitorOf(key);
  if (visitor) return { key, kind: 'visitor', name: visitor.name, of: visitor.ship };
  const station = stationNamed(key);
  return station && { key, kind: 'station', name: station.name, of: station.owner.name, town: townAt(key) };
}
