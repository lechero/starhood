import { Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import type { StarSystem } from '../lib/astro/types';
import { Planner } from '../lib/flight/burn-plan';
import { Propagator, type State, type StepCache, subtract } from '../lib/flight/propagator';
import { shadowed, sightRadius, windows } from '../lib/flight/sight';
import { physicsStep } from './aurora/flight-physics';
import { BattleField, type Primary } from './battle-field';

export type Motion = { position: Vec3; velocity: Vec3 };
export interface World {
  id: string;
  name: string;
  /** Metres from the battle's origin, and the radius that blocks a line. */
  position: Vec3;
  radius: number;
  index: number;
}
// Within ten degrees of the Sun a heat sensor is half blind.
const glareCosine = Math.cos((10 * Math.PI) / 180);

// The space a fight happens in. Contacts keep metres about a freely falling
// origin, which is exact enough for a hull and holds a whole planet's orbits.
// The origin and the contacts together are ONE inertial state per ship, under
// the gravity of every body in the system. Axes stay fixed in space even when
// the camera or the carrier turns.
export class OrbitField extends BattleField {
  protected readonly gravity: Propagator;
  protected readonly frame: State;
  protected readonly pose: Quaternion;
  protected readonly inverse: Quaternion;
  private readonly scratch = new Vector3();
  private readonly hosts = new Map<number, Primary>();
  private start: number;
  private acceleration: Vec3;
  private ticks = 0;

  constructor(
    system: StarSystem,
    readonly epoch: number,
    state: State,
    pose: Quaternion,
    private readonly sites: readonly number[],
  ) {
    super();
    this.gravity = new Propagator(system, epoch);
    this.frame = structuredClone(state);
    this.start = this.frame.elapsed;
    this.pose = pose.clone();
    this.inverse = this.pose.clone().invert();
    this.acceleration = this.gravity.accelerationAt(this.frame.position, this.start);
  }

  get elapsed() {
    return this.frame.elapsed;
  }
  /** From the battle's axes to the axes of the chart, for anything fixed to a world. */
  get axes(): Quaternion {
    return this.pose;
  }

  protected reset(frame: State, pose: number[]) {
    this.frame.position = frame.position;
    this.frame.velocity = frame.velocity;
    this.frame.elapsed = frame.elapsed;
    this.start = frame.elapsed;
    this.ticks = 0;
    this.pose.fromArray(pose);
    this.inverse.copy(this.pose).invert();
    this.acceleration = this.gravity.accelerationAt(this.frame.position, this.start);
    this.hosts.clear();
  }

  save() {
    return { frame: this.frame, pose: this.pose.toArray() };
  }
  load(saved: ReturnType<OrbitField['save']>) {
    this.reset(saved.frame, saved.pose);
  }

  // The state between two strides is a look ahead of the last one. Take the
  // origin back to where the next stride starts from.
  hold() {
    const { position, velocity, elapsed } = this.frame;
    return { position: [...position] as Vec3, velocity: [...velocity] as Vec3, elapsed, ticks: this.ticks };
  }
  release(held: ReturnType<OrbitField['hold']>) {
    this.frame.position = held.position;
    this.frame.velocity = held.velocity;
    this.frame.elapsed = held.elapsed;
    this.ticks = held.ticks;
    this.settle();
  }
  private settle() {
    this.acceleration = this.gravity.accelerationAt(this.frame.position, this.frame.elapsed);
    this.hosts.clear();
  }
  /** Instruments read the bodies once per frame, where they stand now. */
  refresh() {
    this.hosts.clear();
  }

  protected local(vector: Vec3): Vec3 {
    return this.scratch.fromArray(vector).applyQuaternion(this.inverse).multiplyScalar(1000).toArray();
  }

  protected absolute(base: Vec3, vector: Vec3): Vec3 {
    const v = this.scratch.fromArray(vector).applyQuaternion(this.pose).multiplyScalar(0.001);
    return [base[0] + v.x, base[1] + v.y, base[2] + v.z];
  }

  state(unit: Motion, origin: Vec3): State {
    return {
      position: this.absolute(this.frame.position, subtract(unit.position, origin)),
      velocity: this.absolute(this.frame.velocity, unit.velocity),
      elapsed: this.frame.elapsed,
      impact: null,
    };
  }

  /** Put a contact where an inertial state says it is, now. */
  place(unit: Motion, origin: Vec3, state: Pick<State, 'position' | 'velocity'>) {
    unit.position = this.local(subtract(state.position, this.frame.position));
    for (let i = 0; i < 3; i++) unit.position[i] += origin[i];
    unit.velocity = this.local(subtract(state.velocity, this.frame.velocity));
  }

  // Two contacts can be in different gravity wells after a transfer.
  // Choose the reference per contact, independently of camera focus.
  override primaryFor(position?: Vec3, origin?: Vec3) {
    const p = position && origin ? this.absolute(this.frame.position, subtract(position, origin)) : this.frame.position;
    this.gravity.seek(this.frame.elapsed);
    const host = this.gravity.orbitalHost(p, this.sites);
    return host === undefined ? undefined : this.body(host);
  }

  private body(host: number) {
    let primary = this.hosts.get(host);
    if (!primary) {
      const { body } = this.gravity.layout.nodes[host];
      primary = {
        id: body.id,
        name: body.name,
        pose: this.pose,
        radius: body.radiusKm * 1000,
        mu: this.gravity.mu[host] * 1e9,
        position: this.local(subtract(this.frame.position, this.gravity.position(3 * host))),
        velocity: this.local(subtract(this.frame.velocity, this.gravity.velocity(3 * host, this.frame.elapsed))),
      };
      this.hosts.set(host, primary);
    }
    return primary;
  }

  /** Fly every contact and the origin through one long step together. Each
   * thrust is constant over the step, in m/s² along the battle's axes. */
  stride(units: readonly Motion[], thrust: readonly (Vec3 | undefined)[], ticks: number, origin: Vec3) {
    const states = units.map((unit) => this.state(unit, origin));
    states.push(this.frame);
    const push = thrust.map((a) => a && this.absolute([0, 0, 0], a));
    this.gravity.stepAll(states, ticks * physicsStep, push);
    // The origin falls freely. Only a contact can meet the ground.
    this.frame.impact = null;
    this.ticks += ticks;
    this.frame.elapsed = this.start + this.ticks * physicsStep;
    units.forEach((unit, i) => this.place(unit, origin, states[i]));
    this.settle();
    return states.map((state) => state.impact);
  }

  // Every world near enough to stand in the way, as the battle has it.
  private near?: { elapsed: number; list: World[] };
  worlds(): World[] {
    const { elapsed, position } = this.frame;
    if (this.near?.elapsed === elapsed) return this.near.list;
    this.gravity.seek(elapsed);
    const list = this.gravity.layout.nodes.flatMap(({ body, index }) => {
      const at = this.gravity.position(3 * index);
      const offset = subtract(at, position);
      if (Math.hypot(...offset) > 5e6 && body.id !== 'sun') return [];
      const [x, y, z] = this.local(offset);
      return [{ id: body.id, name: body.name, position: [x, y, z] as Vec3, radius: 1000 * sightRadius(body), index }];
    });
    this.near = { elapsed, list };
    return list;
  }

  /** Whether a world, or Earth's air, stands between two points. */
  override occluded(from: Vec3, to: Vec3, origin: Vec3) {
    for (const { position: c, radius } of this.worlds()) {
      const a: Vec3 = [from[0] - origin[0] - c[0], from[1] - origin[1] - c[1], from[2] - origin[2] - c[2]];
      const b: Vec3 = [to[0] - origin[0] - c[0], to[1] - origin[1] - c[1], to[2] - origin[2] - c[2]];
      if (shadowed(a, b, radius)) return true;
    }
    return false;
  }

  /** In the shadow of a world a hull loses the Sun's warmth. */
  sunlit(point: Vec3, origin: Vec3) {
    const sun = this.worlds().find((w) => w.id === 'sun');
    if (!sun) return true;
    const p = subtract(point, origin);
    return !this.worlds().some((w) => w !== sun && shadowed(subtract(p, w.position), subtract(sun.position, w.position), w.radius));
  }
  /** The share of its reach a passive sensor keeps along a line: less when it
   * looks close to the Sun, and a little less at a hull in the dark. */
  light(from: Vec3, to: Vec3, origin: Vec3) {
    const sun = this.worlds().find((w) => w.id === 'sun');
    if (!sun) return 1;
    const line = subtract(to, from);
    const glare = subtract(sun.position, subtract(from, origin));
    const cosine =
      (line[0] * glare[0] + line[1] * glare[1] + line[2] * glare[2]) /
      Math.max(1, Math.hypot(...line) * Math.hypot(...glare));
    return (cosine > glareCosine ? 0.6 : 1) * (this.sunlit(to, origin) ? 1 : 0.9);
  }

  /** Where a point is about the world it circles, in km on the chart's axes. */
  about(point: Vec3, origin: Vec3) {
    const p = this.absolute(this.frame.position, subtract(point, origin));
    this.gravity.seek(this.frame.elapsed);
    const host = this.gravity.orbitalHost(p, this.sites);
    if (host === undefined) return { at: p };
    return { host: this.gravity.layout.nodes[host].body.id, at: subtract(p, this.gravity.position(3 * host)) };
  }
  /** The battle's point for a place in km about a world. */
  from(host: string, at: Vec3, origin: Vec3): Vec3 {
    this.gravity.seek(this.frame.elapsed);
    const c = this.gravity.position(3 * this.gravity.layout.indexOf(host));
    const p = this.local([c[0] + at[0] - this.frame.position[0], c[1] + at[1] - this.frame.position[1], c[2] + at[2] - this.frame.position[2]]);
    return [p[0] + origin[0], p[1] + origin[1], p[2] + origin[2]];
  }
  /** km/s² on the chart's axes to m/s² on the battle's, and back. */
  thrustIn(vector: Vec3): Vec3 {
    return this.local(vector);
  }
  thrustOut(vector: Vec3): Vec3 {
    return this.absolute([0, 0, 0], vector);
  }

  private planning?: Planner;
  get planner() {
    return (this.planning ??= new Planner(this.gravity.layout.system, this.epoch));
  }
  /** The state and pull of the world a ship circles, at any flight time. */
  world(id: string, elapsed: number) {
    const cursor = this.cursor();
    cursor.seek(elapsed);
    const index = cursor.layout.indexOf(id);
    const { body } = cursor.layout.nodes[index];
    return {
      body,
      mu: cursor.mu[index],
      position: cursor.position(3 * index),
      velocity: cursor.velocity(3 * index, elapsed),
    };
  }
  /** The world a place belongs to, by the same rule as the voyage's. */
  hostOf(position: Vec3) {
    this.gravity.seek(this.frame.elapsed);
    const host = this.gravity.orbitalHost(position, this.sites);
    return host === undefined ? undefined : this.gravity.layout.nodes[host].body.id;
  }
  sightRadius(id: string) {
    return sightRadius(this.gravity.layout.nodes[this.gravity.layout.indexOf(id)].body);
  }
  /** From one body to another, in km on the chart's axes. */
  between(from: string, to: string) {
    this.gravity.seek(this.frame.elapsed);
    const at = (id: string) => this.gravity.position(3 * this.gravity.layout.indexOf(id));
    return subtract(at(to), at(from));
  }
  /** Where the battle's falling origin will be. */
  drift(elapsed: number): State {
    const { frame } = this;
    if (elapsed <= frame.elapsed) return { ...structuredClone(frame), impact: null };
    // Asked for one time after another, it goes on from the last.
    let last = this.drifted;
    if (last?.from !== frame.elapsed || last.at.elapsed > elapsed)
      last = { from: frame.elapsed, at: { ...structuredClone(frame), impact: null } };
    if (elapsed > last.at.elapsed) last.at = this.planner.coast(last.at, elapsed);
    this.drifted = last;
    return last.at;
  }
  private drifted?: { from: number; at: State };
  private spare?: Propagator;
  private cursor() {
    return (this.spare ??= new Propagator(this.gravity.layout.system, this.epoch));
  }

  /** When two coasting contacts can see each other, from now on. */
  windows(a: Motion, b: Motion, origin: Vec3, horizon: number, step = 60) {
    const from = this.frame.elapsed;
    const count = Math.ceil(horizon / step);
    const states = [this.state(a, origin), this.state(b, origin)];
    const cursor = this.cursor();
    const worlds = this.worlds().filter((w) => w.id !== 'sun');
    // Positions about each world, one sample a step.
    const samples: Vec3[][][] = [];
    const sample = () =>
      samples.push(worlds.map((w) => states.map((s) => subtract(s.position, cursor.position(3 * w.index)))));
    cursor.seek(from);
    sample();
    for (let i = 0; i < count; i++) {
      cursor.stepAll(states, step);
      cursor.seek(from + (i + 1) * step);
      sample();
    }
    const clear = (time: number) => {
      const n = Math.min(count - 1, Math.max(0, Math.floor((time - from) / step)));
      const f = (time - from) / step - n;
      const mix = (p: Vec3, q: Vec3) => p.map((x, k) => x + (q[k] - x) * f) as Vec3;
      return worlds.every(
        (w, i) => !shadowed(mix(samples[n][i][0], samples[n + 1][i][0]), mix(samples[n][i][1], samples[n + 1][i][1]), w.radius / 1000),
      );
    };
    return windows(clear, from, from + count * step, step);
  }

  /** The surface a contact is inside of, by name. */
  impactOf(unit: Motion, origin: Vec3) {
    return this.gravity.impactAt(this.absolute(this.frame.position, subtract(unit.position, origin)));
  }

  // Plot a free drift against the moving origin. Use the same ephemerides
  // for both arcs and leave the integrator's live cursor untouched.
  private forecast?: { cursor: Propagator; elapsed: number; step: number; cache: StepCache; path: State[] };
  override coast(position: Vec3, velocity: Vec3, origin: Vec3, seconds = 30, step = 2) {
    const { elapsed } = this.frame;
    const count = Math.max(1, Math.round(seconds / step));
    if (this.forecast?.elapsed !== elapsed || this.forecast.step !== step) {
      const cursor = this.forecast?.cursor ?? new Propagator(this.gravity.layout.system, this.epoch);
      this.forecast = { cursor, elapsed, step, cache: new Map(), path: [] };
    }
    const { cursor, cache, path: base } = this.forecast;
    if (base.length < count) {
      const centre = structuredClone(base.at(-1) ?? this.frame);
      cursor.seek(centre.elapsed);
      while (base.length < count) {
        cursor.step(centre, step, 0, 0, 0, cache);
        base.push(structuredClone(centre));
      }
    }
    const state = this.state({ position, velocity }, origin);
    const path: Vec3[] = [];
    cursor.seek(elapsed);
    for (let i = 0; i < count; i++) {
      cursor.step(state, step, 0, 0, 0, cache);
      const point = this.local(subtract(state.position, base[i].position));
      for (let k = 0; k < 3; k++) point[k] += origin[k];
      path.push(point);
      if (state.impact) break;
    }
    const end = path.at(-1) ?? position;
    const offset = Math.hypot(...end.map((p, i) => p - position[i] - (state.elapsed - elapsed) * velocity[i]));
    return { path, offset };
  }

  override tide(position: Vec3, origin: Vec3): Vec3 {
    const p = this.absolute(this.frame.position, subtract(position, origin));
    return this.local(subtract(this.gravity.accelerationAt(p, this.frame.elapsed), this.acceleration));
  }

  // Split precisely the same gravity kick as the units. The differential
  // kick above plus the reference kick below is full system gravity.
  override advance(dt: number) {
    const { position, velocity } = this.frame;
    for (let i = 0; i < 3; i++) {
      velocity[i] += (this.acceleration[i] * dt) / 2;
      position[i] += velocity[i] * dt;
    }
    this.frame.elapsed = this.start + ++this.ticks * dt;
    this.acceleration = this.gravity.accelerationAt(position, this.frame.elapsed);
    for (let i = 0; i < 3; i++) velocity[i] += (this.acceleration[i] * dt) / 2;
  }
}
