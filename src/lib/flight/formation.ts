import { Vector3 } from 'three';
import type { Vec3 } from '../astro/kepler';
import { MAX_THRUST, type Shape } from './controls';
import { type Propagator, type State, subtract } from './propagator';

export interface Formation {
  id: number;
  name: string;
  shape: Shape;
  leader: number;
}

const zero: Vec3 = [0, 0, 0];
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Station keeping holds distinct slots relative to the common orbit.
 * Cap the extent for large groups and small moons. */
export function slots(count: number, shape: Shape, heading: number): Vec3[] {
  const c = Math.cos(heading),
    s = Math.sin(heading);
  const rows = shape === 'Column' ? count - 1 : Math.ceil((count - 1) / 2);
  const spacing = Math.min(950, 1600 / Math.max(1, rows));
  return Array.from({ length: count }, (_, i) => {
    const rank = Math.ceil(i / 2);
    const ahead = shape === 'Column' ? -i : shape === 'Wedge' ? -0.75 * rank : 0;
    const across = shape === 'Column' ? 0 : (i % 2 ? 1 : -1) * rank * (shape === 'Wedge' ? 0.66 : 1);
    return [spacing * (ahead * c - across * s), spacing * (ahead * s + across * c), 0];
  });
}

/** A rendezvous phases around the central body instead of interpolating
 * through it. The eased rotation and translation finish at zero relative speed. */
export class Station {
  private readonly axis: Vector3;
  private readonly angle: number;
  private readonly shift: Vec3;
  readonly duration: number;
  readonly end: number;

  constructor(
    readonly start: number,
    private readonly body: number,
    centre: Vec3,
    previous: Vec3,
    private readonly from: Vec3,
    readonly offset: Vec3,
  ) {
    const a = new Vector3(...centre),
      b = new Vector3(...previous);
    this.axis = new Vector3().crossVectors(a, b);
    if (this.axis.lengthSq() < 1e-10) {
      this.axis.set(0, 0, 1).cross(a);
      if (this.axis.lengthSq() < 1e-10) this.axis.set(1, 0, 0);
    }
    this.axis.normalize();
    this.angle = a.equals(b) ? 0 : a.angleTo(b);
    this.shift = subtract(offset, from);
    const arc = this.angle * a.length() + Math.hypot(...this.shift);
    this.duration = arc < 1e-5 ? 0 : Math.ceil(Math.sqrt((12 * arc) / MAX_THRUST));
    this.end = start + this.duration;
  }

  private motion(t: number) {
    const u = Math.max(0, Math.min(1, (t - this.start) / this.duration));
    return { progress: u * u * (3 - 2 * u), rate: (6 * u * (1 - u)) / this.duration };
  }

  position(base: Vec3, t: number, g: Propagator): Vec3 {
    if (t >= this.end) return add(base, this.offset);
    g.seek(t);
    const origin = g.position(this.body);
    const { progress } = this.motion(t);
    const r = new Vector3(...subtract(base, origin)).applyAxisAngle(this.axis, this.angle * (1 - progress));
    return r
      .add(new Vector3(...add(origin, this.from)))
      .addScaledVector(new Vector3(...this.shift), progress)
      .toArray();
  }

  state(base: State, g: Propagator): State {
    const t = base.elapsed;
    const position = this.position(base.position, t, g);
    if (t >= this.end) return { ...base, position };
    const { progress, rate } = this.motion(t);
    const centre = g.position(this.body);
    const drift = g.velocity(this.body, t);
    const rotate = (p: Vec3) => new Vector3(...p).applyAxisAngle(this.axis, this.angle * (1 - progress));
    const tangent = new Vector3().crossVectors(this.axis, rotate(subtract(base.position, centre)));
    const velocity = rotate(subtract(base.velocity, drift))
      .add(new Vector3(...drift))
      .addScaledVector(tangent, -this.angle * rate)
      .addScaledVector(new Vector3(...this.shift), rate)
      .toArray();
    return { ...base, position, velocity };
  }
}

export const offsetOf = (station?: Station) => station?.offset ?? zero;
