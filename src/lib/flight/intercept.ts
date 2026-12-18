import type { Vec3 } from '../astro/kepler';
import { DRIVE_SETTINGS, G, launchable } from './controls';
import { availableDeltaV, propellant } from './fuel';
import { interceptArcs, norm, type Course, type Result } from './navigation';
import { FORECAST_LIMIT, meetingPoint, predict, type Prediction } from './prediction';
import { subtract, surfaceCrossing, type State, type Propagator } from './propagator';

const sum = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const times = (a: Vec3, t: number): Vec3 => [a[0] * t, a[1] * t, a[2] * t];

export function holdAt(course: Course, elapsed: number, centre: Vec3, velocity: Vec3): State {
  const { radial, tangent, rate } = course.intercept!;
  const a = (elapsed - course.arrival) * rate,
    c = Math.cos(a),
    s = Math.sin(a);
  return {
    elapsed,
    impact: null,
    position: sum(centre, sum(times(radial, c), times(tangent, s))),
    velocity: sum(velocity, sum(times(radial, -rate * s), times(tangent, rate * c))),
  };
}

export const localLimit = (radiusKm: number) => Math.max(150000, radiusKm * 5);

export interface Approach {
  number: number;
  track: Prediction;
  body: number;
  start: State;
  drive: number;
  separation: number;
  fuel: number;
  slots: Vec3[];
}

// Search arrival windows in increasing time order. Matching a circular
// orbit at the approach point lets the force stay there without docking or
// inheriting a target's potentially unbound velocity.
export function planIntercept(g: Propagator, order: Approach): Result {
  const { number, track, body, start, drive, separation, fuel, slots } = order;
  const site = g.layout.nodes[body]?.body;
  if (
    !site ||
    !launchable(site) ||
    track.time !== start.elapsed ||
    start.impact ||
    !DRIVE_SETTINGS.some((d) => d === drive) ||
    !(separation > 0 && Number.isFinite(separation)) ||
    !(fuel >= 0 && Number.isFinite(fuel))
  )
    return { error: 'Check the departure and track.' };
  const source = 3 * body,
    earth = 3 * g.layout.indexOf('earth');
  g.seek(start.elapsed);
  const from = subtract(start.position, g.position(source));
  const clearance = Math.max(site.radiusKm, site.rings?.outerKm ?? 0);
  const maxRange = localLimit(site.radiusKm);
  if (norm(track.position) > maxRange || norm(from) > maxRange) return { error: 'Outside the local intercept area.' };
  const limit = drive * G;
  const budget = availableDeltaV(fuel);
  let fuelLimited = false;
  for (
    let duration = 240;
    duration <= FORECAST_LIMIT;
    duration = Math.min(FORECAST_LIMIT, duration + Math.max(60, Math.ceil((duration * 0.13) / 15) * 15))
  ) {
    const arrival = start.elapsed + duration;
    const candidate = meetingPoint(track, duration, separation);
    if (!candidate || norm(candidate) <= clearance || norm(candidate) > maxRange) break;
    // Rotate toward the nearer side of the projected position.
    const other = meetingPoint(track, duration, -separation)!;
    const sides =
      norm(subtract(other, from)) < norm(subtract(candidate, from)) ? [other, candidate] : [candidate, other];
    for (const radial of sides) {
      const radius = norm(radial);
      if (slots.some((slot) => radius - norm(slot) <= clearance)) continue;
      const direction = Math.sign(track.angular) || 1;
      const tangent = times([-radial[1], radial[0], 0], (direction * radius) / Math.hypot(radial[0], radial[1]));
      const rate = Math.sqrt(g.mu[body] / radius ** 3);
      const drift = g.velocity(source, arrival);
      const end: State = {
        elapsed: arrival,
        position: sum(g.position(source), radial),
        velocity: sum(drift, times(tangent, rate)),
        impact: null,
      };
      const delta = subtract(end.position, start.position);
      const guess = norm(subtract(delta, times(sum(start.velocity, end.velocity), duration / 2)));
      // Skip windows far beyond the reach of the two burns.
      if (guess > (limit + g.mu[body] / Math.min(radius, norm(from)) ** 2) * duration ** 2 * 0.16) continue;
      const arcs = interceptArcs(g, start, end, drive);
      if (!arcs) continue;
      if (arcs.deltaV > budget) {
        fuelLimited = true;
        continue;
      }
      const originPath: Vec3[] = [],
        earthPath: Vec3[] = [];
      let clear = true,
        peakSpeed = 0;
      let previous = from;
      for (const sample of arcs.samples) {
        g.seek(sample.elapsed);
        const centre = g.position(source);
        originPath.push(centre);
        earthPath.push(g.position(earth));
        peakSpeed = Math.max(peakSpeed, norm(sample.velocity));
        const relative = subtract(sample.position, centre);
        const delta = subtract(relative, previous);
        if (
          slots.some((slot) => {
            const point = sum(previous, slot);
            return surfaceCrossing(...point, ...delta, clearance) <= 1;
          })
        ) {
          clear = false;
          break;
        }
        previous = relative;
      }
      if (!clear) continue;
      return {
        course: {
          ...arcs,
          origin: site.id,
          target: site.id,
          drive,
          longCoast: false,
          departure: start.elapsed,
          arrival,
          startFuel: fuel,
          fuelUsed: propellant(fuel, arcs.deltaV),
          originPath,
          targetPath: originPath,
          earthPath,
          peakSpeed,
          slot: -1,
          longitude: 0,
          altitude: radius - site.radiusKm,
          orbitSpeed: radius * rate,
          intercept: { number, separation, radial, tangent, rate, predicted: predict(track, duration) },
        },
      };
    }
    if (duration === FORECAST_LIMIT) break;
  }
  return {
    error: fuelLimited
      ? 'Insufficient fuel for capture.'
      : 'No safe intercept within 90 min. Change the pass distance, increase thrust or wait.',
  };
}
