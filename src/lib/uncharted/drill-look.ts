import { knownRange, rockUnder } from './claims';
import { drillCall, drillOf, hasDrill, rateWords, type DrillDesk } from './drill';
import { depthAt, layerWords, underDepth } from './drill-ground';
import { heads, orders, paceIn, rigOf, HEAD_LIFE } from './drill-run';
import type { DrillOrder, HeadId, StuckId } from './drill-types';
import { goodsNames } from './goods';
import { rockInks } from './rock-look';
import { siteOf } from './claims';
import { daysOf, DAY, type Deed, type Game, type GoodsId } from './types';

// The drill desk as it is written and drawn: what the picture needs to know at
// every frame, and the short lines beside every choice.

/** The ground of a claim that is no rock of ours, by what lies in it. */
const grounds: Partial<Record<GoodsId, string>> = { ice: '#6f8494', hydrate: '#5f6a6c', ammonia: '#78806f', tar: '#4d4038', basalt: '#57504c', 'iron-nickel': '#6a7078', cobalt: '#5d6b80', pgm: '#7a7466', pallasite: '#6f7350', tholin: '#7a4a38', nitrogen: '#8d93a0' };
export function groundInk(site: string): string {
  const rock = rockUnder({ site }), s = siteOf(site);
  return rock ? rockInks[rock.cls].rock : (s && grounds[s.ore]) ?? '#6b6358';
}
/** The part of the next pod that is cut already, so the head goes down between two pods as well. */
export function underway(desk: DrillDesk, now: number) {
  const { turning, deed } = desk;
  return turning && turning.rate > 0 ? Math.max(0, Math.min(1, ((now - deed.outpost!.at) / DAY) * turning.rate)) : 0;
}
/** What the picture is drawn from. */
export function drillPicture(desk: DrillDesk, now: number, fast: boolean) {
  const { deed, drill, column, turning } = desk, part = underway(desk, now), cost = orders[drill.order].costs, seam = turning?.from === 'seam' || turning?.from === 'deep';
  const worked = depthAt(column, deed.taken + (seam ? part * cost : 0));
  return {
    id: deed.site, column, ink: groundInk(deed.site), known: desk.known, worked, place: drill.place, head: drill.head, rig: drill.rig, order: drill.order, kind: desk.kind,
    depth: drill.place === 'under' ? underDepth(column, drill.under + (turning?.from === 'under' ? part : 0)) : worked,
    pockets: column.pockets.map((p, n) => { const own = desk.pockets.find((k) => k.n === n); return own && Math.max(0, own.left - (turning?.from === n ? part : 0)) / p.pods; }),
    pace: turning ? paceIn(drill, desk.kind) : 0, stuck: drill.stuck?.id, out: !!desk.ends && !drill.stuck, pods: desk.pods, fast,
  };
}
/** What an order means for this drill, in one breath. */
export const orderNote = (desk: DrillDesk, order: DrillOrder): string => {
  const deep = desk.drill.place === 'under', beside = typeof desk.drill.place === 'number';
  if (order === 'gentle') return deep || beside ? 'Slow, and nothing goes wrong.' : 'Slow. Six pods come out of the ground of five.';
  if (order === 'steady') return deep ? 'One for one. It can still go wrong down here.' : 'One for one, and nothing goes wrong.';
  return (deep || beside ? 'Fast. ' : 'Fast, and it takes five pods of ground for four. ') + 'Heads wear twice as quickly, and bad ground stops it.';
};
/** What a head does in the ground the drill is in now, next to the plain one. */
export const headNote = (desk: DrillDesk, head: HeadId) => {
  const pace = heads[head].pace[desk.kind];
  return (pace === 1 ? 'As fast as any' : '× ' + pace) + ' in ' + { loose: 'loose ground', rock: 'plain rock', band: 'a hard band', ice: 'ice', hollow: 'a hollow' }[desk.kind];
};
/** How much is left of the head that is on, 1 to 0. The plain one never wears. */
export const headLeft = (desk: DrillDesk) => (desk.drill.head === 'plain' ? undefined : Math.max(0, 1 - desk.drill.worn / (HEAD_LIFE * (desk.drill.rig ? 2 : 1))));
/** What is left of the seam, as far as the paper goes. */
export function seamLeft(game: Game, desk: DrillDesk) {
  const [low, high] = knownRange(game, desk.site).map((n) => Math.max(0, n - Math.round(desk.deed.taken)));
  if (desk.dry) return desk.shaft ? 'Dug out. Thin ore goes on to the bed.' : 'Dug out.';
  return high <= 0 ? 'More than the paper said, and still going.' : (low === high ? 'About ' + high : low + ' to ' + high) + ' pods left, by the paper.';
}
const still: Record<StuckId, string> = { jam: 'Stuck', gas: 'Shut in', cave: 'Buried', frozen: 'Frozen in' };
/** The three figures at the top of the desk. */
export const readout = (desk: DrillDesk) => [
  { name: 'Depth', text: Math.round(desk.depth) + ' m', note: layerWords[desk.kind].name.toLowerCase() },
  { name: 'Pace', text: desk.drill.stuck ? still[desk.drill.stuck.id] : desk.ends ? 'String out' : desk.full ? 'Store full' : rateWords(desk.turning?.rate), note: orders[desk.drill.order].name.toLowerCase() },
  { name: 'In store', text: Math.floor(desk.pods) + ' / ' + desk.store, note: 'pods' },
];
/** What lies in the rack beside the store. */
export const sideWords = (deed: Deed) => Object.entries(deed.outpost?.side ?? {}).map(([goods, pods]) => pods + ' of ' + goodsNames[goods as GoodsId].toLowerCase()).join(', ');
/** The drill in one line, for a card that has more to say. */
export function drillLine(game: Game, deed: Deed): string | undefined {
  if (!hasDrill(game, deed)) return;
  const call = drillCall(game, deed), drill = drillOf(deed), side = sideWords(deed);
  return (call ? call.title : orders[drill.order].name + ', with a ' + heads[drill.head].name.toLowerCase() + (drill.rig ? ' on a ' + rigOf(drill).name.toLowerCase() : '')) + (side ? ' · ' + side + ' beside the store' : '');
}
export const waits = (days: number) => 'They decide by themselves in ' + daysOf(Math.max(1, Math.ceil(days))) + '.';
