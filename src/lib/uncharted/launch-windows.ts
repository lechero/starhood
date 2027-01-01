import { MAX_DELAY, type Course } from '../flight/navigation';
import { ratesAt } from './anchorages';
import { heads, wagesPerDay } from './crew';
import { crossingHold } from './game';
import { expensesAt } from './jobs';
import { DAY, type Game } from './types';

export type Goal = 'cost' | 'arrival' | 'fuel';
export type Transit = Pick<Course, 'arrival' | 'departure' | 'fuelUsed'>;

/** Each timeline step advances the requested departure by a fixed interval.
 * Refining a span always rechecks the selected instant, including the edges. */
export function intervals(days: number) {
  const count = days === 1 ? 8 : days === 7 ? 7 : 10;
  return Array.from({ length: count + 1 }, (_, i) => i * days * DAY / count);
}

export function refine(times: number[], index: number) {
  const step = Math.round((times[1] - times[0]) / 4);
  if (step < 60) return;
  const centre = times[index];
  const before = Math.min(4, Math.floor(centre / step));
  const after = Math.min(4, Math.floor((MAX_DELAY - centre) / step));
  return Array.from({ length: before + after + 1 }, (_, i) => centre + (i - before) * step);
}

export function windowQuote(game: Game, course: Course, flight: Transit, due?: number) {
  const start = course.samples[0].elapsed;
  const wait = flight.departure - start;
  const seconds = flight.arrival - flight.departure;
  const rates = ratesAt(game, course.origin);
  const rate = wagesPerDay(game);
  const expenses = rates && expensesAt(rates, seconds / DAY, flight.fuelUsed, rate, heads(game));
  const waiting = Math.round(wait * rate / DAY);
  const cost = expenses && expenses.fuel + expenses.wages + expenses.provisions + waiting;
  const blocked = crossingHold(game, {
    from: course.origin, to: course.target, seconds, fuelKg: flight.fuelUsed, start, drive: course.drive, wait,
  });
  const margin = due === undefined ? undefined : due - flight.arrival;
  return { arrival: flight.arrival, departure: flight.departure, fuelUsed: flight.fuelUsed,
    seconds, wait, waiting, expenses, cost, blocked, margin, late: margin !== undefined && margin < 0 };
}
export type Quote = ReturnType<typeof windowQuote>;

/** Adjacent slots can launch out of order after waiting for a suitable
 * orbital exit. Keep each slot's original index for plotting and refining. */
export function departureSequence(times: number[], rows: (Quote | undefined)[]) {
  const delay = (i: number) => rows[i]?.wait ?? times[i];
  return times.map((_, i) => i).sort((a, b) => delay(a) - delay(b));
}

export function measure(q: Quote, goal: Goal) {
  return goal === 'fuel' ? q.fuelUsed : q[goal];
}

/** Rank absolute arrival, not time in flight. Equal prices favour arriving
 * earlier. Leave late flights inspectable but never recommend one. */
export function bestIndex(rows: (Quote | undefined)[], goal: Goal) {
  let best: number | undefined;
  for (const [i, q] of rows.entries()) {
    if (!q || q.blocked || q.late) continue;
    const value = measure(q, goal);
    if (value === undefined) continue;
    const prior = best === undefined ? undefined : rows[best];
    if (!prior || value < measure(prior, goal)! ||
        (value === measure(prior, goal) && q.arrival < prior.arrival)) best = i;
  }
  return best;
}
