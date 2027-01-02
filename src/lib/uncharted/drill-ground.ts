import { leftIn, rockUnder, siteOf, trueReserve } from './claims';
import { groundOf } from './rock-veins';
import { coverOf } from './soundings';
import { roll, type Deed, type Game, type GoodsId } from './types';
import { oddIds, type OddId } from './drill-types';

// The ground under a drill, from the dust on top to what lies under the bed.
// It follows from the site and the save alone, so nothing of it is saved and it
// is the same each time it is read. On a rock her own crew filed the ore lies
// where the drones heard it: the veins of `rock-veins.ts`, at their depths and
// with their shares. Any other claim has a seam in lenses. Whatever the ground,
// its lenses hold together what the claim holds (`trueReserve`), so a drill that
// nobody talks to ends on the same day as ever.

export const layerKinds = ['loose', 'rock', 'band', 'ice', 'hollow'] as const;
export type LayerKind = (typeof layerKinds)[number];
export const layerWords: Record<LayerKind, { name: string; does: string }> = {
  loose: { name: 'Loose ground', does: 'Dust and gravel. The walls fall in on a crew in a hurry.' },
  rock: { name: 'Plain rock', does: 'Nothing happens here, and that is the best of it.' },
  band: { name: 'Hard band', does: 'Metal and glass. It jams a head that is pushed.' },
  ice: { name: 'Ice', does: 'It melts round the head, and the gas in it wants out.' },
  hollow: { name: 'Hollow', does: 'Nothing holds the walls.' },
};
export interface Layer { kind: LayerKind; from: number; to: number }
/** A part of the seam: where it lies, and the pods of the seam that are gone when the head comes to it and leaves it. */
export interface Lens { from: number; to: number; first: number; last: number }
/** Ore beside the hole. `at` is how much of the seam is gone when the head is level with it. */
export interface Pocket { ore: GoodsId; depth: number; side: -1 | 1; pods: number; at: number }
export interface Column {
  ore: GoodsId;
  reserve: number;
  /** Where the seam ends, in metres, and how far down the ground is known to this game at all. */
  floor: number;
  deep: number;
  layers: Layer[];
  lenses: Lens[];
  pockets: Pocket[];
  /** The hard bed a shaft does not get through, and the ore under it. */
  bed: [from: number, to: number];
  under: { ore: GoodsId; from: number; to: number };
  odd?: { id: OddId; at: number };
}

/** What settles under what, the first more often than the second. Made up, but for the rule in it: what is heavy lies deep. */
const below: Record<string, [GoodsId, GoodsId]> = {
  ice: ['iron-nickel', 'tar'], hydrate: ['cobalt', 'iron-nickel'], ammonia: ['tar', 'iron-nickel'], basalt: ['iron-nickel', 'pallasite'],
  'iron-nickel': ['cobalt', 'pgm'], pgm: ['pallasite', 'cobalt'], cobalt: ['pgm', 'pallasite'], pallasite: ['pgm', 'cobalt'], tar: ['cobalt', 'deuterium'],
  deuterium: ['cobalt', 'tar'], nitrogen: ['tholin', 'ammonia'], tholin: ['tar', 'nitrogen'], 'comet-ice': ['tholin', 'tar'],
};
/** The ore under the bed of a claim. Ground nobody wrote down here has metal under it. */
export const underOre = (site: string, ore: GoodsId): GoodsId => (below[ore] ?? ['iron-nickel', 'cobalt'])[Number(roll(site, 'under') > 0.62)];

type Mix = Record<LayerKind, number>;
const icy: Mix = { loose: 0.14, rock: 0.2, band: 0.16, ice: 0.42, hollow: 0.08 }, metal: Mix = { loose: 0.12, rock: 0.42, band: 0.36, ice: 0.03, hollow: 0.07 };
const clay: Mix = { loose: 0.28, rock: 0.3, band: 0.14, ice: 0.2, hollow: 0.08 }, stone: Mix = { loose: 0.14, rock: 0.46, band: 0.27, ice: 0.05, hollow: 0.08 };
const mixes: Record<string, Mix> = { ice: icy, ammonia: icy, nitrogen: icy, 'comet-ice': icy, deuterium: icy, methane: icy, 'iron-nickel': metal, pgm: metal, cobalt: metal, hydrate: clay, tar: clay, tholin: clay };
/** A pile of rubble is loose all the way down, and has holes in it. */
const piled = (mix: Mix): Mix => ({ ...mix, loose: mix.loose + 0.25, hollow: mix.hollow + 0.14 });
/** The way down to a lens takes this part of its pods: what is ground up on the way is ore as well, if poor. */
const WAY = 0.25;

const known = new Map<string, Column>();
export function columnOf(game: Pick<Game, 'seed'>, id: string): Column | undefined {
  const site = siteOf(id);
  if (!site) return;
  const key = game.seed + '/' + id;
  let column = known.get(key);
  if (!column) {
    if (known.size > 300) known.clear();
    known.set(key, (column = lay(game, id)));
  }
  return column;
}
function lay(game: Pick<Game, 'seed'>, id: string): Column {
  const site = siteOf(id)!, rock = rockUnder({ site: id }), reserve = Math.max(1, trueReserve(game, site)), r = (...part: (string | number)[]) => roll(id, 'column', ...part);
  // The ore: veins on a rock of her own, and lenses anywhere else.
  const bare: { from: number; to: number; share: number }[] = [];
  if (rock) for (const vein of groundOf(rock).veins) bare.push({ from: vein.depth, to: vein.depth + vein.thick, share: vein.share });
  if (!bare.length) {
    const count = 2 + Number(reserve > 150) + Number(reserve > 500), floor = 12 + 2.3 * Math.sqrt(reserve), all = Array.from({ length: count }, (_, i) => 0.6 + 0.8 * r('share', i));
    const sum = all.reduce((n, v) => n + v, 0), slot = (floor * 0.9) / count;
    all.forEach((v, i) => {
      const thick = slot * (0.4 + 0.35 * (v / sum) * count * 0.8), from = floor * 0.1 + slot * i + (slot - thick) * (i === count - 1 ? 1 : r('lies', i));
      bare.push({ from, to: from + thick, share: v / sum });
    });
  }
  bare.sort((a, b) => a.from - b.from);
  let gone = 0;
  const lenses = bare.map((b, i): Lens => {
    const first = gone;
    gone = i === bare.length - 1 ? reserve : gone + b.share * reserve;
    return { from: b.from, to: b.to, first, last: gone };
  });
  const floor = Math.max(...lenses.map((l) => l.to)), deep = floor * 1.62;
  // The layers the ore lies in.
  const base = mixes[site.ore] ?? stone, mix = rock && !rock.solid ? piled(base) : base;
  const layers: Layer[] = [{ kind: 'loose', from: 0, to: floor * (rock && !rock.solid ? 0.12 + 0.08 * r('top') : 0.04 + 0.05 * r('top')) }];
  for (let i = 0; layers.at(-1)!.to < floor && i < 30; i++) {
    const last = layers.at(-1)!, all = layerKinds.reduce((n, k) => n + (k === last.kind ? 0 : mix[k]), 0);
    let at = r('kind', i) * all, kind: LayerKind = 'rock';
    for (const k of layerKinds) if (k !== last.kind && (at -= mix[k]) < 0) { kind = k; break; }
    const thick = floor * (kind === 'hollow' ? 0.03 + 0.03 * r('thick', i) : kind === 'band' ? 0.05 + 0.08 * r('thick', i) : 0.09 + 0.14 * r('thick', i));
    layers.push({ kind, from: last.to, to: Math.min(floor, last.to + thick) });
  }
  // Under the seam the shaft follows thin ore along the bed. Under the bed it begins again.
  const bed: [number, number] = [floor * 1.1, floor * 1.19];
  layers.push({ kind: 'rock', from: floor, to: bed[0] }, { kind: 'band', from: bed[0], to: bed[1] });
  for (let i = 0, at = bed[1]; at < deep; i++) {
    const to = Math.min(deep, at + floor * (0.06 + 0.09 * r('deep', i)));
    layers.push({ kind: i % 2 ? 'band' : 'rock', from: at, to });
    at = to;
  }
  const ore = underOre(id, site.ore), column: Column = { ore: site.ore, reserve, floor, deep, layers, lenses, pockets: [], bed, under: { ore, from: floor * 1.24, to: floor * 1.56 } };
  // Pockets beside the hole. Every claim has one, a large one up to three.
  const count = 1 + Number(reserve >= 90 && r('pocket', 'two') < 0.6) + Number(reserve >= 300 && r('pocket', 'three') < 0.6);
  for (let i = 0; i < count; i++) {
    const at = Math.round(reserve * (0.18 + (0.7 * (i + 0.15 + 0.7 * r('pocket', 'at', i))) / count)), same = r('pocket', 'ore', i) < 0.35;
    const pods = Math.max(3, Math.min(16, Math.round((4 + 0.03 * reserve) * (0.7 + 0.6 * r('pocket', 'pods', i)) * (same ? 1.5 : Math.sqrt(shares[ore] ?? 1)))));
    column.pockets.push({ ore: same ? site.ore : ore, depth: depthAt(column, at), side: r('pocket', 'side') < 0.5 === (i % 2 === 0) ? -1 : 1, pods, at });
  }
  if (roll(game.seed, id, 'odd') < 0.3) column.odd = { id: oddIds[Math.floor(r('odd') * oddIds.length)], at: Math.round(reserve * (0.25 + 0.6 * r('odd', 'at'))) };
  return column;
}
/** What is worth a lot comes in small pockets. */
const shares: Record<string, number> = { pgm: 0.15, deuterium: 0.1, pallasite: 0.2, cobalt: 0.5, nitrogen: 0.2, tholin: 0.4, 'comet-ice': 0.07 };

/** How deep the head is once so many pods are out of the ground. From the end of the seam it goes on, slower and slower, down to the bed. */
export function depthAt(column: Pick<Column, 'lenses' | 'reserve' | 'floor' | 'bed'>, pods: number): number {
  if (pods >= column.reserve) return column.floor + (column.bed[0] - column.floor) * (1 - Math.exp(-(pods - column.reserve) / (0.5 * column.reserve + 30)));
  let down = 0;
  for (const lens of column.lenses) {
    const end = Math.max(down, lens.to), top = Math.max(down, Math.min(end, lens.from));
    if (pods < lens.last) {
      const share = (pods - lens.first) / (lens.last - lens.first || 1), way = top > down ? WAY : 0;
      return share < way ? down + ((top - down) * share) / way : top + ((end - top) * (share - way)) / (1 - way);
    }
    down = end;
  }
  return down;
}
/** And how deep it is when it works under the bed. */
export const underDepth = (column: Column, pods: number) => column.under.from + (column.under.to - column.under.from) * (1 - Math.exp(-pods / 90));
export const layerAt = (column: Column, depth: number): Layer => column.layers.find((l) => depth < l.to) ?? column.layers.at(-1)!;
/** What the head is in: the layers of the seam, and hard ribs in the thin ore under it. */
export function kindAt(column: Column, pods: number): LayerKind {
  if (pods < column.reserve) return layerAt(column, depthAt(column, pods)).kind;
  return Math.floor((pods - column.reserve) / 12) % 3 === 2 ? 'band' : 'rock';
}
/** Under the bed it is rock and ribs of metal by turns. */
export const kindUnder = (pods: number): LayerKind => (Math.floor(pods / 9) % 3 === 1 ? 'band' : 'rock');

/** How deep the head has been, over the seam and under the bed. */
export function headDepth(column: Column, deed: Deed) {
  const drill = deed.outpost?.drill;
  return drill?.place === 'under' ? underDepth(column, drill.under) : depthAt(column, deed.taken);
}
/** How far down anybody knows the ground: as deep as the head has been and a little on, as deep as the core went, or all of it with an old log. */
export function knownDepth(game: Game, deed: Deed, column = columnOf(game, deed.site)!): number {
  const drill = deed.outpost?.drill, rock = rockUnder(deed);
  if (drill?.log) return column.deep;
  const cored = game.assays[deed.site] ? 0.42 + (rock ? 0.4 * coverOf(game, rock) : 0) : 0, ahead = drill?.rig === 'coil' ? 0.2 : drill?.rig ? 0.12 : 0.07;
  const head = deed.outpost ? depthAt(column, deed.taken) + ahead * column.floor : 0;
  return Math.min(column.deep, Math.max(cored * column.floor, head, drill?.under || drill?.place === 'under' ? underDepth(column, drill.under) + ahead * column.floor : 0));
}
/** The next layer that is not like the one the head is in, as far as it is known. */
export function nextLayer(game: Game, deed: Deed, column: Column): Layer | undefined {
  if (leftIn(game, deed) <= 0) return;
  const depth = depthAt(column, deed.taken), now = layerAt(column, depth), until = knownDepth(game, deed, column);
  return column.layers.find((l) => l.from >= now.to && l.kind !== now.kind && l.from < until && l.from < column.floor);
}
