import type { Vec3 } from '../astro/kepler';
import { subtract } from './propagator';

// Gameplay ranges in km. Emitted power increases with acceleration and
// falls off with distance squared. Passive listening never emits a signal.
export const QUIET_RANGE = 80_000;
export const PULSE_RANGE = 3_000_000;
export const BROADCAST_RANGE = 2 * PULSE_RANGE;
export const PULSE_COOLDOWN = 6 * 3600;
const BROADCAST_MEMORY = 3600;
export const passiveRange = (burn: number) => Math.hypot(QUIET_RANGE, 1_000_000 * Math.sqrt(Math.max(0, burn)));

export interface Signal {
  id: number;
  fleet?: number;
  quiet?: number;
  position: Vec3;
  burn: number;
  pulse: Pulse | null;
}

/** Engine burns overwhelm the signature reduction from silent running. */
export const signatureRange = (ship: Signal) => (ship.burn > 0 ? passiveRange(ship.burn) : (ship.quiet ?? QUIET_RANGE));

interface Fix {
  position: Vec3;
  distance: number;
}

export interface Pulse {
  time: number;
  echoes: Map<number, Fix>;
  heardBy: Map<number, Fix>;
}

export interface Contact extends Fix {
  id: number;
  source: 'Pulse' | 'Engine' | 'Passive' | 'Echo';
  age: number;
}

export function recharge(pulse: Pulse | null, now: number) {
  return pulse ? Math.max(0, pulse.time + PULSE_COOLDOWN - now) : 0;
}

/** Record both sides at transmission time. Flying into range later cannot
 * reveal a ship retroactively or move a recorded return. */
export function transmit(sender: Signal, ships: Signal[], time: number): Pulse {
  const pulse: Pulse = { time, echoes: new Map(), heardBy: new Map() };
  for (const other of ships) {
    if (other.id === sender.id) continue;
    const distance = Math.hypot(...subtract(sender.position, other.position));
    if (distance <= PULSE_RANGE) pulse.echoes.set(other.id, { distance, position: [...other.position] });
    if (distance <= BROADCAST_RANGE) pulse.heardBy.set(other.id, { distance, position: [...sender.position] });
  }
  return pulse;
}

export function readSensors(observer: Signal, ships: Signal[], now: number) {
  const contacts: Contact[] = [];
  const cooldown = recharge(observer.pulse, now);
  for (const other of ships) {
    if (other.id === observer.id) continue;
    const { id, pulse } = other;
    const distance = Math.hypot(...subtract(observer.position, other.position));
    const intercept = pulse?.heardBy.get(observer.id);
    const echo = observer.pulse?.echoes.get(id);
    if (pulse && intercept && now - pulse.time < BROADCAST_MEMORY) {
      contacts.push({ id, ...intercept, source: 'Pulse', age: now - pulse.time });
    } else if (distance <= signatureRange(other)) {
      contacts.push({ id, position: other.position, distance, source: other.burn > 0 ? 'Engine' : 'Passive', age: 0 });
    } else if (echo && observer.pulse && cooldown) {
      contacts.push({ id, ...echo, source: 'Echo', age: now - observer.pulse.time });
    }
  }
  return {
    contacts,
    cooldown,
    burn: observer.burn,
    signature: signatureRange(observer),
    broadcasting: !!observer.pulse && now - observer.pulse.time < BROADCAST_MEMORY,
    lastPulse: observer.pulse?.time ?? null,
    echoCount: cooldown ? observer.pulse!.echoes.size : 0,
  };
}
