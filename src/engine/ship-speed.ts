import { livingSol } from '../lib/world/system';
import { isLagrange, voyageSol } from '../lib/flight/lagrange';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { engineAim, thrustAt, terminalTime } from '../lib/flight/terminal';
import { driveAt } from '../lib/flight/simulation';
import { isFar } from '../lib/flight/far-worlds';
import { shipSite, voyageSite } from '../lib/flight/ship-belt';
import { norm, sampleCourse, stationRadius, type Course } from '../lib/flight/navigation';
import { elapsedAt, playback, playhead } from '../lib/flight/playback';
import { Propagator, subtract, type State } from '../lib/flight/propagator';
import { burnDeltaV } from '../lib/flight/fuel';
import { burnLabel } from '../lib/flight/maneuvers';
import { berthState, departureSlot } from './ship-berth';
import type { DeckStatus } from './ship-ports';
import type { ShipStatus } from './ship-session';

export const speedBodies = livingSol.bodies.filter((b) => b.id === 'sun' || shipSite(b));
const frames = voyageSol.bodies.filter((b) => b.id === 'sun' || voyageSite(b));
/** What a flight can be measured against: every world, and a balance point or a far port
 * if she lies at it or sails from it or to it. */
export function speedBodiesOf(s: Pick<ShipStatus, 'reference'> & { course?: Pick<Course, 'origin' | 'target'> | null }) {
  const near = [s.reference, s.course?.origin, s.course?.target];
  const points = frames.filter((b) => (isLagrange(b) || isFar(b)) && near.includes(b.id));
  return points.length ? [...speedBodies, ...points] : speedBodies;
}
export function speedBodyName(id: string, inSentence = false) {
  const name = frames.find((b) => b.id === id)!.name;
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

type MotionStatus = ShipStatus & Partial<Pick<DeckStatus, 'departure' | 'destination'>>;
export const isPort = (id: string) => id === 'departure' || id === 'station';

export function referenceFrame(s: MotionStatus, selected?: string) {
  if (selected === 'station' && s.destination) return selected;
  if (selected === 'departure' && s.departure) return selected;
  if (selected && speedBodiesOf(s).some((body) => body.id === selected)) return selected;
  if (s.departure && (!s.course || (s.planning && !s.preview))) return 'departure';
  return s.destination ? 'station' : s.reference;
}

// The frame of the velocity arrow a chart draws on the ship. Left to itself
// the pilot's frame under way is the station she is bound for, and a station
// laps its world every few hours: against it the arrow swings round and back
// through every lap of a coast, and never lies along the course on the chart.
// So under way the arrow is measured against the world the chart is drawn
// about, and lies along the course drawn there from the first burn to the
// last. A frame the pilot chose stands. So does the station she has come to:
// alongside it she has no way on, and the chart draws no arrow.
export function arrowFrame(s: MotionStatus, selected: string | undefined, host: string) {
  const frame = referenceFrame(s, selected);
  const phase = s.preview || s.phase;
  if (frame !== 'station' || selected === 'station' || !s.course || phase === 'arrived') return frame;
  return s.bodies.some((site) => site.body.id === host) ? host : frame;
}

export function referenceName(s: MotionStatus, id: string, sentence = false) {
  if (id === 'station') return s.destination?.port.name ?? 'Destination';
  if (id === 'departure') return s.departure?.port.name ?? 'Departure';
  return speedBodyName(id, sentence);
}

export function motionAt(status: MotionStatus, requested: string) {
  const id = isPort(requested) ? referenceFrame(status, requested) : requested;
  if (id === 'station' && status.destination) return status.destination;
  if (id === 'departure' && status.departure) return status.departure;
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

// Compass bearings run clockwise from ecliptic +Y. The simulation's
// yaw and velocity angles run counterclockwise from +X.
export const compassDegrees = (yaw: number) => (Math.round(90 - (yaw * 360) / TAU) + 360) % 360;

// In a translating frame the axes remain ecliptic. A stationary vessel
// has no direction of travel, even when the hull is pointed somewhere.
export function velocityAngles([x, y, z]: Vec3) {
  const horizontal = Math.hypot(x, y);
  const speed = Math.hypot(horizontal, z);
  return {
    track: horizontal < 1e-6 ? null : Math.atan2(y, x),
    elevation: speed < 1e-6 ? null : Math.atan2(z, horizontal),
  };
}

// The dashed marker during rotation is an aim point only. At ignition
// the marker follows the actual command, including off-axis port thrust.
export function thrustCue(s: DeckStatus) {
  const aim = (s.preview || s.phase) === 'flipping';
  const vector = aim && s.course ? engineAim(s.course, 'brake') : s.motion.acceleration;
  return { aim, vector, ...velocityAngles(vector) };
}

export function speedReading(speed: number) {
  const metres = Math.abs(speed) < 0.1;
  return { value: (metres ? Math.abs(speed) * 1000 : Math.abs(speed)).toFixed(2), unit: metres ? 'm/s' : 'km/s' };
}

export function explainMotion(s: DeckStatus, id: string) {
  const phase = s.preview || s.phase;
  const name = referenceName(s, id, true);
  if (s.local && s.orbit && ['parked', 'arrived', 'waiting'].includes(phase)) {
    const host = speedBodyName(s.orbit.host.id, true);
    return (
      (s.shipName ?? 'Aurora') +
      ' and ' +
      s.local.port.name +
      ' orbit ' +
      host +
      ' together at ' +
      s.orbit.speed.toFixed(2) +
      ' km/s. Their relative speed is zero.'
    );
  }
  if ((s.course || s.freeFlight) && s.burn > 0) {
    const contribution = thrustEffect(
      motionAt(s, id).velocity,
      s.freeFlight?.acceleration ?? thrustAt(s.course!, s.state.elapsed),
    );
    if (Math.abs(contribution) < 0.01) return 'Thrust mainly changes direction relative to ' + name + '.';
    return (
      'Thrust alone ' +
      (contribution > 0 ? 'adds ' : 'removes ') +
      Math.abs(contribution).toFixed(2) +
      ' m/s each second relative to ' +
      name +
      '.'
    );
  }
  if (phase === 'flipping') return 'The bow turns while Aurora keeps moving. The main engines are off.';
  if (phase === 'coasting' && isPort(id))
    return 'The engines are off. Each orbit of ' + name + ' changes its velocity relative to Aurora.';
  if (phase === 'coasting') return 'Gravity and the motion of ' + name + ' can change relative velocity during coast.';
  return 'Aurora’s velocity relative to ' + name + ' is the difference between their velocity vectors.';
}

// Prefer the arrival station and host. Keep a manually chosen reference
// visible without allowing the card order to change while scrubbing.
export function comparisonIds(s: MotionStatus, selected: string) {
  const origin = s.course?.origin ?? s.reference;
  const ids = new Set<string>();
  if (s.destination) ids.add('station');
  if (s.departure && (!s.destination || selected === 'departure')) ids.add('departure');
  if (s.destination) ids.add(s.target);
  ids.add(origin);
  ids.add(s.target);
  if (ids.size < 4) ids.add('sun');
  if (!ids.has(selected) && ids.size >= 4) ids.delete([...ids].at(-1)!);
  ids.add(selected);
  return [...ids];
}

// A fast station can lap its planet hundreds of times during a long coast.
// Bound all orbital phases analytically instead of joining sparse samples
// into a false slow oscillation. The component along the pole is unchanged.
function orbitBounds(v: Vec3, pole: Vec3, speed: number): [number, number] {
  const axial = v[0] * pole[0] + v[1] * pole[1] + v[2] * pole[2];
  const planar = Math.sqrt(Math.max(0, norm(v) ** 2 - axial ** 2));
  return [Math.hypot(axial, planar - speed), Math.hypot(axial, planar + speed)];
}

interface Sample {
  fraction: number;
  speed: number;
  change: number;
  spent: number;
  band?: { speed: [number, number]; change: [number, number] };
}

// Sample the same time map as the preview slider. A linear time axis makes
// the burns nearly invisible on a multi-month route. Keep every stage joint.
export function speedProfile(course: Course, epoch: number) {
  const bodies = speedBodiesOf({ reference: course.origin, course });
  const gravity = new Propagator({ ...livingSol, bodies }, epoch);
  const offsets = bodies.map((body) => gravity.layout.indexOf(body.id) * 3);
  const { total } = playback(course);
  const times = [
    course.samples[0].elapsed,
    course.departure,
    course.departure + terminalTime(course.portArcs, true),
    course.cutoff,
    ...(course.burns ?? []).flatMap(b => [b.start, b.end]),
    course.flip,
    course.brake,
    course.arrival - terminalTime(course.portArcs, false),
    course.arrival,
  ];
  const legNames = ['Wait', 'Release', 'Depart', 'Coast',
    ...(course.burns ?? []).flatMap((_, i) => [burnLabel(course, i), 'Coast']), 'Flip', 'Brake', 'Dock'];
  const phases = legNames
    .map((name, i) => ({
      name,
      start: playhead(course, times[i]),
      end: playhead(course, times[i + 1]),
      g: driveAt(course, (times[i] + times[i + 1]) / 2),
    }))
    .filter((p) => p.end > p.start);
  const points = new Set(times);
  const slot = departureSlot(gravity, course);
  const ports = [{ key: 'station', id: course.target, slot: course.slot as number | null }];
  if (slot !== undefined) ports.push({ key: 'departure', id: course.origin, slot });
  for (let i = 1; i < 240; i++) points.add(elapsedAt(course, (total * i) / 240));
  const series: Record<string, Sample[]> = {};
  const initial: Record<string, Vec3> = {};
  const stations = ports.map((port) => {
    const host = bodies.findIndex((body) => body.id === port.id);
    const index = offsets[host] / 3;
    const radius = stationRadius(bodies[host]);
    const speed = Math.sqrt(gravity.mu[index] / radius);
    const pole: Vec3 = port.slot === null ? [0, 0, 1] : gravity.layout.nodes[index].axis;
    const cycles = ((course.flip - course.cutoff) * speed) / (TAU * radius);
    return { ...port, host, speed, pole, band: cycles > 16 };
  });
  for (const t of [...points].sort((a, b) => a - b)) {
    const state = sampleCourse(course, t);
    const velocities = gravity.velocities(offsets, t);
    const fraction = playhead(course, t);
    const spent = burnDeltaV(course, t);
    const record = (id: string, v: Vec3) => {
      const relative = subtract(state.velocity, v);
      initial[id] ??= relative;
      const sample: Sample = { fraction, speed: norm(relative), change: norm(subtract(relative, initial[id])), spent };
      (series[id] ??= []).push(sample);
      return sample;
    };
    bodies.forEach((b, i) => record(b.id, velocities[i]));
    stations.forEach((port) => {
      const j = port.host;
      const ref = berthState(gravity, course, port.id, port.slot, t, gravity.position(offsets[j]), velocities[j]);
      const point = record(port.key, ref.velocity);
      if (port.band && t >= course.cutoff && t <= course.flip) {
        const v = subtract(state.velocity, velocities[j]);
        point.band = {
          speed: orbitBounds(v, port.pole, port.speed),
          change: orbitBounds(subtract(v, initial[port.key]), port.pole, port.speed),
        };
      }
    });
  }
  return { series, initial, phases, peakG: Math.max(...phases.map((p) => p.g)) };
}

export type SpeedProfile = ReturnType<typeof speedProfile>;

export function speedScale(profile: SpeedProfile, ids: string[], changes = false) {
  let peak = 1;
  for (const id of ids)
    for (const p of profile.series[id] ?? []) {
      peak = Math.max(peak, changes ? Math.max(p.band?.change[1] ?? p.change, p.spent) : (p.band?.speed[1] ?? p.speed));
    }
  const unit = 10 ** Math.floor(Math.log10(peak / 4));
  const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * unit * 4 >= peak)! * unit;
  return step * 4;
}
