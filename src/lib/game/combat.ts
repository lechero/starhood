import { flak, mini, plasma, rail } from '~/engine/aurora/exercise';
import { eaglePose, ramp } from '~/engine/aurora/sortie';
import type { Patrol } from './patrol';

export const orders = ['fighters', 'rail', 'plasma', 'missiles', 'shields'] as const;
export type Order = (typeof orders)[number];
export const reloadTime = (level: number) => 1.15 - level * 0.2;
export const recharge = { plasma: 5, missiles: 8, shields: 12 };
export const shieldDuration = 4;
export const incoming = 0.85;
export const launchTime = 1.8;
const damage = { rail: 1, plasma: 3, missile: 1, torpedo: 2, eagle: 1, defense: 1, flak: 1 };
export type Point = { x: number; y: number; z: number };
export type Round = {
  kind: keyof typeof damage;
  from: Point;
  target: number;
  age: number;
  travel: number;
};
type Contact = Point & {
  id: number;
  a: number;
  health: number;
  armor: number;
  firesIn: number;
  hitAt: number;
  firedAt: number;
};
type Fighter = Point & {
  side: number;
  age: number;
  angle: number;
  bank: number;
  pitch: number;
  reload: number;
  target: number;
};
export interface Battle {
  time: number;
  contacts: Contact[];
  wing: Fighter[];
  rounds: Round[];
  cooldown: Record<Exclude<Order, 'fighters'>, number>;
  recall: number;
}

const center = { x: 50, y: 50, z: 0 };
// Scope coordinates are percentages. Both renderers and the flight computer
// use the same positions, even on a resize or while switching views.
function bearing(id: number, count: number, time: number) {
  const a = (id / count - 0.25) * 2 * Math.PI + 0.38 + time * 0.042;
  const r = 36 + 2.5 * Math.cos(id * 2 + time * 0.7);
  const z = 6 * Math.sin(id * 2.4 + time * 0.53) + 2;
  return { x: 50 + r * Math.cos(a), y: 50 + r * Math.sin(a), z, a };
}
export const raiderClass = (id: number) => (id % 2 ? 'takaran' : 'corinari');
export function battle(count = 0): Battle {
  return {
    contacts: Array.from({ length: count }, (_, id) => {
      const armor = raiderClass(id) === 'takaran' ? 4 : 3;
      return {
        ...bearing(id, count, 0),
        id,
        armor,
        health: armor,
        firesIn: 6 + id * 1.2,
        hitAt: -10,
        firedAt: -10,
      };
    }),
    cooldown: { rail: 0, plasma: 0, missiles: 0, shields: 0 },
    time: 0,
    wing: [],
    rounds: [],
    recall: 0,
  };
}
export const shieldTime = (b: Battle) => Math.max(0, b.cooldown.shields - (recharge.shields - shieldDuration));

// Account for rounds in flight so rapid orders don't all hit a doomed target.
function remaining(b: Battle, c: Contact) {
  return b.rounds.reduce((hp, shot) => (shot.target === c.id ? hp - damage[shot.kind] : hp), c.health);
}
function threats(b: Battle) {
  return b.contacts.filter((c) => c.health && remaining(b, c) > 0).sort((a, b) => a.firesIn - b.firesIn);
}
export const priority = (b: Battle) => threats(b)[0];

export function command(p: Patrol, order: Order, id?: number): Patrol {
  if (p.phase !== 'combat' || !p.contacts.some((c) => c.health)) return p;
  if (order === 'fighters') {
    if (p.wing.length) return p;
    const wing = [1, -1].map((side) => ({
      ...center,
      side,
      age: side === 1 ? 0 : -0.4,
      angle: -Math.PI / 2,
      bank: 0,
      pitch: 0,
      reload: 0,
      target: -1,
    }));
    return { ...p, wing };
  }
  if (p.cooldown[order] > 0) return p;
  const cooldown = { ...p.cooldown, [order]: order === 'rail' ? reloadTime(p.save.level) : recharge[order] };
  if (order === 'shields') return { ...p, cooldown, shields: Math.min(100, p.shields + 35) };

  const targets = threats(p);
  const rounds = [...p.rounds];
  if (order === 'rail') {
    const target = id == null ? targets[0] : p.contacts[id];
    if (!target?.health) return p;
    rounds.push({ kind: 'rail', target: target.id, age: 0, travel: rail.travel, from: center });
  } else if (order === 'plasma') {
    const target = targets.sort((a, b) => remaining(p, b) - remaining(p, a))[0];
    if (!target) return p;
    rounds.push({ kind: 'plasma', target: target.id, age: 0, travel: plasma.travel, from: center });
  } else {
    if (!targets.length) return p;
    targets.slice(0, 3).forEach((c, i) => {
      const heavy = raiderClass(c.id) === 'takaran' && remaining(p, c) >= 2;
      rounds.push({
        kind: heavy ? 'torpedo' : 'missile',
        target: c.id,
        age: -0.12 * i,
        travel: heavy ? 1.5 : 1.1,
        from: center,
      });
    });
  }
  return { ...p, cooldown, rounds };
}

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
function steer(f: Fighter, to: Point, speed: number, dt: number) {
  const delta = Math.atan2(to.y - f.y, to.x - f.x) - f.angle;
  const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  const rate = Math.max(-1, Math.min(1, turn * 2));
  f.bank += (rate * 0.85 - f.bank) * (1 - Math.exp(-dt * 6));
  f.angle += rate * dt * 4.2;
  f.x += Math.cos(f.angle) * speed * dt;
  f.y += Math.sin(f.angle) * speed * dt;
  // Cross the carrier above the flight deck. Match the target's altitude
  // during a run, banking back up as the Eagle breaks away.
  const climb = Math.max(-9, Math.min(9, (to.z - f.z) * 1.8));
  f.z += climb * dt;
  f.pitch += (Math.atan2(climb, Math.max(speed, 1)) - f.pitch) * (1 - Math.exp(-dt * 6));
  return turn;
}
// Use the carrier's catapult path until clear of the bow, then fly independent
// strafing runs. Keep a lock through the approach, break away after firing.
function flyWing(b: Battle, dt: number) {
  for (const f of b.wing) {
    f.age += dt;
    if (b.recall) {
      steer(f, { ...center, z: 4 }, distance(f, center) / Math.max(0.1, 1.6 - b.recall), dt);
      continue;
    }
    if (f.age <= launchTime) {
      const pose = launchPose(f);
      f.x = 50 - pose.y * 0.1;
      f.y = 50 - pose.x * 0.1;
      f.z = pose.z * 0.1;
      f.pitch = pose.pitch;
      f.angle = -Math.PI / 2 - pose.yaw;
      f.bank = pose.bank;
      continue;
    }
    f.reload = Math.max(0, f.reload - dt);
    if (f.reload > 1.65 || distance(f, center) > 42) {
      steer(f, { x: 50 - 14 * f.side, y: 50, z: 8 + 3 * f.side }, 23, dt);
      continue;
    }
    let target = b.contacts[f.target];
    if (!target?.health || remaining(b, target) <= 0) {
      const score = (c: Contact) => {
        const covered = b.wing.some((other) => other !== f && other.target === c.id);
        const acrossBow = f.age < launchTime + 0.6 && (c.x - 50) * f.side > 0;
        return distance(c, f) + (covered ? 42 : 0) + (acrossBow ? 28 : 0);
      };
      target = threats(b).sort((a, c) => score(a) - score(c))[0];
      if (!target) {
        steer(f, { ...center, z: 6 }, 15, dt);
        continue;
      }
      f.target = target.id;
    }
    // Slow down inside gun range so a fighter waiting on its reload can
    // finish turning toward the target instead of orbiting it indefinitely.
    const range = distance(f, target);
    const aim = distance(f, center) < 16 ? { ...target, z: 6 } : target;
    const turn = steer(f, aim, Math.min(22, Math.max(6, (range - 7) * 1.5)), dt);
    if (!f.reload && range < 23 && Math.abs(turn) < 0.5) {
      b.rounds.push({ kind: 'eagle', target: target.id, from: { x: f.x, y: f.y, z: f.z }, age: 0, travel: 0.36 });
      f.reload = 2.85;
      f.target = -1;
    }
  }
}

export const launchPhase = (f: Fighter) => (Math.max(0, f.age) * 0.55) / launchTime;
export const launchPose = (f: Fighter) => eaglePose(f.side, true, launchPhase(f), true);
export const fighterScale = (f: Fighter, b: Battle) =>
  ramp(f.age / launchTime, 0.53, 1.05) * (1 - ramp(b.recall, 1.1, 1.6));

export function advanceBattle(p: Patrol, dt: number): Patrol {
  const b: Patrol = {
    ...p,
    time: p.time + dt,
    cooldown: {
      rail: Math.max(0, p.cooldown.rail - dt),
      plasma: Math.max(0, p.cooldown.plasma - dt),
      missiles: Math.max(0, p.cooldown.missiles - dt),
      shields: Math.max(0, p.cooldown.shields - dt),
    },
    wing: p.wing.map((f) => ({ ...f })),
    contacts: p.contacts.map((c) => (c.health ? { ...c, ...bearing(c.id, p.contacts.length, p.time + dt) } : c)),
    rounds: [],
  };
  for (const round of p.rounds) {
    const target = b.contacts[round.target];
    const age = round.age + dt;
    if (!target.health) continue;
    if (age < round.travel) b.rounds.push({ ...round, age });
    else {
      target.health = Math.max(0, target.health - damage[round.kind]);
      if (round.kind === 'plasma') target.firesIn += 2;
      target.hitAt = b.time;
    }
  }
  for (const c of b.contacts) {
    if (!c.health) continue;
    c.firesIn -= dt;
    if (c.firesIn > 0) continue;
    c.firedAt = b.time;
    c.firesIn += 6;
    if (shieldTime(b)) {
      const canister = raiderClass(c.id) === 'takaran';
      b.rounds.push({
        kind: canister ? 'flak' : 'defense',
        target: c.id,
        from: center,
        age: 0,
        travel: canister ? flak.travel : mini.travel,
      });
    } else {
      b.hull = Math.max(0, b.hull - Math.max(0, 22 - b.shields));
      b.shields = Math.max(0, b.shields - 22);
    }
  }
  if (!b.hull) return { ...b, ...battle(), phase: 'lost' };
  if (b.contacts.every((c) => !c.health)) {
    b.recall += dt;
    if (b.recall >= (b.wing.length ? 1.65 : 0.85))
      return { ...b, ...battle(), phase: p.drill ? 'cleared' : 'approach' };
  }
  flyWing(b, dt);
  return b;
}
