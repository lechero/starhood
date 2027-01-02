import { beltReach, type ReachId } from '../flight/belt-reaches';
import type { MoonPort } from './moons';
import { cometIds, type CometId } from '../flight/comets';
import type { Grade, Site } from './claims';
import { beltClusterIds, clusterIds, clusters, type ClusterId, type Signature } from './clusters';
import { mooredAs, nucleus } from './comet-rocks';
import { farClusterIds } from './far-clusters';
import { listPrice } from './goods';
import { moonSite } from './moon-sites';
import { roll, HOUR, type Game, type GoodsId } from './types';
import { span } from './readings';

// The rocks nobody has filed. Four worlds of the belt have loose rock round
// them, in regions a Wren can survey, and the long belt between them has its
// clusters (`clusters.ts`), once somebody finds them. What a rock is follows from its name in
// the save and nothing else, so any part of the game can read it from the id:
// a rock that was found, cored and filed is a claim like the ones in the
// registrar's cabinet.
//
// A survey shows what a telescope and a radar show: the class of the surface,
// the size and how fast it turns. What is inside takes a core. The turning
// says something for free: loose rubble flies apart when it turns faster than
// once in about 2.2 hours, so a rock that does is one solid piece.

/** The regions round the four worlds that have a port. */
export const homeIds = ['shallows', 'long-drift', 'kettle-dark', 'splinters', 'tilt', 'filings'] as const;
export type HomeId = (typeof homeIds)[number];
/** Where a comet is kept once it is stopped: with Ceres, or at a camp that has a pump. */
export const mooringPlaces = ['ceres', 'ahead-60', 'astern-60', 'ahead-120', 'astern-120'] as const;
export type Mooring = (typeof mooringPlaces)[number];
export type MoorId = `moor-${Mooring}`;
export type RegionId = HomeId | ClusterId | CometId | MoorId;
// The clusters come last: the names of the rocks go by this order, and the old ones keep theirs.
export const regionIds: readonly RegionId[] = [...homeIds, ...clusterIds];
export type RockClass = 'C' | 'S' | 'M' | 'V' | 'D' | 'A' | 'R' | 'F' | 'K';

export const classes: Record<RockClass, { name: string; does: string; ores: [goods: GoodsId | undefined, chance: number][] }> = {
  C: { name: 'Carbon', does: 'Dark and wet. Two in three hold hydrated ore.', ores: [['hydrate', 0.65], ['ice', 0.25], [undefined, 0.1]] },
  S: { name: 'Stony', does: 'Grey stone with metal in it, or just stone.', ores: [['iron-nickel', 0.35], ['basalt', 0.2], [undefined, 0.45]] },
  M: { name: 'Metal', does: 'Bright on the radar. Most hold iron-nickel, a few platinum.', ores: [['iron-nickel', 0.7], ['pgm', 0.12], [undefined, 0.18]] },
  V: { name: 'Vesta chip', does: 'A piece knocked off Vesta. Basalt, now and then metal.', ores: [['basalt', 0.75], ['iron-nickel', 0.15], [undefined, 0.1]] },
  D: { name: 'Dark', does: 'Black and red, from the cold outside. Tar, salts and, once in a while, heavy ice.', ores: [['tar', 0.36], ['ammonia', 0.24], ['ice', 0.16], ['deuterium', 0.1], [undefined, 0.14]] },
  A: { name: 'Mantle', does: 'From deep inside a world that broke. Green crystal, and metal by the seam.', ores: [['pallasite', 0.34], ['iron-nickel', 0.2], ['cobalt', 0.16], [undefined, 0.3]] },
  R: { name: 'Red', does: 'Starlight turned the ice to red tar. Tholins on top, nitrogen ice under it, and heavy ice now and then.', ores: [['tholin', 0.44], ['nitrogen', 0.26], ['ammonia', 0.1], ['deuterium', 0.1], [undefined, 0.1]] },
  F: { name: 'Frost', does: 'Water and nitrogen ice, white as a plate. It is very hard to find anything dirty in it.', ores: [['nitrogen', 0.44], ['ice', 0.28], ['deuterium', 0.14], ['ammonia', 0.06], [undefined, 0.08]] },
  K: { name: 'Comet', does: 'Ice and dust from the Oort cloud, or what the Sun has left of it.', ores: [['comet-ice', 1]] },
};
/** Where the good things hide in the common classes, out on the long belt. The rocks near a port were gone over long ago. */
const far: Partial<Record<RockClass, [goods: GoodsId | undefined, chance: number][]>> = {
  C: [['hydrate', 0.42], ['ammonia', 0.24], ['ice', 0.16], ['tar', 0.08], [undefined, 0.1]],
  M: [['iron-nickel', 0.42], ['cobalt', 0.26], ['pgm', 0.16], [undefined, 0.16]],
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
  /** How it shows to somebody looking for it. The regions near a port are on every chart and have none. */
  sign?: Signature;
  /** A comet that falls round the Sun by itself, or the place where stopped ones lie. Nobody surveys either the way a cluster is surveyed. */
  comet?: 'free' | 'moored';
  /** How many rocks it holds, and the hours a Wren needs to look at three. */
  rocks: number;
  hours: number;
  mix: Partial<Record<RockClass, number>>;
  /** One rock of every region is worth the trip: solid, and with this in it. */
  keeper: [RockClass, GoodsId, Grade];
}
const home: Record<HomeId, Region> = {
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
const freeComet = (id: CometId): Region => ({
  id, name: beltReach(id)!.name, near: id, risk: 'quiet', far: 1, bearing: 24, span: 30, rocks: 1, hours: 8, comet: 'free',
  sign: { heat: 1, radar: 0.5, odds: 10, known: 'charted' }, mix: { K: 1 }, keeper: ['K', 'comet-ice', 'B'],
  word: 'The nucleus. It is as black as a stove, and it smokes.',
});
const mooring = (near: Mooring): Region => ({
  id: `moor-${near}`, name: 'Comet mooring', near, risk: 'watched', far: 9, bearing: 128, span: 20, rocks: 99, hours: 0, comet: 'moored',
  mix: { K: 1 }, keeper: ['K', 'comet-ice', 'B'], word: 'What fell from the Oort cloud, and was stopped here.',
});
export const regions = {
  ...home, ...Object.fromEntries(clusterIds.map((id) => [id, { id, ...clusters[id] }])),
  ...Object.fromEntries(cometIds.map((id) => [id, freeComet(id)])), ...Object.fromEntries(mooringPlaces.map((id) => ['moor-' + id, mooring(id)])),
} as Record<RegionId, Region>;
const surveyed: readonly RegionId[] = [...regionIds, ...cometIds];
/** The place a region goes round, or drifts along with, as a captain says it. */
export const nearName = (near: Site['near']) => near === 'moon' ? 'the Moon' : beltReach(near)?.name ?? near[0].toUpperCase() + near.slice(1);
export { clusterIds };
/** What a craft can be sent to survey from a place. */
export const regionsOf = (world: string | undefined) => surveyed.map((id) => regions[id]).filter((r) => r.near === world);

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
  /** Two lumps that met slowly and stuck. Past Neptune many are like that. */
  pair?: boolean;
  /** How much of a comet is left where it was stopped, from 0 to 1. */
  kept?: number;
  /** What a core finds, or nothing worth the trip. */
  site?: Site;
}

const adjectives = ['Patient', 'Crooked', 'Second', 'Borrowed', 'Quiet', 'Odd', 'Late', 'Stubborn', 'Plain', 'Loose', 'Narrow', 'Spare'];
const nouns = ['Walnut', 'Anvil', 'Button', 'Thimble', 'Doorstop', 'Saddle', 'Bobbin', 'Inkwell', 'Ladle', 'Cobble', 'Hatbox', 'Barrel'];
const NAMES = adjectives.length * nouns.length;
// Out on the long belt they are named by whoever had the watch.
const moods = ['Cold', 'Polite', 'Sunday', 'Uncle', 'Slow', 'Left', 'Distant', 'Humble', 'Sudden', 'Third', 'Modest', 'Long', 'Empty', 'Tall', 'Hungry', 'Silent'];
const things = ['Teapot', 'Trombone', 'Pillow', 'Lantern', 'Turnip', 'Overcoat', 'Spoon', 'Piano', 'Mitten', 'Radish', 'Window', 'Suitcase', 'Parsnip', 'Gravy', 'Trumpet', 'Slipper', 'Bucket', 'Cabbage', 'Kneecap'];
const FAR_NAMES = moods.length * things.length;
// Past Neptune nobody has the watch for long enough to be funny. These are out of a box of old things.
const faded = ['Winter', 'Grey', 'Salt', 'Paper', 'Blind', 'Velvet', 'Candle', 'Hollow', 'Sleeping', 'Copper', 'Widow’s', 'Broken', 'Midnight'];
const kept = ['Almanac', 'Bellows', 'Drum', 'Fiddle', 'Gatepost', 'Hymn', 'Icicle', 'Jug', 'Locket', 'Mantel', 'Nightcap', 'Organ', 'Pepper Mill', 'Quilt', 'Sledge', 'Umbrella', 'Violet'];
const DEEP_NAMES = faded.length * kept.length;

/** Numbers of this save's rocks. The rocks carry it in their ids, so an id alone says what a rock is. */
export const beltKey = (game: Pick<Game, 'seed'>) => Math.floor(roll(game.seed, 'belt') * 2 ** 32).toString(36);
export const rockId = (key: string, region: RegionId, n: number) => 'rock/' + region + '/' + key + '/' + n;
export const isRock = (id: string) => id.startsWith('rock/');

const reserves: Record<Grade, [number, number]> = { D: [40, 80], C: [110, 200], B: [300, 560], A: [800, 1_300] };
/** A pod of platinum group is dug out of twenty of rock, and there is less still of some others. */
const shares: Partial<Record<GoodsId, number>> = { pgm: 0.15, deuterium: 0.1, pallasite: 0.2, cobalt: 0.5, nitrogen: 0.2, tholin: 0.4, 'comet-ice': 0.07, ilmenite: 0.35, sulfur: 1.5, methane: 2.5 };
/** A rock of kilometres holds more, though nobody gets to the middle of it: twice as much for four times the size. */
const LARGE = 1_000;
export const sizeShare = (metres: number) => (metres < LARGE ? 1 : 2.2 * Math.sqrt(metres / LARGE));
/** What the registrar asks for ground nobody will ever drop in on, next to ground by a port. */
const REMOTE = 1 / 8;
/** Whether a rock lies out where the Sun is only the brightest star. */
export const isRemote = (near: string | undefined) => { const arm = beltReach(near)?.arm; return arm === 'kuiper' || arm === 'comet'; };
/** How large a rock is, as one reads it. */
export const sizeWords = (metres: number) => (metres < LARGE ? metres + ' m' : (metres < 10 * LARGE ? (metres / LARGE).toFixed(1) : Math.round(metres / LARGE)) + ' km');
/** How much of an ore a rock holds, next to what it would hold of iron. */
export const shareOf = (ore: GoodsId | undefined) => (ore && shares[ore]) ?? 1;
/** What deep ground gives for every pod of iron: a comet that was boiled down to half gives half. */
export const deepShare = (site: string, ore: GoodsId | undefined) => shareOf(ore) * (rockOf(site)?.kept ?? moonSite(site)?.thin ?? 1);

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
  const parts = /^rock\/([a-z0-9-]+)\/([0-9a-z]{1,8})\/([1-9]\d?)$/.exec(id);
  const region = parts && regions[parts[1] as RegionId];
  const n = Number(parts?.[3]);
  if (!parts || !region || n > region.rocks) return;
  const key = parts[2];
  const r = (what: string) => roll(key, region.id, n, what);
  if (region.comet) return stopped(id, region, key, n, r);
  const keeper = n === 1;
  const deep = region.sign && isRemote(region.near);

  // Names step through one shuffled list, so no two rocks of a save share one.
  const out = !!region.sign, row: readonly RegionId[] = deep ? farClusterIds : out ? beltClusterIds : homeIds;
  const before = row.slice(0, row.indexOf(region.id)).reduce((sum, other) => sum + regions[other].rocks, 0);
  const count = deep ? DEEP_NAMES : out ? FAR_NAMES : NAMES, [first, last] = deep ? [faded, kept] : out ? [moods, things] : [adjectives, nouns];
  const word = (Math.floor(roll(key, 'names') * count) + (before + n) * 55) % count;
  const name = first[word % first.length] + ' ' + last[Math.floor(word / first.length)];

  const cls = keeper ? region.keeper[0] : drawn(Object.entries(region.mix) as [RockClass, number][], r('class'));
  if (deep) return past(id, region, key, n, name, cls, r);
  // Many small ones and a few big ones, as the belt has them.
  const metres = Math.round((keeper ? 260 + 160 * r('size') : 90 + 810 * r('size') ** 2.4) / 10) * 10;
  const quick = keeper || r('quick') < (metres < 200 ? 0.6 : 0.3);
  const spin = Math.round((quick ? 0.3 + 1.7 * r('spin') : 2.6 + 11 * r('spin')) * 10) / 10;
  const solid = spin < SPIN_LIMIT || r('solid') < 0.4;
  const ore = keeper ? region.keeper[1] : drawn((out && far[cls]) || classes[cls].ores, r('ore'));
  return { id, region: region.id, n, name, cls, metres, spin, solid, site: ore && claim(id, region, name, metres, spin, ore, keeper ? region.keeper[2] : undefined, r) };
}
/** A rock past Neptune: one to forty kilometres across. One that size turns slowly, and its turning gives nothing away. */
function past(id: string, region: Region, key: string, n: number, name: string, cls: RockClass, r: (what: string) => number): Rock {
  const keeper = n === 1;
  const metres = Math.round((keeper ? 4_000 + 9_000 * r('size') : 1_000 + 39_000 * r('size') ** 3.4) / 100) * 100;
  const spin = Math.round((4.5 + 15 * r('spin')) * 10) / 10;
  const solid = keeper || r('solid') < 0.55;
  const ore = keeper ? region.keeper[1] : drawn((far[cls] ?? classes[cls].ores), r('ore'));
  // Nearly every one that nothing has disturbed is a pair, and some of the others.
  const pair = r('pair') < (region.near === 'kuiper-quiet' ? 0.8 : cls === 'M' ? 0 : 0.25);
  return { id, region: region.id, n, name, cls, metres, spin, solid, ...(pair && { pair }), site: ore && claim(id, region, name, metres, spin, ore, keeper ? region.keeper[2] : undefined, r) };
}
/** A comet is half air: what a rig can get at is twice as much as in stone. */
const SOFT = 2;
/** The nucleus of a comet, where it falls or where it was stopped. It is the same one in both places. */
function stopped(id: string, region: Region, key: string, n: number, r: (what: string) => number): Rock | undefined {
  const { comet, lost } = region.comet === 'free' ? { comet: region.id as CometId, lost: 0 } : mooredAs(n);
  const was = comet && nucleus({ key, comet });
  if (!comet || !was) return;
  const { spin, solid, pair, ore, grade } = was, name = beltReach(comet)!.name;
  // What was boiled off to stop it is gone from its size and from what it holds.
  const metres = Math.round((was.metres * Math.cbrt(1 - lost)) / 100) * 100;
  return { id, region: region.id, n, name, cls: 'K', metres, spin, solid, ...(pair && { pair }), ...(lost && { kept: 1 - lost }), site: claim(id, region, name, metres, spin, ore, grade, r, SOFT * (1 - lost)) };
}
/** The claim a rock makes once it is filed. The bigger the rock, the better its odds. */
function claim(id: string, region: Region, name: string, metres: number, spin: number, ore: GoodsId, given: Grade | undefined, r: (what: string) => number, left = 1): Site {
  const score = 0.6 * r('grade') + 0.4 * (metres < LARGE ? (metres - 90) / 810 : Math.log(metres / LARGE) / Math.log(40));
  const best = region.near === 'ceres' ? 'B' : 'A';
  const grade = given ?? (score < 0.34 ? 'D' : score < 0.6 ? 'C' : score < 0.8 ? 'B' : best);
  const share = (0.85 + 0.3 * r('reserve')) * shareOf(ore) * sizeShare(metres) * left;
  const step = shareOf(ore) < 1 ? 1 : 10;
  const [low, high] = reserves[grade].map((pods) => Math.max(step, Math.round((pods * share) / step) * step));
  return {
    id, name, ring: region.near === 'ceres' ? 'drift' : 'deep', near: region.near, ore, grade, reserve: [low, high], risk: region.risk,
    // What the registrar would ask if the paper stood in the cabinet.
    price: Math.max(1_000, Math.round((((low + high) / 2) * (listPrice('occator', ore) ?? 0) * 0.35 * (isRemote(region.near) ? REMOTE : 1)) / 50) * 50),
    paper: 'Found and cored by your own crew. ' + sizeWords(metres) + ' across, one turn in ' + spinWords(spin) + '.',
    at: [region.bearing, region.far],
  };
}

export const spinWords = (hours: number) => span(hours * HOUR);
/** Whether the turning alone says a rock is one piece. */
export const surelySolid = (rock: Pick<Rock, 'spin'>) => rock.spin < SPIN_LIMIT;

/** The rocks of a region in the order a survey comes upon them. The one worth the trip is among the first three. */
export function rocksIn(game: Pick<Game, 'seed'>, region: RegionId): string[] {
  const key = beltKey(game);
  // What lies at a mooring was brought there, and is in the register.
  if (regions[region].comet === 'moored') return [];
  const rest = Array.from({ length: regions[region].rocks - 1 }, (_, i) => i + 2).sort((a, b) => roll(key, region, a, 'order') - roll(key, region, b, 'order'));
  rest.splice(Math.floor(roll(key, region, 'keeper') * 3), 0, 1);
  return rest.map((n) => rockId(key, region, n));
}

// What pulls on a rock going round each world, in km³/s². Ceres and Vesta as
// Dawn measured them, Pallas and Psyche from the ships and rocks they bend.
// A reach has nothing in it that pulls: a cluster and the buoys fall round the
// Sun side by side, and the one stays where it is beside the other for weeks.
const pull: Record<Exclude<Site['near'], ReachId | MoonPort>, number> = { ceres: 62.6, vesta: 17.3, pallas: 13.6, psyche: 1.6 };
/** Seconds a region takes for one round of its world, or no end of them where there is no world. */
export const roundOf = (region: Pick<Region, 'far' | 'near'>) =>
  region.near in pull ? 2 * Math.PI * Math.sqrt((region.far * 1_000) ** 3 / pull[region.near as keyof typeof pull]) : Infinity;
/** Where the middle of a region stands at a moment of the voyage, in degrees. */
export const bearingAt = (region: Region, at: number) => (region.bearing + (at / roundOf(region)) * 360) % 360;
export const roundWords = (region: Region) => (region.sign || region.comet ? 'drifts along' : span(Math.round(roundOf(region) / HOUR) * HOUR));
