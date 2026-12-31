import { expect, it } from 'vitest';
import { tick } from './game';
import { accept, firstOffers, load } from './jobs';
import { portSkip, portStop, portTime, remaining, skipSeconds } from './port-clock';
import { unchartedProfile } from './profile';
import { facts, lying, ok } from './test-kit';
import { HOUR } from './types';

it('allows a partial wait and stops precisely when the loaders finish', () => {
  const g = lying();
  const job = firstOffers.find(o => o.id === 'first-machinery')!;
  const loading = ok(load(ok(accept(g, job)), job.id));
  const stop = portStop(loading)!;
  expect(stop.label).toContain(job.title);
  expect(remaining(stop.until)).toBe('1h 24m');
  const jump = portSkip(g.at, skipSeconds(0, 17), stop)!;
  expect(jump.speed * 3).toBe(17 * 60);
  const part = tick(loading, facts(jump.until, 'earth', 'parked'));
  expect(remaining(portStop(part)!.until - part.at)).toBe('1h 7m');
  const finish = portSkip(part.at, 6 * HOUR, portStop(part))!;
  expect(finish.from).toBe(part.at);
  expect(finish.until).toBe(stop.until);
  const done = tick(part, facts(finish.until, 'earth', 'parked'));
  expect(portStop(done)).toBeUndefined();
  expect(done.busy).toBeUndefined();
  expect(done.owed).toBeGreaterThan(part.owed);
  expect(done.jobs[0].loaded).toBe(true);
});

it('keeps an earlier event ahead of queued work', () => {
  const g = lying();
  const busy = { until: 3 * HOUR, what: 'Refitting' };
  const bench = { ...g.bench, queue: [{ item: 'patch' as const, count: 1, until: HOUR }] };
  expect(portStop({ ...g, busy, bench })?.until).toBe(HOUR);
});

it('supports custom waits with no job and refuses invalid or expired intervals', () => {
  expect(portSkip(23, skipSeconds(1, 25))?.until).toBe(5123);
  expect(portSkip(23, HOUR, { until: 22, label: 'Done' })).toBeUndefined();
  for (const [h, m] of [[0, 0], [1, 60], [-1, 10], [NaN, 0], [2, 0.1], [100, 0]]) {
    expect(portSkip(23, skipSeconds(h, m))).toBeUndefined();
  }
  expect(remaining(59)).toBe('59s');
  expect(remaining(48 * 60)).toBe('48m');
});

it.each([
  [0, '12:00:00 AM', 0],
  [6, '6:00:00 AM', 90],
  [12, '12:00:00 PM', 180],
  [18, '6:00:00 PM', 270],
  [24, '12:00:00 AM', 0],
] as const)('keeps the readout and day markers together at hour %i UTC', (hour, label, turn) => {
  const seconds = Date.UTC(2026, 11, 31, hour) / 1000;
  expect(portTime(seconds)).toEqual({ iso: new Date(seconds * 1000).toISOString(), label, turn });
  expect(unchartedProfile.dayClock?.(seconds)).toEqual(portTime(seconds));
});

it('keeps minutes and seconds when switching to the twelve-hour clock', () => {
  const clock = portTime(Date.UTC(2026, 11, 31, 22, 7, 4) / 1000);
  expect(clock.label).toBe('10:07:04 PM');
  expect(clock.turn).toBeCloseTo(331.77);
});
