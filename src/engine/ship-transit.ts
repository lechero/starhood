import { Matrix4, Quaternion, Vector3 } from 'three';
import { earthFrame, type Course } from '../lib/flight/navigation';
import {
  berthFit,
  coursePose,
  courseTurn,
  hullPose,
  steeringDemand,
  flipProgress,
  turnProfile,
} from '../lib/flight/steering';
import { playback, secondsAt } from '../lib/flight/playback';
import { approachSeconds, enclosed } from '../lib/flight/ship-docking';
import { engineAim, PORT_SECONDS, portThrust, terminalTime, thrustAt } from '../lib/flight/terminal';
import { portCue } from '../lib/flight/ship-playback';
import type { LocalStation } from './ship-ports';
import type { ShipStatus } from './ship-session';

export { hullPose, flipProgress, turnProfile };

const smooth = (t: number) => t * t * (3 - 2 * t);
const forward = new Vector3(1, 0, 0);
const up = new Vector3(0, 0, 1);
const port = new Vector3(0, 1, 0);
const unit = (value: number) => Math.max(0, Math.min(1, value));

// Frame the very same rotation used by the autopilot.
function maneuver(c: Course) {
  const { entry: x, axis, base, radians } = courseTurn(c);
  const normal = axis.clone();
  if (normal.z < 0) normal.negate();
  const y = new Vector3().crossVectors(normal, x).normalize();
  const broadside = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, normal));
  // A slight cant keeps the upper deck and the side of the hull visible.
  broadside.multiply(new Quaternion().setFromAxisAngle(forward, 0.24));
  broadside.multiply(new Quaternion().setFromAxisAngle(up, -0.18));
  const first = Math.max(
    0,
    c.samples.findIndex((p) => p.elapsed === c.departure),
  );
  function radial(p: number[], host: number[]) {
    return Math.atan2(host[1] - p[1], host[0] - p[0]);
  }
  return {
    release: radial(c.samples[first].position, c.originPath[first]),
    capture: radial(c.samples.at(-1)!.position, c.targetPath.at(-1)!),
    base,
    broadside,
    angle: (radians * 180) / Math.PI,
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
export function overheadPose(heading: number, out: Quaternion) {
  return hullPose(heading, 0, out);
}

// All views consume the same pose at the same instant, including a parked
// ship during a replan. Signed jet demands are in the hull's local frame.
export function shipMotion(s: ShipStatus, flight: Course | null | undefined, berth: LocalStation | null) {
  const t = s.state.elapsed;
  let heading = s.heading,
    pitch = (s.angles.pitch * Math.PI) / 180;
  let rollTorque = 0,
    yawTorque = 0,
    pitchTorque = 0,
    translation = 0,
    jets: [number, number, number] | null = null,
    drive = 0,
    drivePhase = 0,
    pulse = 0;
  let dockFit = 0,
    berthYaw = 0,
    berthPitch = 0;
  const phase = s.preview || s.phase;
  const shot = flight && !flight.ports && flipShot(flight);
  const pose = new Quaternion();
  const maneuvering =
    flight && (phase === 'coasting' || phase === 'flipping' || phase === 'accelerating' || phase === 'braking');
  if (maneuvering) {
    coursePose(flight, t, pose);
    const nose = new Vector3(1, 0, 0).applyQuaternion(pose);
    heading = Math.atan2(nose.y, nose.x);
    pitch = Math.atan2(nose.z, Math.hypot(nose.x, nose.y));
    const torque = steeringDemand(flight, t, pose);
    yawTorque = torque.z;
    pitchTorque = -torque.y;
    rollTorque = torque.x;
    pulse =
      phase === 'flipping'
        ? flipProgress(flight, t) * 10
        : ((t - flight.cutoff) * 24) / Math.max(1, flight.flip - flight.cutoff);
  } else if (s.freeFlight) pose.copy(s.freeFlight.pose);
  else hullPose(heading, pitch, pose);
  if (berth) {
    const [x, y, z] = berth.tangent;
    berthYaw = Math.atan2(y, x);
    berthPitch = Math.atan2(z, Math.hypot(x, y));
    if (s.freeFlight) {
      dockFit = 1 - unit(berth.range / 4);
    } else if (!maneuvering) {
      dockFit = 1;
      heading = berthYaw;
      pitch = berthPitch;
      hullPose(heading, pitch, pose);
    } else if (flight.ports) {
      const seconds = phase === 'accelerating' ? t - flight.departure : flight.arrival - t;
      dockFit = berthFit(seconds);
      if (seconds < PORT_SECONDS) pulse = seconds / 10;
    } else {
      // Reconstruct pre-lateral saves without changing their solved path.
      const gap = Math.sqrt(berth.range);
      // Turn clear of the collar before rotating. Anchor the winding to
      // ignition/capture so a moving berth cannot reverse a half turn at ±π.
      const launching = phase === 'accelerating';
      const terminal = flight && (launching || phase === 'braking') && terminalTime(flight.portArcs, launching);
      const separation = terminal ? (launching ? t - flight.departure : flight.arrival - t) / PORT_SECONDS : 0;
      const away = terminal ? unit(2 * separation - 1) : unit((gap - 1) / 8);
      dockFit = 1 - turnProfile(away).fraction;
      // The projected orbit can run clockwise (e.g. Venus). Choose the
      // tangent on the same side of the radial as the moving station.
      const [rx, ry] = berth.towardBody;
      const sense = Math.sign(x * ry - y * rx);
      const anchor =
        shot && (launching || phase === 'braking')
          ? (launching ? shot.release : shot.capture) - (sense * Math.PI) / 2
          : berthYaw;
      const delta = wrap(anchor - heading) + wrap(berthYaw - anchor);
      if (flight && s.burn > 0 && dockFit > 0) {
        const torque = -turnProfile(away).torque;
        yawTorque = torque * unit(Math.abs(delta)) * Math.sign(delta);
        pitchTorque = torque * Math.sin(berthPitch - pitch);
        pulse = (launching ? 1 : -1) * (gap < 1 ? gap * 10 : 10 + away * 6);
      }
      heading += delta * dockFit;
      pitch += (berthPitch - pitch) * dockFit;
      if (dockFit > 0) hullPose(heading, pitch, pose);
    }
  }
  // A transfer arm takes the port rail. A slip or repair cradle needs
  // a stern-first approach along the same solved translation axis.
  if (!s.freeFlight && berth?.dock && enclosed(berth.dock) && dockFit > 0) {
    const leaving = phase === 'accelerating';
    const frame = leaving ? flight?.ports?.release : flight?.ports?.capture;
    if (maneuvering && frame) {
      // Hold the lane on its contact bearing through the full length of
      // the rails. Start turning only once the stern is outside the yard.
      berthYaw = Math.atan2(frame.outward[0], -frame.outward[1]);
      berthPitch = Math.asin(Math.max(-1, Math.min(1, frame.tangent[2])));
      const seconds = leaving ? t - flight.departure : flight.arrival - t;
      const clearAt = approachSeconds(berth.dock);
      const turn = turnProfile(unit((seconds - clearAt) / (PORT_SECONDS - clearAt)));
      dockFit = 1 - turn.fraction;
      const axis = engineAim(flight, leaving ? 'release' : 'capture');
      const target = hullPose(
        Math.atan2(axis[1], axis[0]),
        Math.atan2(axis[2], Math.hypot(axis[0], axis[1])),
        new Quaternion(),
      );
      hullPose(berthYaw, berthPitch, pose).multiply(new Quaternion().setFromAxisAngle(up, -Math.PI / 2));
      const rotation = pose.clone().invert().multiply(target);
      const torque = turn.torque * (rotation.w < 0 ? -1 : 1);
      yawTorque = torque * rotation.z;
      pitchTorque = -torque * rotation.y;
      rollTorque = torque * rotation.x;
      pose.slerp(target, turn.fraction);
    } else {
      pose.multiply(new Quaternion().setFromAxisAngle(up, (-Math.PI / 2) * dockFit));
    }
    const nose = forward.clone().applyQuaternion(pose);
    heading = Math.atan2(nose.y, nose.x);
    pitch = Math.atan2(nose.z, Math.hypot(nose.x, nose.y));
  }
  const acceleration =
    s.freeFlight?.acceleration ??
    (flight && s.burn > 0 ? thrustAt(flight, t) : ([0, 0, 0] as [number, number, number]));
  if (s.freeFlight && s.burn > 0) {
    const local = new Vector3(...acceleration).normalize().applyQuaternion(pose.clone().invert());
    drive = Math.max(0, local.x);
    translation = Math.min(1, s.burn);
    jets = local.negate().toArray();
  } else if (flight && s.burn > 0) {
    const braking = phase === 'braking';
    // Legacy saves have no separate port arcs. Resolve their original
    // impulse through the packs while the bow is still off-axis.
    if (portThrust(flight, t) || (!flight.portArcs && dockFit > 0)) {
      // The port thrusters stay on until the end of the solved impulse.
      translation = 1;
      jets = new Vector3(...acceleration).normalize().applyQuaternion(pose.clone().invert()).negate().toArray();
    } else {
      const arc = flight.burns?.find(b => b.start <= t && t < b.end);
      const start = arc?.start ?? (braking ? flight.brake : flight.departure + terminalTime(flight.portArcs, true));
      const end = arc?.end ?? (braking ? flight.arrival - terminalTime(flight.portArcs, false) : flight.cutoff);
      drivePhase = unit((t - start) / (end - start));
      // Retain a visible pilot flame throughout a sustained low-G burn.
      drive = flight.drive < 1 ? .2 + .8 * Math.sqrt(unit(s.burn)) : 1;
    }
  }
  return {
    pose,
    acceleration,
    rollTorque,
    heading: wrap(heading),
    pitch,
    dockFit,
    berthYaw,
    berthPitch,
    trackFrame:
      flight && phase !== 'parked' && phase !== 'arrived' && phase !== 'waiting'
        ? earthFrame(flight)
          ? 'earth'
          : 'sun'
        : (berth?.port.id ?? s.reference),
    yawTorque,
    pitchTorque,
    translation,
    jets,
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

// Project the bow onto the actual camera axes, including elevation.
export function screenDirection(heading: number, pitch: number, azimuth: number, polar: number) {
  const horizontal = Math.cos(pitch);
  return {
    x: horizontal * Math.cos(heading - azimuth),
    y: -horizontal * Math.sin(heading - azimuth) * Math.cos(polar) - Math.sin(pitch) * Math.sin(polar),
  };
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

// The coast velocity is independent of the attitude during the flip.
// Keep it on the long axis of the screen and leave the rotation visible.
// At cruise the camera eases from an aft quarter into a broadside view.
export function transitAngle(c: Course, t: number, aspect: number, fleet: boolean, reduced: boolean) {
  const { entry } = courseTurn(c);
  const yaw = Math.atan2(entry.y, entry.x);
  const coast = reduced || fleet ? 1 : smooth(unit((t - c.cutoff) / Math.max(1, c.flip - c.cutoff)));
  const portrait = smooth(unit((1.45 - aspect) / 0.9));
  const offset = fleet ? 0.37 : 0.31 + (1 - coast) * 0.51;
  return {
    azimuth: yaw - offset - portrait * (1.23 - offset),
    polar: fleet ? 0.52 : 1.06 - coast * 0.35,
  };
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
