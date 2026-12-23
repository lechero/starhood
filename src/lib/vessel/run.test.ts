import { describe, expect, it } from 'vitest';
import { paceFor, paces, step, type Clock, type Run } from './run';

const flight = 2461000.5;
const clock = (over: Partial<Clock> = {}): Clock => ({
  elapsed: 0,
  rate: 1,
  paused: false,
  preview: false,
  flight,
  stale: 0,
  ...over,
});

// A deck that tells the time once a frame, with a timer that asks every 60 ms.
// Setting a pace tells the time at once, as the deck does.
function fly(wait: number, frame: number, from = 1) {
  const run: Run = { time: wait, flight };
  let elapsed = 0;
  let rate = from;
  let told = { elapsed, rate, at: 0 };
  const asked: number[] = [];
  for (let wall = 60; wall < 120_000; wall += 60) {
    elapsed += 0.06 * rate;
    if (wall - told.at >= frame) told = { elapsed, rate, at: wall };
    const next = step(run, clock({ elapsed: told.elapsed, rate: told.rate, stale: (wall - told.at) / 1000 }), true);
    if (!next) continue;
    if ('end' in next) return { over: elapsed - wait, wall: wall / 1000, asked, end: next.end };
    run.asked = rate = next.pace;
    asked.push(rate);
    told = { elapsed, rate, at: wall };
  }
  throw new Error('the run never ended');
}

describe('clock run', () => {
  it('picks the fastest pace that leaves half a second to the burn', () => {
    expect(paceFor(6 * 86400)).toBe(86400);
    expect(paceFor(43200)).toBe(86400);
    expect(paceFor(43199)).toBe(18000);
    expect(paceFor(1800)).toBe(3600);
    expect(paceFor(299)).toBe(60);
    expect(paceFor(1)).toBe(60);
    expect(paces).toEqual([...paces].sort((a, b) => a - b));
  });

  it.each([
    ['a smooth frame', 16],
    ['a slow frame', 660],
    ['a frame every two seconds', 2000],
  ])('stops within seconds of the burn on %s', (_, frame) => {
    for (const wait of [200, 2 * 3600 + 960, 16 * 3600, 6 * 86400 + 15 * 3600]) {
      const flown = fly(wait, frame);
      expect(flown.end).toBe('restore');
      // Never short of the burn, and no more than one tick at a minute a second past it.
      expect(flown.over).toBeGreaterThanOrEqual(0);
      expect(flown.over).toBeLessThan(8);
      // A wait of days takes seconds, not minutes.
      expect(flown.wall).toBeLessThan(40);
      // The clock only ever slows on the way in.
      expect(flown.asked).toEqual([...flown.asked].sort((a, b) => b - a));
    }
  });

  it('runs a wait of days at a day a second and a short one at a minute a second', () => {
    expect(fly(6 * 86400, 16).asked).toEqual([86400, 18000, 3600, 600, 60]);
    expect(fly(200, 16).asked).toEqual([60]);
  });

  it('hands the clock back when the ship is there, the clock is held or the order is gone', () => {
    const run: Run = { time: 5000, flight, asked: 600 };
    expect(step(run, clock({ elapsed: 5000, rate: 600 }), true)).toEqual({ end: 'restore' });
    expect(step(run, clock({ elapsed: 100, rate: 600, paused: true }), true)).toEqual({ end: 'restore' });
    expect(step(run, clock({ elapsed: 100, rate: 600, preview: true }), true)).toEqual({ end: 'restore' });
    expect(step(run, clock({ elapsed: 100, rate: 600 }), false)).toEqual({ end: 'restore' });
  });

  it('leaves the clock alone when someone picked another pace or reset the flight', () => {
    const run: Run = { time: 50_000, flight, asked: 3600 };
    expect(step(run, clock({ elapsed: 100, rate: 10 }), true)).toEqual({ end: 'leave' });
    expect(step(run, clock({ elapsed: 100, rate: 3600, flight: flight + 3 }), true)).toEqual({ end: 'leave' });
    // Before it has set a pace of its own, any pace is the one it found.
    expect(step({ time: 40_000, flight }, clock({ elapsed: 100, rate: 10 }), true)).toEqual({ pace: 18000 });
  });

  it('counts the flight on between frames only at the pace it set', () => {
    const run: Run = { time: 10_000, flight, asked: 3600 };
    // Two seconds since the last frame at an hour a second: 7,200 s on.
    expect(step(run, clock({ elapsed: 2000, rate: 3600, stale: 2 }), true)).toEqual({ pace: 600 });
    expect(step(run, clock({ elapsed: 2900, rate: 3600, stale: 2 }), true)).toEqual({ end: 'restore' });
    // The same frame read fresh still has an hour and more to go.
    expect(step(run, clock({ elapsed: 2000, rate: 3600 }), true)).toBeUndefined();
  });
});
