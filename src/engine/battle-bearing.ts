import { subtract } from '../lib/flight/propagator';
import type { Vec3 } from '../lib/astro/kepler';

type Fix = { position: Vec3; velocity: Vec3 };

// North on the scope is encounter +X. Clockwise bearings run towards +Y.
// The radial scale shows true slant range, including the vertical component.
export function bearing(origin: Fix, track: Fix) {
  const [x, y, z] = subtract(track.position, origin.position);
  const [vx, vy, vz] = subtract(track.velocity, origin.velocity);
  const range = Math.hypot(x, y, z);
  const angle = Math.atan2(y, x);
  return {
    angle,
    azimuth: (360 + (angle * 180) / Math.PI) % 360,
    elevation: (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI,
    range,
    closure: range ? -(vx * x + vy * y + vz * z) / range : 0,
    vx,
    vy,
  };
}

export function scopeRadius(ranges: number[]) {
  const extent = Math.max(1000, ...ranges) * 1.08;
  const decade = 10 ** Math.floor(Math.log10(extent));
  return (Math.ceil((2 * extent) / decade) * decade) / 2;
}
