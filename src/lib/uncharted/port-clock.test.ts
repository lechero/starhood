import { expect, it } from 'vitest';
import { tick } from './game';
import { accept, firstOffers, load } from './jobs';
import { portSkip, portStop, restAt, skipSeconds } from './port-clock';
import { unchartedProfile } from './profile';
import { left, portTime } from './readings';
import { facts, lying, ok } from './test-kit';
import { DAY, HOUR, type Game } from './types';
import { dig } from './claims';
import { freePods } from './goods';

it('allows a partial wait and stops precisely when the loaders finish', () => {
  const g = lying();
  const job = firstOffers.find(o => o.id === 'first-machinery')!;
  const loading = ok(load(ok(accept(g, job)), job.id));
  const stop = portStop(loading)!;
  expect(stop.label).toContain(job.title);
  expect(left(stop.until)).toBe('1h 24m');
  const jump = portSkip(g.at, skipSeconds(0, 17), stop)!;
  expect(jump.speed * 3).toBe(17 * 60);
  const part = tick(loading, facts(jump.until, 'earth', 'parked'));
  expect(left(portStop(part)!.until - part.at)).toBe('1h 7m');
  const finish = portSkip(part.at, 6 * HOUR, portStop(part))!;
  expect(finish.from).toBe(part.at);
  expect(finish.until).toBe(stop.until);
  const done = tick(part, facts(finish.until, 'earth', 'parked'));
  expect(portStop(done)).toBeUndefined();
  expect(done.busy).toBeUndefined();
  expect(done.owed).toBeGreaterThan(part.owed);
  expect(done.jobs[0].loaded).toBe(true);
});

it('waits for a full hold once she has dug before, and for the rig and the room at a base', () => {
  const g: Game = { ...lying('occator'), craft: [{ kind: 'wren', name: 'Wren One', pack: 'drill' }], deeds: [{ site: 'haulani-rim', day: 0, price: 1_800, taken: 0, state: 'held' }] };
  const first = ok(dig(g, 0, 'haulani-rim'));
  expect(portStop(first)).toEqual({ until: first.craft[0].away!.until, label: 'Wren One returns' });
  const again = { ...first, tally: { ...first.tally, dug: 2 } };
  const stop = portStop(again)!;
  expect(stop.label).toBe('Wren One fills the hold');
  const full = tick(again, facts(stop.until, 'ceres', 'parked'));
  expect(full.craft[0].away).toBeUndefined();
  expect(freePods(full)).toBe(0);
  expect(freePods(tick(again, facts(stop.until - 60, 'ceres', 'parked')))).toBeGreaterThan(0);
  const outpost = { ready: 9 * HOUR, pods: 0, at: 9 * HOUR, works: [], seen: 0 };
  const deed = { ...g.deeds[0], outpost };
  expect(portStop({ ...g, deeds: [deed] })).toEqual({ until: 9 * HOUR, label: 'Haulani Rim opens' });
  const base = { cut: 0, rooms: [{ id: 'shaft' as const, since: 0, ready: 5 * HOUR }] };
  expect(portStop({ ...g, deeds: [{ ...deed, outpost: { ...outpost, ready: 0 }, base }] })).toEqual({ until: 5 * HOUR, label: 'Shaft opens' });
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
  expect(left(59)).toBe('59s');
  expect(left(48 * 60)).toBe('48m');
});

it.each([
  [0, '12:00:00 AM', 0],
  [6, '6:00:00 AM', 90],
  [12, '12:00:00 PM', 180],
  [18, '6:00:00 PM', 270],
  [24, '12:00:00 AM', 0],
] as const)('keeps the readout and day markers together at hour %i UTC', (hour, label, turn) => {
  const seconds = Date.UTC(2026, 11, 31, hour) / 1000;
  expect(portTime(seconds)).toEqual({ iso: new Date(seconds * 1000).toISOString(), label, turn, date: hour === 24 ? '1 Jan' : '31 Dec' });
  expect(unchartedProfile.dayClock?.(seconds)).toEqual(portTime(seconds));
});

it('keeps minutes and seconds when switching to the twelve-hour clock', () => {
  const clock = portTime(Date.UTC(2026, 11, 31, 22, 7, 4) / 1000);
  expect(clock.label).toBe('10:07:04 PM');
  expect(clock.turn).toBeCloseTo(331.77);
});

it('books every stop it promises, also when the clock was read minutes before', () => {
  // The skip ends on the second itself. A stop that is not booked then leaves nothing to skip to, and she waits for ever.
  const g: Game = lying('occator');
  const deed = { site: 'haulani-rim', day: 0, price: 1_800, taken: 0, state: 'held' as const };
  const until = g.at + 2 * HOUR;
  const outpost = { ready: until, at: until, pods: 0, works: [], seen: 0 };
  const stands = { ...outpost, ready: 0, at: 0 };
  const waits: Game[] = [
    { ...g, deeds: [{ ...deed, outpost }] },
    { ...g, deeds: [{ ...deed, outpost: stands, base: { cut: 0, rooms: [{ id: 'shaft', since: 0, ready: until }] } }] },
    { ...g, busy: { until, what: 'Loading' } },
  ];
  for (const wait of waits) {
    const stop = portStop(wait)!;
    expect(stop.until).toBe(until);
    const before = tick(wait, facts(until - 800, 'ceres', 'parked'));
    expect(portStop(before)?.until, stop.label).toBe(until);
    const then = tick(before, facts(until, 'ceres', 'parked'));
    expect(then.at, stop.label).toBe(until);
    expect(portStop(then)?.until, stop.label).not.toBe(until);
  }
});

it('lets a clock left running at the berth go on for one day after the last thing under way', () => {
  const g = lying();
  expect(restAt(g, 5 * DAY)).toBe(6 * DAY);
  const job = firstOffers.find(o => o.id === 'first-machinery')!;
  const loading = ok(load(ok(accept(g, job)), job.id));
  expect(restAt(loading, loading.at)).toBe(loading.busy!.until + DAY);
  // A mine that brings up six pods a day needs four days for an empty bunker, and nothing more once it is full.
  const mine = (pods: number): Game => ({ ...g, deeds: [{ site: 'silver-lode', day: 0, price: 800, taken: 0, state: 'held', outpost: { ready: 0, pods, at: 0, works: [], seen: 0 } }] });
  expect(restAt(mine(0), 0)).toBe(5 * DAY);
  expect(restAt(mine(24), 0)).toBe(DAY);
});

it('goes on to what the company has to show, and lets a longer time pass it', () => {
  const game: Game = { ...lying('occator'), at: 100 * DAY + HOUR, company: { name: 'Norgate & Niece', since: 0, account: 0, day: 100, lines: [], weeks: [], news: [], made: 0 } };
  expect(portStop(game)).toBeUndefined();
  const line = { ship: 'vi', stops: [{ at: 'occator', loads: [] }, { at: 'highport', loads: [] }], next: 0, to: 'occator', from: 'ceres', due: 102 * DAY, left: 100 * DAY, cargo: [], since: 100 * DAY, loops: 0, sum: 0, began: 100 * DAY };
  const vi = { id: 'vi', hull: 'mule' as const, name: 'Auntie Vi', sound: 80, cost: 3_600, works: 'ceres', due: 0, ready: 0, paid: 0, use: 'freighter' as const };
  const flying = (loops: number): Game => ({ ...game, oldShips: [vi], company: { ...game.company!, lines: [{ ...line, loops }] } });
  const call = portStop(flying(0))!;
  expect(call).toEqual({ until: 102 * DAY, label: 'Auntie Vi calls at Occator Exchange', soft: true });
  // Later on nobody waits for every call: the week is what counts.
  expect(portStop(flying(1))).toEqual({ until: 105 * DAY, label: 'The week’s books', soft: true });
  expect(portSkip(game.at, 7 * DAY, call)!.until).toBe(game.at + 7 * DAY);
  // Work in port comes first, and the clock does not run on for the company while the page is closed.
  expect(portStop({ ...flying(0), busy: { until: 110 * DAY, what: 'Refitting' } })!.label).toBe('Refitting');
  expect(restAt(flying(0), game.at)).toBe(game.at + DAY);
});
