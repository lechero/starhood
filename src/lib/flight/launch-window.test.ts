import { expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { SECONDS_PER_DAY as day } from '../astro/constants';
import { jdFromIso } from '../astro/time';
import { MAX_DELAY, norm, planCourse, sampleCourse, stationAt } from './navigation';
import { subtract } from './propagator';
import { parseShipSave, restoreShip, saveShip } from './ship-save';
import { FlightSimulation } from './simulation';

const launch = () => new FlightSimulation(sol, 'earth', jdFromIso('2026-12-31T04:08:00Z'));
const order = (ship: FlightSimulation, target = 'moon') => ({
  ...ship.order(target, 1), constantDrive: true, destinationSlot: 0,
});

it('holds the yard through a multi-week wait and resumes at the same orbital phase', () => {
  const ship = launch();
  const c = planCourse(sol, { ...order(ship, 'mars'), delay: 30 * day, plan: { nodes: [] } });
  const live = launch();
  expect(c.departure).toBeGreaterThanOrEqual(30 * day);
  expect(c.samples[0]).toMatchObject(ship.state);
  for (const t of [50, 1.77 * day, 19.8 * day, c.departure - 1, c.departure]) {
    const fix = sampleCourse(c, t);
    const actual = live.stateAt(t, live.gravity);
    expect(norm(subtract(fix.position, actual.position))).toBeLessThan(.001);
    expect(norm(subtract(fix.velocity, actual.velocity))).toBeLessThan(1e-6);
  }
  ship.clock.paused = true;
  expect(ship.execute(c)).toBe(true);
  ship.clock.elapsed = 17 * day;
  ship.clock.paused = true;
  ship.sync();
  const resumed = restoreShip(parseShipSave(saveShip(ship, c, 1000)), 1000);
  expect(resumed.phase).toBe('waiting');
  expect(resumed.fuel).toBe(c.startFuel);
  expect(resumed.course?.schedule).toEqual(c.schedule);
  expect(resumed.state.position).toEqual(ship.state.position);
  resumed.clock.elapsed = c.arrival;
  resumed.sync();
  expect(resumed.phase).toBe('arrived');
  expect(resumed.fuel).toBeCloseTo(c.startFuel - c.fuelUsed, 5);
});

it('leaves the right moving station and preserves the chosen approach and exit', () => {
  const ship = launch();
  const first = planCourse(sol, { ...order(ship), destinationSlot: 3 });
  expect(first.plan).toBeUndefined();
  expect(first.window).toBe(Math.round((first.departure - ship.state.elapsed) * 8 / order(ship).parkingPeriod!));
  ship.clock.paused = true;
  expect(ship.execute(first)).toBe(true);
  ship.clock.elapsed = first.arrival;
  ship.sync();
  const ask = order(ship, 'earth');
  expect(ask.stationSlot).toBe(3);
  const c = planCourse(sol, { ...ask, delay: MAX_DELAY, plan: { nodes: [], window: 7 }, approach: { kind: 'match' } });
  expect(c.window).toBe(7);
  expect(c.approach?.kind).toBe('match');
  expect(c.samples.filter(p => p.elapsed <= c.departure).length).toBeLessThanOrEqual(256);
  for (const t of [first.arrival + 1, first.arrival + 61.25 * day, c.departure]) {
    const actual = stationAt(ship.gravity, 'moon', t, ship.state.position, 3).state;
    expect(norm(subtract(sampleCourse(c, t).position, actual.position))).toBeLessThan(.001);
  }
});

it('only schedules bounded waits at maintained berths', () => {
  const ask = order(launch());
  for (const delay of [NaN, -1, MAX_DELAY + 1, Infinity])
    expect(() => planCourse(sol, { ...ask, delay })).toThrow(/90 days/);
  expect(() => planCourse(sol, { ...ask, parkingPeriod: undefined, delay: day })).toThrow(/berth/);
  expect(planCourse(sol, { ...ask, delay: 0 }).schedule).toBeUndefined();
});
