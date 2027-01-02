import { feeds } from './bays';
import { leftIn } from './claims';
import { opensStores, stopsHold } from './company';
import { lineOf } from './company-books';
import { settleCompany } from './company-clock';
import { BEST, type Line, type Stop } from './company-types';
import { asTown, firstStop, sail, shipOf, worldAt } from './lines';
import type { OldShip } from './old-hulls';
import { isDeep } from './outposts';
import { isLiner } from './passengers';
import { hasRoom } from './rooms';
import { DAY, type Deed, type Game, type TownId } from './types';

// What a line would bring in, before anybody flies it, and a few that are
// worth flying. It is the company itself run ahead on a copy, so that the page
// never says something else than what happens.

/** Days a forecast looks ahead at most, and the loops and days it takes the middle of: a seam that is nearly dug out must not look like one that lasts. */
const AHEAD = 900, LOOPS = 3, LONG = 240;
export interface Forecast {
  days: number;
  cr: number;
  perDay: number;
  loops: number;
  /** Days until she is at her first stop. */
  there: number;
}
const NOTHING: Forecast = { days: 0, cr: 0, perDay: 0, loops: 0, there: 0 };

/** A line from today, with the other ships on theirs and no raiders on it. `funds` is what the account holds to buy with. */
export function forecast(game: Game, id: string, stops: Stop[], funds = game.company?.account ?? 0): Forecast {
  const ship = shipOf(game, id);
  if (!ship || !game.company || stopsHold(game, stops, ship)) return NOTHING;
  const old = lineOf(game, id), from = old?.to ?? ship.berth ?? ship.works;
  const line: Line = { ship: id, stops, next: -1, to: from, due: game.at, from, left: game.at, cargo: [], since: game.at, loops: 0, sum: 0, began: game.at };
  const others = game.company.lines.filter((l) => l.ship !== id), called = new Set([...stops, ...others.flatMap((l) => l.stops)].map((s) => s.at));
  let next = opensStores({
    ...game,
    // Nobody reckons a rock that no ship calls at.
    deeds: game.deeds.filter((d) => called.has(d.site)),
    company: { ...game.company, account: funds, day: Math.floor(game.at / DAY), lines: [...others, line], weeks: [], news: [] },
  }, stops);
  next = sail(next, id, from, game.at, 0, firstStop(game, stops, from, game.at));
  const there = Math.round((lineOf(next, id)!.due - game.at) / DAY);
  let days = 0, sum = 0, loops = 0;
  // By the leg of this ship: the first time round she begins empty, and is left out where there is a second.
  const ends: { days: number; cr: number }[] = [];
  for (let step = 0; step < 400 && (ends.length < LOOPS || ends.reduce((n, e) => n + e.days, 0) < LONG); step++) {
    const now = lineOf(next, id)!;
    if (now.laid || now.due > game.at + AHEAD * DAY) break;
    next = settleCompany(next, now.due, true);
    const then = lineOf(next, id)!;
    if (then.loops > loops) { loops = then.loops; ends.push(then.last!); }
  }
  const whole = ends.length > 1 ? ends.slice(1) : ends;
  for (const end of whole) { days += end.days; sum += end.cr; }
  return whole.length ? { days: Math.round(days / whole.length), cr: Math.round(sum / whole.length), perDay: Math.round(sum / days), loops, there } : NOTHING;
}

export interface Plan { stops: Stop[]; said: Forecast }
/** The best first: by what a ship brings in over the coming season, the way to her first stop included. */
const SEASON = 180;
const season = ({ perDay, there }: Forecast) => perDay * Math.max(0.1, 1 - there / SEASON);
export const bySoon = (a: Plan, b: Plan) => season(b.said) - season(a.said);
/** Loops worth looking at for a ship: every base with the ports we know, and the ports among themselves. For a liner only those. */
export function ideas(game: Game, ship?: Pick<OldShip, 'use'>): Stop[][] {
  const ports = game.tally.visited, bases = game.deeds.filter((d) => d.outpost && !d.outpost.tug && (leftIn(game, d) > 0 || isDeep(game, d)));
  const port = (at: TownId | typeof BEST): Stop => ({ at, loads: ['needs', 'trade'] });
  if (ship && isLiner(ship)) return ports.flatMap((a, i) => ports.slice(i + 1).map((b): Stop[] => [{ at: a, loads: [] }, { at: b, loads: [] }]));
  const list: Stop[][] = [], take = (base: Deed): Stop => ({ at: base.site, loads: ['ring', 'makes'] });
  // A base that makes what another one wants: the same ship calls at both.
  for (const a of bases) for (const b of bases) if (a !== b && feeds(game, a, b).length) for (const at of ports) list.push([port(at), take(a), take(b)]);
  for (const base of bases) {
    const load = take(base);
    for (const at of ports) list.push([port(at), load]);
    if (hasRoom(base, 'shaft')) for (const near of ports.filter((p) => worldAt(p) === worldAt(base.site))) for (const far of ports) if (far !== near) list.push([port(far), port(near), load]);
  }
  for (const [i, a] of ports.entries()) for (const b of ports.slice(i + 1)) list.push([port(a), port(b)]);
  return list;
}
/** The best few of them today. `most` keeps a page from thinking for too long. */
export function suggestLines(game: Game, id: string, count = 3, most = 24): Plan[] {
  return ideas(game, shipOf(game, id)).slice(0, most).map((stops) => ({ stops, said: forecast(game, id, stops) })).filter((p) => p.said.perDay > 0)
    .sort(bySoon).slice(0, count);
}
export const portsOf = (stops: Stop[]) => stops.flatMap((s) => asTown(s.at) ?? []);
