import { Matrix4, Quaternion, Vector3 } from 'three';
import { norm, type Course } from '../lib/flight/navigation';
import { playback, secondsAt } from '../lib/flight/playback';
import { smooth } from './ship-tactical';

const forward = new Vector3(1, 0, 0);
const up = new Vector3(0, 0, 1);
const port = new Vector3(0, 1, 0);
const unit = (value: number) => Math.max(0, Math.min(1, value));

export function flipProgress(c: Course, t: number) {
  return unit((t - c.flip) / (c.brake - c.flip));
}

// Map the same turn as Attitude.turn, including its axis for antipodal vectors.
// The camera looks along that axis while the hull rotates in the image plane.
function maneuver(c: Course) {
  const x = new Vector3(...c.outbound).normalize();
  const end = new Vector3(...c.inbound).normalize();
  const turn = new Quaternion().setFromUnitVectors(x, end);
  const axis = new Vector3(turn.x, turn.y, turn.z);
  const base = new Quaternion().setFromUnitVectors(forward, x);
  const canopy = up.clone().applyQuaternion(base);
  if (axis.lengthSq() < 1e-14) axis.copy(canopy);
  axis.normalize();
  const normal = axis.clone();
  if (normal.dot(canopy) < 0) normal.negate();
  const y = new Vector3().crossVectors(normal, x).normalize();
  const broadside = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, normal));
  // A slight cant keeps the upper deck and the side of the hull visible.
  broadside.multiply(new Quaternion().setFromAxisAngle(forward, 0.24));
  broadside.multiply(new Quaternion().setFromAxisAngle(up, -0.18));
  return {
    base,
    broadside,
    axis,
    angle: (x.angleTo(end) * 180) / Math.PI,
    start: secondsAt(c, c.flip),
    end: secondsAt(c, c.brake),
    // About one kilometre out under the planned deceleration. Bound the
    // shot to the braking interval for very short or low-thrust approaches.
    dock: secondsAt(c, Math.max(c.brake, c.arrival - Math.sqrt(2 / norm(c.inbound)))),
  };
}
const maneuvers = new WeakMap<Course, ReturnType<typeof maneuver>>();
export function flipShot(c: Course) {
  let shot = maneuvers.get(c);
  if (!shot) {
    shot = maneuver(c);
    maneuvers.set(c, shot);
  }
  return shot;
}

export function flipCue(c: Course) {
  return Math.max(0, flipShot(c).start - 1.6) / playback(c).total;
}

export function dockingCue(c: Course) {
  return flipShot(c).dock / playback(c).total;
}

// Stretch the preview's turn to six seconds. Consume any remainder on the
// normal preview clock, so crossing either boundary is independent of frame rate.
export function cinematicStep(c: Course, elapsed: number, dt: number) {
  const { start, end, dock } = flipShot(c);
  const at = secondsAt(c, elapsed);
  if (at + dt > dock) {
    const before = Math.max(0, dock - at);
    const rate = Math.min(1, (playback(c).total - dock) / 7);
    return before + (dt - before) * rate;
  }
  if (at >= end || at + dt <= start || end <= start) return dt;
  const before = Math.max(0, start - at);
  const rate = (end - start) / 6;
  const slow = Math.min(dt - before, (end - Math.max(at, start)) / rate);
  return dt - slow + slow * rate;
}

// The manual views share a level heading. Only the director follows the full
// flight attitude. Never feed a display pose back into flight.
export function overheadPose(heading: number, out: Quaternion) {
  return out.setFromAxisAngle(up, heading);
}

// Rotate about ecliptic north, then tilt around the screen's horizontal axis.
// Unlike lookAt, this is well-defined at the pole and matches the dial exactly.
const tilt = new Quaternion();
export function shipOrbit(azimuth: number, polar: number, out: Quaternion) {
  return out.setFromAxisAngle(up, azimuth).multiply(tilt.setFromAxisAngle(forward, polar));
}

export class TransitCamera {
  readonly orientation = new Quaternion();
  private readonly offset = new Quaternion();

  // All tracking motion is a function of course time. Pausing, seeking and
  // restoring the same instant produce the same shot.
  frame(c: Course, t: number, arrival: Quaternion, reduced: boolean) {
    const { base, broadside } = flipShot(c);
    if (reduced) {
      this.orientation.copy(broadside);
      return 1.18;
    }
    const launch = smooth(unit((t - c.departure) / (c.cutoff - c.departure)));
    const coast = smooth(unit((t - c.cutoff) / (c.flip - c.cutoff)));
    const approach = smooth(unit((t - c.brake) / (c.arrival - c.brake)));
    const align = smooth(unit((coast - 0.28) / 0.66));
    // Stern chase, lateral tracking pass, then a stationary flip camera.
    this.orientation
      .copy(base)
      .multiply(this.offset.setFromAxisAngle(up, -1.04 + 0.48 * launch + 1.05 * coast))
      .multiply(this.offset.setFromAxisAngle(forward, 1.14 - 0.29 * coast))
      .slerp(broadside, align)
      .slerp(arrival, approach);
    return 1.14 + 0.24 * launch - 0.24 * coast + 0.19 * approach;
  }

  adjust(azimuth: number, polar: number) {
    this.orientation
      .multiply(this.offset.setFromAxisAngle(port, azimuth))
      .multiply(this.offset.setFromAxisAngle(forward, polar - Math.PI / 2));
  }
}
