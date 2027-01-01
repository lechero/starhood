import { callers, captainOf, type Captain } from './captains';
import { credit } from './crew';
import { fares, type Fare } from './fares';
import { goodsNames, sellsHere, wantsHere } from './goods';
import { fuelCost } from './harbour';
import { book, note } from './money';
import { clientOf, liftLoad, liftPeriod, liftsAt, rushOn, type Client, type Lift } from './orbit-work';
import { remember, visitorStanding } from './partners';
import { creditOwnerJob, ownerTrust } from './procurement';
import { rankOf, ranks, rememberShuttle, shuttleTrust, standing } from './reputation';
import { isShuttle, wren } from './ship';
import { manifestOf } from './shuttle-flight';
import { BURN_MARGIN, cradleFor, roster, runsOf, shuttleSeconds } from './shuttle-roster';
import { fillOrder, homePort, shipGoods, tradeQuote } from './shipboard';
import { towns } from './towns';
import { cr, DAY, dayOf, did, fareIds, no, pick, roll, type Did, type Game, type GoodsId, type PlannedRun, type ShuttleTrip, type TownId } from './types';
import { stationNamed } from './visitors';

export interface ShuttleAssignment {
  /** No cradle means whichever free shuttle suits the run. */
  cradle?: number;
  /** No named pilot means the ship's watch was explicitly selected. */
  pilot?: string;
  ashore?: boolean;
}

export interface Run {
  id: string;
  slot: string;
  town: TownId;
  /** The craft that flies it, by her cradle. None that is free, or chosen, can: -1. */
  cradle: number;
  kind: 'Fare' | 'Freight';
  /** Whoever asks for it, and thanks us. */
  client: Client;
  inbound: boolean;
  load: string;
  route: string;
  heads: number;
  /** The pods, and the captain's order they count against. */
  cargo?: { key?: string; goods: GoodsId; pods: number };
  /** There and back for a Wren with the watch at the stick. */
  hours: number;
  /** The same for the boat and the pilot who would fly it now. */
  seconds: number;
  gross: number;
  fuel: number;
  net: number;
  trust: number;
  pendingTrust: number;
  gain: number;
  /** A client who knows us pays more: who we are to them, and how much more in per cent. */
  regular?: { name: string; rate: number };
  /** Work between the other ships and stations of this orbit. */
  lift?: Lift;
  /** Flights still to go for the whole of it, this one among them. */
  left: number;
  /** Nobody keeps a booking after this second. */
  by: number;
}
/** A run of the port itself, for one of the captains in orbit. */
type PortRun = Run & { captain: Captain; cargo?: { key: string } };

export function shuttleHold(game: Game, choice?: ShuttleAssignment) {
  if (game.busy) return game.busy.what + ' is still in progress.';
  if (game.meeting) return 'Answer the hail first.';
  if (!game.craft.some((c) => isShuttle(c.kind))) return 'Buy a shuttle at Highport, Shackleton or Phobos Yard to fly local runs.';
  const { cradle, miners, seats, freeCradles, freePilots } = roster(game);
  if (miners && (cradle < 0 || !seats))
    return 'Recall your mining craft from Ship before launching.';
  if (cradle < 0) return 'Every shuttle is already out. Wait for one to return or buy another at the yard.';
  if (runsOf(game).length >= seats) return 'All pilots are already flying. Hire another shuttle pilot at Shackleton or Occator.';
  if (choice) {
    if (choice.ashore && (!game.inPort || !game.call)) return 'Shore dispatch needs a berth.';
    if (choice.cradle !== undefined && !freeCradles.includes(choice.cradle)) return 'That shuttle is unavailable. Choose a free one.';
    if (!freePilots.some((p) => p?.id === choice.pilot)) return 'That pilot is unavailable. Choose a free pilot.';
  }
}

/** What the station asks for the fuel of a run. A Wren burns 60 kg on an hour's round trip. */
const runFuel = (town: TownId, hours: number) => fuelCost(town, 60 * hours);
/** The town whose work is in reach: the port she lies at, or the home of the captain beside her. */
const townHere = (game: Game, alongside?: Captain) => {
  const town = alongside ? homePort(alongside) : game.call?.town;
  return !town || towns[town].world !== game.world || (alongside ? game.inPort : !game.inPort) ? undefined : town;
};

/** A port shares its daily fares and freight consignment across its fleet.
 * At a ship, ask that captain directly. At the port, prefer matching local exports
 * and imports. Private consignments can also travel through the station. */
export function shuttleOffers(game: Game, alongside?: Captain, choice?: ShuttleAssignment): PortRun[] {
  const town = townHere(game, alongside);
  if (!town) return [];
  const fleet = alongside ? [alongside] : callers.filter((c) => c.ship.id === game.world);
  if (!fleet.length) return [];
  const day = dayOf(game.at);
  const served = game.shuttle?.day === day ? game.shuttle.served : [];
  const seed = [game.seed, town, day] as const;
  const { pilot, capacity } = roster(game);
  const port = towns[town];
  // The station supplies a 60 kg round trip and deducts its pump price on return.
  const fuel = runFuel(town, 1);
  const runs: PortRun[] = [];
  function post(kind: Run['kind'], captain: Captain, inbound: boolean, load: string, gross: number, heads: number, cargo?: PortRun['cargo'] & Run['cargo']) {
    const slot = town + '/' + (kind === 'Fare' && !inbound ? 'Outbound' : kind);
    if (served.includes(slot) || game.plan?.some((run) => run.slot === slot && run.posted === day)) return;
    const ship = captain.ship.name;
    const route = inbound ? ship + ' → ' + port.name : port.name + ' → ' + ship;
    const id = [day, slot, captain.to, load, gross].join('/');
    const trust = standing(game, captain).points;
    const pendingTrust = runsOf(game).filter((trip) => manifestOf(trip).captain === captain.to).length * shuttleTrust;
    const cradle = cradleFor(game, !!cargo, choice?.cradle);
    const seconds = shuttleSeconds(game, cradle, choice ? choice.pilot : pilot?.id);
    runs.push({ id, slot, town: port.id, cradle, kind, captain, client: clientOf(captain.to)!, inbound, load, route, heads, cargo, hours: 1, seconds,
      gross, fuel, net: gross - fuel, trust, pendingTrust, gain: shuttleTrust, left: 1, by: (day + 2) * DAY });
  }

  function passengers(party: Fare, inbound: boolean) {
    const tag = inbound ? '' : 'outbound ';
    const [min, max] = party.heads;
    const heads = min + Math.floor(roll(...seed, tag + 'heads') * (Math.min(wren.seats, max) - min + 1));
    post('Fare', pick(fleet, ...seed, tag + 'ship'), inbound, party.name, 24 + Math.round(0.55 * party.boarding * heads), heads);
  }
  const parties = fareIds.map((id) => fares[id]).filter((fare) => fare.found.includes(town));
  const party = pick(parties, ...seed, 'party');
  passengers(party, true);

  const orders = fleet.flatMap((captain) => shipGoods(captain).flatMap((goods) => {
    const q = tradeQuote(game, captain, goods)!;
    const local = q.buy ? wantsHere(town, goods) : sellsHere(town, goods);
    return q.left ? [{ captain, goods, q, local }] : [];
  }));
  if (orders.length) {
    const local = orders.filter((o) => o.local);
    const { captain, goods, q } = pick(local.length ? local : orders, ...seed, 'cargo');
    const pods = Math.min(q.left, wren.pods);
    const gross = 22 + pods * (14 + Math.round(q.price * 0.05));
    post('Freight', captain, q.buy, goodsNames[goods], gross, 0, { key: q.key, goods, pods });
  }
  // A fully crewed third boat can take a distinct party out from town.
  // This slot, like the other two, is shared across every captain in orbit.
  if (capacity >= 3) {
    const other = pick(parties.filter((p) => p !== party), ...seed, 'outbound') ?? party;
    passengers(other, false);
  }
  return runs;
}

const trustOf = (game: Game, client: Client) => {
  if (client.kind === 'visitor') return visitorStanding(game, client.key).points;
  const captain = captainOf(client.key), station = stationNamed(client.key);
  return captain ? standing(game, captain).points : station ? ownerTrust(game, station.owner.id) : 0;
};
/** What a client pays on top, in per cent, by how well they know us. */
export const regularRates = [0, 10, 20, 30] as const;
/** Flights of a lift that are flown, in the air or booked. */
const liftTaken = (game: Game, id: string) =>
  (game.lifts?.filter((flown) => flown === id).length ?? 0) + (game.plan?.filter((run) => run.slot === id).length ?? 0);

/** What the other ships and stations of this orbit cannot move themselves. */
export function liftOffers(game: Game, alongside?: Captain, choice?: ShuttleAssignment): Run[] {
  const town = townHere(game, alongside);
  if (!town) return [];
  const { pilot } = roster(game);
  const call = rushOn(game, town, dayOf(game.at));
  // A rush call is on the board from the second it comes in.
  return [...(call && call.rush! <= game.at ? [call] : []), ...liftsAt(game, town)].flatMap((lift): Run[] => {
    const left = lift.flights - liftTaken(game, lift.id);
    const client = clientOf(lift.client);
    if (left <= 0 || lift.by <= game.at || !client) return [];
    const cradle = cradleFor(game, !!lift.pods, choice?.cradle);
    const fuel = runFuel(town, lift.hours);
    const trust = trustOf(game, client), rank = rankOf(trust);
    const gross = Math.round(lift.pay * (1 + regularRates[rank] / 100));
    return [{
      id: [lift.id, lift.flights - left, gross].join('/'), slot: lift.id, town, cradle, client, lift, left,
      kind: lift.heads ? 'Fare' : 'Freight', inbound: lift.from.key === lift.client, load: liftLoad(lift),
      route: lift.from.name + ' → ' + lift.to.name, heads: lift.heads,
      cargo: lift.goods && { goods: lift.goods, pods: lift.pods },
      hours: lift.hours, seconds: shuttleSeconds(game, cradle, choice ? choice.pilot : pilot?.id, lift.hours),
      gross, fuel, net: gross - fuel, ...(rank ? { regular: { name: ranks[rank].name, rate: regularRates[rank] } } : {}),
      trust, pendingTrust: 0, gain: left === 1 ? shuttleTrust : 0, by: lift.by,
    }];
  });
}

/** All the local work in reach: the port's own runs first, then the lifts. */
export const localRuns = (game: Game, alongside?: Captain, choice?: ShuttleAssignment): Run[] =>
  [...shuttleOffers(game, alongside, choice), ...liftOffers(game, alongside, choice)];

/** A run as it is written down, before a boat is found for it. */
export function bookingOf(run: Run): PlannedRun {
  const { slot, town, kind, route, load, gross, fuel, hours, lift, cargo, by } = run;
  return {
    slot, town, kind, route, load, gross, fuel, hours, by, posted: lift ? liftPeriod(lift.by - 1) : by / DAY - 2,
    ...(cargo?.key ? { order: cargo.key } : {}),
    manifest: {
      captain: run.client.key, inbound: run.inbound, heads: run.heads, pods: cargo?.pods ?? 0,
      ...(lift ? { from: lift.from.at, to: lift.to.at } : {}),
      ...(lift && lift.flights > 1 ? { part: 1, parts: lift.flights } : {}),
    },
  };
}

/** Put a run in flight: take it off the board, and its pods off the captain's order. */
export function takeOff(game: Game, run: PlannedRun, boat: { cradle: number; pilot?: string; since: number; seconds: number; linked?: boolean }): Game {
  const { slot, kind, route, load, gross, fuel, order } = run;
  const day = dayOf(game.at);
  const book = game.shuttle?.day === day ? game.shuttle : undefined;
  const lift = slot.startsWith('lift/');
  const flown = lift ? [...(game.lifts ?? []).filter((id) => Number(id.split('/')[2]) >= liftPeriod(game.at)), slot] : game.lifts;
  const manifest = run.manifest.parts ? { ...run.manifest, part: flown!.filter((id) => id === slot).length } : run.manifest;
  const trip: ShuttleTrip = { cradle: boat.cradle, pilot: boat.pilot, since: boat.since, until: boat.since + boat.seconds, kind, route, load, gross, fuel, manifest, ...(boat.linked ? { linked: true } : {}) };
  const next = order ? fillOrder(game, order, manifest.pods) : game;
  return {
    ...next, ...(flown ? { lifts: flown } : {}),
    shuttle: {
      day, served: lift || run.posted !== day ? book?.served ?? [] : [...book?.served ?? [], slot],
      // The run before it is over when its load is off the boat.
      runs: [...runsOf(game).map((run) => boat.linked && run.cradle === boat.cradle && !run.onward ? { ...run, until: boat.since, onward: true } : run), trip].sort((a, b) => a.until - b.until || a.cradle - b.cradle),
      receipts: book?.receipts ?? [],
    },
  };
}

/** Why this run cannot be sent as the crew is chosen, or nothing. */
export function runHold(game: Game, run: Pick<Run, 'cradle' | 'cargo'>, choice?: ShuttleAssignment) {
  if (run.cradle >= 0) return;
  const lark = choice?.cradle !== undefined && game.craft[choice.cradle]?.kind === 'lark';
  return (lark ? game.craft[choice!.cradle!].name + ' takes no pods.' : 'Freight needs a Wren.') +
    (roster(game).freeCradles.some((i) => game.craft[i].kind === 'wren') ? ' Choose a Wren.' : game.craft.some((c) => c.kind === 'wren') ? ' Ours is out.' : ' A yard sells one.');
}

/** Recheck the pilot, shuttle and posting against the current save.
 * Reserve cargo now, before the captain can trade it to the player. */
export function launchShuttle(game: Game, id: string, now: number, alongside?: Captain, choice?: ShuttleAssignment): Did {
  const hold = shuttleHold(game, choice);
  if (hold) return no(hold);
  const run = localRuns(game, alongside, choice).find((offer) => offer.id === id);
  if (!run || dayOf(now) !== dayOf(game.at)) return no('That run has changed. Check the latest board.');
  const wrong = runHold(game, run, choice);
  if (wrong) return no(wrong);
  const since = Math.max(now, game.at);
  const late = burnHold(game, since + run.seconds);
  if (late) return no(late);
  const pilot = choice ? choice.pilot : roster(game).pilot?.id;
  const next = takeOff(game, bookingOf(run), { cradle: run.cradle, pilot, since, seconds: run.seconds });
  // Release the captain's shore boat for work. Returning aboard mustn't
  // count as another job or give a pilot already in flight extra credit.
  return did(choice?.ashore && next.call ? { ...next, call: { ...next.call, portLaunch: true } } : next);
}
/** Why a boat that is back at a moment may not go: the ship waits for her burn, and waits for nobody else. */
export const burnHold = (game: Pick<Game, 'leaves'>, until: number) =>
  game.leaves !== undefined && until + BURN_MARGIN > game.leaves ? 'It would not be back before the burn.' : undefined;

/** A client remembers a run when it is over, and a lot in parts when the last of it has crossed. */
function thanks(game: Game, trip: ShuttleTrip): { game: Game; say: string } {
  const { captain: key, part, parts } = manifestOf(trip) as Partial<ShuttleTrip['manifest'] & object>;
  const client = clientOf(key);
  if (!client) return { game, say: '' };
  if (parts && part! < parts) return { game, say: ' · ' + part + ' of ' + parts };
  const station = stationNamed(client.key);
  return {
    game: client.kind === 'captain' ? rememberShuttle(game, trip)
      : client.kind === 'visitor' ? remember(game, client.key, (m) => ({ trust: m.trust + shuttleTrust, runs: m.runs + 1 }))
      : station ? creditOwnerJob(game, station.owner.id) : game,
    say: ' · ' + client.name + ' +' + shuttleTrust + ' trust',
  };
}

export function settleShuttle(game: Game): Game {
  const shuttle = game.shuttle;
  if (!shuttle || !shuttle.runs.length || game.at < shuttle.runs[0].until) return game;
  const day = dayOf(game.at);
  const served = day === shuttle.day ? shuttle.served : [];
  const receipts = day === shuttle.day ? [...shuttle.receipts] : [];
  let next = game;
  let returned = 0;
  for (const trip of shuttle.runs) {
    if (game.at < trip.until) break;
    const { kind, route, gross, fuel } = trip;
    const craft = game.craft[trip.cradle].name;
    const paid = book(book(next, 'Shuttle', craft + ' · ' + kind + ' · ' + route, gross), 'Fuel', craft + (trip.onward || trip.linked ? ' · linked run' : ' · round trip'), -fuel);
    const { game: home, say } = thanks(paid, trip);
    const receipt = craft + (trip.onward ? ' unloaded and flew on · ' : ' returned · ') + route + ' · +' + cr(gross - fuel) + ' after fuel' + say;
    next = note(trip.pilot ? credit(home, 'pilot', 1, trip.pilot) : home, receipt);
    receipts.unshift(receipt);
    returned++;
  }
  const tally = { ...next.tally, shuttleRuns: next.tally.shuttleRuns + returned };
  return { ...next, tally, shuttle: { day, served, runs: shuttle.runs.slice(returned), receipts: receipts.slice(0, 3) } };
}
