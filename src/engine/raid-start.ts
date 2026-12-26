import type { Vec3 } from '../lib/astro/kepler';
import type { State } from '../lib/flight/propagator';
import { FIGHTER_RANGE } from '../lib/flight/ranges';
import { shadowed } from '../lib/flight/sight';
import { covers, dayOf, siteFix, sitesOn } from './ground-sites';
import type { Habit } from './raid-command';
import type { OrbitField } from './orbit-field';

// Where a raid comes from. Every start is a real orbit or pass about the
// world the fight is at, and no ship already there is moved to make room.
export type RaidStart = 'Inbound' | 'Flyby' | 'High orbit' | 'Low orbit' | 'Far side' | 'Close pass' | 'Scramble' | 'Pursuit';
export const raidStarts: { start: RaidStart; note: string }[] = [
  { start: 'Inbound', note: 'From 95,000 km out on a pass close by' },
  { start: 'Pursuit', note: 'Closing from astern on alternate quarters' },
  { start: 'Flyby', note: 'Fast past the world, one chance to shoot' },
  { start: 'High orbit', note: 'Above you, with the slower orbit' },
  { start: 'Low orbit', note: 'Below you, gaining on every turn' },
  { start: 'Far side', note: 'On your own orbit, behind the world' },
  { start: 'Scramble', note: 'Already inside fighter gun range, escorts deployed' },
];
export const raidFrom = 95_000;
const closePass = 6000;

type Motion = Pick<State, 'position' | 'velocity'>;
const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const minus = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const size = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3) => a.map((x) => x / Math.max(1e-12, size(a))) as Vec3;
const cross = (a: Vec3, b: Vec3): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
// Repeatable throws of the dice, so that a seed always gives the same raid.
export const chance = (seed: number, n: number) => {
  const x = Math.sin(seed * 12.9898 + n * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

interface World {
  position: Vec3;
  velocity: Vec3;
  radius: number;
  mu: number;
}
/** Share of an approach that the world hides from the ship, and the share in
 * which a radar on the ground has the raid. It goes by straight lines and a
 * round orbit, which is good enough to choose between two directions. */
export function approach(
  ship: Motion,
  world: World,
  from: Vec3,
  speed: number,
  watched: (at: Vec3, seconds: number) => boolean = () => false,
) {
  const r = minus(ship.position, world.position);
  const v = minus(ship.velocity, world.velocity);
  const radius = size(r);
  const normal = unit(cross(r, v));
  const x = unit(r);
  const y = cross(normal, x);
  const rate = Math.sqrt(world.mu / radius ** 3);
  const start = minus(from, world.position);
  const seconds = size(minus(start, r)) / speed;
  const place = (t: number) => add(x.map((n) => n * radius * Math.cos(rate * t)) as Vec3, y, radius * Math.sin(rate * t));
  const end = place(seconds);
  let hidden = 0;
  let seen = 0;
  const samples = 60;
  for (let i = 0; i < samples; i++) {
    const f = i / samples;
    const at = add(start, minus(end, start), f);
    if (shadowed(place(seconds * f), at, world.radius)) hidden++;
    if (watched(at, seconds * f)) seen++;
  }
  return { hidden: hidden / samples, seen: seen / samples };
}

/** Where the lead raider is as the raid is first possible to see. A raid that
 * starts in orbit has its velocity with it. One that comes in has still to
 * be aimed, which takes the planner far longer than choosing the way. */
export function raidEntry(space: OrbitField, ship: State, start: RaidStart, seed: number, habit: Habit, slot = 0) {
  const host = space.hostOf(ship.position);
  const body = host ? space.world(host, ship.elapsed) : undefined;
  const world: World | undefined = body && { ...body, radius: space.sightRadius(host!) };
  const r = world ? minus(ship.position, world.position) : ([1, 0, 0] as Vec3);
  const v = world ? minus(ship.velocity, world.velocity) : ([0, 1, 0] as Vec3);
  const x = unit(r);
  const normal = unit(cross(r, v));
  const y = cross(normal, x);
  const way = (turn: number, lift: number) =>
    add(
      add(x.map((n) => n * Math.cos(turn) * Math.cos(lift)) as Vec3, y, Math.sin(turn) * Math.cos(lift)),
      normal,
      Math.sin(lift),
    );
  const angle = (n: number) => 2 * Math.PI * chance(seed, n);
  if (start === 'Pursuit') {
    // Match the world's drift. Stagger ships along the local flight path
    // and leave a passing lane on each side of the flagship.
    const course = world ? v : ship.velocity;
    const forward: Vec3 = size(course) > 1e-8 ? unit(course) : [0, 1, 0];
    const up: Vec3 = Math.abs(forward[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    const side = unit(cross(forward, world && size(normal) > 0.9 ? normal : up));
    const trail = 3000 + 500 * chance(seed, 1) + 1100 * slot;
    const beam = (slot % 2 ? -1 : 1) * (480 + 120 * slot);
    return {
      from: add(add(ship.position, forward, -trail), side, beam),
      velocity: add(ship.velocity, forward, 2.4 + 0.4 * slot),
    };
  }
  if (start === 'Scramble') {
    // The lead crosses our bow from above the local horizon. Share the
    // orbital velocity so the fighters have time to fight on this pass.
    const side = unit(add(y, normal, Math.sin(angle(1))));
    const out = add(x, side, chance(seed, 1) < 0.5 ? -2 : 2);
    return {
      from: add(ship.position, unit(out), 0.8 * FIGHTER_RANGE),
      velocity: add(ship.velocity, x, -0.65),
    };
  }
  if (world && (start === 'High orbit' || start === 'Low orbit' || start === 'Far side')) {
    const radius =
      start === 'Far side' ? size(r) : start === 'High orbit' ? 2.4 * size(r) : Math.max(world.radius + 700, 0.6 * size(r));
    // Anywhere within twenty degrees of straight across is out of sight.
    const turn = Math.PI * (start === 'Far side' ? 0.89 + 0.22 * chance(seed, 1) : 0.6 + 0.8 * chance(seed, 1));
    const out = way(turn, 0);
    const along = way(turn + Math.PI / 2, 0);
    const speed = Math.sqrt(world.mu / radius);
    return { from: add(world.position, out, radius), velocity: add(world.velocity, along, speed) };
  }
  const near = start === 'Close pass';
  const fast = start === 'Flyby';
  const distance = near ? closePass : raidFrom;
  const speed = near ? 9 : fast ? 20 : 12;
  // A crew that knows its trade comes in with the world between. One on a
  // set plan comes the way the plan says.
  const tries = near || habit === 'exercise' || !world ? 1 : habit === 'pirate' ? 12 : 3;
  // Where the radars stand is no secret, and nor is the hour.
  const fixes = new Map<number, Vec3[]>();
  const watched = (at: Vec3, seconds: number) => {
    const slot = Math.round(seconds / 300);
    let sites = fixes.get(slot);
    if (!sites) {
      const earth = host === 'moon' ? space.between('moon', 'earth') : undefined;
      const day = dayOf(space.epoch, ship.elapsed + slot * 300);
      fixes.set(slot, (sites = sitesOn(host).map((s) => siteFix(s, body!.body, day, earth).at)));
    }
    return sites.some((s) => covers(s, at));
  };
  let best: { from: Vec3; score: number } | undefined;
  for (let i = 0; i < tries * 4 && (!best || i < tries); i++) {
    const out = way(near ? 0.5 + angle(1) / 8 : angle(3 + 2 * i), 0.5 * (chance(seed, 4 + 2 * i) - 0.5));
    const from = add(ship.position, out, distance);
    if (world && shadowed(minus(from, world.position), r, world.radius) && near) continue;
    const { hidden, seen } = world && tries > 1 ? approach(ship, world, from, speed, watched) : { hidden: 0, seen: 0 };
    const score = hidden - 0.5 * seen;
    if (!best || score > best.score) best = { from, score };
  }
  return { from: best!.from, world, near, fast, speed };
}

/** The lead raider's inertial state at that moment. */
export function raidState(space: OrbitField, ship: State, start: RaidStart, seed: number, habit: Habit, slot = 0): Motion {
  const entry = raidEntry(space, ship, start, seed, habit, slot);
  const { from } = entry;
  if (entry.velocity) return { position: from, velocity: entry.velocity };
  const { world, near, fast, speed } = entry;
  // Pass to one side of the ship and not through her.
  const line = unit(minus(ship.position, from));
  const side = unit(cross(line, Math.abs(line[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1]));
  const wide = near ? 700 : fast ? 5000 : 2200;
  const drift = world ? world.velocity : ship.velocity;
  // Aim at where she will be. Two ships already under one sky at close
  // quarters share the ship's own motion instead of the world's.
  const own = near ? ship.velocity : drift;
  const shot = space.planner.aim(
    { ...ship, position: from, velocity: own },
    { ...ship, position: add(ship.position, side, wide) },
    speed,
    40_000,
    near ? 20 : 60,
  );
  return { position: from, velocity: shot?.velocity ?? add(own, line, speed) };
}
