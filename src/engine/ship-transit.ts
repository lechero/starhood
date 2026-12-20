import { Matrix4, Quaternion, Vector3 } from 'three';
import { sampleCourse, type Course } from '../lib/flight/navigation';
import { subtract } from '../lib/flight/propagator';
import { earthFrame } from './ship-rendezvous';
import { playback, secondsAt } from '../lib/flight/playback';
import { PORT_SECONDS, portThrust, terminalTime } from '../lib/flight/terminal';
import { portCue } from '../lib/flight/ship-playback';
import type { LocalStation } from './ship-ports';
import type { ShipStatus } from './ship-session';

const smooth = (t: number) => t * t * (3 - 2 * t);
const trimStart = 0.16;
const trimCount = 8;
const trimSpan = (1 - trimStart) / trimCount;

const forward = new Vector3(1, 0, 0);
const up = new Vector3(0, 0, 1);
const port = new Vector3(0, 1, 0);
const unit = (value: number) => Math.max(0, Math.min(1, value));

export function flipProgress(c: Course, t: number) {
  return unit((t - c.flip) / (c.brake - c.flip));
}

// Sinusoidal torque pulses spin the hull up, leave it in free rotation,
// then arrest it. The integral of the angular rate is the displayed turn.
export function turnProfile(u: number) {
  const ramp = 0.32;
  const edge = Math.min(u, 1 - u);
  const x = Math.min(1, edge / ramp);
  const distance = (edge >= ramp ? edge - ramp / 2 : (ramp / 2) * (x - Math.sin(Math.PI * x) / Math.PI)) / (1 - ramp);
  return {
    fraction: u <= 0.5 ? distance : 1 - distance,
    torque: edge >= ramp ? 0 : Math.sin(Math.PI * x) * (u < 0.5 ? 1 : -1),
  };
}

// Match the frame of the plotted route. An Earth–Moon transfer would
// otherwise show the motion of the whole system around the Sun.
function trackFrame(flight: Course) {
  return earthFrame(flight) ? 'earth' : 'sun';
}

function trackAt(c: Course, t: number) {
  const v = new Vector3(...sampleCourse(c, t).velocity);
  if (earthFrame(c)) {
    // The Earth ephemeris is stored alongside each integrated waypoint.
    const i = Math.max(
      1,
      c.samples.findIndex((sample) => sample.elapsed >= t),
    );
    const dt = c.samples[i].elapsed - c.samples[i - 1].elapsed;
    v.addScaledVector(new Vector3(...subtract(c.earthPath[i], c.earthPath[i - 1])), -1 / dt);
  }
  return v.lengthSq() > 1e-14 ? v.normalize() : new Vector3(...c.outbound).normalize();
}

// The cinematic camera and jets use the same track-to-braking turn as the hull.
function maneuver(c: Course) {
  const outbound = new Vector3(...c.outbound).normalize();
  const x = trackAt(c, c.flip);
  // Sample the changing ballistic tangent in the same frame as the bow.
  // Mid-coast corrections are pure couples, with no change to the orbit.
  const trims = Array.from({ length: trimCount }, (_, i) => {
    const at = (step: number) => trackAt(c, c.cutoff + (c.flip - c.cutoff) * (trimStart + step * trimSpan));
    return at(i).cross(at(i + 1));
  });
  const end = new Vector3(...c.inbound).normalize();
  const turn = new Quaternion().setFromUnitVectors(x, end);
  const axis = new Vector3(turn.x, turn.y, turn.z);
  const entryYaw = Math.atan2(x.y, x.x);
  const base = hullPose(Math.atan2(outbound.y, outbound.x), Math.asin(outbound.z), new Quaternion());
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
    entry: x,
    trims,
    turn,
    outbound,
    entryYaw,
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
const direction = new Vector3(),
  frameVelocity = new Vector3(),
  rotation = new Quaternion(),
  arc = new Quaternion();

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
    jets: [number, number, number] | null = null,
    drive = 0,
    drivePhase = 0,
    pulse = 0;
  let dockFit = 0,
    berthYaw = 0,
    berthPitch = 0;
  const phase = s.preview || s.phase;
  const shot = flight && flipShot(flight);
  if (flight && shot && phase === 'coasting') {
    const earth = earthFrame(flight) && s.bodies.find((site) => site.body.id === 'earth');
    const v = direction.fromArray(s.state.velocity);
    if (earth) v.sub(frameVelocity.fromArray(earth.velocity));
    if (v.lengthSq() > 1e-14) {
      // Settle from the departure burn into prograde during the first
      // part of coast. Derive the pose from flight time for reversible seeks.
      const u = unit((t - flight.cutoff) / ((flight.flip - flight.cutoff) * trimStart));
      const turn = rotation.setFromUnitVectors(shot.outbound, v.normalize());
      if (u < 1) v.copy(shot.outbound).applyQuaternion(arc.identity().slerp(turn, smooth(u)));
      heading = Math.atan2(v.y, v.x);
      pitch = Math.atan2(v.z, Math.hypot(v.x, v.y));
      if (u < 1) {
        const torque =
          Math.sin(2 * Math.PI * u) * Math.min(2.6, 1 / Math.max(1e-6, Math.hypot(turn.x, turn.y, turn.z)));
        yawTorque = turn.z * torque;
        pitchTorque = (turn.x * Math.sin(heading) - turn.y * Math.cos(heading)) * torque;
        pulse = u * 5;
      } else {
        const part = ((t - flight.cutoff) / (flight.flip - flight.cutoff) - trimStart) / trimSpan;
        const i = Math.max(0, Math.min(trimCount - 1, Math.floor(part)));
        const trim = shot.trims[i];
        const cycle = unit((part - i) * 1.6);
        const torque = turnProfile(cycle).torque * Math.min(800, 0.52 / Math.max(1e-8, trim.length()));
        yawTorque = trim.z * torque;
        pitchTorque = (trim.x * Math.sin(heading) - trim.y * Math.cos(heading)) * torque;
        pulse = cycle * 2;
      }
    }
  }
  if (flight && shot && phase === 'flipping') {
    const u = flipProgress(flight, t);
    const turn = turnProfile(u);
    const nose = direction.copy(shot.entry).applyQuaternion(rotation.identity().slerp(shot.turn, turn.fraction));
    heading = Math.atan2(nose.y, nose.x);
    pitch = Math.atan2(nose.z, Math.hypot(nose.x, nose.y));
    // When the nose crosses ecliptic north, the horizontal projection
    // becomes singular. Carry the turn through that region on its yaw arc.
    const expected = shot.entryYaw + shot.sweep * turn.fraction;
    heading = expected + wrap(heading - expected) * ease(Math.abs(shot.axis.z) / 0.25);
    const torque = turn.torque * Math.min(1, shot.angle / 45);
    yawTorque = torque * (Math.abs(shot.axis.z) < 0.25 ? Math.sign(shot.sweep) : shot.axis.z);
    pitchTorque = torque * (shot.axis.x * Math.sin(heading) - shot.axis.y * Math.cos(heading));
    pulse = u * 10;
  }
  if (berth) {
    const [x, y, z] = berth.tangent;
    berthYaw = Math.atan2(y, x);
    berthPitch = Math.atan2(z, Math.hypot(x, y));
    const gap = Math.sqrt(berth.range);
    // Turn clear of the collar before rotating. Anchor the winding to
    // ignition/capture so a moving berth cannot reverse a half turn at ±π.
    const launching = phase === 'accelerating';
    const terminal = flight && (launching || phase === 'braking') && terminalTime(flight.portArcs, launching);
    const separation = terminal ? (launching ? t - flight.departure : flight.arrival - t) / PORT_SECONDS : 0;
    const away = terminal ? unit(2 * separation - 1) : unit((gap - 1) / 8);
    dockFit = 1 - smooth(away);
    // The projected orbit can run clockwise (e.g. Venus). Choose the
    // tangent on the same side of the radial as the moving station.
    const [rx, ry] = berth.towardBody;
    const sense = Math.sign(x * ry - y * rx);
    const anchor =
      shot && (launching || phase === 'braking')
        ? (launching ? shot.release : shot.capture) - (sense * Math.PI) / 2
        : berthYaw;
    const delta = wrap(anchor - heading) + wrap(berthYaw - anchor);
    if (flight && s.burn > 0) {
      const torque = Math.sin(away * 2 * Math.PI) * (launching ? -1 : 1);
      yawTorque = torque * unit(Math.abs(delta)) * Math.sign(delta);
      pitchTorque = torque * Math.sin(berthPitch - pitch);
      translation = terminal
        ? ease(separation * 10) * (1 - ease((separation - 0.96) / 0.04))
        : ease(gap / 0.2) * (1 - ease((gap - 1) / 1.4));
      pulse = (launching ? 1 : -1) * (gap < 1 ? gap * 10 : 10 + away * 6);
    }
    heading += delta * dockFit;
    pitch += (berthPitch - pitch) * dockFit;
  }
  if (flight && s.burn > 0) {
    const braking = phase === 'braking';
    if (portThrust(flight, t)) {
      // Resolve the inertial thrust vector in the turning hull's frame.
      // Nozzle exhaust points opposite the required acceleration.
      jets = direction
        .fromArray(braking ? flight.inbound : flight.outbound)
        .normalize()
        .applyQuaternion(hullPose(heading, pitch, rotation).invert())
        .multiplyScalar(-translation)
        .toArray();
    } else {
      const start = braking ? flight.brake : flight.departure + terminalTime(flight.portArcs, true);
      const end = braking ? flight.arrival - terminalTime(flight.portArcs, false) : flight.cutoff;
      drivePhase = unit((t - start) / (end - start));
      const ignition = Math.min(1, (end - start) * 0.02);
      drive = ease(Math.min(t - start, end - t) / ignition) * (1 - dockFit);
    }
  }
  return {
    heading: wrap(heading),
    pitch,
    dockFit,
    berthYaw,
    berthPitch,
    trackFrame:
      flight && phase !== 'parked' && phase !== 'arrived' && phase !== 'waiting'
        ? trackFrame(flight)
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
