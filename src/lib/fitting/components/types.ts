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
  energy: 'Plasma, pulse and beam guns',
  gun: 'Chain guns and coil guns',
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
export type Universe = 'new-species' | 'black-ship' | 'frontiers' | 'starhood';
/** How we know: the source says it, its writers' own wiki does, we worked it out, or it is our own. */
export type Basis = { level: 'stated' | 'wiki' | 'worked-out' | 'ours'; at?: string };
export const stated = (at: string): Basis => ({ level: 'stated', at });
export const workedOut = (at: string): Basis => ({ level: 'worked-out', at });
export const wiki: Basis = { level: 'wiki' };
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
      /** Seconds it charges before a shot. Its heat comes in over that time. */
      charge?: number;
    }
  | { kind: 'defense'; reach: Reach; stops: number }
  // Small rounds carry little fuel: with a `reach` they wait until the enemy is inside it.
  // `seen` is the share of its usual chance that point defense has at a round let go cold.
  | {
      kind: 'launcher';
      tubes: number;
      holds: number;
      cycle: number;
      rounds: readonly Ammo[];
      reach?: Reach;
      seen?: number;
    }
  // `covers` is the hull surface in square metres it was built for. On a
  // larger hull the same field is spread thinner. `climb` is points a second,
  // and `reboot` the seconds it is down before it climbs again.
  // With `layers` the strength is split over that many, one behind the other,
  // and a hit that breaks one is spent on it.
  | { kind: 'shield'; strength: number; covers: number; climb: number; reboot: number; layers?: number }
  // The seconds a broken shield is down with this aboard.
  | { kind: 'capacitor'; reboot: number }
  // Keeps the air in behind an open door.
  | { kind: 'field' }
  // Each emitter lets the field climb this much faster.
  | { kind: 'emitter'; climb: number }
  // `missiles` is the share it takes of a missile or a torpedo, and `tiles`
  // how many hits it does that for. `heals` is the share that grows back in a day.
  | { kind: 'armor'; cut: number; missiles?: number; tiles?: number; heals?: number }
  | { kind: 'supply' }
  // A hot fin is seen farther away: this much added to her infrared range.
  | { kind: 'cooling'; seen: number }
  // Room for heat that the ship does not have to show yet. See heat.ts.
  | { kind: 'store'; holds: number }
  | { kind: 'jump'; charge: number; cools: number; precise?: true }
  // `plume` is the share of the usual distance at which her drive is seen.
  | { kind: 'thrust'; gain: number; plume?: number }
  // That many times her thrust, once, for a few seconds.
  | { kind: 'burner'; times: number; seconds: number }
  | { kind: 'disruptor'; reach: Reach }
  // With `aim` its picture also lays the guns: a share better at aim.
  | { kind: 'sensor'; gain: number; aim?: number }
  // One loud sweep that finds what lies cold and still, and tells everyone who made it.
  | { kind: 'scan'; reach: Reach }
  | { kind: 'probes'; count: number }
  // Cuts the links of a fleet inside its reach.
  | { kind: 'jam'; reach: Reach }
  // How much worse a ship without a mind of her own aims at this one.
  | { kind: 'hack'; aim: number }
  | { kind: 'quiet'; cut: number }
  // A skin that no lock holds on to, for a hull of up to this many metres.
  | { kind: 'cloak'; covers: number }
  | { kind: 'link' }
  // `jams` is the share of seekers that lose her, decoys or none.
  | { kind: 'decoy'; packs: number; jams?: number }
  | { kind: 'magazine'; missiles: number }
  // `strain` is the seconds of battle after which the help turns into harm.
  | { kind: 'mind'; aim: number; defense: number; repair: number; strain?: number }
  // Makes parts up to this size aboard, from ore and stores.
  | { kind: 'workshop'; makes: 'S' | 'M' }
  // Beds that bring a hurt crew member back in this many days, or food for this many people.
  | { kind: 'care'; beds: number; days: number }
  | { kind: 'garden'; feeds: number }
  // The clear room inside, in metres, and how much of what goes there.
  | { kind: 'hold'; room: [length: number, beam: number, height: number]; takes: Cargo; count: number };
export type Cargo = 'fighters' | 'shuttles' | 'drones' | 'ship' | 'troops' | 'freight' | 'pods' | 'prisoners';

export const ammunition = [
  'slug',
  'sabot',
  'ball',
  'incendiary',
  'missile',
  'missile-hawk',
  'missile-dart',
  'torpedo',
  'swarm-dart',
  'missile-nuclear',
  'missile-singularity',
  'mine-seeker',
  'mine-emp',
  'mine-tactical',
  'counter-missile',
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
  /** No shop has it: its drawing has to be found, or the part itself, in a wreck. */
  from?: 'drawing' | 'wreck';
};

/** Tonnes of a part by its length: solid guns weigh the most, hollow bays the least. */
export function tonnes(length: number, density = 1) {
  const raw = 0.06 * length ** 3 * density;
  const step = 10 ** Math.max(0, Math.floor(Math.log10(raw)) - 1);
  return Math.max(1, Math.round(raw / step) * step);
}
export type { Mount, Size };
