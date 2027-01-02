import { partById } from '../../lib/fitting/components';
import { loadoutOf, type Locker } from '../../lib/fitting/locker';
import { frameFor } from '../fitting/fleet-frames';

// What a small craft carries behind her bay doors in a fight: which module,
// and what is left of it. Plain data on the craft herself, so a save keeps it.
// What the modules can do is in the parts catalog, and how they are used is in
// weapons.ts beside this.

/** One bay with its module. Times are seconds on the clock of the battle. */
export interface Store {
  /** The bay by its id in her plan, or the place on a hull that has none. */
  bay: string;
  /** The module by its id in the parts catalog. */
  module: string;
  /** Missiles, darts, torpedoes or packs left. A gun or a sensor has 1 and keeps it. */
  left: number;
  /** When it can work again. */
  ready: number;
  /** When the doors last began to open. `bayAt(now - opened)` is where they are. */
  opened?: number;
  /** When it last let something go. */
  fired?: number;
}
/** What a round out of a bay knows of itself. */
export interface Shot {
  /** The bay and the module it came from. */
  bay: string;
  module: string;
  /** Darts that fly together as one round. */
  count: number;
  /** The chance that it hits, as worked out when it left. For darts, of each one. */
  odds: number;
  /** What point defense keeps of its chances against it, if it cannot see it well. */
  seen?: number;
  /** What a jammer that was not known of takes from the odds, as a share. */
  jam?: number;
  /** It has turned to a flare. */
  lured?: boolean;
  /** The controller asked for it, and no pilot. */
  called?: boolean;
}
export interface Armed {
  model: string;
  stores?: Store[];
  keen?: number;
}

export type Work = 'missile' | 'dart' | 'torpedo' | 'rail' | 'lance' | 'decoy' | 'sensor';
export interface Module {
  id: string;
  name: string;
  work: Work;
  /** How many a full one holds, and how many go at once. */
  holds: number;
  each: number;
  /** Seconds from one to the next. */
  cycle: number;
  /** In the points of the catalog, where a missile is 28. */
  damage: number;
  charge: number;
  jams: number;
  gain: number;
  aim: number;
  seen?: number;
}
const works: Record<string, Work> = {
  'bay-rack': 'missile',
  'bay-rotary': 'missile',
  'bay-swarm': 'dart',
  'bay-torpedo': 'torpedo',
  'bay-railpod': 'rail',
  'bay-lance': 'lance',
  'bay-decoy': 'decoy',
  'bay-recon': 'sensor',
};
const known = new Map<string, Module | undefined>();
/** What a module does in a fight, from its row in the catalog. */
export function moduleOf(id: string): Module | undefined {
  if (!known.has(id)) known.set(id, read(id));
  return known.get(id);
}
function read(id: string): Module | undefined {
  const part = partById(id);
  const work = Object.hasOwn(works, id) ? works[id] : undefined;
  if (!part || !work) return;
  const base = {
    id,
    name: part.name,
    work,
    holds: 1,
    each: 1,
    cycle: 0,
    damage: 0,
    charge: 0,
    jams: 0,
    gain: 0,
    aim: 0,
  };
  const { effect } = part;
  if (effect.kind === 'launcher')
    return { ...base, holds: effect.holds, each: effect.tubes, cycle: effect.cycle, seen: effect.seen };
  if (effect.kind === 'gun') return { ...base, cycle: effect.cycle, damage: effect.damage, charge: effect.charge ?? 0 };
  if (effect.kind === 'decoy') return { ...base, holds: effect.packs, jams: effect.jams ?? 0 };
  if (effect.kind === 'sensor') return { ...base, gain: effect.gain, aim: effect.aim ?? 0 };
}
/** Whether it runs out. Guns and sensors do not. */
export const runsOut = ({ work }: Module) => work !== 'rail' && work !== 'lance' && work !== 'sensor';
/** Whether it can be sent at somebody. */
export const shoots = ({ work }: Module) => work !== 'decoy' && work !== 'sensor';

// The Jung build no bays. What their craft carry hangs outside, in the open.
const outside: Record<string, readonly { bay: string; module: string }[]> = {
  jung: [
    { bay: 'wing-port', module: 'bay-rack' },
    { bay: 'wing-starboard', module: 'bay-rack' },
  ],
  'jung-bomber': [
    { bay: 'keel', module: 'bay-torpedo' },
    { bay: 'tail', module: 'bay-decoy' },
  ],
};
/** The modules a craft goes out with, as she is fitted. */
export function carried(model: string, fits?: Locker['fits']): readonly { bay: string; module: string }[] {
  if (Object.hasOwn(outside, model)) return outside[model];
  const ship = frameFor(model);
  if (!ship) return [];
  const { fit } = loadoutOf(ship, fits?.[ship.id]);
  return ship.frame.hardpoints.flatMap(({ id, indoors }) => {
    const module = indoors ? fit[id] : undefined;
    return module && moduleOf(module) ? [{ bay: id, module }] : [];
  });
}

/** Fill her bays. A craft that has none yet, or is given a fit, gets the modules
 * of her plan or of that fit. Another one keeps her modules and has them filled. */
export function rearm(unit: Armed, fits?: Locker['fits']) {
  if (!unit.stores || fits) unit.stores = carried(unit.model, fits).map((place) => ({ ...place, left: 0, ready: 0 }));
  for (const store of unit.stores) {
    store.left = moduleOf(store.module)?.holds ?? 0;
    store.ready = 0;
    store.opened = store.fired = undefined;
  }
  tune(unit);
}
// A sensor pod is not fired. It works for as long as she flies.
function tune(unit: Armed) {
  const gain = Math.max(0, ...(unit.stores ?? []).map((s) => moduleOf(s.module)?.gain ?? 0));
  unit.keen = gain || undefined;
}

// Seconds to lift one round off its trolley and lock it in.
const loading: Partial<Record<Work, number>> = { missile: 40, dart: 4, torpedo: 90, decoy: 20 };
/** Seconds to fill what is empty. Every bay has a crew of its own, so the one
 * with the most to do says when she is ready. */
export const rearmSeconds = (unit: Armed) =>
  Math.max(
    0,
    ...(unit.stores ?? []).map(({ module, left }) => {
      const m = moduleOf(module);
      return m ? (m.holds - left) * (loading[m.work] ?? 0) : 0;
    }),
  );

/** Put right what a save says of her bays. One from before there were any has
 * her full, and a module that nobody knows is left out. */
export function restock(unit: Armed, fits?: Locker['fits']) {
  if (!Array.isArray(unit.stores)) {
    unit.stores = undefined;
    return rearm(unit, fits);
  }
  const time = (n: unknown) => (Number.isFinite(n) ? (n as number) : undefined);
  unit.stores = unit.stores.flatMap((s) => {
    const m = typeof s?.module === 'string' ? moduleOf(s.module) : undefined;
    if (!m || typeof s.bay !== 'string') return [];
    const left = Math.min(m.holds, Math.max(0, Math.floor(time(s.left) ?? 0)));
    return [
      { bay: s.bay, module: m.id, left, ready: time(s.ready) ?? 0, opened: time(s.opened), fired: time(s.fired) },
    ];
  });
  tune(unit);
}

/** What is left in all her bays that shoot and run dry, from 0 to 1. */
export function loaded(unit: Armed) {
  let left = 0,
    holds = 0;
  for (const store of unit.stores ?? []) {
    const m = moduleOf(store.module);
    if (!m || !shoots(m) || !runsOut(m)) continue;
    left += store.left / m.each;
    holds += m.holds / m.each;
  }
  return holds ? left / holds : 0;
}
/** How much harder she is to follow for the head of a missile, from 0 to 1. */
export const jamsOf = (unit: Armed) => Math.max(0, ...(unit.stores ?? []).map((s) => moduleOf(s.module)?.jams ?? 0));
/** How much better she aims with a sensor pod, as a share. */
export const aimOf = (unit: Armed) => Math.max(0, ...(unit.stores ?? []).map((s) => moduleOf(s.module)?.aim ?? 0));
