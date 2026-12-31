import { EXHAUST_SPEED } from './ranges';
import { impulse, terminalTime } from './terminal';
import { arcImpulse } from './maneuvers';
import type { Course } from './navigation';

// Gameplay parameters for a high-exhaust-velocity drive. Units are kg and km/s.
// The drive throttles force with wet mass to hold a constant acceleration.
export const DRY_MASS = 10_000;
export const TANK_CAPACITY = 20_000;
export { EXHAUST_SPEED };

export interface MassProfile {
  dryKg: number;
  tankKg: number;
  cargoKg: number;
  /** How much more her drive gives for the same fuel in a good hand. 1 when unsaid. */
  trim?: number;
}
export const inertMass = (mass?: MassProfile) => (mass ? mass.dryKg + mass.cargoKg : DRY_MASS);
const exhaust = (mass?: MassProfile) => (mass?.trim ? EXHAUST_SPEED * mass.trim : EXHAUST_SPEED);

export function availableDeltaV(fuel: number, mass?: MassProfile) {
  return exhaust(mass) * Math.log1p(fuel / inertMass(mass));
}

export function propellant(fuel: number, deltaV: number, mass?: MassProfile) {
  return -(inertMass(mass) + fuel) * Math.expm1(-deltaV / exhaust(mass));
}

/** Integrate thrust magnitude in km/s. Braking also costs propellant. */
export function burnDeltaV(course: Course, elapsed: number) {
  const burned = (start: number, end: number) => Math.max(0, Math.min(end, elapsed) - start);
  const release = terminalTime(course.portArcs, true);
  const capture = terminalTime(course.portArcs, false);
  const brake = burned(course.brake, course.arrival);
  const final = burned(course.arrival - capture, course.arrival);
  return (
    arcImpulse(course.burns, elapsed) +
    impulse(burned(course.departure, course.cutoff), Math.hypot(...course.outbound), release) +
    impulse(brake, Math.hypot(...course.inbound), final)
  );
}

/** Evaluate from the confirmed departure mass, never from the previous
 * animation frame. A jump across both burns costs the same as real time. */
export function fuelAt(course: Course, elapsed: number) {
  const deltaV = burnDeltaV(course, elapsed);
  return Math.max(0, course.startFuel - propellant(course.startFuel, deltaV, course.mass));
}
