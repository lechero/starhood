import { describe, expect, it } from 'vitest';
import { jdFromUnixMs } from '../astro/time';
import { massOf, newGame } from '../uncharted/game';
import { ringWorks, throughRing } from './clear-of-ring';
import { planCourse, sampleCourse, stationAt, type Course, type Order } from './navigation';
import { Propagator } from './propagator';
import { flightSystem } from './ship-belt';

const day = jdFromUnixMs(Date.UTC(2026, 11, 26)),
  mass = massOf(newGame(1));
/** A flight from a berth of the Earth, so many days on. */
function order(target: string, slot: number, days: number, more: Partial<Order> = {}): Order {
  const epoch = day + days,
    system = flightSystem({ origin: 'earth', target });
  return {
    epoch,
    origin: 'earth',
    target,
    state: stationAt(new Propagator(system, epoch), 'earth', 0, [0, 0, 0], slot).state,
    stationSlot: slot,
    destinationSlot: 0,
    drive: 1,
    constantDrive: true,
    longCoast: false,
    mass,
    fuel: mass.tankKg,
    ...more,
  };
}
const plan = (ask: Order) => planCourse(flightSystem(ask), ask);
const crosses = (course: Course, ask: Order) => {
  const at = (elapsed: number) => sampleCourse(course, elapsed);
  return throughRing(new Propagator(flightSystem(ask), ask.epoch), at(course.departure), at, true);
};

describe('a flight from a berth under the Ring', () => {
  // Left by the first exit, these go through the Ring or through Norfolk.
  const found: [target: string, slot: number, days: number][] = [
    ['sun-earth-l2', 4, 378],
    ['sun-mars-l5', 3, 70],
    ['mars', 7, 91],
    ['mars', 5, 609],
  ];
  it.each(found)('to %s from berth %i, %f days on, takes the next exit', (target, slot, days) => {
    const ask = order(target, slot, days);
    const first = plan({ ...ask, plan: { nodes: [], window: 0 } });
    expect(crosses(first, ask)).toBe(true);
    const course = plan(ask);
    expect(crosses(course, ask)).toBe(false);
    // An eighth of the berth's orbit later.
    expect(course.departure - first.departure).toBeGreaterThan(1500);
    expect(course.departure - first.departure).toBeLessThan(2500);
  });
  it.each([
    [3, 183.3],
    [7, 621.3],
  ])('looks at all eight exits below 1 g, and takes none through it: berth %i, %f days on', (slot, days) => {
    const ask = order('sun-mars-l5', slot, days, { drive: 0.25 });
    expect(crosses(plan(ask), ask)).toBe(false);
  });
  it('leaves at once when nothing is in the way, and as before without the Ring', () => {
    for (const slot of [0, 3, 6]) {
      const ask = order('moon', slot, 4),
        course = plan(ask);
      expect(crosses(course, ask)).toBe(false);
      const first = plan({ ...ask, plan: { nodes: [], window: course.window } });
      expect(course.departure).toBe(first.departure);
    }
  });
  it('keeps to the exit that the pilot chose, and knows no Ring outside Uncharted', () => {
    const [target, slot, days] = found[0];
    expect(
      crosses(plan(order(target, slot, days, { plan: { nodes: [], window: 0 } })), order(target, slot, days)),
    ).toBe(true);
    const admiral = order(target, slot, days, { constantDrive: undefined });
    expect(crosses(plan(admiral), admiral)).toBe(true);
  });
  it('has no works in the berth itself', () => {
    for (const [low, high] of Object.values(ringWorks)) expect(low.every((v, k) => v < high[k])).toBe(true);
  });
});
