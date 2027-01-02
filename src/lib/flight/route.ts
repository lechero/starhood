import { availableDeltaV, propellant, TANK_CAPACITY } from './fuel';
import type { Course, Order } from './navigation';

export interface Leg {
  course: Course;
  /** Fill the tank when docking at this leg's destination. */
  refuel: boolean;
}

export const reserve = (course: Course) => Math.max(0, course.startFuel - course.fuelUsed);
export const afterStop = (leg: Leg) => (leg.refuel ? (leg.course.mass?.tankKg ?? TANK_CAPACITY) : reserve(leg.course));

/** A stop is instantaneous. At a shared boundary the next leg owns the state. */
export function legIndexAt(route: readonly Leg[], elapsed: number) {
  const index = route.findIndex(({ course }) => elapsed < course.arrival);
  return index < 0 ? route.length - 1 : index;
}

export function onwardOrder(epoch: number, leg: Leg, target: string, drive: number, longCoast: boolean): Order {
  const { course } = leg;
  return {
    epoch,
    origin: course.target,
    stationSlot: course.slot,
    mass: course.mass,
    state: { ...course.samples.at(-1)!, impact: null },
    fuel: afterStop(leg),
    target,
    drive,
    longCoast,
  };
}

/** A stale worker response must never replace a newer departure or fuel plan. */
export function matchesDeparture(course: Course, order: Order) {
  const start = course.samples[0];
  return (
    course.startFuel === order.fuel &&
    course.mass?.dryKg === order.mass?.dryKg &&
    course.mass?.tankKg === order.mass?.tankKg &&
    course.mass?.cargoKg === order.mass?.cargoKg &&
    course.mass?.trim === order.mass?.trim &&
    course.mass?.pace === order.mass?.pace &&
    (order.destinationSlot === undefined || course.slot === order.destinationSlot) &&
    course.deltaV <= availableDeltaV(order.fuel, order.mass, course.drive) &&
    start.elapsed === order.state.elapsed &&
    course.origin === order.origin &&
    start.position.every(
      (value, i) => value === order.state.position[i] && start.velocity[i] === order.state.velocity[i],
    )
  );
}

/** The drive controls acceleration as mass changes. Switching a refill therefore
 * changes downstream propellant costs but leaves the trajectory and dates intact. */
export function changeRefuel(route: readonly Leg[], index: number, refuel: boolean): Leg[] | null {
  const next = route.slice();
  next[index] = { ...route[index], refuel };
  for (let i = index + 1; i < next.length; i++) {
    const startFuel = afterStop(next[i - 1]);
    const { course } = next[i];
    if (course.startFuel === startFuel) break;
    if (course.deltaV > availableDeltaV(startFuel, course.mass, course.drive)) return null;
    next[i] = {
      ...next[i],
      course: { ...course, startFuel, fuelUsed: propellant(startFuel, course.deltaV, course.mass, course.drive) },
    };
  }
  return next;
}
