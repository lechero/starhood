import type { GameFacts } from '../flight/deck-profile';
import { buyClaim, claimBudget, dig, leftIn, listing, MAX_DEEDS, sellBack, siteOf } from './claims';
import { START_FUEL_KG, castOffHold, courseHold, massOf, newGame, tick } from './game';
import { buy, freePods, ownPods, quoteBuy, quoteSell, sell } from './goods';
import { buyFuel, buyProvisions, daysAboard, fuelQuote, payBerth, payCrew } from './harbour';
import { accept, board, estimate, handOver, jobHold, load, payOf } from './jobs';
import { burnOf, leg } from './legs';
import { fight, payToll, run } from './raiders';
import { buyLoad, cargoFor } from './straight-run';
import { dateOf, towns } from './towns';
import { DAY, goodsIds, type Did, type Game, type Offer, type TownId } from './types';
import { sheet } from './upgrades';
import { fitDrill, repair } from './yard';

// A captain without a screen. It plays the game through the same functions
// the page calls, in the order a player would: take a job, load it, pay the
// berth and the crew, buy fuel and stores, cast off, answer a raider, berth,
// hand over. The balance script and the tests fly on it. The page does not
// load it.

export interface Flight {
  days: number;
  fuelKg: number;
}
/** How a crossing is flown: by the real planner in the balance script, by the leg estimate in the tests. */
export type Fly = (game: Game, from: string, to: string, fuelKg: number, drive: number) => Flight | string;

/** The date the tables in the guide begin on, for a game that was never told one: 26 December 2026. */
const USUAL_JD = 2_461_400.5;
export const byLegs: Fly = (game, from, to, fuelKg, drive) => {
  const crossing = leg(from, to, dateOf(game) ?? USUAL_JD + game.at / DAY, drive, massOf(game).pace);
  return { days: crossing.days, fuelKg: burnOf(crossing.deltaV, massOf(game), fuelKg, drive) };
};

export interface Captain {
  name: string;
  /** Fill the tanks, or buy what the crossing burns and a tenth. */
  tanks: 'full' | 'need';
  /** Stores for the crossing and three days, for the crossing only, or whatever happens to be aboard. */
  stores: 'margin' | 'exact' | 'none';
  /** Buys goods of her own for the pods the jobs leave free. */
  trades: boolean;
  /** Mixes her cargo as Pip does on the exchange, instead of one kind of goods. */
  mixes?: boolean;
  /** The job that leaves most, every job that fits with the best paid first, or the first on the board. */
  jobs: 'leaves' | 'all' | 'first';
  answer: 'run' | 'fight' | 'pay';
  /** Has the hull mended in port. */
  mends: boolean;
  /** Flies at her top setting. */
  fast: boolean;
}
export const captains: Record<'careful' | 'greedy' | 'careless' | 'direct', Captain> = {
  careful: { name: 'Careful', tanks: 'full', stores: 'margin', trades: true, jobs: 'leaves', answer: 'run', mends: true, fast: false },
  greedy: { name: 'Greedy', tanks: 'need', stores: 'exact', trades: true, jobs: 'all', answer: 'fight', mends: false, fast: true },
  careless: { name: 'Careless', tanks: 'need', stores: 'none', trades: false, jobs: 'first', answer: 'pay', mends: false, fast: false },
  // Careful in everything, and flies from Highport straight to Ceres with the cargo Pip picks.
  direct: { name: 'Direct', tanks: 'full', stores: 'margin', trades: true, mixes: true, jobs: 'leaves', answer: 'run', mends: true, fast: false },
};

export interface Ship {
  game: Game;
  /** Kilograms in her tank: the deck keeps this, so the captain without a deck does. */
  fuel: number;
  /** What happened, in the order it happened. */
  trail: string[];
}

const here = (ship: Ship) => ship.game.call!.town;
const told = (ship: Ship, at: number, phase: string, world: string, au: number, fuel = ship.fuel): GameFacts => ({ elapsed: at, world, phase, au, fuel });
const done = (ship: Ship, d: Did, what: string): Ship =>
  'no' in d ? { ...ship, trail: [...ship.trail, what + ': ' + d.no] } : { ...ship, game: d.game };

// For prechecked actions, a refusal means the simulation cannot report
// the purchase or payout it was about to measure.
export function applyMove(ship: Ship, result: Did): Ship {
  if ('no' in result) throw new Error(result.no);
  return { ...ship, game: result.game };
}

/** A new game lying at a port on a date, with what the flight begins with in her tank. */
export function begin(seed: number, epoch?: number, town: TownId = 'highport'): Ship {
  const game = tick(newGame(seed, epoch), { elapsed: 0, world: towns[town].world, phase: 'parked', au: towns[town].au, fuel: START_FUEL_KG });
  return { game, fuel: START_FUEL_KG, trail: [] };
}
/** Let the clock run at the berth. */
export function wait(ship: Ship, seconds: number): Ship {
  const town = towns[here(ship)];
  return { ...ship, game: tick(ship.game, told(ship, ship.game.at + seconds, 'parked', town.world, town.au)) };
}
/** Wait until the work that holds her is done. */
export const idle = (ship: Ship): Ship => (ship.game.busy && ship.game.busy.until > ship.game.at ? wait(ship, ship.game.busy.until - ship.game.at + 1) : ship);

/** Hand over what is for this port, sell what it wants of her own, and mend her if the captain does. */
export function settle(ship: Ship, captain: Captain): Ship {
  const town = here(ship);
  let next = ship;
  for (const job of next.game.jobs.filter((j) => !j.recipient && j.loaded && j.to === town)) next = done(next, handOver(next.game, job.id), 'Hand over');
  for (const goods of goodsIds) {
    const pods = ownPods(next.game, goods);
    if (pods && quoteSell(next.game, town, goods, pods) !== undefined) next = done(next, sell(next.game, town, goods, pods), 'Sell');
  }
  if (captain.mends && next.game.hull < sheet(next.game).hullPoints) next = idle(done(next, repair(next.game, town), 'Repair'));
  return next;
}

/** Take what the captain would take for a port, and load it. */
export function takeJobs(ship: Ship, captain: Captain, to: TownId): Ship {
  let next = ship;
  const fits = () => board(next.game, here(next), next.fuel).filter((o) => o.to === to && !jobHold(next.game, o));
  const best = (offers: Offer[]) =>
    captain.jobs === 'first'
      ? offers[0]
      : [...offers].sort((a, b) => (captain.jobs === 'leaves' ? estimate(next.game, b).leaves - estimate(next.game, a).leaves : payOf(next.game, b) - payOf(next.game, a)))[0];
  for (let n = 0; n < (captain.jobs === 'all' ? 3 : 1); n++) {
    const offer = best(fits());
    if (!offer) break;
    next = done(next, accept(next.game, offer), 'Accept');
    next = idle(done(next, load(next.game, offer.id), 'Load'));
  }
  return next;
}

/** Fuel, stores, the berth and the crew, as this captain buys them. Then goods of her own with what is left. */
export function provision(ship: Ship, captain: Captain, to: TownId, fly: Fly): { ship: Ship; flight?: Flight; no?: string } {
  const town = here(ship);
  const drive = captain.fast ? sheet(ship.game).drives.at(-1)! : 1;
  let next = ship;
  if (!next.game.call!.berthPaid) next = done(next, payBerth(next.game), 'Berth');
  if (next.game.owed >= 1 && next.game.purse > 0) next = done(next, payCrew(next.game), 'Wages');
  // Fuel: a full tank, or what the crossing burns and a tenth.
  const tank = sheet(next.game).tankKg;
  let want = tank;
  if (captain.tanks === 'need') {
    // The planner refuses a tank too empty to fly on, so ask it with a full one first: that says what the crossing burns.
    const full = fly(next.game, towns[town].world, towns[to].world, tank, drive);
    if (typeof full === 'string') return { ship: next, no: full };
    want = Math.max(next.fuel, Math.min(tank, full.fuelKg * 1.1 + 20));
    if (typeof fly(next.game, towns[town].world, towns[to].world, want, drive) === 'string') want = tank;
  }
  const quote = fuelQuote(next.game, town, next.fuel, Math.max(0, want - next.fuel));
  if (quote.kg > 0) {
    const bought = buyFuel(next.game, town, quote.kg);
    if (!('no' in bought)) next = { ...next, game: bought.game, fuel: next.fuel + quote.kg };
  }
  next = { ...next, game: tick(next.game, told(next, next.game.at, 'parked', towns[town].world, towns[town].au)) };
  const flight = fly(next.game, towns[town].world, towns[to].world, next.fuel, drive);
  if (typeof flight === 'string') return { ship: next, no: flight };
  if (flight.fuelKg > next.fuel) return { ship: next, flight, no: 'Short of fuel: ' + Math.round(flight.fuelKg - next.fuel) + ' kg.' };
  if (captain.stores !== 'none') {
    const days = Math.ceil(flight.days) + (captain.stores === 'margin' ? 3 : 0);
    if (daysAboard(next.game) < days) next = done(next, buyProvisions(next.game, town, days), 'Stores');
  }
  if (captain.trades) {
    // Keep what the berth and the wages at the other end will ask, and put the rest in the hold.
    const keep = towns[to].berthFee + 60;
    if (captain.mixes) {
      const load = cargoFor(next.game, town, to, next.game.purse - keep, freePods(next.game));
      return { ship: load.length ? done(next, buyLoad(next.game, town, load), 'Buy') : next, flight };
    }
    const picks = goodsIds
      .map((goods) => ({ goods, each: (quoteSell(next.game, to, goods, 1) ?? 0) - (quoteBuy(next.game, town, goods, 1) ?? Infinity) }))
      .filter((p) => p.each > 0)
      .sort((a, b) => b.each - a.each);
    const pick = picks[0];
    if (pick) {
      let pods = freePods(next.game);
      while (pods > 0 && (quoteBuy(next.game, town, pick.goods, pods) ?? Infinity) > next.game.purse - keep) pods--;
      // Not past the pod where the next one would sell for less than it cost.
      while (pods > 0 && quoteSell(next.game, to, pick.goods, pods)! <= quoteBuy(next.game, town, pick.goods, pods)!) pods--;
      if (pods > 0) next = done(next, buy(next.game, town, pick.goods, pods), 'Buy');
    }
  }
  return { ship: next, flight };
}

export interface Crossing {
  ship: Ship;
  /** Why she did not sail, when she did not. */
  no?: string;
  days?: number;
  fuelKg?: number;
  met?: string;
}
/** Fly a crossing that is already paid for: cast off, answer whoever comes up astern, berth. */
export function cross(ship: Ship, captain: Captain, to: TownId, flight: Flight): Crossing {
  const from = towns[here(ship)];
  const there = towns[to];
  let next = idle(ship);
  const hold = courseHold(next.game, { from: from.world, to: there.world, seconds: flight.days * DAY, fuelKg: flight.fuelKg });
  if (hold) return { ship: { ...next, trail: [...next.trail, 'Held: ' + hold] }, no: hold };
  const start = next.game.at;
  const seconds = flight.days * DAY;
  let game = tick(next.game, told(next, start + 60, 'accelerating', from.world, from.au));
  let met: string | undefined;
  const step = DAY / 2;
  for (let t = step; t < seconds; t += step) {
    const share = t / seconds;
    game = tick(game, told(next, start + t, 'coasting', there.world, from.au + (there.au - from.au) * share, next.fuel - flight.fuelKg * share));
    if (game.meeting) {
      met = game.meeting.raider;
      const answer = captain.answer === 'run' ? run(game) : captain.answer === 'fight' ? fight(game) : payToll(game);
      if (!('no' in answer)) game = answer.game;
    }
  }
  const fuel = Math.max(0, next.fuel - flight.fuelKg);
  game = tick(game, { elapsed: start + seconds, world: there.world, phase: 'arrived', au: there.au, fuel });
  next = { game, fuel, trail: next.trail };
  return { ship: next, days: flight.days, fuelKg: flight.fuelKg, met };
}

/** One run as this captain flies it: jobs, stores, the crossing, and the hand-over at the other end. */
export function voyage(ship: Ship, captain: Captain, to: TownId, fly: Fly): Crossing {
  let next = takeJobs(ship, captain, to);
  let ready = provision(next, captain, to, fly);
  if (ready.no) {
    // Never stranded: with no money for the way, the board has a job paid in advance.
    const advance = board(ready.ship.game, here(ready.ship), ready.ship.fuel).find((o) => o.advance && !jobHold(ready.ship.game, o));
    if (!advance) return { ship: { ...ready.ship, trail: [...ready.ship.trail, 'Stuck: ' + ready.no] }, no: ready.no };
    next = done(ready.ship, accept(ready.ship.game, advance), 'Accept');
    next = idle(done(next, load(next.game, advance.id), 'Load'));
    to = advance.to;
    ready = provision({ ...next, trail: [...next.trail, 'Took the job paid in advance to ' + towns[to].name] }, captain, to, fly);
    if (ready.no) return { ship: { ...ready.ship, trail: [...ready.ship.trail, 'Stuck: ' + ready.no] }, no: ready.no };
  }
  const stillHeld = castOffHold(idle(ready.ship).game);
  if (stillHeld) return { ship: { ...ready.ship, trail: [...ready.ship.trail, 'Held: ' + stillHeld] }, no: stillHeld };
  const crossed = cross(ready.ship, captain, to, ready.flight!);
  return crossed.no ? crossed : { ...crossed, ship: settle(crossed.ship, captain) };
}

export interface Dig {
  ship: Ship;
  /** Count only the first site's ore, less the wages during its operation. */
  deed?: { site: string; price: number; pack: number; left: number; paidBackOnDay?: number; withPackOnDay?: number };
  purchases: { site: string; day: number }[];
  /** The purse at the end of each day. */
  purse: number[];
}
/** Days at Occator working claims: buy the cheapest deed the purse allows, fit a drill, dig, sell the ore here. */
export function workClaims(ship: Ship, days: number): Dig {
  let next = ship.game.owed >= 1 ? done(ship, payCrew(ship.game), 'Wages') : ship;
  const purse: number[] = [];
  const purchases: Dig['purchases'] = [];
  let deed: Dig['deed'];
  let earned = 0;
  let began = 0;
  for (let day = 0; day < days; day++) {
    if (!next.game.call!.berthPaid) next = done(next, payBerth(next.game), 'Berth');
    const holding = next.game.deeds.find((d) => leftIn(next.game, d) > 0);
    if (!holding) {
      // Keep the papers until the cabinet fills. Returning each spent deed
      // immediately let the simulation buy the same deposit over and over.
      if (next.game.deeds.length === MAX_DEEDS) next = done(next, sellBack(next.game, next.game.deeds[0].site), 'Hand back');
      const cheapest = listing(next.game).filter((s) => s.near === 'ceres')
        .map((site) => ({ site: site.id, ...claimBudget(next.game, site) })).sort((a, b) => a.price - b.price)[0];
      if (cheapest && cheapest.left >= 200) {
        next = applyMove(next, buyClaim(next.game, cheapest.site));
        if (cheapest.pack) next = applyMove(next, fitDrill(next.game, 'occator', 0));
        purchases.push({ site: cheapest.site, day: day + 1 });
        if (!deed) {
          deed = { ...cheapest };
          began = day;
        }
      }
    }
    const worked = next.game.deeds.find((d) => leftIn(next.game, d) > 0);
    if (worked && !next.game.craft[0].away && freePods(next.game) > 0) next = done(next, dig(next.game, 0, worked.site), 'Dig');
    next = wait(next, DAY);
    // Sell the ore here as it comes aboard: the hold is small.
    const sold = next.game.purse;
    for (const goods of goodsIds) {
      const pods = ownPods(next.game, goods);
      if (pods && siteOf(worked?.site ?? '')?.ore === goods) next = done(next, sell(next.game, 'occator', goods, pods), 'Sell ore');
    }
    if (next.game.owed >= 1 && next.game.purse > 0) next = done(next, payCrew(next.game), 'Wages');
    if (deed && purchases.length === 1 && worked?.site === deed.site) {
      earned += next.game.purse - sold;
      if (deed.paidBackOnDay === undefined && earned >= deed.price) deed.paidBackOnDay = day - began + 1;
      if (deed.withPackOnDay === undefined && earned >= deed.price + deed.pack) deed.withPackOnDay = day - began + 1;
    }
    purse.push(next.game.purse);
  }
  return { ship: next, deed, purchases, purse };
}
