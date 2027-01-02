import { J2000, SECONDS_PER_DAY, TAU } from '../astro/constants';
import { equatorBasis } from '../astro/frames';
import { approachAt, TRAIL_KM, type Approach } from './approach';
import { climb, steer, type Climbed } from './climb';
import type { Vec3 } from '../astro/kepler';
import type { Body, StarSystem } from '../astro/types';
import { G, LOW_DRIVES, MAX_THRUST, cruiseSpeed, launchable, transferDuration } from './controls';
import { type MassProfile, TANK_CAPACITY, availableDeltaV, fuelRefusal, propellant } from './fuel';
import {
  portAcceleration,
  portFrame,
  type PortFrames,
  thrustAt,
  PORT_IMPULSE,
  PORT_SECONDS,
  impulse as burnImpulse,
  terminalTime,
  type PortArcs,
} from './terminal';
import { Propagator, type StepCache, type State, subtract } from './propagator';
import { flightSystem } from './ship-belt';
import { isLagrange, lagrangePoint, worldBetween } from './lagrange';
import { isFar } from './far-worlds';
import { BodyPaths } from './body-paths';
import { throughRing } from './clear-of-ring';
import {
  arcImpulse, clearTurns, companion, flybyPath, flybyApproach, maneuverArcs, TURN, validPlan,
  type BurnPlan, type EngineArc, type Flyby,
} from './maneuvers';

/** Seconds from release to cutoff, the central interval (including the flip
 * and any added maneuvers), and braking to contact. Includes port thrusters. */
export interface TransferTimes {
  burn: number;
  coast: number;
  brake: number;
}

export function transferTimes(course: Course): TransferTimes {
  return {
    burn: course.cutoff - course.departure,
    coast: course.brake - course.cutoff,
    brake: course.arrival - course.brake,
  };
}

export interface Order {
  /** Seconds to stay at a maintained berth before looking for an exit. */
  delay?: number;
  /** Omit to rendezvous with the selected station. */
  approach?: Approach;
  /** Helm can retarget from the current inertial state around the same body. */
  localApproach?: boolean;
  plan?: BurnPlan;
  /** Fix all three intervals and solve the two thrust vectors up to the drive limit. */
  timing?: TransferTimes;
  /** Solve burn lengths at the selected acceleration instead of throttling. */
  constantDrive?: boolean;
  mass?: MassProfile;
  destinationSlot?: number;
  epoch: number;
  state: State;
  origin: string;
  target: string;
  drive: number;
  longCoast: boolean;
  fuel: number;
  /** A massless mining target uses a fixed offset, with no circular orbital speed. */
  alongside?: boolean;
  /** A lower design cruise speed leaves more braking margin on a heavy haul. */
  cruiseKmS?: number;
  /** A delay is safe only while still in the starting orbit. */
  parkingPeriod?: number;
  /** A ship keeping company waits on the fleet's orbit, which may be inclined. */
  holding?: Pick<Course, 'arrival' | 'intercept'>;
  /** Station index when starting from a completed rendezvous. */
  stationSlot?: number;
}

export type Waypoint = Pick<State, 'elapsed' | 'position' | 'velocity'>;

export interface Course {
  schedule?: { delay: number; epoch: number };
  approach?: Approach;
  plan?: BurnPlan;
  window?: number;
  burns?: EngineArc[];
  /** Where the main engine pointed, step by step, when it was steered through
   * a gravity well. `outbound` and `inbound` then hold the course to steer to. */
  steered?: EngineArc[];
  flyby?: Flyby;
  portArcs?: PortArcs;
  ports?: PortFrames;
  mass?: MassProfile;
  origin: string;
  target: string;
  drive: number;
  longCoast: boolean;
  startFuel: number;
  fuelUsed: number;
  deltaV: number;
  departure: number;
  cutoff: number;
  flip: number;
  brake: number;
  arrival: number;
  outbound: Vec3;
  inbound: Vec3;
  samples: Waypoint[];
  /** Free-fall acceleration at each fix for dense station flight playback. */
  gravityPath?: Vec3[];
  /** Body paths at each sample, in the same inertial coordinates as the ship. */
  originPath: Vec3[];
  targetPath: Vec3[];
  earthPath: Vec3[];
  altitude: number;
  orbitSpeed: number;
  slot: number;
  longitude: number;
  peakSpeed: number;
  /** A flight between two orbits of one world, and what it flies to: its chart key and its name. */
  passage?: { to: string; name: string; hardDock?: boolean };
  intercept?: {
    number: number;
    separation: number;
    predicted: Vec3;
    // A circular holding orbit replaces docking at a station.
    radial: Vec3;
    tangent: Vec3;
    rate: number;
  };
}

// The Earth-Moon plot translates with Earth. Other transfer plots
// use the heliocentric frame. Both retain inertial ecliptic axes.
export function earthFrame(course: Course) {
  return [course.origin, course.target].every((id) => id === 'earth' || id === 'moon');
}

/** `needed` is the Δv in km/s of a course the tank is too small for. */
export type Result = { course: Course } | { error: string; needed?: number };
export const FLIP_SECONDS = TURN;
export const norm = (v: Vec3) => Math.hypot(...v);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const scale = (v: Vec3, k: number): Vec3 => [v[0] * k, v[1] * k, v[2] * k];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const copy = (s: Waypoint): State => ({ ...s, position: [...s.position], velocity: [...s.velocity], impact: null });
export const stationRadius = (body: Body) =>
  body.haloKm ?? Math.max(2.15 * body.radiusKm, body.rings && !body.rings.inside ? body.rings.outerKm * 1.2 : 0);

export function holdAt(course: Pick<Course, 'arrival' | 'intercept'>, elapsed: number, centre: Vec3, velocity: Vec3): State {
  const { radial, tangent, rate } = course.intercept!;
  const a = (elapsed - course.arrival) * rate,
    c = Math.cos(a),
    s = Math.sin(a);
  return {
    elapsed,
    impact: null,
    position: add(centre, add(scale(radial, c), scale(tangent, s))),
    velocity: add(velocity, add(scale(radial, -rate * s), scale(tangent, rate * c))),
  };
}

/** Eight circular equatorial ports. The pole already encodes retrograde
 * rotation. Longitude is measured relative to the spinning surface. */
export function stationOrbitAt(gravity: Propagator, id: string, elapsed: number, from: Vec3, fixedSlot?: number, trail = 0) {
  const index = gravity.layout.indexOf(id);
  const { body, axis } = gravity.layout.nodes[index];
  const [x, y] = equatorBasis(axis);
  const radius = stationRadius(body);
  const speed = Math.sqrt(gravity.mu[index] / radius);
  const t = (gravity.epoch - J2000) * SECONDS_PER_DAY + elapsed;
  const phase = ((t * speed) / radius) % TAU;
  const spin = body.rotationHours ? (t * TAU) / (3600 * Math.abs(body.rotationHours)) : 0;
  gravity.seek(elapsed);
  const centre = gravity.position(3 * index);
  // A tiny survey target has negligible gravity. Hold above its orbital
  // plane to leave both approach and departure clear of the surface.
  if (!gravity.mu[index] && body.kind === 'dwarf-planet' && fixedSlot === 0) {
    return {
      position: add(centre, [0, 0, radius]),
      orbitalVelocity: [0, 0, 0] as Vec3,
      altitude: radius - body.radiusKm,
      orbitSpeed: 0,
      slot: 0,
      longitude: 0,
    };
  }
  const approach = subtract(from, centre);
  const step = TAU / 8;
  const closest = Math.round((Math.atan2(dot(approach, y), dot(approach, x)) - phase) / step);
  const slot = fixedSlot ?? ((closest % 8) + 8) % 8;
  const angle = phase + slot * step - trail / radius;
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const position = add(centre, add(scale(x, c * radius), scale(y, s * radius)));
  return {
    position,
    orbitalVelocity: add(scale(x, -s * speed), scale(y, c * speed)),
    altitude: radius - body.radiusKm,
    orbitSpeed: speed,
    slot,
    longitude: (((((angle - spin) * 360) / TAU) % 360) + 360) % 360,
  };
}

export function stationAt(gravity: Propagator, id: string, elapsed: number, from: Vec3, fixedSlot?: number, trail = 0) {
  const { position, orbitalVelocity, ...station } = stationOrbitAt(gravity, id, elapsed, from, fixedSlot, trail);
  const velocity = add(gravity.velocity(3 * gravity.layout.indexOf(id), elapsed), orbitalVelocity);
  return { ...station, state: { elapsed, position, velocity, impact: null } satisfies State };
}

function arrivalAt(g: Propagator, order: Order, start: State, elapsed: number, slot: number) {
  const { target, approach } = order;
  if (!approach || approach.kind === 'match')
    return stationAt(g, target, elapsed, start.position, slot, approach ? TRAIL_KM : 0);
  return { ...approachAt(g, target, approach, start, elapsed, order.origin === target), slot };
}

const coastSteps = 360;
interface Schedule {
  burns?: EngineArc[];
  portArcs?: PortArcs;
  ports?: PortFrames;
  coastStep?: number;
  local?: boolean;
  /** Offsets of the two worlds whose wells the main engine is steered through. */
  wells?: [origin: number, target: number];
  /** Collects the steered thrust of each step while a course is recorded. */
  steered?: EngineArc[];
  cache: StepCache;
  cutoff: number;
  middle: number;
  brake: number;
}

/** Integrate one powered arc and the adjoining free coast. Use smaller
 * steps close to each gravity well and split exactly at every drive event. */
function halfArc(gravity: Propagator, start: State, times: Schedule, thrust: Vec3, samples?: State[]) {
  const state = copy(start);
  gravity.seek(start.elapsed);
  const direction = Math.sign(times.middle - start.elapsed);
  const cutoff = direction === 1 ? times.cutoff : times.brake;
  let step = 4;
  const terminal = terminalTime(times.portArcs, direction === 1);
  const boundary = start.elapsed + direction * terminal;
  const port = direction === 1 ? times.ports?.release : times.ports?.capture;
  const ends = terminal ? [boundary, cutoff, times.middle] : [cutoff, times.middle];
  for (const end of ends) {
    const powered = end !== times.middle;
    const atPort = terminal && end === boundary;
    const acceleration = atPort ? portAcceleration(port?.outward ?? thrust) : thrust;
    const grid = !powered && times.coastStep;
    const max =
      grid || Math.abs(end - state.elapsed) / (atPort ? 32 : times.local ? (powered ? 16 : 30) : powered ? 40 : 175);
    let tick = 0;
    const well = powered && !atPort ? times.wells?.[direction === 1 ? 0 : 1] : undefined;
    const push = norm(thrust);
    const aim = scale(thrust, 1 / push);
    while ((end - state.elapsed) * direction > 1e-7) {
      // Changing burn lengths moves cutoff on each solver iteration. Once
      // clear of the gravity well, anchor the long coast steps to departure
      // or arrival so their ephemerides can be shared across iterations.
      if (grid && !tick && step >= grid) tick = Math.floor(Math.abs(state.elapsed - start.elapsed) / grid) + 1;
      const span = tick ? Math.abs(start.elapsed + direction * tick * max - state.elapsed) : Math.min(step, max);
      if (tick) {
        tick++;
        if (span < 1e-7) continue;
      }
      let dt = direction * Math.min(span, Math.abs(end - state.elapsed));
      let steered: Vec3 | undefined;
      if (well !== undefined) {
        const velocity = subtract(state.velocity, gravity.velocity(well, state.elapsed));
        const position = subtract(state.position, gravity.position(well));
        const mu = gravity.mu[well / 3];
        // Turn at most a few degrees per step, however long the burn is.
        if (mu) dt = direction * Math.min(Math.abs(dt), 0.12 * Math.sqrt(norm(position) ** 3 / mu));
        steered = scale(steer(position, velocity, aim, mu, push, dt), push);
        times.steered?.push({ start: Math.min(state.elapsed, state.elapsed + dt), end: Math.max(state.elapsed, state.elapsed + dt), thrust: steered });
      }
      // Both shooting directions must land exactly on ignition and shutdown.
      // A short impulse can otherwise disappear within a multi-hour coast step.
      let extra: Vec3 | undefined;
      if (!powered && times.burns) {
        const stepEnd = dt;
        for (const burn of times.burns) {
          for (const edge of [burn.start, burn.end]) {
            const ahead = edge - state.elapsed;
            if (ahead * direction > 1e-7 && Math.abs(ahead) < Math.abs(dt)) dt = ahead;
          }
        }
        if (tick && stepEnd !== dt) tick--;
        const t = state.elapsed + dt / 2;
        extra = times.burns.find(b => b.start <= t && t < b.end)?.thrust;
      }
      const cache = !times.coastStep || atPort || tick ? times.cache : undefined;
      if (extra) gravity.step(state, dt, ...extra, cache);
      else if (powered) gravity.step(state, dt, ...(steered ?? acceleration), cache);
      else gravity.step(state, dt, 0, 0, 0, cache);
      if (state.impact) return null;
      samples?.push(copy(state));
      step = Math.abs(dt) * 1.1 + 1;
    }
  }
  return state;
}

/** A flight of more seconds than this is a long one: see `meets`. */
const LONG_FLIGHT = 200 * SECONDS_PER_DAY;

/** Whether both halves of a flight join in the middle of the coast.
 *
 * A steered burn holds its direction for whole steps. Their number changes
 * with its length, so its halves meet to a few metres and no closer. The same
 * goes for a long flight: a date is a number with sixteen digits, which is
 * 40 microseconds or a metre of a planet's way, and a year of that adds up. */
function meets(a: Waypoint, b: Waypoint, loose: boolean, part = 1) {
  const [gap, slip] = loose ? [0.02, 6e-7] : [0.001, part < 1 ? 2e-8 : 1e-7];
  return norm(subtract(a.position, b.position)) <= gap * part && norm(subtract(a.velocity, b.velocity)) <= slip * part;
}

/** Match position and velocity in the middle of the ballistic coast.
 * Solve for integrated engine delta-v on each side of the coast.
 * Applying the free-space inverse to the residual gives a well-scaled
 * correction for both halves, including on very long journeys. */
function solve(
  gravity: Propagator,
  start: State,
  end: State,
  first: number,
  last: number,
  escape: Vec3,
  capture: Vec3,
  local = false,
  fixed?: { acceleration: number; portArcs: PortArcs; ports: PortFrames; timed?: boolean;
    plan?: BurnPlan; direction: Vec3; climbed?: Climbed; wells?: Schedule['wells'] },
) {
  const cutoff = start.elapsed + first;
  const brake = end.elapsed - last;
  const middle = (cutoff + brake) / 2;
  const times: Schedule = { cutoff, middle, brake, cache: new Map(), local };
  const correction = (left: Waypoint, right: Waypoint) => {
    const leftArm = times.middle - start.elapsed - first / 2;
    const rightArm = end.elapsed - times.middle - last / 2;
    const dv = subtract(right.velocity, left.velocity);
    const dp = subtract(right.position, left.position);
    return [
      ...scale(add(dp, scale(dv, rightArm)), 1 / (leftArm + rightArm)),
      ...scale(subtract(scale(dv, leftArm), dp), 1 / (leftArm + rightArm)),
    ];
  };
  let impulse = correction(
    { ...start, position: add(start.position, scale(start.velocity, middle - start.elapsed)) },
    { ...end, position: add(end.position, scale(end.velocity, middle - end.elapsed)) },
  );
  for (let i = 0; i < 3; i++) {
    impulse[i] += escape[i];
    impulse[i + 3] -= capture[i];
  }
  // Inverse Broyden updates learn the gravity correction without six extra
  // full trajectory integrations at each iteration. A steered climb arrives
  // here nearly solved, along with the slopes its search has measured.
  const climbed = fixed?.climbed;
  if (climbed) impulse = [...climbed.impulse];
  times.wells = fixed?.wells;
  const matrix = climbed ? climbed.matrix.map((row) => row.map((v) => -v)) : impulse.map((_, i) => impulse.map((_, j) => Number(i === j)));
  const apply = (v: number[]) => matrix.map((row) => row.reduce((sum, k, j) => sum + k * v[j], 0));
  let previous: number[] | undefined;
  let change: number[] = [];
  for (let i = 0; i < 18; i++) {
    let outgoing: Vec3 = [impulse[0], impulse[1], impulse[2]];
    let incoming: Vec3 = [impulse[3], impulse[4], impulse[5]];
    if (fixed) {
      times.portArcs = fixed.portArcs;
      times.ports = fixed.ports;
      // The solve variables are the total impulse on each side. Remove
      // the independent RCS vector before choosing the main engine's
      // direction and on-time. Scalar propellant cost still includes both.
      if (fixed.ports.release) outgoing = subtract(outgoing, scale(fixed.ports.release.outward, PORT_IMPULSE));
      if (fixed.ports.capture) incoming = subtract(incoming, scale(fixed.ports.capture.outward, PORT_IMPULSE));
      const durationAtThrust = (v: Vec3, departing: boolean) => {
        const terminal = terminalTime(fixed.portArcs, departing);
        const main = norm(v) / fixed.acceleration;
        return main > 0 ? main + terminal : 0;
      };
      // The impulse determines both direction and burn time. Keep the
      // rendezvous epoch fixed so the station stays on the solved orbit.
      if (!fixed.timed) {
        first = fixed.plan?.burn ?? durationAtThrust(outgoing, true);
        last = fixed.plan?.brake ?? durationAtThrust(incoming, false);
      }
      const duration = end.elapsed - start.elapsed;
      if (Math.min(first, last) < 1e-4 || (!fixed.timed && !climbed && first + last > duration * (fixed.acceleration < G ? .9 : .35)) || duration - first - last < FLIP_SECONDS)
        return null;
      times.cutoff = start.elapsed + first;
      times.brake = end.elapsed - last;
      times.middle = (times.cutoff + times.brake) / 2;
      times.coastStep = duration / coastSteps;
      if (fixed.plan?.nodes.length) {
        times.burns = maneuverArcs(fixed.plan.nodes, fixed.direction, times.cutoff, times.brake);
        if (!clearTurns(times.burns, times.cutoff, times.brake, fixed.acceleration / G)) return null;
      }
    }
    // The port jets have already contributed their impulse. Only the time
    // between clearing the port and cutoff belongs to the main drive.
    const thrust = (v: Vec3, span: number, departing: boolean) => scale(v,
      fixed && !fixed.timed && !(departing ? fixed.plan?.burn : fixed.plan?.brake)
        ? fixed.acceleration / norm(v) : 1 / (span - terminalTime(times.portArcs, departing)));
    const outbound = thrust(outgoing, first, true);
    const inbound = thrust(incoming, last, false);
    const a = halfArc(gravity, start, times, outbound);
    const b = halfArc(gravity, end, times, inbound);
    if (!a || !b) return null;
    if (meets(a, b, !!climbed || end.elapsed - start.elapsed > LONG_FLIGHT, 0.5)) return { outbound, inbound, times };
    const residual = correction(a, b);
    if (previous) {
      const diff = previous.map((x, j) => x - residual[j]);
      const predicted = apply(diff);
      const denom = diff.reduce((sum, x) => sum + x * x, 0);
      if (denom < 1e-30) return null;
      matrix.forEach((row, j) => {
        const error = (change[j] - predicted[j]) / denom;
        for (let k = 0; k < 6; k++) row[k] += error * diff[k];
      });
    }
    previous = residual;
    change = apply(residual);
    impulse = impulse.map((x, j) => x + change[j]);
    if (!impulse.every(Number.isFinite)) return null;
  }
  return null;
}

/** Reuse the same two powered arcs, flip interval, gravity integration
 * and swept surface tests as a station transfer, with a moving endpoint. */
export function interceptArcs(gravity: Propagator, start: State, end: State, drive: number) {
  const limit = drive * G;
  const duration = end.elapsed - start.elapsed;
  const burn = (duration - Math.max(FLIP_SECONDS, duration * 0.18)) * 0.5;
  if (burn <= 0) return null;
  const result = solve(gravity, start, end, burn, burn, [0, 0, 0], [0, 0, 0], true);
  if (!result || Math.max(norm(result.outbound), norm(result.inbound)) > limit) return null;
  const { outbound, inbound, times } = result;
  const samples = [copy(start)],
    reverse = [copy(end)];
  if (!halfArc(gravity, start, times, outbound, samples) || !halfArc(gravity, end, times, inbound, reverse))
    return null;
  reverse.pop();
  samples.push(...reverse.reverse());
  return {
    samples,
    outbound,
    inbound,
    cutoff: times.cutoff,
    brake: times.brake,
    flip: times.brake - FLIP_SECONDS,
    deltaV: (norm(outbound) + norm(inbound)) * burn,
  };
}

function berthFrame(gravity: Propagator, id: string, state: State, departing: boolean) {
  const offset = 3 * gravity.layout.indexOf(id);
  const hostAt = (elapsed: number) => {
    const velocity = gravity.velocity(offset, elapsed);
    return { elapsed, velocity, position: gravity.position(offset) };
  };
  const host = hostAt(state.elapsed);
  const edge = hostAt(state.elapsed + (departing ? PORT_SECONDS : -PORT_SECONDS));
  return portFrame(subtract(state.position, host.position), subtract(state.velocity, host.velocity), host, edge);
}

function transferPorts(gravity: Propagator, order: Order, start: State, end: State, arcs: PortArcs): PortFrames {
  return {
    release: terminalTime(arcs, true) ? berthFrame(gravity, order.origin, start, true) : undefined,
    capture: terminalTime(arcs, false) ? berthFrame(gravity, order.target, end, false) : undefined,
  };
}

const wellsOf = (gravity: Propagator, order: Order): [number, number] =>
  [3 * gravity.layout.indexOf(order.origin), 3 * gravity.layout.indexOf(order.target)];

/** How long Auto takes for a trip, from the range between the worlds. */
function usualDuration(order: Order, range: number) {
  return transferDuration(range, order.drive, order.cruiseKmS ?? cruiseSpeed(range, order.drive, order.mass?.pace)) * (order.longCoast ? (range < 1_000_000 ? 1.5 : 2) : 1);
}

function departureArcs(order: Order): PortArcs {
  const release = order.parkingPeriod || order.stationSlot !== undefined;
  return order.approach ? (release ? 'release' : 'open') : (release ? 'both' : 'arrival');
}

/** A climb that is steered through both wells, and that may keep the engine on
 * for any share of the trip. Every exit is worth trying: against her own orbit
 * a weak drive needs twice the fuel she needs along it, and the same goes for
 * the side on which she meets the berth. Yields them from the cheapest up. */
function* steeredCourses(gravity: Propagator, order: Order, exits: { window: number; count: number }[], wait: State[]) {
  const { target, drive, plan, timing } = order;
  const wells = wellsOf(gravity, order);
  const [from, to] = wells;
  const acceleration = drive * G;
  const first = wait[exits[0].count - 1], final = wait[exits.at(-1)!.count - 1];
  gravity.seek(first.elapsed);
  const range = norm(subtract(gravity.position(to), first.position));
  const share = plan?.share;
  const local = range < 1_000_000;
  const fixed = timing ? timing.burn + timing.coast + timing.brake : plan?.duration;
  const usual = fixed ?? usualDuration(order, range);
  const burn = timing?.burn ?? plan?.burn, brake = timing?.brake ?? plan?.brake;
  const longest = share === undefined ? usual * 1.3 + 7200
    : 2.5 * Math.sqrt(range / (acceleration * (share / 2) * (1 - share / 2))) + 36000;
  const paths = new BodyPaths(gravity, first.elapsed, final.elapsed + longest, [from / 3, to / 3]);
  const guess = share === undefined ? usual : longest / 2.5;
  const near = stationAt(gravity, target, first.elapsed + guess,
    add(first.position, scale(gravity.velocity(to, first.elapsed + guess), guess)));
  const slot = order.destinationSlot ?? (local ? (near.slot + 1) % 8 : near.slot);
  const portArcs = departureArcs(order);
  const ground = gravity.layout.nodes[from / 3].body.radiusKm * 1.02;
  // Seconds the berth at the far end takes to come round. A gate off a world
  // that she meets in passing has none.
  const turn = order.approach ? undefined
    : TAU * Math.sqrt(stationRadius(gravity.layout.nodes[to / 3].body) ** 3 / gravity.mu[to / 3]);
  const fly = (exit: (typeof exits)[number], duration?: number) => {
    const start = wait[exit.count - 1];
    const climbed = climb(paths, {
      acceleration, start, share, duration, origin: from / 3, target: to / 3,
      burn, brake, turn,
      release: !!terminalTime(portArcs, true), capture: !!terminalTime(portArcs, false),
      arrive: (span) => arrivalAt(gravity, order, start, start.elapsed + span, slot).state,
    });
    return climbed && climbed.low > ground ? { exit, climbed } : null;
  };
  const cost = (a: { climbed: Climbed } | null) => a?.climbed.deltaV ?? Infinity;
  const found = exits.map((exit) => fly(exit, share === undefined ? usual : undefined));
  // Auto may also arrive a little sooner or later, when the berth comes round
  // to the side where she meets it gently.
  if (share === undefined && fixed === undefined && burn === undefined && brake === undefined) {
    const best = found.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    if (best && turn && turn < usual / 3) {
      let steps = 0;
      for (const step of [-4, -3, -2, -1, 1, 2, 3]) {
        const later = fly(best.exit, usual + (turn * step) / 8);
        if (cost(later) < Math.min(...found.map(cost))) steps = step;
        found.push(later);
      }
      const at = exits.indexOf(best.exit);
      for (const beside of [-1, 1]) {
        const exit = exits[(at + beside + exits.length) % exits.length];
        if (steps && exit !== best.exit) found.push(fly(exit, usual + (turn * steps) / 8));
      }
    }
  }
  for (const hit of found.filter((a) => a !== null).sort((a, b) => cost(a) - cost(b))) {
    const { exit, climbed } = hit;
    const start = wait[exit.count - 1];
    const port = arrivalAt(gravity, order, start, start.elapsed + climbed.duration, slot);
    const arcs = solve(gravity, start, port.state, timing?.burn ?? 0, timing?.brake ?? 0, [0, 0, 0], [0, 0, 0], false, {
      acceleration, timed: !!timing, portArcs, ports: transferPorts(gravity, order, start, port.state, portArcs), plan,
      direction: [1, 0, 0], climbed, wells,
    });
    const course = arcs &&
      integrateCourse(gravity, order, start, wait.slice(0, exit.count), port, arcs.times, arcs.outbound, arcs.inbound);
    if (course) yield { course, window: exit.window };
  }
}

function attempt(gravity: Propagator, order: Order, start: State, wait: State[], timeScale = 1): Course | null {
  const { origin, target, drive } = order;
  const limit = drive * G;
  const offset = gravity.layout.indexOf(target) * 3;
  const source = gravity.layout.indexOf(origin) * 3;
  gravity.seek(start.elapsed);
  const delta = subtract(gravity.position(offset), start.position);
  const range = norm(delta);
  const local = range < 1_000_000;
  // Choose a flight time, then solve for the actual burns, including all
  // three components of the inherited departure and orbital arrival speeds.
  const timing = order.timing;
  const duration = timing ? timing.burn + timing.coast + timing.brake : order.plan?.duration ??
    usualDuration(order, range) * timeScale;
  const arrival = start.elapsed + duration;
  const targetVelocity = gravity.velocity(offset, arrival);
  const approach = add(start.position, scale(targetVelocity, duration));
  const near = stationAt(gravity, target, arrival, approach);
  const slot = order.destinationSlot ?? (local ? (near.slot + 1) % 8 : near.slot);
  const port = !order.approach && slot === near.slot ? near : arrivalAt(gravity, order, start, arrival, slot);
  const end = port.state;
  const mean = scale(subtract(end.position, start.position), 1 / duration);
  const departureVelocity = gravity.velocity(source, start.elapsed);
  const localVelocity = subtract(mean, departureVelocity);
  const escapeSquared = (2 * gravity.mu[source / 3]) / norm(subtract(start.position, gravity.position(source)));
  const escape = scale(
    localVelocity,
    Math.sqrt(1 + escapeSquared / Math.max(1e-8, dot(localVelocity, localVelocity))) - 1,
  );
  let first = Math.max(15, (norm(subtract(add(mean, escape), start.velocity)) + 1) / limit);
  const arrivalVelocity = subtract(mean, targetVelocity);
  const captureSquared = (2 * gravity.mu[offset / 3]) / (port.altitude + gravity.layout.nodes[offset / 3].body.radiusKm);
  const capture = scale(
    arrivalVelocity,
    Math.sqrt(1 + captureSquared / Math.max(1e-8, dot(arrivalVelocity, arrivalVelocity))) - 1,
  );
  let last = Math.max(15, (norm(subtract(add(mean, capture), end.velocity)) + 1) / limit);
  if (order.constantDrive) {
    const portArcs = departureArcs(order);
    const arcs = solve(gravity, start, end, timing?.burn ?? first, timing?.brake ?? last, escape, capture, false, {
      acceleration: limit,
      timed: !!timing,
      direction: localVelocity,
      plan: order.plan,
      portArcs,
      ports: transferPorts(gravity, order, start, end, portArcs),
    });
    return arcs && integrateCourse(gravity, order, start, wait, port, arcs.times, arcs.outbound, arcs.inbound);
  }
  for (let pass = 0; pass < 6; pass++) {
    if (first + last > duration * 0.35 || duration - first - last < FLIP_SECONDS) return null;
    const result = solve(gravity, start, end, first, last, escape, capture);
    if (!result) return null;
    const { outbound, inbound, times } = result;
    const a = norm(outbound) / limit;
    const b = norm(inbound) / limit;
    if (Math.max(a, b) > 1 || (pass === 0 && Math.min(a, b) < 0.8)) {
      first = Math.max(1, first * a * 1.04);
      last = Math.max(1, last * b * 1.04);
      continue;
    }
    return integrateCourse(gravity, order, start, wait, port, times, outbound, inbound);
  }
  return null;
}

// A saved station flight needs just the burns. Rebuild the playback
// samples with the same integrator without repeating the trajectory search.
export type StationBurns = Pick<
  Course,
  'portArcs' | 'departure' | 'arrival' | 'cutoff' | 'brake' | 'outbound' | 'inbound' | 'burns'
> & { lateral?: boolean; swing?: string; steered?: boolean | EngineArc[] };

export function resumeStationCourse(gravity: Propagator, order: Order, burns: StationBurns) {
  const { departure } = burns;
  if (order.stationSlot === undefined || order.destinationSlot === undefined) throw new Error('Missing station.');
  const start = stationAt(gravity, order.origin, departure, [0, 0, 0], order.stationSlot).state;
  const wait: State[] = [];
  if (order.state.elapsed < departure) {
    for (let i = 0; i < 192; i++)
      wait.push(
        stationAt(
          gravity,
          order.origin,
          order.state.elapsed + ((departure - order.state.elapsed) * i) / 192,
          [0, 0, 0],
          order.stationSlot,
        ).state,
      );
  }
  wait.push(start);
  return resumeTransfer(gravity, order, burns, wait);
}

/** Free flight may begin in a parking orbit or at a mid-flight replan.
 * Preserve its actual path up to ignition, then integrate the two saved burns. */
export function resumeTransfer(gravity: Propagator, order: Order, burns: StationBurns, wait: State[]) {
  const { departure, arrival, cutoff, brake, outbound, inbound } = burns;
  const start = wait.at(-1);
  if (!start || start.elapsed !== departure || order.destinationSlot === undefined)
    throw new Error('Invalid departure.');
  const port = arrivalAt(gravity, order, start, arrival, order.destinationSlot);
  if (burns.burns && !clearTurns(burns.burns, cutoff, brake, order.drive))
    throw new Error('Invalid maneuver timing.');
  if (burns.swing) {
    const boost = burns.burns?.[0];
    if (!boost || burns.swing !== companion(order.origin, order.target)) throw new Error('Invalid assist.');
    const release = berthFrame(gravity, order.origin, start, true);
    const pass = flybyPath(gravity, start, release, burns.swing, order.drive, burns);
    if (!pass || boost.start !== pass.end.elapsed) throw new Error('Invalid encounter.');
    const leg = resumeTransfer(gravity, order, {
      ...burns, swing: undefined, portArcs: order.approach ? 'open' : 'arrival', departure: boost.start, cutoff: boost.end,
      outbound: boost.thrust, burns: burns.burns!.slice(1),
    }, [...wait, ...pass.samples]);
    const joined = joinFlyby(leg, release, pass);
    if (joined.fuelUsed > order.fuel + 1e-5) throw new Error('Insufficient fuel for assist.');
    return joined;
  }
  const course = integrateCourse(
    gravity,
    order,
    start,
    wait,
    port,
    {
      cutoff,
      brake,
      middle: (cutoff + brake) / 2,
      local: order.origin === order.target,
      burns: burns.burns,
      cache: new Map(),
      portArcs: burns.portArcs,
      ports:
        burns.lateral && burns.portArcs ? transferPorts(gravity, order, start, port.state, burns.portArcs) : undefined,
      coastStep: burns.portArcs ? (arrival - departure) / coastSteps : undefined,
      wells: burns.steered ? wellsOf(gravity, order) : undefined,
    },
    outbound,
    inbound,
  );
  if (!course || course.fuelUsed > order.fuel + 1e-5) throw new Error('Invalid saved flight.');
  return course;
}

function integrateCourse(
  gravity: Propagator,
  order: Order,
  start: State,
  wait: State[],
  port: ReturnType<typeof stationAt>,
  times: Schedule,
  outbound: Vec3,
  inbound: Vec3,
): Course | null {
  const { origin, target, drive } = order;
  const end = port.state,
    arrival = end.elapsed;
  const offset = gravity.layout.indexOf(target) * 3;
  const earth = gravity.layout.indexOf('earth') * 3;
  const source = gravity.layout.indexOf(origin) * 3;
  const samples = [...wait];
  const reverse = [end];
  if (times.wells) times.steered = [];
  if (!halfArc(gravity, start, times, outbound, samples) || !halfArc(gravity, end, times, inbound, reverse))
    return null;
  // Saved burns must still join the same ballistic arc at the midpoint.
  const left = samples.at(-1)!,
    right = reverse.at(-1)!;
  if (!meets(left, right, !!times.wells || arrival - start.elapsed > LONG_FLIGHT)) return null;
  reverse.pop();
  samples.push(...reverse.reverse());
  const originPath: Vec3[] = [];
  const targetPath: Vec3[] = [];
  const earthPath: Vec3[] = [];
  const gravityPath: Vec3[] = [];
  let peakSpeed = 0;
  for (const point of samples) {
    gravity.seek(point.elapsed);
    originPath.push(gravity.position(source));
    targetPath.push(gravity.position(offset));
    earthPath.push(gravity.position(earth));
    if (times.portArcs) gravityPath.push(gravity.accelerationAt(point.position, point.elapsed));
    peakSpeed = Math.max(peakSpeed, norm(point.velocity));
  }
  const deltaV =
    arcImpulse(times.burns) +
    burnImpulse(times.cutoff - start.elapsed, norm(outbound), terminalTime(times.portArcs, true)) +
    burnImpulse(arrival - times.brake, norm(inbound), terminalTime(times.portArcs, false));
  return {
    ...(order.delay && { schedule: { delay: order.delay, epoch: order.epoch } }),
    ...(order.approach && { approach: order.approach }),
    ...(times.burns?.length && { burns: times.burns }),
    ...(times.steered && { steered: times.steered.sort((a, b) => a.start - b.start) }),
    ...(times.portArcs && { portArcs: times.portArcs }),
    ...(times.ports && { ports: times.ports }),
    origin,
    target,
    drive,
    longCoast: order.longCoast,
    departure: start.elapsed,
    cutoff: times.cutoff,
    flip: times.brake - FLIP_SECONDS,
    brake: times.brake,
    arrival,
    outbound,
    inbound,
    samples,
    originPath,
    targetPath,
    earthPath,
    ...(times.portArcs && { gravityPath }),
    altitude: port.altitude,
    orbitSpeed: port.orbitSpeed,
    slot: port.slot,
    longitude: port.longitude,
    peakSpeed,
    startFuel: order.fuel,
    deltaV,
    fuelUsed: propellant(order.fuel, deltaV, order.mass, drive),
    ...(order.mass ? { mass: { ...order.mass } } : {}),
  };
}

// The post-pass solve starts in free flight. Preserve its powered departure
// as a real intermediate arc, then put the original port release back.
function joinFlyby(leg: Course, release: NonNullable<PortFrames['release']>,
  pass: NonNullable<ReturnType<typeof flybyPath>>): Course {
  const boost = { start: leg.departure, end: leg.cutoff, thrust: leg.outbound };
  const deltaV = leg.deltaV + burnImpulse(pass.cutoff - release.host.elapsed, norm(pass.outbound), PORT_SECONDS);
  return {
    ...leg, departure: release.host.elapsed, portArcs: leg.approach ? 'release' : 'both', ports: { release, capture: leg.ports!.capture },
    outbound: pass.outbound, cutoff: pass.cutoff, burns: [boost, ...(leg.burns ?? [])], flyby: pass.flyby,
    deltaV, fuelUsed: propellant(leg.startFuel, deltaV, leg.mass, leg.drive),
  };
}

function launch(gravity: Propagator, order: Order, start: State, wait: State[], timeScale: number) {
  if (!order.plan?.assist) return attempt(gravity, order, start, wait, timeScale);
  const body = companion(order.origin, order.target)!;
  const release = berthFrame(gravity, order.origin, start, true);
  const pass = flybyPath(gravity, start, release, body, order.drive);
  if (!pass) return null;
  const leg = attempt(gravity, { ...order, parkingPeriod: undefined, stationSlot: undefined },
    pass.end, [...wait, ...pass.samples]);
  return leg && joinFlyby(leg, release, pass);
}

export class NoCourseError extends Error {
  constructor(message: string, readonly needed?: number) {
    super(message);
  }
}

/** How far the cost of a trip can differ between departure windows, in
 * circular speeds at both ends. With a margin over the 2.1 ever seen. */
const WINDOW_SWING = 3;

/** A change of orbit starts where Helm actually has the ship. Try longer
 * intercepts when the first shot exceeds the drive or crosses the surface.
 * Both arcs include gravity, and a berth uses the real moving collar. */
function changeOrbit(g: Propagator, order: Order, budget: number): Course {
  const { state, target, destinationSlot: slot, approach } = order;
  if (slot === undefined || !order.constantDrive || order.timing || order.plan)
    throw new NoCourseError('Choose an orbit or a station.');
  if (!approach && order.stationSlot === slot) throw new NoCourseError('Already docked here.');
  const release = order.stationSlot !== undefined || !!order.parkingPeriod;
  const arcs = approach ? (release ? 'release' : 'open') : (release ? 'both' : 'arrival');
  const limit = order.drive * G;
  const i = g.layout.indexOf(target);
  g.seek(state.elapsed);
  const range = norm(subtract(state.position, g.position(3 * i)));
  const host = g.layout.nodes[i].body;
  const radius = approach && approach.kind !== 'match' ? approach.altitude + host.radiusKm : stationRadius(host);
  const floor = Math.max(720, Math.sqrt(4 * Math.abs(range - radius) / limit));
  let best: Course | undefined;
  let needed = Infinity;
  for (let j = 0; j < 26; j++) {
    const duration = Math.ceil(floor * 1.14 ** j);
    const arrival = state.elapsed + duration;
    const port = arrivalAt(g, order, state, arrival, slot);
    const thrustTime = (duration - terminalTime(arcs, true) - terminalTime(arcs, false) - TURN) * .42;
    const zero: Vec3 = [0, 0, 0];
    const result = solve(g, state, port.state, thrustTime + terminalTime(arcs, true),
      thrustTime + terminalTime(arcs, false), zero, zero, true, {
        timed: true, acceleration: limit, direction: zero, portArcs: arcs,
        ports: transferPorts(g, order, state, port.state, arcs),
      });
    if (!result || Math.max(norm(result.outbound), norm(result.inbound)) > limit) continue;
    const leg = integrateCourse(g, order, state, [copy(state)], port, result.times, result.outbound, result.inbound);
    if (!leg) continue;
    needed = Math.min(needed, leg.deltaV);
    if (leg.deltaV <= budget && (!best || leg.deltaV < best.deltaV)) best = leg;
    if (best && duration > (best.arrival - state.elapsed) * 1.5) break;
  }
  if (best) return best;
  if (Number.isFinite(needed)) throw new NoCourseError('Insufficient fuel for this approach.');
  throw new NoCourseError('No clear approach. Try a higher orbit, more thrust or another station.');
}

export const MAX_DELAY = 90 * SECONDS_PER_DAY;

export function canSchedule(order: Order) {
  return order.constantDrive && !order.localApproach && !order.holding &&
    (order.stationSlot !== undefined || !!order.parkingPeriod);
}

export function planCourse(system: StarSystem, order: Order): Course {
  const { epoch, state, target, drive, origin, parkingPeriod } = order;
  const destination = system.bodies.find((body) => body.id === target);
  // Belt ports have fixed berths. Keep free-flight targeting limited to the sandbox menu.
  const beltPort = destination?.kind === 'dwarf-planet' && destination.massKg && order.destinationSlot !== undefined;
  const claim =
    order.alongside && destination?.kind === 'dwarf-planet' && !destination.massKg && order.destinationSlot === 0;
  // A far port is flown to on constant drive only: nobody else has the system it is in.
  const farPort = destination && isFar(destination) && order.constantDrive;
  if (!destination || (!launchable(destination) && !isLagrange(destination) && !farPort && !beltPort && !claim) ||
      (origin === target) !== !!order.localApproach || state.impact || (order.approach && !order.constantDrive))
    throw new Error('Choose a different planet or the Moon.');
  if (!(drive >= 1 && drive * G <= MAX_THRUST) &&
      !(order.constantDrive && LOW_DRIVES.some(g => g === drive)))
    throw new Error(order.constantDrive ? 'Choose a transfer setting from 0.05 to 3 G.' : 'Choose a drive setting from 1 to 3 G.');
  if (order.delay !== undefined && (!(order.delay >= 0 && order.delay <= MAX_DELAY) || (order.delay && !canSchedule(order))))
    throw new NoCourseError('Schedule up to 90 days ahead from a maintained berth.');
  if (order.timing) {
    const { burn, coast, brake } = order.timing;
    const release = order.parkingPeriod || order.stationSlot !== undefined ? PORT_SECONDS : 0;
    if (!order.constantDrive || !(burn > release && brake > (order.approach ? 0 : PORT_SECONDS) && coast >= FLIP_SECONDS) ||
        !(burn + coast + brake <= 3650 * SECONDS_PER_DAY))
      throw new NoCourseError('Allow time for port thrusters and at least one minute to turn during coast.');
  }
  if (order.cruiseKmS !== undefined && !(order.cruiseKmS >= 4 && order.cruiseKmS <= 104))
    throw new Error('Invalid cruise speed.');
  const mass = order.mass;
  if (
    mass &&
    (![mass.dryKg, mass.tankKg, mass.cargoKg].every(Number.isFinite) ||
      mass.dryKg <= 0 ||
      mass.tankKg <= 0 ||
      mass.cargoKg < 0)
  )
    throw new Error('Invalid launch mass.');
  if (
    order.destinationSlot !== undefined &&
    (!Number.isInteger(order.destinationSlot) || order.destinationSlot < 0 || order.destinationSlot >= 8)
  )
    throw new Error('Invalid destination berth.');
  if (!(order.fuel >= 0 && order.fuel <= (mass?.tankKg ?? TANK_CAPACITY))) throw new Error('Invalid fuel load.');
  const budget = availableDeltaV(order.fuel, mass, drive);
  const gravity = new Propagator(system, epoch);
  if (order.localApproach) return changeOrbit(gravity, order, budget);
  const start = copy(state);
  const wait = [copy(start)];
  // The launch yard is a maintained ecliptic orbit, just like the live
  // parking clock. A free-falling ship would drift off the berth while
  // waiting for a later window, invalidating its release position.
  const yard = order.constantDrive && parkingPeriod && order.stationSlot === undefined;
  const offset = gravity.layout.indexOf(origin) * 3;
  gravity.seek(state.elapsed);
  const radial = subtract(state.position, gravity.position(offset));
  const radius = Math.hypot(radial[0], radial[1]);
  const startAngle = Math.atan2(radial[1], radial[0]);
  const circling = norm(subtract(state.velocity, gravity.velocity(offset, state.elapsed)));
  function parkedAt(elapsed: number) {
    if (order.stationSlot !== undefined)
      return stationAt(gravity, origin, elapsed, state.position, order.stationSlot).state;
    const velocity = gravity.velocity(offset, elapsed);
    if (order.holding) return holdAt(order.holding, elapsed, gravity.position(offset), velocity);
    const rate = TAU / parkingPeriod!;
    const angle = startAngle + (elapsed - state.elapsed) * rate;
    const x = radius * Math.cos(angle), y = radius * Math.sin(angle);
    return { elapsed, impact: null, velocity: add(velocity, [-y * rate, x * rate, 0]),
      position: add(gravity.position(offset), [x, y, 0]) };
  }
  if (order.delay) {
    // Track the moving world for the chart. The save has room for 256 wait
    // points, including up to 7/8 of an orbit (168 points) for the exit.
    const steps = Math.min(64, Math.ceil(order.delay / 1800));
    for (let i = 1; i <= steps; i++) wait.push(parkedAt(state.elapsed + order.delay * i / steps));
    Object.assign(start, wait.at(-1)!);
    gravity.seek(start.elapsed);
  }
  let needed = Infinity;
  let requiredG = Infinity;
  // At a balance point she lies nearly still: no side of the ring is better to
  // leave from, and there is nothing to wait for.
  const windows = (parkingPeriod || order.stationSlot !== undefined) && !lagrangePoint(origin) ? 8 : 1;
  const plan = order.plan;
  if (plan) {
    if (plan.nodes.some(n => n.g > drive))
      throw new NoCourseError('A burn exceeds the G limit. Lower its thrust or raise the limit in Profile.');
    if (plan.nodes.some((n, i) => i > 0 && n.at <= plan.nodes[i - 1].at))
      throw new NoCourseError('Space the burns apart so the ship can turn.');
    const release = order.parkingPeriod || order.stationSlot !== undefined ? PORT_SECONDS : 0;
    if (!order.constantDrive || !validPlan(plan, drive) || (plan.window ?? 0) >= windows ||
        (plan.burn !== undefined && plan.burn <= release) ||
        ((plan.brake || plan.burn || plan.duration) && order.timing))
      throw new NoCourseError('Check the departure point, burn times and G limit.');
    if (plan.assist && (!companion(origin, target) || windows === 1 || order.timing || plan.burn || plan.duration))
      throw new NoCourseError('Use automatic timing for an Earth or Moon flyby.');
    if (plan.nodes.length && order.timing &&
        !clearTurns(maneuverArcs(plan.nodes, [1, 0, 0], 0, order.timing.coast), 0, order.timing.coast, drive))
      throw new NoCourseError('Space the burns apart and leave room to turn before braking.');
  }
  // Rank release points by the velocity inherited along the predicted
  // departure direction. Confirm clearance and capture by full propagation.
  const ranked: { window: number; count: number; score: number }[] = [];
  let heading: Vec3 | undefined;
  if (plan && plan.window === undefined && windows > 1) {
    const to = gravity.layout.indexOf(plan.assist ? companion(origin, target)! : target) * 3;
    const hostVelocity = gravity.velocity(offset, start.elapsed);
    const range = norm(subtract(gravity.position(to), start.position));
    const cruise = cruiseSpeed(range, drive, order.mass?.pace);
    const span = plan.assist ? flybyApproach(drive) : order.timing
      ? order.timing.burn + order.timing.coast + order.timing.brake : plan.duration ?? range / cruise;
    gravity.seek(start.elapsed + span);
    heading = subtract(scale(subtract(gravity.position(to), start.position), 1 / span), hostVelocity);
  }
  // A low-G lunar brake can span most of the berth's orbit. If the
  // nominal arrival gives no safe solution at any exit, try neighbouring
  // arrival phases at the same exits. Never move a pilot's fixed timing.
  const lunar = (origin === 'earth' && target === 'moon') || (origin === 'moon' && target === 'earth');
  const flexible = lunar && drive < 1 && !order.timing && !order.cruiseKmS &&
    !plan?.duration && !plan?.burn && !plan?.brake;
  const retry: { window: number; count: number }[] = [];
  // Added burns and a flyby keep one direction per burn, and so do full power
  // flights on Auto: a strong drive leaves the well before it could turn.
  const steering = order.constantDrive && !plan?.assist && !plan?.nodes.length &&
    (drive < 1 || [plan?.share, plan?.duration, plan?.burn, plan?.brake].some((v) => v !== undefined));
  const exits: { window: number; count: number }[] = [];
  // Uncharted's Ring runs close by the berths of the Earth. She waits for an
  // exit that is clear of it, unless the pilot chose one.
  const ringed = order.constantDrive && windows > 1 && plan?.window === undefined && !order.holding && !order.approach;
  const crossesRing = (course: Course) => {
    const at = (elapsed: number) => sampleCourse(course, elapsed);
    return ringed &&
      ((origin === 'earth' && throughRing(gravity, at(course.departure), at, true)) ||
        (target === 'earth' && throughRing(gravity, at(course.arrival), at, false)));
  };
  let spare: Course | undefined;
  const check = (window: number, count: number, timeScale = 1, flown?: Course) => {
    const course = flown ?? launch(gravity, order, wait[count - 1], wait.slice(0, count), timeScale);
    if (!course && flexible && timeScale === 1) retry.push({ window, count });
    // The exit instrument also opens on an untouched, automatic flight.
    if (course && (plan || course.ports?.release)) course.window = window;
    if (course && plan) course.plan = plan;
    if (course && (order.timing || plan) && Math.max(norm(course.outbound), norm(course.inbound)) > drive * G + 1e-10) {
      requiredG = Math.min(requiredG, Math.max(norm(course.outbound), norm(course.inbound)) / G);
    } else if (course) {
      if (course.deltaV <= budget) {
        if (!crossesRing(course)) return course;
        spare ??= course;
        return undefined;
      }
      needed = Math.min(needed, course.deltaV);
      // A later window can at best turn both circles round, the one she leaves
      // and the one she meets: twice their speeds, and 2.1 times at most in a
      // sweep of trips. What costs more than that over her budget stays out of reach.
      if (!plan && course.deltaV - WINDOW_SWING * (circling + course.orbitSpeed) > budget) return null;
    }
    return undefined;
  };
  for (let window = 0; window < windows; window++) {
    if (steering) {
      if (plan?.window === undefined || plan.window === window) exits.push({ window, count: wait.length });
      if (plan?.window === window) break;
    } else if (heading) {
      const velocity = subtract(start.velocity, gravity.velocity(offset, start.elapsed));
      ranked.push({ window, count: wait.length, score: dot(velocity, heading) });
    } else if (plan?.window === undefined || plan.window === window) {
      const course = check(window, wait.length);
      if (course) return course;
      if (course === null || plan?.window !== undefined) break;
    }
    if (window + 1 === windows) break;
    gravity.seek(start.elapsed);
    const i = gravity.layout.indexOf(origin);
    const period = parkingPeriod ?? TAU * Math.sqrt(stationRadius(gravity.layout.nodes[i].body) ** 3 / gravity.mu[i]);
    if (!Number.isFinite(period) || period <= 0) break;
    const until = start.elapsed + period / windows;
    while (start.elapsed < until) {
      if (order.stationSlot !== undefined || order.holding || yard)
        Object.assign(start, parkedAt(Math.min(until, start.elapsed + period / 192)));
      else gravity.step(start, Math.min(20, until - start.elapsed));
      if (start.impact) break;
      if (start.elapsed === until || start.elapsed - wait.at(-1)!.elapsed >= period / 200) wait.push(copy(start));
    }
    if (start.impact) break;
  }
  if (exits.length) {
    for (const { course, window } of steeredCourses(gravity, order, exits, wait)) {
      const good = check(window, 0, 1, course);
      if (good) return good;
      if (good === null || Number.isFinite(needed)) break;
    }
    if (spare) return spare;
    if (plan?.share !== undefined && !Number.isFinite(needed))
      throw new NoCourseError('No clear course with the engine on for that share of the trip. Try another share or exit.');
    // Fall back on burns in one fixed direction.
    if (!Number.isFinite(needed) && !Number.isFinite(requiredG)) for (const { window, count } of exits) {
      const course = check(window, count);
      if (course) return course;
      if (course === null) break;
    }
  }
  for (const { window, count } of ranked.sort((a, b) => b.score - a.score)) {
    const course = check(window, count);
    if (course) return course;
  }
  // Every exit goes through it: then the first one will do.
  if (spare) return spare;
  if (!Number.isFinite(needed) && retry.length) {
    for (const scale of [.98, 1.02, .95, 1.05]) {
      for (const { window, count } of retry) {
        const course = check(window, count, scale);
        if (course) return course;
        if (course === null) break;
      }
    }
  }
  if (Number.isFinite(needed))
    throw new NoCourseError(fuelRefusal(needed, budget), needed);
  if (Number.isFinite(requiredG) && plan?.brake && !plan.burn)
    throw new NoCourseError('Braking needs ' + (Math.ceil(requiredG * 100) / 100).toFixed(2) + ' G. Allow more time.');
  if (Number.isFinite(requiredG))
    throw new NoCourseError('Needs ' + (Math.ceil(requiredG * 100) / 100).toFixed(2) + ' G. Lengthen the burns or coast.');
  if (plan) throw new NoCourseError(plan.assist
    ? 'No safe pass and capture. Try Auto exit or Direct.'
    : 'No clear exit and speed match. Try Auto exit or spread the burns.');
  const between = worldBetween(order.origin, order.target);
  if (between) {
    const { name } = gravity.layout.system.bodies.find((b) => b.id === between)!;
    throw new NoCourseError((between === 'moon' ? 'The Moon' : name) + ' lies right between the two. Call there first.');
  }
  throw new NoCourseError('No clear course at this thrust. Try another setting or destination.');
}

const waitingGravity = new WeakMap<Course, Propagator>();

/** Interpolate position and its derivative between integrated states. Playback
 * and the chart use the same path, independent of frame rate and time warp. */
export function sampleCourse(course: Course, elapsed: number): State {
  const { samples } = course;
  let lo = 0;
  let hi = samples.length - 1;
  while (hi > lo + 1) {
    const m = (lo + hi) >> 1;
    if (samples[m].elapsed <= elapsed) lo = m;
    else hi = m;
  }
  if (elapsed <= samples[0].elapsed) return copy(samples[0]);
  if (elapsed >= course.arrival) return copy(samples.at(-1)!);
  // Sparse chart knots can span hundreds of revolutions. Follow the actual
  // release orbit backwards around its moving parent during a scheduled wait.
  const p = course.ports?.release;
  if (course.schedule && p && elapsed < course.departure) {
    let gravity = waitingGravity.get(course);
    if (!gravity) {
      gravity = new Propagator(flightSystem(course), course.schedule.epoch);
      waitingGravity.set(course, gravity);
    }
    const offset = gravity.layout.indexOf(course.origin) * 3;
    const velocity = gravity.velocity(offset, elapsed);
    const angle = (elapsed - course.departure) * p.rate;
    const x = p.radius * Math.cos(angle), y = p.radius * Math.sin(angle);
    return {
      elapsed, impact: null,
      position: add(gravity.position(offset), add(scale(p.radial, x), scale(p.tangent, y))),
      velocity: add(velocity, add(scale(p.tangent, x * p.rate), scale(p.radial, -y * p.rate))),
    };
  }
  const a = samples[lo];
  const b = samples[hi];
  const dt = b.elapsed - a.elapsed;
  const t = Math.max(0, Math.min(1, (elapsed - a.elapsed) / dt));
  const position: Vec3 = [0, 0, 0];
  const velocity: Vec3 = [0, 0, 0];
  // Every powered arc has a knot at each engine switch. Use the same
  // one-sided thrust at both ends of this interval. This keeps the velocity
  // derivative continuous through coast waypoints, but allows a real step
  // in acceleration at ignition. Waits and fleet intercepts retain cubic data.
  const g = course.gravityPath;
  const thrust = g && a.elapsed >= course.departure ? thrustAt(course, a.elapsed + 0.5 * dt) : undefined;
  for (let i = 0; i < 3; i++) {
    const v = a.velocity[i];
    const w = b.velocity[i];
    const mean = (b.position[i] - a.position[i]) / dt;
    const c = 3 * mean - 2 * v - w;
    const d = v + w - 2 * mean;
    position[i] = a.position[i] + dt * t * (v + t * (c + t * d));
    velocity[i] = v + t * (2 * c + 3 * t * d);
    if (g && thrust) {
      // Quintic Hermite correction and its analytical derivative. The
      // double zeros preserve the integrated positions and velocities.
      const left = 0.5 * dt * (g[lo][i] + thrust[i]) - c;
      const right = 0.5 * dt * (g[hi][i] + thrust[i]) - c - 3 * d;
      const u = t * (1 - t);
      const blend = left + (right - left) * t;
      position[i] += dt * u * u * blend;
      velocity[i] += 2 * u * (1 - 2 * t) * blend + u * u * (right - left);
    }
  }
  return { elapsed, position, velocity, impact: null };
}
