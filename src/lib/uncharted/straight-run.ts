import { unixMsFromJd } from '../astro/time';
import { heads, wagesPerDay } from './crew';
import { buy, freePods, goodsNames, listPrice, ownCost, ownPods, quoteBuy, quoteSell, stow, unstow } from './goods';
import { berthFee, fuelCost, portDues, storesQuote } from './harbour';
import { jobSpace } from './jobs';
import { daysOn } from './legs';
import { PATROLLED_AU, trailRisk } from './raiders';
import { magpie } from './ship';
import { dateOf, towns, typicalBurn, typicalDays, USUAL_JD } from './towns';
import { DAY, cr, daysOf, did, goodsIds, no, type Did, type Game, type GoodsId, type TownId } from './types';
import { sheet } from './upgrades';

// Straight there, or by way of Mars. Two questions are answered here for the
// Exchange, Navigation and Pip: whether the worlds stand well for a crossing
// (its window), and what a run with cargo of our own leaves for every day it
// takes. Both come from the places of the worlds on the date, never from a
// list of dates, and the days agree with the planner (`legs.ts`).

// ── The window ─────────────────────────────────────────────────────────

/** How far ahead to look, in days: longer than it takes the Earth to come round to Mars again, and much longer than to Ceres. */
const AHEAD = 800;
/** And how far back, so that the days that count as good are the same at the start of a window and at its end. */
const BEHIND = 450;
/** The worlds are looked at on every fifth day. */
const STEP = 5;
/** A window is open while the crossing takes no more than this much longer than the shortest one. */
export const OPEN = 1.2;
/** A lane whose days hardly change has no window: the Moon is always as near. */
const LEVEL = 1.25;

export interface Window {
  /** Days the crossing takes for a ship that leaves now. */
  days: number;
  /** The shortest crossing ahead, and in how many days it can be flown. */
  best: number;
  bestIn: number;
  open: boolean;
  /** Days until the open window closes. Left out when it is shut, or does not close in the time we looked at. */
  closes?: number;
  /** Days until it opens next. */
  opens?: number;
  /** What a week or two of waiting does to the days under way. */
  turn: 'shorter' | 'longer' | 'steady';
}

const kept = new Map<string, number>();
/** The days on a date of the five-day grid, looked up once. */
function onGrid(from: string, to: string, n: number) {
  const key = from + '>' + to + '@' + n;
  let days = kept.get(key);
  if (days === undefined) {
    if (kept.size > 8_000) kept.clear();
    kept.set(key, (days = daysOn(from, to, n * STEP)));
  }
  return days;
}
/** How the worlds stand for a crossing on a date. Nothing for a lane that is as long all year. */
export function windowOn(from: string, to: string, jd: number): Window | undefined {
  if (from === to) return;
  const first = Math.ceil(jd / STEP);
  const row = Array.from({ length: AHEAD / STEP + 1 }, (_, i) => onGrid(from, to, first + i));
  const days = daysOn(from, to, Math.floor(jd));
  const best = Math.min(days, ...row);
  if (!best || Math.max(days, ...row) < best * LEVEL) return;
  const limit = Math.min(best, ...Array.from({ length: BEHIND / STEP }, (_, i) => onGrid(from, to, first - 1 - i))) * OPEN;
  const inDays = (i: number) => Math.max(0, Math.round((first + i) * STEP - jd));
  const open = days <= limit;
  const shut = open ? row.findIndex((d) => d > limit) : 0;
  const next = shut < 0 ? -1 : row.findIndex((d, i) => i >= shut && d <= limit);
  const later = row[2] - days;
  return {
    days, best, open,
    bestIn: days === best ? 0 : inDays(row.indexOf(best)),
    closes: open && shut >= 0 ? inDays(shut) : undefined,
    opens: next >= 0 ? inDays(next) : undefined,
    turn: later < -0.5 ? 'shorter' : later > 0.5 ? 'longer' : 'steady',
  };
}
/** Days under way from one world to another with a day ashore at a third, leaving on a date. */
export function daysBy(from: string, via: string, to: string, jd: number) {
  const first = daysOn(from, via, jd);
  return first + daysOn(via, to, jd + first + ASHORE);
}
/** The window between two ports on the game's date. */
export const windowTo = (game: Game, from: TownId, to: TownId) =>
  windowOn(towns[from].world, towns[to].world, dateOf(game) ?? USUAL_JD + game.at / DAY);

const soon = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const far = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });
/** A date so many days from now as people say it: a day within the half year, and the month after that. */
export function dayWords(game: Game, days: number) {
  const date = unixMsFromJd((dateOf(game) ?? USUAL_JD + game.at / DAY) + days);
  return (days < 180 ? soon : far).format(date);
}
/** The window in a few words: "Good window until 2 Mar", "Next good window Mar 2028". */
export function windowWords(game: Game, w: Window) {
  if (w.open) return w.closes === undefined ? 'Good window' : 'Good window until ' + dayWords(game, w.closes);
  return w.opens === undefined ? (w.turn === 'longer' ? 'Longer by the day' : 'No good window soon') : 'Next good window ' + dayWords(game, w.opens);
}

// ── A run with our own cargo ───────────────────────────────────────────

/** A day at each port to sell, load and fuel. */
const ASHORE = 1;
/** Credits kept back for the far end. */
const RESERVE = 250;

export interface Load {
  goods: GoodsId;
  pods: number;
  cost: number;
}
/** Fewer pods of a second kind than this are not worth a second deal. */
const FEW = 3;
/**
 * The cargo that makes most between two ports, for so many credits and so
 * many pods: one kind of goods, or two. Each pod moves the price for the
 * next, so a mixed hold is often worth more than a full one of the dearest.
 * What is aboard already is sold first. `then` is the game at the far end.
 */
export function cargoFor(game: Game, from: TownId, to: TownId, purse: number, room: number, then = game): Load[] {
  const rows = towns[from].sells.filter((goods) => towns[to].wants.includes(goods)).map((goods) => {
    const own = ownPods(game, goods), base = quoteSell(then, to, goods, own)!;
    const pods = Array.from({ length: Math.max(0, room) + 1 }, (_, n) => {
      const cost = quoteBuy(game, from, goods, n)!;
      return { cost, gain: quoteSell(then, to, goods, own + n)! - base - cost };
    });
    return { goods, pods };
  });
  let best: { gain: number; load: Load[] } = { gain: 0, load: [] };
  const offer = (gain: number, load: Load[]) => { if (gain > best.gain) best = { gain, load }; };
  for (const [i, one] of rows.entries())
    for (const [a, first] of one.pods.entries()) {
      if (first.cost > purse) break;
      if (a) offer(first.gain, [{ goods: one.goods, pods: a, cost: first.cost }]);
      if (a < FEW) continue;
      for (const two of rows.slice(i + 1))
        for (let b = FEW; a + b <= room && first.cost + two.pods[b].cost <= purse; b++)
          offer(first.gain + two.pods[b].gain, [{ goods: one.goods, pods: a, cost: first.cost }, { goods: two.goods, pods: b, cost: two.pods[b].cost }]);
    }
  return best.load.sort((a, b) => b.cost - a.cost);
}

/**
 * What our own pods of one kind are worth where she lies: what we paid for
 * them, or the list price here where that is more. Pods that cost us nothing
 * lie in one lot with bought ones, and must not make those look cheap.
 */
const worth = (game: Game, town: TownId, goods: GoodsId) =>
  Math.max(ownCost(game, goods), (listPrice(town, goods) ?? 0) * ownPods(game, goods));

interface Hop {
  days: number;
  fuelKg: number;
  /** What to buy for it, and what lies in the hold for it already. */
  load: Load[];
  aboard: Omit<Load, 'cost'>[];
  /** What the cargo makes over what it is worth here. */
  made: number;
  costs: { fuel: number; wages: number; stores: number; fees: number };
  /** The chance that a raider picks up the trail. */
  risk: number;
  /** Why she cannot fly it. */
  hold?: keyof typeof holds;
  /** The game at the far end, sold out and paid up. */
  after: Game;
}
/** One crossing with a hold of our own cargo, from a berth whose bill is still open. */
function hop(game: Game, from: TownId, to: TownId, fuelKg: number): Hop {
  const days = typicalDays(from, to, game), burn = typicalBurn(from, to, game) * magpie.tankKg;
  const { tankKg, provisionsDays } = sheet(game);
  const port = towns[from], people = heads(game), rate = wagesPerDay(game);
  const costs = {
    fuel: fuelCost(from, burn), wages: Math.round(rate * (days + ASHORE)),
    stores: Math.round(people * days * port.provisionsPerHeadDay), fees: berthFee(game, to),
  };
  // What must be paid here before she sails: what she owes, and the fuel and food she lacks for the way.
  const food = storesQuote({ ...game, purse: Infinity }, port.provisionsPerHeadDay, Math.ceil(days) + 1);
  const bill = portDues(game) + fuelCost(from, Math.max(0, burn - fuelKg)) + food.cost;
  const arrives: Game = { ...game, at: game.at + days * DAY };
  const hold = days > provisionsDays ? 'stores' : burn > tankKg ? 'tank' : bill > game.purse ? 'purse' : undefined;
  const load = hold ? [] : cargoFor(game, from, to, game.purse - bill - RESERVE, Math.min(freePods(game), jobSpace(game).pods), arrives);
  const spent = load.reduce((n, row) => n + row.cost, 0);
  const full = load.reduce((pods, row) => stow(pods, row.goods, row.pods, row.cost), game.hold);
  const laden: Game = { ...game, hold: full };
  let made = 0, sold = 0, left = full;
  for (const goods of goodsIds) {
    const pods = ownPods(laden, goods), price = pods ? quoteSell(arrives, to, goods, pods) : undefined;
    if (price === undefined) continue;
    made += price - worth(game, from, goods) - (load.find((row) => row.goods === goods)?.cost ?? 0);
    sold += price;
    left = unstow(left, goods, pods);
  }
  return {
    days, fuelKg: burn, load, made, costs, hold,
    aboard: towns[to].wants.flatMap((goods) => { const pods = ownPods(game, goods); return pods ? [{ goods, pods }] : []; }),
    risk: trailRisk(laden, from, to),
    after: {
      ...arrives, at: arrives.at + ASHORE * DAY, hold: left, owed: 0, provisions: people,
      purse: Math.max(0, game.purse - bill - spent + sold - costs.wages - costs.fees),
      call: { town: to, since: arrives.at, berthPaid: true, rounds: 0 },
    },
  };
}

export interface Run {
  from: TownId;
  to: TownId;
  /** The port on the way, where she sells and loads again. */
  via?: TownId;
  /** Days under way, and with a day in each port. */
  days: number;
  span: number;
  fuelKg: number;
  /** What to buy before she leaves, and what lies in the hold for it already. */
  load: Load[];
  aboard: Omit<Load, 'cost'>[];
  made: number;
  costs: { fuel: number; wages: number; stores: number; fees: number };
  /** What is left of it all, and for each day. */
  left: number;
  aDay: number;
  risk: number;
  hold?: keyof typeof holds;
}
/** What a run leaves with cargo of our own: bought here and at the port on the way, less fuel, food, wages and fees. Jobs come on top. */
export function runTo(game: Game, from: TownId, to: TownId, fuelKg: number, via?: TownId): Run {
  const first = hop(game, from, via ?? to, fuelKg);
  const second = via ? hop(first.after, via, to, Math.max(0, Math.max(fuelKg, first.fuelKg) - first.fuelKg)) : undefined;
  const sum = (of: (one: Hop) => number) => of(first) + (second ? of(second) : 0);
  const costs = { fuel: sum((h) => h.costs.fuel), wages: sum((h) => h.costs.wages), stores: sum((h) => h.costs.stores), fees: sum((h) => h.costs.fees) };
  const days = sum((h) => h.days), span = days + (via ? 2 : 1) * ASHORE, made = sum((h) => h.made);
  const left = Math.round(made - costs.fuel - costs.wages - costs.stores - costs.fees);
  return {
    from, to, via, days, span, costs, left, made: Math.round(made), aDay: left / span, load: first.load, aboard: first.aboard,
    fuelKg: Math.max(first.fuelKg, second?.fuelKg ?? 0), risk: Math.max(first.risk, second?.risk ?? 0), hold: first.hold ?? second?.hold,
  };
}

/** The port between two others: Phobos Yard, for a run that crosses the whole of the lane between the Earth and the belt. */
export function halfway(from: TownId, to: TownId): TownId | undefined {
  const [near, out] = [towns[from].au, towns[to].au].sort((a, b) => a - b);
  return near <= 1 && out > PATROLLED_AU ? 'phobos-yard' : undefined;
}

/** Every port in reach with what a run there leaves, and the belt by way of Mars as a run of its own. */
export function runsFrom(game: Game, from: TownId, fuelKg: number): Run[] {
  return towns[from].lanes.flatMap((to) => {
    const via = halfway(from, to), straight = runTo(game, from, to, fuelKg);
    return via && via !== from && towns[to].au > towns[from].au ? [straight, runTo(game, from, to, fuelKg, via)] : [straight];
  });
}

/** What one pod fetches today in the ports in reach that want it, nearest first. */
export const fetches = (game: Game, from: TownId, goods: GoodsId) =>
  towns[from].lanes.filter((to) => towns[to].wants.includes(goods))
    .map((to) => ({ to, world: towns[to].worldName.replace(/^the /, ''), price: quoteSell(game, to, goods, 1)!, days: Math.max(1, Math.round(typicalDays(from, to, game))) }))
    .sort((a, b) => a.days - b.days);

/** Cargo in words: "8 electronics and 24 food". */
export function loadWords(load: readonly Omit<Load, 'cost'>[]) {
  const words = load.map((row) => row.pods + ' ' + goodsNames[row.goods].toLowerCase());
  return words.length > 2 ? words.slice(0, -1).join(', ') + ' and ' + words.at(-1) : words.join(' and ');
}
export const loadCost = (load: readonly Load[]) => load.reduce((n, row) => n + row.cost, 0);
/** Buy the whole cargo of a run with one signature, or none of it. */
export function buyLoad(game: Game, town: TownId, load: readonly Load[]): Did {
  if (!load.length) return no('Nothing here is worth taking there.');
  let next = game;
  for (const { goods, pods } of load) {
    const bought = buy(next, town, goods, pods);
    if ('no' in bought) return bought;
    next = bought.game;
  }
  return did(next, loadWords(load) + ' aboard for ' + cr(game.purse - next.purse) + '.');
}

/**
 * What she bought elsewhere that this port pays well for, the best of it
 * first. Left out are goods it pays hardly more for than they cost: those are
 * on their way to a port that pays better.
 */
export const wares = (game: Game, town: TownId) =>
  towns[town].wants.filter((goods) => ownCost(game, goods) > 0)
    .map((goods) => ({ goods, pods: ownPods(game, goods), pays: quoteSell(game, town, goods, ownPods(game, goods))! }))
    .filter((row) => row.pays >= ownCost(game, row.goods) * 1.1)
    .sort((a, b) => b.pays - a.pays);

const holds = {
  stores: 'longer than our stores last',
  tank: 'farther than our tanks reach',
  purse: 'and fuel, food and fees for it come to more than we have',
};
export interface BeltWord {
  straight: Run;
  round: Run;
  /** The way that leaves more for a day, where one leaves anything. */
  best?: 'straight' | 'round';
  text: string;
}
/**
 * What Pip makes of the run from the Earth to Ceres today: straight there, or
 * by way of Mars. Only where the goods are sold that are worth the trip.
 */
export function beltWord(game: Game, from: TownId, fuelKg: number): BeltWord | undefined {
  const to = 'occator', via = halfway(from, to);
  if (!via || !towns[from].sells.includes('electronics')) return;
  const straight = runTo(game, from, to, fuelKg), round = runTo(game, from, to, fuelKg, via), window = windowTo(game, from, to);
  const pays = (run: Run) => !run.hold && run.left > 0;
  const best = pays(straight) && (!pays(round) || straight.aDay >= round.aDay) ? 'straight' : pays(round) ? 'round' : undefined;
  const off = 'Ceres is ' + daysOf(Math.round(straight.days)) + ' off today';
  const aDay = (run: Run) => Math.round(run.aDay) + ' cr a day';
  const when = window ? ' ' + windowWords(game, window) + '.' : '';
  const text =
    best === 'straight' ? off + '. Flying straight there leaves us about ' + cr(straight.left) + ', or ' + aDay(straight) + '. By way of Mars ' + (pays(round) ? 'it’s ' + aDay(round) : 'we’d lose money') + '.' + when
    : best === 'round' ? off + '. By way of Mars is the better run: ' + aDay(round) + ', against ' + (straight.hold || straight.left <= 0 ? 'nothing' : Math.round(straight.aDay)) + ' straight there.' + when
    : straight.hold ? off + ', ' + holds[straight.hold] + '.' + when
    : off + '. A run with our own cargo would cost us more than it brings.' + when;
  return { straight, round, best, text };
}
