import { Quaternion, Vector3, type InstancedBufferAttribute } from 'three';
import { RING_DEEP } from './ring-place';
import { heading } from './navy-ships';

// Where the Navy lies on the Ring, and the rounds that its ships make about the
// harbor. Metres, in the frame of the band: x along it from the great tower at the
// berth, y towards the Earth, z north. Up is away from the Earth, so up is -y.

/** The middle of the harbor's quay. It hangs on the side of the band that faces the berths, under its windows. */
export const HARBOR = { x: 2950, y: -(RING_DEEP / 2 + 56), z: -72 };

export interface Patrol {
  /** The middle of the round, half of its straight legs, and the radius of its turns, in metres. */
  middle: [x: number, y: number, z: number];
  leg: number;
  radius: number;
  /** Which way the second leg lies from the first, across the band. */
  aside: [y: number, z: number];
  /** Metres a second. */
  speed: number;
  /** How far she leans into a turn, in radians. */
  bank: number;
  /** Each ship: how far behind the first, how far to port and how far up, in metres. */
  ships: [astern: number, port: number, up: number][];
}
/** The destroyer on guard, and a flight of four fighters. */
export const patrols: Patrol[] = [
  {
    // She stays clear of the bridge from the great tower to the station.
    middle: [4300, -1800, -2150],
    leg: 2700,
    radius: 650,
    aside: [-0.72, -0.69],
    speed: 46,
    bank: 0.1,
    // She starts on the leg that is near the berth.
    ships: [[-10_600, 0, 0]],
  },
  {
    middle: [3000, -1900, -1375],
    leg: 3900,
    radius: 1000,
    aside: [-0.79, -0.61],
    speed: 210,
    bank: 1.05,
    ships: [
      [-8_800, 0, 0],
      [-8_754, 40, -6],
      [-8_754, -40, 5],
      [-8_708, -80, 10],
    ],
  },
];

const at = new Vector3(),
  way = new Vector3(),
  inner = new Vector3(),
  up = new Vector3(),
  port = new Vector3(),
  turned = new Quaternion();
/** How long a round is, in metres. */
export const roundOf = ({ leg, radius }: Patrol) => 4 * leg + 2 * Math.PI * radius;

/** Put a ship where she is after so many seconds: her place and her size, and her turn. */
export function lap(
  patrol: Patrol,
  [astern, abeam, above]: Patrol['ships'][number],
  seconds: number,
  spot: Pick<InstancedBufferAttribute, 'setXYZW'>,
  turn: Pick<InstancedBufferAttribute, 'setXYZW'>,
  n: number,
) {
  const { middle, leg, radius, aside, speed, bank } = patrol;
  const whole = roundOf(patrol),
    bend = Math.PI * radius;
  // The first leg starts at its end near the tower.
  let d = (((seconds * speed - astern) % whole) + whole) % whole;
  const back = d >= whole / 2;
  if (back) d -= whole / 2;
  const s = back ? -1 : 1;
  let lean = 0;
  if (d < 2 * leg) {
    at.set(s * (d - leg), -s * radius, 0);
    way.set(s, 0, 0);
    // She rolls into the turn before it and out of it after.
    const roll = Math.min(leg, 1.2 * radius);
    lean = Math.max(ease(1 - d / roll), ease(1 - (2 * leg - d) / roll)) * 0.5;
  } else {
    const a = (d - 2 * leg) / radius;
    at.set(s * (leg + radius * Math.sin(a)), -s * radius * Math.cos(a), 0);
    way.set(s * Math.cos(a), s * Math.sin(a), 0);
    lean = 0.5 + 0.5 * ease(Math.min(1, Math.min(d - 2 * leg, 2 * leg + bend - d) / (0.5 * radius)));
  }
  // Towards the middle of the turn, in the plane of the round.
  inner.set(-way.y, way.x, 0);
  const lay = (v: Vector3) => v.set(v.x, v.y * aside[0], v.y * aside[1]);
  lay(at);
  lay(way);
  lay(inner);
  up.set(0, -1, 0).addScaledVector(way, way.y).normalize();
  up.addScaledVector(inner, Math.tan(bank * lean))
    .addScaledVector(way, -up.dot(way))
    .normalize();
  port.crossVectors(up, way);
  at.addScaledVector(port, abeam).addScaledVector(up, above);
  turned.copy(heading(way, up));
  spot.setXYZW(n, middle[0] + at.x, middle[1] + at.y, middle[2] + at.z, 1);
  turn.setXYZW(n, turned.x, turned.y, turned.z, turned.w);
}
const ease = (t: number) => {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
};
