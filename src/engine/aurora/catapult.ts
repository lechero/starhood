import type { Vec3 } from '../../lib/astro/kepler';
import { breech, launchTubes, slot } from './airframes';
import { metresPerUnit } from './profile';
import { burnState } from './flight-physics';

// Carrier-powered stroke from the launch airlock down the tube and out of
// its door. Even the longest folded fighter clears the lip before it can
// steer. The books have a fighter away within seconds of the order, so the
// stroke is a hard one: 7 g over 124 m leaves the door at 130 m/s. The
// figures are ours. The door draws back and the coils charge first.
const doorTime = 0.9;
const strokeTime = 1.9;
export const releaseTime = doorTime + strokeTime;
export const lanePhase = (age: number) =>
  age < doorTime ? 0.2 + (0.09 * age) / doorTime : 0.29 + (0.11 * (age - doorTime)) / strokeTime;

export function railState(side: number, second: boolean, age: number) {
  const tube = launchTubes[Number(second)];
  const distance = (slot.fore + 4 - breech) * metresPerUnit;
  const position: Vec3 = [breech * metresPerUnit, side * tube.y * metresPerUnit, tube.z * metresPerUnit];
  return burnState(
    {
      position,
      velocity: [0, 0, 0],
      acceleration: [(2 * distance) / strokeTime ** 2, 0, 0],
      ignition: doorTime,
      duration: strokeTime,
    },
    age,
  );
}
