import type { Grade, Site } from './claims';
import { listPrice } from './goods';
import { roll, HOUR, type Game, type GoodsId } from './types';

// The rocks nobody has filed. Four worlds of the belt have loose rock round
// them, in regions a Wren can survey. What a rock is follows from its name in
// the save and nothing else, so any part of the game can read it from the id:
// a rock that was found, cored and filed is a claim like the ones in the
// registrar's cabinet.
//
// A survey shows what a telescope and a radar show: the class of the surface,
// the size and how fast it turns. What is inside takes a core. The turning
// says something for free: loose rubble flies apart when it turns faster than
// once in about 2.2 hours, so a rock that does is one solid piece.

export const regionIds = ['shallows', 'long-drift', 'kettle-dark', 'splinters', 'tilt', 'filings'] as const;
export type RegionId = (typeof regionIds)[number];
export type RockClass = 'C' | 'S' | 'M' | 'V';

export const classes: Record<RockClass, { name: string; does: string; ores: [goods: GoodsId | undefined, chance: number][] }> = {
  C: { name: 'Carbon', does: 'Dark and wet. Two in three hold hydrated ore.', ores: [['hydrate', 0.65], ['ice', 0.25], [undefined, 0.1]] },
  S: { name: 'Stony', does: 'Grey stone with metal in it, or just stone.', ores: [['iron-nickel', 0.35], ['basalt', 0.2], [undefined, 0.45]] },
  M: { name: 'Metal', does: 'Bright on the radar. Most hold iron-nickel, a few platinum.', ores: [['iron-nickel', 0.7], ['pgm', 0.12], [undefined, 0.18]] },
  V: { name: 'Vesta chip', does: 'A piece knocked off Vesta. Basalt, now and then metal.', ores: [['basalt', 0.75], ['iron-nickel', 0.15], [undefined, 0.1]] },
};

export interface Region {
  id: RegionId;
  name: string;
  near: Site['near'];
  /** What Pip says of it. */
  word: string;
  risk: Site['risk'];
  /** Thousands of km from the middle of its world, and the bearing on the day the clock began. */
  far: number;
  bearing: number;
  /** How far across it is on the chart, in degrees. */
  span: number;
  /** How many rocks it holds, and the hours a Wren needs to look at three. */
  rocks: number;
  hours: number;
  mix: Partial<Record<RockClass, number>>;
  /** One rock of every region is worth the trip: solid, and with this in it. */
  keeper: [RockClass, GoodsId, Grade];
}
export const regions: Record<RegionId, Region> = {
  shallows: {
    id: 'shallows', name: 'The Shallows', near: 'ceres', risk: 'quiet', far: 2, bearing: 62, span: 46, rocks: 6, hours: 5,
    word: 'Close in and inside the patrol. Dark, wet rock for the most part.',
    mix: { C: 0.8, S: 0.2 }, keeper: ['C', 'hydrate', 'C'],
  },
  'long-drift': {
    id: 'long-drift', name: 'The Long Drift', near: 'ceres', risk: 'watched', far: 2.9, bearing: 188, span: 64, rocks: 8, hours: 7,
    word: 'A thin stream of everything. You never know what the next one is.',
    mix: { C: 0.4, S: 0.35, M: 0.25 }, keeper: ['S', 'iron-nickel', 'C'],
  },
  'kettle-dark': {
    id: 'kettle-dark', name: 'Kettle Dark', near: 'ceres', risk: 'raided', far: 3.7, bearing: 304, span: 40, rocks: 7, hours: 9,
    word: 'Metal, and a long way from help. Other people know about it too.',
    mix: { M: 0.65, S: 0.35 }, keeper: ['M', 'iron-nickel', 'B'],
  },
  splinters: {
    id: 'splinters', name: 'The Splinters', near: 'vesta', risk: 'watched', far: 1.8, bearing: 95, span: 60, rocks: 7, hours: 6,
    word: 'Pieces of Vesta herself, knocked loose when the south pole was hit.',
    mix: { V: 0.8, S: 0.2 }, keeper: ['V', 'basalt', 'B'],
  },
  tilt: {
    id: 'tilt', name: 'The Tilt', near: 'pallas', risk: 'watched', far: 1.8, bearing: 230, span: 44, rocks: 6, hours: 7,
    word: 'Pallas leans 35 degrees out of the belt, so few ships ever pass. Fewer have looked.',
    mix: { C: 0.6, S: 0.2, M: 0.2 }, keeper: ['C', 'ice', 'B'],
  },
  filings: {
    id: 'filings', name: 'The Filings', near: 'psyche', risk: 'raided', far: 0.8, bearing: 330, span: 50, rocks: 7, hours: 6,
    word: 'Metal shavings the size of a town hall. Halden counts them, but not often.',
    mix: { M: 0.85, S: 0.15 }, keeper: ['M', 'pgm', 'C'],
  },
};
export const regionsOf = (world: string | undefined) => regionIds.map((id) => regions[id]).filter((r) => r.near === world);

/** What a rock turning faster than this is made of: one piece. */
export const SPIN_LIMIT = 2.2;

export interface Rock {
  id: string;
  region: RegionId;
  n: number;
  name: string;
  cls: RockClass;
  metres: number;
  /** Hours for one turn. */
  spin: number;
  /** One piece all through. A pile of rubble falls in on whoever digs under it. */
  solid: boolean;
  /** What a core finds, or nothing worth the trip. */
  site?: Site;
}

const adjectives = ['Patient', 'Crooked', 'Second', 'Borrowed', 'Quiet', 'Odd', 'Late', 'Stubborn', 'Plain', 'Loose', 'Narrow', 'Spare'];
const nouns = ['Walnut', 'Anvil', 'Button', 'Thimble', 'Doorstop', 'Saddle', 'Bobbin', 'Inkwell', 'Ladle', 'Cobble', 'Hatbox', 'Barrel'];
const NAMES = adjectives.length * nouns.length;

/** Numbers of this save's rocks. The rocks carry it in their ids, so an id alone says what a rock is. */
export const beltKey = (game: Pick<Game, 'seed'>) => Math.floor(roll(game.seed, 'belt') * 2 ** 32).toString(36);
export const rockId = (key: string, region: RegionId, n: number) => 'rock/' + region + '/' + key + '/' + n;
export const isRock = (id: string) => id.startsWith('rock/');

const reserves: Record<Grade, [number, number]> = { D: [40, 80], C: [110, 200], B: [300, 560], A: [800, 1_300] };
/** A pod of platinum group is dug out of twenty of rock. */
export const PGM_SHARE = 0.15;

function drawn<T>(list: [T, number][], r: number): T {
  let sum = 0;
  for (const [value, chance] of list) if (r < (sum += chance)) return value;
  return list[list.length - 1][0];
}

const known = new Map<string, Rock | undefined>();
/** A rock from its id, or nothing when there is no such rock. */
export function rockOf(id: string): Rock | undefined {
  if (!isRock(id)) return;
  if (known.has(id)) return known.get(id);
  const rock = read(id);
  if (known.size > 2_000) known.clear();
  known.set(id, rock);
  return rock;
}
function read(id: string): Rock | undefined {
  const parts = /^rock\/([a-z-]+)\/([0-9a-z]{1,8})\/([1-9]\d?)$/.exec(id);
  const region = parts && regions[parts[1] as RegionId];
  const n = Number(parts?.[3]);
  if (!parts || !region || n > region.rocks) return;
  const key = parts[2];
  const r = (what: string) => roll(key, region.id, n, what);
  const keeper = n === 1;

  // Names step through one shuffled list, so no two rocks of a save share one.
  const before = regionIds.slice(0, regionIds.indexOf(region.id)).reduce((sum, other) => sum + regions[other].rocks, 0);
  const word = (Math.floor(roll(key, 'names') * NAMES) + (before + n) * 55) % NAMES;
  const name = adjectives[word % adjectives.length] + ' ' + nouns[Math.floor(word / adjectives.length)];

  const cls = keeper ? region.keeper[0] : drawn(Object.entries(region.mix) as [RockClass, number][], r('class'));
  // Many small ones and a few big ones, as the belt has them.
  const metres = Math.round((keeper ? 260 + 160 * r('size') : 90 + 810 * r('size') ** 2.4) / 10) * 10;
  const quick = keeper || r('quick') < (metres < 200 ? 0.6 : 0.3);
  const spin = Math.round((quick ? 0.3 + 1.7 * r('spin') : 2.6 + 11 * r('spin')) * 10) / 10;
  const solid = spin < SPIN_LIMIT || r('solid') < 0.4;
  const ore = keeper ? region.keeper[1] : drawn(classes[cls].ores, r('ore'));
  return { id, region: region.id, n, name, cls, metres, spin, solid, site: ore && claim(id, region, name, metres, spin, ore, keeper ? region.keeper[2] : undefined, r) };
}
/** The claim a rock makes once it is filed. The bigger the rock, the better its odds. */
function claim(id: string, region: Region, name: string, metres: number, spin: number, ore: GoodsId, given: Grade | undefined, r: (what: string) => number): Site {
  const score = 0.6 * r('grade') + 0.4 * ((metres - 90) / 810);
  const best = region.near === 'ceres' ? 'B' : 'A';
  const grade = given ?? (score < 0.34 ? 'D' : score < 0.6 ? 'C' : score < 0.8 ? 'B' : best);
  const share = (0.85 + 0.3 * r('reserve')) * (ore === 'pgm' ? PGM_SHARE : 1);
  const step = ore === 'pgm' ? 1 : 10;
  const [low, high] = reserves[grade].map((pods) => Math.max(step, Math.round((pods * share) / step) * step));
  return {
    id, name, ring: region.near === 'ceres' ? 'drift' : 'deep', near: region.near, ore, grade, reserve: [low, high], risk: region.risk,
    // What the registrar would ask if the paper stood in the cabinet.
    price: Math.max(1_000, Math.round((((low + high) / 2) * (listPrice('occator', ore) ?? 0) * 0.35) / 50) * 50),
    paper: 'Found and cored by your own crew. ' + metres + ' m across, one turn in ' + spinWords(spin) + '.',
    at: [region.bearing, region.far],
  };
}

export const spinWords = (hours: number) => (hours < 1 ? Math.round(hours * 60) + ' min' : hours.toFixed(1) + ' h');
/** Whether the turning alone says a rock is one piece. */
export const surelySolid = (rock: Pick<Rock, 'spin'>) => rock.spin < SPIN_LIMIT;

/** The rocks of a region in the order a survey comes upon them. The one worth the trip is among the first three. */
export function rocksIn(game: Pick<Game, 'seed'>, region: RegionId): string[] {
  const key = beltKey(game);
  const rest = Array.from({ length: regions[region].rocks - 1 }, (_, i) => i + 2).sort((a, b) => roll(key, region, a, 'order') - roll(key, region, b, 'order'));
  rest.splice(Math.floor(roll(key, region, 'keeper') * 3), 0, 1);
  return rest.map((n) => rockId(key, region, n));
}

// What pulls on a rock going round each world, in km³/s². Ceres and Vesta as
// Dawn measured them, Pallas and Psyche from the ships and rocks they bend.
const pull: Record<Site['near'], number> = { ceres: 62.6, vesta: 17.3, pallas: 13.6, psyche: 1.6 };
/** Seconds a region takes for one round of its world. */
export const roundOf = (region: Pick<Region, 'far' | 'near'>) => 2 * Math.PI * Math.sqrt((region.far * 1_000) ** 3 / pull[region.near]);
/** Where the middle of a region stands at a moment of the voyage, in degrees. */
export const bearingAt = (region: Region, at: number) => (region.bearing + (at / roundOf(region)) * 360) % 360;
export const roundWords = (region: Region) => Math.round(roundOf(region) / HOUR) + ' h';
