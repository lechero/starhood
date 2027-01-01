import { createSignal } from 'solid-js';
import { unixMsFromJd } from '../astro/time';
import { dateOf, USUAL_JD } from './towns';
import { DAY, daysOf, HOUR, type Game } from './types';

// How every figure on the Uncharted page is written: a duration, a weight of
// fuel, a date and the time of day. One short and one long form, and the rule
// for each is in docs/UNCHARTED.md, "Figures and dates". Nothing else on the
// page writes a figure of its own: a new one is added here.

// ── Durations ──────────────────────────────────────────────────────────

const MINUTE = 60;
/** The two largest units, and none that is nought. Days begin at two of them: a crossing of 27 hours says so. */
function short(seconds: number) {
  const m = Math.floor(seconds / MINUTE), h = Math.floor(seconds / HOUR);
  const two = (a: number, x: string, b: number, y: string) => a + x + (b ? ' ' + b + y : '');
  if (h >= 48) return two(Math.floor(h / 24), 'd', h % 24, 'h');
  if (h) return two(h, 'h', m % 60, 'm');
  return m ? two(m, 'm', seconds % MINUTE, 's') : seconds + 's';
}
const whole = (seconds: number) => Math.max(0, Math.round(Number.isFinite(seconds) ? seconds : 0));

/** How long something takes, short: 24d 16h, 27h 42m, 9m 49s. For pods, keys, chips, tables and bars. */
export const span = (seconds: number) => short(whole(seconds));

/** Time still to go, short: never less than it takes. Whole hours from two days, whole minutes from one, so it does not fidget. */
export function left(seconds: number) {
  // A hair over the minute is no other minute: the clock counts in fractions.
  const s = Math.max(0, Math.ceil(seconds - 1e-3));
  const up = (unit: number) => Math.ceil(s / unit) * unit;
  return short(s < MINUTE ? s : up(MINUTE) < 2 * DAY ? up(MINUTE) : up(HOUR));
}

const count = (n: number, unit: string) => n + ' ' + unit + (n === 1 ? '' : 's');
/** A duration in a sentence, in whole words: 44 days, 28 hours, 2 hours 12 minutes, 45 minutes. Never less than it takes. */
export function spoken(seconds: number) {
  const minutes = Math.max(1, Math.ceil(seconds / MINUTE - 1e-3));
  const hours = Math.ceil(minutes / 60);
  if (hours >= 48) return daysOf(Math.ceil(minutes / 60 / 24));
  if (minutes >= 600) return count(hours, 'hour');
  if (minutes < 60) return count(minutes, 'minute');
  return count(Math.floor(minutes / 60), 'hour') + (minutes % 60 ? ' ' + count(minutes % 60, 'minute') : '');
}

// ── Fuel ───────────────────────────────────────────────────────────────

/** A weight of fuel: 9.0 t, and under a tenth of a tonne 35 kg. What she has is rounded down and what she needs is
 * rounded up, so the two never read the same when it is not enough. The space does not break. */
export function tonnes(kg: number, round: 'near' | 'down' | 'up' = 'near') {
  const to = { near: Math.round, down: Math.floor, up: Math.ceil }[round];
  // A kilogram is nothing to a tank: 8,999.6 kg is nine tonnes, and so is 9,000.4.
  const even = Math.max(0, kg) + { near: 0, down: 1, up: -1 }[round];
  const tenths = to(even / 100) / 10;
  return Math.round(Math.max(0, kg)) < 100 ? to(Math.max(0, kg)) + '\u00a0kg' : tenths.toFixed(1) + '\u00a0t';
}
/** What the tank holds of what it can: 9.0 / 12.0 t. */
export const tank = (kg: number, of: number) => (Math.floor((Math.max(0, kg) + 1) / 100) / 10).toFixed(1) + ' / ' + tonnes(of);

// ── The clock and the date ─────────────────────────────────────────────

// The captain reads a clock by twelve hours or by twenty-four. Kept with the settings.
const [hours24, setHours24] = createSignal(false);
export { hours24, setHours24 };

// The port dial tracks the same UTC day as the voyage, wherever she berths.
// A full turn takes 24 hours, with the moon uppermost at midnight.
export function portTime(unixSeconds: number, precision: 'minutes' | 'seconds' = 'seconds') {
  const at = new Date(unixSeconds * 1000);
  const iso = at.toISOString();
  const hour = at.getUTCHours();
  const end = precision === 'minutes' ? 16 : 19;
  const label = hours24() ? iso.slice(11, end) : (hour % 12 || 12) + iso.slice(13, end) + (hour < 12 ? ' AM' : ' PM');
  const turn = (hour * HOUR + at.getUTCMinutes() * 60 + at.getUTCSeconds()) * 360 / DAY;
  return { iso, label, turn, date: date(at.getTime()) };
}

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** A date: 26 Jan. Half a year or more from `now` the day says nothing, and it is the month with its year: Mar 2028. */
export function date(unixMs: number, now = unixMs) {
  const at = new Date(unixMs), month = months[at.getUTCMonth()];
  return Math.abs(unixMs - now) < 180 * DAY * 1000 ? at.getUTCDate() + ' ' + month : month + ' ' + at.getUTCFullYear();
}
/** A date with its time, by the captain's clock: 26 Jan 6:16 PM, or 26 Jan 18:16. Always UTC, as the clock on the page is, so it does not say so. */
export function moment(unixMs: number) {
  // To the nearest second: a Julian date is good to less than that.
  const even = Math.round(unixMs / 1000);
  return date(even * 1000) + ' ' + portTime(even, 'minutes').label;
}
export const momentOfJd = (jd: number) => moment(unixMsFromJd(jd));

type Dated = Pick<Game, 'epoch' | 'at'>;
const unixAt = (game: Dated, at: number) => Math.round(unixMsFromJd(dateOf(game, at) ?? USUAL_JD + at / DAY) / 1000) * 1000;
/** The same three for a second on the voyage clock. */
export const dateAt = (game: Dated, at = game.at) => date(unixAt(game, at), unixAt(game, game.at));
export const momentAt = (game: Dated, at = game.at) => moment(unixAt(game, at));
export const clockAt = (game: Dated, at = game.at) => portTime(unixAt(game, at) / 1000, 'minutes').label;
/** With its year, for a paper that is kept: 26 Jan 2027. */
export const datedAt = (game: Dated, at = game.at) => { const t = unixAt(game, at); return date(t) + ' ' + new Date(t).getUTCFullYear(); };
/** For what the save keeps only by its game day, which begins at the hour the voyage did: the middle of that day, and never a time to come. */
export const inDay = (day: number, now = Infinity) => Math.min(now, (day + 0.5) * DAY);
