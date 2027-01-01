import { callers, captainOf, type Captain } from './captains';
import { credit } from './crew';
import { fares, type Fare } from './fares';
import { goodsNames, sellsHere, wantsHere } from './goods';
import { fuelCost } from './harbour';
import { book, note } from './money';
import { rememberShuttle, shuttleTrust, standing } from './reputation';
import { isShuttle, shuttles, wren } from './ship';
import { manifestOf } from './shuttle-flight';
import { cradleFor, pilotSkill, roster, runsOf } from './shuttle-roster';
import { fillOrder, homePort, shipGoods, tradeQuote } from './shipboard';
import { towns } from './towns';
import { cr, dayOf, did, fareIds, HOUR, no, pick, roll, type Did, type Game, type GoodsId } from './types';

export interface ShuttleAssignment {
  /** No cradle means whichever free shuttle suits the run. */
  cradle?: number;
  /** No named pilot means the ship's watch was explicitly selected. */
  pilot?: string;
  ashore?: boolean;
}

interface Run {
  id: string;
  slot: string;
  /** The craft that flies it, by her cradle. None that is free, or chosen, can: -1. */
  cradle: number;
  kind: 'Fare' | 'Freight';
  captain: Captain;
  inbound: boolean;
  load: string;
  route: string;
  heads: number;
  cargo?: { key: string; goods: GoodsId; pods: number };
  seconds: number;
  gross: number;
  fuel: number;
  net: number;
  trust: number;
  pendingTrust: number;
  gain: number;
}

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

function shuttleSeconds(game: Game, cradle: number, pilot?: string) {
  const kind = game.craft[cradle]?.kind;
  return Math.round(((kind === 'lark' ? shuttles.lark : wren).runHours * HOUR) / (1 + 0.1 * pilotSkill(game, pilot)));
}

/** A port shares its daily fares and freight consignment across its fleet.
 * At a ship, ask that captain directly. At the port, prefer matching local exports
 * and imports. Private consignments can also travel through the station. */
export function shuttleOffers(game: Game, alongside?: Captain, choice?: ShuttleAssignment): Run[] {
  const town = alongside ? homePort(alongside) : game.call?.town;
  if (!town || towns[town].world !== game.world || (alongside ? game.inPort : !game.inPort)) return [];
  const fleet = alongside ? [alongside] : callers.filter((c) => c.ship.id === game.world);
  if (!fleet.length) return [];
  const day = dayOf(game.at);
  const served = game.shuttle?.day === day ? game.shuttle.served : [];
  const seed = [game.seed, town, day] as const;
  const { pilot, capacity } = roster(game);
  const port = towns[town];
  // The station supplies a 60 kg round trip and deducts its pump price on return.
  const fuel = fuelCost(town, 60);
  const runs: Run[] = [];
  function post(kind: Run['kind'], captain: Captain, inbound: boolean, load: string, gross: number, heads: number, cargo?: Run['cargo']) {
    const slot = town + '/' + (kind === 'Fare' && !inbound ? 'Outbound' : kind);
    if (served.includes(slot)) return;
    const ship = captain.ship.name;
    const route = inbound ? ship + ' → ' + port.name : port.name + ' → ' + ship;
    const id = [day, slot, captain.to, load, gross].join('/');
    const trust = standing(game, captain).points;
    const pendingTrust = runsOf(game).filter((trip) => manifestOf(trip).captain === captain.to).length * shuttleTrust;
    const cradle = cradleFor(game, !!cargo, choice?.cradle);
    const seconds = shuttleSeconds(game, cradle, choice ? choice.pilot : pilot?.id);
    runs.push({ id, slot, cradle, kind, captain, inbound, load, route, heads, cargo, seconds, gross, fuel, net: gross - fuel,
      trust, pendingTrust, gain: shuttleTrust });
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
  const run = shuttleOffers(game, alongside, choice).find((offer) => offer.id === id);
  const day = dayOf(game.at);
  if (!run || dayOf(now) !== day) return no('That run has changed. Check the latest board.');
  const wrong = runHold(game, run, choice);
  if (wrong) return no(wrong);
  const { kind, route, gross, fuel, cargo } = run;
  const since = Math.max(now, game.at);
  const manifest = { captain: run.captain.to, inbound: run.inbound, heads: run.heads, pods: cargo?.pods ?? 0 };
  const ready = roster(game);
  const { cradle } = run;
  const pilot = choice ? choice.pilot : ready.pilot?.id;
  const active = { cradle, pilot, since, until: since + run.seconds, kind, route, load: run.load, gross, fuel, manifest };
  const runs = [...runsOf(game), active].sort((a, b) => a.until - b.until || a.cradle - b.cradle);
  const receipts = game.shuttle?.day === day ? game.shuttle.receipts : [];
  const served = [...(game.shuttle?.day === day ? game.shuttle.served : []), run.slot];
  const next = cargo ? fillOrder(game, cargo.key, cargo.pods) : game;
  // Release the captain's shore boat for work. Returning aboard mustn't
  // count as another job or give a pilot already in flight extra credit.
  const call = choice?.ashore && next.call ? { ...next.call, portLaunch: true } : next.call;
  return did({ ...next, call, shuttle: { day, served, runs, receipts } });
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
    const client = captainOf(manifestOf(trip).captain);
    const receipt = craft + ' returned · ' + route + ' · +' + cr(gross - fuel) + ' after fuel' +
      (client ? ' · ' + client.name + ' +' + shuttleTrust + ' trust' : '');
    const paid = book(book(next, 'Shuttle', craft + ' · ' + kind + ' · ' + route, gross), 'Fuel', craft + ' · round trip', -fuel);
    const home = rememberShuttle(paid, trip);
    next = note(trip.pilot ? credit(home, 'pilot', 1, trip.pilot) : home, receipt);
    receipts.unshift(receipt);
    returned++;
  }
  const tally = { ...next.tally, shuttleRuns: next.tally.shuttleRuns + returned };
  return { ...next, tally, shuttle: { day, served, runs: shuttle.runs.slice(returned), receipts: receipts.slice(0, 3) } };
}
