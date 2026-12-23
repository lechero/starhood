import { Euler, Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { drive, gravity, physicsStep as dt, type DriveState } from './flight-physics';

/** What the pilot asks for. Each axis runs from -1 to 1. */
export interface Stick {
  /** Main drive ahead, or the retro thrusters. */
  thrust: number;
  /** Sideways, positive to starboard. */
  strafe: number;
  /** Positive up through the canopy. */
  lift: number;
  /** Positive brings the nose up. */
  pitch: number;
  /** Positive swings the nose to starboard. */
  yaw: number;
  /** Positive drops the starboard wing. */
  roll: number;
  /** Full military power instead of cruise. */
  boost: boolean;
  /** Kill all velocity against the carrier. */
  brake: boolean;
}
export const idle = (): Stick => ({
  thrust: 0,
  strafe: 0,
  lift: 0,
  pitch: 0,
  yaw: 0,
  roll: 0,
  boost: false,
  brake: false,
});

/** The keys of a pilot, by their place on the keyboard. */
export const pilotKeys = {
  KeyW: 'Thrust ahead',
  KeyS: 'Reverse',
  KeyA: 'Slide to port',
  KeyD: 'Slide to starboard',
  KeyR: 'Rise',
  KeyF: 'Sink',
  KeyQ: 'Roll left',
  KeyE: 'Roll right',
  ArrowUp: 'Nose up',
  ArrowDown: 'Nose down',
  ArrowLeft: 'Turn to port',
  ArrowRight: 'Turn to starboard',
  ShiftLeft: 'Full power',
  ShiftRight: 'Full power',
  KeyX: 'Brake to rest',
} as const;
export type PilotKey = keyof typeof pilotKeys;
export const isPilotKey = (code: string): code is PilotKey => code in pilotKeys;

/** The stick a set of held keys asks for. Opposite keys cancel. */
export function stickFrom(held: ReadonlySet<string>): Stick {
  const axis = (plus: string, minus: string) => Number(held.has(plus)) - Number(held.has(minus));
  return {
    thrust: axis('KeyW', 'KeyS'),
    strafe: axis('KeyD', 'KeyA'),
    lift: axis('KeyR', 'KeyF'),
    pitch: axis('ArrowUp', 'ArrowDown'),
    yaw: axis('ArrowRight', 'ArrowLeft'),
    roll: axis('KeyE', 'KeyQ'),
    boost: held.has('ShiftLeft') || held.has('ShiftRight'),
    brake: held.has('KeyX'),
  };
}

/** Turn rates at full deflection, radians a second about the roll, pitch and yaw axes. */
export const turnRates = { roll: 2.2, pitch: 1.15, yaw: 0.9 };
/** Cruise holds the drive to a third, so a tap of the key is a small correction. */
export const cruise = 1 / 3;
/** The thrusters that slide, lift and back the craft give half of the main drive. */
export const trim = 0.5;
/** Seconds for the attitude jets to reach the rate the stick asks for. */
const response = 0.14;
/** Left in the tank when the autopilot takes her home: enough to stop, cross to the carrier and land. */
export const pilotReserve = (speed: number) => speed + 400;

const zero: Vec3 = [0, 0, 0];
const power = (a: number) => Math.tanh(Math.max(0, a) / (gravity * 0.75));

/**
 * A craft under the pilot's hand. Local +X is the nose, +Y the port wing and
 * +Z the canopy. The attitude turns on its own jets and costs no fuel. Every
 * change of velocity goes through the same drive as the autopilot, so the
 * same limits and the same tank apply.
 */
export class Helm {
  readonly orientation = new Quaternion();
  /** Body rates about the nose, the port wing and the canopy. */
  readonly spin = new Vector3();
  stick: Stick = idle();
  private readonly step = new Quaternion();
  private readonly axis = new Vector3();
  private readonly push = new Vector3();
  private readonly euler = new Euler();

  constructor(pose: { yaw: number; pitch: number; bank: number }) {
    this.orientation.setFromEuler(this.euler.set(pose.bank, -pose.pitch, pose.yaw, 'ZYX'));
  }

  /** One physics step: turn, then burn. */
  fly(body: DriveState, limitG: number) {
    const s = this.stick;
    const ease = 1 - Math.exp(-dt / response);
    this.spin.x += (s.roll * turnRates.roll - this.spin.x) * ease;
    this.spin.y += (-s.pitch * turnRates.pitch - this.spin.y) * ease;
    this.spin.z += (-s.yaw * turnRates.yaw - this.spin.z) * ease;
    const rate = this.spin.length();
    if (rate > 1e-9)
      this.orientation
        .multiply(this.step.setFromAxisAngle(this.axis.copy(this.spin).divideScalar(rate), rate * dt))
        .normalize();
    const main = (s.boost ? 1 : cruise) * limitG;
    if (s.brake) return drive(body, zero, main);
    this.push
      .set(s.thrust > 0 ? s.thrust : s.thrust * trim, -s.strafe * trim, s.lift * trim)
      .applyQuaternion(this.orientation);
    const share = this.push.length();
    // Coasting is the same step as a burn of no length.
    if (share < 1e-9) return drive(body, body.velocity, 0);
    const kick = main * gravity * dt;
    drive(
      body,
      [
        body.velocity[0] + this.push.x * kick,
        body.velocity[1] + this.push.y * kick,
        body.velocity[2] + this.push.z * kick,
      ],
      main * share,
    );
  }

  /** The angles the airframe is drawn with. */
  angles() {
    this.euler.setFromQuaternion(this.orientation, 'ZYX');
    return { yaw: this.euler.z, pitch: -this.euler.y, bank: this.euler.x };
  }

  /** Which nozzles fire for an acceleration in the carrier's frame, metres a second squared. */
  plumes(acceleration: Vec3) {
    const a = this.push.fromArray(acceleration).applyQuaternion(this.step.copy(this.orientation).invert());
    return {
      thrust: power(a.x),
      brake: power(-a.x),
      lift: power(a.z),
      down: power(-a.z),
      lateral: Math.tanh(a.y / gravity),
    };
  }
}
