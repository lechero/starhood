import { wayStation } from './anchorages';
import { deedAt, hasBay } from './bays';
import { siteOf } from './claims';
import { enter, lineOf, tell } from './company-books';
import { BEST, type Stop } from './company-types';
import { asTown, canFly, placeName, shipOf, worldAt } from './lines';
import { hullClasses, working, type OldShip } from './old-hulls';
import { fleetPay } from './old-ships';
import { hasteShare, yardShare } from './powers-standing';
import { nextIn, slots, stepDays, stepPrice, withStep, type Level, type Refit, type SlotId, type Step } from './refits';
import { towns } from './towns';
import { cr, DAY, daysOf, did, no, type Did, type Game } from './types';

// Who refits a ship of the company, what it costs, and when it is done. A ship
// on a line has it done at the next stop with a yard, and stays there so many
// days longer. One that is for hire goes into the yard where she lies.

type At = { place: string; level: number; asks: number };
/** What our own people at a slip ask, next to a yard in port. */
export const SLIP_ASKS = 0.75;
/** What a place can do: a port as far as its yard goes, a hull works and a slip of ours everything. */
export function yardAt(game: Game, place: string, at = game.at): At | undefined {
  const town = asTown(place), stop = wayStation(place);
  if (town) return towns[town].yard ? { place, level: towns[town].yard, asks: yardShare(game, town) } : undefined;
  if (stop) return stop.works ? { place, level: 3, asks: stop.works } : undefined;
  return hasBay(deedAt(game, place), 'slip', at) ? { place, level: 3, asks: SLIP_ASKS } : undefined;
}
/** Days in the yard there: one where we have a slot of our own begins at once. */
const daysIn = (game: Game, ship: OldShip, step: Step, place = '') => Math.max(1, Math.round(stepDays(ship, step) * hasteShare(game, asTown(place))));
const cheapest = (yards: (At | undefined)[], level: number) => yards.filter((y): y is At => !!y && y.level >= level).sort((a, b) => a.asks - b.asks)[0];
/** The yards a ship can get to: those on her line, or round the world where she lies. */
function yardsOf(game: Game, ship: OldShip, stops: readonly Stop[] | undefined) {
  if (stops) return [...new Set(stops.flatMap((s) => (s.at === BEST ? game.tally.visited : [s.at])))].map((place) => yardAt(game, place));
  const lies = ship.berth ?? ship.works;
  return [lies, ...(Object.keys(towns) as (keyof typeof towns)[]).filter((t) => towns[t].world === worldAt(lies)), ...game.deeds.map((d) => d.site).filter((site) => siteOf(site)?.near === lies)].map((place) => yardAt(game, place));
}
export const yardName = (game: Game, place: string) => wayStation(place)?.name ?? placeName(game, place);
/** An order that is not done yet: it waits for her to call, or she is in the yard. */
export const refitOf = (game: Pick<Game, 'at'>, ship: OldShip): Refit | undefined => (ship.refit && (ship.refit.until ?? Infinity) > game.at ? ship.refit : undefined);
/** Days she is still in the yard at a moment. */
export const yardDays = (ship: OldShip, t: number) => Math.max(0, ((ship.refit?.until ?? 0) - t) / DAY);

export interface Offer { slot: SlotId; level: Level; step: Step; price: number; days: number; yard?: string; asks: number; hold?: string }
const NOBODY = 'Highport and Phobos Yard do all of it, Shackleton the first two steps, Occator the first, and a slip of ours everything.';
/** The next step in a place aboard, where it would be done, what it costs, and why not. */
export function refitOffer(game: Game, ship: OldShip, slot: SlotId): Offer | undefined {
  const step = nextIn(ship, slot), level = ((ship.fit?.[slot] ?? 0) + 1) as Level;
  if (!step) return;
  const line = lineOf(game, ship.id), yard = cheapest(yardsOf(game, ship, line?.stops), level), price = stepPrice(ship, step, yard?.asks), now = refitOf(game, ship), c = game.company;
  const hold = !c ? 'The company comes first. The registrar at Occator Exchange enters it.'
    : !hullClasses[ship.hull].trim || !canFly(ship) ? 'She stays where she is put.'
    : !line && !working(game, ship) ? 'She is not ready for it.'
    : now ? (now.until ? 'She is in the yard already.' : 'One thing at a time. She waits for ' + slots[now.slot].steps[now.level - 1].name.toLowerCase() + ' already.')
    : !yard ? (line ? 'No yard on her line does this. ' : 'No yard where she lies does this. ') + NOBODY
    : c.account < price ? 'The account is ' + cr(price - Math.max(0, c.account)) + ' short.'
    : undefined;
  return { slot, level, step, price, days: daysIn(game, ship, step, yard?.place), yard: yard?.place, asks: yard?.asks ?? 1, hold };
}
const put = (game: Game, ship: OldShip): Game => ({ ...game, oldShips: game.oldShips!.map((s) => (s.id === ship.id ? ship : s)) });

/** Order the next step in a place aboard. It is paid out of the account at once. */
export function orderRefit(game: Game, id: string, slot: SlotId): Did {
  const ship = shipOf(game, id), offer = ship && refitOffer(game, ship, slot);
  if (!ship || !offer) return no('There is nothing more to fit there.');
  if (offer.hold) return no(offer.hold);
  const { price, level, days, step } = offer, line = lineOf(game, id), yard = yardName(game, offer.yard!);
  const refit: Refit = { slot, level, cr: price, at: offer.yard };
  const paid = enter(game, 'yard', -price), cost = ship.cost + price;
  if (line && !line.laid) return did(put(paid, { ...ship, cost, refit }), step.name + ' for ' + ship.name + ', paid. ' + yard + ' fits it when she next calls, in ' + daysOf(days) + '.');
  if (line) {
    const next = put(paid, { ...ship, cost, refit });
    // She lies still. Here it begins at once, and anywhere else it waits for her.
    const begun = beginRefit(next, id, line.to, game.at);
    return did(begun, step.name + ' for ' + ship.name + ', paid. ' + (begun === next ? yard + ' fits it when she next calls.' : 'They begin tonight, and take ' + daysOf(days) + '.'));
  }
  // What she earned for others until today is ours, and goes on when she is out again.
  const owing = fleetPay(game).rows.find((r) => r.id === id)?.cr ?? 0, until = game.at + days * DAY;
  return did(put(enter(paid, 'hire', owing), { ...withStep(ship, slot), cost, ready: until, paid: until, refit: { ...refit, until } }), ship.name + ' is in the yard at ' + yard + '. ' + step.name + ', in ' + daysOf(days) + '.');
}
/** She calls somewhere: an order that waits for a yard like this one is begun, and she has it from here on. */
export function beginRefit(game: Game, id: string, place: string, t: number): Game {
  const ship = shipOf(game, id), refit = ship?.refit;
  if (!ship || !refit || refit.until !== undefined) return game;
  const yard = yardAt(game, place, t);
  if (!yard || yard.level < refit.level || (refit.at && refit.at !== place)) return game;
  const step = slots[refit.slot].steps[refit.level - 1], days = daysIn(game, ship, step, place);
  return tell(put(game, { ...withStep(ship, refit.slot), refit: { ...refit, until: t + days * DAY } }), ship.name + ' is in the yard at ' + yardName(game, place) + ' for ' + daysOf(days) + ': ' + step.name.toLowerCase() + '.', t, id);
}
/** An order nobody has begun is paid back whole. */
function payBack(game: Game, ship: OldShip): Game {
  const { refit, ...rest } = ship;
  return refit && refit.until === undefined ? put(enter(game, 'yard', refit.cr), { ...rest, cost: ship.cost - refit.cr }) : game;
}
export function cancelRefit(game: Game, id: string): Did {
  const ship = shipOf(game, id), now = ship && refitOf(game, ship);
  if (!now) return no('Nothing is ordered for her.');
  if (now.until !== undefined) return no('They have begun. Half a refit is worse than none.');
  return did(payBack(game, ship), cr(now.cr) + ' is back in the account.');
}
/** After new stops, or without any: an order for a yard she no longer calls at is paid back. */
export function keepOrder(game: Game, id: string): Game {
  const ship = shipOf(game, id), refit = ship?.refit;
  if (!ship || !refit || refit.until !== undefined) return game;
  const stops = lineOf(game, id)?.stops;
  return stops && yardsOf(game, ship, stops).some((y) => y?.place === refit.at) ? game : payBack(game, ship);
}
