import { G } from './controls';
import { ENGINES, type Weapon } from './missile';

export const COMBAT_STEP = 5;
export const RELOAD = 75;
export const MAX_WAVES = 3;

/** Approximate flight times for the game's boost and cruise phases.
 * The actual shots still fly under gravity and may miss or hit a body. */
export function flightTime(distance: number, kind: Weapon = 'missile') {
  const { g, speed } = ENGINES[kind];
  if (!g) return distance / speed;
  const boost = speed / (g * G);
  const boosted = (boost * speed) / 2;
  return distance < boosted ? Math.sqrt((2 * distance) / (g * G)) : boost + (distance - boosted) / speed;
}

export interface Launcher {
  id: number;
  distance: number;
}

export function timing(group: Launcher[], sync: boolean) {
  const longest = Math.max(0, ...group.map((ship) => flightTime(ship.distance)));
  return group.map(({ id, distance }) => {
    const duration = flightTime(distance);
    const delay = sync ? COMBAT_STEP * Math.round((longest - duration) / COMBAT_STEP) : 0;
    return { id, delay, eta: delay + duration };
  });
}

export interface Release {
  owner: number;
  at: number;
  wave: number;
}

export interface Salvo {
  number: number;
  target: number;
  shots: Release[];
}

/** Orders keep identities and due times only. Sample the live launch state
 * when each shot leaves its ship. Positive order numbers belong to the player. */
export class Salvos {
  private readonly orders = new Map<number, Salvo>();
  private player = 0;
  private enemy = 0;

  schedule(now: number, target: number, group: Launcher[], waves: number, sync: boolean) {
    const number = target < 0 ? ++this.player : --this.enemy;
    const shots: Release[] = [];
    for (const { id, delay } of timing(group, sync)) {
      for (let wave = 0; wave < waves; wave++) {
        shots.push({ owner: id, at: now + delay + wave * RELOAD, wave: wave + 1 });
      }
    }
    shots.sort((a, b) => a.at - b.at);
    this.orders.set(number, { number, target, shots });
    return number;
  }

  has(owner: number) {
    for (const order of this.orders.values()) if (order.shots.some((shot) => shot.owner === owner)) return true;
    return false;
  }

  get pending() {
    return this.orders.size > 0;
  }

  cancel(number: number) {
    return number > 0 && this.orders.delete(number);
  }

  removeShip(id: number) {
    for (const order of this.orders.values()) {
      order.shots = order.shots.filter((shot) => shot.owner !== id);
      if (order.target === id || !order.shots.length) this.orders.delete(order.number);
    }
  }

  dispatch(now: number, fire: (order: Salvo, shot: Release) => boolean, only?: number) {
    for (const order of this.orders.values()) {
      if (only !== undefined && order.number !== only) continue;
      while (order.shots.length && order.shots[0].at <= now) {
        const shot = order.shots.shift()!;
        // A failed check stands this launcher down for the rest of the order.
        if (!fire(order, shot)) order.shots = order.shots.filter((other) => other.owner !== shot.owner);
      }
      if (!order.shots.length) this.orders.delete(order.number);
    }
  }

  friendly() {
    return [...this.orders.values()].filter((order) => order.number > 0);
  }
}
