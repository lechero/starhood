import { enter, tell } from './company-books';
import { hosePrice, moveFuel, portTanks } from './fuel-market';
import type { FuelTank, TankSize } from './fuel-types';
import { towns } from './towns';
import { cr, DAY, did, no, type Did, type Game, type TownId } from './types';

// A tank of ours at a port. It is filled at the hose when fuel is cheap, and
// sold into the same hose when a convoy has emptied the port. Ships of ours
// fill up from it. What came out of a hose stays in tanks: nobody puts it into
// pods, so it never goes to the exchange.

export const tankSizes: Record<TankSize, { t: number; rent: number; build: number; keep: number; name: string }> = {
  1: { t: 200, rent: 3, build: 2_400, keep: 1, name: 'One sphere' },
  2: { t: 400, rent: 5, build: 4_200, keep: 1, name: 'Two spheres' },
  3: { t: 800, rent: 9, build: 7_500, keep: 2, name: 'Four spheres' },
};
export const tankSizeIds: TankSize[] = [1, 2, 3];
/** What the harbour keeps of a price, whichever way the fuel goes. */
export const HOSE_CUT = 0.02;
/** The share of a tank that goes through the hose in a day, when an order says so. */
const FLOW = 0.25;
/** What can be ordered: how far off the usual price, in hundredths, and how much stays for our own ships. */
export const buyOrders = [undefined, 5, 10, 15] as const, sellOrders = [undefined, 10, 20, 30] as const, keepOrders = [undefined, 1 / 3, 1] as const;

export const tanksOf = (game: Pick<Game, 'company'>): FuelTank[] => game.company?.fuel?.tanks ?? [];
export const tankAt = (game: Pick<Game, 'company'>, town: TownId | undefined) => (town ? tanksOf(game).find((t) => t.town === town) : undefined);
export const tankRoom = (tank: FuelTank) => Math.max(0, tankSizes[tank.size].t - tank.t);
const withTanks = (game: Game, tanks: FuelTank[]): Game => ({ ...game, company: { ...game.company!, fuel: { ...game.company!.fuel, tanks } } });
const putTank = (game: Game, tank: FuelTank) => withTanks(game, tanksOf(game).map((t) => (t.town === tank.town ? tank : t)));
/** Every tonne in a tank costs the same. */
const less = (tank: FuelTank, t: number): FuelTank => { const left = Math.max(0, tank.t - t); return { ...tank, t: Math.round(left * 100) / 100, cost: tank.t ? Math.round((tank.cost * left) / tank.t) : 0 }; };
export const costEach = (tank: FuelTank) => (tank.t > 0 ? Math.round(tank.cost / tank.t) : 0);
/** The hose price once so many tonnes have gone in (plus) or out. A large order pays for what it does to a small port, so nobody earns on his own waves. */
const priceAfter = (game: Game, town: TownId, t: number, at: number) => hosePrice(town, moveFuel(game, town, t, at), at);
export const tankBuys = (game: Game, town: TownId, at = game.at, t = 0) => priceAfter(game, town, -t, at) * (1 + HOSE_CUT);
export const tankSells = (game: Game, town: TownId, at = game.at, t = 0) => priceAfter(game, town, t, at) * (1 - HOSE_CUT);

/** Why we cannot have such a tank at a port, or nothing. */
export function tankHold(game: Game, town: TownId, size: TankSize, own: boolean): string | undefined {
  const c = game.company, kind = tankSizes[size];
  if (!c) return 'The company comes first. The registrar at Occator Exchange enters it.';
  if (!game.tally.visited.includes(town)) return 'Nobody knows us at ' + towns[town].name + ' yet.';
  if (size > 1 && kind.t > portTanks[town].holds / 2) return towns[town].name + ' has no room for that many.';
  const has = tankAt(game, town);
  if (has && has.size >= size && (has.own || !own)) return 'We have that one.';
  if (has && has.size > size) return 'It is smaller than the one we have.';
  if (own && c.account < kind.build) return 'The account is ' + cr(kind.build - Math.max(0, c.account)) + ' short.';
}
/** Rent a tank at a port, or build one. What is in the old one goes along. */
export function takeTank(game: Game, town: TownId, size: TankSize, own = false): Did {
  const hold = tankHold(game, town, size, own);
  if (hold) return no(hold);
  const old = tankAt(game, town), kind = tankSizes[size];
  const tank: FuelTank = { ...(old ?? { town, since: game.at, t: 0, cost: 0, buy: 5, sell: 10 }), size, own: own || undefined };
  const next = withTanks(own ? enter(game, 'tanks', -kind.build) : game, [...tanksOf(game).filter((t) => t !== old), tank]);
  return did(tell(next, own ? 'We have built tanks at ' + towns[town].name + ', for ' + kind.t + ' t.' : 'We rent tanks at ' + towns[town].name + ', for ' + kind.t + ' t.'), kind.name + ' at ' + towns[town].name + (own ? ' for ' + cr(kind.build) + '.' : ', ' + cr(kind.rent) + ' a day.'));
}
/** Give it up. What is in it goes to the port, and for one that we built half is paid back. */
export function dropTank(game: Game, town: TownId): Did {
  const tank = tankAt(game, town);
  if (!tank) return no('We have no tank there.');
  const sold = sellFuel(game, town, tank.t, game.at), back = tank.own ? Math.round(tankSizes[tank.size].build / 2) : 0;
  const next = enter(sold.game, 'tanks', back);
  return did(withTanks(next, tanksOf(next).filter((t) => t.town !== town)), 'We have no tank at ' + towns[town].name + ' any more.' + (sold.cr || back ? ' ' + cr(sold.cr + back) + ' came back.' : ''));
}
function buyFuelIn(game: Game, town: TownId, want: number, at: number): { game: Game; t: number; cr: number } {
  const tank = tankAt(game, town)!, most = Math.min(want, tankRoom(tank)), funds = Math.max(0, game.company!.account);
  const t = Math.floor(Math.min(most, funds / tankBuys(game, town, at, most)));
  if (t < 1) return { game, t: 0, cr: 0 };
  const cost = Math.round(t * tankBuys(game, town, at, t));
  const next = putTank(enter(game, 'tanks', -cost, at), { ...tank, t: tank.t + t, cost: tank.cost + cost });
  return { game: moveFuel(next, town, -t, at), t, cr: cost };
}
function sellFuel(game: Game, town: TownId, want: number, at: number): { game: Game; t: number; cr: number } {
  const tank = tankAt(game, town)!, t = Math.min(want, tank.t);
  if (t < 0.5) return { game, t: 0, cr: 0 };
  const gain = Math.round(t * tankSells(game, town, at, t));
  return { game: moveFuel(putTank(enter(game, 'pumps', gain, at), less(tank, t)), town, t, at), t, cr: gain };
}
/** Fill it, or sell out of it, by radio. */
export function fillTank(game: Game, town: TownId, t = Infinity): Did {
  if (!tankAt(game, town)) return no('We have no tank there.');
  if (tankRoom(tankAt(game, town)!) < 1) return no('It is full.');
  const done = buyFuelIn(game, town, t, game.at);
  return done.t ? did(done.game, Math.round(done.t) + ' t for ' + cr(done.cr) + '.') : no('The account does not have it.');
}
export function emptyTank(game: Game, town: TownId, t = Infinity): Did {
  const tank = tankAt(game, town);
  if (!tank) return no('We have no tank there.');
  const done = sellFuel(game, town, t, game.at), cost = Math.round((tank.cost * done.t) / (tank.t || 1)), over = done.cr - cost;
  return done.t ? did(done.game, Math.round(done.t) + ' t for ' + cr(done.cr) + ', ' + cr(Math.abs(over)) + (over < 0 ? ' under' : ' over') + ' what it cost.') : no('There is nothing in it.');
}
/** The orders for the man at the valve. */
export function orderTank(game: Game, town: TownId, order: Pick<FuelTank, 'buy' | 'sell' | 'keep'>): Did {
  const tank = tankAt(game, town);
  return tank ? did(putTank(game, { ...tank, ...order }), 'The valve at ' + towns[town].name + ' has its orders.') : no('We have no tank there.');
}
/** Propellant off a ship of ours, as far as the tank takes it. It costs nothing in the books: we made it. */
export function pourIn(game: Game, town: TownId, pods: number, cost = 0): { game: Game; taken: number } {
  const tank = tankAt(game, town), taken = tank ? Math.floor(Math.min(pods, tankRoom(tank))) : 0;
  return taken < 1 ? { game, taken: 0 } : { game: putTank(game, { ...tank!, t: tank!.t + taken, cost: tank!.cost + cost }), taken };
}
/** Fuel for a ship of ours out of our own tank. */
export const hasFuel = (game: Game, town: TownId | undefined, t: number) => (tankAt(game, town)?.t ?? 0) >= t;
export const drawFuel = (game: Game, town: TownId, t: number): Game => { const tank = tankAt(game, town); return tank ? putTank(game, less(tank, t)) : game; };

/** A day at the valves: rent, and what the orders say. */
export function tanksDay(game: Game, at: number, dry = false): Game {
  let next = game;
  for (const { town } of tanksOf(game)) {
    const tank = tankAt(next, town)!, kind = tankSizes[tank.size], floor = (tank.keep ?? 0) * kind.t;
    const out = Math.min(tank.t - floor, kind.t * FLOW), into = Math.min(tankRoom(tank), kind.t * FLOW), { fuelPerTonne } = towns[town], now = next;
    // By the price there is when it is done.
    const off = (t: number) => (priceAfter(now, town, t, at) / fuelPerTonne - 1) * 100;
    next = enter(next, 'tanks', -(tank.own ? kind.keep : kind.rent), at);
    const sells = tank.sell !== undefined && out > 0.5 && off(out) >= tank.sell, buys = tank.buy !== undefined && into >= 1 && off(-into) <= -tank.buy;
    if (sells) {
      const done = sellFuel(next, town, out, at);
      next = done.game;
      if (!dry && done.t && tankAt(next, town)!.t <= floor + 0.5) next = tell(next, 'Fuel is dear at ' + towns[town].name + '. We sold what we had there, the last of it at ' + cr(Math.round(done.cr / done.t)) + ' a tonne.', at, 'tank/' + town);
    } else if (buys) {
      next = buyFuelIn(next, town, into, at).game;
      const now = tankAt(next, town)!;
      if (!dry && now.t > tank.t && tankRoom(now) < 1) next = tell(next, 'Fuel is cheap at ' + towns[town].name + '. Our tanks there are full, at ' + cr(costEach(now)) + ' a tonne.', at, 'tank/' + town);
    }
  }
  return next;
}
/** What lies in our tanks, at the price on the board. */
export const tanksWorth = (game: Game) => Math.round(tanksOf(game).reduce((n, t) => n + t.t * towns[t.town].fuelPerTonne + (t.own ? tankSizes[t.size].build / 2 : 0), 0));
export const tankDays = (tank: FuelTank, now: number) => Math.floor((now - tank.since) / DAY);
