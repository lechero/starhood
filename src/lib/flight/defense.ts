import type { Vec3 } from '../astro/kepler';
import { G, MAX_THRUST } from './controls';
import type { Missile } from './missile';
import { subtract, type State } from './propagator';
import { EVADE_RANGE, PD_RANGE } from './ranges';
import type { Signal } from './sensors';

// Game balance. A pack includes a decoy and its own maneuver propellant.
export { EVADE_RANGE, PD_RANGE };
export const PD_BURSTS = 2;
export const PD_RECOVERY = 300;
export const EVADE_PACKS = 2;
const LEG = 100;
export const EVADE_DURATION = 4 * LEG;

interface Maneuver {
  start: number;
  direction: Vec3;
  missile: number;
}

/** Four equal burns relative to the reference orbit. The second half mirrors
 * the first so that both displacement and velocity end at exactly zero. */
export function sidestep(seconds: number) {
  const t = Math.max(0, Math.min(seconds, EVADE_DURATION - seconds));
  const v = MAX_THRUST * Math.min(t, 2 * LEG - t);
  const distance = t <= LEG ? (MAX_THRUST * t ** 2) / 2 : MAX_THRUST * (LEG ** 2 - (2 * LEG - t) ** 2 / 2);
  return { distance, speed: seconds > 2 * LEG ? -v : v };
}

function shift(point: Vec3, direction: Vec3, amount: number): Vec3 {
  return [point[0] + direction[0] * amount, point[1] + direction[1] * amount, point[2] + direction[2] * amount];
}

/** Only threats detected by the fleet are available to manual orders.
 * The automatic response radius is well inside passive detection range. */
export function threats(id: number, position: Vec3, flights: Missile[], manual: boolean) {
  return flights
    .filter((m) => m.kind !== 'mac' && m.target === id && (!manual || m.trail.length > 0))
    .map((m) => {
      const offset = subtract(m.state.position, position);
      return { number: m.number, offset, distance: Math.hypot(...offset) };
    })
    .filter((m) => manual || m.distance <= EVADE_RANGE)
    .sort((a, b) => a.distance - b.distance);
}

export class Defense {
  pd = true;
  cover = true;
  bursts: number;
  packs: number;
  ready = 0;
  private maneuver?: Maneuver;

  constructor(
    public evade: boolean,
    readonly maxBursts = PD_BURSTS,
    readonly maxPacks = EVADE_PACKS,
  ) {
    this.bursts = maxBursts;
    this.packs = maxPacks;
  }

  get depleted() {
    return this.bursts < this.maxBursts || this.packs < this.maxPacks;
  }

  service() {
    this.bursts = this.maxBursts;
    this.packs = this.maxPacks;
    this.ready = 0;
  }

  armed(now: number) {
    return this.pd && this.bursts > 0 && this.ready <= now;
  }

  intercept(now: number, distance: number) {
    if (!this.armed(now) || distance > PD_RANGE) return false;
    this.bursts--;
    this.ready = now + PD_RECOVERY;
    return true;
  }

  active(now: number) {
    return this.maneuver && now >= this.maneuver.start && now < this.maneuver.start + EVADE_DURATION
      ? this.maneuver
      : undefined;
  }

  /** Reserve a ready battery for the nearest threat. A second missile can
   * prompt a dodge before the first one has entered point defense range. */
  respond(now: number, ship: Signal, incoming: Missile[], manual = false) {
    if ((!manual && !this.evade) || !this.packs || this.active(now)) return;
    const candidates = threats(ship.id, ship.position, incoming, manual);
    const threat = candidates[!manual && this.armed(now) ? 1 : 0];
    if (!threat) return;
    const [x, y] = threat.offset;
    const length = Math.hypot(x, y);
    const direction: Vec3 = length ? [-y / length, x / length, 0] : [1, 0, 0];
    this.maneuver = { start: now, direction, missile: threat.number };
    this.packs--;
    return threat.number;
  }

  /** Apply offsets to live observations only. Never edit the original route,
   * patrol orbit, or the worker's copy of a planned departure. */
  position(base: Vec3, now: number) {
    const turn = this.active(now);
    return turn ? shift(base, turn.direction, sidestep(now - turn.start).distance) : base;
  }

  velocity(base: Vec3, now: number) {
    const turn = this.active(now);
    return turn ? shift(base, turn.direction, sidestep(now - turn.start).speed) : base;
  }

  state(base: State): State {
    if (!this.active(base.elapsed)) return base;
    return {
      ...base,
      position: this.position(base.position, base.elapsed),
      velocity: this.velocity(base.velocity, base.elapsed),
    };
  }

  signal(base: Signal, now: number): Signal {
    if (!this.active(now)) return base;
    return { ...base, position: this.position(base.position, now), burn: Math.max(base.burn, MAX_THRUST / G) };
  }

  decoy(actual: Vec3, now: number, missile: number) {
    const turn = this.active(now);
    if (turn?.missile !== missile) return;
    return shift(actual, turn.direction, -sidestep(now - turn.start).distance);
  }

  snapshot(now: number) {
    const turn = this.active(now);
    return {
      pd: this.pd,
      cover: this.cover,
      evade: this.evade,
      maxBursts: this.maxBursts,
      maxPacks: this.maxPacks,
      bursts: this.bursts,
      packs: this.packs,
      cooldown: Math.max(0, this.ready - now),
      ready: this.armed(now),
      depleted: this.depleted,
      remaining: turn ? turn.start + EVADE_DURATION - now : 0,
      offset: turn ? sidestep(now - turn.start).distance : 0,
      missile: turn?.missile,
    };
  }
}
