import type { Company, Line, Sum, Week } from './company-types';
import { DAY, type Game } from './types';

// The account of the company. Money of the company only moves through here,
// so that a week on the page adds up to what the account did.

const WEEKS = 12, NEWS = 40;
export const weekOf = (at: number) => Math.floor(at / (7 * DAY));
const withCompany = (game: Game, change: (c: Company) => Company): Game => (game.company ? { ...game, company: change(game.company) } : game);

/** What is written in the books and never was in the account: what raiders took, and the fuel our ships did not have to buy. */
const aside = (sum: Sum) => sum === 'lost' || sum === 'spared';
/** Put an amount in the account, or take it out. It may go below nothing: crews are paid late, and never not at all. */
export function enter(game: Game, sum: Sum, amount: number, at = game.at): Game {
  const cr = Math.round(amount);
  if (!cr) return game;
  return withCompany(game, (c) => ({ ...c, account: aside(sum) ? c.account : c.account + cr, weeks: weekly(c.weeks, weekOf(at), sum, cr) }));
}
function weekly(weeks: Week[], n: number, sum: Sum, cr: number): Week[] {
  const now = weeks.find((w) => w.n === n);
  if (now) return weeks.map((w) => (w === now ? { ...w, [sum]: (w[sum] ?? 0) + cr } : w));
  return [...weeks, { n, [sum]: cr }].sort((a, b) => a.n - b.n).slice(-WEEKS);
}
/** What a week left over. What raiders took was never in the account. */
export const weekNet = (w: Week) => (['sold', 'fares', 'tugs', 'hire', 'docking', 'ring', 'contracts', 'bought', 'wages', 'fuel', 'yard', 'pumps', 'tanks', 'tolls'] as Sum[]).reduce((n, sum) => n + (w[sum] ?? 0), 0);
/** A line of news for the company's page. */
export const tell = (game: Game, text: string, at = game.at, about?: string): Game => withCompany(game, (c) => ({ ...c, news: [{ at, text, ...(about ? { about } : {}) }, ...c.news].slice(0, NEWS) }));
export const lineOf = (game: Pick<Game, 'company'>, ship: string) => game.company?.lines.find((l) => l.ship === ship);
export const putLine = (game: Game, line: Line): Game => withCompany(game, (c) => ({ ...c, lines: c.lines.map((l) => (l.ship === line.ship ? line : l)) }));
/** On the account of one line as well, for what a loop brings in. */
export function enterFor(game: Game, ship: string, sum: Sum, amount: number, at: number): Game {
  const next = enter(game, sum, amount, at), line = lineOf(next, ship);
  return line && !aside(sum) ? putLine(next, { ...line, sum: line.sum + Math.round(amount) }) : next;
}
