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
  /** How much faster than an ordinary drive hers cruises where the times are left to the planner. 1 when unsaid. */
  pace?: number;
}
export const inertMass = (mass?: MassProfile) => (mass ? mass.dryKg + mass.cargoKg : DRY_MASS);
// Economy mode trades power for higher effective exhaust velocity. The
// transfer throttle sets the mode for the whole leg. Never discount Δv
// itself, since the trajectory and braking impulse still have to match.
export const driveEfficiency = (drive: number) => 1 + .85 * Math.max(0, 1 - Math.sqrt(drive));
const exhaust = (mass: MassProfile | undefined, drive: number) =>
  EXHAUST_SPEED * (mass?.trim ?? 1) * driveEfficiency(drive);

export function availableDeltaV(fuel: number, mass?: MassProfile, drive = 1) {
  return exhaust(mass, drive) * Math.log1p(fuel / inertMass(mass));
}

export function propellant(fuel: number, deltaV: number, mass?: MassProfile, drive = 1) {
  return -(inertMass(mass) + fuel) * Math.expm1(-deltaV / exhaust(mass, drive));
}

/** Fuel to have aboard for a flight, itself carried along until it burns. */
export function fuelFor(deltaV: number, mass?: MassProfile, drive = 1) {
  return inertMass(mass) * Math.expm1(deltaV / exhaust(mass, drive));
}

// Why her tank will not do. What she needs is rounded up and what she has
// down, so the two never read the same and a tank with the first is enough,
// unless the trip was refused part way and needs `more` than that.
export function fuelRefusal(need: number, have: number, digits = 1, more = false) {
  const unit = 10 ** digits;
  const up = (Math.ceil(need * unit) / unit).toFixed(digits);
  const down = (Math.floor(have * unit) / unit).toFixed(digits);
  return 'Insufficient fuel. Need ' + (more ? 'more than ' : '') + up + ' km/s Δv, have ' + down + '.';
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
  return Math.max(0, course.startFuel - propellant(course.startFuel, deltaV, course.mass, course.drive));
}
