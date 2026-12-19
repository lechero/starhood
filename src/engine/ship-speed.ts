import { sol } from '../data/sol';
import type { Vec3 } from '../lib/astro/kepler';
import { G, launchable } from '../lib/flight/controls';
import { norm, sampleCourse, type Course } from '../lib/flight/navigation';
import { elapsedAt, playback, playhead } from '../lib/flight/playback';
import { Propagator, subtract, type State } from '../lib/flight/propagator';
import type { ShipStatus } from './ship-session';

export const speedBodies = sol.bodies.filter((b) => b.id === 'sun' || launchable(b));
export function speedBodyName(id: string, inSentence = false) {
  const name = speedBodies.find((b) => b.id === id)!.name;
  return inSentence && (id === 'sun' || id === 'moon') ? 'the ' + name : name;
}
const zero: Vec3 = [0, 0, 0];

// Positive radial velocity means increasing separation. The transverse
// component includes motion out of the ecliptic as well as across the sky.
export function relativeMotion(ship: State, position: Vec3, velocity: Vec3) {
  const d = subtract(ship.position, position);
  const v = subtract(ship.velocity, velocity);
  const range = norm(d),
    speed = norm(v);
  const radial = range ? (d[0] * v[0] + d[1] * v[1] + d[2] * v[2]) / range : 0;
  const transverse = Math.sqrt(Math.max(0, speed * speed - radial * radial));
  return { range, speed, radial, transverse, velocity: v };
}

export function motionAt(status: ShipStatus, id: string) {
  if (id === 'sun') return relativeMotion(status.state, zero, zero);
  const body = status.bodies.find((site) => site.body.id === id)!;
  return relativeMotion(status.state, body.position, body.velocity);
}

// Only thrust along the relative velocity changes its magnitude at this instant.
// Gravity and the reference body's own acceleration also affect the curve.
export function thrustEffect(velocity: Vec3, acceleration: Vec3) {
  const speed = norm(velocity);
  if (!speed) return norm(acceleration) * 1000;
  return (
    (1000 * (velocity[0] * acceleration[0] + velocity[1] * acceleration[1] + velocity[2] * acceleration[2])) / speed
  );
}

export function explainMotion(s: ShipStatus, id: string) {
  const name = speedBodyName(id, true);
  const phase = s.preview || s.phase;
  if (s.course && s.burn > 0) {
    const acceleration = phase === 'braking' ? s.course.inbound : s.course.outbound;
    const contribution = thrustEffect(motionAt(s, id).velocity, acceleration);
    if (Math.abs(contribution) < 0.01) return 'The burn is mostly changing direction in this frame.';
    return (
      'Thrust alone ' +
      (contribution > 0 ? 'adds ' : 'removes ') +
      Math.abs(contribution).toFixed(2) +
      ' m/s each second relative to ' +
      name +
      '.'
    );
  }
  if (phase === 'arrived')
    return (
      'Vega matches the station’s velocity. Both still orbit ' +
      speedBodyName(s.preview ? s.target : s.reference, true) +
      '.'
    );
  if (phase === 'flipping') return 'The hull is turning. Vega keeps moving while the main engines are off.';
  if (phase === 'coasting') return 'Coasting with the engines off. Gravity can still change relative speed.';
  if (Math.abs(motionAt(s, id).radial) < 0.005)
    return 'Vega is moving sideways relative to ' + name + ', so its distance is steady right now.';
  return (
    'Only the motion toward or away from ' + name + ' changes the distance. Sideways motion also counts toward speed.'
  );
}

// Keep departure, destination and Sun available when changing the reference.
// The nearest bodies fill the remaining slots.
export function comparisonIds(s: ShipStatus, selected: string) {
  const origin = s.course?.origin ?? s.reference;
  const ids = new Set([origin, s.target, 'sun', selected]);
  const nearby = s.bodies
    .map(({ body, position }) => ({ id: body.id, range: norm(subtract(s.state.position, position)) }))
    .sort((a, b) => a.range - b.range);
  for (const body of nearby.slice(0, 2)) if (ids.size < 4) ids.add(body.id);
  return [...ids];
}

const legNames = ['Wait', 'Depart', 'Coast', 'Flip', 'Brake'];

// Sample the same time map as the preview slider. A linear time axis makes
// the burns nearly invisible on a multi-month route. Keep every stage joint.
export function speedProfile(course: Course, epoch: number) {
  const gravity = new Propagator({ ...sol, bodies: speedBodies }, epoch);
  const offsets = speedBodies.map((body) => gravity.layout.indexOf(body.id) * 3);
  const { total } = playback(course);
  const times = [course.samples[0].elapsed, course.departure, course.cutoff, course.flip, course.brake, course.arrival];
  const phases = legNames
    .map((name, i) => ({
      name,
      start: playhead(course, times[i]),
      end: playhead(course, times[i + 1]),
      g: i === 1 ? norm(course.outbound) / G : i === 4 ? norm(course.inbound) / G : 0,
    }))
    .filter((p) => p.end > p.start);
  const points = new Set(times);
  for (let i = 1; i < 240; i++) points.add(elapsedAt(course, (total * i) / 240));
  const series: Record<string, { fraction: number; speed: number }[]> = Object.fromEntries(
    speedBodies.map((b) => [b.id, []]),
  );
  for (const t of [...points].sort((a, b) => a - b)) {
    const state = sampleCourse(course, t);
    const velocities = gravity.velocities(offsets, t);
    const fraction = playhead(course, t);
    speedBodies.forEach((b, i) => {
      series[b.id].push({ fraction, speed: norm(subtract(state.velocity, velocities[i])) });
    });
  }
  return { series, phases, peakG: Math.max(...phases.map((p) => p.g)) };
}

export function speedScale(profile: ReturnType<typeof speedProfile>, ids: string[]) {
  const peak = Math.max(1, ...ids.flatMap((id) => profile.series[id].map((p) => p.speed)));
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * unit * 4 >= peak)! * unit;
  return step * 4;
}
