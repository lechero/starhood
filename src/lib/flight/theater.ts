import type { Vec3 } from '../astro/kepler';
import { J2000 } from '../astro/constants';
import { sol } from '../../data/sol';
import { Combat } from './combat';
import { MAX_THRUST, launchable } from './controls';
import { PD_RANGE } from './defense';
import { Propagator, type State, subtract, surfaceCrossing } from './propagator';
import { COMBAT_STEP } from './salvo';
import { type Pulse, type Signal, transmit } from './sensors';
import { estimate, meetingPoint, type Prediction } from './prediction';
import { ContactPlot } from './tracks';

export type Point = [number, number];
export const RELAY: Point = [0, 12400];
export const LIMIT = 2400;
export const REINFORCEMENTS = 1200;
export const RELAY_ID = 7;
export const OUTER = 26500;
export const INNER = 8200;
const names = ['', 'Aster', 'Vega', 'Lyra', 'Atlas', 'Echo', 'Orion', 'Beacon'];
const wings = [
  { name: 'Vanguard', color: '#62e7ff', ids: [2, 1], home: [-11100, 5400], guard: [-2100, 13700] },
  { name: 'Bastion', color: '#7bf6b1', ids: [3, 6], home: [2300, 11100], guard: [0, 10300] },
  { name: 'Kestrel', color: '#c4a4ff', ids: [4, 5], home: [11600, -3200], guard: [2100, 13700] },
] satisfies { name: string; color: string; ids: number[]; home: Point; guard: Point }[];
const raids: { from: Point; to: Point }[] = [
  { from: [-19000, 13700], to: [-6200, 15500] },
  { from: [-20500, -3200], to: [-12600, 10100] },
  { from: [19500, 13000], to: [9100, 15100] },
  { from: [-17400, 15500], to: [-8900, 12600] },
  { from: [19800, 2200], to: [11700, 9200] },
  { from: [8100, 20700], to: [4200, 16700] },
];

// Earth-centered coordinates turn with the relay. Group transfers ease along
// polar arcs, so even a move to the opposite side stays above the planet.
const rotate = ([x, y]: Point, angle: number): Point => [
  x * Math.cos(angle) - y * Math.sin(angle),
  x * Math.sin(angle) + y * Math.cos(angle),
];
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const angle = ([x, y]: Point) => Math.atan2(y, x);

export class Passage {
  readonly end: number;
  private readonly turn: number;
  constructor(
    readonly from: Point,
    readonly to: Point,
    readonly start: number,
    arrive = 0,
  ) {
    const delta = angle(to) - angle(from);
    this.turn = Math.atan2(Math.sin(delta), Math.cos(delta));
    const r = Math.max(Math.hypot(...from), Math.hypot(...to));
    const span = Math.hypot(Math.hypot(...from) - Math.hypot(...to), r * this.turn);
    this.end =
      start +
      Math.max(arrive - start, COMBAT_STEP, Math.ceil(Math.sqrt((6 * span) / MAX_THRUST) / COMBAT_STEP) * COMBAT_STEP);
  }
  at(time: number): Point {
    if (time >= this.end) return this.to;
    if (time <= this.start) return this.from;
    const u = (time - this.start) / (this.end - this.start),
      f = u * u * (3 - 2 * u);
    const r = Math.hypot(...this.from) * (1 - f) + Math.hypot(...this.to) * f;
    return rotate([r, 0], angle(this.from) + this.turn * f);
  }
}

export interface GroupApproach {
  index: number;
  route: Passage;
}

// Search a shared arrival tick. Each selected wing has a distinct station
// near the projected contact, even if some can reach it sooner.
export function vectorGroups(starts: { index: number; from: Point }[], motion: Prediction, separation: number) {
  const now = motion.time;
  if (!starts.length || !(separation > 0 && Number.isFinite(separation))) return null;
  for (let dt = 60; dt <= LIMIT - now; dt += 15) {
    for (const side of [1, -1]) {
      const predicted = meetingPoint(motion, dt, separation * side);
      if (!predicted) continue;
      const point: Point = [predicted[0], predicted[1]];
      const r = Math.hypot(...point);
      if (r < INNER || r > OUTER) continue;
      const routes: GroupApproach[] = [];
      for (let j = 0; j < starts.length; j++) {
        const { index, from } = starts[j];
        const to = rotate(point, (side * (Math.sign(motion.angular) || 1) * j * 1300) / r);
        const route = new Passage(from, to, now, now + dt);
        if (route.end > now + dt) break;
        routes.push({ index, route });
      }
      if (routes.length === starts.length) return { routes, arrival: now + dt };
    }
  }
  return null;
}

export type Outcome = 'held' | 'breached' | 'lost';
export class Nightwatch {
  private readonly gravity = new Propagator(sol, J2000);
  private readonly earthIndex = 3 * this.gravity.layout.indexOf('earth');
  private readonly spin = Math.sqrt(this.gravity.mu[this.earthIndex / 3] / Math.hypot(...RELAY) ** 3);
  private readonly plot = new ContactPlot();
  private readonly raiderPlot = new ContactPlot(false);
  private readonly diverted = new Set<number>();
  private readonly intercepts = new Map<number, number>();
  private preview: {
    number: number;
    separation: number;
    error: string;
    canObserve: boolean;
    plan: ReturnType<typeof vectorGroups>;
  } | null = null;
  private readonly combat = new Combat(this.plot, (id) => names[id]);
  private readonly routes = new Map<number, Passage>();
  private readonly inbound = raids.map(({ from, to }, i) => new Passage(from, to, i < 3 ? 0 : REINFORCEMENTS));
  private readonly selected = new Set([0]);
  private readonly focus = new Map<number, number>();
  private readonly scans = new Map<number, Pulse>();
  private friends: Signal[] = [];
  private hostiles: Signal[] = [];
  private earth: Vec3 = [0, 0, 0];
  private drift: Vec3 = [0, 0, 0];
  private remainder = 0;
  private elapsed = 0;
  private result: Outcome | null = null;
  private target: number | null = 1;
  private waves = 2;
  private running = false;
  private notices: { time: number; message: string; danger: boolean }[] = [];

  constructor() {
    const relay = this.combat.unit(RELAY_ID);
    relay.defense.pd = false;
    relay.rounds = relay.stock = 0;
    for (const wing of wings) for (const id of wing.ids) this.combat.unit(id).defense.evade = true;
    this.observe();
    this.note('Three raiders closing on Beacon', true);
  }

  private note(message: string, danger = false) {
    this.notices.unshift({ time: this.elapsed, message, danger });
    this.notices.length = Math.min(20, this.notices.length);
  }

  private get count() {
    return this.elapsed >= REINFORCEMENTS ? 6 : 3;
  }
  private get selectedShips() {
    return this.friends.filter((s) => this.selected.has(this.wingOf(s.id)));
  }
  private wingOf(id: number) {
    return wings.findIndex((w) => w.ids.includes(id));
  }
  private live(id: number) {
    return !!this.combat.unit(id).hull;
  }
  private centre(i: number, t: number) {
    return this.routes.get(i)?.at(t) ?? wings[i].home;
  }
  private local(id: number, t: number): Point {
    if (id === RELAY_ID) return RELAY;
    if (id < 0) return this.inbound[-id - 1].at(t);
    const wing = this.wingOf(id);
    const [x, y] = this.centre(wing, t);
    const sign = id === wings[wing].ids[0] ? 1 : -1;
    return [x + sign * 470, y + sign * 260];
  }
  private radial(id: number, t: number) {
    return rotate(this.local(id, t), this.spin * t);
  }
  private velocity = (id: number): Vec3 => {
    const a = this.radial(id, this.elapsed - 0.5),
      b = this.radial(id, this.elapsed + 0.5);
    return [this.drift[0] + b[0] - a[0], this.drift[1] + b[1] - a[1], this.drift[2]];
  };
  private position(p: Vec3, earth = this.earth, t = this.elapsed): Point {
    const [x, y] = subtract(p, earth);
    return rotate([x, y], -this.spin * t);
  }

  private signal(id: number) {
    const [x, y] = this.radial(id, this.elapsed);
    const route = id < 0 ? this.inbound[-id - 1] : this.routes.get(this.wingOf(id));
    // The second wave approaches under emission control for its first minute.
    const dark = id < -3 && this.elapsed < REINFORCEMENTS + 60;
    const burn = route && this.elapsed < route.end && !dark ? 1 : 0;
    return this.combat.unit(id).defense.signal(
      {
        id,
        position: [this.earth[0] + x, this.earth[1] + y, this.earth[2]],
        burn,
        quiet: dark ? 4500 : undefined,
        fleet: id > 0 ? 1 : -1,
        pulse: this.scans.get(id) ?? null,
      },
      this.elapsed,
    );
  }

  private observe() {
    this.gravity.seek(this.elapsed);
    this.earth = this.gravity.position(this.earthIndex);
    this.drift = this.gravity.velocity(this.earthIndex, this.elapsed);
    this.friends = [];
    this.hostiles = [];
    for (let id = 1; id <= RELAY_ID; id++) if (this.live(id)) this.friends.push(this.signal(id));
    for (let id = -1; id >= -this.count; id--) if (this.live(id)) this.hostiles.push(this.signal(id));
    this.plot.observe(this.elapsed, this.earth, this.friends, this.hostiles);
    this.raiderPlot.observe(this.elapsed, this.earth, this.hostiles, this.friends);
  }

  private prediction(plot: ContactPlot, number: number | null) {
    if (number === null) return null;
    const track = plot.find(number)?.track;
    return estimate(plot.detectedTrail(number), !!track?.live, (fix) => {
      const [x, y] = this.position(fix.position, fix.earthAtFix, fix.time);
      return [x, y, 0];
    });
  }

  prepareIntercept(separation = 1000) {
    this.pause();
    const motion = this.prediction(this.plot, this.target);
    const starts = Array.from(this.selected, (index) => ({ index, from: this.centre(index, this.elapsed) }));
    const plan = motion && !this.result ? vectorGroups(starts, motion, separation) : null;
    const live = this.target !== null && this.plot.find(this.target)?.track.live === true;
    const error = this.result
      ? 'Mission complete.'
      : !live
        ? 'Lock a live contact first.'
        : !motion
          ? 'Collect at least 5 seconds of continuous fixes.'
          : !plan
            ? 'No common approach before the deadline. Try a closer group or change separation.'
            : '';
    this.preview = { number: this.target ?? 0, separation, error, plan, canObserve: !this.result && live && !motion };
  }
  cancelIntercept() {
    this.preview = null;
  }
  commitIntercept() {
    const draft = this.preview;
    if (
      !draft?.plan ||
      this.running ||
      this.result ||
      this.target !== draft.number ||
      !this.prediction(this.plot, this.target)
    )
      return false;
    for (const { index, route } of draft.plan.routes) {
      this.routes.set(index, route);
      this.intercepts.set(index, draft.number);
    }
    this.note(this.groupLabel() + ' · intercept H' + draft.number);
    this.preview = null;
    this.observe();
    return true;
  }

  private counterMove() {
    // Detach one ship per wave to cut off a moving defender. Leave the
    // other ships on the relay objective. Never read a player's waypoint.
    const wave = this.count / 3;
    if (this.diverted.has(wave)) return;
    for (const contact of this.raiderPlot.tracks) {
      if (!contact.live) continue;
      const motion = this.prediction(this.raiderPlot, contact.number);
      if (!motion || motion.speed < 0.15) continue;
      const candidates = this.hostiles
        .filter((s) => -s.id > this.count - 3)
        .map((s) => {
          const index = -s.id - 1;
          const from = this.local(s.id, this.elapsed);
          return vectorGroups([{ index, from }], motion, 3000);
        })
        .filter((plan) => plan !== null)
        .sort((a, b) => a.arrival - b.arrival);
      if (!candidates.length) continue;
      const { index, route } = candidates[0].routes[0];
      this.inbound[index] = route;
      this.diverted.add(wave);
      this.observe();
      return;
    }
  }

  toggle() {
    this.preview = null;
    if (!this.result) this.running = !this.running;
  }
  pause() {
    this.running = false;
  }

  get stepFraction() {
    return this.remainder / COMBAT_STEP;
  }

  advance(seconds: number) {
    if (!this.running || !Number.isFinite(seconds) || seconds <= 0) return false;
    const before = this.elapsed;
    this.remainder += seconds;
    while (this.remainder >= COMBAT_STEP && this.running) {
      this.remainder -= COMBAT_STEP;
      this.elapsed += COMBAT_STEP;
      this.observe();
      if (this.elapsed === REINFORCEMENTS) this.note('Second wave · pulse to locate quiet ships', true);
      const phase = this.elapsed % REINFORCEMENTS;
      if (phase >= 120 && phase % 120 === 0) this.counterMove();
      for (const [index, number] of this.intercepts) {
        if (this.routes.get(index)!.end > this.elapsed) continue;
        const fix = this.plot.find(number)?.track;
        const range = fix?.live ? distance(this.centre(index, this.elapsed), this.position(fix.position)) : null;
        this.note(
          wings[index].name +
            ' · H' +
            number +
            (range === null ? ' out of contact' : ' pass · ' + Math.round(range).toLocaleString('en-US') + ' km'),
        );
        this.intercepts.delete(index);
      }
      if ([150, 470, 790].includes(phase)) {
        const relay = this.friends.find((s) => s.id === RELAY_ID)!;
        const attackers = this.hostiles;
        if (this.combat.raid(this.elapsed, attackers, relay)) this.note('Hostile volley aimed at Beacon', true);
      }
      for (const [index, number] of this.focus) {
        const members = this.friends.filter((ship) => this.wingOf(ship.id) === index);
        this.fireBatteries(members, number);
      }
      if (this.combat.active)
        this.combat.step(this.elapsed, this.gravity, this.earth, this.friends, this.hostiles, this.velocity);
      this.friends = this.friends.filter((s) => this.live(s.id));
      this.hostiles = this.hostiles.filter((s) => this.live(s.id));
      for (const i of this.selected) if (!wings[i].ids.some((id) => this.live(id))) this.selected.delete(i);
      if (!this.selected.size) {
        const index = wings.findIndex((w) => w.ids.some((id) => this.live(id)));
        if (index !== -1) this.selected.add(index);
      }
      for (const index of this.intercepts.keys()) {
        if (!wings[index].ids.some((id) => this.live(id))) this.intercepts.delete(index);
      }
      for (const [index, number] of this.focus) {
        if (!this.plot.find(number) || !wings[index].ids.some((id) => this.live(id))) this.focus.delete(index);
      }
      if (this.target !== null && !this.plot.find(this.target)) this.target = null;
      if (!this.live(RELAY_ID)) this.result = 'breached';
      else if (!this.selected.size) this.result = 'lost';
      else if (this.elapsed >= LIMIT) this.result = 'held';
      if (this.result) this.running = false;
    }
    return before !== this.elapsed;
  }

  select(index: number, extend = false) {
    this.preview = null;
    if (this.result || !wings[index]?.ids.some((id) => this.live(id))) return;
    if (!extend) this.selected.clear();
    if (extend && this.selected.has(index) && this.selected.size > 1) this.selected.delete(index);
    else this.selected.add(index);
  }
  all() {
    this.preview = null;
    if (this.result) return;
    wings.forEach((wing, i) => {
      if (wing.ids.some((id) => this.live(id))) this.selected.add(i);
    });
  }
  lock(number: number) {
    this.preview = null;
    if (!this.result && this.plot.find(number)) this.target = number;
  }
  setWaves(n: number) {
    if (!this.result && [1, 2, 3].includes(n)) this.waves = n;
  }

  move(destination?: Point) {
    this.preview = null;
    if (this.result) return false;
    if (destination) {
      const r = Math.hypot(...destination);
      if (!Number.isFinite(r) || r < INNER || r > OUTER) {
        this.note('Choose a point between the two dashed rings');
        return false;
      }
    }
    for (const i of this.selected) {
      // Spread the wings around a common waypoint, preserving PD overlap.
      const offset = this.selected.size === 1 ? 0 : (i - 1) * 0.095;
      const to = destination ? rotate(destination, offset) : wings[i].guard;
      this.intercepts.delete(i);
      this.routes.set(i, new Passage(this.centre(i, this.elapsed), to, this.elapsed));
    }
    this.note(this.groupLabel() + (destination ? ' · moving to waypoint' : ' · screening Beacon'));
    this.observe();
    return true;
  }
  private groupLabel() {
    return this.selected.size === 1 ? wings[Array.from(this.selected)[0]].name : this.selected.size + ' groups';
  }

  pulse() {
    const ship = this.selectedShips.find((s) => !this.scans.has(s.id));
    if (!ship || this.result) return false;
    this.scans.set(ship.id, transmit(ship, this.hostiles, this.elapsed));
    this.observe();
    this.note(names[ship.id] + ' · sensor pulse');
    return true;
  }

  private plan() {
    // A reloading launcher never prevents a different ready ship from firing.
    const eligible = this.combat
      .plan(new Set(), this.target, this.elapsed, this.selectedShips, this.waves, true)
      .members.filter((m) => !m.blocked);
    return new Set(eligible.map((m) => m.id));
  }
  private state(ship: Signal): State {
    return {
      elapsed: this.elapsed,
      position: ship.position,
      velocity: this.combat.unit(ship.id).defense.velocity(this.velocity(ship.id), this.elapsed),
      impact: null,
    };
  }
  salvo() {
    if (this.result || this.target === null) return false;
    const group = this.plan();
    if (group.size >= 2)
      return this.combat.order(
        group,
        this.target,
        this.elapsed,
        this.friends,
        this.waves,
        true,
        this.earth,
        this.velocity,
      );
    if (group.size === 1 && this.waves === 1) {
      const ship = this.selectedShips.find((s) => group.has(s.id))!;
      return this.combat.fire(ship.id, this.target, this.state(ship), this.earth);
    }
    return false;
  }
  cancel(order: number) {
    return !this.result && this.combat.cancelSalvo(order, this.elapsed);
  }
  private clear(ship: Signal, fix: Vec3) {
    return surfaceCrossing(...subtract(ship.position, this.earth), ...subtract(fix, ship.position), 6371) > 1;
  }
  private batteryReady(ships: Signal[], number: number | null) {
    const t = number === null ? undefined : this.plot.find(number)?.track;
    if (!t?.live) return [];
    return ships.filter((s) => {
      const u = this.combat.unit(s.id);
      return (
        u.stock &&
        u.charged <= this.elapsed &&
        Math.hypot(...subtract(t.position, s.position)) <= u.fit.gun.range &&
        this.clear(s, t.position)
      );
    });
  }
  private fireBatteries(ships: Signal[], number: number) {
    const ready = this.batteryReady(ships, number);
    for (const ship of ready)
      this.combat.fireBattery(ship.id, number, this.state(ship), this.earth, (id) =>
        this.combat.unit(id).defense.velocity(this.velocity(id), this.elapsed),
      );
    return !!ready.length;
  }

  batteries() {
    return !this.result && this.target !== null && this.fireBatteries(this.selectedShips, this.target);
  }

  private get engaging() {
    return this.selected.size > 0 && [...this.selected].every((i) => this.focus.has(i));
  }
  /** Preserve each group's assigned track when the player changes selection.
   * Lost live fixes suspend the order until the original contact returns. */
  engage() {
    if (this.result) return false;
    const number = this.target;
    if (this.engaging && (!number || [...this.selected].every((i) => this.focus.get(i) === number))) {
      for (const i of this.selected) this.focus.delete(i);
      this.note(this.groupLabel() + ' · weapons manual');
      return true;
    }
    if (number === null || !this.plot.find(number)?.track.live) return false;
    for (const i of this.selected) this.focus.set(i, number);
    this.note(this.groupLabel() + ' · engage H' + number);
    return true;
  }

  snapshot() {
    const now = this.elapsed;
    const relay = this.combat.unit(RELAY_ID);
    const report = this.combat.snapshot(RELAY_ID, null, now, this.earth, false, this.gravity, false);
    const targets = this.plot.tracks.map((t) => {
      const unit = t.live ? this.combat.unit(this.plot.find(t.number)!.id) : null;
      return {
        number: t.number,
        trail: this.plot.detectedTrail(t.number)!,
        position: this.position(t.position, t.earthAtFix, t.time),
        live: t.live,
        age: now - t.time,
        hull: unit?.hull,
        type: unit?.fit.design.hull,
        selected: this.target === t.number,
      };
    });
    const target = targets.find((t) => t.selected);
    const groups = wings.map((w, i) => {
      const route = this.routes.get(i);
      const moving = route && route.end > now;
      const members = w.ids.map((id) => {
        const u = this.combat.unit(id);
        const ship = this.friends.find((v) => v.id === id);
        return {
          id,
          name: names[id],
          trail: this.plot.friendlyTrail(id),
          hull: u.hull,
          design: u.fit.design,
          rounds: u.rounds,
          stock: u.stock,
          reload: Math.max(0, u.ready - now),
          charge: Math.max(0, u.charged - now),
          pd: u.defense.snapshot(now),
          position: ship ? this.position(ship.position) : null,
        };
      });
      const position = this.centre(i, now);
      return {
        name: w.name,
        color: w.color,
        position,
        selected: this.selected.has(i),
        focus: this.focus.get(i),
        intercept: this.intercepts.get(i),
        members,
        alive: members.filter((m) => m.hull).length,
        path: moving ? Array.from({ length: 25 }, (_, j) => route.at(now + ((route.end - now) * j) / 24)) : [],
        eta: moving ? route.end - now : 0,
        covering: members.filter((m) => m.position && distance(m.position, RELAY) <= PD_RANGE && m.pd.ready).length,
      };
    });
    const ready = this.plan().size;
    const canSalvo = ready >= 2 || (this.waves === 1 && ready === 1);
    const selected = this.selectedShips;
    const battery = this.batteryReady(selected, this.target).length;
    const fix = target?.live ? this.plot.find(target.number)?.track.position : undefined;
    const disengage = this.engaging && (!target || [...this.selected].every((i) => this.focus.get(i) === this.target));
    const flights = report.missiles.map((m) => ({
      number: m.number,
      incoming: m.incoming,
      kind: m.kind,
      position: this.position(m.position),
      trail: m.trail
        .slice(-20)
        .map((p, i, a) => this.position(p.position, p.earth, now - (a.length - 1 - i) * COMBAT_STEP)),
    }));
    return {
      now,
      system: this.gravity.layout.nodes.flatMap(({ body, index }) =>
        launchable(body) ? [{ body, position: this.gravity.position(index * 3) }] : [],
      ),
      rotation: -now * this.spin,
      spin: this.spin,
      lastPulse: this.scans.size ? Math.max(...Array.from(this.scans.values(), (pulse) => pulse.time)) : null,
      running: this.running,
      result: this.result,
      relay: relay.hull,
      groups,
      targets,
      target,
      prediction: this.prediction(this.plot, this.target),
      interceptDraft: this.preview,
      selected: this.groupLabel(),
      waves: this.waves,
      shots: canSalvo ? ready * this.waves : 0,
      battery,
      single: ready === 1,
      disengage,
      blocked: fix ? selected.filter((s) => !this.clear(s, fix)).length : 0,
      scans: selected.filter((s) => !this.scans.has(s.id)).length,
      covered: groups.reduce((sum, g) => sum + g.covering, 0),
      wave: this.count / 3,
      destroyed: this.count - this.hostiles.length,
      surviving: groups.reduce((sum, g) => sum + g.alive, 0),
      flights,
      orders: report.orders,
      events: [...report.events, ...this.notices].sort((a, b) => b.time - a.time).slice(0, 24),
      flashes: report.events.flatMap((e) =>
        e.impact && now - e.time <= 55
          ? [
              {
                position: this.position(e.impact.position, e.impact.earth, e.time),
                age: now - e.time,
                beam: e.beam ? this.position(e.beam, e.impact.earth, e.time) : null,
              },
            ]
          : [],
      ),
    };
  }
}
export type Theater = ReturnType<Nightwatch['snapshot']>;
