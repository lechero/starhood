import type { ChartComet } from './comets';
import * as v from 'valibot';
import { AU_KM, SECONDS_PER_DAY as DAY } from '../astro/constants';
import { meanMotion, orbitPosition, type Vec3 } from '../astro/kepler';
import type { Orbit } from '../astro/types';
import { random } from '../world/random';
import { aboard, haulWith } from '../fitting/aboard';
import { loose, partById, type Component } from '../fitting/components';
import {
  loadoutOf,
  lockerSchema,
  handled,
  learn,
  openLocker,
  refit,
  refitIssue,
  STORE,
  storeUsed,
  stow,
  type Locker,
  type Ship,
} from '../fitting/locker';
import {
  fittingFee,
  fittingHours,
  makeIssue,
  partRecipes,
  scrapOf,
  terms,
  yardIssue,
  type Place,
} from '../fitting/recipes';
import type { Loadout } from '../fitting/hardpoints';
import type { Wing } from './aurora/grid';
import { G } from './controls';
import {
  componentIds,
  componentWorks,
  fighterWorks,
  isComponent,
  isFighter,
  rackSize,
  wingLimit,
  wingStands,
  type Components,
  type FighterComponent,
} from './ship-assembly';
import type { Source } from './ship-freight';
import { gatherSeconds, siteLeg, siteOf, surveySeconds, type LocalSite } from './ship-sites';

// Aurora's own industry: raw material in her bunkers, scouts that prospect
// the belt, harvesters that bring home what a scout found, and fabricator
// bays that turn it into rounds, craft, refits and fighters. A fighter is put
// together from components the bays make first. All of it is game balance
// for the independent /ship save, on the voyage clock, in kilograms.

export const materials = {
  ice: { name: 'Water ice', color: '#7adfff' },
  basalt: { name: 'Basalt', color: '#ffaa70' },
  hydrate: { name: 'Hydrated ore', color: '#86efd6' },
  metal: { name: 'Iron–nickel', color: '#ffd277' },
  pgm: { name: 'Platinum group', color: '#d9c8ff' },
} as const;
export type Material = keyof typeof materials;
export const materialIds = Object.keys(materials) as Material[];
export type Stock = Record<Material, number>;
export type Bill = Partial<Stock>;
// Her own rigs' ore, as the cargo hold names it. Platinum group comes only
// from prospecting.
export const holdOre: Partial<Record<Source, Material>> = {
  quarry: 'basalt',
  ice: 'ice',
  water: 'hydrate',
  driver: 'metal',
};

// ── The belt ────────────────────────────────────────────────────────────
// A field's spectral class shows from afar and hints at what it holds. Only
// a scout on station finds out what is really there, if anything.
export const fieldKinds = {
  C: { name: 'Carbonaceous', hint: 'Ice and hydrated ore likely', color: '#8fb7d9' },
  S: { name: 'Stony', hint: 'Basalt likely, some metal', color: '#e0a57c' },
  M: { name: 'Metallic', hint: 'Iron–nickel likely, platinum group possible', color: '#f0d58a' },
} as const;
export type FieldKind = keyof typeof fieldKinds;
const fieldNames = [
  'Anvil',
  'Cairn',
  'Drover',
  'Ember',
  'Farrier',
  'Gantry',
  'Halyard',
  'Ingot',
  'Jackstay',
  'Keystone',
  'Lantern',
  'Marrow',
  'Nettle',
  'Orrery',
  'Pallet',
  'Quarrel',
  'Rookery',
  'Sextant',
] as const;
export const fieldCount = fieldNames.length;
export type Deposit = { material: Material; kg: number; grade: number };
export type Field = { index: number; name: string; kind: FieldKind; orbit: Orbit; deposits: Deposit[] };

const INNER_AU = 2.15,
  SPAN_AU = 1.05;
const finds: Record<FieldKind, readonly (readonly [Material, number])[]> = {
  C: [
    ['ice', 0.65],
    ['hydrate', 0.6],
    ['basalt', 0.12],
    ['pgm', 0.05],
  ],
  S: [
    ['basalt', 0.7],
    ['metal', 0.35],
    ['hydrate', 0.12],
    ['pgm', 0.1],
  ],
  M: [
    ['metal', 0.8],
    ['pgm', 0.45],
    ['basalt', 0.15],
  ],
};
const lode = (material: Material, roll: () => number): Deposit => ({
  material,
  kg: material === 'pgm' ? 50 * (2 + Math.floor(roll() * 6)) : 50 * (8 + Math.floor(roll() * 33)),
  grade: Math.round(20 * (0.4 + 0.6 * roll())) / 20,
});

let charted: { epoch: number; fields: Field[] } | undefined;
/** The fields of one flight's belt. The same epoch always charts the same
 * belt, so a save needs to keep only what has been found and taken. */
export function beltFields(epoch: number): Field[] {
  if (charted?.epoch === epoch) return charted.fields;
  const fields = fieldNames.map((name, index): Field => {
    const roll = random('aurora-belt/' + Math.floor(epoch) + '/' + index);
    // Seven is coprime with the count, so neighbours by name are not
    // neighbours by distance.
    const lane = (index * 7) % fieldCount;
    const a = INNER_AU + (SPAN_AU * (lane + roll())) / fieldCount;
    const orbit: Orbit = {
      epochJd: epoch,
      a,
      e: 0.02 + 0.1 * roll(),
      i: 1 + 10 * roll(),
      node: 360 * roll(),
      peri: 360 * roll(),
      m0: 360 * roll(),
      n: meanMotion(a),
      plane: 'system',
      quality: 'estimated',
    };
    // Stony fields crowd the inner belt and carbonaceous ones the outer.
    const metallic = roll() < 0.22;
    const stony = roll() < 0.75 - (0.55 * (a - INNER_AU)) / SPAN_AU;
    const kind: FieldKind = metallic ? 'M' : stony ? 'S' : 'C';
    const barren = roll() < 0.24;
    const deposits: Deposit[] = [];
    for (const [material, chance] of finds[kind]) {
      const found = roll() < chance;
      const deposit = lode(material, roll);
      if (found && deposits.length < 3) deposits.push(deposit);
    }
    if (!deposits.length) deposits.push(lode(finds[kind][0][0], roll));
    return { index, name, kind, orbit, deposits: barren ? [] : deposits };
  });
  // Every belt holds some of everything, somewhere.
  const rich = fields.filter((f) => f.deposits.length);
  materialIds.forEach((material, i) => {
    if (fields.some((f) => f.deposits.some((d) => d.material === material))) return;
    const roll = random('aurora-belt/' + Math.floor(epoch) + '/' + material);
    const home = rich.filter((f) => f.deposits.length < 3);
    (home[(i * 5) % home.length] ?? rich[0] ?? fields[0]).deposits.push(lode(material, roll));
  });
  charted = { epoch, fields };
  return fields;
}
/** Where a field is, heliocentric km. */
export function fieldPosition(field: Field, epoch: number, elapsed: number): Vec3 {
  return orbitPosition(field.orbit, epoch + elapsed / DAY).map((x) => x * AU_KM) as Vec3;
}

// ── Craft ───────────────────────────────────────────────────────────────
export const craftSpecs = {
  scout: { name: 'Scout', plural: 'Scouts', drive: 3, limit: 3, work: 18 * 3600 },
  harvester: { name: 'Harvester', plural: 'Harvesters', drive: 2, limit: 3, work: 24 * 3600 },
} as const;
export type Craft = keyof typeof craftSpecs;
export const craftKinds = Object.keys(craftSpecs) as Craft[];

// The planner's own flight time for a straight-line range (`flightSeconds`
// in world/forces), so a scout and a ship of the powers keep the same clock.
export function runSeconds(rangeKm: number, drive: number) {
  const limit = drive * G;
  const cruise = rangeKm < 1_000_000 ? 4 + 2 * (drive - 1) : 64 + 20 * (drive - 1);
  return Math.max(rangeKm / cruise + cruise / limit, 6 * Math.sqrt(rangeKm / limit), 600);
}

// ── Fabrication ─────────────────────────────────────────────────────────
export const refits = ['bunkers', 'frames', 'drives', 'tooling', 'sensors', 'racks'] as const;
export type Refit = (typeof refits)[number];
export const maxTier = 3;
export type RecipeGroup = 'Fighters' | 'Fighter components' | 'Munitions' | 'Craft' | 'Refit' | 'Hardpoint parts';
type Recipe = {
  name: string;
  group: RecipeGroup;
  cost: Bill;
  hours: number;
  text: string;
  /** Components a bay takes from the racks as it starts the job. */
  needs?: Partial<Components>;
};
const works = {
  missiles: {
    name: 'Missile reload',
    group: 'Munitions',
    cost: { metal: 40, basalt: 10, hydrate: 20 },
    hours: 3,
    text: 'Twelve rounds for the magazines.',
  },
  torpedoes: {
    name: 'Torpedo pair',
    group: 'Munitions',
    cost: { metal: 60, hydrate: 30, pgm: 5 },
    hours: 5,
    text: 'Two torpedoes for the tubes.',
  },
  scout: {
    name: 'Scout',
    group: 'Craft',
    cost: { metal: 120, basalt: 40, ice: 30 },
    hours: 18,
    text: 'Another prospector, so two fields can be surveyed at once.',
  },
  harvester: {
    name: 'Harvester',
    group: 'Craft',
    cost: { metal: 180, basalt: 80, hydrate: 40 },
    hours: 24,
    text: 'Another hauler to work a second deposit.',
  },
  pickets: {
    name: 'Picket flight',
    group: 'Craft',
    cost: { metal: 160, basalt: 40, hydrate: 40 },
    hours: 12,
    text: 'Fighters to stand over the claims. They blunt a raid nobody meets, and two fly with her in a fight there.',
  },
  drones: {
    name: 'Recon drone',
    group: 'Craft',
    cost: { metal: 70, ice: 30, hydrate: 20 },
    hours: 8,
    text: 'Searches one stretch of the outer system as it passes, and does not come back.',
  },
  fabricator: {
    name: 'Fabricator bay',
    group: 'Craft',
    cost: { metal: 240, basalt: 120, pgm: 15 },
    hours: 48,
    text: 'A bay that builds bays. Each one works its own job.',
  },
  bunkers: {
    name: 'Bunker frames',
    group: 'Refit',
    cost: { basalt: 140, metal: 80 },
    hours: 12,
    text: 'Room for another 1,000 kg of material.',
  },
  frames: {
    name: 'Cargo frames',
    group: 'Refit',
    cost: { metal: 120, basalt: 60 },
    hours: 12,
    text: 'Harvesters lift 200 kg more rock a run.',
  },
  drives: {
    name: 'Craft drives',
    group: 'Refit',
    cost: { metal: 100, ice: 80, pgm: 8 },
    hours: 18,
    text: 'Scouts and harvesters fly 1 G harder.',
  },
  tooling: {
    name: 'Fabricator tooling',
    group: 'Refit',
    cost: { metal: 140, basalt: 40, pgm: 8 },
    hours: 18,
    text: 'Every bay works a quarter faster.',
  },
  sensors: {
    name: 'Sensor array',
    group: 'Refit',
    cost: { metal: 90, hydrate: 40, pgm: 15 },
    hours: 24,
    text: 'Radar and infrared reach 15% farther in battle.',
  },
  racks: {
    name: 'Ready racks',
    group: 'Refit',
    cost: { metal: 150, basalt: 60 },
    hours: 18,
    text: 'Four more missiles and two more torpedoes ready in battle.',
  },
  sabot: {
    name: 'Sabot rounds',
    group: 'Munitions',
    cost: { metal: 60, pgm: 1 },
    hours: 2,
    text: 'One load of armor-piercing darts for chain guns.',
  },
  nuclear: {
    name: 'Nuclear missiles',
    group: 'Munitions',
    cost: { metal: 60, hydrate: 30, pgm: 12 },
    hours: 8,
    text: 'One load of four heavy warheads for missile cells.',
  },
  mines: {
    name: 'Seeker mines',
    group: 'Munitions',
    cost: { metal: 80, basalt: 20, pgm: 4 },
    hours: 5,
    text: 'One load of six mines for a mine rail.',
  },
  ...componentWorks,
  ...fighterWorks,
} as const satisfies Record<string, Recipe>;
export type WorkId = keyof typeof works;
/** A recipe for a part from the catalog in lib/fitting. */
export type PartRecipeId = `part/${string}`;
export type RecipeId = WorkId | PartRecipeId;
export const partRecipeId = (part: string): PartRecipeId => `part/${part}`;
export const recipes: Record<RecipeId, Recipe> = {
  ...works,
  ...Object.fromEntries(
    loose.map((part) => [
      partRecipeId(part.id),
      { name: part.name, group: 'Hardpoint parts' as const, text: part.text, ...partRecipes[part.id] },
    ]),
  ),
};
/** Everything but the parts, which have a list of their own. */
export const recipeIds = Object.keys(works) as WorkId[];
export const recipeGroups: RecipeGroup[] = ['Fighters', 'Fighter components', 'Munitions', 'Craft', 'Refit'];
const isRefit = (id: RecipeId): id is Refit => refits.some((r) => r === id);
/** The part a recipe makes, if it makes one. */
export const partOf = (id: RecipeId): Component | undefined =>
  id.startsWith('part/') ? partById(id.slice('part/'.length)) : undefined;

export const magazineSize = { missiles: 120, torpedoes: 60 } as const;
export type Round = keyof typeof magazineSize;
const batch = { missiles: 12, torpedoes: 2 } as const;
// Loads for parts that use more than one kind of round.
export const loads = ['sabot', 'nuclear', 'mines'] as const;
export type Load = (typeof loads)[number];
export const loadLimit = 12;
const isLoad = (id: RecipeId): id is Load => loads.some((load) => load === id);
const BUNKERS = 2000,
  BUNKER_TIER = 1000,
  LIFT = 400,
  LIFT_TIER = 200,
  MAX_BAYS = 4,
  MAX_PICKETS = 3,
  MAX_DRONES = 6,
  /** With racks of probes in every bay she has. */
  MOST_DRONES = 30,
  // A squadron of twelve, with every component it is made of.
  MAX_QUEUE = 80,
  // Fighters called off leave their components behind, past the racks' own limit.
  MAX_COMPONENTS = rackSize + MAX_QUEUE + MAX_BAYS,
  MAX_SORTIES = 6;

// ── State ───────────────────────────────────────────────────────────────
type Entry = { at: number; text: string };
const note = (s: { log: Entry[] }, at: number, text: string) => [{ at, text }, ...s.log].slice(0, 16);
const seconds = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1e11));
const kg = v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(1_000_000));
const count = (max: number, min = 0) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const index = count(fieldCount - 1);
const coordinate = v.pipe(v.number(), v.finite());
const recipe = v.pipe(v.string(), v.maxLength(64));
const known = (id: string): id is RecipeId => Object.hasOwn(recipes, id);
const sortie = v.pipe(
  v.object({
    craft: v.picklist(craftKinds),
    field: index,
    // A harvester's deposit, the ore it brings home and whether it goes again.
    deposit: v.optional(count(2)),
    kg: v.optional(v.pipe(kg, v.minValue(1))),
    repeat: v.optional(v.boolean()),
    // Where Aurora lay when it left, heliocentric km.
    from: v.tuple([coordinate, coordinate, coordinate]),
    depart: seconds,
    leg: v.pipe(seconds, v.minValue(1)),
    work: seconds,
  }),
  v.check((s) => (s.craft === 'harvester') === (s.deposit !== undefined && s.kg !== undefined)),
);
export type Sortie = v.InferOutput<typeof sortie>;
const job = v.object({ recipe, left: v.pipe(seconds, v.minValue(0)), total: v.pipe(seconds, v.minValue(1)) });
const tier = count(maxTier);
// A run to a site of the world she circles. It keeps no position: the craft
// never leaves that world, and is home again within the day.
const siteId = v.pipe(
  v.string(),
  v.check((id) => !!siteOf(id)),
);
const gathering = v.pipe(
  v.object({
    craft: v.picklist(craftKinds),
    site: siteId,
    kg: v.optional(v.pipe(kg, v.minValue(1))),
    repeat: v.optional(v.boolean()),
    depart: seconds,
    leg: v.pipe(seconds, v.minValue(1)),
    work: seconds,
  }),
  v.check((x) => (x.craft === 'harvester') === (x.kg !== undefined)),
);
export type Gathering = v.InferOutput<typeof gathering>;
const local = v.object({
  runs: v.pipe(v.array(gathering), v.maxLength(MAX_SORTIES)),
  // What was out of a site, and when that was so. It renews from there.
  taken: v.record(siteId, v.object({ kg, at: seconds })),
  proven: v.array(siteId),
});
// The quartermaster left one gun in the store, so the first thing a captain
// does with a hardpoint can be to put something on it.
const firstLocker = () => openLocker({ 'chain-gun': 1 });
const noLoads = () => ({ sabot: 0, nuclear: 0, mines: 0 });
// One Eagle in pieces came aboard with her, so a first fighter needs only putting together.
const firstComponents = (): Components => ({ airframe: 1, engine: 1, avionics: 1, guns: 1 });
const component = count(MAX_COMPONENTS);
const fullWings = (): Record<Wing, number> => ({ ...wingStands });
const openLocal = (): v.InferOutput<typeof local> => ({ runs: [], taken: {}, proven: [] });
const state = v.object({
  // The voyage time everything below is settled to.
  at: seconds,
  stores: v.object({ ice: kg, basalt: kg, hydrate: kg, metal: kg, pgm: kg }),
  craft: v.object({ scout: count(craftSpecs.scout.limit, 1), harvester: count(craftSpecs.harvester.limit, 1) }),
  sorties: v.pipe(v.array(sortie), v.maxLength(MAX_SORTIES)),
  surveyed: v.pipe(v.array(index), v.maxLength(fieldCount)),
  // Work at the world she circles, which flights saved before it had none of.
  local: v.optional(local, openLocal),
  // Parts, fits and drawings, and the loads they fire. Older flights had none.
  locker: v.optional(lockerSchema, firstLocker),
  loads: v.optional(v.object({ sabot: count(loadLimit), nuclear: count(loadLimit), mines: count(loadLimit) }), noLoads),
  // A ship in the hands of a yard gang, and the loadout she will have.
  yard: v.optional(
    v.nullable(
      v.object({
        ship: v.string(),
        fit: v.record(v.string(), v.string()),
        upgrades: v.optional(v.array(v.string())),
        done: seconds,
        // Work that only the yard alongside can do.
        berth: v.boolean(),
      }),
    ),
    null,
  ),
  // Ore taken or booked from a deposit, by 'field/deposit'.
  taken: v.record(v.pipe(v.string(), v.regex(/^\d{1,2}\/[0-2]$/)), kg),
  bays: v.pipe(v.array(v.nullable(job)), v.minLength(1), v.maxLength(MAX_BAYS)),
  queue: v.pipe(v.array(recipe), v.maxLength(MAX_QUEUE)),
  tiers: v.object({ bunkers: tier, frames: tier, drives: tier, tooling: tier, sensors: tier, racks: tier }),
  magazine: v.object({ missiles: count(magazineSize.missiles), torpedoes: count(magazineSize.torpedoes) }),
  // Flights saved before the story had none of these: fighters to stand over
  // a claim, drones on the rack, and counts of all she has built and landed.
  pickets: v.optional(count(MAX_PICKETS), 0),
  drones: v.optional(count(MOST_DRONES), 0),
  built: v.optional(v.record(recipe, count(1_000_000)), {}),
  landed: v.optional(count(1_000_000_000), 0),
  // Components in the racks, and the fighters of each type she can put in the
  // air. Flights saved before the bays built fighters have full wings.
  components: v.optional(
    v.object({ airframe: component, engine: component, avionics: component, guns: component }),
    firstComponents,
  ),
  wings: v.optional(
    v.object({
      eagle: count(wingLimit('eagle')),
      corinari: count(wingLimit('corinari')),
      takaran: count(wingLimit('takaran')),
    }),
    fullWings,
  ),
  log: v.pipe(v.array(v.object({ at: seconds, text: v.pipe(v.string(), v.maxLength(120)) })), v.maxLength(16)),
});
const mended = v.pipe(
  state,
  // A job this version does not know is struck, and the flight goes on.
  v.transform((s) => {
    const queue = s.queue.filter(known);
    const bays = s.bays.map((b) => (b && known(b.recipe) ? { ...b, recipe: b.recipe } : null));
    const struck = s.queue.length - queue.length + s.bays.filter((b) => b && !known(b.recipe)).length;
    const log = struck
      ? note(s, s.at, struck + ' unknown job' + (struck > 1 ? 's' : '') + ' struck from the bays')
      : s.log;
    return { ...s, queue, bays, log };
  }),
);
export type Industry = v.InferOutput<typeof mended>;
export const industrySchema = v.pipe(
  mended,
  v.check((s) => craftKinds.every((kind) => ready(s, kind) >= 0)),
);
/** Whether a saved state fits the belt of its own flight. */
export function validIndustry(s: Industry, epoch: number) {
  const fields = beltFields(epoch);
  const there = (field: number, deposit: number) => !!fields[field]?.deposits[deposit];
  return (
    s.sorties.every((x) => x.deposit === undefined || there(x.field, x.deposit)) &&
    Object.keys(s.taken).every((slot) => there(...(slot.split('/').map(Number) as [number, number])))
  );
}

/** A new flight: two bays, a scout, a harvester, and enough in the bunkers
 * for a first job. She sailed with her magazines a little short. */
export const openIndustry = (at = 0): Industry => ({
  at,
  stores: { ice: 80, basalt: 160, hydrate: 80, metal: 240, pgm: 0 },
  craft: { scout: 1, harvester: 1 },
  sorties: [],
  surveyed: [],
  local: openLocal(),
  taken: {},
  bays: [null, null],
  queue: [],
  tiers: { bunkers: 0, frames: 0, drives: 0, tooling: 0, sensors: 0, racks: 0 },
  magazine: { missiles: 96, torpedoes: 48 },
  pickets: 0,
  drones: 0,
  built: {},
  landed: 0,
  components: firstComponents(),
  wings: fullWings(),
  locker: firstLocker(),
  loads: noLoads(),
  yard: null,
  log: [],
});

// ── Readings ────────────────────────────────────────────────────────────
export const capacity = (s: Industry) => BUNKERS + BUNKER_TIER * s.tiers.bunkers;
export const stored = (s: Industry) => materialIds.reduce((n, id) => n + s.stores[id], 0);
/** Ore on its way home that the bunkers already keep room for. */
export const inbound = (s: Industry) => [...s.sorties, ...s.local.runs].reduce((n, x) => n + (x.kg ?? 0), 0);
export const room = (s: Industry) => capacity(s) - stored(s) - inbound(s);
/** What Aurora's fitted rooms do on the way. Hers as built are in the figures of this file already. */
const rooms = (s: Industry) => aboard(Object.values(s.locker.fits.aurora?.fit ?? {}));
export const lift = (s: Industry) => Math.round((LIFT + LIFT_TIER * s.tiers.frames) * haulWith(rooms(s).diggers));
export const driveOf = (s: Industry, craft: Craft) => craftSpecs[craft].drive + s.tiers.drives;
export const pace = (s: Industry) => 1 + 0.25 * (s.tiers.tooling + rooms(s).tooling);
/** Recon drones and probes she has racks for. */
export const droneLimit = (s: Industry) => Math.min(MOST_DRONES, MAX_DRONES + rooms(s).probes);
export function ready(s: Industry, craft: Craft) {
  return s.craft[craft] - [...s.sorties, ...s.local.runs].filter((x) => x.craft === craft).length;
}
/** What Aurora carries into a fight: the rounds on her ready racks, never
 * more than the magazines hold, and how far her sensors reach. */
export const battleKit = (s: Industry) => ({
  Missiles: Math.min(s.magazine.missiles, 12 + 4 * s.tiers.racks),
  Torpedoes: Math.min(s.magazine.torpedoes, 6 + 2 * s.tiers.racks),
  reach: 1 + 0.15 * s.tiers.sensors + (rooms(s).scans ? 0.5 : 0),
});

const key = (field: number, deposit: number) => field + '/' + deposit;
export const left = (s: Industry, field: Field, deposit: number) =>
  Math.max(0, field.deposits[deposit].kg - (s.taken[key(field.index, deposit)] ?? 0));
/** What one run brings home from a deposit: a full lift of rock, less the
 * waste a lean grade leaves in it. */
export const haul = (s: Industry, field: Field, deposit: number) =>
  Math.min(left(s, field, deposit), Math.round(lift(s) * field.deposits[deposit].grade));

export type FieldStatus = 'unknown' | 'scouting' | 'barren' | 'found' | 'working' | 'spent';
export function fieldStatus(s: Industry, field: Field): FieldStatus {
  if (!s.surveyed.includes(field.index))
    return s.sorties.some((x) => x.craft === 'scout' && x.field === field.index) ? 'scouting' : 'unknown';
  if (!field.deposits.length) return 'barren';
  if (s.sorties.some((x) => x.craft === 'harvester' && x.field === field.index)) return 'working';
  return field.deposits.some((_, i) => left(s, field, i) > 0) ? 'found' : 'spent';
}

// Jobs of one kind already paid for: in the queue or in a bay.
export const pending = (s: Industry, id: RecipeId) =>
  s.queue.filter((x) => x === id).length + s.bays.filter((b) => b?.recipe === id).length;
/** The tier the next order of a refit would build, past its last if none is left. */
export const nextTier = (s: Industry, id: Refit) => s.tiers[id] + pending(s, id) + 1;
const scale = (s: Industry, id: RecipeId) => (isRefit(id) ? Math.min(maxTier, nextTier(s, id)) : 1);
/** What the next job of a recipe costs, and how long it takes a bay. What it needs from the racks is not in it. */
export function bill(s: Industry, id: RecipeId): { cost: Bill; seconds: number } {
  const by = scale(s, id);
  const cost: Bill = {};
  for (const [material, amount] of Object.entries(recipes[id].cost) as [Material, number][])
    cost[material] = amount * by;
  return { cost, seconds: recipes[id].hours * 3600 * by };
}
/** How many of a thing she has, the most she can have, and how many one job adds. */
export function holding(s: Industry, id: WorkId): { have: number; most: number; adds: number } {
  if (id === 'missiles' || id === 'torpedoes')
    return { have: s.magazine[id], most: magazineSize[id], adds: batch[id] };
  if (id === 'scout' || id === 'harvester') return { have: s.craft[id], most: craftSpecs[id].limit, adds: 1 };
  if (id === 'fabricator') return { have: s.bays.length, most: MAX_BAYS, adds: 1 };
  if (id === 'pickets') return { have: s.pickets, most: MAX_PICKETS, adds: 1 };
  if (id === 'drones') return { have: s.drones, most: droneLimit(s), adds: 1 };
  if (isFighter(id)) return { have: s.wings[id], most: wingLimit(id), adds: 1 };
  if (isComponent(id)) return { have: s.components[id], most: rackSize, adds: 1 };
  if (isLoad(id)) return { have: s.loads[id], most: loadLimit, adds: 1 };
  return { have: s.tiers[id], most: maxTier, adds: 1 };
}
const short = (s: Industry, cost: Bill) =>
  (Object.entries(cost) as [Material, number][]).find(([material, amount]) => s.stores[material] < amount);

// ── Components ──────────────────────────────────────────────────────────
const needs = (id: RecipeId) => recipes[id].needs ?? {};
/** Components of one kind that fighters in the queue are waiting to take. */
export const claimed = (s: Industry, id: FighterComponent) =>
  s.queue.reduce((sum, job) => sum + (needs(job)[id] ?? 0), 0);
/** What is left of a component once every fighter on order has its own. Below
 * nothing when a component they wait for was struck from the queue. */
export const spare = (s: Industry, id: FighterComponent) => s.components[id] + pending(s, id) - claimed(s, id);
/** Components a waiting job is still short of in the racks. */
export const awaiting = (s: Industry, id: RecipeId) =>
  componentIds.filter((part) => s.components[part] < (needs(id)[part] ?? 0));

const sum = (into: Bill, cost: Bill, times: number) => {
  for (const [material, amount] of Object.entries(cost) as [Material, number][])
    into[material] = (into[material] ?? 0) + amount * times;
};
/** What an order comes to, with every component that has to be made for it. */
export type Quote = { cost: Bill; seconds: number; make: Partial<Components>; jobs: number };
export function quote(s: Industry, id: RecipeId, times = 1): Quote {
  const cost: Bill = {};
  const make: Partial<Components> = {};
  let seconds = 0,
    jobs = times;
  // Each tier of a refit is dearer than the last.
  for (let i = 0; i < times; i++) {
    const by = isRefit(id) ? Math.min(maxTier, nextTier(s, id) + i) : 1;
    sum(cost, recipes[id].cost, by);
    seconds += recipes[id].hours * 3600 * by;
  }
  for (const part of componentIds) {
    const need = (needs(id)[part] ?? 0) * times;
    const lack = need && Math.max(0, need - spare(s, part));
    if (!lack) continue;
    make[part] = lack;
    jobs += lack;
    seconds += recipes[part].hours * 3600 * lack;
    sum(cost, recipes[part].cost, lack);
  }
  return { cost, seconds, make, jobs };
}

// ── The parts store ─────────────────────────────────────────────────────
export const storeSize = (s: Industry) => STORE + 20 * s.tiers.bunkers;
/** Places taken: by parts in store, by jobs under way and by parts a yard gang holds. */
export const storeTaken = (s: Industry) =>
  storeUsed(s.locker.parts) +
  [...s.queue, ...s.bays.map((b) => b?.recipe)].reduce((sum, id) => {
    const part = id && partOf(id);
    return part ? sum + terms[part.size].slots : sum;
  }, 0);

/** Why a recipe cannot be ordered now, so many times over. The place is what lies alongside. */
export function orderIssue(s: Industry, id: RecipeId, place: Place = 'none', times = 1): string | undefined {
  // On order already, with all but the last of these.
  const waiting = pending(s, id) + times - 1;
  const part = partOf(id);
  if (id.startsWith('part/')) {
    if (!part || part.bound) return 'Cannot be made';
    if (!s.locker.plans.includes(part.id)) return 'Needs the drawings';
    const issue = makeIssue(part, Math.max(s.tiers.tooling, rooms(s).tooling), place);
    if (issue) return issue;
    if (storeTaken(s) + terms[part.size].slots * times > storeSize(s)) return 'No room in the parts store';
  } else if (isLoad(id)) {
    if (s.loads[id] + waiting >= loadLimit) return 'Racks full';
  } else if (id === 'missiles' || id === 'torpedoes') {
    if (s.magazine[id] + batch[id] * waiting >= magazineSize[id]) return 'Magazines full';
  } else if (id === 'scout' || id === 'harvester') {
    if (s.craft[id] + waiting >= craftSpecs[id].limit) return 'No berth for another';
  } else if (id === 'pickets') {
    if (s.pickets + waiting >= MAX_PICKETS) return 'No room for another flight';
  } else if (id === 'drones') {
    if (s.drones + waiting >= droneLimit(s)) return 'Drone rack full';
  } else if (id === 'fabricator') {
    if (s.bays.length + waiting >= MAX_BAYS) return 'No room for another bay';
  } else if (isFighter(id)) {
    if (s.wings[id] + waiting >= wingLimit(id)) return 'Hangars full';
  } else if (isComponent(id)) {
    if (spare(s, id) + times > rackSize) return 'Racks full';
  } else if (isRefit(id) && nextTier(s, id) + times - 1 > maxTier) return 'Fully fitted';
  const { cost, jobs } = quote(s, id, times);
  if (s.queue.length + jobs > MAX_QUEUE) return 'Queue full';
  const lack = short(s, cost);
  if (lack) return 'Short of ' + materials[lack[0]].name.toLowerCase();
}
/** The most of a recipe that can be ordered at once, and what stops the next. */
export function mostOf(s: Industry, id: RecipeId, place: Place = 'none'): { count: number; issue: string } {
  let low = 0,
    high = MAX_QUEUE + 1;
  // Whatever stops one order stops every larger one.
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if (orderIssue(s, id, place, middle)) high = middle;
    else low = middle;
  }
  return { count: low, issue: orderIssue(s, id, place, low + 1)! };
}

const noCraft = (s: Industry, craft: Craft) =>
  ready(s, craft) > 0
    ? undefined
    : s.craft[craft] === 1
      ? craftSpecs[craft].name + ' is away'
      : 'All ' + craft + 's are away';
/** Why a craft cannot be sent to a field now. */
export function launchIssue(s: Industry, field: Field, craft: Craft, deposit?: number): string | undefined {
  const away = noCraft(s, craft);
  if (away) return away;
  if (s.sorties.length >= MAX_SORTIES) return 'Too many craft away';
  const known = s.surveyed.includes(field.index);
  if (craft === 'scout') {
    if (known) return 'Already surveyed';
    if (s.sorties.some((x) => x.craft === 'scout' && x.field === field.index)) return 'A scout is on its way';
    return;
  }
  if (!known) return 'Scout this field first';
  if (deposit === undefined || !field.deposits[deposit]) return 'Nothing found here';
  if (!left(s, field, deposit)) return 'Worked out';
  if (room(s) < haul(s, field, deposit)) return 'Bunkers full';
}

/** One way from where Aurora lies to where the field will be on arrival. */
export function quoteRun(s: Industry, field: Field, craft: Craft, epoch: number, elapsed: number, from: Vec3) {
  const drive = driveOf(s, craft);
  let leg = 0,
    km = 0;
  // The field moves while the craft flies. Two passes settle the meeting.
  for (let pass = 0; pass < 3; pass++) {
    const to = fieldPosition(field, epoch, elapsed + leg);
    km = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]);
    leg = runSeconds(km, drive);
  }
  return { km, leg, work: craftSpecs[craft].work, total: 2 * leg + craftSpecs[craft].work };
}

// ── Orders ──────────────────────────────────────────────────────────────
const add = (stores: Stock, cost: Bill, sign: 1 | -1): Stock => {
  const next = { ...stores };
  for (const [material, amount] of Object.entries(cost) as [Material, number][]) next[material] += sign * amount;
  return next;
};

export type LaunchOrder = { craft: Craft; field: number; deposit?: number; repeat?: boolean };
/** Send a scout to survey, or a harvester to a deposit a scout found. The
 * same state back means the order did not stand. */
export function launch(s: Industry, order: LaunchOrder, epoch: number, elapsed: number, from: Vec3): Industry {
  const field = beltFields(epoch)[order.field];
  if (!field || launchIssue(s, field, order.craft, order.deposit)) return s;
  const { leg, work } = quoteRun(s, field, order.craft, epoch, elapsed, from);
  const run: Sortie = { craft: order.craft, field: field.index, from: [...from], depart: elapsed, leg, work };
  if (order.craft === 'scout')
    return {
      ...s,
      sorties: [...s.sorties, run],
      log: note(s, elapsed, 'Scout away to ' + field.name + ' field'),
    };
  const deposit = order.deposit!;
  const load = haul(s, field, deposit);
  const slot = key(field.index, deposit);
  return {
    ...s,
    sorties: [...s.sorties, { ...run, deposit, kg: load, repeat: order.repeat || undefined }],
    taken: { ...s.taken, [slot]: (s.taken[slot] ?? 0) + load },
    log: note(s, elapsed, 'Harvester away to ' + field.name + ' field'),
  };
}
/** Whether a harvester goes out again when it gets home. */
export function setRepeat(s: Industry, sortie: number, repeat: boolean): Industry {
  const run = s.sorties[sortie];
  if (run?.craft !== 'harvester' || !!run.repeat === repeat) return s;
  return { ...s, sorties: s.sorties.map((x, i) => (i === sortie ? { ...x, repeat: repeat || undefined } : x)) };
}

// ── Local sites ─────────────────────────────────────────────────────────
/** What a site will give now: its reserve, less what is out of it, plus what
 * has renewed since. */
export function siteLeft(s: Industry, site: LocalSite, elapsed: number) {
  const out = s.local.taken[site.id];
  if (!out) return site.reserve;
  const renewed = (site.renew * Math.max(0, elapsed - out.at)) / DAY;
  return Math.floor(Math.min(site.reserve, site.reserve - out.kg + renewed));
}
export const siteProven = (s: Industry, site: LocalSite) => !site.hidden || s.local.proven.includes(site.id);
export const siteHaul = (s: Industry, site: LocalSite, elapsed: number) =>
  Math.min(siteLeft(s, site, elapsed), Math.round(lift(s) * site.grade));
export function quoteGathering(s: Industry, site: LocalSite, craft: Craft) {
  // Short hops on thrusters. A harder drive helps, by less than it does on the way to the belt.
  const leg = Math.round(siteLeg[site.reach] * Math.sqrt(craftSpecs[craft].drive / driveOf(s, craft)));
  const work = craft === 'scout' ? surveySeconds : gatherSeconds;
  return { leg, work, total: 2 * leg + work };
}
/** Why a craft cannot be sent to a site of this world now. */
export function gatherIssue(s: Industry, site: LocalSite, craft: Craft, elapsed: number): string | undefined {
  const away = noCraft(s, craft);
  if (away) return away;
  if (craft === 'scout') {
    if (siteProven(s, site)) return 'Already proven';
    return s.local.runs.some((x) => x.craft === 'scout' && x.site === site.id) ? 'A scout is on its way' : undefined;
  }
  if (!siteProven(s, site)) return 'Scout this site first';
  const load = siteHaul(s, site, elapsed);
  if (!load) return 'Worked out for now';
  if (room(s) < load) return 'Bunkers full';
}
function take(s: Industry, site: LocalSite, load: number, at: number): Industry['local']['taken'] {
  return { ...s.local.taken, [site.id]: { kg: site.reserve - siteLeft(s, site, at) + load, at } };
}
export type GatherOrder = { craft: Craft; site: string; repeat?: boolean };
/** Send a harvester to a local site, or a scout to prove one. */
export function gather(s: Industry, order: GatherOrder, elapsed: number): Industry {
  const site = siteOf(order.site);
  if (!site || gatherIssue(s, site, order.craft, elapsed)) return s;
  const { leg, work } = quoteGathering(s, site, order.craft);
  const run: Gathering = { craft: order.craft, site: site.id, depart: elapsed, leg, work };
  const log = note(s, elapsed, craftSpecs[order.craft].name + ' away to ' + site.name);
  if (order.craft === 'scout') return { ...s, local: { ...s.local, runs: [...s.local.runs, run] }, log };
  const load = siteHaul(s, site, elapsed);
  return {
    ...s,
    local: {
      ...s.local,
      runs: [...s.local.runs, { ...run, kg: load, repeat: order.repeat || undefined }],
      taken: take(s, site, load, elapsed),
    },
    log,
  };
}
export function setGatherRepeat(s: Industry, index: number, repeat: boolean): Industry {
  const run = s.local.runs[index];
  if (run?.craft !== 'harvester' || !!run.repeat === repeat) return s;
  const runs = s.local.runs.map((x, i) => (i === index ? { ...x, repeat: repeat || undefined } : x));
  return { ...s, local: { ...s.local, runs } };
}
/** She is leaving the world. Craft finish the run they are on and follow. */
export function standDown(s: Industry, staying?: string): Industry {
  const leaving = (x: Gathering) => !!x.repeat && siteOf(x.site)!.world !== staying;
  if (!s.local.runs.some(leaving)) return s;
  const runs = s.local.runs.map((x) => (leaving(x) ? { ...x, repeat: undefined } : x));
  return { ...s, local: { ...s.local, runs } };
}
/** How far along a local run is: the leg it is on, and how far along that. */
export function gatherFix(x: Gathering, elapsed: number) {
  const t = Math.max(0, elapsed - x.depart);
  const total = 2 * x.leg + x.work;
  const home = Math.max(0, total - t);
  if (t < x.leg) return { phase: 'outbound' as const, u: t / x.leg, next: x.leg - t, home, total };
  if (t < x.leg + x.work) return { phase: 'working' as const, u: 1, next: x.leg + x.work - t, home, total };
  return { phase: 'inbound' as const, u: home / x.leg, next: home, home, total };
}
/** Take material aboard from alongside, or hand it over. */
export function shift(s: Industry, material: Material, amount: number): Industry {
  if (!amount || !Number.isSafeInteger(amount) || s.stores[material] + amount < 0) return s;
  if (amount > 0 && room(s) < amount) return s;
  return { ...s, stores: { ...s.stores, [material]: s.stores[material] + amount } };
}

/** Pay for a job, or several of a kind, and put it in the queue. A free bay
 * takes it at once. Components a fighter lacks are ordered and paid for ahead
 * of her, all or nothing. */
export function order(s: Industry, id: RecipeId, place?: Place, times = 1): Industry {
  if (!Number.isInteger(times) || times < 1 || orderIssue(s, id, place, times)) return s;
  let next: Industry = { ...s, stores: add(s.stores, quote(s, id, times).cost, -1) };
  // One at a time, so the first fighter is whole before the second is begun.
  for (let i = 0; i < times; i++) {
    const { make } = quote(next, id);
    const parts = componentIds.flatMap((part) => Array.from({ length: make[part] ?? 0 }, () => part));
    next = { ...next, queue: [...next.queue, ...parts, id] };
  }
  return assign(next);
}
/** Strike a job no bay has started, and have its material back. A fighter
 * leaves the components made for her in the racks. */
export function cancel(s: Industry, queued: number): Industry {
  const id = s.queue[queued];
  if (!id) return s;
  const queue = s.queue.filter((_, i) => i !== queued);
  // The dearest pending tier is the one that goes.
  const rest = { ...s, queue };
  return { ...rest, stores: add(s.stores, bill(rest, id).cost, 1) };
}
/** Why a part in store cannot be broken up. */
export function scrapIssue(s: Industry, id: string): string | undefined {
  if (!s.locker.parts[id]) return 'None in store';
  const back = Object.values(scrapOf(id)).reduce((sum, amount) => sum + amount, 0);
  if (room(s) < back) return 'Bunkers full';
}
/** Break up a part for some of its material. Whoever takes one apart knows how it is made. */
export function scrap(s: Industry, id: string): Industry {
  if (scrapIssue(s, id)) return s;
  const part = partById(id)!;
  const fresh = !s.locker.plans.includes(id);
  return {
    ...s,
    stores: add(s.stores, scrapOf(id), 1),
    locker: learn(stow(s.locker, id, -1), id),
    log: note(s, s.at, part.name + ' scrapped' + (fresh ? ' · drawings made' : '')),
  };
}

/** What a change of fit would take: the gang's time, its fee, and why it cannot be done. */
export function quoteFit(s: Industry, ship: Ship, to: Loadout, place: Place) {
  const from = loadoutOf(ship, s.locker.fits[ship.id]);
  const parts = handled(ship, from, to);
  const hours = fittingHours(parts);
  const needsYard = parts.map((id) => yardIssue(partById(id)!, place));
  const berth = parts.some((id) => yardIssue(partById(id)!, 'none'));
  const issue = s.yard
    ? 'The gang is still at work on ' + (s.yard.ship === ship.id ? 'her' : 'another ship') + '.'
    : refitIssue(ship, s.locker, to, storeSize(s)) || needsYard.find(Boolean) || '';
  return { hours, fee: berth ? fittingFee(parts) : 0, berth, issue, changes: parts.length };
}
/** Hand her to the gang. The parts go on her when it is done, and wait in store until then. */
export function startFit(s: Industry, ship: Ship, to: Loadout, place: Place): Industry {
  const { hours, berth, issue } = quoteFit(s, ship, to, place);
  if (issue) return s;
  const upgrades = to.upgrades?.length ? { upgrades: to.upgrades } : {};
  return {
    ...s,
    yard: { ship: ship.id, fit: { ...to.fit }, ...upgrades, done: s.at + hours * 3600, berth },
    log: note(s, s.at, ship.frame.name + ' in hand · ' + hours + ' h'),
  };
}
/** Stop the gang, or lose it by leaving the yard. Everything stays as it was. */
export function stopFit(s: Industry): Industry {
  return s.yard ? { ...s, yard: null, log: note(s, s.at, 'Yard work stopped. Nothing was changed') } : s;
}
/** Finish the yard's work when its time has come. */
export function settleFit(s: Industry, shipOf: (id: string) => Ship | undefined): Industry {
  if (!s.yard || s.at < s.yard.done) return s;
  const ship = shipOf(s.yard.ship);
  const to = { fit: s.yard.fit, ...(s.yard.upgrades ? { upgrades: s.yard.upgrades } : {}) };
  const idle = { ...s, yard: null };
  if (!ship) return idle;
  const issue = refitIssue(ship, s.locker, to, storeSize(s));
  if (issue) return { ...idle, log: note(s, s.yard.done, 'Yard work stopped · ' + issue) };
  return {
    ...idle,
    locker: refit(ship, s.locker, to),
    log: note(s, s.yard.done, ship.frame.name + ' ready · new parts fitted'),
  };
}
/** Swap the locker for another, after a purchase or a change of names. */
export const logged = (s: Industry, text: string): Industry => ({ ...s, log: note(s, s.at, text) });
export const withLocker = (s: Industry, locker: Locker): Industry => (locker === s.locker ? s : { ...s, locker });

/** Move her own rigs' ore from the cargo hold into the bunkers. */
export function stock(s: Industry, material: Material, amount: number): Industry {
  return amount > 0 ? shift(s, material, amount) : s;
}
/** A round fired in battle leaves the magazine. */
export function expend(s: Industry, round: Round): Industry {
  if (!s.magazine[round]) return s;
  return { ...s, magazine: { ...s.magazine, [round]: s.magazine[round] - 1 } };
}

/** A fighter does not come home. */
export function loseFighter(s: Industry, wing: Wing): Industry {
  return s.wings[wing] ? { ...s, wings: { ...s.wings, [wing]: s.wings[wing] - 1 } } : s;
}

/** A recon drone leaves the rack and does not come back. */
export function expendDrone(s: Industry): Industry {
  return s.drones ? { ...s, drones: s.drones - 1 } : s;
}
/** The most of a material the bunkers will take alongside what is already bound for them. */
export const fits = (s: Industry, amount: number) => Math.max(0, Math.min(amount, room(s)));

// ── The clock ───────────────────────────────────────────────────────────
// The time a refit takes depends on the tier it builds, which the bays
// already working on the same refit decide. Work it out as a bay takes it.
// A fighter waits for her components, and the jobs behind her go ahead.
function assign(s: Industry): Industry {
  if (!s.queue.length || !s.bays.includes(null)) return s;
  const bays = [...s.bays];
  const queue = [...s.queue];
  let racks = s.components;
  for (let i = 0; i < bays.length && queue.length; i++) {
    if (bays[i]) continue;
    const next = queue.findIndex((id) => componentIds.every((part) => racks[part] >= (needs(id)[part] ?? 0)));
    if (next < 0) break;
    const [id] = queue.splice(next, 1);
    if (recipes[id].needs) {
      racks = { ...racks };
      for (const part of componentIds) racks[part] -= needs(id)[part] ?? 0;
    }
    // Only the bays are ahead of it. What still waits in the queue is behind.
    const ahead = bays.filter((b) => b?.recipe === id).length;
    const total = recipes[id].hours * 3600 * (isRefit(id) ? Math.min(maxTier, s.tiers[id] + ahead + 1) : 1);
    bays[i] = { recipe: id, left: total, total };
  }
  return queue.length === s.queue.length ? s : { ...s, bays, queue, components: racks };
}

function finish(s: Industry, id: RecipeId, at: number): Industry {
  const next = deliver(s, id, at);
  return next === s ? s : { ...next, built: { ...next.built, [id]: (next.built[id] ?? 0) + 1 } };
}
function deliver(s: Industry, id: RecipeId, at: number): Industry {
  const done = (text: string) => note(s, at, text);
  if (id === 'missiles' || id === 'torpedoes') {
    const magazine = { ...s.magazine, [id]: Math.min(magazineSize[id], s.magazine[id] + batch[id]) };
    return { ...s, magazine, log: done(recipes[id].name + ' struck below') };
  }
  if (id === 'scout' || id === 'harvester') {
    const craft = { ...s.craft, [id]: Math.min(craftSpecs[id].limit, s.craft[id] + 1) };
    return { ...s, craft, log: done(craftSpecs[id].name + ' ' + craft[id] + ' rolled out') };
  }
  if (id === 'pickets') {
    const pickets = Math.min(MAX_PICKETS, s.pickets + 1);
    return { ...s, pickets, log: done('Picket flight ' + pickets + ' ready') };
  }
  if (id === 'drones') {
    const drones = Math.min(MOST_DRONES, s.drones + 1);
    return { ...s, drones, log: done('Recon drone on the rack · ' + drones + ' aboard') };
  }
  if (id === 'fabricator') {
    if (s.bays.length >= MAX_BAYS) return s;
    return { ...s, bays: [...s.bays, null], log: done('Fabricator bay ' + (s.bays.length + 1) + ' online') };
  }
  if (isComponent(id)) {
    const components = { ...s.components, [id]: Math.min(MAX_COMPONENTS, s.components[id] + 1) };
    return { ...s, components, log: done(recipes[id].name + ' in the racks') };
  }
  if (isFighter(id)) {
    const wings = { ...s.wings, [id]: Math.min(wingLimit(id), s.wings[id] + 1) };
    return { ...s, wings, log: done(recipes[id].name + ' rolled out · ' + wings[id] + ' aboard') };
  }
  const part = partOf(id);
  if (part) return { ...s, locker: stow(s.locker, part.id), log: done(part.name + ' in store') };
  if (isLoad(id))
    return {
      ...s,
      loads: { ...s.loads, [id]: Math.min(loadLimit, s.loads[id] + 1) },
      log: done(recipes[id].name + ' in the racks'),
    };
  if (!isRefit(id)) return s;
  const tiers = { ...s.tiers, [id]: Math.min(maxTier, s.tiers[id] + 1) };
  return { ...s, tiers, log: done(recipes[id].name + ' fitted · tier ' + tiers[id]) };
}

// The longest the bays can go on: every job in the queue and in a bay ends once.
const MOST_JOBS = 2 * (MAX_QUEUE + MAX_BAYS);
// Work the bays until a job is done, or for as long as is left. Nothing is
// put in the bays that come free.
function shiftWork(s: Industry, from: number, most: number) {
  const working = s.bays.filter((b) => b);
  if (!working.length) return;
  const rate = pace(s);
  const spent = Math.min(Math.min(...working.map((b) => b!.left)) / rate, most);
  const freed: number[] = [];
  const bays = s.bays.map((b, i) => {
    if (!b) return b;
    const remaining = b.left - spent * rate;
    if (remaining > 1e-6) return { ...b, left: remaining };
    freed.push(i);
    return null;
  });
  let state: Industry = { ...s, bays };
  for (const i of freed) state = finish(state, s.bays[i]!.recipe, from + spent);
  return { state, spent, freed };
}
// Run the bays for a stretch of powered time, job after job.
function fabricate(s: Industry, from: number, span: number): Industry {
  let state = assign(s);
  let spent = 0;
  for (let guard = 0; guard < MOST_JOBS; guard++) {
    const work = shiftWork(state, from + spent, span - spent);
    if (!work) break;
    spent += work.spent;
    state = assign(work.state);
    if (spent >= span) break;
  }
  return state;
}

/** One job as the bays will come to it, in seconds from now. */
export type Slot = { bay: number; recipe: RecipeId; start: number; end: number };
/** What the bays will do with everything on order, if their circuit stays
 * live, and the jobs that wait for a component nobody is making. */
export function forecast(s: Industry): { slots: Slot[]; stuck: RecipeId[] } {
  const slots: Slot[] = [];
  let state = assign(s);
  let now = 0;
  const open = state.bays.map((b) => b && { recipe: b.recipe, start: 0 });
  for (let guard = 0; guard < MOST_JOBS; guard++) {
    const work = shiftWork(state, 0, Infinity);
    if (!work) break;
    now += work.spent;
    for (const bay of work.freed) {
      slots.push({ bay, ...open[bay]!, end: now });
      open[bay] = null;
    }
    state = assign(work.state);
    state.bays.forEach((b, bay) => {
      if (b && !open[bay]) open[bay] = { recipe: b.recipe, start: now };
    });
  }
  return { slots, stuck: state.queue };
}

// A run to a local site is over. A standing order sends her straight back.
function landLocal(s: Industry, index: number, home: number): Industry {
  const x = s.local.runs[index];
  const site = siteOf(x.site)!;
  const runs = s.local.runs.filter((_, i) => i !== index);
  if (x.craft === 'scout')
    return { ...s, local: { ...s.local, runs }, log: note(s, home, 'Scout back aboard from ' + site.name) };
  const material = materials[site.material].name.toLowerCase();
  const landed: Industry = {
    ...s,
    local: { ...s.local, runs },
    stores: { ...s.stores, [site.material]: s.stores[site.material] + x.kg! },
    landed: s.landed + x.kg!,
    log: note(s, home, x.kg + ' kg ' + material + ' aboard from ' + site.name),
  };
  if (!x.repeat) return landed;
  const load = siteHaul(landed, site, home);
  // A thin site is left to renew rather than flown for scraps.
  if (load < Math.min(x.kg!, 40) || room(landed) < load) {
    const why = room(landed) < load ? 'bunkers full' : site.name + ' worked out for now';
    return { ...landed, log: note(landed, home, 'Harvester standing down · ' + why) };
  }
  return {
    ...landed,
    local: {
      ...landed.local,
      runs: [...runs, { ...x, depart: home, kg: load }],
      taken: take(landed, site, load, home),
    },
  };
}

// Bring home every craft that is due, in the order they land.
function recover(s: Industry, fields: Field[], elapsed: number): Industry {
  let state = s;
  for (let guard = 0; guard < 256; guard++) {
    // A scout reports as soon as its survey is done, by data link.
    const found = state.sorties.find(
      (x) => x.craft === 'scout' && elapsed >= x.depart + x.leg + x.work && !state.surveyed.includes(x.field),
    );
    if (found) {
      const field = fields[found.field];
      const at = found.depart + found.leg + found.work;
      const report = field.deposits.length
        ? field.deposits.map((d) => materials[d.material].name.toLowerCase()).join(', ')
        : 'nothing worth a run';
      state = {
        ...state,
        surveyed: [...state.surveyed, found.field],
        log: note(state, at, field.name + ' surveyed · ' + report),
      };
      continue;
    }
    const proven = state.local.runs.find(
      (x) => x.craft === 'scout' && elapsed >= x.depart + x.leg + x.work && !state.local.proven.includes(x.site),
    );
    if (proven) {
      const site = siteOf(proven.site)!;
      state = {
        ...state,
        local: { ...state.local, proven: [...state.local.proven, site.id] },
        log: note(
          state,
          proven.depart + proven.leg + proven.work,
          site.name + ' proven · ' + materials[site.material].name.toLowerCase(),
        ),
      };
      continue;
    }
    const landing = <T extends { depart: number; leg: number; work: number }>(runs: readonly T[]) =>
      runs
        .map((x, i) => ({ x, i, home: x.depart + 2 * x.leg + x.work }))
        .filter((r) => r.home <= elapsed)
        .sort((a, b) => a.home - b.home)[0];
    const due = landing(state.sorties);
    const near = landing(state.local.runs);
    if (near && (!due || near.home <= due.home)) {
      state = landLocal(state, near.i, near.home);
      continue;
    }
    if (!due) break;
    const { x, i, home } = due;
    const sorties = state.sorties.filter((_, n) => n !== i);
    const field = fields[x.field];
    if (x.craft === 'scout') {
      state = { ...state, sorties, log: note(state, home, 'Scout back aboard from ' + field.name) };
      continue;
    }
    const material = field.deposits[x.deposit!].material;
    state = {
      ...state,
      sorties,
      stores: { ...state.stores, [material]: state.stores[material] + x.kg! },
      landed: state.landed + x.kg!,
      log: note(state, home, x.kg + ' kg ' + materials[material].name.toLowerCase() + ' aboard from ' + field.name),
    };
    // A standing order sends her straight back out, on the same run.
    const load = haul(state, field, x.deposit!);
    if (!x.repeat) continue;
    if (!load || room(state) < load) {
      const why = load ? 'bunkers full' : field.name + ' worked out';
      state = { ...state, log: note(state, home, 'Harvester standing down · ' + why) };
      continue;
    }
    const slot = key(field.index, x.deposit!);
    state = {
      ...state,
      sorties: [...state.sorties, { ...x, depart: home, kg: load }],
      taken: { ...state.taken, [slot]: (state.taken[slot] ?? 0) + load },
    };
  }
  return state;
}

/** Bring everything up to the voyage clock: craft come home, and the bays
 * work for as long as their circuit was live. Any jump of the clock gives
 * the same answer as the same time lived a frame at a time. */
export function settle(s: Industry, epoch: number, elapsed: number, powered = true): Industry {
  const span = elapsed - s.at;
  const landed = recover(s, beltFields(epoch), elapsed);
  if (span <= 0) return assign(landed);
  const worked = powered ? fabricate(landed, s.at, span) : landed;
  return { ...worked, at: elapsed };
}

// ── The chart ───────────────────────────────────────────────────────────
export type SortiePhase = 'outbound' | 'working' | 'inbound';
export type SortieFix = {
  phase: SortiePhase;
  position: Vec3;
  // The leg it is flying, to draw its track: where from and where to.
  from: Vec3;
  to: Vec3;
  // Seconds until it is home.
  home: number;
  // Seconds until the next thing happens.
  next: number;
};
// Exact at both ends, so a craft leaves from and lands on the very spot.
const mix = (a: Vec3, b: Vec3, u: number): Vec3 => [
  a[0] * (1 - u) + b[0] * u,
  a[1] * (1 - u) + b[1] * u,
  a[2] * (1 - u) + b[2] * u,
];
/** Where a craft is now. It flies out to where the field will be, and home
 * to wherever Aurora is by then. */
export function sortieFix(x: Sortie, field: Field, epoch: number, elapsed: number, aurora: Vec3): SortieFix {
  const arrive = x.depart + x.leg;
  const leave = arrive + x.work;
  const home = leave + x.leg - elapsed;
  if (elapsed < arrive) {
    const to = fieldPosition(field, epoch, arrive);
    const from = x.from as Vec3;
    const u = Math.max(0, (elapsed - x.depart) / x.leg);
    return { phase: 'outbound', position: mix(from, to, u), from, to, home, next: arrive - elapsed };
  }
  if (elapsed < leave) {
    const position = fieldPosition(field, epoch, elapsed);
    return { phase: 'working', position, from: position, to: position, home, next: leave - elapsed };
  }
  const from = fieldPosition(field, epoch, leave);
  const u = Math.min(1, (elapsed - leave) / x.leg);
  return { phase: 'inbound', position: mix(from, aurora, u), from, to: aurora, home, next: Math.max(0, home) };
}

/** What the charts draw of the belt and the craft working it. */
export type ProspectPicture = {
  fields: { id: string; name: string; kind: FieldKind; status: FieldStatus; position: Vec3 }[];
  craft: { craft: Craft; label: string; phase: SortiePhase; position: Vec3; from: Vec3; to: Vec3 }[];
  /** What falls through the system just now, drawn with its tails. */
  comets?: readonly ChartComet[];
};
export const fieldKey = (index: number) => 'field/' + index;
export function fieldOf(id: string) {
  const match = /^field\/(\d{1,2})$/.exec(id);
  const index = match ? Number(match[1]) : -1;
  return index >= 0 && index < fieldCount ? index : undefined;
}
export function prospectPicture(s: Industry, epoch: number, elapsed: number, aurora: Vec3): ProspectPicture {
  const fields = beltFields(epoch);
  return {
    fields: fields.map((field) => ({
      id: fieldKey(field.index),
      name: field.name,
      kind: field.kind,
      status: fieldStatus(s, field),
      position: fieldPosition(field, epoch, elapsed),
    })),
    craft: s.sorties.map((x) => {
      const field = fields[x.field];
      const fix = sortieFix(x, field, epoch, elapsed, aurora);
      const verb =
        fix.phase === 'working'
          ? x.craft === 'scout'
            ? 'Surveying'
            : 'Loading'
          : fix.phase === 'outbound'
            ? 'Outbound'
            : 'Homing';
      return {
        craft: x.craft,
        label: craftSpecs[x.craft].name + ' · ' + verb,
        phase: fix.phase,
        position: fix.position,
        from: fix.from,
        to: fix.to,
      };
    }),
  };
}
