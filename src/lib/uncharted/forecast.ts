import { G } from '../flight/controls';
import { heads, jobBonus, wagesPerDay } from './crew';
import { engineIn, engines, feedOf, lit, markOf, shedOf } from './engines';
import { fares } from './fares';
import { massOf } from './game';
import { expensesAt, headRate, loadHours, podRate } from './jobs';
import { burnOf, leg } from './legs';
import { answers } from './raiders';
import { abroad, raiders } from './raider-crews';
import { tonnes } from './readings';
import { glowOf } from './thermal';
import { worthOf } from './torch';
import { classLoad, dateOf, towns, USUAL_JD } from './towns';
import { cr, type EngineId, type Game, type LineId, type Meeting, type Tier, type TownId } from './types';
import { sheet, stepAt, lines, type Sheet } from './upgrades';

// What a refit means for her next trip, said before it is paid for. Both
// ships fly the same crossing on the same date with the same load: the one
// she is, and the one she would be. The days are the planner's own. The fuel
// is the estimate the harbour office works with, good to one part in ten.

/** One thing that changes, with what it is now and what it would be. */
export interface Change {
  label: string;
  from: string;
  to: string;
  good: boolean;
}
export interface Outlook {
  to: TownId;
  /** The world it lies at, as a captain names a destination. */
  way: string;
  /** The trip in a sentence. Nothing: neither its days nor its fuel change. */
  line?: string;
  changes: Change[];
  /** Credits more that she clears on such a trip with every pod and every cabin taken, for the days it would take her. */
  gain: number;
}

/** Where she goes next, as far as anybody knows: with what is aboard, then with what she has agreed to carry, or else on the long haul to the belt. */
export function nextTrip(game: Pick<Game, 'jobs'>, town: TownId): TownId {
  const job = game.jobs.find((j) => j.loaded && j.to !== town) ?? game.jobs.find((j) => j.from === town && j.to !== town);
  if (job && towns[job.to].world !== towns[town].world) return job.to;
  return towns[town].world === 'ceres' ? 'highport' : 'occator';
}

/** One ship on one crossing: what it takes, what it costs to run her meanwhile, and how long raiders can see her engines. */
export function tripOf(game: Game, from: TownId, to: TownId) {
  const own = massOf(game), s = sheet(game),
    // A full hold of the class, as every posting reckons: an empty ship says little about a trade.
    mass = { ...own, cargoKg: Math.max(own.cargoKg, classLoad.cargoKg) },
    jd = dateOf(game) ?? USUAL_JD, worlds = [towns[from].world, towns[to].world] as const,
    way = leg(...worlds, jd, 1, mass.pace),
    fuelKg = burnOf(way.deltaV, mass, classLoad.tankKg);
  const { fuel, wages, provisions } = expensesAt(towns[from], way.days, fuelKg, wagesPerDay(game), heads(game));
  // Two burns of equal length, one out and one in. She cools down from the second at the dock, where nobody hunts.
  const burn = way.deltaV / 2 / G, hot = glowOf(burn, 1, s.plume) + glowOf(burn, 1, s.plume, true);
  // The soonest she can be there: as hard as her drive is rated, on what her tanks hold with a tenth kept back.
  let soonest = way.days;
  for (const g of s.drives) {
    const fast = leg(...worlds, jd, g, mass.pace);
    if (fast.days < soonest && burnOf(fast.deltaV, mass, mass.tankKg, g) * 1.1 <= mass.tankKg) soonest = fast.days;
  }
  // What the torch or the bonfire is fed comes out of the hold, and it is money too: what it would have sold for.
  const feed = lit(game) && feedOf(game), fed = feed ? (fuelKg / feed.kg) * (worthOf(feed.goods) ?? 0) : 0;
  return { days: way.days, fuelKg, cost: fuel + wages + provisions + fed, hot, soonest };
}

/** A port is where its world is: the days are to Ceres, whoever keeps the dock there. */
export const worldOf = (town: TownId) => towns[town].world[0].toUpperCase() + towns[town].world.slice(1);
const days = (d: number) => (d < 10 ? Math.round(d * 10) / 10 : Math.round(d)) + (Math.round(d * 10) === 10 ? ' day' : ' days');
const hours = (seconds: number) => (seconds < 180 ? 'not seen' : (Math.round(seconds / 360) / 10).toFixed(1) + ' h');
const percent = (p: number) => Math.round(p * 100) + '%';

/** The sentence: "Ceres in 31 days in place of 42, for 1.4 t more." */
function sentence(to: TownId, before: ReturnType<typeof tripOf>, after: ReturnType<typeof tripOf>) {
  const more = after.fuelKg - before.fuelKg, name = worldOf(to),
    time = days(after.days) !== days(before.days), // A part weighs something, and a tenth of a tonne is no news.
    fuel = Math.abs(more) >= 250;
  if (!time && !fuel) return undefined;
  return name + ' in ' + (time ? days(after.days) + ' in place of ' + days(before.days).replace(/ days?$/, '') : 'the same ' + days(after.days)) +
    (fuel ? (more > 0 ? ', for ' + tonnes(more) + ' more.' : ', with ' + tonnes(-more) + ' less.') : ', on the same fuel.');
}

/** The odds on an evening like any other: the crew that works the lane today, coming up astern. */
function odds(game: Game) {
  const raider = abroad(game, game.at / 86_400) ?? raiders[0];
  const meeting = { id: 'yard', raider: raider.name, at: game.at, toll: 0, hull: raider.hull, guns: raider.guns, drive: raider.drive } as unknown as Meeting;
  return answers({ ...game, meeting, hunt: undefined })!;
}

/** What she would be with a refit, without the bill and the days on the slip. */
export const withLine = (game: Game, id: LineId, tier: number): Game => ({
  ...game,
  upgrades: { ...game.upgrades, [id]: tier as Tier },
  ...(id === 'frame' ? { hull: game.hull + stepAt(lines.frame, tier) - sheet(game).hullPoints } : {}),
});
export function withEngine(game: Game, id: EngineId): Game {
  const shed = shedOf(game);
  return { ...game, engines: { ...shed, fitted: id, owned: shed.owned.includes(id) ? shed.owned : [...shed.owned, id] } };
}

/** What she would be with the engine on her mounts worked up a step. */
export function withMark(game: Game): Game {
  const shed = shedOf(game);
  return { ...game, engines: { ...shed, marks: { ...shed.marks, [shed.fitted]: markOf(game) + 1 } } };
}

/** What changes between the ship she is and the ship she would be, on the next trip from this port. */
export function outlook(now: Game, then: Game, town: TownId): Outlook {
  const to = nextTrip(now, town), changes: Change[] = [];
  // An engine that is fed is judged with a pod of it aboard: that is how it is bought. What no port deals in yet does not count.
  const needs = (g: Game): Game => {
    const goods = engineIn(g).feed?.goods;
    return goods && worthOf(goods) && !g.hold.some((lot) => lot.goods === goods) ? { ...g, hold: [...g.hold, { goods, pods: 1, cost: 0 }] } : g;
  };
  const [before, after] = [tripOf(needs(now), town, to), tripOf(needs(then), town, to)],
    [a, b] = [sheet(now), sheet(then)];
  const change = (label: string, from: string, next: string, good: boolean) => from !== next && changes.push({ label, from, to: next, good });
  const way = worldOf(to);

  // The soonest is only worth a word when it is not the same news as the days of an ordinary course.
  if (Math.abs(after.soonest - after.days) > 0.5 || Math.abs(before.soonest - before.days) > 0.5)
    change('Flat out', days(before.soonest), days(after.soonest), after.soonest < before.soonest);
  // How many such trips her tanks hold, before anybody has to ask the price of fuel again.
  const trips = (s: Sheet, t: typeof before) => (s.tankKg / t.fuelKg).toFixed(1);
  if (Math.abs(a.tankKg / before.fuelKg - b.tankKg / after.fuelKg) >= 0.15) change('Such trips on full tanks', trips(a, before), trips(b, after), +trips(b, after) > +trips(a, before));
  const saved = Math.round(before.cost - after.cost);
  if (Math.abs(saved) >= Math.max(25, before.cost * 0.02)) changes.push({ label: 'Cost of the trip', from: cr(Math.round(before.cost)), to: cr(Math.round(after.cost)), good: saved > 0 });
  change('Engines in sight', hours(before.hot), hours(after.hot), after.hot < before.hot);

  const room = (s: Sheet) => Math.round(s.pods * podRate(before.days));
  if (a.pods !== b.pods) change('A full hold pays', cr(room(a)), cr(room(b)), b.pods > a.pods);
  const fare = Object.values(fares).find((f) => f.found.includes(town)) ?? fares.clerk;
  const cabins = (g: Game, s: Sheet) => Math.round(s.cabins * headRate(fare, before.days) * (1 + jobBonus(g, true)));
  change('Full cabins pay', cr(cabins(now, a)), cr(cabins(then, b)), cabins(then, b) > cabins(now, a));
  const load = (g: Game) => loadHours(g, { pods: a.pods, heads: 0 });
  change('To fill her hold', load(now) + ' h', load(then) + ' h', load(then) < load(now));
  const spare = (s: Sheet) => Math.round(s.provisionsDays - 2 * before.days);
  if (a.provisionsDays !== b.provisionsDays)
    change('Stores left after ' + way + ' and back', spare(a) > 0 ? days(spare(a)) : 'none', spare(b) > 0 ? days(spare(b)) : 'none', true);

  // A day saved is a day sooner on the next one: what she clears by the day, full, is what an engine is judged by.
  const clears = (g: Game, s: Sheet, t: typeof before) => (room(s) + cabins(g, s) - t.cost) / t.days;
  const [daily, later] = [clears(now, a, before), clears(then, b, after)];
  if (days(after.days) !== days(before.days)) change('Full, she clears a day', cr(Math.round(daily)), cr(Math.round(later)), later > daily);

  const [was, is] = [odds(now), odds(then)];
  change('Odds to outrun a raider', percent(was.run), percent(is.run), is.run > was.run);
  change('Odds in a fight', percent(was.fight), percent(is.fight), is.fight > was.fight);
  return { to, way, line: sentence(to, before, after), changes, gain: (later - daily) * after.days };
}
export const lineOutlook = (game: Game, town: TownId, id: LineId, tier: number) => outlook(game, withLine(game, id, tier), town);
export const markOutlook = (game: Game, town: TownId) => outlook(game, withMark(game), town);
export const engineOutlook = (game: Game, town: TownId, id: EngineId) => outlook(game, withEngine(game, engines[id].id), town);

/** In how many such trips a refit has earned its price. Nothing: it is not bought for the money. */
export function paysBack({ gain }: Pick<Outlook, 'gain'>, price: number) {
  const trips = gain > 1 && price > 0 ? Math.ceil(price / gain) : Infinity;
  return trips <= 40 ? trips : undefined;
}
