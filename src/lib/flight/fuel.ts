import type { Course } from './navigation';

// Gameplay parameters for a high-exhaust-velocity drive. Units are kg and km/s.
// The drive throttles force with wet mass to hold a constant acceleration.
export const DRY_MASS = 10_000;
export const TANK_CAPACITY = 20_000;
export const EXHAUST_SPEED = 250;

export function availableDeltaV(fuel: number) {
  return EXHAUST_SPEED * Math.log1p(fuel / DRY_MASS);
}

export function propellant(fuel: number, deltaV: number) {
  return -(DRY_MASS + fuel) * Math.expm1(-deltaV / EXHAUST_SPEED);
}

/** Evaluate from the confirmed departure mass, never from the previous
 * animation frame. A jump across both burns costs the same as real time. */
export function fuelAt(course: Course, elapsed: number) {
  const burned = (start: number, end: number) => Math.max(0, Math.min(end, elapsed) - start);
  const deltaV =
    Math.hypot(...course.outbound) * burned(course.departure, course.cutoff) +
    Math.hypot(...course.inbound) * burned(course.brake, course.arrival);
  return Math.max(0, course.startFuel - propellant(course.startFuel, deltaV));
}
