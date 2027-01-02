import * as v from 'valibot';
import { berths, type DockAssignments } from './ship-docking';
import { gridSchema, type Grid } from './aurora/grid';
import { livingSol } from '../world/system';
import { voyageSol } from './lagrange';
import { validWaypoint } from '../vessel/order-save';
import { ESCORT_TANK, escortReserve, type Waypoint } from '../vessel/waypoint';
import { flightSystem, voyageSite, beltSite } from './ship-belt';
import { account } from './ship-economy';
import { fleetSchema, type Fleet } from './ship-dispatch';
import { jobsSchema, type Jobs } from './ship-jobs';
import { freightSchema, away, isTransfer } from './ship-freight';
import { miningSchema, type Mining } from './ship-mining';
import { industrySchema, type Industry } from './ship-industry';
import { Propagator } from './propagator';
import { DRIVE_SETTINGS, TRANSFER_DRIVES, G } from './controls';
import type { MassProfile } from './fuel';
import { FLIP_SECONDS, MAX_DELAY, norm, resumeTransfer, type Course } from './navigation';
import { MAX_NODES, clearTurns, companion } from './maneuvers';
import { terminalTime } from './terminal';
import { shipRates, shipStep, type CourseStep } from './ship-playback';
import { advanceCourse } from './playback';
import { FlightSimulation } from './simulation';
import { approachLimits } from './approach';
import { passageCourse } from './passage';
import { storySchema, type Story } from '../story/story';

const finite = v.pipe(v.number(), v.finite());
const seconds = v.pipe(finite, v.minValue(0), v.maxValue(1e11));
const vector = v.tuple([finite, finite, finite]);
const site = v.picklist(voyageSol.bodies.filter(voyageSite).map((body) => body.id));
const settings = { target: site, drive: v.picklist(TRANSFER_DRIVES), longCoast: v.boolean() };
/** More than any tank a ship of ours carries. A save is read before anybody knows whose tank it was. */
const TANK_MOST = 40_000;
const point = v.object({ elapsed: seconds, position: vector, velocity: vector });
// What another ship than Aurora weighed when a course was laid. Hers has none.
const kg = v.pipe(finite, v.minValue(0), v.maxValue(1e9));
const mass = v.object({
  dryKg: kg,
  tankKg: kg,
  cargoKg: kg,
  trim: v.optional(v.pipe(finite, v.minValue(0.5), v.maxValue(2.5))),
  pace: v.optional(v.pipe(finite, v.minValue(0.5), v.maxValue(2))),
});
function validApproach(id: string, a: { kind: 'orbit' | 'sling'; altitude: number; speed: number }) {
  const body = voyageSol.bodies.find(b => b.id === id);
  if (!body?.massKg) return false;
  const { low, high, min, max } = approachLimits(body, a.kind);
  return a.altitude >= low && a.altitude <= high && a.speed >= min && a.speed <= max;
}

const transfer = v.pipe(
  v.object({
    ...settings,
    portArcs: v.optional(v.picklist(['both', 'arrival', 'release', 'open'])),
    approach: v.optional(v.union([v.object({ kind: v.literal('match') }), v.object({
      kind: v.picklist(['orbit', 'sling']), altitude: finite, speed: finite, retrograde: v.boolean(),
    })])),
    // Older flights used collinear port thrust. Replay their original arcs.
    lateral: v.optional(v.boolean()),
    origin: site,
    startFuel: v.pipe(finite, v.minValue(0), v.maxValue(TANK_MOST)),
    slot: v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(7)),
    wait: v.pipe(v.array(point), v.minLength(1), v.maxLength(256)),
    delay: v.optional(v.pipe(seconds, v.maxValue(MAX_DELAY))),
    departure: seconds,
    cutoff: seconds,
    brake: seconds,
    arrival: seconds,
    outbound: vector,
    inbound: vector,
    burns: v.optional(v.pipe(v.array(v.object({ start: seconds, end: seconds, thrust: vector })), v.maxLength(MAX_NODES + 1))),
    swing: v.optional(v.string()),
    // Burns that follow the orbit out of one well and into the next. Without
    // it both point the same way throughout, as every older flight did.
    steered: v.optional(v.boolean()),
    mass: v.optional(mass),
  }),
  v.check(
    (c) =>
      (c.origin !== c.target || (!!c.portArcs && !c.burns && !c.swing && c.wait.length === 1)) &&
      (!c.approach || c.approach.kind === 'match' || validApproach(c.target, c.approach)) &&
      (!!c.approach === (c.portArcs === 'release' || c.portArcs === 'open')) &&
      (beltSite(c.target)?.slot ?? c.slot) === c.slot &&
      c.wait.every((p, i) => !i || p.elapsed > c.wait[i - 1].elapsed) &&
      c.wait.at(-1)?.elapsed === c.departure &&
      (!c.delay || (!!c.lateral && terminalTime(c.portArcs, true) > 0 && c.wait[0].elapsed + c.delay <= c.departure + 1e-6)) &&
      c.departure + terminalTime(c.portArcs, true) < c.cutoff &&
      c.cutoff + FLIP_SECONDS <= c.brake &&
      c.brake + terminalTime(c.portArcs, false) < c.arrival &&
      (!c.swing || (c.swing === companion(c.origin, c.target) && !!terminalTime(c.portArcs, true) && !!c.burns?.length)) &&
      (!c.burns || (c.burns.length <= MAX_NODES + Number(!!c.swing) && clearTurns(c.burns, c.cutoff, c.brake, c.drive))) &&
      Math.max(norm(c.outbound), norm(c.inbound)) <= c.drive * G + 1e-8,
  ),
);

// A flight between two orbits of one world, as the things it is solved
// again from: where she was, when she lit the drive and where each leg ends.
const name = v.pipe(v.string(), v.minLength(1), v.maxLength(64));
const passage = v.pipe(
  v.object({
    to: name,
    name,
    world: site,
    drive: v.picklist(DRIVE_SETTINGS),
    // The station she docks at. Without one she holds the orbit she arrives on.
    slot: v.optional(v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(7))),
    hardDock: v.optional(v.boolean()),
    separation: v.optional(v.pipe(finite, v.minValue(0), v.maxValue(1000))),
    mass: v.optional(mass),
    legs: v.pipe(
      v.array(
        v.object({
          from: point,
          startFuel: v.pipe(finite, v.minValue(0), v.maxValue(TANK_MOST)),
          departure: seconds,
          end: point,
        }),
      ),
      v.minLength(1),
      v.maxLength(4),
    ),
  }),
  v.check((p) => !p.hardDock || (p.to.startsWith('fleet/') && p.slot === undefined && p.separation !== undefined)),
  v.check((p) =>
    p.legs.every(
      (leg, i) =>
        leg.from.elapsed <= leg.departure &&
        leg.departure < leg.end.elapsed &&
        (!i || leg.from.elapsed === p.legs[i - 1].end.elapsed),
    ),
  ),
);

const schema = v.pipe(
  v.object({
    version: v.literal(1),
    // The hull this flight is for. Without one it is Aurora's.
    hull: v.optional(v.pipe(v.string(), v.minLength(1), v.maxLength(32))),
    // What a game that rides on the flight keeps. It has its own version
    // and validation, as the battles have.
    extra: v.optional(v.unknown()),
    // Tactical records have their own version and validation. A damaged
    // checkpoint cannot invalidate the voyage or its inventory.
    battles: v.optional(v.unknown()),
    docks: v.optional(v.record(v.string(), v.picklist(berths))),
    mining: v.optional(miningSchema),
    // The original single-Petrel save has no shared hold.
    freight: v.optional(
      v.pipe(
        freightSchema,
        v.check((f) => !isTransfer(f.job?.order) && !f.route),
      ),
    ),
    fleet: v.optional(fleetSchema),
    jobs: v.optional(jobsSchema),
    // Bays and bunkers that do not read back are opened afresh, not the flight lost.
    industry: v.optional(v.fallback(v.nullable(industrySchema), null)),
    systems: v.optional(v.fallback(v.nullable(gridSchema), null)),
    // A story that does not read back is dropped. The flight goes on without it.
    story: v.optional(v.fallback(v.nullable(storySchema), null)),
    epoch: v.pipe(finite, v.minValue(2400000), v.maxValue(2600000)),
    atMs: v.pipe(finite, v.minValue(0)),
    elapsed: seconds,
    paused: v.boolean(),
    rate: v.picklist(shipRates),
    cinematic: v.optional(v.boolean()),
    orbit: v.optional(v.boolean()),
    refueled: v.boolean(),
    parkedFuel: v.optional(v.pipe(finite, v.minValue(0), v.maxValue(TANK_MOST))),
    // A ship that pays for her fuel takes on part of a tank at a berth.
    dockedFuel: v.optional(v.pipe(finite, v.minValue(0), v.maxValue(TANK_MOST))),
    // Forty interceptors or forty-eight Eagles, then the two Petrels.
    deckReserves: v.optional(
      v.pipe(
        v.array(v.pipe(finite, v.minValue(0), v.maxValue(5000))),
        v.check((tanks) => tanks.length === 42 || tanks.length === 50),
      ),
    ),
    escort: v.optional(
      v.object({
        state: v.object({ ...point.entries, impact: v.nullable(v.string()) }),
        deltaV: v.pipe(finite, v.minValue(0)),
        tank: v.optional(v.pipe(finite, v.minValue(1))),
      }),
    ),
    flight: v.optional(
      v.object({
        reference: site,
        waypoint: v.optional(v.custom<Waypoint>((w) => validWaypoint(w) && w.hull === 'aurora' && w.host === 'earth')),
        position: vector,
        velocity: vector,
        fuel: v.pipe(finite, v.minValue(0), v.maxValue(TANK_MOST)),
        startFuel: v.pipe(finite, v.minValue(0), v.maxValue(TANK_MOST)),
        attitude: v.tuple([finite, finite, finite, finite]),
        fromSlot: v.optional(v.nullable(v.pipe(finite, v.integer(), v.minValue(0), v.maxValue(7)))),
        impact: v.nullable(v.string()),
      }),
    ),
    course: v.nullable(transfer),
    passage: v.optional(passage),
    draft: v.nullable(v.object({ ...settings, call: v.optional(name) })),
    // The ship or station she goes on to once she has docked. Lost, she only docks.
    onward: v.optional(v.fallback(v.nullable(v.object({ world: site, to: name, name })), null)),
  }),
  v.check(
    (s) =>
      !(s.freight && s.fleet) &&
      (!s.fleet || account(s.fleet, s.mining ?? {}).balance >= 0) &&
      // The shuttles fly from a berth. She is at one only once she has docked.
      (!s.passage ||
        (s.passage.slot !== undefined && s.elapsed >= s.passage.legs.at(-1)!.end.elapsed) ||
        (!s.fleet?.shuttles.some(away) && (!s.freight || !away(s.freight)))) &&
      (!s.course ||
        s.elapsed >= s.course.arrival ||
        (!s.fleet?.shuttles.some(away) && (!s.freight || !away(s.freight)))),
  ),
  v.check((s) =>
    s.flight
      ? !s.course && !s.passage && !s.refueled && s.draft !== null && (s.paused || s.orbit === true)
      : s.passage
        ? !s.course &&
          s.elapsed >= s.passage.legs[0].from.elapsed &&
          (!s.refueled || (s.passage.slot !== undefined && s.elapsed >= s.passage.legs.at(-1)!.end.elapsed))
        : s.course
          ? s.draft === null &&
            s.elapsed >= s.course.wait[0].elapsed &&
            (s.orbit ? s.elapsed >= s.course.arrival : s.elapsed <= s.course.arrival) &&
            (!s.refueled || s.elapsed >= s.course.arrival)
          : (s.orbit || s.paused) && !s.refueled && s.draft !== null && s.draft.target !== 'earth',
  ),
);

export type ShipSave = v.InferOutput<typeof schema>;

export function parseShipSave(raw: string): ShipSave {
  return v.parse(schema, JSON.parse(raw));
}

// Most trips need just one waypoint. Keep the short pre-burn track for a
// delayed departure, never the dense integrated trajectory or body paths.
function pack(course: Course) {
  const { origin, target, drive, longCoast, startFuel, slot, departure, cutoff, brake, arrival, outbound, inbound } =
    course;
  const wait = course.samples.filter((p) => p.elapsed <= departure);
  return {
    origin,
    target,
    drive,
    longCoast,
    startFuel,
    slot,
    departure,
    cutoff,
    brake,
    arrival,
    outbound,
    inbound,
    burns: course.burns,
    swing: course.flyby?.body,
    steered: course.steered ? true : undefined,
    delay: course.schedule?.delay,
    wait,
    portArcs: course.portArcs,
    approach: course.approach,
    lateral: course.ports ? true : undefined,
    mass: course.mass,
  };
}

const fix = ({ elapsed, position, velocity }: v.InferOutput<typeof point>) => ({ elapsed, position, velocity });
function packPassage(legs: Course[]) {
  const last = legs.at(-1)!;
  return {
    ...last.passage!,
    world: last.target,
    drive: last.drive,
    slot: last.intercept ? undefined : last.slot,
    separation: last.intercept?.separation,
    mass: last.mass,
    legs: legs.map((c) => ({
      from: fix(c.samples[0]),
      startFuel: c.startFuel,
      departure: c.departure,
      end: fix(c.samples.at(-1)!),
    })),
  };
}

export function saveShip(
  ship: FlightSimulation,
  settings: {
    target: string;
    drive: number;
    longCoast: boolean;
    planning?: boolean;
    call?: string;
    onward?: { world: string; to: string; name: string };
  },
  atMs: number,
  cinematic = false,
  mining?: Mining,
  systems?: Grid,
  fleet?: Fleet,
  jobs?: Jobs,
  docks?: DockAssignments,
  industry?: Industry,
  battles?: unknown,
  story?: Story | null,
  // Another ship than Aurora, and the game that rides on her flight.
  more?: { hull?: string; extra?: unknown },
) {
  const { target, drive, longCoast, call, onward } = settings;
  const { elapsed, rate, paused } = ship.clock;
  const legs = ship.route.map((leg) => leg.course);
  const passage = legs[0]?.passage ? packPassage(legs) : undefined;
  // The helm keeps its last destination through a passage. The world she
  // circles is none.
  const home = passage && target === passage.world;
  const draft = {
    target: home ? (target === 'earth' ? 'moon' : 'earth') : target,
    drive,
    longCoast,
    call: home ? undefined : call,
  };
  return JSON.stringify({
    version: 1,
    hull: more?.hull,
    extra: more?.extra,
    battles,
    docks,
    mining,
    systems,
    fleet,
    jobs,
    industry,
    story: story ?? undefined,
    epoch: ship.epoch,
    atMs,
    elapsed,
    rate,
    cinematic,
    orbit: ship.course
      ? elapsed > ship.course.arrival || (elapsed === ship.course.arrival && !paused)
      : !paused || settings.planning === false,
    paused,
    deckReserves: ship.deckReserves,
    escort: ship.escort && { ...ship.escort, tank: ESCORT_TANK },
    parkedFuel: ship.phase === 'parked' && (ship.fuel < ship.tank || (passage && ship.mass)) ? ship.fuel : undefined,
    dockedFuel: ship.mass && ship.phase === 'arrived' ? ship.fuel : undefined,
    flight: ship.freeFlight && {
      reference: ship.reference.id,
      waypoint: ship.freeFlight.waypoint,
      position: ship.state.position,
      velocity: ship.state.velocity,
      fuel: ship.fuel,
      startFuel: ship.freeFlight.startFuel,
      attitude: ship.attitude.orientation.toArray(),
      fromSlot: ship.freeFlight.fromSlot,
      impact: ship.state.impact,
    },
    refueled: ship.phase === 'arrived' && ship.fuel === ship.tank,
    course: passage ? null : ship.course && pack(ship.course),
    passage,
    draft: ship.course && !passage ? null : draft,
    onward,
  });
}

/** Stop on first arrival. An explicit restart follows the moving berth.
 * The same mapping drives background catch-up. */
/** With `rest` a clock left running at a berth stops there by itself.
 * `play` is how Auto divides a flight: linger on the maneuvers or not, or a step of the game's own. */
export function catchUpShip(ship: FlightSimulation, seconds: number, play: boolean | CourseStep = false, rest?: number) {
  const { clock, course } = ship;
  if (clock.paused || seconds <= 0) return;
  if (!course || clock.elapsed >= course.arrival) {
    const at = clock.elapsed + seconds * (clock.rate || 1);
    if (rest !== undefined && !ship.freeFlight && at >= rest) {
      clock.elapsed = Math.max(clock.elapsed, rest);
      clock.paused = true;
    } else clock.elapsed = at;
    ship.sync();
    return;
  }
  clock.elapsed = clock.rate
    ? Math.min(course.arrival, clock.elapsed + clock.rate * seconds)
    : typeof play === 'function'
      ? Math.min(course.arrival, clock.elapsed + play(course, clock.elapsed, seconds))
      : advanceCourse(course, clock.elapsed, shipStep(course, clock.elapsed, seconds, play));
  ship.sync();
  // A passage runs on: its next leg follows at once, and at its end she
  // keeps company or rides her berth round.
  clock.paused = clock.elapsed >= course.arrival && !course.passage;
}

/** `weighs` is what another ship than Aurora weighs now. A course she was
 * on is solved again from what she weighed when it was laid. */
export function restoreShip(save: ShipSave, nowMs: number, weighs?: () => MassProfile, rest?: (from: number) => number | undefined, step?: CourseStep, system = livingSol) {
  const ship = new FlightSimulation(system, 'earth', save.epoch);
  if (weighs) ship.weigh(weighs, true);
  const c = save.course;
  ship.clock.elapsed = save.elapsed;
  ship.clock.rate = save.rate;
  ship.clock.paused = save.paused;
  ship.deckReserves = save.deckReserves;
  if (save.escort) {
    const { state, deltaV, tank } = save.escort;
    ship.escort = { state, deltaV: escortReserve(deltaV, tank) };
  }
  if (save.flight) {
    const { position, velocity, impact, reference, fuel, attitude, fromSlot } = save.flight;
    ship.reference = ship.gravity.layout.nodes[ship.gravity.layout.indexOf(reference)].body;
    ship.attitude.orientation.fromArray(attitude).normalize();
    ship.setFlight(
      { position: [...position], velocity: [...velocity], elapsed: save.elapsed, impact },
      fuel,
      fromSlot,
      [0, 0, 0],
      save.flight.startFuel,
    );
    if (save.flight.waypoint) ship.flyLocal(save.flight.waypoint, fuel);
    catchUpShip(ship, (nowMs - save.atMs) / 1000);
    return ship;
  }
  const p = save.passage;
  if (p) {
    const body = ship.gravity.layout.indexOf(p.world);
    const solver = new Propagator(system, save.epoch);
    ship.route = p.legs.map((leg, i) => {
      // Every leg but the last ends on a hold, where she turns for the next.
      const holds = i < p.legs.length - 1 || p.slot === undefined;
      const course = passageCourse(
        solver,
        {
          to: p.to,
          name: p.name,
          hardDock: p.hardDock,
          body,
          start: { ...leg.from, impact: null },
          drive: p.drive,
          fuel: leg.startFuel,
          ...(p.mass ? { mass: p.mass } : {}),
          slot: holds ? undefined : p.slot,
          separation: i < p.legs.length - 1 ? 0 : p.separation,
        },
        leg.departure,
        { ...leg.end, impact: null },
      );
      if (typeof course === 'string') throw new Error('The saved passage no longer solves.');
      return { course, refuel: false };
    });
    ship.sync();
    if (save.refueled) ship.refuel();
    // Fleet and support-site deliveries can change the tank after arrival.
    if (save.parkedFuel !== undefined && ship.phase === 'parked') ship.restoreParkedFuel(save.parkedFuel);
    if (save.dockedFuel !== undefined && ship.phase === 'arrived') ship.restoreParkedFuel(save.dockedFuel);
    catchUpShip(ship, (nowMs - save.atMs) / 1000, save.cinematic, rest?.(save.elapsed));
    return ship;
  }
  if (!c) {
    if (save.parkedFuel !== undefined) ship.restoreParkedFuel(save.parkedFuel);
    ship.sync();
    catchUpShip(ship, (nowMs - save.atMs) / 1000, false, rest?.(save.elapsed));
    return ship;
  }
  const wait = c.wait.map((point) => ({ ...point, impact: null }));
  const order = {
    epoch: save.epoch,
    origin: c.origin,
    target: c.target,
    drive: c.drive,
    longCoast: c.longCoast,
    state: wait[0],
    delay: c.delay,
    fuel: c.startFuel,
    destinationSlot: c.slot,
    approach: c.approach,
    ...(c.mass ? { mass: c.mass } : {}),
  };
  const course = resumeTransfer(new Propagator(flightSystem(c), save.epoch), order, c, wait);
  ship.route = [{ course, refuel: false }];
  ship.clock.paused = save.paused || (!save.orbit && save.elapsed === course.arrival);
  // sync derives position, velocity, attitude, reference and fuel from the
  // same instant. Only an explicit post-arrival refill overrides the reserve.
  ship.sync();
  if (save.refueled) ship.refuel();
  if (save.dockedFuel !== undefined && ship.phase === 'arrived') ship.restoreParkedFuel(save.dockedFuel);
  catchUpShip(ship, (nowMs - save.atMs) / 1000, step ?? save.cinematic, rest?.(save.elapsed));
  return ship;
}
