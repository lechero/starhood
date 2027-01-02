import { has, heads, wagesPerDay } from './crew';
import { built, LOOP_SHARE } from './engine-room';
import { storesHold } from './larder';
import { book, pay, short } from './money';
import { sheet } from './upgrades';
import { cr, daysOf, did, no, type Did, type Game, type TownId } from './types';
import { burnerOf, engineIn, engines } from './engines';
import { classLoad, dateOf, towns, typicalBurn, typicalDays, USUAL_JD } from './towns';
import { burnOf, leg } from './legs';
import { captainPays, moveFuel } from './fuel-market';
import { LOW_DRIVES } from '../flight/controls';
import type { MassProfile } from '../flight/fuel';
import { magpie } from './ship';
import { answer, say } from './words';
import { berthShare } from './powers-standing';
import { tonnes } from './readings';

// The harbour office: fuel, provisions, the berth and the ship's papers.
// Fuel is not free here. Every number shown is the number that is booked.

/** The same conservative estimate for Navigation, Pip and the harbour counter.
 * typicalBurn is a fraction of the original Magpie tank, even after a refit. */
export function crossingSupplies(game: Game, from: TownId, to: TownId) {
  const engine = engineIn(game), own = engine === engines.twins ? undefined : burnerOf(game);
  // Another engine than the builder's flies her own days, on her own fuel.
  const way = own && leg(towns[from].world, towns[to].world, dateOf(game) ?? USUAL_JD, 1, own.pace);
  const days = Math.ceil(way ? way.days : typicalDays(from, to, game));
  const fuelKg = Math.ceil(way ? burnOf(way.deltaV, { ...classLoad, dryKg: classLoad.dryKg + engine.mass, trim: own!.gives }) : typicalBurn(from, to, game) * magpie.tankKg);
  const limit = sheet(game).provisionsDays;
  // Pip recommends one day in reserve. The port offers up to three spare.
  return { days, fuelKg, minimum: Math.min(days + 1, limit), stores: Math.min(days + 3, limit) };
}

/** The fastest economy setting below this one that should fly her there on the
 * fuel aboard, for the load she has. The estimate is good to one part in
 * ten at these settings, so that much is kept back. */
export function gentlerCrossing(game: Game, mass: MassProfile, from: TownId, to: TownId, below: number, fuel: number) {
  const jd = dateOf(game) ?? USUAL_JD;
  for (const drive of LOW_DRIVES.toReversed()) {
    if (drive >= below) continue;
    const { days, deltaV } = leg(towns[from].world, towns[to].world, jd, drive, mass.pace);
    const fuelKg = burnOf(deltaV, mass, fuel, drive);
    if (fuelKg * 1.1 < fuel) return { drive, days, fuelKg };
  }
}

/** The local price for a delivery, rounded once to whole credits. With a game it is the price of the day, without one what the board says on a quiet day. */
export function fuelCost(town: TownId, kg: number, game?: Game) {
  return Math.round(kg * (game ? captainPays(game, town) : towns[town].fuelPerTonne) / 1000);
}

/** What filling the tanks comes to: as much as the purse allows. */
export function fuelQuote(game: Game, town: TownId, fuelKg: number, wantKg = Infinity) {
  return fillQuote(game, captainPays(game, town), fuelKg, wantKg);
}
/** The same at a price by the tonne, wherever the hose is. */
export function fillQuote(game: Game, perTonne: number, fuelKg: number, wantKg = Infinity) {
  const room = Math.max(0, sheet(game).tankKg - fuelKg);
  const afford = Math.floor(game.purse * 1000 / perTonne);
  const kg = Math.max(0, Math.floor(Math.min(room, wantKg, afford)));
  return { kg, cost: Math.round(kg * perTonne / 1000), room, full: room < 1, perTonne, partial: kg < Math.floor(Math.min(room, wantKg)) };
}
/** Book fuel that has come aboard. The deck puts the kilograms in the tank. */
export function buyFuel(game: Game, town: TownId, kg: number): Did {
  if (kg <= 0) return no(answer(game, town, 'harbour', 'full', 'The tanks are full.'));
  const cost = fuelCost(town, kg, game);
  const paid = pay(game, 'Fuel', say.booking('fuel', { fuel: tonnes(kg), town: towns[town].name }), cost, answer(game, town, 'harbour', 'fuel', tonnes(kg) + ' aboard for ' + cr(cost) + '.'));
  return 'no' in paid ? no(answer(game, town, 'harbour', 'short', paid.no)) : did(moveFuel(paid.game, town, -kg / 1000), paid.say);
}

/** Quiet running keeps the ship warm and the water going round: so much more of the stores each day. */
export const QUIET_STORES = 1.25;
/** Heads she feeds a day, as the stores count them. */
export const mouths = (game: Game) => heads(game) * (game.inPort ? 1 : (game.quiet ? QUIET_STORES : 1) * (built(game, 'loop') ? LOOP_SHARE : 1));
export const daysAboard = (game: Game) => game.provisions / mouths(game);
/** What bringing the stores up to so many days costs, for the heads aboard now. */
export function provisionsQuote(game: Game, town: TownId, days?: number) {
  return storesQuote(game, towns[town].provisionsPerHeadDay, days);
}
/** The same at a price by the head and day. */
export function storesQuote(game: Game, price: number, days = sheet(game).provisionsDays) {
  const want = Math.min(days, sheet(game).provisionsDays) * heads(game);
  const need = Math.max(0, Math.ceil(want - game.provisions));
  const afford = Math.floor(game.purse / price);
  const units = Math.min(need, afford);
  return { units, cost: units * price, days: (game.provisions + units) / heads(game), limit: sheet(game).provisionsDays, heads: heads(game), partial: units < need, full: need === 0 };
}
export function buyProvisions(game: Game, town: TownId, days?: number): Did {
  const q = provisionsQuote(game, town, days);
  if (q.full) return no(answer(game, town, 'harbour', 'full', 'The stores are full: ' + daysOf(Math.floor(daysAboard(game))) + ' for ' + q.heads + ' aboard.'));
  if (!q.units) return no(answer(game, town, 'harbour', 'short', 'You are ' + cr(short(game, towns[town].provisionsPerHeadDay)) + ' short for a day of stores.'));
  const next = book(game, 'Provisions', say.booking('stores', { heads: q.heads, town: towns[town].name }), -q.cost);
  return did(
    { ...next, provisions: next.provisions + q.units, short: false },
    answer(game, town, 'harbour', 'stores', 'Stores for ' + daysOf(Math.floor(q.days)) + ' aboard, ' + cr(q.cost) + '.'),
  );
}

/** The fee for this call. Sefa knows a clerk at Highport. */
export function berthFee(game: Game, town: TownId) {
  const fee = towns[town].berthFee;
  return Math.round((town === 'highport' && has(game, 'sefa-lindqvist') ? fee / 2 : fee) * berthShare(game, town));
}
/** Reserve the unpaid berth and any wages still owing after arrival. */
export function portDues(game: Game) {
  return Math.round(game.owed) + (game.call && !game.call.berthPaid ? berthFee(game, game.call.town) : 0);
}
export function payBerth(game: Game): Did {
  const call = game.call;
  if (!call) return no('She is not at a berth.');
  if (call.berthPaid) return no('Docking fees are paid for this call.');
  const fee = berthFee(game, call.town);
  const paid = pay(game, 'Berth', say.booking('berth', { town: towns[call.town].name }), fee, answer(game, call.town, 'harbour', 'berth', 'Docking fees paid · ' + cr(fee) + '.'));
  if ('no' in paid) return no(answer(game, call.town, 'harbour', 'short', paid.no));
  return did({ ...paid.game, call: { ...call, berthPaid: true } }, paid.say);
}

/** Pay the crew what they are owed, or as much of it as the purse holds. */
export function payCrew(game: Game): Did {
  if (Math.round(game.owed) < 1) return no('Nobody is owed anything.');
  const amount = Math.min(Math.round(game.owed), game.purse);
  if (!amount) return no(answer(game, game.call?.town, 'harbour', 'short', 'The purse is empty. The crew will wait, and will not cast off.'));
  const next = book(game, 'Wages', say.booking('wages', { crew: game.crew.length, rate: cr(wagesPerDay(game)) }), -amount);
  const left = Math.round(game.owed) - amount;
  return did({ ...next, owed: left }, left ? cr(amount) + ' paid. ' + cr(left) + ' is still owed.' : answer(game, game.call?.town, 'harbour', 'wages', 'The crew is paid: ' + cr(amount) + '.'));
}

/** A crossing this long is flown on full tanks, where the purse allows it. */
const LONG_DAYS = 10;
/** Room in the tanks that is not worth a hose. */
const SPARE_KG = 500;
export interface BillRow { what: 'berth' | 'wages' | 'fuel' | 'stores'; label: string; cost: number }
/** All that stands between her and a crossing, on one bill: what she owes here, then fuel and food for the way.
 * With less in the purse it asks for the least that will do. What is paid or aboard already is not on it. */
export function departureBill(game: Game, to: TownId, fuelKg: number) {
  const from = game.call?.town;
  if (!from || from === to) return;
  const trip = crossingSupplies(game, from, to);
  const berth = game.call!.berthPaid ? 0 : berthFee(game, from);
  const wages = Math.round(game.owed);
  const purse = game.purse - berth - wages;
  const room = Math.max(0, Math.floor(sheet(game).tankKg - fuelKg));
  const least = Math.min(room, Math.ceil(Math.max(0, trip.fuelKg - fuelKg) / 100) * 100);
  const food = (days: number) => {
    const { units, cost } = provisionsQuote({ ...game, purse: Infinity }, from, days);
    return { units, cost, days: units ? days : 0 };
  };
  const long = trip.days > LONG_DAYS;
  const ways = [
    { kg: long ? room : least, stores: food(trip.stores) },
    { kg: least, stores: food(trip.stores) },
    { kg: least, stores: food(trip.minimum) },
  ].map((way) => ({ ...way, cost: fuelCost(from, way.kg, game) + way.stores.cost }));
  const { kg, stores, cost } = ways.find((way) => way.cost <= purse) ?? ways[2];
  const all: BillRow[] = [
    { what: 'berth', label: 'Docking fees', cost: berth },
    { what: 'wages', label: 'Crew wages', cost: wages },
    { what: 'fuel', label: 'Fuel · ' + tonnes(kg), cost: fuelCost(from, kg, game) },
    { what: 'stores', label: 'Food · ' + daysOf(stores.days), cost: stores.cost },
  ];
  return {
    to, trip, kg, days: stores.days, rows: all.filter((row) => row.cost > 0), total: berth + wages + cost,
    short: Math.max(0, berth + wages + cost - game.purse),
    /** The stores she can carry do not last the way. */
    far: !!storesHold(game, trip.days, from),
    /** She can go as she is. A few hours of wages or a meal less than planned are no reason to come back here. */
    ready: !berth && wages < wagesPerDay(game) && fuelKg >= trip.fuelKg && !(long && kg > SPARE_KG) && daysAboard(game) >= trip.minimum,
  };
}
export type Bill = NonNullable<ReturnType<typeof departureBill>>;
/** Pay the bill, line by line, so the ledger shows each. `kg` is what the hose really brought. */
export function settleBill(game: Game, bill: Bill, kg = bill.kg): Did {
  const town = game.call?.town;
  if (!town) return no('She is not at a berth.');
  if (bill.short) return no(answer(game, town, 'harbour', 'short', 'You are ' + cr(bill.short) + ' short for the whole bill.'));
  let next = game;
  const steps: ((g: Game) => Did)[] = bill.rows.flatMap((row) =>
    row.what === 'berth' ? [payBerth] : row.what === 'wages' ? [payCrew]
      : row.what === 'fuel' ? (kg ? [(g: Game) => buyFuel(g, town, kg)] : []) : [(g: Game) => buyProvisions(g, town, bill.days)]);
  for (const step of steps) {
    const done = step(next);
    if ('no' in done) return done;
    next = done.game;
  }
  return did(next, answer(game, town, 'harbour', 'stores', 'Paid ' + cr(game.purse - next.purse) + '. We are ready for ' + towns[bill.to].name + '.'));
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
  const paid = fee ? pay(game, 'Papers', say.booking('renamed', { name: checked.name }), fee) : did(game);
  if ('no' in paid) return no(answer(game, game.call?.town, 'harbour', 'short', paid.no));
  return did(
    { ...paid.game, name: checked.name!, renamed: game.renamed + 1 },
    answer(game, game.call?.town, 'harbour', 'renamed', 'She is ' + checked.name + ' from today' + (fee ? ', for ' + cr(fee) + '.' : '. The first change is free.')),
  );
}
