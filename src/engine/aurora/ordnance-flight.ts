import type { Vec3 } from '../../lib/astro/kepler';
import { ENGINES } from '../../lib/flight/missile';
import { burnState, gravity, type Burn } from './flight-physics';
import { cells, tubes } from './launchers';
import { metresPerUnit } from './profile';

// Starhood estimates, including fins and bands. Brown gives a stowage
// footprint order, not dimensions. See docs/SHIP-ART.md for the comparison.
// Four missiles abreast in pairs must pass the 46 x 30 m doors he draws.
export const rounds = {
  Missiles: { length: 36, span: 14, eject: 100, duration: 1.35, g: ENGINES.missile.g, range: 650 },
  Torpedoes: { length: 32, span: 11.5, eject: 90, duration: 1.9, g: ENGINES.torpedo.g, range: 640 },
};
export type Round = keyof typeof rounds;
export const droneRadius = 28; // metres to the range drone's field
const clearance = 16;

// Launch in the carrier's freely falling frame. Place the nose flush
// with the opening at release: the centre of a torpedo door, where the
// bore axis meets the plating. The motor stays cold until the tail clears.
function lane(kind: Round, mount: (typeof tubes)[number] | (typeof cells)[number], i: number) {
  const spec = rounds[kind];
  const vertical = kind === 'Missiles';
  const sign = !vertical && 'aft' in mount && mount.aft ? -1 : 1;
  const axis = vertical ? 2 : 0;
  const mouth: Vec3 = [mount.x * metresPerUnit, mount.y * metresPerUnit, mount.z * metresPerUnit];
  const position: Vec3 = [...mouth];
  position[axis] -= (sign * spec.length) / 2;
  const velocity: Vec3 = [0, 0, 0];
  velocity[axis] = sign * spec.eject;

  // Separate lanes at the practice range. Thrust adds to the ejection
  // velocity instead of replacing it when a round pitches away.
  // Fan away from the berth. The centre quad pitches aft, the two bow
  // quads pitch forward, preserving the order of the cells in a salvo.
  // The lower torpedo door of a shoulder fires wide and the upper one
  // high, so the pair never cross over the forebody.
  const tube = i % 3;
  const aim: Vec3 = vertical
    ? [i < 4 ? -0.58 : 0.19, i < 4 ? -0.82 : -1.02, 0.72]
    : [sign, mount.side * [0.5, 0.24, 0.58][tube], [0.16, 0.5, 0.43][tube]];
  if (vertical) {
    aim[0] += (i % 2) * 0.32;
    aim[1] += Math.floor((i < 4 ? i : i - 4) / 2) * 0.28;
  }
  const scale = (spec.g * gravity) / Math.hypot(...aim);
  const burn: Burn = {
    position,
    velocity,
    acceleration: [aim[0] * scale, aim[1] * scale, aim[2] * scale],
    ignition: (spec.length + clearance) / spec.eject,
    duration: spec.duration,
  };
  const cutoff = burn.ignition + burn.duration;
  const coast = burnState(burn, cutoff);
  // Fixed targets on a plane downrange of each launcher. Solve for
  // contact between the coasting nose and the near side of the field.
  const beyond = mouth[axis] + sign * spec.range - coast.position[axis];
  const passage = beyond / coast.velocity[axis];
  const target = burnState(burn, cutoff + passage).position;
  const impact = cutoff + passage - (spec.length / 2 + droneRadius) / coast.speed;
  return { spec, burn, cutoff, impact, target, mouth, speed: coast.speed, allowedAtBerth: vertical || mount.side < 0 };
}

export const lanes = {
  Missiles: cells.map((mount, i) => lane('Missiles', mount, i)),
  Torpedoes: tubes.map((mount, i) => lane('Torpedoes', mount, i)),
};

export type Lane = ReturnType<typeof lane>;
export function roundState(lane: Lane, age: number) {
  const state = burnState(lane.burn, Math.max(0, Math.min(age, lane.impact)));
  if (age < 0) return { ...state, velocity: [0, 0, 0] as Vec3, speed: 0, phase: 'Ready' };
  const phase =
    age < lane.burn.ignition ? 'Cold launch' : age < lane.cutoff ? 'Boost' : age < lane.impact ? 'Coast' : 'Intercept';
  return { ...state, phase };
}
