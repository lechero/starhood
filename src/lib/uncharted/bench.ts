import { credit, workPace } from './crew';
import { built, JIGS_PACE } from './engine-room';
import { partDone, parts } from './fab-bench';
import { knows } from './fab-pieces';
import { withFab } from './fab-prints';
import type { PrintId } from './fab-types';
import { goodsNames, unstow, ownPods } from './goods';
import { note } from './money';
import { POD_KG } from './ship';
import { sheet } from './upgrades';
import { did, no, HOUR, type Did, type Game, type GoodsId, type Work } from './types';
import { spoken } from './readings';

// The bench fabricator, the simplest there is: one line, hand tools and a
// small bunker. It makes small things from metal and stone, and the board
// says why it cannot make the rest yet.

export type ItemId = 'patch' | 'decoy' | 'belt' | 'missiles' | 'plating' | 'harvester' | 'crates' | 'eyes' | 'boat';
export interface Recipe {
  id: ItemId;
  name: string;
  does: string;
  metal: number;
  basalt?: number;
  pgm?: number;
  hours: number;
  /** What she needs before the bench can make it. */
  lines?: number;
  tooling?: number;
  mounts?: number;
  /** The drawings it takes. */
  print?: PrintId;
}
export const recipes: Record<ItemId, Recipe> = {
  patch: { id: 'patch', name: 'Patch plate', does: 'Mends 5 hull points under way, or puts a breakdown right on the spot', metal: 30, hours: 2 },
  decoy: { id: 'decoy', name: 'Decoys', does: '6 points better at getting clear, once', metal: 20, hours: 1.5 },
  belt: { id: 'belt', name: 'Gun ammunition', does: '5 extra damage on the next gun hit if the shot lands', metal: 25, hours: 1 },
  missiles: { id: 'missiles', name: 'Four missiles', does: 'One salvo for the missile cells', metal: 80, basalt: 20, hours: 3, mounts: 4 },
  plating: { id: 'plating', name: 'Light plating', does: 'A medium part for the armor belt', metal: 200, basalt: 60, hours: 12, tooling: 2 },
  harvester: { id: 'harvester', name: 'Harvester', does: 'A craft that digs alone and brings 4 pods', metal: 400, basalt: 120, pgm: 5, hours: 24, lines: 2 },
  crates: { id: 'crates', name: 'Rig in crates', does: 'A whole rig for a claim. It stands four hours after it is set down', metal: 420, basalt: 80, hours: 20, print: 'crates' },
  eyes: { id: 'eyes', name: 'Watch eye', does: 'Left over a world, it keeps half the raiders off our lanes there', metal: 120, pgm: 4, hours: 14, print: 'eyes' },
  boat: { id: 'boat', name: 'Wren of our own', does: 'A shuttle with the drill pack fitted, from no yard at all', metal: 380, basalt: 60, hours: 30, print: 'boat' },
};
export const PATCH_POINTS = 5;
export const metals: GoodsId[] = ['metals', 'iron-nickel'];

export const stockKg = (game: Pick<Game, 'bench'>) => Object.values(game.bench.stock).reduce((n, kg) => n + (kg ?? 0), 0);
export const metalKg = (game: Pick<Game, 'bench'>) => metals.reduce((n, g) => n + (game.bench.stock[g] ?? 0), 0);
/** The bench works a quarter faster for each level of tooling, and a fifth faster with jigs on it. */
export const benchPace = (game: Game) => (workPace(game) / (1 + 0.25 * sheet(game).tooling)) * (built(game, 'jigs') ? JIGS_PACE : 1);
export const hoursFor = (game: Game, id: ItemId) => Math.round(recipes[id].hours * benchPace(game) * 10) / 10;

/** Why the bench cannot make an item now, or nothing. */
export function benchHold(game: Game, id: ItemId) {
  const r = recipes[id];
  const s = sheet(game);
  if (r.print && !knows(game, r.print)) return 'We have no drawings for it.';
  if (game.fab?.study) return 'The engineer has something in pieces on the bench.';
  if (r.lines && s.lines < r.lines) return 'Needs a second fabricator line.';
  if (r.tooling && s.tooling < r.tooling) return 'Needs tooling ' + r.tooling + '. A medium part is past hand tools.';
  if (r.mounts && s.mounts < r.mounts) return 'Needs the weapon bay fitted: gun mounts at tier 2.';
  if (id === 'missiles' && !game.equipment?.rack) return 'Fit missile cells at a shipyard first.';
  if (game.bench.queue.length >= s.lines) return s.lines === 1 ? 'The line is busy.' : 'All ' + s.lines + ' lines are busy.';
  if ((id === 'harvester' || id === 'boat') && game.craft.length >= s.cradles) return 'Needs an empty cradle.';
  if (metalKg(game) < r.metal) return 'Needs ' + r.metal + ' kg of metal in the bunker. There is ' + Math.floor(metalKg(game)) + ' kg.';
  if (r.basalt && (game.bench.stock.basalt ?? 0) < r.basalt) return 'Needs ' + r.basalt + ' kg of basalt in the bunker.';
  if (r.pgm && (game.bench.stock.pgm ?? 0) < r.pgm) return 'Needs ' + r.pgm + ' kg of platinum group in the bunker.';
}

/** Move pods of her own from the hold into the bunker by the bench. */
export function feed(game: Game, goods: GoodsId, pods: number): Did {
  if (![...metals, 'basalt', 'pgm'].includes(goods)) return no('The bench works metal, basalt and platinum group.');
  if (pods < 1 || pods > ownPods(game, goods)) return no('You have ' + ownPods(game, goods) + ' pods of ' + goodsNames[goods].toLowerCase() + ' of your own.');
  const room = sheet(game).bunkerKg - stockKg(game);
  if (pods * POD_KG > room) return no('The bunker has room for ' + Math.floor(room / POD_KG) + ' more pods.');
  return did(
    {
      ...game,
      hold: unstow(game.hold, goods, pods),
      bench: { ...game.bench, stock: { ...game.bench.stock, [goods]: (game.bench.stock[goods] ?? 0) + pods * POD_KG } },
    },
    pods * POD_KG + ' kg of ' + goodsNames[goods].toLowerCase() + ' in the bunker.',
  );
}

/** What is left of a stock when so much is taken out of it. Ask first whether it is there. */
export function take(stock: Game['bench']['stock'], metal: number, basalt = 0, pgm = 0) {
  const next = { ...stock };
  let left = metal;
  for (const g of metals) {
    const used = Math.min(left, next[g] ?? 0);
    next[g] = (next[g] ?? 0) - used;
    left -= used;
  }
  next.basalt = (next.basalt ?? 0) - basalt;
  next.pgm = (next.pgm ?? 0) - pgm;
  return next;
}
export function make(game: Game, id: ItemId): Did {
  const hold = benchHold(game, id);
  if (hold) return no(hold);
  const r = recipes[id];
  const hours = hoursFor(game, id);
  const work: Work = { item: id, count: 1, until: game.at + hours * HOUR };
  return did(
    { ...game, bench: { ...game.bench, stock: take(game.bench.stock, r.metal, r.basalt, r.pgm), queue: [...game.bench.queue, work] } },
    r.name + ' on the bench. Ready in ' + spoken(hours * HOUR) + '.',
  );
}

/** What the crew calls a boat they built themselves. */
const boatName = (game: Game) => ['Our Own', 'Second Try', 'Spare Time'].find((n) => !game.craft.some((c) => c.name === n)) ?? 'Another One';
/** Take finished work off the bench. */
export function finishWork(game: Game): Game {
  const ready = game.bench.queue.filter((w) => w.until <= game.at);
  if (!ready.length) return game;
  let next: Game = { ...game, bench: { ...game.bench, queue: game.bench.queue.filter((w) => w.until > game.at) } };
  for (const work of ready) {
    if (work.item === 'part') { next = partDone(next); continue; }
    const r = recipes[work.item as ItemId];
    if (!r) continue;
    const bench = next.bench;
    if (r.id === 'patch') next = { ...next, bench: { ...bench, patches: bench.patches + 1 } };
    else if (r.id === 'decoy') next = { ...next, bench: { ...bench, decoys: bench.decoys + 1 } };
    else if (r.id === 'belt') next = { ...next, bench: { ...bench, belts: bench.belts + 1 } };
    else if (r.id === 'missiles') next = { ...next, salvos: (next.salvos ?? 0) + 1 };
    else if (r.id === 'harvester' && next.craft.length < sheet(next).cradles)
      next = { ...next, craft: [...next.craft, { kind: 'harvester', name: 'Harvester ' + (next.craft.filter((c) => c.kind === 'harvester').length ? 'Two' : 'One') }] };
    else if (r.id === 'crates' || r.id === 'eyes') next = withFab(next, { kits: { ...next.fab?.kits, [r.id]: (next.fab?.kits?.[r.id] ?? 0) + 1 } });
    else if (r.id === 'boat' && next.craft.length < sheet(next).cradles) next = { ...next, craft: [...next.craft, { kind: 'wren', name: boatName(next), pack: 'drill' }] };
    next = { ...next, tally: { ...next.tally, made: next.tally.made + r.metal + (r.basalt ?? 0) } };
    next = credit(next, 'engineer', r.metal + (r.basalt ?? 0));
    next = note(next, r.name + ' is off the bench.');
  }
  return next;
}

/** Fit a patch plate under way. */
export function patch(game: Game): Did {
  if (!game.bench.patches) return no('No patch plate aboard. The bench makes one from 30 kg of metal.');
  const max = sheet(game).hullPoints;
  if (game.hull >= max) return no('Her hull is sound.');
  const points = Math.min(PATCH_POINTS, max - game.hull);
  const next = { ...game, hull: game.hull + points, bench: { ...game.bench, patches: game.bench.patches - 1 } };
  return did(credit({ ...next, tally: { ...next.tally, mended: next.tally.mended + points } }, 'engineer', points), 'A plate is on: ' + points + ' hull points mended.');
}
/** What the bench can make, without what nobody here has drawings for. */
export const knownItems = (game: Game) => (Object.keys(recipes) as ItemId[]).filter((id) => !recipes[id].print || knows(game, recipes[id].print));
/** What lies on the bench, whoever asked for it. */
export const benchItem = (game: Game, item: string) => recipes[item as ItemId]?.name ?? (game.fab?.ask ? parts[game.fab.ask.part].name : item);
