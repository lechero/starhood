import { Quaternion, Vector3 } from 'three';
import { DEG } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';

/** Local +X points forward, +Y to port and +Z out through the canopy. */
export class Attitude {
  readonly orientation = new Quaternion();
  private readonly axis = new Vector3();
  private readonly delta = new Quaternion();
  private readonly nose = new Vector3();

  constructor(heading: number) {
    this.orientation.setFromAxisAngle(this.axis.set(0, 0, 1), heading);
  }

  get forward(): Vector3 {
    return this.nose.set(1, 0, 0).applyQuaternion(this.orientation);
  }

  get heading(): number {
    const nose = this.forward;
    return Math.atan2(nose.y, nose.x);
  }

  /** Post-multiply for local rotation. A bank changes the next pitch and yaw axes. */
  rotate(pitch: number, yaw: number, roll: number) {
    const angle = Math.hypot(pitch, yaw, roll);
    if (!angle) return;
    this.axis.set(roll, -pitch, yaw).normalize();
    this.orientation.multiply(this.delta.setFromAxisAngle(this.axis, angle)).normalize();
  }

  /** The shortest rotation onto the velocity preserves bank through the poles. */
  align(velocity: Vec3) {
    this.axis.fromArray(velocity);
    if (this.axis.lengthSq() < 1e-14) return;
    this.orientation.premultiply(this.delta.setFromUnitVectors(this.forward, this.axis.normalize())).normalize();
  }

  angles() {
    const nose = this.forward;
    const port = new Vector3(0, 1, 0).applyQuaternion(this.orientation);
    const up = new Vector3(0, 0, 1).applyQuaternion(this.orientation);
    return {
      heading: (this.heading / DEG + 360) % 360,
      pitch: Math.atan2(nose.z, Math.hypot(nose.x, nose.y)) / DEG,
      roll: Math.atan2(port.z, up.z) / DEG,
    };
  }
}
