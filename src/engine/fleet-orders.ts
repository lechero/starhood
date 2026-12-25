import {
  interceptPoint,
  priorities,
  stationOrders,
  stationPhases,
  threatClass,
  type Guard,
  type Station,
} from './fighter-command';
import { railState, releaseTime } from './aurora/catapult';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { craftDrive, gravity } from './aurora/flight-physics';
import { formationGoals, type GridFormation } from './grid-formation';
import type { BattleField } from './battle-field';
import type { Unit, VesselBattle } from './vessel-battle';

export const combatant = (u: Unit) => u.kind === 'Ship' || u.kind === 'Fighter' || u.kind === 'Shuttle';
export const canCommand = (u: Unit) => u.friendly && u.hp > 0 && combatant(u);
export const fleetProfiles = {
  shuttle: { g: craftDrive.petrels.g, speed: 120, standOff: 0 },
  flagship: { g: 0.48, speed: 210, standOff: 6500 },
  frigate: { g: 0.95, speed: 260, standOff: 4400 },
  fighter: { g: craftDrive.eagles.g, speed: 380, standOff: 850 },
};
export function profile(unit: Unit) {
  if (unit.driveG) return { ...fleetProfiles.frigate, g: unit.driveG };
  if (unit.kind === 'Shuttle') return fleetProfiles.shuttle;
  return unit.kind === 'Fighter'
    ? fleetProfiles.fighter
    : unit.model === 'aurora'
      ? fleetProfiles.flagship
      : fleetProfiles.frigate;
}

export interface CommandInput {
  armed?: 'Move' | 'Attack';
  select: (ids: number[], additive?: boolean) => void;
  issue: (order: Instruction) => void;
}
export type Formation = 'Screen' | 'Line';
export type Instruction =
  | Guard
  | { kind: 'Move'; point: Vec3; layout?: GridFormation }
  | { kind: 'Attack'; target: number }
  | { kind: 'Coast' | 'Auto' };
type Plan = { lane?: number; start: number; duration: number; origin: Vec3; first: Vec3; mid: Vec3; dv: number };
type Task =
  | Station
  | { kind: 'Move'; goal: Vec3; plan: Plan; rally?: number }
  | { kind: 'Attack'; target: number; offset: Vec3 }
  | { kind: 'Coast' };

const zero: Vec3 = [0, 0, 0];
const arrival = (plan: Plan) => plan.start + plan.duration;
const launching = (u: Unit) => u.deck?.launching ?? (u.lane !== undefined && u.age + 1e-8 < u.ignition);
const scale = (v: Vec3, n: number): Vec3 => [v[0] * n, v[1] * n, v[2] * n];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

// Two constant-acceleration legs with equal duration. Solve the midpoint
// velocity from displacement and the current drift. The final velocity is
// zero in the encounter frame. Both burns must fit the actual drive.
export function planMove(u: Unit, goal: Vec3, now: number, earliest = 0): Plan {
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

function planFormation(units: Unit[], goals: Vec3[], now: number, together: boolean, earliest = 0) {
  const plans = units.map((u, i) => planMove(u, goals[i], now, earliest));
  if (!together || plans.length < 2) return plans;
  const latest = Math.max(...plans.map(arrival));
  return plans.map((p, i) => (arrival(p) >= latest ? p : planMove(units[i], goals[i], now, latest)));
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
function approach(unit: Unit, goal: Vec3, drift: Vec3): Vec3 {
  const dp = subtract(goal, unit.position);
  const distance = Math.hypot(...dp);
  const { speed, g } = profile(unit);
  const closing = Math.min(speed, Math.sqrt(1.5 * g * gravity * distance), distance * 0.8);
  return distance < 0.05 ? drift : add(drift, scale(dp, closing / distance));
}

export const escortOffset: Vec3 = [2050, 1920, 430];

export class FleetOrders {
  readonly selected = new Set<number>();
  readonly tasks = new Map<number, Task>();
  warning = '';
  formation: Formation = 'Screen';
  constructor(
    private game: VesselBattle,
    private field: BattleField,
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

  previewMove(point: Vec3, layout?: GridFormation, members = this.members) {
    if (!members.length) return { goals: [], plans: [], error: 'Select allied units' };
    const game = this.game;
    const goals = layout
      ? formationGoals(
          members.map((u) => u.position),
          point,
          layout,
        )
      : offsets(members, point, this.formation).map((slot) => add(point, slot));
    if (typeof goals === 'string') return { goals: [], plans: [], error: goals };
    if (layout && members.length > 1 && layout.spacing < Math.max(...members.map((u) => u.length)))
      return { goals: [], plans: [], error: 'Increase spacing to clear the largest hull' };
    const together = members.length > 1 && (!!layout || this.formation === 'Line');
    const plans = planFormation(members, goals, game.time, together);
    // Never start only half a formation or commit its braking reserve twice.
    // The commander can split the group or pick a closer rally point.
    const short = plans.findIndex((plan, i) => plan.dv > members[i].deltaV);
    const error =
      short < 0 ? undefined : members[short].name + ' needs ' + Math.ceil(plans[short].dv) + ' m/s Δv. Move cancelled.';
    return { goals, plans, error, together };
  }

  issue(order: Instruction) {
    const { game, members } = this;
    const reject = (reason: string) => {
      this.warning = reason;
      game.message = reason;
      return false;
    };
    if (game.result) return false;
    if (order.kind === 'Attack' && !game.fighting) return reject('No hostiles in range');
    if (!members.length) return reject('Select allied units');
    if (members.some((u) => game.deck?.returning(u))) return reject('Deselect returning craft before giving orders');
    if (order.kind === 'Attack' && members.some((u) => u.kind === 'Shuttle'))
      return reject('Petrels are unarmed. Select ships or fighters to attack.');
    const target = 'target' in order ? game.get(order.target) : undefined;
    if (order.kind === 'Attack') {
      if (!target?.hp || target.friendly) return reject('Choose a hostile contact');
      if (!combatant(target) && members.some((u) => u.kind !== 'Fighter'))
        return reject('Select only fighters to intercept a round');
    }
    if (order.kind === 'Patrol' || order.kind === 'Defend') {
      if (!game.fighting || members.some((u) => u.kind !== 'Fighter')) return reject('Select fighters in battle');
      if (!target || !canCommand(target) || this.selected.has(target.id)) return reject('Choose another allied unit');
      if (!priorities.includes(order.priority)) return reject('Choose a threat class');
    }
    const fix = target && game.tracks.estimate(target);
    const point = order.kind === 'Move' ? order.point : fix?.position;
    if (point && !point.every(Number.isFinite)) return reject('Choose a point on the map');
    const slots = point && target && order.kind === 'Attack' ? offsets(members, point, this.formation, target) : [];
    const move = order.kind === 'Move' ? this.previewMove(order.point, order.layout, members) : undefined;
    if (move?.error) return reject(move.error);
    // Keep the arrival group on the order itself across selection changes and saves.
    const rally =
      move?.together && members.some(launching)
        ? 1 + Math.max(0, ...Array.from(this.tasks.values(), (t) => (t.kind === 'Move' ? (t.rally ?? 0) : 0)))
        : undefined;
    const phases =
      order.kind === 'Defend' || order.kind === 'Patrol'
        ? stationPhases(
            [...this.tasks].flatMap(([id, t]) =>
              !this.selected.has(id) && t.kind === order.kind && t.target === order.target ? [t.phase] : [],
            ),
            members.length,
          )
        : [];
    this.warning = '';
    members.forEach((unit, i) => {
      unit.target = order.kind === 'Attack' && !fix?.lost ? order.target : 0;
      if (order.kind === 'Patrol' || order.kind === 'Defend') {
        this.tasks.set(unit.id, { ...order, phase: phases[i] });
      } else if (target) {
        this.tasks.set(unit.id, { kind: 'Attack', target: target.id, offset: slots[i] });
        if (unit === game.flag) game.selectTarget(target.id);
      } else if (move) {
        const task: Task = { kind: 'Move', goal: move.goals[i], plan: move.plans[i] };
        if (rally) task.rally = rally;
        this.tasks.set(unit.id, task);
      } else if (order.kind === 'Coast') this.tasks.set(unit.id, { kind: 'Coast' });
      else this.tasks.delete(unit.id);
    });
    game.message =
      (members.length === 1 ? members[0].name : members.length + ' units') +
      ' · ' +
      order.kind +
      (target ? ' ' + target.name : '');
    return true;
  }

  // Aurora may accelerate after the order is issued. Update the prediction
  // until release, retaining the formation's planned arrival where feasible.
  updateLaunch(u: Unit) {
    const task = this.tasks.get(u.id);
    if (task?.kind !== 'Move') return;
    const earliest = task.rally || this.formation === 'Line' ? arrival(task.plan) : 0;
    task.plan = planMove(u, task.goal, this.game.time, earliest);
    if (!u.deck && u.age + 1e-8 >= u.ignition) this.syncRelease(u);
  }

  // Only refit burns when the carrier hands over control, never on every
  // tick of the catapult stroke. An abandoned slot no longer delays the flight.
  syncRelease(u: Unit) {
    const order = this.tasks.get(u.id);
    if (order?.kind !== 'Move' || !order.rally) return;
    const group = [...this.tasks].flatMap(([id, task]) => {
      if (task.kind !== 'Move' || task.rally !== order.rally) return [];
      const unit = this.game.get(id);
      return unit ? [{ unit, task }] : [];
    });
    const latest = Math.max(...group.map(({ task }) => arrival(task.plan)));
    if (group.every(({ task }) => arrival(task.plan) >= latest - 1e-8)) return;
    const plans = planFormation(
      group.map(({ unit }) => unit),
      group.map(({ task }) => task.goal),
      this.game.time,
      true,
      latest,
    );
    group.forEach(({ task }, i) => {
      task.plan = plans[i];
    });
  }

  pilot(u: Unit, step: number): [Vec3, number] | undefined {
    const task = this.tasks.get(u.id);
    if (!task && this.game.patrolling && u.kind === 'Ship') {
      if (this.game.orbit && u === this.game.flag) return [u.velocity, 0];
      // Auto brakes the flagship to rest in the local orbital frame. The
      // escort matches its motion, spending its own propellant to keep up.
      const { flag } = this.game;
      return [u === flag ? zero : approach(u, add(flag.position, escortOffset), flag.velocity), profile(u).g];
    }
    if (!task) return;
    if (task.kind === 'Coast') return [u.velocity, 0];
    const { g } = profile(u);
    if (task.kind === 'Attack') {
      const enemy = this.game.get(task.target);
      if (!enemy) return;
      // Pursue a lost fix without firing until sensors reacquire it.
      const track = this.game.tracks.estimate(enemy);
      u.target = track.lost ? 0 : enemy.id;
      if (threatClass(enemy) === 'Ordnance') return [approach(u, interceptPoint(u, track), zero), g];
      return [approach(u, add(track.position, task.offset), track.velocity), g];
    }
    if (task.kind !== 'Move') {
      const anchor = this.game.get(task.target);
      if (!anchor) return;
      const { point, drift } = stationOrders(this.game, u, anchor, task);
      return [approach(u, point, drift), g];
    }
    const { duration, start, first, mid } = task.plan;
    const t = (this.game.time + step - start) / duration;
    if (t >= 1) return [approach(u, task.goal, zero), g];
    const desired = t < 0.5 ? add(first, scale(subtract(mid, first), 2 * t)) : scale(mid, 2 * (1 - t));
    // Throttle through the whole tick to match the plotted acceleration.
    // A short full-power pulse would front-load displacement on each leg.
    const throttle = Math.hypot(...subtract(desired, u.velocity)) / (step * gravity);
    return [desired, Math.min(g, throttle)];
  }

  coast(u: Unit) {
    return this.field.coast(u.position, u.velocity, this.game.origin);
  }

  get summary() {
    const game = this.game;
    // While fighters are still in the tubes, the slowest launch sets the group's ETA.
    const rallies = new Map<number, number>();
    for (const t of this.tasks.values()) {
      if (t.kind === 'Move' && t.rally) rallies.set(t.rally, Math.max(rallies.get(t.rally) ?? 0, arrival(t.plan)));
    }
    const roster = game.units.filter(canCommand).map((u) => {
      const task = this.tasks.get(u.id);
      const plan = task?.kind === 'Move' ? task.plan : undefined;
      const common = task?.kind === 'Move' && task.rally ? rallies.get(task.rally) : undefined;
      const eta = plan ? Math.max(0, (common ?? arrival(plan)) - game.time) : undefined;
      const returning = !!game.deck?.returning(u);
      const stage = u.deck?.stage === 'Under orders' ? 'Auto' : u.deck?.stage;
      const action = returning
        ? u.deck?.outbound
          ? 'Recall queued'
          : u.deck!.stage
        : task?.kind === 'Move' && eta === 0
          ? Math.hypot(...subtract(task.goal, u.position)) < 5
            ? 'Holding'
            : 'Braking'
          : task && 'target' in task
            ? task.kind + ' ' + game.get(task.target)?.name + ('priority' in task ? ' · ' + task.priority : '')
            : (task?.kind ?? stage ?? 'Auto');
      return {
        id: u.id,
        name: u.name,
        kind: u.kind,
        selected: this.selected.has(u.id),
        action,
        deck: !!u.deck,
        squadron: u.deck?.seat?.squadron,
        returning,
        eta,
        dv: u.deltaV,
        g: profile(u).g,
        cost: plan?.dv,
        drift: task?.kind === 'Coast' ? this.coast(u).offset : undefined,
      };
    });
    return {
      roster,
      warning: this.warning,
      formation: this.formation,
      field: this.field.readingAt(this.members.length === 1 ? this.members[0] : game.flag, game.origin),
    };
  }

  prune() {
    for (const id of this.selected) if (!this.game.get(id)) this.selected.delete(id);
    for (const [id, task] of this.tasks) {
      const unit = this.game.get(id);
      if (!unit || ('target' in task && !this.game.get(task.target))) {
        this.tasks.delete(id);
        if (unit) unit.target = 0;
      }
    }
  }
}
