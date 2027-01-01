import { systemIds, type Engineering, type Game, type SystemId, type WorkId } from './types';

// The engine room as it stands: what the engineer looks after, how worn each
// of it is, and the list of things that can be built into the ship under way.
// Plain data and plain readings, kept apart from the rules in
// `engineering.ts`, so the crew and the bench can read it too.

export interface System {
  id: SystemId;
  name: string;
  /** Where it stands aboard. */
  where: string;
  /** What it is there for. */
  does: string;
  /** What wears it. */
  wears: string;
  /** What lets go first when it fails: the start of a sentence in the log. */
  part: string;
}
export const systems: Record<SystemId, System> = {
  drive: {
    id: 'drive', name: 'Drives', where: 'The stern, ahead of the two bells', part: 'An injector valve',
    does: 'Two chambers and the couplings that hold them to her frame.', wears: 'Wears by the tonne burned',
  },
  reactor: {
    id: 'reactor', name: 'Reactor', where: 'The middle of the stern quarter', part: 'A breaker',
    does: 'Power for the drives, the arm and everybody’s supper.', wears: 'Wears by the day under way',
  },
  radiators: {
    id: 'radiators', name: 'Radiators', where: 'The panels off both shoulders', part: 'A coolant pump',
    does: 'They throw the heat away. Sealed, it goes into the bank instead.', wears: 'Wear by the day under way, and ten times as fast while sealed',
  },
  pumps: {
    id: 'pumps', name: 'Tanks and pumps', where: 'The two spheres behind the cabin, and the line aft', part: 'A feed pump',
    does: 'Reaction mass, down the length of her to the drives.', wears: 'Wear by the tonne pumped',
  },
  arm: {
    id: 'arm', name: 'Cargo arm', where: 'The rail along the starboard racks', part: 'A winch brake',
    does: 'Every pod in and out of her hold.', wears: 'Wears by the pod lifted',
  },
  air: {
    id: 'air', name: 'Air and water', where: 'Under the cabin floor', part: 'A scrubber fan',
    does: 'Everybody aboard breathes and drinks it again and again.', wears: 'Wears by the head and the day',
  },
};

/** Points of wear for what wears each system. */
export const wearRate = {
  /** Drives and pumps, for a tonne. */
  driveTonne: 3, pumpTonne: 1.5,
  /** For a day under way. */
  reactorDay: 0.3, radiatorDay: 0.25,
  /** Radiators, for a day sealed. */
  sealedDay: 2.5,
  /** The arm, for a pod. */
  pod: 0.15,
  /** Air and water, for a head and a day. */
  headDay: 0.055,
} as const;
/** Points a day one pair of hands mends on the rounds: a little for being there, and more for each point of skill. */
export const handPace = (skill: number) => 0.3 + 0.35 * skill;
/** From here a system is worn and fails more often. */
export const WORN = 50;
/** From here it fails a good deal more often. */
export const BAD = 80;
/** What a worn system adds to the chance that something fails in a day, and a bad one. */
export const WORN_CHANCE = 0.005;
export const BAD_CHANCE = 0.015;

export interface Work {
  id: WorkId;
  name: string;
  does: string;
  /** Kilograms out of the bunker. */
  metal: number;
  basalt?: number;
  pgm?: number;
  days: number;
  /** The skill it asks of whoever stands at Engineering. */
  skill?: number;
  /** The system it is built into. */
  at: SystemId | 'bench' | 'mast' | 'hull';
  /** What the log says when it is done. */
  done: string;
}
/** More from the drive for the same fuel, once the couplings are quiet. */
export const COLLAR_TRIM = 0.02;
export const JIGS_PACE = 0.8;
export const TROLLEY_PACE = 0.8;
export const LOOP_SHARE = 0.9;
/** Points of wear the crawler mends in a day, whatever the engineer is at. */
export const CRAWLER_PACE = 0.6;
export const STORE_HOURS = 4;
export const MOUNTS_GAIN = 0.05;
export const works: Record<WorkId, Work> = {
  collar: {
    id: 'collar', name: 'Coupling collar', metal: 60, days: 2, at: 'drive',
    does: 'The hum stops, and the drive gives ' + 100 * COLLAR_TRIM + '% more for the same fuel', done: 'The collar is on, and the hum is gone.',
  },
  jigs: {
    id: 'jigs', name: 'Jigs for the bench', metal: 70, days: 2, at: 'bench',
    does: 'The bench works a fifth faster', done: 'The jigs are on the bench. Everything after the first one is quicker now.',
  },
  crawler: {
    id: 'crawler', name: 'Hull crawler', metal: 110, days: 4, skill: 2, at: 'hull',
    does: 'Walks the rounds by itself, also while the engineer builds', done: 'The crawler is out on the hull. It has six legs and a name, and nobody will tell me who gave it one.',
  },
  trolley: {
    id: 'trolley', name: 'Second arm trolley', metal: 120, days: 4, skill: 2, at: 'arm',
    does: 'Loading takes a fifth less time', done: 'The second trolley runs. The arm has somewhere to put a pod while it fetches the next.',
  },
  loop: {
    id: 'loop', name: 'Second water loop', metal: 80, pgm: 2, days: 5, skill: 3, at: 'air',
    does: 'Stores last a tenth longer under way', done: 'The second water loop runs clear. The first glass went to Pip, who cannot drink.',
  },
  store: {
    id: 'store', name: 'Basalt heat store', metal: 60, basalt: 100, days: 4, skill: 2, at: 'radiators',
    does: 'The radiators can stay sealed ' + STORE_HOURS + ' hours longer', done: 'The heat store is packed. Belt stone soaks up heat as well as anything we could buy.',
  },
  mounts: {
    id: 'mounts', name: 'Cold sensor mounts', metal: 30, pgm: 3, days: 3, skill: 3, at: 'mast',
    does: 'The sensors reach ' + 100 * MOUNTS_GAIN + '% farther', done: 'The sensors sit on cold mounts. They no longer stare at our own warmth.',
  },
};

export type WithEngine = Pick<Game, 'engineering'>;
export const engineOf = (game: WithEngine): Engineering => game.engineering ?? { wear: {}, built: [] };
export const built = (game: WithEngine, id: WorkId) => !!game.engineering?.built.includes(id);
export const wearOf = (game: WithEngine, id: SystemId) => game.engineering?.wear[id] ?? 0;
export type Condition = 'sound' | 'worn' | 'bad' | 'lashed';
/** How a system is: lashed up, or by its wear. */
export const conditionOf = (game: WithEngine, id: SystemId): Condition => {
  if (game.engineering?.lashed?.includes(id)) return 'lashed';
  const wear = wearOf(game, id);
  return wear >= BAD ? 'bad' : wear >= WORN ? 'worn' : 'sound';
};
/** Kilograms of what was built in, and of what is on the floor for it now: she weighs the same before and after. */
export const fittedKg = ({ engineering: room }: WithEngine) =>
  (room?.built ?? []).reduce((kg, id) => kg + works[id].metal + (works[id].basalt ?? 0) + (works[id].pgm ?? 0), 0) +
  Object.values(room?.job?.took ?? {}).reduce((kg, n) => kg + (n ?? 0), 0);
/** What worn systems add to the chance that something fails in a day. */
export const wornChance = (game: WithEngine) =>
  systemIds.reduce((sum, id) => sum + (wearOf(game, id) >= BAD ? BAD_CHANCE : wearOf(game, id) >= WORN ? WORN_CHANCE : 0), 0);
