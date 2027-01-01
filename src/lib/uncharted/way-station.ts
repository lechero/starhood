import { dateOf, towns, USUAL_JD } from './towns';
import { fuelMoney, wayOn, type WayStation } from './anchorages';
import { massOf } from './game';
import { daysAboard, fillQuote, storesQuote } from './harbour';
import { book, pay } from './money';
import { cr, daysOf, did, no, type Did, type Game, type LineId } from './types';
import { lines, offerAt } from './upgrades';
import { say } from './words';
import { fitLine, hullQuote, mendHull } from './yard';

// The counter of a way station: fuel, stores, the slip and refits. It works
// like a harbour office with one rule more. There is no work to be had here,
// so what she needs to reach a port stays in the purse until it is in the tank.

/** What the crossing to the port that costs the least fuel takes, and the credits that are kept back for it. */
export function leaving(game: Game, stop: WayStation, fuelKg: number) {
  const on = wayOn(game, stop, massOf(game), dateOf(game) ?? USUAL_JD);
  const kept = fuelMoney(stop, on, fuelKg);
  return { on, kept, spare: Math.max(0, game.purse - kept), port: on && towns[on.town].name };
}
/** The purse as the counter sees it for everything but fuel. */
const spending = (game: Game, stop: WayStation, fuelKg: number): Game => ({
  ...game,
  purse: leaving(game, stop, fuelKg).spare,
});
/** Why something cannot be paid for: the purse is too thin, or the rest of it is for fuel. */
export const keepSay = (game: Game, stop: WayStation, fuelKg: number) => {
  const { kept, port } = leaving(game, stop, fuelKg);
  return kept && port ? cr(kept) + ' stays in the purse for the fuel to ' + port + '.' : 'The purse does not cover it.';
};

export const stopFuel = (game: Game, stop: WayStation, fuelKg: number, wantKg?: number) =>
  fillQuote(game, stop.fuelPerTonne, fuelKg, wantKg);
export function buyStopFuel(game: Game, stop: WayStation, kg: number): Did {
  if (kg <= 0) return no('The tanks are full.');
  const cost = Math.round((kg * stop.fuelPerTonne) / 1000);
  const tonnes = (kg / 1000).toFixed(1);
  return pay(
    game,
    'Fuel',
    say.booking('fuel', { tonnes, town: stop.name }),
    cost,
    tonnes + ' t aboard for ' + cr(cost) + '.',
  );
}

/** A ship that cannot pay for the way to a port is filled for what she has: nobody is left at a balance point. */
export function lastFill(game: Game, stop: WayStation, fuelKg: number) {
  const { on, kept, port } = leaving(game, stop, fuelKg);
  if (!on || kept <= game.purse) return;
  return { kg: Math.ceil(on.fuelKg - fuelKg), cost: game.purse, port: port! };
}
export function takeLastFill(game: Game, stop: WayStation, kg: number): Did {
  const paid = book(
    game,
    'Fuel',
    say.booking('fuel', { tonnes: (kg / 1000).toFixed(1), town: stop.name }),
    -game.purse,
  );
  return did(paid, 'Filled for the way to a port, for what was in the purse. They do that for everybody.');
}

export const stopStores = (game: Game, stop: WayStation, fuelKg: number, days?: number) =>
  storesQuote(spending(game, stop, fuelKg), stop.provisionsPerHeadDay, days);
export function buyStopStores(game: Game, stop: WayStation, fuelKg: number, days?: number): Did {
  const q = stopStores(game, stop, fuelKg, days);
  if (q.full)
    return no('The stores are full: ' + daysOf(Math.floor(daysAboard(game))) + ' for ' + q.heads + ' aboard.');
  if (!q.units) return no(keepSay(game, stop, fuelKg));
  const next = book(game, 'Provisions', say.booking('stores', { heads: q.heads, town: stop.name }), -q.cost);
  return did(
    { ...next, provisions: next.provisions + q.units, short: false },
    'Stores for ' + daysOf(Math.floor(q.days)) + ' aboard, ' + cr(q.cost) + '.',
  );
}

export const stopRepair = (game: Game, stop: WayStation, fuelKg: number) =>
  hullQuote(spending(game, stop, fuelKg), stop.repair!);
export function repairAtStop(game: Game, stop: WayStation, fuelKg: number): Did {
  if (!stop.repair) return no('Nobody at ' + stop.name + ' mends a hull.');
  const q = stopRepair(game, stop, fuelKg);
  if (!q.worn) return no('Her hull is sound: ' + game.hull + ' of ' + q.max + ' points.');
  if (!q.points) return no(keepSay(game, stop, fuelKg));
  return did(
    mendHull(game, stop.name, q),
    q.points + ' points mended for ' + cr(q.cost) + '. She is on the slip for ' + q.hours + ' h.',
  );
}

/** What a yard here fits next, line by line: only what it can do. */
export const stopRefits = (game: Game, stop: WayStation) =>
  (Object.keys(lines) as LineId[]).map((id) => offerAt(game, stop, id)).filter((offer) => offer.next && !offer.hold);
export function refitAtStop(game: Game, stop: WayStation, fuelKg: number, id: LineId): Did {
  const offer = offerAt(game, stop, id);
  if (offer.price && offer.price > leaving(game, stop, fuelKg).spare && offer.price <= game.purse)
    return no(keepSay(game, stop, fuelKg));
  return fitLine(game, stop.name, offer);
}
