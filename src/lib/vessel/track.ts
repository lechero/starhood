import { TAU } from '../astro/constants';

// Orbits around one host in ring units. The station ring has radius 1 and
// turns once every `ring` seconds, so gravity is (TAU / ring)². Angles are
// inertial and lie in the ring plane. Times are seconds on the voyage clock.
export type Circle = { kind: 'circle'; from: number; radius: number; angle: number };
// Half an ellipse between two circular orbits. One burn leaves the first
// orbit, a second one a half turn later stays on the other.
export type Transfer = { kind: 'transfer'; from: number; until: number; r1: number; r2: number; angle: number };
export type Leg = Circle | Transfer;
// Radial and along-track speed are in ring radii per second.
export type Fix = { radius: number; angle: number; radial: number; along: number; period: number };

export const turnRate = (radius: number, ring: number) => TAU / (ring * radius ** 1.5);
export const transferTime = (r1: number, r2: number, ring: number) => (ring * ((r1 + r2) / 2) ** 1.5) / 2;

// Both burns as fractions of the ring's own orbital speed.
export function burns(r1: number, r2: number): [leave: number, stay: number] {
  const a = (r1 + r2) / 2;
  const onEllipse = (r: number) => Math.sqrt(2 / r - 1 / a);
  return [Math.abs(onEllipse(r1) - 1 / Math.sqrt(r1)), Math.abs(1 / Math.sqrt(r2) - onEllipse(r2))];
}

function eccentricAnomaly(mean: number, e: number) {
  let E = mean;
  for (let i = 0; i < 12; i++) E -= (E - e * Math.sin(E) - mean) / (1 - e * Math.cos(E));
  return E;
}

export function fix(leg: Leg, time: number, ring: number): Fix {
  if (leg.kind === 'circle') {
    const rate = turnRate(leg.radius, ring);
    return {
      radius: leg.radius,
      angle: leg.angle + rate * (time - leg.from),
      radial: 0,
      along: leg.radius * rate,
      period: TAU / rate,
    };
  }
  const { r1, r2 } = leg;
  const a = (r1 + r2) / 2;
  const e = Math.abs(r2 - r1) / (r1 + r2);
  // Climbing starts at the low point of the ellipse, descending at the high.
  const start = r2 >= r1 ? 0 : Math.PI;
  const rate = turnRate(a, ring);
  const E = eccentricAnomaly(start + rate * (Math.min(time, leg.until) - leg.from), e);
  const radius = a * (1 - e * Math.cos(E));
  const anomaly = 2 * Math.atan2(Math.sqrt(1 + e) * Math.sin(E / 2), Math.sqrt(1 - e) * Math.cos(E / 2));
  const gravity = (TAU / ring) ** 2;
  return {
    radius,
    angle: leg.angle + anomaly - start,
    radial: (Math.sqrt(gravity / a) * e * Math.sin(E)) / (1 - e * Math.cos(E)),
    along: Math.sqrt(gravity * a * (1 - e * e)) / radius,
    period: TAU / rate,
  };
}

// Legs are in time order. The last one is a circle with no end.
export const legAt = (legs: Leg[], time: number) => legs.findLast((leg) => leg.from <= time) ?? legs[0];
export const locate = (legs: Leg[], time: number, ring: number) => fix(legAt(legs, time), time, ring);

export function transfer(from: Circle, radius: number, depart: number, ring: number): [Transfer, Circle] {
  const until = depart + transferTime(from.radius, radius, ring);
  const angle = fix(from, depart, ring).angle;
  return [
    { kind: 'transfer', from: depart, until, r1: from.radius, r2: radius, angle },
    { kind: 'circle', from: until, radius, angle: angle + Math.PI },
  ];
}

const turn = (angle: number) => ((angle % TAU) + TAU) % TAU;

// Seconds to hold the present orbit so that the half ellipse ends `trail`
// radians behind the target. Undefined when the two orbits turn in step.
export function phasingWait(chaser: Circle, target: Circle, now: number, ring: number, trail = 0, earliest = 0) {
  const drift = turnRate(target.radius, ring) - turnRate(chaser.radius, ring);
  if (Math.abs(drift) * ring < 1e-6) return;
  const flight = transferTime(chaser.radius, target.radius, ring);
  const miss = fix(target, now + flight, ring).angle - trail - fix(chaser, now, ring).angle - Math.PI;
  const synodic = TAU / Math.abs(drift);
  let wait = turn(drift > 0 ? -miss : miss) / Math.abs(drift);
  // The target may still be on its way to that orbit.
  while (now + wait + flight < earliest) wait += synodic;
  return wait;
}
