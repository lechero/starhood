import type { Vec3 } from '../astro/kepler';
import { DRIVE_SETTINGS, G } from './controls';
import { availableDeltaV, propellant, type MassProfile } from './fuel';
import { interceptArcs, norm, type Course } from './navigation';
import { subtract, surfaceCrossing, type Propagator, type State } from './propagator';

// A flight between two orbits of one world: from where the ship is to a ship
// she will keep company with, or to a station of the ring. It is flown on the
// drive, like any other course, and it never leaves the world. The drive
// outpulls the world many times over, so the run is close to a straight
// line, and the world can be in the way of it. Then she waits on the orbit
// she holds until the line is clear, or goes round in two legs: first to a
// point on the orbit she is bound for, from where the rest of the way is
// clear, and on from there without a pause.

export interface PassageOrder {
  // What she flies to: the key the charts know it by, and its name.
  to: string;
  name: string;
  // The world both orbits circle, by its place in the layout.
  body: number;
  // Where she is now, on a circular orbit of that world.
  start: State;
  drive: number;
  fuel: number;
  // Another ship than Aurora flies on her own mass. Hers is the default.
  mass?: MassProfile;
  // A station of the ring: she docks there. Without one she holds the orbit
  // she arrives on, which is the orbit of the ship she came to meet.
  slot?: number;
  // How far astern of that ship she arrives, in km.
  separation?: number;
  hardDock?: boolean;
}

// A ship or a station she could fly to from where she is, as the helm lists
// it: the order to plan, and where the target is now, or why she cannot.
export type PassageOffer = { to: string; name: string; kind: 'ship' | 'station'; note: string; color: number } & (
  | { order: PassageOrder; target: State }
  | { error: string }
);
// What a planner is asked for one of them.
export interface PassageAsk {
  passage: PassageOrder;
  target: State;
  epoch: number;
}

// The solver cuts a flight into a burn, a turn and a burn. The turn takes
// this share of it, and never less than this long.
const TURN_SHARE = 0.18;
const TURN_SECONDS = 60;
const SHORTEST = 600;
// The longest single flight she plans. Longer ones loiter against the pull
// of the world, and the solver loses them.
const LONGEST = 2 * 3600;
// Each length of flight tried is this much longer than the last.
const STRETCH = 1.07;
// With no world pulling, the burns of a flight may ask this share of her
// thrust. The rest holds her up against the world.
const EASE = 0.72;
// She keeps this clear of the world, as a share of its radius: on the way
// she sketches, and on the path she then flies.
const SIGHT = 1.14;
const CLEAR = 1.06;
// How often she looks for a clear run while she waits, and for how long.
const LOOK_SECONDS = 600;
const HORIZON_SECONDS = 12 * 3600;
// Going round the world she steps back along the orbit she is bound for, by
// no more than this many legs, trying places this far apart.
const LEGS = 4;
const STEP = Math.PI / 12;
// A leg more is worth it only if it saves this long.
const LEG_WORTH_SECONDS = 900;
// The solver is the costly part. A plan may ask it this many times.
const SOLVES = 28;

// What one plan has left to ask the solver, the Δv she starts with, and the
// least of the trips her tank refused, each counted from the start with the
// legs before it: of those that end where she is bound, and of those refused
// on the way there, which would have cost her more yet.
interface Search {
  left: number;
  readonly have: number;
  whole: number;
  part: number;
}

// Why her tank will not do. What she needs is rounded up and what she has
// down, so the two never read the same and a tank with the first is enough,
// unless the trip was refused part way and needs `more` than that.
export function fuelRefusal(need: number, have: number, digits = 1, more = false) {
  const unit = 10 ** digits;
  const up = (Math.ceil(need * unit) / unit).toFixed(digits);
  const down = (Math.floor(have * unit) / unit).toFixed(digits);
  return 'Insufficient fuel. Need ' + (more ? 'more than ' : '') + up + ' km/s Δv, have ' + down + '.';
}

// The circle a state is on about a world, turned on to any time, and round
// by a phase. `about` is the place on it from the world's centre, which
// needs no ephemeris. `at` is the state among the planets.
export function circling(g: Propagator, body: number, from: Omit<State, 'impact'>) {
  const offset = 3 * body;
  g.seek(from.elapsed);
  const radial = subtract(from.position, g.position(offset));
  const turning = subtract(from.velocity, g.velocity(offset, from.elapsed));
  const radius = norm(radial);
  const rate = norm(turning) / radius;
  const tangent = turning.map((v) => v / rate) as Vec3;
  const turn = (elapsed: number, phase: number) => {
    const angle = rate * (elapsed - from.elapsed) + phase;
    return [Math.cos(angle), Math.sin(angle)];
  };
  const about = (elapsed: number, phase = 0): Vec3 => {
    const [c, s] = turn(elapsed, phase);
    return radial.map((x, i) => x * c + tangent[i] * s) as Vec3;
  };
  const drift = (elapsed: number, phase = 0): Vec3 => {
    const [c, s] = turn(elapsed, phase);
    return radial.map((x, i) => rate * (tangent[i] * c - x * s)) as Vec3;
  };
  // How far round the circle, the way it turns, a place about the world is
  // ahead of the one that keeps the circle: from nothing to a full turn.
  const phaseOf = (place: Vec3, elapsed: number) => {
    const here = about(elapsed),
      on = about(elapsed, Math.PI / 2);
    const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const angle = Math.atan2(dot(place, on), dot(place, here));
    return angle < 0 ? angle + 2 * Math.PI : angle;
  };
  const at = (elapsed: number, phase = 0): State => {
    const [c, s] = turn(elapsed, phase);
    g.seek(elapsed);
    const centre = g.position(offset);
    const drift = g.velocity(offset, elapsed);
    return {
      elapsed,
      impact: null,
      position: centre.map((x, i) => x + radial[i] * c + tangent[i] * s) as Vec3,
      velocity: drift.map((v, i) => v + rate * (tangent[i] * c - radial[i] * s)) as Vec3,
    };
  };
  return { about, drift, phaseOf, at, rate, radius };
}
type Circle = ReturnType<typeof circling>;

// The course that waits on her orbit until `departure` and then flies to
// `end`, or why there is none: no pair of burns at this thrust joins the two,
// or the way between them is through the world. The same three things
// always make the same course, so a saved flight is solved again from them.
export function passageCourse(
  g: Propagator,
  order: PassageOrder,
  departure: number,
  end: State,
): Course | 'thrust' | 'blocked' {
  const { start, drive, fuel } = order;
  const site = g.layout.nodes[order.body].body;
  const offset = 3 * order.body;
  const earth = 3 * g.layout.indexOf('earth');
  const waits = departure > start.elapsed;
  const orbit = circling(g, order.body, start);
  const arcs = interceptArcs(g, waits ? orbit.at(departure) : start, end, drive);
  if (!arcs) return 'thrust';
  const wait: State[] = [];
  if (waits) {
    const step = Math.PI / 96 / orbit.rate;
    const count = Math.ceil((departure - start.elapsed) / step);
    for (let i = 0; i < count; i++) wait.push(i ? orbit.at(start.elapsed + i * step) : { ...start, impact: null });
  }
  const samples = [...wait, ...arcs.samples];
  const clearance = Math.max(site.radiusKm * CLEAR, site.rings?.outerKm ?? 0);
  const originPath: Vec3[] = [],
    earthPath: Vec3[] = [];
  let peakSpeed = 0;
  let previous: Vec3 | undefined;
  for (const sample of samples) {
    g.seek(sample.elapsed);
    const centre = g.position(offset);
    originPath.push(centre);
    earthPath.push(g.position(earth));
    peakSpeed = Math.max(peakSpeed, norm(sample.velocity));
    const relative = subtract(sample.position, centre);
    if (previous && surfaceCrossing(...previous, ...subtract(relative, previous), clearance) <= 1) return 'blocked';
    previous = relative;
  }
  const radial = subtract(end.position, originPath.at(-1)!);
  const turning = subtract(end.velocity, g.velocity(offset, end.elapsed));
  const radius = norm(radial);
  const rate = norm(turning) / radius;
  return {
    ...arcs,
    samples,
    origin: site.id,
    target: site.id,
    drive,
    longCoast: false,
    departure,
    arrival: end.elapsed,
    startFuel: fuel,
    fuelUsed: propellant(fuel, arcs.deltaV, order.mass),
    ...(order.mass ? { mass: { ...order.mass } } : {}),
    originPath,
    targetPath: originPath,
    earthPath,
    peakSpeed,
    slot: order.slot ?? -1,
    longitude: 0,
    altitude: radius - site.radiusKm,
    orbitSpeed: radius * rate,
    passage: { to: order.to, name: order.name, ...(order.hardDock && { hardDock: true }) },
    // With no berth to take she holds the circle she arrives on.
    ...(order.slot === undefined && {
      intercept: {
        number: 0,
        separation: order.separation ?? 0,
        predicted: radial,
        radial,
        tangent: turning.map((v) => v / rate) as Vec3,
        rate,
      },
    }),
  };
}

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

// A flight of `seconds` with no world pulling: the two steady burns that
// join the ends, and how near the way between passes the world's centre.
// The solver's flight is close to this one, since its burns meet the same
// ends and only the pull differs. All of it is about the world.
export function sketch(from: Vec3, leaving: Vec3, to: Vec3, arriving: Vec3, seconds: number) {
  const burn = (seconds - Math.max(TURN_SECONDS, seconds * TURN_SHARE)) / 2;
  const turn = seconds - 2 * burn;
  // The burns add up to the change of velocity, and carry her the gap.
  const change = add(arriving, leaving, -1).map((v) => v / burn) as Vec3;
  const carried = add(add(to, from, -1), leaving, -seconds).map((x) => x / burn) as Vec3;
  const first = add(carried, change, -burn / 2).map((x) => x / (seconds - burn)) as Vec3;
  const second = add(change, first, -1);
  const cutoff = add(add(from, leaving, burn), first, (burn * burn) / 2);
  const coasting = add(leaving, first, burn);
  const braking = add(cutoff, coasting, turn);
  let nearest = Infinity;
  for (let i = 0; i <= 8; i++) {
    const t = (burn * i) / 8;
    nearest = Math.min(
      nearest,
      norm(add(add(from, leaving, t), first, (t * t) / 2)),
      norm(add(cutoff, coasting, (turn * i) / 8)),
      norm(add(add(braking, coasting, t), second, (t * t) / 2)),
    );
  }
  return { thrust: Math.max(norm(first), norm(second)), nearest };
}

// One leg: wait on her orbit until `wait`, then the shortest flight to a
// place on the circle that her thrust flies clear of the world. `phase` is
// how far round the circle that place is from the one she is bound for.
function hop(
  g: Propagator,
  order: PassageOrder,
  circle: Circle,
  phase: number,
  wait: number,
  solves: Search,
) {
  const own = circling(g, order.body, order.start);
  const sight = g.layout.nodes[order.body].body.radiusKm * SIGHT;
  const limit = order.drive * G * EASE;
  const budget = availableDeltaV(order.fuel, order.mass);
  const departure = order.start.elapsed + wait;
  const from = own.about(departure);
  const leaving = own.drift(departure);
  let tries = 0;
  for (let seconds = SHORTEST; seconds <= LONGEST && tries < 3 && solves.left > 0; seconds = Math.ceil(seconds * STRETCH)) {
    const arrival = departure + seconds;
    const way = sketch(from, leaving, circle.about(arrival, phase), circle.drift(arrival, phase), seconds);
    if (way.thrust > limit || way.nearest < sight) continue;
    tries++;
    solves.left--;
    const course = passageCourse(g, order, departure, circle.at(arrival, phase));
    if (typeof course === 'string') continue;
    if (course.deltaV <= budget) return course;
    const trip = solves.have + (course.deltaV - budget);
    if (phase) solves.part = Math.min(solves.part, trip);
    else solves.whole = Math.min(solves.whole, trip);
  }
}

export type PassagePlan = { legs: Course[] } | { error: string };

// The lengths of final approach tried, shortest first.
const APPROACHES = [150, 210, 300, 420, 600, 900];

// The last of the way in, from close by: one short flight from where she is
// to the place she is bound for, with no wait and no way round. The captain
// has flown her this near by hand, and the helm only brings her to rest
// there. `target` is that place now, on its circle.
export function planDocking(g: Propagator, order: PassageOrder, target: State): PassagePlan {
  const { start, fuel } = order;
  if (start.impact || target.elapsed !== start.elapsed || !g.layout.nodes[order.body])
    return { error: 'Check the departure.' };
  const circle = circling(g, order.body, target);
  const budget = availableDeltaV(fuel, order.mass);
  let needed = Infinity;
  for (const seconds of APPROACHES) {
    const course = passageCourse(g, order, start.elapsed, circle.at(start.elapsed + seconds));
    if (typeof course === 'string') continue;
    if (course.deltaV <= budget) return { legs: [course] };
    needed = Math.min(needed, course.deltaV);
  }
  return {
    error: Number.isFinite(needed)
      ? fuelRefusal(needed, budget, 2)
      : 'No clear approach from here. Close in and slow down.',
  };
}

// Plan the flight to a place in orbit of the world she is at. `target` is
// that place now, on its circle. She takes whichever gets her there first:
// the run from here, the run after a wait for the world to clear the way, or
// a way round in legs. A place ahead of her on its orbit runs from her, and
// a place behind comes to meet her, so the way round steps back from her to
// it along its own circle, holding at each step only to turn.
export function planPassage(g: Propagator, order: PassageOrder, target: State): PassagePlan {
  const { start, drive, fuel } = order;
  const site = g.layout.nodes[order.body]?.body;
  if (
    !site ||
    start.impact ||
    target.elapsed !== start.elapsed ||
    !DRIVE_SETTINGS.some((d) => d === drive) ||
    !(fuel >= 0 && Number.isFinite(fuel)) ||
    (order.slot !== undefined && !(Number.isInteger(order.slot) && order.slot >= 0 && order.slot < 8))
  )
    return { error: 'Check the departure.' };
  const circle = circling(g, order.body, target);
  const solves: Search = { left: SOLVES, have: availableDeltaV(fuel, order.mass), whole: Infinity, part: Infinity };
  const fuelAfter = (legs: Course[]) => (legs.length ? legs.at(-1)!.startFuel - legs.at(-1)!.fuelUsed : fuel);

  // Round the world in legs, each to the place nearest the one she is bound
  // for that she can reach from where the last leg left her. A place to
  // turn at is kept off the eighths of the circle, where a ring has stations.
  const round: Course[] = [];
  let at: Omit<State, 'impact'> = start;
  let there = false;
  while (!there && round.length < LEGS) {
    const from = { ...order, start: { ...at, impact: null }, fuel: fuelAfter(round) };
    const ahead = circle.phaseOf(circling(g, order.body, at).about(at.elapsed), at.elapsed);
    const reach = round.length === LEGS - 1 ? 0 : ahead - STEP / 2;
    let leg = hop(g, from, circle, 0, 0, solves);
    there = !!leg;
    for (let phase = 1.5 * STEP; !leg && phase < reach; phase += STEP)
      leg = hop(g, { ...from, slot: undefined, separation: 0 }, circle, phase, 0, solves);
    if (!leg) break;
    round.push(leg);
    at = leg.samples.at(-1)!;
  }
  let best = there ? round : undefined;

  // Or wait on her orbit for the run to clear, where that is no slower.
  if (!best || best.length > 1) {
    for (let wait = LOOK_SECONDS; wait <= HORIZON_SECONDS && solves.left > 0; wait += LOOK_SECONDS) {
      if (best && start.elapsed + wait + SHORTEST > best.at(-1)!.arrival - LEG_WORTH_SECONDS * (best.length - 1)) break;
      const leg = hop(g, order, circle, 0, wait, solves);
      if (!leg) continue;
      if (!best || leg.arrival < best.at(-1)!.arrival - LEG_WORTH_SECONDS * (best.length - 1)) best = [leg];
      break;
    }
  }
  if (best) return { legs: best };
  const { have, whole, part } = solves;
  if (Number.isFinite(whole)) return { error: fuelRefusal(whole, have) };
  if (Number.isFinite(part)) return { error: fuelRefusal(part, have, 1, true) };
  return { error: 'No clear run round ' + site.name + ' from here.' };
}
