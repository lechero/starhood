import { baseName, bays, flows, inStore, isEaten, lacking, opened } from './bays';
import { buyersOf, resources } from './belt-works';
import { siteOf } from './claims';
import { bayIds, type BayId } from './company-types';
import { goodsNames, ores } from './goods';
import { sourcesOf } from './lines';
import { goodsIn } from './rooms';
import { towns } from './towns';
import type { Deed, Game, GoodsId } from './types';

// What becomes what, for the pages: the road from the rock to each finished good,
// how far along it we are, and what a base makes, lacks and sells to whom today.

/** What plants make last: nothing is made of these any more, but larger bays and what somebody orders. */
export const finished: GoodsId[] = ['sheet', 'medicine', 'bits', 'sections', 'drones', 'titanium', 'electronics'];
/** The plant that makes a good in a base. Food has a greenhouse, and an ore has a drill. */
export const plantFor = (goods: GoodsId): BayId | undefined => bayIds.find((id) => bays[id].to === goods) ?? bayIds.find((id) => bays[id].beside?.[goods]);
/** What else than port plants can make of a good, in a base of ours. */
export const madeInBase = (goods: GoodsId) => bayIds.filter((id) => bays[id].from?.includes(goods) || bays[id].also?.[goods]).map((id) => bays[id].to!);

/** ours: we dig or make it. slow: there is a plant, and it waits. coming: its plant is ordered. bought: a port we know sells it. */
export type StepState = 'ours' | 'slow' | 'coming' | 'bought' | 'none';
export interface Step { goods: GoodsId; plant?: BayId; state: StepState; aDay: number; also: { goods: GoodsId; state: StepState }[] }
export interface Chain { goods: GoodsId; steps: Step[]; aDay: number; best?: Buyer; word: string; done: boolean }
export interface Buyer { name: string; price: number; by: number }

/** Who pays most for it today among the ports we know. */
export function bestBuyer(game: Game, goods: GoodsId): Buyer | undefined {
  const one = buyersOf(goods, game).find((b) => game.tally.visited.includes(b.town));
  return one && { name: one.name, price: one.price, by: one.by };
}
const bases = (game: Game) => game.deeds.filter((deed) => deed.gallery);
const made = (game: Game, goods: GoodsId) => bases(game).reduce((n, deed) => n + (flows(game, deed).find((f) => f.goods === goods)?.in ?? 0), 0);
function stateOf(game: Game, goods: GoodsId): StepState {
  const plant = plantFor(goods), sold = () => sourcesOf(goods).some((s) => game.tally.visited.includes(s.town));
  if (ores.includes(goods) && game.deeds.some((deed) => deed.outpost && siteOf(deed.site)?.ore === goods)) return 'ours';
  const own = plant ? bases(game).flatMap((deed) => deed.gallery!.bays.filter((bay) => bay.id === plant)) : [];
  if (own.some((bay) => opened(bay, game.at))) return own.some((bay) => opened(bay, game.at) && !bay.rest && (bay.ran ?? 1) >= 0.35) ? 'ours' : 'slow';
  return own.length ? 'coming' : sold() ? 'bought' : 'none';
}
/** The road to a good from the ground up: each step is made from the one before. */
function road(goods: GoodsId): GoodsId[] {
  const from = ores.includes(goods) ? undefined : plantFor(goods) && bays[plantFor(goods)!].from![0];
  return from ? [...road(from), goods] : [goods];
}
const low = (goods: GoodsId) => goodsNames[goods].toLowerCase();
/** Where a plant of this kind waits, and for what. */
function waits(game: Game, plant: BayId) {
  for (const deed of bases(game)) if (deed.gallery!.bays.some((bay) => bay.id === plant && opened(bay, game.at) && !bay.rest)) {
    const short = [bays[plant].from![0], ...goodsIn(bays[plant].also ?? {})].find((goods) => inStore(deed.gallery, goods) < 1);
    const who = 'The ' + bays[plant].name.toLowerCase() + ' at ' + baseName(deed);
    if (short && siteOf(deed.site)?.ore === short && !deed.gallery!.bays.some((bay) => bay.id === 'drill')) return who + ' eats more ' + low(short) + ' than we dig. A deep drill helps.';
    return who + (short ? ' waits for ' + low(short) + '.' : ' runs slow. Look at its light and hands.');
  }
}
export function chainFor(game: Game, goods: GoodsId): Chain {
  const steps = road(goods).map((g): Step => {
    const plant = ores.includes(g) ? undefined : plantFor(g);
    return { goods: g, plant, state: stateOf(game, g), aDay: made(game, g), also: plant ? goodsIn(bays[plant].also ?? {}).map((a) => ({ goods: a, state: stateOf(game, a) })) : [] };
  });
  const [ore] = steps, next = steps.find((step) => step.plant && (step.state === 'none' || step.state === 'bought')), coming = steps.find((step) => step.state === 'coming'), slow = steps.find((step) => step.state === 'slow');
  const short = steps.flatMap((step) => step.also).find((a) => a.state === 'none');
  const has = bases(game).find((deed) => next && deed.gallery!.bays.some((bay) => bay.id === steps[steps.indexOf(next) - 1]?.plant)) ?? bases(game).find((deed) => siteOf(deed.site)?.ore === ore.goods);
  const word = ore.state !== 'ours' ? 'It begins with a rock of ' + low(ore.goods) + '. ' + (resources.find((r) => r.goods === ore.goods)?.where ?? '') + '.'
    : next ? 'Next comes ' + (/^[aeiou]/i.test(bays[next.plant!].name) ? 'an ' : 'a ') + bays[next.plant!].name.toLowerCase() + (has ? ', at ' + baseName(has) + ' for one' : '') + '.' + (short ? ' It will want ' + low(short.goods) + ', and nobody we know sells it.' : '')
    : coming ? 'The ' + bays[coming.plant!].name.toLowerCase() + ' is on order.'
    : slow ? (waits(game, slow.plant!) ?? 'The ' + bays[slow.plant!].name.toLowerCase() + ' stands still.')
    : '';
  const last = steps.at(-1)!;
  return { goods, steps, aDay: last.aDay, best: bestBuyer(game, goods), word, done: !word };
}
/** Every finished good: what runs first, and then what we are nearest to. */
export function chains(game: Game): Chain[] {
  const near = (chain: Chain) => chain.steps.filter((step) => step.state === 'ours' || step.state === 'slow').length / chain.steps.length;
  return finished.map((goods) => chainFor(game, goods)).sort((a, b) => near(b) - near(a));
}

export interface Trade {
  makes: { goods: GoodsId; aDay: number; to?: string; best?: Buyer }[];
  lacks: { goods: GoodsId; aDay: number; days: number; from?: string }[];
}
/** What a base has over, and for whom; what it lacks, for how long that lasts, and who has it. */
export function tradeOf(game: Game, deed: Deed): Trade {
  const rows = flows(game, deed), others = bases(game).filter((d) => d !== deed), parts = lacking(deed);
  const wants = (d: Deed, goods: GoodsId) => (lacking(d)[goods] ?? 0) > 0 || flows(game, d).some((f) => f.goods === goods && f.out > f.in);
  const has = (d: Deed, goods: GoodsId) => flows(game, d).some((f) => f.goods === goods && f.in > f.out);
  return {
    makes: rows.filter((f) => f.in > f.out).map((f) => {
      const next = others.find((d) => wants(d, f.goods));
      return { goods: f.goods, aDay: f.in - f.out, to: next && baseName(next), best: bestBuyer(game, f.goods) };
    }).sort((a, b) => b.aDay * (b.best?.price ?? 0) - a.aDay * (a.best?.price ?? 0)),
    lacks: rows.filter((f) => f.out > f.in && !parts[f.goods]).map((f) => {
      const from = others.find((d) => has(d, f.goods)), port = sourcesOf(f.goods).find((s) => game.tally.visited.includes(s.town));
      return { goods: f.goods, aDay: f.out - f.in, days: Math.floor(inStore(deed.gallery, f.goods) / (f.out - f.in)), from: from ? baseName(from) : port && towns[port.town].name };
    }).sort((a, b) => Number(isEaten(a.goods)) - Number(isEaten(b.goods)) || a.days - b.days),
  };
}
