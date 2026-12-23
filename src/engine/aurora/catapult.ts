import type { Vec3 } from '../../lib/astro/kepler';
import { launchTubes, slot } from './airframes';
import { metresPerUnit } from './profile';
import { burnState } from './flight-physics';

// Carrier-powered stroke from the hidden breech through the crown slot.
// Even the longest folded fighter clears the lip before it can steer.
const breech = slot.aft - 2;
const doorTime = 1.2;
const strokeTime = 4.2;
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
