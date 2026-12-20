import type { Vec3 } from '../astro/kepler';

// A patched-conic encounter, in km and seconds. The input is the incoming
// asymptotic velocity relative to the body, not the speed at periapsis.
// The orbital pole selects the flyby plane. Mirroring the encounter gives
// the two possible outbound velocities for the same miss distance.
export function flyby(mu: number, radius: number, periapsis: number, excess: Vec3, host: Vec3, pole: Vec3) {
  const speed = Math.hypot(...excess);
  const cross: Vec3 = [
    pole[1] * excess[2] - pole[2] * excess[1],
    pole[2] * excess[0] - pole[0] * excess[2],
    pole[0] * excess[1] - pole[1] * excess[0],
  ];
  const length = Math.hypot(...cross);
  if (!(mu > 0 && radius > 0 && periapsis > radius && speed > 0 && length > 0)) return null;
  const turn = 2 * Math.asin(1 / (1 + (periapsis * speed ** 2) / mu));
  const solarSpeed = (v: Vec3) => Math.hypot(v[0] + host[0], v[1] + host[1], v[2] + host[2]);
  const incoming = solarSpeed(excess);
  const pass = (sign: number) => {
    const outbound = excess.map(
      (v, i) => v * Math.cos(turn) + (sign * cross[i] * speed * Math.sin(turn)) / length,
    ) as Vec3;
    return { outbound, change: solarSpeed(outbound) - incoming };
  };
  return { turn, incoming, passes: [pass(1), pass(-1)] };
}
