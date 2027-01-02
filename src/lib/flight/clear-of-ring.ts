import type { Vec3 } from '../astro/kepler';
import type { Waypoint } from './navigation';
import type { Propagator } from './propagator';

// The Ring round the Earth as a pilot has to think of it: where it runs beside a
// berth, and what stands out from it. The pictures are drawn from the same
// numbers, in src/engine/uncharted. When the way out of a berth goes through the
// Ring she takes the next exit, as traffic control would have it.
//
// Metres, in the frame of the band: x along it from the great tower at the berth,
// the way she circles, y towards the Earth, z north.

/** How thick the Ring is towards the Earth, and how tall. */
export const RING_DEEP = 520;
export const RING_TALL = 300;
/** Where its middle runs, seen from a berth: so far towards the Earth, and so far north. */
export const RING_ASIDE = { inward: 3450, north: 2900 };

/** What no ship may fly through. */
export const ringWorks: Record<
  'band' | 'tower' | 'harbor' | 'roads' | 'lift' | 'east' | 'west',
  readonly [low: Vec3, high: Vec3]
> = {
  band: [
    [-Infinity, -RING_DEEP / 2, -RING_TALL / 2],
    [Infinity, RING_DEEP / 2, RING_TALL / 2],
  ],
  // The great tower at the berth, with its saucer.
  tower: [
    [-430, -430, -2300],
    [430, 430, 900],
  ],
  // Norfolk, where the Navy lies.
  harbor: [
    [1250, -660, -1510],
    [4650, -150, 0],
  ],
  // The Roads under it, where the second flight lies.
  roads: [
    [1060, -215, -1455],
    [3730, 175, -145],
  ],
  // The elevator, from the wheel on top of it all the way down.
  lift: [
    [4840, -730, -440],
    [6050, Infinity, 190],
  ],
  // The rafts where the plates are kept for what is still being built, and the tugs about them.
  east: [
    [7680, -1110, -790],
    [9560, 60, -150],
  ],
  west: [
    [-5220, -1110, -790],
    [-3340, 60, -150],
  ],
};
const works = Object.values(ringWorks);
/** How far she has to stay from it, for her own length and then some. */
const ROOM = 150;
/** So far from the berth nothing of it can be in her way, in metres, and she is as far as that after so many seconds. */
const PAST = 14_000;
const LONGEST = 400;

/** Whether her way goes through the Ring, on the way out of a berth of the Earth or on the way in.
 * `berth` is where she lies, and `ship` where she is at any other second of the voyage. */
export function throughRing(
  gravity: Propagator,
  berth: Waypoint,
  ship: (elapsed: number) => Waypoint,
  leaves: boolean,
) {
  const earth = gravity.layout.indexOf('earth') * 3;
  const drift = gravity.velocity(earth, berth.elapsed);
  gravity.seek(berth.elapsed);
  const out = sub(berth.position, gravity.position(earth)),
    way = sub(berth.velocity, drift);
  const radius = Math.hypot(...out),
    rate = Math.hypot(...way) / radius;
  const x = unit(out),
    z = unit(cross(out, way)),
    y = cross(z, x);
  const spot = (at: Vec3, seconds: number): Vec3 => {
    const a = dot(at, x),
      b = dot(at, y);
    // The Ring turns with the berth.
    const ahead = Math.atan2(b, a) - rate * seconds;
    return [
      Math.atan2(Math.sin(ahead), Math.cos(ahead)) * radius * 1000,
      (radius - Math.hypot(a, b)) * 1000 - RING_ASIDE.inward,
      dot(at, z) * 1000 - RING_ASIDE.north,
    ];
  };
  let last = spot(out, 0);
  for (let t = 2; t <= LONGEST; t += 2) {
    const seconds = leaves ? t : -t,
      when = berth.elapsed + seconds;
    gravity.seek(when);
    const now = spot(sub(ship(when).position, gravity.position(earth)), seconds);
    const steps = Math.max(1, Math.ceil(Math.hypot(...sub(now, last)) / 100));
    for (let i = 1; i <= steps; i++) {
      const p = last.map((v, k) => v + ((now[k] - v) * i) / steps);
      if (works.some(([low, high]) => p.every((v, k) => v > low[k] - ROOM && v < high[k] + ROOM))) return true;
    }
    if (Math.hypot(now[0], now[1] + RING_ASIDE.inward, now[2] + RING_ASIDE.north) > PAST) return false;
    last = now;
  }
  return false;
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
