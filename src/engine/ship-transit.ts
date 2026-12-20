import { Matrix4, Quaternion, Vector3 } from 'three';
import type { Course } from '../lib/flight/navigation';
import { playback, secondsAt } from '../lib/flight/playback';
import { portCue } from '../lib/flight/ship-playback';
import type { LocalStation } from './ship-ports';
import type { ShipStatus } from './ship-session';

const smooth = (t: number) => t * t * (3 - 2 * t);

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
  const outboundYaw = Math.atan2(x.y, x.x);
  const base = hullPose(outboundYaw, Math.atan2(x.z, Math.hypot(x.x, x.y)), new Quaternion());
  if (axis.lengthSq() < 1e-14) axis.copy(up).applyQuaternion(base);
  axis.normalize();
  const normal = axis.clone();
  if (normal.z < 0) normal.negate();
  const y = new Vector3().crossVectors(normal, x).normalize();
  const broadside = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, normal));
  // A slight cant keeps the upper deck and the side of the hull visible.
  broadside.multiply(new Quaternion().setFromAxisAngle(forward, 0.24));
  broadside.multiply(new Quaternion().setFromAxisAngle(up, -0.18));
  const sweep = Math.atan2(x.x * end.y - x.y * end.x, x.x * end.x + x.y * end.y);
  const first = Math.max(
    0,
    c.samples.findIndex((p) => p.elapsed === c.departure),
  );
  function radial(p: number[], host: number[]) {
    return Math.atan2(host[1] - p[1], host[0] - p[0]);
  }
  return {
    outboundYaw,
    sweep,
    release: radial(c.samples[first].position, c.originPath[first]),
    capture: radial(c.samples.at(-1)!.position, c.targetPath.at(-1)!),
    base,
    broadside,
    axis,
    angle: (x.angleTo(end) * 180) / Math.PI,
    start: secondsAt(c, c.flip),
    end: secondsAt(c, c.brake),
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
  return portCue(c, false, 1) / playback(c).total;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t: number) => smooth(unit(t));

// Local +X is the bow. Construct port from ecliptic north and the nose
// instead of applying an arbitrary shortest rotation from +X. That rotation
// can roll the ship upside down on westbound burns.
const pitchRotation = new Quaternion();
export function hullPose(heading: number, pitch: number, out: Quaternion) {
  return out.setFromAxisAngle(up, heading).multiply(pitchRotation.setFromAxisAngle(port, -pitch));
}

export function overheadPose(heading: number, out: Quaternion) {
  return hullPose(heading, 0, out);
}

// All views consume the same pose at the same instant, including a parked
// ship during a replan. Signed jet demands are in the hull's local frame.
export function shipMotion(s: ShipStatus, flight: Course | null | undefined, berth: LocalStation | null) {
  const t = s.state.elapsed;
  let heading = s.heading,
    pitch = (s.angles.pitch * Math.PI) / 180;
  let yawTorque = 0,
    pitchTorque = 0,
    translation = 0,
    drive = 0,
    drivePhase = 0,
    pulse = 0;
  let dockFit = 0,
    berthYaw = 0;
  const phase = s.preview || s.phase;
  const shot = flight && flipShot(flight);
  if (flight && shot && phase === 'flipping') {
    const u = flipProgress(flight, t);
    // When the nose crosses ecliptic north, the horizontal projection
    // becomes singular. Carry the turn through that region on its yaw arc.
    const expected = shot.outboundYaw + shot.sweep * smooth(u);
    heading = expected + wrap(heading - expected) * ease(Math.abs(shot.axis.z) / 0.25);
    const torque = Math.sin(2 * Math.PI * u) * Math.min(1, shot.angle / 45);
    yawTorque = torque * (Math.abs(shot.axis.z) < 0.25 ? Math.sign(shot.sweep) : shot.axis.z);
    pitchTorque = torque * (shot.axis.x * Math.sin(heading) - shot.axis.y * Math.cos(heading));
    pulse = u * 10;
  }
  if (berth) {
    const [x, y] = berth.towardBody;
    const radial = Math.atan2(y, x);
    berthYaw = radial - 1.21;
    const gap = Math.sqrt(berth.range);
    // Turn clear of the collar before rotating. Anchor the winding to
    // ignition/capture so a moving berth cannot reverse a half turn at ±π.
    const away = unit((gap - 1) / 8);
    dockFit = 1 - smooth(away);
    const launching = phase === 'accelerating';
    const anchor = shot && (launching || phase === 'braking') ? (launching ? shot.release : shot.capture) : radial;
    const delta = wrap(anchor - 1.21 - heading) + wrap(radial - anchor);
    if (flight && s.burn > 0) {
      const torque = Math.sin(away * 2 * Math.PI) * (launching ? -1 : 1);
      yawTorque = torque * unit(Math.abs(delta)) * Math.sign(delta);
      pitchTorque = -torque * Math.sin(pitch);
      translation = ease(gap / 0.2) * (1 - ease((gap - 1) / 1.4));
      pulse = (launching ? 1 : -1) * (gap < 1 ? gap * 10 : 10 + away * 6);
    }
    heading += delta * dockFit;
    pitch *= 1 - dockFit;
  }
  if (flight && s.burn > 0) {
    const start = phase === 'braking' ? flight.brake : flight.departure;
    const end = phase === 'braking' ? flight.arrival : flight.cutoff;
    drivePhase = unit((t - start) / (end - start));
    drive = ease(Math.min(drivePhase, 1 - drivePhase) / 0.055) * (1 - dockFit);
  }
  return {
    heading: wrap(heading),
    pitch,
    dockFit,
    berthYaw,
    yawTorque,
    pitchTorque,
    translation,
    drive,
    drivePhase,
    pulse,
  };
}

export type ShipMotion = ReturnType<typeof shipMotion>;

// Rotate about ecliptic north, then tilt around the screen's horizontal axis.
// Unlike lookAt, this is well-defined at the pole and matches the dial exactly.
const tilt = new Quaternion();
export function shipOrbit(azimuth: number, polar: number, out: Quaternion) {
  return out.setFromAxisAngle(up, azimuth).multiply(tilt.setFromAxisAngle(forward, polar));
}

// Retarget from the last displayed orientation, even if the previous
// camera move was interrupted. Consuming the remaining arc incrementally
// keeps a moving target from flipping the interpolation at the ±π seam.
export class CameraHandoff {
  private remaining = 0;
  private duration = 1;
  private readonly displayed = new Quaternion();

  begin(from: Quaternion, seconds: number) {
    this.displayed.copy(from);
    this.duration = this.remaining = seconds;
  }

  apply(target: Quaternion, dt: number, reduced: boolean) {
    if (reduced || this.remaining <= dt) {
      this.remaining = 0;
      return false;
    }
    const before = smooth(this.remaining / this.duration);
    this.remaining -= dt;
    const after = smooth(this.remaining / this.duration);
    target.copy(this.displayed.slerp(target, 1 - after / before));
    return true;
  }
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
