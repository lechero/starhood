import { Vector3 } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import type { Propagator } from '../lib/flight/propagator';
import { shadowed, sightRadius } from '../lib/flight/sight';
import type { DeckStatus } from './ship-ports';

export interface Primary {
  id?: string;
  pose?: import('three').Quaternion;
  name: string;
  radius: number;
  mu: number;
  position: Vec3;
  velocity: Vec3;
}

// The encounter inherits the flagship's position, velocity and axes at launch.
// The origin coasts around the primary. Local axes don't rotate with the orbit.
// Work in metres throughout, including the gravitational parameter.
export function localField(status: DeckStatus, gravity: Propagator) {
  const inverse = status.motion.pose.clone().invert();
  const relative = (a: Vec3, b: Vec3) =>
    new Vector3(a[0] - b[0], a[1] - b[1], a[2] - b[2]).applyQuaternion(inverse).multiplyScalar(1000).toArray();
  let primary: Primary | undefined;
  // Below this gradient, tidal motion across a 32 km sector is sub-millimetre
  // over the engagement. A distant planet must not own a deep-space battle.
  let strongest = 1e-12;
  for (const { body, position, velocity } of status.bodies) {
    const mu = gravity.mu[gravity.layout.indexOf(body.id)] * 1e9;
    const r = relative(status.state.position, position);
    const gradient = mu / Math.hypot(...r) ** 3;
    if (gradient > strongest) {
      strongest = gradient;
      primary = {
        id: body.id,
        pose: status.motion.pose.clone(),
        name: body.name,
        radius: body.radiusKm * 1000,
        mu,
        position: r,
        velocity: relative(status.state.velocity, velocity),
      };
    }
  }
  return new BattleField(primary);
}

export class BattleField {
  constructor(private readonly source?: Primary) {}

  get primary() {
    return this.primaryFor();
  }

  primaryFor(_position?: Vec3, _origin?: Vec3) {
    return this.source;
  }

  /** Called once per frame, before the instruments read the bodies. */
  refresh() {}

  get reading() {
    return this.readingAt();
  }

  readingAt(unit?: { position: Vec3; velocity: Vec3 }, origin: Vec3 = [0, 0, 0]) {
    const body = this.primaryFor(unit?.position, origin);
    if (!body) return { name: 'Open space', altitude: 0, speed: 0, gravity: 0, period: 0 };
    const r = Math.hypot(...body.position.map((x, i) => (unit ? x + (unit.position[i] - origin[i]) : x)));
    const speed = Math.hypot(...body.velocity.map((x, i) => x + (unit?.velocity[i] ?? 0)));
    const inverseAxis = 2 / r - speed ** 2 / body.mu;
    return {
      name: body.name,
      altitude: (r - body.radius) / 1000,
      speed: speed / 1000,
      gravity: body.mu / r ** 2,
      period: inverseAxis > 0 ? (2 * Math.PI) / Math.sqrt(body.mu * inverseAxis ** 3) : 0,
    };
  }

  // Test the whole sensor / fire-control ray against the moving primary.
  // Position is the free-fall origin relative to the planet, in metres.
  occluded(from: Vec3, to: Vec3, origin: Vec3) {
    const body = this.primaryFor(from, origin);
    if (!body) return false;
    const about = (p: Vec3) => body.position.map((x, i) => x + p[i] - origin[i]) as Vec3;
    return shadowed(about(from), about(to), 1000 * sightRadius({ id: body.id ?? '', radiusKm: body.radius / 1000 }));
  }

  // Differential gravity, not the full surface acceleration. A co-located
  // contact feels zero relative acceleration and burns no propellant.
  tide(position: Vec3, origin: Vec3): Vec3 {
    if (!this.primary) return [0, 0, 0];
    const {
      position: [x, y, z],
      mu,
      radius,
    } = this.primary;
    const a = x + (position[0] - origin[0]),
      b = y + (position[1] - origin[1]),
      c = z + (position[2] - origin[2]);
    const base = mu / Math.max(radius, Math.hypot(x, y, z)) ** 3;
    const local = mu / Math.max(radius, Math.hypot(a, b, c)) ** 3;
    return [x * base - a * local, y * base - b * local, z * base - c * local];
  }

  // Split each gravity impulse around the drive step, sampling both
  // endpoints of the reference orbit. Only propulsion spends delta-v.
  kick(unit: { position: Vec3; velocity: Vec3 }, origin: Vec3, dt: number) {
    const tide = this.tide(unit.position, origin);
    for (let i = 0; i < 3; i++) unit.velocity[i] += 0.5 * dt * tide[i];
  }

  // Preview an unpowered contact on a private copy of the orbit. At this
  // scale the tidal offset is often smaller than a single pixel on the map.
  // A longer forecast takes larger steps: the reference orbit turns through
  // a fraction of a degree in each, even across half an hour.
  coast(position: Vec3, velocity: Vec3, origin: Vec3, seconds = 30, step = 2) {
    const body = this.primary;
    const orbit = new BattleField(body && { ...body, position: [...body.position], velocity: [...body.velocity] });
    const p: Vec3 = [...position],
      v: Vec3 = [...velocity];
    const path: Vec3[] = [];
    const kick = () => {
      const a = orbit.tide(p, origin);
      for (let i = 0; i < 3; i++) v[i] += (a[i] * step) / 2;
    };
    for (let n = Math.round(seconds / step); n > 0; n--) {
      kick();
      for (let i = 0; i < 3; i++) p[i] += v[i] * step;
      orbit.advance(step);
      kick();
      path.push([...p]);
    }
    const offset = Math.hypot(...p.map((x, i) => x - position[i] - seconds * velocity[i]));
    return { path, offset };
  }

  // Velocity Verlet, one reference step per battle tick regardless of how
  // many craft or rounds are present.
  advance(dt: number) {
    if (!this.primary) return;
    const { position, velocity, mu, radius } = this.primary;
    const kick = () => {
      const k = (dt * 0.5 * mu) / Math.max(radius, Math.hypot(...position)) ** 3;
      for (let i = 0; i < 3; i++) velocity[i] -= k * position[i];
    };
    kick();
    for (let i = 0; i < 3; i++) position[i] += dt * velocity[i];
    kick();
  }
}
