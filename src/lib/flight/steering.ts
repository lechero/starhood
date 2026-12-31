import { Quaternion, Vector3 } from 'three';
import { TURN } from './maneuvers';
import { earthFrame, sampleCourse, type Course } from './navigation';
import { engineAim, PORT_SECONDS, steeredBow, terminalTime, type PortFrame } from './terminal';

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

// +X bow, +Y port, +Z deck normal. Level only when establishing a
// reference pose. Decomposing and rebuilding the quaternion mid-turn
// would introduce a spurious roll when the bow passes through a pole.
const pitchRotation = new Quaternion();
export function hullPose(heading: number, pitch: number, out: Quaternion) {
  return out.setFromAxisAngle(up, heading).multiply(pitchRotation.setFromAxisAngle(port, -pitch));
}

function level(v: Vector3, out: Quaternion) {
  return hullPose(Math.atan2(v.y, v.x), Math.atan2(v.z, Math.hypot(v.x, v.y)), out);
}

// Differentiate a quadratic through three ephemeris fixes. A single
// secant is the velocity at the midpoint and jumps at waypoint boundaries.
function trackAt(c: Course, t: number) {
  const v = new Vector3(...sampleCourse(c, t).velocity);
  if (earthFrame(c) && c.samples.length >= 3) {
    let a = 0,
      b = c.samples.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (c.samples[m].elapsed < t) a = m;
      else b = m;
    }
    const i = Math.max(1, Math.min(c.samples.length - 2, t - c.samples[a].elapsed < c.samples[b].elapsed - t ? a : b));
    const epoch = c.samples[i].elapsed;
    const before = epoch - c.samples[i - 1].elapsed,
      after = c.samples[i + 1].elapsed - epoch;
    const w = (before + 2 * (t - epoch)) / (before + after);
    const previous = c.earthPath[i - 1],
      here = c.earthPath[i],
      next = c.earthPath[i + 1];
    if (before > 0 && after > 0) {
      for (let j = 0; j < 3; j++) {
        const rate = ((1 - w) * (here[j] - previous[j])) / before + (w * (next[j] - here[j])) / after;
        v.setComponent(j, v.getComponent(j) - rate);
      }
    }
  }
  return (v.lengthSq() > 1e-14 ? v : v.fromArray(c.outbound)).normalize();
}

function planTurn(c: Course) {
  const entry = trackAt(c, c.flip);
  const end = new Vector3(...engineAim(c, 'brake')).normalize();
  const start = level(entry, new Quaternion());
  const axis = entry.clone().cross(end);
  const radians = Math.atan2(axis.length(), entry.dot(end));
  // Exactly antiparallel vectors do not determine a turning plane.
  // Choose yaw about deck normal, including for a vertical entry.
  if (axis.lengthSq() < 1e-24) axis.copy(up).applyQuaternion(start);
  else axis.normalize();
  const finish = new Quaternion().setFromAxisAngle(axis, radians).multiply(start);
  // A true fixed-axis turn can leave bank at ignition. Recover level about
  // the thrust axis, without disturbing either the nose or the burn.
  const roll = finish.clone().invert().multiply(level(end, new Quaternion()));
  const bank = 2 * Math.atan2(roll.x, roll.w);
  const correction = Math.atan2(Math.sin(bank), Math.cos(bank));
  const recovery = Math.min(c.brake - c.flip, (c.arrival - terminalTime(c.portArcs, false) - c.brake) * 0.5);
  const outbound = new Vector3(...engineAim(c, 'release')).normalize();
  return {
    entry,
    end,
    axis,
    radians,
    start,
    finish,
    correction,
    recovery,
    outbound,
    cutoff: new Vector3(...engineAim(c, 'cutoff')).normalize(),
    base: level(outbound, new Quaternion()),
  };
}

const turns = new WeakMap<Course, ReturnType<typeof planTurn>>();
export function courseTurn(c: Course) {
  let turn = turns.get(c);
  if (!turn) {
    turn = planTurn(c);
    turns.set(c, turn);
  }
  return turn;
}

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export function berthFit(secondsAway: number) {
  return 1 - turnProfile(unit((2 * secondsAway) / PORT_SECONDS - 1)).fraction;
}

// Propagate the station tangent in its inclined orbital plane. Hold the
// collar attitude through the first/last kilometre and choose the yaw
// winding at contact so a moving berth cannot reverse a turn at ±π.
function portPose(port: PortFrame, dt: number, thrust: Vector3, out: Quaternion, departing: boolean) {
  const phase = port.rate * dt;
  const tangent = new Vector3(...port.tangent)
    .multiplyScalar(Math.cos(phase))
    .addScaledVector(new Vector3(...port.radial), -Math.sin(phase));
  const fit = berthFit(departing ? dt : -dt);
  if (fit === 1) return level(tangent, out);
  const anchor = Math.atan2(port.tangent[1], port.tangent[0]);
  const yaw = Math.atan2(thrust.y, thrust.x);
  const pitch = Math.atan2(thrust.z, Math.hypot(thrust.x, thrust.y));
  const delta = wrap(anchor - yaw) + wrap(Math.atan2(tangent.y, tangent.x) - anchor);
  const tilt = Math.atan2(tangent.z, Math.hypot(tangent.x, tangent.y));
  return hullPose(yaw + delta * fit, pitch + (tilt - pitch) * fit, out);
}

const arc = new Quaternion();
const bow = new Vector3();
// Pose is a pure function of flight time, also for previews and rewinds.
// A flip reorients the thrust axis only. Velocity continues to evolve
// ballistically until the solved counterburn actually starts.
export function coursePose(c: Course, t: number, out: Quaternion) {
  const turn = courseTurn(c);
  if (c.ports?.release && t < c.departure + PORT_SECONDS)
    return portPose(c.ports.release, t - c.departure, turn.outbound, out, true);
  if (c.ports?.capture && t >= c.arrival - PORT_SECONDS)
    return portPose(c.ports.capture, t - c.arrival, new Vector3(...engineAim(c, 'capture')), out, false);
  if (t < c.cutoff)
    return c.steered?.length ? level(bow.set(...steeredBow(c, t)).normalize(), out) : out.copy(turn.base);
  if (t < c.flip) {
    if (c.burns?.length) {
      // Turn from the last commanded attitude to the next before ignition.
      // Hold the bow steady throughout each powered arc.
      out.copy(turn.base);
      for (const burn of c.burns) {
        if (t <= burn.start - TURN) return out;
        const pose = level(new Vector3(...burn.thrust).normalize(), new Quaternion());
        if (t < burn.start) return out.slerp(pose, turnProfile(1 - (burn.start - t) / TURN).fraction);
        out.copy(pose);
        if (t < burn.end) return out;
      }
      return out.slerp(turn.start, turnProfile(unit(1 - (c.flip - t) / TURN)).fraction);
    }
    const span = c.flip - c.cutoff;
    const u = unit((t - c.cutoff) / (0.16 * span));
    const track = trackAt(c, t);
    if (u < 1) {
      arc.setFromUnitVectors(turn.cutoff, track);
      track.copy(turn.cutoff).applyQuaternion(out.identity().slerp(arc, turnProfile(u).fraction));
    }
    // Ease the small remaining tracking rate to zero before the first
    // flip pulse. No discontinuity in pose or spin at the handoff.
    const settle = unit(1 - (c.flip - t) / Math.min(10, span * 0.1));
    if (settle > 0) track.lerp(turn.entry, settle * settle * (3 - 2 * settle)).normalize();
    return level(track, out);
  }
  if (t < c.brake) {
    const sweep = turnProfile(flipProgress(c, t)).fraction;
    return out.setFromAxisAngle(turn.axis, turn.radians * sweep).multiply(turn.start);
  }
  const u = turn.recovery > 0 ? unit((t - c.brake) / turn.recovery) : 1;
  out.copy(turn.finish).multiply(arc.setFromAxisAngle(forward, turn.correction * turnProfile(u).fraction));
  if (!c.steered?.length) return out;
  // Follow the thrust round as the ship settles into the well, and come out
  // of the burn level for the port.
  const from = c.brake + turn.recovery;
  bow.set(...steeredBow(c, t)).normalize();
  out.premultiply(arc.setFromUnitVectors(turn.end, bow));
  const settled = unit((t - from) / Math.max(1, c.arrival - terminalTime(c.portArcs, false) - from));
  return settled > 0 ? out.slerp(level(bow, arc), settled) : out;
}

// Signed angular acceleration about the instantaneous local axes. Coast
// tracking is nonuniform, so measure the change in angular velocity on
// the same time-parametrized curve the hull follows, never on frame dt.
export function steeringDemand(c: Course, t: number, pose: Quaternion) {
  const turn = courseTurn(c);
  if (t >= c.flip && t < c.brake) {
    const torque = turnProfile(flipProgress(c, t)).torque * Math.min(1, turn.radians / (Math.PI / 4));
    return turn.axis.clone().applyQuaternion(pose.clone().invert()).multiplyScalar(torque);
  }
  if (t >= c.brake && t < c.brake + turn.recovery) {
    const torque = turnProfile((t - c.brake) / turn.recovery).torque;
    return new Vector3(torque * Math.max(-1, Math.min(1, turn.correction)), 0, 0);
  }
  const gap = c.ports?.release && t < c.departure + PORT_SECONDS ? t - c.departure : c.arrival - t;
  const atPort = c.ports && gap >= 0 && gap < PORT_SECONDS;
  const h = atPort ? 0.1 : Math.min(30, (c.flip - c.cutoff) * 0.0005, t - c.cutoff, c.flip - t);
  if (h < 0.01) return new Vector3();
  const inverse = pose.clone().invert();
  const diff = (time: number) => {
    const q = coursePose(c, time, new Quaternion()).premultiply(inverse);
    return new Vector3(q.x, q.y, q.z).multiplyScalar((Math.sign(q.w) * 2) / (h * h));
  };
  const accel = diff(t + h).add(diff(t - h));
  // Compress the large dynamic range of trim pulses for display.
  const strength = accel.length();
  if (atPort) return accel.multiplyScalar(Math.min(1200, 1 / Math.max(1e-12, strength)));
  return accel.normalize().multiplyScalar(Math.min(0.55, Math.cbrt(strength * 1e7)));
}
