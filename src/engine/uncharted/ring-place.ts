import type { Vec3 } from '../../lib/astro/kepler';
import { stationRadius } from '../../lib/flight/navigation';
import type { Port } from '../../lib/flight/ship-stations';
import { livingSol } from '../../lib/world/system';
import { stationScale } from '../docking';
import type { DeckStatus } from '../ship-ports';

// Where the Ring round the Earth lies. Its great towers stand at the berths of the
// Earth, so it runs at their height, 7,327 km over the ground. It passes each of
// them on the side of the Earth and to the north, where hardly a flight goes:
// `ring-place.test.ts` says how few. A bridge leads from the foot of the tower to
// the station, and the tower and its saucer stand over it.

const earth = livingSol.bodies.find((body) => body.id === 'earth')!;
const TAU = 2 * Math.PI;
/** From the middle of the Earth, in metres. */
export const RING_RADIUS = stationRadius(earth) * 1000;
/** The places on it where a small hub stands. A berth is at every 1,024th. */
export const JOINTS = 8192;
export const JOINTS_A_BERTH = JOINTS / 8;
/** From one small hub to the next, in metres. */
export const JOINT = (TAU * RING_RADIUS) / JOINTS;
/** How thick it is towards the Earth, and how tall, in metres. */
export const RING_DEEP = 520;
export const RING_TALL = 300;
/** Where its middle runs, seen from a berth: so far towards the Earth, and so far north, in metres. */
export const RING_ASIDE = { inward: 3450, north: 2900 };
/** How far the mast of a station reaches towards the Earth, in metres from the berth. */
export const stationMast = (port: Port) => 21 + 347 * stationScale(port);

export interface RingPlace {
  /** From the ship to the nearest joint, or to the berth named by `port`, in metres. */
  from: Vec3;
  /** Unit vectors there: to the middle of the Earth, along the way it turns, and north. */
  inward: Vec3;
  along: Vec3;
  pole: Vec3;
  /** Which joint that is, counted from a berth. */
  joint: number;
  /** The station there, if she is near one. */
  port?: Port;
  /** It runs through the launch yard, whose orbit is tipped against the other berths'. */
  yard: boolean;
}

const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a);
  return [a[0] / l, a[1] / l, a[2] / l];
};
const mix = (a: Vec3, p: number, b: Vec3, q: number): Vec3 => [
  a[0] * p + b[0] * q,
  a[1] * p + b[1] * q,
  a[2] * p + b[2] * q,
];

type Status = Pick<DeckStatus, 'state' | 'bodies' | 'departure' | 'phase' | 'freeFlight' | 'orbitFor'>;
/**
 * The launch yard, where a captain begins, circles in the plane of the
 * ecliptic, and the numbered berths over the equator. She lies at one or at the
 * other, and no course leads back to the yard: until she comes to another berth
 * the Ring runs through the yard, and from then on through the berths.
 */
export function ringPlace(s: Status, near?: { port: Port; offset: Vec3 } | null): RingPlace {
  const middle = s.bodies.find(({ body }) => body.id === 'earth')!.position;
  const left = s.departure?.port;
  // The sites of the support orbit are not on it.
  const slot = near?.port.id === 'earth' && (near.port.slot ?? 0) < 8 ? near.port.slot : undefined;
  const fresh =
    s.freeFlight?.fromSlot === null || (left?.id === 'earth' && left.slot === null && s.phase !== 'arrived');
  const yard = fresh && typeof slot !== 'number';
  const at = typeof slot === 'number' || (slot === null && yard) ? near! : undefined;
  const { slots, radius, speed } = s.orbitFor('earth');
  const pole: Vec3 = yard ? [0, 0, 1] : unit(cross(slots[0], slots[2]));
  const ship = sub(s.state.position, middle);
  if (at) {
    const inward = unit(mix(ship, -1, at.offset, -1));
    return {
      from: mix(at.offset, 1000, at.offset, 0),
      inward,
      along: cross(inward, pole),
      pole,
      joint: 0,
      port: at.port,
      yard,
    };
  }
  // The yard starts at heading π/3 and goes round at the same pace as the berths.
  const turned = -Math.PI / 6 + (s.state.elapsed * speed) / radius;
  const first: Vec3 = yard ? [Math.cos(turned), Math.sin(turned), 0] : unit(slots[0]),
    next = cross(pole, first);
  const joint = Math.round((Math.atan2(dot(ship, next), dot(ship, first)) / TAU) * JOINTS);
  const angle = (joint / JOINTS) * TAU;
  const out = mix(first, Math.cos(angle), next, Math.sin(angle));
  return {
    from: mix(mix(out, RING_RADIUS - RING_ASIDE.inward, ship, -1000), 1, pole, RING_ASIDE.north),
    inward: [-out[0], -out[1], -out[2]],
    along: cross(pole, out),
    pole,
    joint: (joint + JOINTS) % JOINTS_A_BERTH,
    yard,
  };
}

/** From below, where the Ring is near: it arches over her and over the station, with the Earth behind, as in the
 * painting on the homepage. `way` leads to the Earth. */
export const ringEye = (way: Vec3) => ({
  azimuth: Math.atan2(way[1], way[0]) - 1.94,
  polar: 1.95 + 0.9 * Math.atan2(way[2], Math.hypot(way[0], way[1])),
});
/** As long as it is no further off than this, in metres. */
const OVERHEAD = 120_000;
export const underRing = (s: Status) => Math.hypot(...ringPlace(s).from) < OVERHEAD;
