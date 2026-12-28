import { callers, type Captain } from './captains';
import { credit, mateAt, skill } from './crew';
import { fares } from './fares';
import { goodsNames, sellsHere, wantsHere } from './goods';
import { book, note } from './money';
import { rememberShuttle } from './reputation';
import { wren } from './ship';
import { fillOrder, homePort, shipGoods, tradeQuote } from './shipboard';
import { towns } from './towns';
import { cr, dayOf, did, fareIds, HOUR, no, pick, roll, type Did, type Game, type GoodsId } from './types';

interface Run {
  id: string;
  slot: string;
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
}

const available = (game: Game) => game.craft.findIndex((c) => c.kind === 'wren' && !c.away);
export function shuttleHold(game: Game) {
  if (game.shuttle?.active) return 'A shuttle is already on a run.';
  if (game.busy) return game.busy.what + ' is still in progress.';
  if (game.meeting) return 'Answer the hail first.';
  if (!game.craft.some((c) => c.kind === 'wren')) return 'Buy a Wren at Highport, Shackleton or Phobos Yard to fly local runs.';
  if (available(game) < 0 || (game.craft.some((c) => c.away) && !mateAt(game, 'pilot')))
    return 'Recall your mining craft from Ship before launching.';
}

/** A port funds one passenger trip and one consignment per day across its fleet.
 * At a ship, ask that captain directly. At the port, prefer matching local exports
 * and imports. Private consignments can also travel through the station. */
export function shuttleOffers(game: Game, alongside?: Captain): Run[] {
  const town = alongside ? homePort(alongside) : game.call?.town;
  if (!town || towns[town].world !== game.world || (alongside ? game.inPort : !game.inPort)) return [];
  const fleet = alongside ? [alongside] : callers.filter((c) => c.ship.id === game.world);
  if (!fleet.length) return [];
  const day = dayOf(game.at);
  const served = game.shuttle?.day === day ? game.shuttle.served : [];
  const seed = [game.seed, town, day] as const;
  const seconds = Math.round((wren.runHours * HOUR) / (1 + 0.1 * skill(game, 'pilot')));
  const port = towns[town];
  // The station supplies a 60 kg round trip and deducts its pump price on return.
  const fuel = Math.round(port.fuelPerTonne * 0.06);
  const runs: Run[] = [];
  function post(kind: Run['kind'], captain: Captain, inbound: boolean, load: string, gross: number, heads: number, cargo?: Run['cargo']) {
    const slot = town + '/' + kind;
    if (served.includes(slot)) return;
    const ship = captain.ship.name;
    const route = inbound ? ship + ' → ' + port.name : port.name + ' → ' + ship;
    const id = [day, slot, captain.to, load, gross].join('/');
    runs.push({ id, slot, kind, captain, inbound, load, route, heads, cargo, seconds, gross, fuel, net: gross - fuel });
  }

  const party = pick(fareIds.map((id) => fares[id]).filter((fare) => fare.found.includes(town)), ...seed, 'party');
  const [min, max] = party.heads;
  const heads = min + Math.floor(roll(...seed, 'heads') * (Math.min(wren.seats, max) - min + 1));
  post('Fare', pick(fleet, ...seed, 'ship'), true, party.name, 24 + Math.round(0.55 * party.boarding * heads), heads);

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
  return runs;
}

/** Requote from the current save. Only the posting ID crosses the UI boundary.
 * Reserve cargo now, before the captain can trade it to the player. */
export function launchShuttle(game: Game, id: string, now: number, alongside?: Captain): Did {
  const hold = shuttleHold(game);
  if (hold) return no(hold);
  const run = shuttleOffers(game, alongside).find((offer) => offer.id === id);
  const day = dayOf(game.at);
  if (!run || dayOf(now) !== day) return no('That run has changed. Check the latest board.');
  const { kind, route, gross, fuel, cargo } = run;
  const since = Math.max(now, game.at);
  const manifest = { captain: run.captain.to, inbound: run.inbound, heads: run.heads, pods: cargo?.pods ?? 0 };
  const active = { cradle: available(game), since, until: since + run.seconds, kind, route, load: run.load, gross, fuel, manifest };
  const served = [...(game.shuttle?.day === day ? game.shuttle.served : []), run.slot];
  const next = cargo ? fillOrder(game, cargo.key, cargo.pods) : game;
  return did({ ...next, shuttle: { day, served, active } });
}

export function settleShuttle(game: Game): Game {
  const shuttle = game.shuttle;
  const trip = shuttle?.active;
  if (!shuttle || !trip || game.at < trip.until) return game;
  const { kind, route, gross, fuel } = trip;
  const craft = game.craft[trip.cradle]?.name;
  const receipt = craft + ' returned · ' + route + ' · +' + cr(gross - fuel) + ' after fuel';
  // A local receipt must not tick off the story's first crossing.
  const paid = book(book(game, 'Shuttle', kind + ' · ' + route, gross), 'Fuel', craft + ' · round trip', -fuel);
  const tally = { ...game.tally, shuttleRuns: game.tally.shuttleRuns + 1 };
  const day = dayOf(game.at);
  const served = day === shuttle.day ? shuttle.served : [];
  const home = trip.manifest ? rememberShuttle(paid, trip.manifest.captain, trip.load) : paid;
  return note(credit({ ...home, tally, shuttle: { day, served, receipt } }, 'pilot', 1), receipt);
}
