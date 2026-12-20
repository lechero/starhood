// Fixed courier lanes, deliberately compressed to seconds of play. A checkpoint
// is a safe port. Combat and unfinished flights never touch the simulator save.
export const ports = [
  {
    id: 'earth',
    name: 'Earth',
    slot: null,
    mission: 'Homeward bound',
    cargo: 'flight recorders',
    reward: 400,
    enemies: 3,
  },
  { id: 'moon', name: 'Moon', slot: 0, mission: 'Lunar express', cargo: 'medical supplies', reward: 500, enemies: 3 },
  { id: 'mars', name: 'Mars', slot: 3, mission: 'Red frontier', cargo: 'habitat modules', reward: 750, enemies: 4 },
  { id: 'ceres', name: 'Ceres', slot: 0, mission: 'Belt runner', cargo: 'mining drones', reward: 900, enemies: 4 },
  { id: 'jupiter', name: 'Jupiter', slot: 2, mission: 'Giant leap', cargo: 'reactor cores', reward: 1200, enemies: 5 },
] as const;
export type Mode = 'Flight' | 'Navigation' | 'Tactical';
export type Phase = 'ready' | 'outbound' | 'combat' | 'approach' | 'arrived' | 'lost' | 'cleared';
export type Checkpoint = { home: number; credits: number; deliveries: number; level: number };
export const saveKey = 'starhood.game.courier.v1';
export const startingPort: Checkpoint = { home: 0, credits: 1250, deliveries: 0, level: 0 };
export function restore(raw: string | null): Checkpoint {
  if (raw) {
    try {
      const { home, credits, deliveries, level } = JSON.parse(raw);
      if (
        [home, credits, deliveries, level].every((v) => Number.isSafeInteger(v) && v >= 0) &&
        home < ports.length &&
        level <= 3
      )
        return { home, credits, deliveries, level };
    } catch {
      /* An unreadable checkpoint starts a fresh patrol. */
    }
  }
  return startingPort;
}
export interface Contact {
  id: number;
  health: number;
  firesIn: number;
}
export interface Patrol {
  save: Checkpoint;
  target: number;
  phase: Phase;
  drill: boolean;
  progress: number;
  shields: number;
  hull: number;
  contacts: Contact[];
  cooldown: number;
  shot?: { id: number; age: number };
  hit?: { id: number; age: number };
}
export function ready(save = startingPort, target = (save.home + 1) % ports.length): Patrol {
  return {
    save,
    target,
    phase: 'ready',
    drill: false,
    progress: 0,
    shields: 100,
    hull: 100,
    contacts: [],
    cooldown: 0,
  };
}
export function selectPort(p: Patrol, target: number): Patrol {
  return p.phase === 'ready' && ports[target] && target !== p.save.home ? { ...p, target } : p;
}
export function launch(p: Patrol): Patrol {
  return p.phase === 'ready' ? { ...p, phase: 'outbound' } : p;
}
export const upgradeCost = (level: number) => 1000 * (level + 1);
export const reloadTime = (level: number) => 1.15 - level * 0.2;
export function upgrade(p: Patrol): Patrol {
  const { level, credits } = p.save;
  const cost = upgradeCost(level);
  if (p.phase !== 'ready' || level >= 3 || cost > credits) return p;
  return { ...p, save: { ...p.save, level: level + 1, credits: credits - cost } };
}
function encounter(p: Patrol, drill: boolean): Patrol {
  const count = drill ? 3 : ports[p.target].enemies;
  const contacts = Array.from({ length: count }, (_, id) => ({
    id,
    health: count >= 4 && id % 2 === 1 ? 2 : 1,
    firesIn: 4 + id * (count === 5 ? 0.65 : 1),
  }));
  return { ...p, contacts, phase: 'combat', drill, progress: drill ? 0 : 0.5 };
}
export function training(p: Patrol) {
  return p.phase === 'ready' ? encounter(p, true) : p;
}
export function priority(p: Patrol) {
  return p.contacts.filter((c) => c.health > 0).sort((a, b) => a.firesIn - b.firesIn)[0];
}
export function fire(p: Patrol, id = priority(p)?.id): Patrol {
  if (p.phase !== 'combat' || p.cooldown > 0 || id == null || !p.contacts[id]?.health) return p;
  const contacts = p.contacts.map((c) => (c.id === id ? { ...c, health: c.health - 1 } : c));
  return { ...p, contacts, cooldown: reloadTime(p.save.level), shot: { id, age: 0 } };
}
export function advance(p: Patrol, dt: number): Patrol {
  if (p.phase === 'outbound') {
    const progress = p.progress + dt / 8;
    return progress >= 0.5 ? encounter(p, false) : { ...p, progress };
  }
  if (p.phase === 'approach') {
    const progress = Math.min(1, p.progress + dt / 8);
    return { ...p, progress, phase: progress === 1 ? 'arrived' : 'approach' };
  }
  if (p.phase !== 'combat') return p;
  const shot = p.shot && { ...p.shot, age: p.shot.age + dt };
  let hit = p.hit && { ...p.hit, age: p.hit.age + dt };
  let { shields, hull } = p;
  const contacts = p.contacts.map((c) => {
    if (!c.health) return c;
    let firesIn = c.firesIn - dt;
    if (firesIn <= 0) {
      firesIn += 4.5;
      hit = { id: c.id, age: 0 };
      hull = Math.max(0, hull - Math.max(0, 40 - shields));
      shields = Math.max(0, shields - 40);
    }
    return { ...c, firesIn };
  });
  const result = { ...p, contacts, shot, hit, hull, shields, cooldown: Math.max(0, p.cooldown - dt) };
  if (!hull) return { ...result, phase: 'lost', contacts: [], shot: undefined, hit: undefined };
  if (shot && shot.age >= 0.85 && contacts.every((c) => !c.health)) {
    return { ...result, phase: p.drill ? 'cleared' : 'approach', contacts: [], shot: undefined, hit: undefined };
  }
  return result;
}
export function collect(p: Patrol): Patrol {
  if (p.phase !== 'arrived' || p.drill) return p;
  const { credits, deliveries } = p.save;
  return ready({ ...p.save, home: p.target, deliveries: deliveries + 1, credits: credits + ports[p.target].reward });
}

// Bearing and range shared by the scope, hit targets and 3D interceptors.
export function position(id: number, count: number) {
  const a = (id / count - 0.25) * 2 * Math.PI + 0.38;
  return { x: 50 + 38 * Math.cos(a), y: 50 + 38 * Math.sin(a), a };
}
