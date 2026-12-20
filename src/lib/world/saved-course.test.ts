import { describe, expect, it } from 'vitest';
import { planCourse, resumeStationCourse, type StationBurns } from '../flight/navigation';
import { Propagator } from '../flight/propagator';
import { LENT_TANK_KG } from './bridge';
import { newCareer, parseCareer, type Career } from './career';
import { CYCLE_ANCHOR_JD } from './forces';
import { LivingMarket } from './market';
import { resumeSaved } from './saved-course';
import { livingSol } from './system';
import { lentOrder } from './lent-ship';

const EPOCH = CYCLE_ANCHOR_JD + 340;

/** Burns that no longer reach their berth, as courses saved before Sol's orbits were corrected (#51) now do. */
const stale = <T extends StationBurns>(burns: T): T => ({ ...burns, arrival: burns.arrival + 6 * 3600 });

function roundTrip(c: Career) {
  const copy = parseCareer(JSON.parse(JSON.stringify(c)));
  if (!copy.ok) throw Error(copy.error);
  return copy.career;
}

describe('a saved course', () => {
  const gravity = new Propagator(livingSol, EPOCH);
  const order = lentOrder('highport', 'shackleton', EPOCH, 0, 1, false, LENT_TANK_KG, gravity);
  const course = planCourse(livingSol, order);

  it('replays as saved while its burns still reach the berth', () => {
    expect(resumeSaved(gravity, order, course).arrival).toBe(course.arrival);
  });

  it('is planned again from the same berth, time and thrust once they no longer do', () => {
    expect(() => resumeStationCourse(gravity, order, stale(course))).toThrow();
    const again = resumeSaved(gravity, order, stale(course));
    expect(again.samples[0].elapsed).toBe(order.state.elapsed);
    // The planner is deterministic: the same order gives the same course.
    expect(again.arrival).toBeCloseTo(course.arrival, 3);
    expect(again.fuelUsed).toBeCloseTo(course.fuelUsed, 3);
  });
});

describe('a career saved under the old orbits', () => {
  it(
    'still opens, and its next save keeps courses that replay',
    () => {
      const fresh = roundTrip(new LivingMarket(roundTrip(newCareer(Date.UTC(2026, 11, 19, 12), 'old-orbits'))).advance(0).career);
      const old = structuredClone(fresh);
      for (const r of old.trade!.routes) r.plan = stale(r.plan);
      const reopened = new LivingMarket(roundTrip(old)).advance(old.trade!.time).career;
      const routes = reopened.trade!.routes;
      expect(routes.length).toBe(fresh.trade!.routes.length);
      // Every saved course was planned again: none keeps the burns that missed.
      const missed = new Set(old.trade!.routes.map((r) => `${r.id}:${r.plan.arrival}`));
      expect(routes.filter((r) => missed.has(`${r.id}:${r.plan.arrival}`))).toEqual([]);
      // And the career saved after it opens as it is, with no planning.
      expect(() => new LivingMarket(roundTrip(reopened))).not.toThrow();
    },
    120_000,
  );
});
