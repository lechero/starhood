import { Vector3 } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { norm } from '../lib/flight/navigation';
import { Propagator, subtract } from '../lib/flight/propagator';
import type { DeckStatus } from './ship-ports';
import { motionAt, thrustEffect } from './ship-speed';
import { flipProgress, turnProfile } from '../lib/flight/steering';

// Station records store the relative velocity. Their acceleration is the
// host ephemeris acceleration plus the centripetal term of the orbit.
function referenceAcceleration(s: DeckStatus, gravity: Propagator, id: string, position?: Vec3): Vec3 {
  if (id === 'sun') return [0, 0, 0];
  const index = gravity.layout.indexOf(id);
  const a = gravity.bodyAcceleration(3 * index, s.state.elapsed);
  if (!position) return a;
  const offset = subtract(position, gravity.position(3 * index));
  const rate2 = gravity.mu[index] / norm(offset) ** 3;
  return a.map((v, i) => v - rate2 * offset[i]) as Vec3;
}

// Compute in translating frames with nonrotating ecliptic axes. A port
// can be accelerating even when its speed around the host is constant.
export function flightDynamics(s: DeckStatus, frame: string, gravity: Propagator, flightGravity = gravity) {
  const relative = motionAt(s, frame);
  const station = frame === 'station' ? s.destination : frame === 'departure' ? s.departure : null;
  const ref = referenceAcceleration(s, gravity, station?.port.id ?? frame, station?.position);
  const phase = s.preview || s.phase;
  const t = s.state.elapsed;
  const attached = s.local && (phase === 'arrived' || phase === 'parked' || phase === 'waiting');
  const field = attached
    ? referenceAcceleration(s, gravity, s.local!.port.id, s.state.position)
    : flightGravity.accelerationAt(s.state.position, t);
  const thrust = s.motion.acceleration;
  const drift = subtract(field, ref);
  const total = drift.map((x, i) => x + thrust[i]) as Vec3;
  const moving = relative.speed >= 1e-6;
  const bow = new Vector3(1, 0, 0).applyQuaternion(s.motion.pose);
  const angle = moving ? (bow.angleTo(new Vector3(...relative.velocity)) * 180) / Math.PI : null;
  // At zero relative velocity the forward derivative is |a|. There is
  // no track axis to project the individual terms onto in this case.
  const rate = thrustEffect(relative.velocity, total);
  const engine = moving ? thrustEffect(relative.velocity, thrust) : null;
  const turn = phase === 'flipping' && s.course ? turnProfile(flipProgress(s.course, t)) : null;
  const spin = Math.hypot(s.motion.yawTorque, s.motion.pitchTorque, s.motion.rollTorque);
  const rcs = s.motion.jets
    ? phase === 'accelerating'
      ? 'Release'
      : 'Capture'
    : turn
      ? turn.torque > 0
        ? 'Spin up'
        : turn.torque < 0
          ? 'Arrest'
          : 'Free turn'
      : spin < 0.003
        ? 'Idle'
        : Math.abs(s.motion.rollTorque) > 0.003
          ? 'Level'
          : 'Trim';
  return { relative, angle, rate, engine, rcs, thrust, drift, total };
}
