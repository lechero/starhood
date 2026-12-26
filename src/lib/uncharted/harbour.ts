import { has, heads, wagesPerDay } from './crew';
import { book, pay, short } from './money';
import { sheet } from './upgrades';
import { cr, daysOf, did, no, type Did, type Game, type TownId } from './types';
import { towns } from './towns';

// The harbour office: fuel, provisions, the berth and the ship's papers.
// Fuel is not free here. Every number shown is the number that is booked.

/** What filling the tanks comes to: as much as the purse allows. */
export function fuelQuote(game: Game, town: TownId, fuelKg: number, wantKg = Infinity) {
  const perKg = towns[town].fuelPerTonne / 1000;
  const room = Math.max(0, sheet(game).tankKg - fuelKg);
  const afford = Math.floor(game.purse / perKg);
  const kg = Math.max(0, Math.floor(Math.min(room, wantKg, afford)));
  return { kg, cost: Math.round(kg * perKg), room, full: room < 1, perTonne: towns[town].fuelPerTonne, partial: kg < Math.floor(Math.min(room, wantKg)) };
}
/** Book fuel that has come aboard. The deck puts the kilograms in the tank. */
export function buyFuel(game: Game, town: TownId, kg: number): Did {
  if (kg <= 0) return no('The tanks are full.');
  const cost = Math.round((kg * towns[town].fuelPerTonne) / 1000);
  return pay(game, 'Fuel', (kg / 1000).toFixed(1) + ' t of fuel at ' + towns[town].name, cost, (kg / 1000).toFixed(1) + ' t aboard for ' + cr(cost) + '.');
}

export const daysAboard = (game: Game) => game.provisions / heads(game);
/** What bringing the stores up to so many days costs, for the heads aboard now. */
export function provisionsQuote(game: Game, town: TownId, days = sheet(game).provisionsDays) {
  const want = Math.min(days, sheet(game).provisionsDays) * heads(game);
  const need = Math.max(0, Math.ceil(want - game.provisions));
  const price = towns[town].provisionsPerHeadDay;
  const afford = Math.floor(game.purse / price);
  const units = Math.min(need, afford);
  return { units, cost: units * price, days: (game.provisions + units) / heads(game), limit: sheet(game).provisionsDays, heads: heads(game), partial: units < need, full: need === 0 };
}
export function buyProvisions(game: Game, town: TownId, days?: number): Did {
  const q = provisionsQuote(game, town, days);
  if (q.full) return no('The stores are full: ' + daysOf(Math.floor(daysAboard(game))) + ' for ' + q.heads + ' aboard.');
  if (!q.units) return no('You are ' + cr(short(game, towns[town].provisionsPerHeadDay)) + ' short for a day of stores.');
  const next = book(game, 'Provisions', 'Stores for ' + q.heads + ' at ' + towns[town].name, -q.cost);
  return did(
    { ...next, provisions: next.provisions + q.units, short: false },
    'Stores for ' + daysOf(Math.floor(q.days)) + ' aboard, ' + cr(q.cost) + '.',
  );
}

/** The fee for this call. Sefa knows a clerk at Highport. */
export function berthFee(game: Game, town: TownId) {
  const fee = towns[town].berthFee;
  return town === 'highport' && has(game, 'sefa-lindqvist') ? Math.round(fee / 2) : fee;
}
export function payBerth(game: Game): Did {
  const call = game.call;
  if (!call) return no('She is not at a berth.');
  if (call.berthPaid) return no('The berth is paid for this call.');
  const fee = berthFee(game, call.town);
  const paid = pay(game, 'Berth', 'Berth at ' + towns[call.town].name, fee, 'Berth paid: ' + cr(fee) + '.');
  if ('no' in paid) return paid;
  return did({ ...paid.game, call: { ...call, berthPaid: true } }, paid.say);
}

/** Pay the crew what they are owed, or as much of it as the purse holds. */
export function payCrew(game: Game): Did {
  if (game.owed < 1) return no('Nobody is owed anything.');
  const amount = Math.min(Math.round(game.owed), game.purse);
  if (!amount) return no('The purse is empty. The crew will wait, and will not cast off.');
  const next = book(game, 'Wages', 'Wages for ' + game.crew.length + ' at ' + cr(wagesPerDay(game)) + ' a day', -amount);
  const left = Math.round(game.owed) - amount;
  return did({ ...next, owed: left }, left ? cr(amount) + ' paid. ' + cr(left) + ' is still owed.' : 'The crew is paid: ' + cr(amount) + '.');
}

export const RENAME_FEE = 50;
export function cleanName(raw: string) {
  const name = raw.replace(/\s+/g, ' ').trim();
  if (name.length < 2) return { no: 'A name needs at least 2 characters.' };
  if (name.length > 24) return { no: 'A name can be 24 characters at most.' };
  if (!/^[\p{L}\p{N} '’-]+$/u.test(name)) return { no: 'Letters, digits, spaces, a hyphen and an apostrophe only.' };
  return { name };
}
/** Rename her: free the first time, a fee after that. */
export function rename(game: Game, raw: string): Did {
  const checked = cleanName(raw);
  if ('no' in checked) return no(checked.no!);
  if (checked.name === game.name) return no('That is her name already.');
  const fee = game.renamed ? RENAME_FEE : 0;
  const paid = fee ? pay(game, 'Papers', 'Renamed her ' + checked.name, fee) : did(game);
  if ('no' in paid) return paid;
  return did(
    { ...paid.game, name: checked.name!, renamed: game.renamed + 1 },
    'She is ' + checked.name + ' from today' + (fee ? ', for ' + cr(fee) + '.' : '. The first change is free.'),
  );
}
