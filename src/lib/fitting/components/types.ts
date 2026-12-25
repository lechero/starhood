import type { Reach } from '../../flight/ranges';
import type { Mount, Part, Size } from '../hardpoints';

export const families = [
  'mac',
  'rail',
  'energy',
  'gun',
  'laser',
  'launcher',
  'shield',
  'armor',
  'reactor',
  'drive',
  'thruster',
  'cooling',
  'disruptor',
  'sensor',
  'electronics',
  'bay',
] as const;
export type Family = (typeof families)[number];
export const familyNames: Record<Family, string> = {
  mac: 'MACs',
  rail: 'Rail guns',
  energy: 'Plasma and pulse guns',
  gun: 'Chain guns',
  laser: 'Point defense',
  launcher: 'Launchers',
  shield: 'Shields',
  armor: 'Armor',
  reactor: 'Reactors',
  drive: 'FTL drives',
  thruster: 'Thrusters',
  cooling: 'Cooling',
  disruptor: 'Warp disruptors',
  sensor: 'Sensors',
  electronics: 'Electronics',
  bay: 'Bays and docks',
};

/** Where the idea of a part comes from. */
export type Universe = 'new-species' | 'frontiers' | 'starhood';
/** How we know: the source says it, we worked it out, or it is our own. */
export type Basis = { level: 'stated' | 'worked-out' | 'ours'; at?: string };
export const stated = (at: string): Basis => ({ level: 'stated', at });
export const workedOut = (at: string): Basis => ({ level: 'worked-out', at });
export const ours: Basis = { level: 'ours' };

/** What a part does. Every family has figures of its own and no free text. */
export type Effect =
  // Damage is in points of a frigate's hull, as in lib/flight/shipyard.ts.
  // `shield` and `armor` multiply it against each.
  | {
      kind: 'gun';
      reach: Reach;
      damage: number;
      /** Seconds from one shot, or one burst, to the next. */
      cycle: number;
      shield: number;
      armor: number;
      /** Seconds longer each shot in a row takes to charge. */
      slows?: number;
      /** Seconds it can fire before the barrel must rest. */
      rest?: number;
    }
  | { kind: 'defense'; reach: Reach; stops: number }
  | { kind: 'launcher'; tubes: number; holds: number; cycle: number; rounds: readonly Ammo[] }
  // `covers` is the hull surface in square metres it was built for. On a
  // larger hull the same field is spread thinner. `climb` is points a second,
  // and `reboot` the seconds it is down before it climbs again.
  | { kind: 'shield'; strength: number; covers: number; climb: number; reboot: number }
  // Each emitter lets the field climb this much faster.
  | { kind: 'emitter'; climb: number }
  | { kind: 'armor'; cut: number }
  | { kind: 'supply' }
  // A hot fin is seen farther away: this much added to her infrared range.
  | { kind: 'cooling'; seen: number }
  | { kind: 'jump'; charge: number; cools: number; precise?: true }
  | { kind: 'thrust'; gain: number }
  | { kind: 'disruptor'; reach: Reach }
  | { kind: 'sensor'; gain: number }
  | { kind: 'quiet'; cut: number }
  | { kind: 'link' }
  | { kind: 'decoy'; packs: number }
  | { kind: 'magazine'; missiles: number }
  | { kind: 'mind'; aim: number; defense: number; repair: number }
  // The clear room inside, in metres, and how much of what goes there.
  | { kind: 'hold'; room: [length: number, beam: number, height: number]; takes: Cargo; count: number };
export type Cargo = 'fighters' | 'shuttles' | 'drones' | 'ship' | 'troops' | 'freight';

export const ammunition = [
  'slug',
  'sabot',
  'ball',
  'incendiary',
  'missile',
  'torpedo',
  'missile-nuclear',
  'missile-singularity',
  'mine-seeker',
  'mine-emp',
  'drone-ripper',
  'strike-drone',
] as const;
export type Ammo = (typeof ammunition)[number];

export type Component = Part & {
  family: Family;
  /** Metres, base to muzzle or end to end. It sets the size and the model. */
  length: number;
  crew: number;
  ammo?: readonly Ammo[];
  effect: Effect;
  /** Weight in a raid, on the scale of `strengthOf` in lib/world/raids.ts. */
  rating: number;
  /** One plain sentence. */
  text: string;
  basis: Basis;
  universe: Universe;
  /** Laid down with its ship. It is never made, sold or fitted elsewhere. */
  bound?: true;
};

/** Tonnes of a part by its length: solid guns weigh the most, hollow bays the least. */
export function tonnes(length: number, density = 1) {
  const raw = 0.06 * length ** 3 * density;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1);
  return Math.max(1, Math.round(raw / step) * step);
}
export type { Mount, Size };
