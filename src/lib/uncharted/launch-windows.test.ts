import { expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { planCourse } from '../flight/navigation';
import { FlightSimulation } from '../flight/simulation';
import { newGame, courseHold, massOf } from './game';
import { intervals, refine, bestIndex, departureSequence, windowQuote } from './launch-windows';
import { DAY } from './types';
import { towns } from './towns';

const game = { ...newGame(1), fuel: 12000 };
const ship = new FlightSimulation(sol, 'earth', J2000);
const course = planCourse(sol, { ...ship.order('moon', 1), constantDrive: true, mass: massOf(game), fuel: game.fuel });
const quote = (wait: number, days: number, fuelUsed = 1000, due?: number) =>
  windowQuote(game, course, { departure: wait * DAY, arrival: (wait + days) * DAY, fuelUsed }, due);

it('orders the timeline by actual departure, retaining requested slots through ties and failed flights', () => {
  const times = [0, 300, 600, 900];
  const rows = [quote(.01, 2), quote(.005, 2), undefined, quote(.01, 1)];
  expect(departureSequence(times, rows)).toEqual([1, 2, 0, 3]);
});

it('counts berth wages during the wait and stores only for the flight', () => {
  const q = quote(2, 1);
  expect(q.waiting).toBe(68);
  expect(q.expenses?.wages).toBe(34);
  expect(q.expenses?.provisions).toBe(towns.highport.provisionsPerHeadDay * 5);
  expect(q.cost).toBe(quote(0, 1).cost! + 68);
});

it('compares arrival timestamps and costs, never recommending failed, late or blocked slots', () => {
  const later = quote(4, 1, 200);
  const soon = quote(0, 2, 4100);
  const cheap = quote(1, 2, 400, 3 * DAY);
  const late = quote(0, 1, 5, DAY - 1);
  const blocked = { ...quote(0, 1, 10), blocked: 'Hold' };
  const rows = [undefined, late, later, blocked, soon, cheap];
  expect(cheap.margin).toBe(0);
  expect(bestIndex(rows, 'arrival')).toBe(4);
  expect(bestIndex(rows, 'fuel')).toBe(2);
  expect(bestIndex(rows, 'cost')).toBe(5);
  expect(bestIndex([undefined, blocked, late], 'cost')).toBeUndefined();
  expect(bestIndex([{ ...later, cost: cheap.cost }, cheap], 'cost')).toBe(1);
});

it('uses the same wage and convoy limits as Execute', () => {
  const ask = { from: 'earth', to: 'moon', wait: 2 * DAY, seconds: DAY, fuelKg: 500, start: 0, drive: 1 };
  const broke = { ...game, purse: 67 };
  expect(courseHold(broke, ask)).toMatch(/wages/);
  expect(courseHold({ ...broke, purse: 68 }, ask)).toBeUndefined();
  expect(courseHold({ ...game, convoy: { from: 'highport', to: 'shackleton', depart: 0 } }, ask)).toMatch(/convoy/);
});

it.each([1, 7, 30, 90])('refines %i days around a real sample without going outside the time range', days => {
  const times = intervals(days);
  expect(times[0]).toBe(0);
  expect(times.at(-1)).toBe(days * DAY);
  for (const [i, t] of times.entries()) {
    const zoom = refine(times, i)!;
    expect(zoom).toContain(t);
    expect(zoom[0]).toBeGreaterThanOrEqual(0);
    expect(zoom.at(-1)).toBeLessThanOrEqual(90 * DAY);
    expect(zoom[1] - zoom[0]).toBeLessThan(times[1]);
  }
  expect(refine([0, 120, 240], 1)).toBeUndefined();
});
