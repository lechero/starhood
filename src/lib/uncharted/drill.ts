import { missing } from './rooms';
import { sellsParts } from './bases';
import { leftIn, siteOf, type Site } from './claims';
import { columnOf, headDepth, kindAt, knownDepth, layerWords, nextLayer, type Column, type Pocket } from './drill-ground';
import { calm, cutNow, freshDrill, HEADS_A_CASE, heads, left, orders, paceIn, rigOf, rigs, sideOf, SIDE, stuckWords, type Works } from './drill-run';
import { drillOrders, type Drill, type DrillOrder, type DrillPlace, type HeadId, type OddId, type RigId, type StuckId } from './drill-types';
import { goodsNames, listPrice, unstow } from './goods';
import { short, book, note, pay } from './money';
import { marketOf, settleOutposts, storeOf, worksOf } from './outposts';
import { towns } from './towns';
import { cr, daysOf, did, no, roll, DAY, HOUR, type Deed, type Did, type Game, type GoodsId } from './types';
import { spoken } from './readings';

// What a captain can tell a drill, and what the drill has to say. The first
// word turns an outpost into one that is reckoned pod by pod (`drill-run.ts`).
// A crew that gets no answer does the sensible thing by itself, so a question
// can wait for a captain who is on the far side of the Sun.

/** A casing of steel pipe, for a hole of any depth: what it costs, and the hours it takes to set. */
export const CASING = 600;
const CASE_HOURS = 12;
/** What the outfitters ask for a pod of drill heads, and the most a rack holds. */
export const HEAD_CASE = 900;
export const RACK = 12;
/** Hours to go down through the bed, and to cut a string that is stuck. */
const BED_HOURS = 24, FREE_HOURS = 6;
export const RIG_PRICE: Record<RigId, number> = { hammer: 3_200, coil: 8_800 };
/** What the makers give for the hammer rig when a coil rig takes its place. */
export const TRADE_IN = 1_200;
export const RIG_DAYS: Record<RigId, number> = { hammer: 3, coil: 5 };
/** The chance that gas let out of a hole lifts ore with it, and the days it takes to dig out when it does not. */
const BLOW = 0.5, BLOWN_DAYS = 5, LIFTS = 8;
/** What somebody gives for what was lying in the ground. */
const BARREL = 350, CRYSTALS = 1_200, HOLLOW = 12, LUMP = 3;

const deedOf = (game: Game, id: string) => game.deeds.find((d) => d.site === id);
const put = (game: Game, deed: Deed): Game => ({ ...game, deeds: game.deeds.map((d) => (d.site === deed.site ? deed : d)) });
const low = (goods: GoodsId) => goodsNames[goods].toLowerCase();
/** An outpost that stands can be talked to. */
export const hasDrill = (game: Game, deed: Deed | undefined): deed is Deed => !!deed?.outpost && deed.outpost.ready <= game.at;
/** The drill as it is, or as it would be after the first word. */
export const drillOf = (deed: Deed): Drill => deed.outpost?.drill ?? freshDrill(deed.outpost?.at ?? 0);

type Talk = { game: Game; deed: Deed; drill: Drill; column: Column; site: Site };
/** Bring the ground up to now, and hand over what there is to change. */
function talk(game: Game, id: string): Talk | string {
  const site = siteOf(id);
  if (!hasDrill(game, deedOf(game, id))) return 'No drill stands on ' + (site?.name ?? 'that ground') + '.';
  const settled = settleOutposts(game), deed = deedOf(settled, id)!;
  return { game: settled, deed, drill: deed.outpost!.drill ?? freshDrill(settled.at), column: columnOf(settled, id)!, site: site! };
}
/** Write it back. A drill that stood for want of room or ground begins from now. */
function told({ game, deed }: Talk, drill: Drill, words: string, more: Partial<Deed> = {}): Did {
  const then = { ...deed, ...more, outpost: { ...(more.outpost ?? deed.outpost!), drill } };
  const turned = deed.outpost!.drill ? !!cutNow(game, deed, worksOf(deed)) : deed.outpost!.pods + 1 <= storeOf(deed) && (leftIn(game, deed) > 0 || worksOf(deed).deep > 0);
  if (!turned) then.outpost.at = Math.max(then.outpost.at, game.at);
  if (then.state === 'empty' && (worksOf(then).under > 0 || worksOf(then).deep > 0 || typeof drill.place === 'number')) then.state = 'held';
  return did(put(game, then), words);
}
const stands = (drill: Drill, game: Game, hours: number) => Math.max(drill.still ?? 0, game.at + hours * HOUR);

// ── Orders ─────────────────────────────────────────────────────────────

export function setOrder(game: Game, id: string, order: DrillOrder): Did {
  const t = talk(game, id);
  if (typeof t === 'string') return no(t);
  if (t.drill.order === order) return no('That is how they drill already.');
  return told(t, { ...t.drill, order }, t.site.name + ': ' + { gentle: 'easy does it. Slower, and more comes out of the same ground.', steady: 'steady as she goes.', hard: 'as hard as it will go.' }[order]);
}
/** The same order for every drill that stands. */
export function orderAll(game: Game, order: DrillOrder): Did {
  const sites = game.deeds.filter((d) => hasDrill(game, d) && drillOf(d).order !== order).map((d) => d.site);
  if (!sites.length) return no('Every drill works like that already.');
  let next = game;
  for (const id of sites) { const done = setOrder(next, id, order); if ('game' in done) next = done.game; }
  return did(next, (sites.length === 1 ? 'One more drill works ' : sites.length + ' drills work ') + { gentle: 'gently', steady: 'steadily', hard: 'hard' }[order] + ' from now on.');
}

export function headHold(game: Game, deed: Deed, head: HeadId): string | undefined {
  const drill = drillOf(deed);
  if (drill.head === head) return heads[head].name + ' is on.';
  if (drill.stuck) return 'The string is stuck. Nothing comes up until it is free.';
  if (head !== 'plain' && !drill.rack) return 'The rack is empty.';
}
export function fitHead(game: Game, id: string, head: HeadId): Did {
  const t = talk(game, id);
  if (typeof t === 'string') return no(t);
  const hold = headHold(t.game, t.deed, head);
  if (hold) return no(hold);
  const { drill } = t, hours = rigOf(drill).change;
  // One that has not cut a pod goes back into its box.
  const rack = drill.rack - Number(head !== 'plain') + Number(drill.head !== 'plain' && !drill.worn);
  return told(t, { ...drill, head, worn: 0, rack, still: stands(drill, t.game, hours) }, 'They pull the string on ' + t.site.name + ' and put the ' + heads[head].name.toLowerCase() + ' on. It turns again in ' + spoken(hours * HOUR) + '.');
}

/** Where a case of heads for this drill would come from now: the store of the base, the hold, or the outfitter. */
export function headsFrom(game: Game, deed: Deed): { way: 'store' | 'hold' | 'buy'; cr: number; label: string } | { hold: string } {
  const site = siteOf(deed.site)!, drill = drillOf(deed);
  if (drill.rack + HEADS_A_CASE > RACK) return { hold: 'The rack is full.' };
  if ((deed.gallery?.store.bits ?? 0) >= 1) return { way: 'store', cr: 0, label: 'A case from the store' };
  if (game.inPort && game.world === site.near && !missing(game, { bits: 1 }).bits) return { way: 'hold', cr: 0, label: 'A case from our hold' };
  if (!sellsParts(game.call?.town)) return { hold: 'A pod of drill heads is a case of ' + HEADS_A_CASE + '. The outfitters at Occator Exchange and Rheasilvia Works send one out.' };
  const lack = short(game, HEAD_CASE);
  return lack ? { hold: 'A case is ' + cr(HEAD_CASE) + '. You are ' + cr(lack) + ' short.' } : { way: 'buy', cr: HEAD_CASE, label: 'A case for ' + cr(HEAD_CASE) };
}
export function stockHeads(game: Game, id: string): Did {
  const t = talk(game, id);
  if (typeof t === 'string') return no(t);
  const from = headsFrom(t.game, t.deed);
  if ('hold' in from) return no(from.hold);
  const drill = { ...t.drill, rack: t.drill.rack + HEADS_A_CASE }, words = HEADS_A_CASE + ' heads lie in the rack at ' + t.site.name + ': any kind, as they are needed.';
  if (from.way === 'store') {
    const store = { ...t.deed.gallery!.store, bits: t.deed.gallery!.store.bits! - 1 };
    if (store.bits < 1e-9) delete (store as { bits?: number }).bits;
    return told(t, drill, words, { gallery: { ...t.deed.gallery!, store } });
  }
  if (from.way === 'hold') return told({ ...t, game: { ...t.game, hold: unstow(t.game.hold, 'bits', 1) } }, drill, words);
  const paid = pay(t.game, 'Claim', 'A case of drill heads for ' + t.site.name, from.cr);
  return 'no' in paid ? paid : told({ ...t, game: paid.game }, drill, words);
}

export function caseHold(game: Game, deed: Deed): string | undefined {
  const drill = drillOf(deed);
  if (drill.cased) return 'The hole is cased.';
  if (drill.stuck && drill.stuck.id !== 'cave') return 'The string is stuck. It has to come free first.';
  const lack = short(game, CASING);
  if (lack) return 'You are ' + cr(lack) + ' short.';
}
/** Pipe down the whole hole: the walls stay where they are, and gas comes up where somebody wants it. */
export function caseHole(game: Game, id: string): Did {
  const t = talk(game, id);
  if (typeof t === 'string') return no(t);
  const hold = caseHold(t.game, t.deed);
  if (hold) return no(hold);
  const paid = pay(t.game, 'Claim', 'Casing for the hole on ' + t.site.name, CASING);
  if ('no' in paid) return paid;
  return told({ ...t, game: paid.game }, { ...t.drill, cased: true, stuck: undefined, still: Math.max(t.drill.stuck ? 0 : t.drill.still ?? 0, t.game.at + CASE_HOURS * HOUR) }, 'Steel pipe goes down the hole on ' + t.site.name + ' for ' + cr(CASING) + '. The walls stay up from now on, and gas comes out where we want it.');
}

// ── Where it digs ──────────────────────────────────────────────────────

/** A pocket somebody knows of: the drones or the core found it, or the head went past. */
export const pocketsKnown = (game: Game, deed: Deed, column = columnOf(game, deed.site)!): (Pocket & { n: number; left: number })[] => {
  const until = knownDepth(game, deed, column);
  return column.pockets.flatMap((p, n) => (p.depth <= until ? [{ ...p, n, left: left(column, drillOf(deed), n) }] : []));
};
export function turnHold(game: Game, deed: Deed, place: DrillPlace): string | undefined {
  const drill = drillOf(deed), column = columnOf(game, deed.site)!;
  if (drill.place === place) return 'It digs there now.';
  if (drill.stuck) return 'The string is stuck. It has to come free first.';
  if (place === 'under') return drill.rig === 'coil' ? undefined : 'Only a coil rig goes through the bed.';
  if (place === 'seam') return leftIn(game, deed) > 0 || worksOf(deed).deep > 0 ? undefined : 'The seam is dug out.';
  if (!pocketsKnown(game, deed, column).some((p) => p.n === place && p.left > 0)) return 'There is no pocket there.';
  if (!drill.rack) return 'Cutting out of the hole takes a head, and the rack is empty.';
}
/** Turn off the shaft to a pocket, go down through the bed, or go back to the seam. */
export function turnTo(game: Game, id: string, place: DrillPlace): Did {
  const t = talk(game, id);
  if (typeof t === 'string') return no(t);
  const hold = turnHold(t.game, t.deed, place);
  if (hold) return no(hold);
  const { drill, column } = t;
  if (place === 'seam') return told(t, { ...drill, place }, 'The drill on ' + t.site.name + ' goes back to the seam.');
  if (place === 'under') return told(t, { ...drill, place, still: stands(drill, t.game, BED_HOURS) }, 'The pipe goes down through the bed of ' + t.site.name + '. ' + goodsNames[column.under.ore] + ' comes up from tomorrow.');
  const pocket = column.pockets[place];
  return told(t, { ...drill, place, rack: drill.rack - 1, past: drill.past?.filter((n) => n !== place), still: stands(drill, t.game, rigOf(drill).change) }, 'They cut out of the hole at ' + Math.round(pocket.depth) + ' m and turn off to the ' + low(pocket.ore) + '. It took one head.');
}
/** Leave a pocket where it is. It stays on the desk. */
export function passPocket(game: Game, id: string, n: number): Did {
  const t = talk(game, id);
  return typeof t === 'string' ? no(t) : told(t, { ...t.drill, past: [...new Set([...(t.drill.past ?? []), n])] }, 'They go on past it. It will still be there.');
}

// ── Rigs ───────────────────────────────────────────────────────────────

export const rigPrice = (deed: Deed, rig: RigId) => RIG_PRICE[rig] - (rig === 'coil' && drillOf(deed).rig === 'hammer' ? TRADE_IN : 0);
export function rigHold(game: Game, deed: Deed, rig: RigId): string | undefined {
  const drill = drillOf(deed);
  if (drill.rig === rig || drill.rig === 'coil') return 'It stands there already.';
  if (drill.comes) return 'The ' + rigs[drill.comes.rig].name.toLowerCase() + ' is on its way.';
  const town = game.call?.town;
  if (!town || !(towns[town].cabinet || sellsParts(town))) return 'Rigs are ordered at a claims office.';
  const lack = short(game, rigPrice(deed, rig));
  if (lack) return 'You are ' + cr(lack) + ' short.';
}
/** A better rig. The old one digs on until it stands. */
export function orderRig(game: Game, id: string, rig: RigId): Did {
  const t = talk(game, id);
  if (typeof t === 'string') return no(t);
  const hold = rigHold(t.game, t.deed, rig);
  if (hold) return no(hold);
  const paid = pay(t.game, 'Claim', rigs[rig].name + ' for ' + t.site.name, rigPrice(t.deed, rig));
  if ('no' in paid) return paid;
  return told({ ...t, game: paid.game }, { ...t.drill, comes: { rig, ready: t.game.at + RIG_DAYS[rig] * DAY } }, 'The ' + rigs[rig].name.toLowerCase() + ' for ' + t.site.name + ' is paid for: ' + cr(rigPrice(t.deed, rig)) + '. It takes over in ' + daysOf(RIG_DAYS[rig]) + ', and the old one digs until then.');
}

// ── News from below ────────────────────────────────────────────────────

export interface CallWay { label: string; note: string; hold?: string }
export interface DrillCall {
  site: string;
  kind: 'stuck' | 'odd' | 'pocket';
  title: string;
  text: string;
  ways: [CallWay, CallWay];
  /** What the crew does by itself, and when. */
  until?: number;
  else?: string;
  pocket?: number;
}
const noHead = (drill: Drill) => (drill.rack ? undefined : 'The rack is empty.');
const stuckCall: Record<StuckId, (d: Drill, game: Game) => { text: string; way: CallWay; wait: string }> = {
  jam: (d) => ({ text: 'It turned, and then it did not. The head sits fast in a hard band.', wait: 'They work it back and forth until it gives.', way: { label: 'Cut it off', note: 'The head stays down there. One more out of the rack, and it turns in ' + FREE_HOURS + ' hours.', hold: noHead(d) } }),
  gas: () => ({ text: 'The ice gave up its gas all at once. The valve is shut, and it holds.', wait: 'They let it off a little at a time.', way: { label: 'Let it blow', note: 'Even chances: it throws up to ' + LIFTS + ' pods of ore out of the hole, or it takes the walls with it and they dig for ' + daysOf(BLOWN_DAYS) + '.' } }),
  cave: (_d, game) => ({ text: 'The hole fell in on itself above the head.', wait: 'They dig it out by hand.', way: { label: 'Case the hole', note: cr(CASING) + ' of steel pipe. It turns in ' + CASE_HOURS + ' hours, and the walls stay up for good.', hold: short(game, CASING) ? 'You are ' + cr(short(game, CASING)) + ' short.' : undefined } }),
  frozen: () => ({ text: 'The store was full, the drill stood, and the ice closed round the head.', wait: 'They thaw it out, slowly, and put the plain head on.', way: { label: 'Leave it there', note: 'The hot head is part of the ice now. The plain one turns in ' + FREE_HOURS + ' hours.' } }),
};
const oddCall: Record<OddId, { title: string; text: string; ways: [(d: Drill) => CallWay, (d: Drill) => CallWay] }> = {
  barrel: { title: 'Somebody was here before', text: 'An old core barrel sticks in the wall, with a log rolled up inside. There is a survey mark on it that nobody uses any more.',
    ways: [() => ({ label: 'Send it to the registrar', note: 'He collects them, and gives ' + cr(BARREL) + '.' }), () => ({ label: 'Read the log', note: 'It says what the ground is, all the way down.' })] },
  crystals: { title: 'A room full of crystals', text: 'The head fell through into a hollow. There are crystals as long as an arm on every wall, and nobody has ever seen them.',
    ways: [() => ({ label: 'Sell the crystals', note: 'A collector at Occator gives ' + cr(CRYSTALS) + '.' }), () => ({ label: 'Keep the room', note: 'Swept out, it is a store for ' + HOLLOW + ' more pods.' })] },
  lump: { title: 'Something rings', text: 'The head slides off one piece of metal, as large as a car. It is worth something, if it ever comes up.',
    ways: [() => ({ label: 'Go round it', note: 'It has been there for four billion years.' }), (d) => ({ label: 'Cut it up', note: 'One head and ' + daysOf(STAND_LUMP) + ', for ' + LUMP + ' pods of cobalt.', hold: noHead(d) })] },
};
const STAND_LUMP = 3;
/** What a drill wants to know, the most pressing first. */
export function drillCall(game: Game, deed: Deed): DrillCall | undefined {
  if (!hasDrill(game, deed)) return;
  const drill = drillOf(deed), column = columnOf(game, deed.site);
  if (!column) return;
  if (drill.stuck && !drill.stuck.left) {
    const call = stuckCall[drill.stuck.id](drill, game);
    return { site: deed.site, kind: 'stuck', title: stuckWords[drill.stuck.id], text: call.text, until: drill.stuck.until, else: call.wait, ways: [{ label: 'Let them work', note: call.wait + ' It costs time and nothing else.' }, call.way] };
  }
  if (drill.odd) {
    const call = oddCall[drill.odd.id];
    return { site: deed.site, kind: 'odd', title: call.title, text: call.text, until: drill.odd.until, else: 'They drill on past it.', ways: [call.ways[0](drill), call.ways[1](drill)] };
  }
  const pocket = pocketsKnown(game, deed, column).find((p) => p.left > 0 && p.n !== drill.place && !drill.past?.includes(p.n));
  if (pocket) return {
    site: deed.site, kind: 'pocket', pocket: pocket.n, title: 'A pocket at ' + Math.round(pocket.depth) + ' m',
    text: goodsNames[pocket.ore] + ' lies beside the hole: ' + pocketWords(pocket) + '. ' + worthWords(deed, pocket.ore, pocket.left),
    ways: [{ label: 'Turn off to it', note: 'One head, and ' + rigOf(drill).change + ' hours to cut out of the hole. The seam waits.', hold: turnHold(game, deed, pocket.n) }, { label: 'Go past it', note: 'It stays on the desk. We can come back for it.' }],
  };
}
/** An echo off a pocket says about how much is in it, and no more. */
export const pocketWords = (pocket: Pocket & { left: number }) =>
  (pocket.left < pocket.pods ? pocket.left + ' pods are left' : 'about ' + Math.max(2, Math.round(pocket.pods * 0.75)) + ' to ' + Math.round(pocket.pods * 1.25) + ' pods');
/** What it would fetch at the port beside the claim, or where else it sells. */
function worthWords(deed: Deed, ore: GoodsId, pods: number) {
  const site = siteOf(deed.site)!, near = marketOf(site), price = listPrice(near.id, ore);
  return price ? 'At ' + near.name + ' a pod lists at ' + cr(price) + '.' : near.name + ' does not buy it.' + (pods ? ' Others do.' : '');
}
/** Answer what the drill asked. */
export function answerDrill(game: Game, id: string, pick: 0 | 1): Did {
  const t = talk(game, id);
  if (typeof t === 'string') return no(t);
  const { drill, deed } = t, call = drillCall(t.game, deed);
  if (!call) return no('The crew on ' + t.site.name + ' has nothing to ask.');
  const hold = call.ways[pick].hold;
  if (hold) return no(hold);
  if (call.kind === 'pocket') return pick ? passPocket(t.game, id, call.pocket!) : turnTo(t.game, id, call.pocket!);
  if (call.kind === 'odd') {
    const odd = drill.odd!.id, done = { ...drill, odd: undefined };
    const gives = (amount: number, what: string) => ({ ...t, game: book(t.game, 'Claim', what + ' from ' + t.site.name, amount) });
    if (odd === 'barrel') return pick ? told(t, { ...done, log: true }, 'Somebody drilled here long ago, wrote down every metre, and never came back. Now we know what they knew.') : told(gives(BARREL, 'A core barrel'), done, 'The registrar turns it over twice, and pays ' + cr(BARREL) + ' without a word.');
    if (odd === 'crystals') return pick ? told(t, { ...done, room: (drill.room ?? 0) + HOLLOW }, 'They sweep it out and stack pods between the crystals. ' + t.site.name + ' holds ' + HOLLOW + ' more.') : told(gives(CRYSTALS, 'Crystals'), done, 'They come up packed in dust, one by one. ' + cr(CRYSTALS) + ' for the lot.');
    if (!pick) return told(t, done, 'They go round it. It rings once more on the way past.');
    const side = { ...deed.outpost!.side, cobalt: (deed.outpost!.side?.cobalt ?? 0) + LUMP };
    return told(t, { ...done, rack: drill.rack - 1, still: stands(drill, t.game, STAND_LUMP * 24) }, 'They cut for ' + daysOf(STAND_LUMP) + '. ' + LUMP + ' pods of it lie in the rack.', { outpost: { ...deed.outpost!, side } });
  }
  const stuck = drill.stuck!, free = { ...drill, stuck: undefined };
  if (!pick) return told(t, { ...drill, stuck: { ...stuck, left: true } }, 'They know what they are doing. It turns again in ' + spoken(Math.max(HOUR, stuck.until - t.game.at)) + '.');
  if (stuck.id === 'jam') return told(t, { ...free, rack: drill.rack - 1, worn: 0, still: t.game.at + FREE_HOURS * HOUR }, 'They cut the string and leave the head where it is. It turns again in ' + spoken(FREE_HOURS * HOUR) + '.');
  if (stuck.id === 'frozen') return told(t, { ...free, head: 'plain', worn: 0, still: t.game.at + FREE_HOURS * HOUR }, 'The ice keeps the head. It turns again in ' + spoken(FREE_HOURS * HOUR) + '.');
  if (stuck.id === 'cave') return caseHole(t.game, id);
  if (roll(id, 'blow', drill.troubles) < BLOW) {
    const o = deed.outpost!, pods = Math.max(0, Math.min(LIFTS, storeOf(deed) - o.pods, leftIn(t.game, deed)));
    return told(t, { ...free, still: undefined }, 'It came up like a cork, and ' + (pods ? pods + ' pods of ' + low(t.site.ore) + ' came with it.' : 'there was no room for what it brought.'), { taken: deed.taken + pods, outpost: { ...o, pods: o.pods + pods } });
  }
  return told(t, { ...free, head: 'plain', worn: 0, still: t.game.at + BLOWN_DAYS * DAY }, 'It took the walls with it' + (drill.head === 'plain' ? '' : ', and the ' + heads[drill.head].name.toLowerCase()) + '. They dig for ' + daysOf(BLOWN_DAYS) + '.');
}
/** Every drill that wants a word. Those that stand still come first. */
export const drillCalls = (game: Game): DrillCall[] => game.deeds.flatMap((deed) => drillCall(game, deed) ?? []).sort((a, b) => Number(a.kind !== 'stuck') - Number(b.kind !== 'stuck') || Number(a.kind === 'pocket') - Number(b.kind === 'pocket'));
/** One line for all of them, for a page that has more to say. */
export function callsLine(calls: DrillCall[]): string | undefined {
  const [first] = calls;
  if (!first) return;
  const name = siteOf(first.site)!.name, others = calls.length - 1;
  const what = first.kind === 'stuck' ? 'The drill on ' + name + ' stands still: ' + stuckWords[drillWord(first)].toLowerCase() : first.kind === 'odd' ? 'The crew on ' + name + ' found something' : 'There is a pocket beside the hole on ' + name;
  return what + '.' + (others ? ' ' + (others === 1 ? 'One more drill has' : others + ' more drills have') + ' something to say.' : '');
}
const drillWord = (call: DrillCall) => (Object.keys(stuckWords) as StuckId[]).find((id) => stuckWords[id] === call.title) ?? 'jam';
/** What the drills had to say goes into the ship's log once, whichever clock dug to it. */
export function drillNews(game: Game): Game {
  let next = game;
  for (const deed of game.deeds) {
    const drill = deed.outpost?.drill, fresh = drill?.news.filter((n) => n.at > drill.told);
    if (!drill || !fresh?.length) continue;
    for (const { text } of fresh.slice(-3)) next = note(next, siteOf(deed.site)!.name + ': ' + text);
    next = put(next, { ...deed, outpost: { ...deed.outpost!, drill: { ...drill, told: fresh.at(-1)!.at } } });
  }
  return next;
}
/** What the clock of a port can run to: a drill that turns again, or a rig that takes over. */
export const drillStops = (game: Game) => game.deeds.flatMap((deed) => {
  const drill = deed.outpost?.drill, name = siteOf(deed.site)?.name;
  if (!drill) return [];
  const turns = drill.stuck?.until ?? drill.still ?? 0;
  return [...(turns > game.at ? [{ until: turns, label: 'The drill on ' + name + ' turns again' }] : []), ...(drill.comes && drill.comes.ready > game.at ? [{ until: drill.comes.ready, label: rigs[drill.comes.rig].name + ' on ' + name }] : [])];
});

// ── What the desk reads ────────────────────────────────────────────────

const tenth = (n: number) => Math.round(n * 10) / 10;
const aWeek = (rate: number) => (rate >= 1 ? tenth(rate) + ' pods a day' : rate * 7 >= 1 ? tenth(rate * 7) + ' pods a week' : 'a pod in ' + daysOf(Math.round(1 / rate)));
/** The pace as the desk writes it. */
export const rateWords = (rate: number | undefined) => (rate ? aWeek(rate) : 'stands still');
/** Paces that stand side by side, all by the day or all by the week. */
export function rateRow(rates: (number | undefined)[]) {
  const week = rates.some((rate) => rate && rate < 1);
  return rates.map((rate) => (!rate ? rateWords(rate) : week && rate * 7 >= 1 ? tenth(rate * 7) + ' pods a week' : aWeek(rate)));
}
/** The drill as it is seen from outside: which one, how fast it goes, and what holds it up. An outpost nobody gave a word to has the one of its kit. */
export function drillSeen(game: Game, deed: Deed, now = game.at): { rig?: RigId; order: DrillOrder; pace: number; stuck?: StuckId; ends?: number } {
  const drill = deed.outpost?.drill;
  if (!drill) return { order: 'steady', pace: 1 };
  const turning = cutNow(game, deed, worksOf(deed)), ends = drill.stuck?.until ?? drill.still, held = ends !== undefined && ends > now;
  return { order: drill.order, pace: turning ? paceIn(drill, turning.kind) : 0, ...(drill.rig ? { rig: drill.rig } : {}), ...(held ? { ends, ...(drill.stuck ? { stuck: drill.stuck.id } : {}) } : {}) };
}
/** As it would dig with something changed, with room for all of it. */
export function wouldDig(game: Game, deed: Deed, change: Partial<Drill>) {
  const then: Deed = { ...deed, outpost: { ...deed.outpost!, drill: { ...drillOf(deed), stuck: undefined, ...change }, side: {} } };
  const works: Works = { ...worksOf(then), store: Infinity };
  return cutNow(game, then, works);
}
export function drillDesk(game: Game, id: string) {
  const deed = deedOf(game, id), site = siteOf(id);
  if (!site || !hasDrill(game, deed)) return;
  const drill = drillOf(deed), column = columnOf(game, id)!, works = worksOf(deed);
  const depth = headDepth(column, deed), pace = wouldDig(game, deed, {}), ends = drill.stuck?.until ?? (drill.still && drill.still > game.at ? drill.still : undefined);
  const turning = deed.outpost!.drill ? cutNow(game, deed, works) : deed.outpost!.pods + 1 <= works.store ? pace : undefined;
  const kind = pace?.from === 'seam' || pace?.from === 'deep' ? kindAt(column, deed.taken) : pace?.kind ?? kindAt(column, deed.taken);
  return {
    deed, site, drill, column, depth, kind, known: knownDepth(game, deed, column), next: nextLayer(game, deed, column),
    /** What it digs now, and at which pace once there is room. */
    pace, turning: ends ? undefined : turning, ends, full: !turning && !ends && deed.outpost!.pods + 1 > works.store,
    pods: deed.outpost!.pods, store: works.store, side: deed.outpost!.side ?? {}, sideFull: sideOf(deed) >= SIDE,
    pockets: pocketsKnown(game, deed, column), call: drillCall(game, deed), dry: leftIn(game, deed) <= 0, shaft: works.deep > 0,
    orders: rateRow(drillOrders.map((order) => wouldDig(game, deed, { order })?.rate)).map((rate, i) => ({ id: drillOrders[i], name: orders[drillOrders[i]].name, on: drill.order === drillOrders[i], rate })),
  };
}
export type DrillDesk = NonNullable<ReturnType<typeof drillDesk>>;
/** What Pip makes of it. */
export function drillAdvice(game: Game, desk: DrillDesk): string {
  const { drill, deed, site, pace, next, kind, column } = desk, days = pace && pace.rate > 0 ? Math.max(0, desk.store - desk.pods) / pace.rate : Infinity;
  if (drill.stuck) return 'They have been at it for ' + spoken(Math.max(HOUR, game.at - drill.stuck.since)) + '. Left alone, it turns again in ' + spoken(Math.max(HOUR, drill.stuck.until - game.at)) + '.';
  if (desk.ends) return 'The string is out of the hole. It turns again in ' + spoken(desk.ends - game.at) + '.';
  if (desk.call?.kind === 'pocket' && !desk.call.ways[0].hold) return 'There is more down there than the paper says, Captain. It costs a head to find out how much.';
  if (desk.full) return drill.head === 'hot' && kind === 'ice' ? 'The store is full, and that hot head stands in ice. Bring some up, or it freezes in by tomorrow.' : 'The store is full, so nobody is digging at all.' + (drill.order === 'gentle' ? '' : ' If this happens often, go gently: the same ground gives a fifth more.');
  if (!pace) return desk.dry ? 'This ground is dug out.' + (site && drill.rig === 'coil' ? '' : ' There is ' + low(column.under.ore) + ' under the bed, and it takes a coil rig to get at it.') : 'Nothing turns down there.';
  if (drill.order === 'hard' && !calm(drill, kind)) return kind === 'band' ? 'We push a plain string through a hard band, Captain. A diamond head would not mind. I would rather we slowed down.' : 'The walls are not good here, and we are in a hurry. Casing keeps them up.';
  if (drill.order === 'hard' && next && !calm(drill, next.kind)) return layerWords[next.kind].name + ' comes at ' + Math.round(next.from) + ' m. ' + (next.kind === 'band' ? 'Slow down before it, or put a diamond on.' : 'Slow down before it, or case the hole.');
  if (!desk.dry && days < 7 && drill.order !== 'gentle' && !deed.gallery && !deed.outpost!.tug) return 'The store is full in ' + daysOf(Math.max(1, Math.round(days))) + '. If nobody is here to empty it, go gently: that costs us nothing, and leaves more in the ground.';
  if (desk.dry && drill.rig !== 'coil') return 'The seam is gone, and what is left is thin. Under the bed lies ' + low(column.under.ore) + '. That takes a coil rig.';
  if (next) return layerWords[next.kind].name + ' comes at ' + Math.round(next.from) + ' m. ' + layerWords[next.kind].does;
  return 'It turns, and nothing down there has an opinion about it.';
}
/** Whether a better rig would ever pay for itself on what is left, as far as anybody knows. */
export function rigSense(game: Game, deed: Deed, rig: RigId): string {
  const site = siteOf(deed.site)!, price = listPrice(marketOf(site).id, site.ore) ?? 100, worth = leftIn(game, deed) * price;
  if (rig === 'hammer' && worth < 2 * rigPrice(deed, rig)) return 'There is not enough left in this ground to pay for it.';
  return rig === 'coil' ? goodsNames[columnOf(game, deed.site)!.under.ore] + ' lies under the bed.' : rigs.hammer.does;
}
