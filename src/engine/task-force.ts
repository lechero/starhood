import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { norm, type Course } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { formations, type FormationId, type Station } from '../lib/story/formations';
import { claimIds } from '../lib/story/script';
import type { Place, Story } from '../lib/story/state';
import { runShare } from '../lib/vessel/traffic';
import { formationFlight } from './transit-formation';
import { squadrons, type Capital } from './capital-table';

// Where the ships of the story's task force are. A ship that has joined
// Aurora leaves the orbit the table gives her: she runs to her station, keeps
// it wherever Aurora goes, or holds a post of her own round Ceres. The charts,
// the view from the ship and the pickers all place her from here.

export interface TaskShip {
  unit: string;
  station: Station;
  duty: Place;
  leg?: { from: Place; at: number; due: number };
}
export interface TaskForce {
  formation: FormationId;
  // The world Aurora is reckoned from, and where she is and how she moves.
  world: string;
  flag: { position: Vec3; velocity: Vec3 };
  ships: TaskShip[];
  flight?: ReturnType<typeof formationFlight>;
}
type Ring = {
  host: { id: string };
  position: Vec3;
  velocity: Vec3;
  period: number;
  slots: Vec3[];
};

const POSTED = 'ceres';
export function taskForce(
  story: Pick<Story, 'formation' | 'ships'> | null | undefined,
  world: string,
  flag: TaskForce['flag'] & { elapsed?: number },
  course?: Course | null,
): TaskForce | undefined {
  if (!story?.ships.length) return;
  return {
    formation: story.formation,
    flight: course && flag.elapsed !== undefined ? formationFlight(course, flag.elapsed) : undefined,
    world,
    flag: { position: flag.position, velocity: flag.velocity },
    ships: story.ships.map(({ id, station, duty, leg }) => ({ unit: id, station, duty, leg })),
  };
}
export const taskShip = (force: TaskForce | undefined, ship: Pick<Capital, 'unit'>) =>
  ship.unit ? force?.ships.find((item) => item.unit === ship.unit) : undefined;
/** Whether she sails with Aurora: on station, or on her way to it. */
export const sailsWith = (force: TaskForce | undefined, ship: Pick<Capital, 'unit'>) =>
  taskShip(force, ship)?.duty.kind === 'form';

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

// The world a ship is drawn at. One that is out on an operation is off the charts.
const worldOf = (force: TaskForce, { duty, leg }: TaskShip) =>
  duty.kind === 'form'
    ? force.world
    : duty.kind === 'moon'
      ? 'moon'
      : duty.kind === 'away' && !leg
        ? undefined
        : POSTED;
export function worldFor(force: TaskForce | undefined, ship: Capital) {
  const task = taskShip(force, ship);
  return task ? worldOf(force!, task) : ship.id;
}

// Posts round Ceres, in the ring's own radii: low over a claim, wide on the
// approaches, and the edge of the chart for a ship going out or coming in.
function post(place: Place, ship: Capital, world: string): { orbit: number; phase: number } | undefined {
  if (place.kind === 'moon') return world === 'moon' ? { orbit: ship.orbit, phase: ship.phase } : undefined;
  if (world !== POSTED) return;
  if (place.kind === 'guard')
    return { orbit: 0.68, phase: 0.5 + (claimIds.indexOf(place.claim) * TAU) / claimIds.length };
  if (place.kind === 'patrol') return { orbit: 1.7, phase: ship.phase };
  return place.kind === 'away' ? { orbit: 4.5, phase: ship.phase + 1 } : undefined;
}

/** The ships of the force that belong on the chart of a world, on the orbits they keep there. */
export function forceAt(force: TaskForce, world: string): Capital[] {
  return force.ships.flatMap((task) => {
    const ship = squadrons.find((item) => item.unit === task.unit);
    if (!ship || worldOf(force, task) !== world) return [];
    return [{ ...ship, ...post(task.duty, ship, world), id: world }];
  });
}

/** Aurora's own axes as the charts know them: ahead on her track, to port, and above. */
function axes(way: Vec3): [Vec3, Vec3, Vec3] {
  const speed = norm(way);
  const fore: Vec3 = speed > 1e-9 ? scale(way, 1 / speed) : [1, 0, 0];
  const pole: Vec3 = Math.abs(fore[2]) < 0.99 ? [0, 0, 1] : [0, 1, 0];
  const port = cross(pole, fore);
  const left = scale(port, 1 / norm(port));
  return [fore, left, cross(fore, left)];
}

const arc = (a: number) => a - TAU * Math.round(a / TAU);
// Round a world and not through it: a run keeps to the plane of the ring and
// moves its distance, its bearing and its height together.
function swing(ring: Ring, from: Vec3, to: Vec3, share: number): Vec3 {
  const x = scale(ring.slots[0], 1 / norm(ring.slots[0]));
  const y = scale(ring.slots[2], 1 / norm(ring.slots[2]));
  const z = cross(x, y);
  const polar = (p: Vec3) => ({
    r: Math.hypot(dot(p, x), dot(p, y)),
    a: Math.atan2(dot(p, y), dot(p, x)),
    h: dot(p, z),
  });
  const a = polar(from);
  const b = polar(to);
  const mix = (m: number, n: number) => m + (n - m) * share;
  const r = mix(a.r, b.r);
  const angle = a.a + arc(b.a - a.a) * share;
  return add(add(scale(x, r * Math.cos(angle)), scale(y, r * Math.sin(angle))), scale(z, mix(a.h, b.h)));
}

const ASTERN_KM = 400;
/** Where a ship of the force is from the middle of a ring, unless she simply keeps an orbit of it. */
export function forceFix(force: TaskForce | undefined, ship: Capital, ring: Ring, elapsed: number) {
  const task = taskShip(force, ship);
  if (!force || !task) return;
  const { duty, leg } = task;
  if (duty.kind !== 'form' && !leg) return;
  const world = ring.host.id;
  const way = subtract(force.flag.velocity, ring.velocity);
  const at = subtract(force.flag.position, ring.position);
  const [fore, port, up] = axes(way);
  const [x, y, z] = formations[force.formation].posts[task.station];
  const flight = force.flight?.(task.station, [x, y, z]);
  const berth = add(at, scale(flight?.offset ?? add(add(scale(fore, x), scale(port, y)), scale(up, z)), 0.001));
  const turn = (period: number) => (TAU * (elapsed % period)) / period;
  const spot = (place: Place): Vec3 | undefined => {
    if (place.kind === 'form') return force.world === world ? berth : undefined;
    // The table is read again for the Moon, whose orbit a posted ship has given up.
    const home = squadrons.find((item) => item.unit === ship.unit) ?? ship;
    const kept = post(place, home, world);
    if (!kept) return;
    const theta = kept.phase + turn(ring.period * kept.orbit ** 1.5) - turn(ring.period);
    return ring.slots[0].map((v, i) => kept.orbit * (v * Math.cos(theta) + ring.slots[2][i] * Math.sin(theta))) as Vec3;
  };
  const to = spot(duty);
  if (!to) return;
  const share = leg ? runShare((elapsed - leg.at) / Math.max(1, leg.due - leg.at), 0.35) : 1;
  // Aurora has left the world the ship set out from: she comes up from astern.
  const from = leg && (spot(leg.from) ?? add(to, scale(fore, -ASTERN_KM)));
  return {
    offset: from && share < 1 ? swing(ring, from, to, share) : to,
    tangent: scale(way, ring.period / TAU),
    attitude: duty.kind === 'form' && !leg ? flight?.pose : undefined,
    period: ring.period,
    live: true,
    orbit: undefined,
  };
}

// Inside this range a ship coming to her station is drawn on her way in.
const IN_SIGHT_KM = 60;
/** The ships close about Aurora, each where she keeps station in metres on Aurora's own axes. */
export function formationInSight(force: TaskForce | undefined, elapsed: number) {
  if (!force) return [];
  return force.ships.flatMap(({ unit, station, duty, leg }) => {
    const ship = squadrons.find((item) => item.unit === unit);
    if (!ship || duty.kind !== 'form') return [];
    const post = formations[force.formation].posts[station];
    const left = leg ? 1 - runShare((elapsed - leg.at) / Math.max(1, leg.due - leg.at), 0.35) : 0;
    // The last of the run is flown up from astern, however she came round.
    const astern = left * ASTERN_KM;
    if (astern > IN_SIGHT_KM) return [];
    const local: Vec3 = [post[0] - astern * 1000, post[1], post[2]];
    return [{ ship, station, post: local, flight: force.flight?.(station, local) }];
  });
}
