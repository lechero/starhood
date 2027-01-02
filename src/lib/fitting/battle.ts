import type { Vec3 } from '../astro/kepler';
import { gunReach, partReach, partSpeed } from '../flight/ranges';
import { partById, type Ammo, type Effect } from './components';
import { totals, type Frame, type Loadout } from './hardpoints';
import { COOLS_IN, HULL_ROOM, type HeatStore } from './heat';
import type { Ship } from './locker';

// From a loadout to the figures a fight is made of. Every place that settles
// a fight reads this and nothing else of a fit: the career's raids take
// `rating`, the duel in duel.ts takes the rest.

export type Gun = {
  mount: string;
  part: string;
  /** The way it looks and the way its deck faces, in the ship's own axes. */
  facing: Vec3;
  up: Vec3;
  /** Half angle it covers. A fixed gun has a few degrees for the ship's own aim. */
  arc: number;
  /** Kilometres and kilometres a second. A beam has no speed. */
  reach: number;
  speed?: number;
  /** Points of a frigate's hull with each shot, and what it is worth on a shield and on armour. */
  damage: number;
  shield: number;
  armor: number;
  /** Seconds between shots, seconds more for each in a row, and seconds until it must rest. */
  cycle: number;
  slows: number;
  rest?: number;
  /** Seconds it charges first. Everyone sees that, and a warned ship steps aside. */
  charge?: number;
};
export type Launcher = {
  mount: string;
  part: string;
  tubes: number;
  holds: number;
  cycle: number;
  rounds: readonly Ammo[];
  /** Kilometres that small rounds can fly. The others reach as far as a fight is wide. */
  reach?: number;
  /** The share of its chance that point defense keeps against a round let go cold. */
  seen?: number;
};
export type Battle = {
  guns: Gun[];
  launchers: Launcher[];
  /** Rounds aboard, magazines counted. */
  missiles: number;
  /** Missiles, mines or drones that point defense stops in one pass. */
  stops: number;
  decoys: number;
  /** The share of seekers that lose her in the noise of a jammer. */
  jams?: number;
  /** One field for the whole ship, spread thinner over a hull too large for it. */
  shield: {
    strength: number;
    climb: number;
    reboot: number;
    /** Fields one behind the other, where there is more than one. The strength is split over them. */
    layers?: number;
  };
  /** The share of a hit that armour takes. */
  cut: number;
  /** Tiles that burst under a missile, the share they take of it, and how many are left. */
  tiles?: { cut: number; count: number };
  /** The share of her hull that grows back in a day by itself. */
  heals?: number;
  /** Thrust, as a multiple of what she has as built. */
  pull: number;
  /** Sensor reach gained, and the share of her own signature that is left. */
  sensors: number;
  /** A share better at aim, from a sensor pod that lays her guns. */
  lays?: number;
  quiet: number;
  links: boolean;
  /** A ship's mind: a share better at aim, at defense and at repairs. */
  mind: {
    aim: number;
    defense: number;
    repair: number;
    /** Seconds of battle after which the one who leads her has nothing left to give. */
    strain?: number;
  };
  /** What she can keep inside. Only a ship with a stealth skin or a heat bank has it. */
  heat?: HeatStore;
  /** How much worse a ship without a mind of her own aims at her. */
  hack?: number;
  /** Kilometres within which no fleet link works. */
  jam?: number;
  /** Reach of one loud sweep that finds what lies cold and still. */
  scan?: number;
  probes?: number;
  /** The share of the usual distance at which her drive is seen, with covers over the plume. */
  plume?: number;
  /** Once in a fight she can fly this much harder, for so many seconds. */
  burner?: { times: number; seconds: number };
  /** Weight in a raid, on the scale of `strengthOf` in lib/world/raids.ts. */
  rating: number;
};

export const FIXED_ARC = 6;
/** Skin of a hull in square metres, from her length: the generators were sized for it. */
export const surface = (metres: number) => 0.3 * metres ** 2;
// What a ship weighs without her parts, against what she can carry of them,
// and how far a loadout may change her thrust. Both are ours.
const BARE = 4,
  BAND: [number, number] = [0.75, 1.4];
/** Armour in layers never stops more than this. */
const MOST_ARMOR = 0.6;

const massOf = (frame: Frame, loadout: Loadout) =>
  frame.hardpoints.reduce((sum, { id }) => sum + (partById(loadout.fit[id] ?? '')?.mass ?? 0), 0);
const gainOf = (frame: Frame, loadout: Loadout) =>
  frame.hardpoints.reduce((sum, { id }) => {
    const effect = partById(loadout.fit[id] ?? '')?.effect;
    return effect?.kind === 'thrust' ? sum + effect.gain : sum;
  }, 1);

/** Who leads her in a fight: a mind of her own, or somebody in the captain's chair. */
export type Leader = 'ai' | 'chair';
type Mind = Extract<Effect, { kind: 'mind' }>;
/** Two of them never add up. Aboard are both, and one leads: the chair, unless told otherwise. */
function lead(minds: readonly Mind[], leader: Leader): Battle['mind'] {
  const chair = minds.find((m) => m.strain),
    ai = minds.filter((m) => !m.strain);
  if (chair && (leader === 'chair' || !ai.length))
    return { aim: chair.aim, defense: chair.defense, repair: chair.repair, strain: chair.strain };
  const best = (key: 'aim' | 'defense' | 'repair') => ai.reduce((most, m) => Math.max(most, m[key]), 0);
  return { aim: best('aim'), defense: best('defense'), repair: best('repair') };
}

export function battleOf(
  { frame, standard }: Pick<Ship, 'frame' | 'standard'>,
  loadout: Loadout,
  leader: Leader = 'chair',
): Battle {
  const b: Battle = {
    guns: [],
    launchers: [],
    missiles: 0,
    stops: 0,
    decoys: 0,
    shield: { strength: 0, climb: 0, reboot: 0 },
    cut: 0,
    pull: 1,
    sensors: 0,
    quiet: 1,
    links: false,
    mind: { aim: 0, defense: 0, repair: 0 },
    rating: 0,
  };
  let covers = 0,
    open = 1,
    skin = 0,
    store = 0,
    capacitor = Infinity;
  const minds: Mind[] = [];
  for (const point of frame.hardpoints) {
    const part = partById(loadout.fit[point.id] ?? '');
    if (!part) continue;
    const e = part.effect;
    b.rating += part.rating;
    if (e.kind === 'gun')
      b.guns.push({
        mount: point.id,
        part: part.id,
        facing: point.facing,
        up: point.up,
        arc: point.mount === 'turret' ? (point.arc ?? 120) : FIXED_ARC,
        reach: gunReach(e),
        speed: partSpeed[e.reach],
        damage: e.damage,
        shield: e.shield,
        armor: e.armor,
        cycle: e.cycle,
        slows: e.slows ?? 0,
        ...(e.rest ? { rest: e.rest } : {}),
        ...(e.charge ? { charge: e.charge } : {}),
      });
    else if (e.kind === 'launcher') {
      b.launchers.push({
        mount: point.id,
        part: part.id,
        tubes: e.tubes,
        holds: e.holds,
        cycle: e.cycle,
        rounds: e.rounds,
        ...(e.reach ? { reach: partReach[e.reach] } : {}),
        ...(e.seen ? { seen: e.seen } : {}),
      });
      b.missiles += e.holds;
    } else if (e.kind === 'magazine') b.missiles += e.missiles;
    else if (e.kind === 'defense') b.stops += e.stops;
    else if (e.kind === 'decoy') {
      b.decoys += e.packs;
      // Two jammers shout on the same bands, so the second adds nothing.
      if (e.jams) b.jams = Math.max(b.jams ?? 0, e.jams);
    }
    else if (e.kind === 'shield') {
      b.shield.strength += e.strength;
      b.shield.climb += e.climb;
      b.shield.reboot = Math.max(b.shield.reboot, e.reboot);
      covers += e.covers;
      if (e.layers) b.shield.layers = Math.max(b.shield.layers ?? 1, e.layers);
    } else if (e.kind === 'emitter') b.shield.climb += e.climb;
    else if (e.kind === 'armor') {
      open *= 1 - e.cut;
      if (e.tiles)
        b.tiles = { cut: Math.max(b.tiles?.cut ?? 0, e.missiles ?? 0), count: (b.tiles?.count ?? 0) + e.tiles };
      if (e.heals) b.heals = Math.max(b.heals ?? 0, e.heals);
    } else if (e.kind === 'capacitor') capacitor = Math.min(capacitor, e.reboot);
    else if (e.kind === 'cloak') skin += e.covers;
    else if (e.kind === 'store') store += e.holds;
    else if (e.kind === 'hack') b.hack = Math.max(b.hack ?? 0, e.aim);
    else if (e.kind === 'jam') b.jam = Math.max(b.jam ?? 0, partReach[e.reach]);
    else if (e.kind === 'scan') b.scan = Math.max(b.scan ?? 0, partReach[e.reach]);
    else if (e.kind === 'probes') b.probes = (b.probes ?? 0) + e.count;
    else if (e.kind === 'thrust' && e.plume) b.plume = Math.min(b.plume ?? 1, e.plume);
    else if (e.kind === 'burner') b.burner = { times: e.times, seconds: e.seconds };
    else if (e.kind === 'sensor') {
      b.sensors += e.gain;
      if (e.aim) b.lays = Math.max(b.lays ?? 0, e.aim);
    }
    else if (e.kind === 'quiet') b.quiet *= 1 - e.cut;
    else if (e.kind === 'link') b.links = true;
    else if (e.kind === 'mind') minds.push(e);
  }
  b.mind = lead(minds, leader);
  b.cut = Math.min(MOST_ARMOR, 1 - open);
  // Emitters without a generator hold nothing.
  if (!b.shield.strength) b.shield.climb = 0;
  else b.shield.reboot = Math.min(b.shield.reboot, capacitor);
  b.shield.strength *= Math.min(1, covers / surface(frame.length));
  if (!b.launchers.length) b.missiles = 0;
  if (skin || store) {
    const sum = totals(frame, loadout, partById);
    b.heat = {
      room: HULL_ROOM * frame.length + store,
      out: Math.max(0, sum.cooling - sum.steady) / COOLS_IN,
      metres: frame.length,
      cloak: Math.min(1, skin / frame.length),
    };
  }
  const bare = BARE * frame.mass;
  const lighter = (bare + massOf(frame, standard)) / (bare + massOf(frame, loadout));
  const push = gainOf(frame, loadout) / gainOf(frame, standard);
  b.pull = Math.min(BAND[1], Math.max(BAND[0], lighter * push));
  return b;
}

/** Points a minute with every gun firing at its own pace. */
export const firepower = (b: Pick<Battle, 'guns'>) =>
  b.guns.reduce((sum, gun) => sum + (gun.damage * 60) / gun.cycle, 0);

/** What a loadout adds to a ship's strength in a raid. Her standard one adds nothing,
 * because the strength of her class already counts it. */
export const addedStrength = (ship: Pick<Ship, 'frame' | 'standard'>, loadout: Loadout) =>
  Math.round((battleOf(ship, loadout).rating - battleOf(ship, ship.standard).rating) * 100) / 100;
