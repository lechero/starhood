import { advanceBattle, battle, type Battle } from './combat';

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
export interface Patrol extends Battle {
  save: Checkpoint;
  target: number;
  phase: Phase;
  drill: boolean;
  progress: number;
  shields: number;
  hull: number;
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
    ...battle(),
  };
}
export function selectPort(p: Patrol, target: number): Patrol {
  return p.phase === 'ready' && ports[target] && target !== p.save.home ? { ...p, target } : p;
}
export function launch(p: Patrol): Patrol {
  return p.phase === 'ready' ? { ...p, phase: 'outbound' } : p;
}
export const upgradeCost = (level: number) => 1000 * (level + 1);
export function upgrade(p: Patrol): Patrol {
  const { level, credits } = p.save;
  const cost = upgradeCost(level);
  if (p.phase !== 'ready' || level >= 3 || cost > credits) return p;
  return { ...p, save: { ...p.save, level: level + 1, credits: credits - cost } };
}
function encounter(p: Patrol, drill: boolean): Patrol {
  return { ...p, ...battle(drill ? 4 : ports[p.target].enemies), phase: 'combat', drill, progress: drill ? 0 : 0.5 };
}
export function training(p: Patrol) {
  return p.phase === 'ready' ? encounter(p, true) : p;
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
  return p.phase === 'combat' ? advanceBattle(p, dt) : p;
}
export function collect(p: Patrol): Patrol {
  if (p.phase !== 'arrived' || p.drill) return p;
  const { credits, deliveries } = p.save;
  return ready({ ...p.save, home: p.target, deliveries: deliveries + 1, credits: credits + ports[p.target].reward });
}
