import { columnOf, kindAt, kindUnder, type Column, type LayerKind } from './drill-ground';
import type { Drill, DrillOrder, HeadId, RigId, StuckId } from './drill-types';
import { goodsNames } from './goods';
import { roll, DAY, HOUR, type Deed, type Game, type GoodsId } from './types';

// A drill somebody has had a word with, dug pod by pod. Every pod has a moment
// of its own, and what happens to the drill happens at a pod or at a moment, so
// one long skip and a thousand short ones end the same. An outpost without a
// `drill` never comes here: `outposts.ts` reckons it as it always did, and a
// steady drill with a plain head digs exactly as many pods.

/** What an order does: to the pace, to the pods of the seam a pod in the store costs, to the head, and to the luck of the crew. */
export const orders: Record<DrillOrder, { name: string; pace: number; costs: number; wear: number; risk: number; under: number }> = {
  gentle: { name: 'Gentle', pace: 0.7, costs: 5 / 6, wear: 0.6, risk: 0, under: 0 },
  steady: { name: 'Steady', pace: 1, costs: 1, wear: 1, risk: 0, under: 0.5 },
  hard: { name: 'Hard', pace: 1.5, costs: 1.25, wear: 2, risk: 1, under: 1.5 },
};
/** How fast each head goes through each ground, next to the plain one. */
export const heads: Record<HeadId, { name: string; does: string; pace: Record<LayerKind, number> }> = {
  plain: { name: 'Plain head', does: 'Goes through everything at the same pace, and never wears out.', pace: { loose: 1, rock: 1, band: 1, ice: 1, hollow: 1 } },
  diamond: { name: 'Diamond head', does: 'Half as fast again in a hard band, and nothing jams it there.', pace: { loose: 0.8, rock: 1.15, band: 1.5, ice: 0.8, hollow: 0.8 } },
  hot: { name: 'Hot head', does: 'Melts its way through ice. Left standing in it, it freezes in.', pace: { loose: 0.8, rock: 0.6, band: 0.5, ice: 1.6, hollow: 0.8 } },
  scoop: { name: 'Scoop', does: 'Made for loose ground, and useless on anything else.', pace: { loose: 1.6, rock: 0.7, band: 0.5, ice: 1, hollow: 1.6 } },
};
/** Pods a head out of the rack cuts on a steady order before it is blunt, and the heads in a pod of them. */
export const HEAD_LIFE = 60;
export const HEADS_A_CASE = 4;
/** Every rig comes with one good head in a box. */
export const FIRST_RACK = 1;
/** The rigs after the first. A change is what it takes to pull the string, in hours. */
export const rigs: Record<RigId | 'kit', { name: string; pace: number; change: number; does: string }> = {
  kit: { name: 'Kit rig', pace: 1, change: 12, does: 'One mast, one string, and it does what it says on the box.' },
  hammer: { name: 'Hammer rig', pace: 1.25, change: 12, does: 'A quarter faster. It beats its way through hard bands without a jam, and a head lasts twice as long.' },
  coil: { name: 'Coil rig', pace: 1.5, change: 2, does: 'A steel pipe off a reel: half as fast again, a new head in two hours, and it goes through the bed to the ore under it.' },
};
export const rigOf = (drill: Pick<Drill, 'rig'> | undefined) => rigs[drill?.rig ?? 'kit'];
/** Days a crew takes to get a stuck drill going by itself, and how long something odd waits for an answer. */
export const STUCK_DAYS = 3;
export const ODD_DAYS = 40;
/** Pods of other ore the rack beside the bunker holds. */
export const SIDE = 12;
/** A hot head that stands in ice for so long is part of it. */
const FREEZES = DAY;
/** From one trouble to the next: what has to add up, and what each ground adds for a pod cut in a hurry. */
const LUCK = [70, 80] as const;
const risky: Record<LayerKind, number> = { rock: 0, band: 3, ice: 2, loose: 2, hollow: 3 };
const NEWS = 12;

export const freshDrill = (at: number): Drill => ({ order: 'steady', head: 'plain', worn: 0, rack: FIRST_RACK, place: 'seam', off: 0, strain: 0, troubles: 0, under: 0, news: [], told: at });
export const sideOf = (deed: Deed) => Object.values(deed.outpost?.side ?? {}).reduce((n, pods) => n + pods!, 0);
/** What makes a drill fast or slow in a ground. */
export const paceIn = (drill: Drill | undefined, kind: LayerKind) => (drill ? orders[drill.order].pace * heads[drill.head].pace[kind] * rigOf(drill).pace : 1);
export const calm = (drill: Drill, kind: LayerKind) => (kind === 'band' ? drill.head === 'diamond' || !!drill.rig : !!drill.cased || kind === 'rock');
const troubleIn: Record<LayerKind, StuckId> = { band: 'jam', ice: 'gas', loose: 'cave', hollow: 'cave', rock: 'jam' };
export const stuckWords: Record<StuckId, string> = { jam: 'The string is stuck', gas: 'Gas comes up the hole', cave: 'The walls have come in', frozen: 'The hot head has frozen in' };

/** What `outposts.ts` knows of the place: the room there is, and pods a day from the seam, from thin ore under it and from under the bed. Nothing where there is no way to it. */
export interface Works { store: number; seam: number; deep: number; under: number }
export const left = (column: Column, drill: Drill, n: number) => Math.max(0, (column.pockets[n]?.pods ?? 0) - (drill.pockets?.[n] ?? 0));

interface Cut { from: 'seam' | 'deep' | 'under' | number; ore: GoodsId; rate: number; kind: LayerKind }
/** What the next pod would be, or nothing when the drill has to stand. */
function nextCut(column: Column, drill: Drill, works: Works, taken: number, pods: number, side: number): Cut | undefined {
  const own = pods + 1 <= works.store, room = side + 1 <= SIDE;
  const pace = (rate: number, kind: LayerKind) => rate * paceIn(drill, kind);
  if (typeof drill.place === 'number' && left(column, drill, drill.place) > 0) {
    const { ore } = column.pockets[drill.place], same = ore === column.ore;
    // The ground round a pocket is the plain rock that closed it in.
    if (same ? own : room) return { from: drill.place, ore, rate: pace(Math.max(works.seam, 1), 'rock'), kind: 'rock' };
  }
  const kind = kindUnder(drill.under);
  if (drill.place === 'under' && works.under > 0 && room) return { from: 'under', ore: column.under.ore, rate: pace(works.under, kind), kind };
  if (!own) return;
  const ground = kindAt(column, taken);
  if (taken < column.reserve) return { from: 'seam', ore: column.ore, rate: pace(works.seam, ground), kind: ground };
  return works.deep > 0 ? { from: 'deep', ore: column.ore, rate: pace(works.deep, ground), kind: ground } : undefined;
}

/** Dig to a moment. The same deed when nothing happened. */
export function bore(game: Pick<Game, 'seed'>, deed: Deed, t: number, works: (deed: Deed) => Works): Deed {
  const o = deed.outpost!, column = columnOf(game, deed.site)!;
  if (!o.drill || t <= o.at) return deed;
  const drill: Drill = { ...o.drill, news: [...o.drill.news], pockets: o.drill.pockets && [...o.drill.pockets] };
  let w = works(deed), at = o.at, pods = o.pods, taken = deed.taken, side = sideOf(deed), moved = false;
  const rack = { ...o.side };
  const say = (when: number, text: string) => { drill.news = [...drill.news, { at: when, text }].slice(-NEWS); moved = true; };
  const change = (when: number) => { drill.still = Math.max(drill.still ?? 0, when + rigOf(drill).change * HOUR); };
  const stop = (id: StuckId, when: number) => {
    drill.stuck = { id, since: when, until: when + STUCK_DAYS * DAY };
    drill.troubles++;
    say(when, stuckWords[id] + '.');
  };
  for (let guard = 0; guard < 100_000; guard++) {
    // What is due by itself, in the order it comes.
    if (drill.odd && drill.odd.until <= at) { drill.odd = undefined; moved = true; }
    if (drill.comes && drill.comes.ready <= at) {
      drill.rig = drill.comes.rig;
      drill.comes = undefined;
      say(at, 'The ' + rigOf(drill).name.toLowerCase() + ' has taken over.');
      w = works({ ...deed, taken, outpost: { ...o, drill } });
    }
    const wakes = Math.min(drill.stuck?.until ?? Infinity, drill.still !== undefined && drill.still > at ? drill.still : Infinity);
    const comes = drill.comes?.ready ?? Infinity;
    if (drill.stuck || wakes < Infinity) {
      const until = Math.min(drill.stuck ? drill.stuck.until : wakes, comes);
      if (until > t) break;
      at = until;
      if (drill.stuck && drill.stuck.until <= at) {
        // Nobody puts a hot head back into the ice it froze in.
        if (drill.stuck.id === 'frozen') { drill.head = 'plain'; drill.worn = 0; }
        say(at, drill.stuck.id === 'frozen' ? 'They thawed it out and put the plain head on.' : 'The crew got it going. It turns again.');
        drill.stuck = undefined;
      }
      if (drill.still !== undefined && drill.still <= at) { drill.still = undefined; moved = true; }
      moved = true;
      continue;
    }
    const cut = nextCut(column, drill, w, taken, pods, side);
    if (!cut) {
      // It stands. A hot head in ice does not stand for long.
      const freezes = drill.head === 'hot' && pods + 1 > w.store && taken < column.reserve && kindAt(column, taken) === 'ice' ? at + FREEZES : Infinity;
      if (Math.min(freezes, comes) > t) break;
      at = Math.min(freezes, comes);
      if (freezes <= comes) stop('frozen', at);
      continue;
    }
    const next = at + DAY / cut.rate;
    if (Math.min(next, comes) > t + 1e-3) break;
    // A rig that takes over in the middle of a pod begins it again.
    if (comes < next) { at = comes; continue; }
    at = next;
    moved = true;
    const order = orders[drill.order];
    if (cut.ore === column.ore && cut.from !== 'under') pods++;
    else { rack[cut.ore] = (rack[cut.ore] ?? 0) + 1; side++; }
    if (cut.from === 'seam') {
      taken++;
      drill.off += order.costs - 1;
      // A whole pod of the seam saved or wasted.
      if (drill.off >= 1 - 1e-9) { drill.off -= 1; taken++; } else if (drill.off <= -1 + 1e-9) { drill.off += 1; taken--; }
    } else if (cut.from === 'deep') taken++;
    else if (cut.from === 'under') drill.under++;
    else {
      const out = (drill.pockets ??= []);
      while (out.length <= cut.from) out.push(0);
      out[cut.from]++;
      if (!left(column, drill, cut.from)) { drill.place = 'seam'; say(at, 'The pocket is empty: ' + out[cut.from] + ' pods of ' + goodsNames[cut.ore].toLowerCase() + '. The drill goes back to the seam.'); }
    }
    // A head out of the rack wears, and the crew fits the next one like it for as long as there is one.
    if (drill.head !== 'plain') {
      drill.worn += order.wear * (cut.kind === 'band' && drill.head !== 'diamond' ? 2 : 1) * (drill.rig ? 0.5 : 1);
      if (drill.worn >= HEAD_LIFE) {
        const { name } = heads[drill.head];
        drill.worn = 0;
        if (drill.rack) { drill.rack--; say(at, 'The ' + name.toLowerCase() + ' was blunt. They fitted the next one, and ' + (drill.rack || 'none') + (drill.rack === 1 ? ' is' : ' are') + ' left.'); }
        else { drill.head = 'plain'; say(at, 'The ' + name.toLowerCase() + ' was the last one, and it is blunt. The plain head is back on.'); }
        change(at);
      }
    }
    // What a hurry costs.
    const risk = cut.from === 'under' ? order.under : typeof cut.from === 'number' ? 0 : order.risk;
    if (risk && !calm(drill, cut.kind)) {
      drill.strain += risk * risky[cut.kind];
      if (drill.strain >= LUCK[0] + LUCK[1] * roll(deed.site, 'luck', drill.troubles)) { drill.strain = 0; stop(troubleIn[cut.kind], at); }
    }
    if (column.odd && !drill.met && cut.from === 'seam' && taken >= column.odd.at) {
      drill.met = true;
      drill.odd = { id: column.odd.id, until: at + ODD_DAYS * DAY };
      say(at, oddNews[column.odd.id]);
    }
  }
  // Something odd that nobody answered for is left where it lies, whether the drill turns or not.
  if (drill.odd && drill.odd.until <= t) { drill.odd = undefined; moved = true; }
  if (!moved) return deed;
  const dry = taken >= column.reserve && !(w.deep > 0) && !(w.under > 0);
  return { ...deed, taken, state: dry ? 'empty' : 'held', outpost: { ...o, pods, at, drill, ...(side || o.side ? { side: rack } : {}) } };
}
export const oddNews: Record<Exclude<Drill['odd'], undefined>['id'], string> = {
  barrel: 'There is an old core barrel in the wall of the hole. Somebody was here before us.',
  crystals: 'The head broke into a hollow with crystals as long as an arm on every wall.',
  lump: 'Something rings under the head. It is one piece of metal, as large as a car.',
};
/** Pods a day as things are now, and what they are. Nothing when it stands. */
export function cutNow(game: Pick<Game, 'seed'>, deed: Deed, works: Works): { ore: GoodsId; rate: number; from: Cut['from']; kind: LayerKind } | undefined {
  const drill = deed.outpost?.drill, column = columnOf(game, deed.site);
  return drill && column && !drill.stuck ? nextCut(column, drill, works, deed.taken, deed.outpost!.pods, sideOf(deed)) : undefined;
}
