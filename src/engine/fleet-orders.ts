import {
  crossing,
  press,
  priorities,
  pursue,
  shareOut,
  spareOf,
  stationDistance,
  stationOrders,
  stationPhases,
  type Guard,
  type Station,
} from './fighter-command';
import { homeCost } from './admiral-deck';
import { railState, releaseTime } from './aurora/catapult';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { craftDrive, gravity } from './aurora/flight-physics';
import { closeWork, nextEdge, standOff, thrustAt, type Course } from './battle-course';
import { formationGoals, type GridFormation } from './grid-formation';
import type { OrbitField } from './orbit-field';
import { exitCost } from './raid-command';
import { FIGHTER_RANGE, flagshipDrive, SORTIE_RANGE } from '../lib/flight/ranges';
import type { Unit, VesselBattle } from './vessel-battle';

import type { ReconKind } from './battle-recon';
export const combatant = (u: Unit) => !!u.recon || u.kind === 'Ship' || u.kind === 'Fighter' || u.kind === 'Shuttle';
export const canCommand = (u: Unit) => u.friendly && u.hp > 0 && combatant(u);
// Returning craft stay on the plot for inspection, but cannot take a new order.
export const canJoinOrder = (game: VesselBattle, u: Unit) => canCommand(u) && !game.deck?.returning(u);
export const fleetProfiles = {
  shuttle: { g: craftDrive.petrels.g, speed: 120, standOff: 0 },
  flagship: { g: flagshipDrive.g, speed: 210, standOff: 6500 },
  frigate: { g: 0.95, speed: 260, standOff: 4400 },
  fighter: { g: craftDrive.eagles.g, speed: 380, standOff: 850 },
};
export function profile(unit: Unit) {
  if (unit.driveG !== undefined) return { ...fleetProfiles.frigate, g: unit.driveG };
  if (unit.kind === 'Shuttle') return fleetProfiles.shuttle;
  return unit.kind === 'Fighter'
    ? fleetProfiles.fighter
    : unit.model === 'aurora'
      ? fleetProfiles.flagship
      : fleetProfiles.frigate;
}

export interface CommandInput {
  armed?: 'Move' | 'Attack';
  reconOrder?: ReconKind | 'Patrol';
  select: (ids: number[], additive?: boolean) => void;
  issue: (order: Instruction) => void;
  /** Courses that have been priced and not given yet, by the ship. */
  draft?: { id: number; name?: string; course: Course }[];
  /** Say what an order costs before it is given, and how to give it. */
  ask?: (order: Instruction, how: 'Click' | 'Tap again') => void;
}
/** Whether a click came from a finger, which cannot rest on a button to read
 * its price first. Older browsers send plain clicks without saying. */
export const byTouch = (event: MouseEvent) =>
  ('pointerType' in event && event.pointerType === 'touch') ||
  // WebKit can synthesize a mouse click for a tap on a canvas.
  (typeof matchMedia === 'function' && matchMedia('(hover: none) and (pointer: coarse)').matches);
export type Formation = 'Screen' | 'Line';
/** Quick, whatever it costs, or gently on the Δv. */
export type Pace = 'Easy' | 'Hard';
export type Instruction =
  | Guard
  // A place over a world. With `beside` it is one that coasts with the
  // flagship, as the Local grid counts it. A layout spaces the ships itself.
  | { kind: 'Move'; point: Vec3; deploy?: ReconKind; patrol?: boolean; beside?: boolean; layout?: GridFormation }
  // With `among` the fighters share these hostiles out, and go on to the next
  // one when theirs is down. The target is the one the order is named after.
  | { kind: 'Attack'; target: number; among?: readonly number[]; deploy?: ReconKind }
  | { kind: 'Coast' | 'Auto' | 'Hold' | 'Break off' | 'Form up' };
type Plan = { lane?: number; start: number; duration: number; origin: Vec3; first: Vec3; mid: Vec3; dv: number };
// A place in free fall that close work is flown against. It coasts with the
// ships, so a formation keeps its shape on any orbit.
type Frame = { position: Vec3; velocity: Vec3 };
export type Task =
  | Station
  // Craft sent together from the catapults share a rally number, so that they
  // still arrive together after the last of them is out.
  | { kind: 'Move'; goal: Vec3; plan?: Plan; frame: Frame; rally?: number }
  | { kind: 'Attack'; target: number; among?: number[]; offset: Vec3; planned: number }
  | { kind: 'Coast' | 'Hold' | 'Break off' | 'Form up' };
type CloseMove = Extract<Task, { kind: 'Move' }> & { plan: Plan };
/** What an order costs one ship, before it is given. */
export interface OrderQuote {
  id: number;
  name: string;
  /** Why she cannot do it. */
  reason?: string;
  seconds?: number;
  /** m/s spent, left in the tank, needed to leave this world, and left against the goal. */
  dv?: number;
  left?: number;
  exit?: number;
  closing?: number;
  course?: Course;
}
interface Drawn extends OrderQuote {
  unit: Unit;
  task?: Task;
}

const arrival = (plan: Plan) => plan.start + plan.duration;
/** Whether two guard orders hold the same place. */
const samePost = (a: { post?: Vec3 }, b: object) => {
  const other = (b as { post?: Vec3 }).post;
  return a.post === other || !!(a.post && other && Math.hypot(...subtract(a.post, other)) < 1000);
};
const isClose = (task?: Task): task is CloseMove => task?.kind === 'Move' && !!task.plan;
const launching = (u: Unit) => u.deck?.launching ?? (u.lane !== undefined && u.age + 1e-8 < u.ignition);
const rangeOf = (a: { position: Vec3 }, b: { position: Vec3 }) => Math.hypot(...subtract(a.position, b.position));
const scale = (v: Vec3, n: number): Vec3 => [v[0] * n, v[1] * n, v[2] * n];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// Two constant-acceleration legs with equal duration. Solve the midpoint
// velocity from displacement and the current drift. The final velocity is
// zero in the encounter frame. Both burns must fit the actual drive.
export function planMove(ship: Unit, goal: Vec3, now: number, earliest = 0, frame?: Frame): Plan {
  const u = frame
    ? { ...ship, position: subtract(ship.position, frame.position), velocity: subtract(ship.velocity, frame.velocity) }
    : ship;
  const wait = u.age + 1e-8 < u.ignition ? u.ignition - u.age : 0;
  let first: Vec3 = [...u.velocity];
  let origin = add(u.position, scale(first, wait));
  if (wait > 0 && u.lane !== undefined) {
    const current = railState(-1, !!u.lane, u.age);
    const release = railState(-1, !!u.lane, u.ignition);
    const drift = subtract(first, current.velocity);
    origin = add(add(subtract(u.position, current.position), scale(drift, wait)), release.position);
    first = add(drift, release.velocity);
  }
  const distance = subtract(goal, origin);
  const { g, speed } = profile(u);
  const peak = Math.max(speed, Math.hypot(...first));
  const midpoint = (t: number) => subtract(scale(distance, 2 / t), scale(first, 0.5));
  const possible = (t: number) => {
    const mid = midpoint(t);
    const burn = (g * gravity * t) / 2;
    return Math.hypot(...mid) <= Math.min(burn, peak) && Math.hypot(...subtract(mid, first)) <= burn;
  };
  let low = 0,
    high = 1;
  while (!possible(high) && high < 1e5) high *= 2;
  for (let i = 0; i < 20; i++) {
    const t = (high + low) / 2;
    if (possible(t)) high = t;
    else low = t;
  }
  const start = now + wait;
  const duration = Math.max(1, Math.ceil(high * 30) / 30, earliest - start);
  const mid = midpoint(duration);
  return {
    lane: wait > 0 ? u.lane : undefined,
    start,
    duration,
    origin,
    first,
    mid,
    dv: Math.hypot(...subtract(mid, first)) + Math.hypot(...mid),
  };
}

// Integrate the same two velocity ramps for the plotted path. Show the
// initial unpowered launch interval too, before the first burn is possible.
export function plannedPosition(plan: Plan, time: number) {
  const { start, duration, origin, first, mid } = plan;
  const half = duration / 2;
  const t = Math.min(duration, time - start);
  if (t <= 0 && plan.lane !== undefined) {
    const stroke = railState(-1, !!plan.lane, releaseTime + t);
    const release = railState(-1, !!plan.lane, releaseTime);
    return add(add(origin, subtract(stroke.position, release.position)), scale(subtract(first, release.velocity), t));
  }
  if (t <= 0) return add(origin, scale(first, t));
  const burn = Math.min(t, half);
  const brake = t - burn;
  const gain = (burn * burn) / duration;
  return add(origin, add(scale(first, burn - gain), scale(mid, gain + brake - (brake * brake) / duration)));
}

// The longest hull anchors the order. The screen places the wing ahead
// on separated flanks. A line forms abeam with one common arrival time.
function offsets(members: Unit[], point: Vec3, formation: Formation, target?: Unit) {
  const axis = subtract(point, members[0].position);
  const yaw = Math.atan2(axis[1], axis[0]);
  const c = Math.cos(yaw),
    s = Math.sin(yaw);
  const hasShip = members.some((u) => u.kind === 'Ship');
  const mixed = hasShip || members.some((u) => u.kind === 'Shuttle');
  const lineSlots = new Set<number>();
  const wingSlots = new Set<number>();
  return members.map((u, i) => {
    const fighter = u.kind === 'Fighter';
    const screen = fighter && mixed && formation === 'Screen';
    const wing = fighter && (screen || !!target);
    const taken = wing ? wingSlots : lineSlots;
    // Fill each pair from the nearer side of the course. On a reversal
    // the escort should not have to cross the carrier to find its slot.
    const delta = subtract(u.position, members[0].position);
    const side = c * delta[1] - s * delta[0] >= 0 ? 1 : -1;
    let slot = 0;
    if (i > 0 || wing) {
      slot = side * (1 + Math.floor(taken.size / 2));
      if (taken.has(slot)) slot = -slot;
      taken.add(slot);
    }
    const rear = u.kind === 'Shuttle' && hasShip && formation === 'Screen';
    // Keep an approach outside the hull even for a 20 km platform.
    const ahead = target ? -Math.max(profile(u).standOff, target.length * 0.6) : screen ? 1450 : rear ? -1150 : 0;
    const spread = slot * (wing ? (target ? 210 : 520) : u.deployment ? 4800 : hasShip ? 1550 : 300);
    return [c * ahead - s * spread, s * ahead + c * spread, Math.sign(slot) * (fighter ? 100 : 240)] as Vec3;
  });
}

// Brake into a station or match a moving target's velocity at standoff.
// All velocity requests still go through the shared finite-impulse integrator.
function approach(unit: Unit, goal: Vec3, drift: Vec3, step = 0): Vec3 {
  const dp = subtract(goal, unit.position);
  const distance = Math.hypot(...dp);
  const { speed, g } = profile(unit);
  const closing = Math.min(speed, Math.sqrt(1.5 * g * gravity * distance), distance * Math.min(0.8, 0.5 / Math.max(step, 1e-9)));
  return distance < 0.05 ? drift : add(drift, scale(dp, closing / distance));
}

export const escortOffset: Vec3 = [2050, 1920, 430];
/** Where each ship of a formation keeps from the flagship, in metres: Vigil
 * first, then the task force. */
export const posts: Vec3[] = [
  escortOffset,
  [-8900, -2700, 320],
  [-9700, 1950, -360],
  [-3200, -7400, -540],
  [-3900, 7600, 520],
];
const placeOf = (unit: Pick<Unit, 'post' | 'place'>) => unit.place ?? posts[unit.post ?? 0];
// Farther than this from her station an escort corrects it, in metres.
const slack = 600;
// Seconds between two looks at a course that chases somebody.
const replan = 900;
// A squadron that would be under way longer than this is being wasted.
const longestLocal = 2400;
/** Δv the gentle pace will spend on one order, in m/s. */
const gentle = 8000;

export class FleetOrders {
  readonly selected = new Set<number>();
  readonly tasks = new Map<number, Task>();
  warning = '';
  formation: Formation = 'Screen';
  pace: Pace = 'Easy';
  private formed = -1e9;
  constructor(
    private game: VesselBattle,
    private field: OrbitField,
  ) {
    this.selected.add(game.flag.id);
  }

  get members() {
    return this.game.units
      .filter((u) => this.selected.has(u.id) && canCommand(u))
      .sort((a, b) => (this.game.intercept ? a.id - b.id : b.length - a.length || a.id - b.id));
  }

  select(ids: number[], additive = false) {
    this.warning = '';
    if (!additive) this.selected.clear();
    for (const id of ids) {
      const u = this.game.get(id);
      if (!u || !canCommand(u)) continue;
      if (additive && this.selected.has(id)) this.selected.delete(id);
      else this.selected.add(id);
    }
  }

  /** Whether a fighter's mission leaves her free to shoot at rounds. */
  screens(unit: Unit) {
    const task = this.tasks.get(unit.id);
    return !task || !('priority' in task) || task.priority === 'Any' || task.priority === 'Ordnance';
  }

  // The places close work is flown against fall with the ships.
  get frames(): Frame[] {
    return [...this.tasks.values()].flatMap((task) => (task.kind === 'Move' ? [task.frame] : []));
  }

  /** A move on the Local grid as it would be flown: each ship's place, the
   * way there, and what the dearest of them pays. The order that follows is
   * drawn up by the same rules. */
  previewMove(point: Vec3, layout?: GridFormation) {
    const drawn = this.draw({ kind: 'Move', point, layout, beside: true });
    const none = { goals: [], paths: [], seconds: 0, dv: 0 } as {
      goals: Vec3[];
      paths: Vec3[][];
      seconds: number;
      dv: number;
      error?: string;
    };
    if (typeof drawn === 'string') return { ...none, error: drawn };
    const bad = drawn.find((d) => d.reason);
    if (bad) return { ...none, error: this.excuse(bad) };
    const moves = drawn.map(({ unit, course, task }) => ({ unit, course, task: task as Extract<Task, { kind: 'Move' }> }));
    return {
      goals: moves.map(({ task }) => add(task.goal, task.frame.position)),
      paths: moves.map(({ unit, course, task }) => this.way(unit, course, task)),
      seconds: Math.max(...drawn.map((d) => d.seconds ?? 0)),
      dv: Math.max(...drawn.map((d) => d.dv ?? 0)),
      error: undefined,
    };
  }
  // The way there against the frame the grid coasts in.
  private way(unit: Unit, course: Course | undefined, { plan, frame }: Extract<Task, { kind: 'Move' }>): Vec3[] {
    const { game } = this;
    const steps = 24;
    if (plan)
      return Array.from({ length: steps + 1 }, (_, i) =>
        add(frame.position, plannedPosition(plan, plan.start + (plan.duration * i) / steps)),
      );
    const span = course!.arrive - game.time;
    const track = (mover: Parameters<typeof game.nav.ahead>[0]) =>
      Array.from({ length: steps + 1 }, (_, i) => game.nav.ahead(mover, (span * i) / steps).position);
    const still = track(frame);
    return track({ position: unit.position, velocity: unit.velocity, course }).map((p, i) =>
      add(frame.position, game.space.thrustIn(subtract(p, still[i]))),
    );
  }

  /** What an order would take, ship by ship. Nothing is changed by asking. */
  private draw(order: Instruction, members = this.members): Drawn[] | string {
    const { game } = this;
    if (game.result) return 'The fight is over';
    if (order.kind === 'Attack' && !game.fighting) return 'No hostiles in range';
    if (!members.length) return 'Select allied units';
    if (members.some((u) => game.deck?.returning(u))) return 'Deselect returning craft before giving orders';
    if (order.kind === 'Attack' && members.some((u) => u.kind === 'Shuttle'))
      return 'Petrels are unarmed. Select ships or fighters to attack.';
    const target = 'target' in order ? game.get(order.target) : undefined;
    if (order.kind === 'Attack') {
      if (!target?.hp || target.friendly || !game.tracks.known(target)) return 'Choose a hostile contact';
      if (!combatant(target) && members.some((u) => u.kind !== 'Fighter')) return 'Select only fighters to intercept a round';
      if (target.kind === 'Slug') return 'Nothing stops a slug';
    }
    if (order.kind === 'Patrol' || order.kind === 'Defend') {
      if (!game.fighting || members.some((u) => u.kind !== 'Fighter')) return 'Select fighters in battle';
      if (!target || !canCommand(target) || members.includes(target)) return 'Choose another allied unit';
      if (!priorities.includes(order.priority)) return 'Choose a threat class';
      if (order.post && !order.post.every(Number.isFinite)) return 'Choose a point on the map';
    }
    const fix = target && game.tracks.estimate(target);
    const point = order.kind === 'Move' ? order.point : fix?.position;
    if (point && !point.every(Number.isFinite)) return 'Choose a point on the map';
    let slots = point ? offsets(members, point, this.formation, order.kind === 'Attack' ? target : undefined) : [];
    if (order.kind === 'Move' && order.layout) {
      const goals = formationGoals(members.map((u) => u.position), order.point, order.layout);
      if (typeof goals === 'string') return goals;
      if (members.length > 1 && order.layout.spacing < Math.max(...members.map((u) => u.length)))
        return 'Increase spacing to clear the largest hull';
      slots = goals.map((goal) => subtract(goal, order.point));
    }
    const frame: Frame = { position: [...game.flag.position], velocity: [...game.flag.velocity] };
    // Flights sent one after another to the same hull share one ring.
    const others = [...this.tasks].flatMap(([id, t]) =>
      'phase' in t &&
      t.kind === order.kind &&
      t.target === target?.id &&
      samePost(t, order) &&
      !members.some((u) => u.id === id)
        ? [t.phase]
        : [],
    );
    const phases = stationPhases(others, members.length);
    const group = order.kind === 'Attack' && target ? this.sharers(order, target, members) : [];
    const shares = group.length > 1 ? shareOut(members, group, this.after(members)) : undefined;
    const drawn = members.map((unit, i): Drawn => {
      const base = { unit, id: unit.id, name: unit.name };
      if (order.kind === 'Move') return this.drawMove({ ...base }, add(order.point, slots[i]), frame, order.beside);
      if (target && fix) {
        if (order.kind === 'Attack') {
          const own = shares?.[i].unit ?? target;
          const row = this.drawAttack({ ...base }, own, own === target ? fix : game.tracks.estimate(own), slots[i], i);
          if (shares && row.task?.kind === 'Attack') row.task.among = group.map((h) => h.id);
          return row;
        }
        if (order.kind === 'Patrol' || order.kind === 'Defend') {
          const off = order.post
            ? Math.hypot(...subtract(add(target.position, order.post), unit.position))
            : rangeOf(unit, target) - stationDistance[order.kind];
          if (off > fleetProfiles.fighter.speed * longestLocal)
            return { ...base, reason: target.name + ' is too far for a fighter' };
          return { ...base, task: { ...order, phase: phases[i] } };
        }
      }
      if (order.kind === 'Hold') {
        const course = unit.kind === 'Ship' ? game.nav.hold(unit, game.thrustOf(unit)) : undefined;
        return this.priced(base, course, { kind: 'Hold' });
      }
      if (order.kind === 'Break off') {
        const threats = game.picture(unit).filter((c) => c.unit.kind === 'Ship');
        if (!threats.length) return { ...base, reason: 'Nobody to break off from' };
        if (unit.kind !== 'Ship') return { ...base, reason: 'Recall her instead' };
        const spend = Math.min(this.budget(unit), gentle);
        return this.priced(base, game.nav.flee(unit, threats, game.thrustOf(unit), spend), { kind: 'Break off' });
      }
      if (order.kind === 'Form up') {
        if (unit === game.flag) return { ...base, reason: 'The others form on her' };
        return this.drawForm(base);
      }
      return { ...base, task: order.kind === 'Coast' ? { kind: 'Coast' } : undefined };
    });
    this.together(drawn, order, target);
    return drawn;
  }
  /** The hostiles of a group that fighters can share out, the named one first. */
  private sharers({ among = [] }: Extract<Instruction, { kind: 'Attack' }>, target: Unit, members: Unit[]) {
    const { game } = this;
    if (!among.length || members.some((u) => u.kind !== 'Fighter')) return [];
    return [target, ...new Set(among.filter((id) => id !== target.id).map((id) => game.get(id)))].flatMap((unit) => {
      if (!unit?.hp || unit.friendly || !combatant(unit) || !game.tracks.known(unit)) return [];
      const { position } = game.tracks.estimate(unit);
      return rangeOf(members[0], { position }) < 1000 * SORTIE_RANGE ? [{ id: unit.id, unit, position }] : [];
    });
  }
  /** How many others have orders to attack each contact. */
  private after(except: Unit[]) {
    const counts = new Map<number, number>();
    for (const [id, task] of this.tasks)
      if (task.kind === 'Attack' && !except.some((u) => u.id === id))
        counts.set(task.target, (counts.get(task.target) ?? 0) + 1);
    return counts;
  }
  // The gentle pace keeps to a set Δv, and both keep back what it takes to
  // leave this world.
  private budget(unit: Unit) {
    const free = Math.max(0, unit.deltaV - exitCost(this.game, unit));
    return this.pace === 'Easy' ? Math.min(gentle, free) : 0.8 * free;
  }
  private priced(base: Drawn, course: Course | string | undefined, task: Task): Drawn {
    if (typeof course === 'string') return { ...base, reason: course };
    const { unit } = base;
    return {
      ...base,
      task,
      course,
      seconds: course ? course.arrive - this.game.time : 0,
      dv: course?.deltaV ?? 0,
      left: unit.deltaV - (course?.deltaV ?? 0),
      exit: unit.kind === 'Ship' ? exitCost(this.game, unit) : 0,
      closing: course?.closing,
    };
  }
  // A gentle course can be out of reach where a harder one is not. Then she
  // takes the cheapest there is.
  private most(unit: Unit) {
    return unit.kind === 'Ship' ? 0.95 * unit.deltaV : this.budget(unit);
  }
  // A course for a ship with a long way to go: to a place over a world, or
  // to one that coasts with the frame the order was drawn up in.
  private far(unit: Unit, goal: Vec3, frame: Frame, beside?: boolean, arrive?: number) {
    const { nav } = this.game;
    const g = this.game.thrustOf(unit);
    const budget = arrive ? unit.deltaV : this.budget(unit);
    const most = arrive ? undefined : this.most(unit);
    return beside
      ? nav.meet(unit, frame, subtract(goal, frame.position), g, 'Move', { arrive, budget, most, still: true })
      : nav.move(unit, goal, g, arrive, budget, most);
  }
  private drawMove(base: Drawn, goal: Vec3, frame: Frame, beside?: boolean): Drawn {
    const { game } = this;
    const { unit } = base;
    const range = Math.hypot(...subtract(goal, unit.position));
    if (unit.kind === 'Ship' && range > closeWork) {
      const course = this.far(unit, goal, frame, beside);
      return this.priced(base, course, { kind: 'Move', goal: subtract(goal, frame.position), frame: { ...frame } });
    }
    const local = subtract(goal, frame.position);
    const plan = planMove(unit, local, game.time, 0, frame);
    if (plan.duration > longestLocal) return { ...base, reason: 'Too far for a fighter' };
    if (plan.dv > unit.deltaV)
      return { ...base, reason: unit.name + ' needs ' + Math.ceil(plan.dv) + ' m/s Δv. Move cancelled.' };
    return {
      ...base,
      task: { kind: 'Move', goal: local, plan, frame: { ...frame } },
      seconds: plan.start + plan.duration - game.time,
      dv: plan.dv,
      left: unit.deltaV - plan.dv,
    };
  }
  /** The pursuit needs a ranged fix from every selected hull. This check
   * stays cheap enough for the bridge to show while the clock is running. */
  bearingOnly(unit: Unit, target: Unit, fix: { position: Vec3; spread: number } = this.game.tracks.estimate(target)) {
    return unit.kind === 'Ship' && target.kind === 'Ship' && fix.spread > 0.2 * Math.max(1, rangeOf(unit, fix))
      ? 'Only a bearing on ' + target.name : '';
  }
  private drawAttack(
    base: Drawn,
    target: Unit,
    fix: { position: Vec3; velocity: Vec3; spread: number },
    slot: Vec3,
    index: number,
  ): Drawn {
    const { game } = this;
    const { unit } = base;
    const offset = subtract(unit.position, fix.position);
    const range = Math.max(1, Math.hypot(...offset));
    const task: Task = { kind: 'Attack', target: target.id, offset: slot, planned: game.time };
    if (!combatant(target)) {
      // A round is far too fast to follow. She has to be where it goes by.
      const { seconds, miss } = crossing(unit, fix);
      const out = Math.hypot(...miss) - (Math.max(0, spareOf(unit)) / 3) * seconds;
      return out > 1000 * FIGHTER_RANGE ? { ...base, reason: target.name + ' will not pass within a fighter’s reach' } : { ...base, task };
    }
    if (unit.kind !== 'Ship')
      return range > 1000 * SORTIE_RANGE ? { ...base, reason: target.name + ' is beyond a fighter’s reach' } : { ...base, task };
    // A ship does not run after a fighter. She shoots when it comes near.
    if (target.kind !== 'Ship') return this.priced(base, undefined, task);
    const reason = this.bearingOnly(unit, target, fix);
    if (reason) return { ...base, reason };
    const side = Math.sign(slot[1] || 1) * Math.ceil(index / 2) * 150_000;
    const guns = game.reach(unit, 'Slugs');
    const reach = Math.min(standOff, guns ? guns * 0.75 : Infinity) + target.length;
    const stand = add(game.nav.beside(fix, unit.position, reach), [0, side, 0]);
    // Close by and in step already: she only has to shoot.
    if (range < Math.min(2 * reach, guns || Infinity) && Math.hypot(...subtract(fix.velocity, unit.velocity)) < 800)
      return this.priced(base, undefined, { ...task, offset: stand });
    const course = game.nav.meet(unit, fix, stand, game.thrustOf(unit), 'Attack', {
      budget: this.budget(unit),
      most: this.most(unit),
      target: target.id,
    });
    return this.priced(base, course, { ...task, offset: stand });
  }
  private drawForm(base: Drawn): Drawn {
    const { game } = this;
    const { unit } = base;
    const { flag } = game;
    const range = Math.hypot(...subtract(flag.position, unit.position));
    if (range < closeWork && !flag.course) return this.priced(base, undefined, { kind: 'Form up' });
    const arrive = flag.course && flag.course.arrive > game.time + 60 ? flag.course.arrive : undefined;
    const course = game.nav.meet(unit, flag, placeOf(unit), game.thrustOf(unit), 'Form up', {
      arrive,
      budget: arrive ? 0.9 * unit.deltaV : Math.min(gentle, 0.5 * unit.deltaV),
      most: 0.9 * unit.deltaV,
    });
    return this.priced(base, course, { kind: 'Form up' });
  }
  // Ships that go together arrive together, at the time of the slowest.
  private together(drawn: Drawn[], order: Instruction, target?: Unit) {
    const { game } = this;
    const able = drawn.filter((d) => !d.reason && d.task);
    const far = able.filter((d) => d.course);
    if (far.length > 1 && (order.kind === 'Move' || order.kind === 'Attack')) {
      const arrive = Math.max(...far.map((d) => d.course!.arrive));
      for (const d of far) {
        if (d.course!.arrive >= arrive - 1 || !d.task) continue;
        const course =
          d.task.kind === 'Move'
            ? this.far(
                d.unit,
                add(d.task.goal, d.task.frame.position),
                d.task.frame,
                order.kind === 'Move' && order.beside,
                arrive,
              )
            : d.task.kind === 'Attack' && target
              ? game.nav.meet(d.unit, game.tracks.estimate(target), d.task.offset, game.thrustOf(d.unit), 'Attack', {
                  arrive,
                  budget: d.unit.deltaV,
                  target: target.id,
                })
              : undefined;
        if (course && typeof course !== 'string') Object.assign(d, this.priced(d, course, d.task));
      }
    }
    const local = able.flatMap((row) => (isClose(row.task) ? [{ row, unit: row.unit, task: row.task }] : []));
    if ((this.formation === 'Line' || (order.kind === 'Move' && order.layout)) && local.length > 1) {
      const latest = this.level(local);
      const taken = [...this.tasks.values()].map((t) => (t.kind === 'Move' ? (t.rally ?? 0) : 0));
      const rally = local.some(({ unit }) => launching(unit)) ? 1 + Math.max(0, ...taken) : undefined;
      for (const { row, task } of local) {
        if (rally) task.rally = rally;
        row.dv = task.plan.dv;
        row.seconds = latest - game.time;
      }
    }
  }
  // Everybody takes as long as the slowest.
  private level(group: { unit: Unit; task: CloseMove }[]) {
    const latest = Math.max(...group.map(({ task }) => arrival(task.plan)));
    for (const { unit, task } of group)
      if (arrival(task.plan) < latest - 1e-8) task.plan = planMove(unit, task.goal, this.game.time, latest, task.frame);
    return latest;
  }

  /** The price of an order, for the captain to look at before giving it, to
   * the ships that are selected or to others. */
  quote(order: Instruction, ids?: number[]): { rows: OrderQuote[]; blocked: string } {
    const members = ids ? this.game.units.filter((u) => ids.includes(u.id) && canCommand(u)) : this.members;
    const recon = this.game.recon.plan(order, members);
    if (typeof recon === 'string') return { rows: [], blocked: recon };
    if (recon) return { rows: [recon.quote], blocked: '' };
    const drawn = this.draw(order, members);
    if (typeof drawn === 'string') return { rows: [], blocked: drawn };
    const rows = drawn.map(({ unit: _unit, task: _task, ...row }) => row);
    const bad = rows.find((r) => r.reason);
    return { rows, blocked: bad ? this.excuse(bad) : '' };
  }
  private excuse = ({ name, reason }: OrderQuote) => (reason!.startsWith(name) ? reason! : name + ' · ' + reason);

  issue(order: Instruction) {
    const { game } = this;
    game.commit();
    const reject = (reason: string) => {
      this.warning = reason;
      game.message = reason;
      return false;
    };
    if (game.result) return false;
    const recon = game.recon.plan(order, this.members);
    if (typeof recon === 'string') return reject(recon);
    if (recon) {
      this.warning = '';
      return game.recon.send(recon) || reject('Recon rack empty');
    }
    const drawn = this.draw(order);
    if (typeof drawn === 'string') return reject(drawn);
    // Never start only half a formation or commit its braking reserve twice.
    // The commander can split the group or pick a closer rally point.
    const bad = drawn.find((d) => d.reason);
    if (bad) return reject(this.excuse(bad));
    this.warning = '';
    const target = 'target' in order ? game.get(order.target) : undefined;
    for (const { unit, task, course } of drawn) {
      const attack = task?.kind === 'Attack' ? game.get(task.target) : undefined;
      unit.target = attack && game.tracks.holds(attack) ? attack.id : 0;
      unit.course = course;
      if (task) this.tasks.set(unit.id, task);
      else this.tasks.delete(unit.id);
      if (target && unit === game.flag) game.selectTarget(target.id);
    }
    if (drawn.some((d) => d.unit === game.flag)) this.formed = -1e9;
    const first = drawn[0].task;
    const more = first?.kind === 'Attack' && first.among ? first.among.length - 1 : 0;
    game.note(
      'order',
      drawn[0].unit,
      (drawn.length === 1 ? drawn[0].name : drawn.length + ' units') +
        ' · ' +
        order.kind +
        (target ? ' ' + target.name : '') +
        (more ? ' and ' + more + ' more' : ''),
    );
    return true;
  }

  /** Follow a target that manoeuvres, and keep the escort with the flag. */
  tend() {
    const { game } = this;
    for (const [id, task] of this.tasks) {
      const unit = game.get(id);
      if (task.kind !== 'Attack' || !unit || unit.kind !== 'Ship' || game.time < task.planned + replan) continue;
      const target = game.get(task.target);
      if (!target || target.kind !== 'Ship' || !game.tracks.holds(target)) continue;
      const fix = game.tracks.estimate(target);
      const range = Math.hypot(...subtract(fix.position, unit.position));
      if (fix.spread > 0.2 * range) continue;
      const { course } = unit;
      task.planned = game.time;
      if (!course && range < Math.min(3 * standOff, game.reach(unit, 'Slugs') || Infinity)) continue;
      const arrive = course && course.arrive > game.time + 120 ? course.arrive : undefined;
      const next = game.nav.meet(unit, fix, task.offset, game.thrustOf(unit), 'Attack', {
        arrive,
        budget: arrive ? unit.deltaV : this.budget(unit),
        target: target.id,
      });
      if (typeof next !== 'string') unit.course = next;
    }
    if (game.time < this.formed + replan) return;
    this.formed = game.time;
    for (const unit of game.units) {
      if (!unit.friendly || unit.kind !== 'Ship' || unit === game.flag || unit.deployment || unit.course) continue;
      const task = this.tasks.get(unit.id);
      if (task && task.kind !== 'Form up') continue;
      const { course } = this.drawForm({ unit, id: unit.id, name: unit.name });
      if (course) unit.course = course;
    }
  }
  /** A course has been flown to its end. */
  arrived(unit: Unit, course: Course) {
    const task = this.tasks.get(unit.id);
    if (task?.kind === 'Move' && !task.plan) this.tasks.set(unit.id, { kind: 'Coast' });
    if (task?.kind === 'Break off' || (task?.kind === 'Hold' && course.kind === 'Hold')) unit.target = 0;
  }

  // Aurora may accelerate after the order is issued. Update the prediction
  // until release, retaining the formation's planned arrival where feasible.
  updateLaunch(u: Unit) {
    const task = this.tasks.get(u.id);
    if (!isClose(task)) return;
    const earliest = task.rally || this.formation === 'Line' ? arrival(task.plan) : 0;
    task.plan = planMove(u, task.goal, this.game.time, earliest, task.frame);
    if (!u.deck && !launching(u)) this.released(u);
  }

  /** A craft has the controls. The others sent with her fit their burns to
   * hers now, and not on every tick of her catapult. */
  released(u: Unit) {
    const own = this.tasks.get(u.id);
    if (!isClose(own) || !own.rally) return;
    this.level(
      [...this.tasks].flatMap(([id, task]) => {
        const unit = this.game.get(id);
        return unit && isClose(task) && task.rally === own.rally ? [{ unit, task }] : [];
      }),
    );
  }

  // A place beside the flagship, corrected only when she has drifted off it.
  private station(u: Unit, step: number): [Vec3, number] {
    const { flag } = this.game;
    const goal = add(flag.position, placeOf(u));
    const off = Math.hypot(...subtract(goal, u.position));
    const slip = Math.hypot(...subtract(flag.velocity, u.velocity));
    if (off > closeWork * 1.5 || (off < slack && slip < 1)) return [u.velocity, 0];
    return [approach(u, goal, flag.velocity, step), profile(u).g];
  }

  pilot(u: Unit, step: number): [Vec3, number] | undefined {
    const { game } = this;
    const task = this.tasks.get(u.id);
    if (!task || task.kind === 'Form up') {
      if (u.kind !== 'Ship' || !u.friendly || u === game.flag || u.deployment) return;
      return this.station(u, step);
    }
    const { g } = profile(u);
    if (task.kind === 'Attack') {
      const enemy = game.get(task.target);
      if (!enemy) return;
      // A ship on station coasts with her target. Fighters are sent in. After
      // a contact that is lost they fly to where it should be and hold fire.
      if (u.kind === 'Ship') return [u.velocity, 0];
      const fix = game.tracks.estimate(enemy);
      u.target = fix.lost ? 0 : enemy.id;
      const { position, velocity } = game.flag;
      return press(u, fix, u.deck && { position, velocity, cost: (off) => homeCost(u.deck!.craft, off, 0) });
    }
    if ('priority' in task) {
      const anchor = game.get(task.target);
      if (!anchor) return;
      const { point, drift, chase } = stationOrders(game, u, anchor, task);
      if (chase) return pursue(u, chase);
      return spareOf(u) > 0 ? [approach(u, point, drift, step), g] : [u.velocity, 0];
    }
    if (task.kind !== 'Move' || !task.plan) return [u.velocity, 0];
    const { frame } = task;
    const { duration, start, first, mid } = task.plan;
    const t = (game.time + step - start) / duration;
    if (t >= 1) {
      const goal = add(task.goal, frame.position);
      const off = Math.hypot(...subtract(goal, u.position));
      if (off < 4 && Math.hypot(...subtract(frame.velocity, u.velocity)) < 0.05) return [u.velocity, 0];
      return [approach(u, goal, frame.velocity, step), g];
    }
    const desired = add(
      frame.velocity,
      t < 0.5 ? add(first, scale(subtract(mid, first), 2 * t)) : scale(mid, 2 * (1 - t)),
    );
    // Throttle through the whole tick to match the plotted acceleration.
    // A short full-power pulse would front-load displacement on each leg.
    const throttle = Math.hypot(...subtract(desired, u.velocity)) / (step * gravity);
    return [desired, Math.min(g, throttle)];
  }

  /** Two-leg moves still being flown, metre by metre. */
  get close() {
    for (const task of this.tasks.values())
      if (task.kind === 'Move' && task.plan && this.game.time < task.plan.start + task.plan.duration + 45) return true;
    return false;
  }

  coast(u: Unit) {
    return this.field.coast(u.position, u.velocity, this.game.origin);
  }

  get summary() {
    const game = this.game;
    // Until the last of a group is out of her tube, she sets the time for all.
    const rallies = new Map<number, number>();
    for (const task of this.tasks.values())
      if (isClose(task) && task.rally)
        rallies.set(task.rally, Math.max(rallies.get(task.rally) ?? 0, arrival(task.plan)));
    const roster = game.units.filter(canCommand).map((u) => {
      const task = this.tasks.get(u.id);
      const plan = task?.kind === 'Move' ? task.plan : undefined;
      const common = task?.kind === 'Move' && task.rally ? rallies.get(task.rally) : undefined;
      const { course } = u;
      const eta = course
        ? Math.max(0, course.arrive - game.time)
        : plan
          ? Math.max(0, (common ?? arrival(plan)) - game.time)
          : undefined;
      // Out of the deck's hands and with no order, she fights on her own.
      const stage = u.deck?.stage === 'Under orders' ? 'Auto' : u.deck?.stage;
      const returning = !!game.deck?.returning(u);
      const burning = !!thrustAt(course, game.tick);
      const edge = nextEdge(course, game.tick);
      const action = returning
        ? u.deck?.outbound
          ? 'Recall queued'
          : u.deck!.stage
        : task?.kind === 'Move' && plan && eta === 0
          ? Math.hypot(...subtract(add(task.goal, task.frame.position), u.position)) < 5
            ? 'Holding'
            : 'Braking'
          : task && 'target' in task
            ? task.kind + ' ' + game.get(task.target)?.name + ('priority' in task ? ' · ' + task.priority : '')
            : (task?.kind ?? course?.kind ?? stage ?? 'Auto');
      return {
        id: u.id,
        name: u.name,
        model: u.model,
        kind: u.kind,
        selected: this.selected.has(u.id),
        action: u.recon?.order ?? action,
        linked: u.recon && game.tracks.linkedEyes.has(u.id),
        deck: !!u.deck,
        squadron: u.deck?.seat?.squadron,
        returning,
        eta,
        dv: u.deltaV,
        g: profile(u).g,
        cost: course?.deltaV ?? plan?.dv,
        // Which leg of the course she is on, and when it changes.
        leg: course && { burning, next: Number.isFinite(edge) ? (edge - game.tick) / 60 : undefined },
        evading: !!u.jink,
        posture: u.posture,
        exit: u.kind === 'Ship' ? exitCost(game, u) : undefined,
        drift: task?.kind === 'Coast' && u.kind !== 'Ship' ? this.coast(u).offset : undefined,
      };
    });
    return {
      roster,
      warning: this.warning,
      formation: this.formation,
      pace: this.pace,
      field: this.field.readingAt(this.members.length === 1 ? this.members[0] : game.flag, game.origin),
    };
  }

  /** Her hostile is down. She goes on to another one of the group. */
  private next(unit: Unit, task: Extract<Task, { kind: 'Attack' }>) {
    const { game } = this;
    const left = (task.among ?? []).flatMap((id) => {
      const other = game.get(id);
      return other?.hp && game.tracks.known(other) ? [{ id, position: game.tracks.estimate(other).position }] : [];
    });
    if (!left.length) return false;
    const [{ id }] = shareOut([unit], left, this.after([unit]));
    this.tasks.set(unit.id, { ...task, target: id, among: left.map((h) => h.id) });
    unit.target = game.tracks.holds(game.get(id)!) ? id : 0;
    return true;
  }

  prune() {
    for (const id of this.selected) if (!this.game.get(id)) this.selected.delete(id);
    for (const [id, task] of this.tasks) {
      const unit = this.game.get(id);
      if (!unit || ('target' in task && !this.game.get(task.target))) {
        if (unit && task.kind === 'Attack' && this.next(unit, task)) continue;
        this.tasks.delete(id);
        if (unit) {
          unit.target = 0;
          unit.course = undefined;
        }
      }
    }
  }
}
