import { bayList, bays, growDays, type BayKind } from './bays';
import { ranks } from './company';
import { pieces } from './fab-pieces';
import { printList } from './fab-prints';
import { pieceIds } from './fab-types';
import { goodsNames } from './goods';
import { hullClasses, hullIds, uses } from './old-hulls';
import { slotIds, slots, STEPS, type Step } from './refits';
import { ringPays, stages } from './ring-orders';
import { goodsIn, type Kit } from './rooms';
import { PATIENCE, travellers } from './passengers';
import { Called } from './powers';
import { jobKit, keel, probes, seesTo, sites, tellPays } from './star-work';
import { mirrorSites, probeKinds } from './company-types';
import { drafts } from './slip';
import { towns } from './towns';
import { cr, daysOf, type TownId } from './types';

// The rows of the tables in docs/COMPANY.md, from the rules themselves. A test
// compares them, so a number that changes here cannot stay behind there.

const low = (kit: Kit) => goodsIn(kit).map((g) => kit[g] + ' ' + goodsNames[g].toLowerCase()).join(', ');
const signed = (n: number) => (n ? (n > 0 ? '+' : '−') + Math.abs(n) : '·');
const flow = (k: BayKind) => k.from && k.to
  ? k.takes + ' ' + k.from.map((g) => goodsNames[g].toLowerCase()).join(' or ') + goodsIn(k.also ?? {}).map((g) => ' and ' + k.also![g] + ' ' + goodsNames[g].toLowerCase()).join('') + ' → ' + k.gives + ' ' + goodsNames[k.to].toLowerCase() + goodsIn(k.beside ?? {}).map((g) => ', ' + k.beside![g] + ' ' + goodsNames[g].toLowerCase()).join('')
  : k.uses ? 'uses ' + goodsIn(k.uses).map((g) => Math.round(k.uses![g]! * 100) / 100 + ' ' + goodsNames[g].toLowerCase()).join(', ') : '·';
export const bayRows = () => bayList.map((k) => '| ' + [k.name, low(k.kit), daysOf(k.days), signed(k.power), signed(k.people), flow(k)].join(' | ') + ' |');
export const growRows = () => bayList.flatMap((k) => (k.grow ? '| ' + [k.name, ...k.grow.flatMap((kit, n) => [low(kit), daysOf(growDays(k.id, n as 0 | 1))])].join(' | ') + ' |' : []));
const Big = (word: string) => word[0].toUpperCase() + word.slice(1);
export const pieceRows = () => pieceIds.map((id) => pieces[id]).map((p) => '| ' + [Big(p.name), bays[p.plant].name, daysOf(p.days), low(p.kit)].join(' | ') + ' |');
export const printRows = () => printList.map((p) => '| ' + [p.name, Called(p.of), cr(p.price), daysOf(p.days) + ', with ' + p.part].join(' | ') + ' |');
export const stageRows = () => stages.map((s) => '| ' + [s.name, low(s.wants), cr(s.prize)].join(' | ') + ' |');
export const payRow = () => goodsIn(ringPays).map((g) => goodsNames[g].toLowerCase() + ' ' + ringPays[g]).join(', ');
export const rankRows = () => ranks.map((r) => '| ' + [r.name, r.worth ? cr(r.worth) : '·', r.lines, r.papers].join(' | ') + ' |');
/** How each class flies a line. Berths stand for pods where she takes people. */
export const trimRows = () => hullIds.flatMap((id) => {
  const { name, trim, uses, suits } = hullClasses[id];
  return trim ? ['| ' + [name, trim.pods + (uses.includes('freighter') || uses.includes('tanker') ? ' pods' : ' berths'), '× ' + trim.pace, cr(trim.wage), '× ' + trim.fuel, '× ' + trim.turn, suits].join(' | ') + ' |'] : [];
});
/** What each step of a refit does to her, next to her class as it was. */
const times = (n: number | undefined, word: string) => (n === undefined ? [] : [word + ' × ' + n]);
const does = (s: Step) => [...times(s.pace, 'speed'), ...times(s.pods, 'pods'), ...times(s.turn, 'time at a stop'), ...times(s.fuel, 'fuel'), ...times(s.wage, 'wages'), ...times(s.risk, 'raiders'), ...times(s.clerk, 'the clerks’ share')].join(', ');
export const refitRows = () => slotIds.flatMap((slot) => slots[slot].steps.map((s, i) => '| ' + [slots[slot].name + ' ' + (i + 1) + ' of ' + STEPS, s.name, does(s), cr(s.price), daysOf(s.days)].join(' | ') + ' |'));
export const draftRows = () => drafts.map((d) => '| ' + [hullClasses[d.hull].name, uses[d.use].name.toLowerCase(), low(d.kit), daysOf(d.days), ranks[d.rank].name].join(' | ') + ' |');
/** Who wants to leave where. */
export const hallRows = () => (Object.entries(travellers) as [TownId, number][]).map(([town, n]) => '| ' + [towns[town].name, n, PATIENCE * n].join(' | ') + ' |');
/** Where a mirror can hang, the probes, and what the mirrors, the keel and a world we tell of come to. */
export const glassRows = () => mirrorSites.map((at) => '| ' + [sites[at].name, daysOf(sites[at].days), seesTo([{ at }, { at }]) + ' light-years', cr(sites[at].price)].join(' | ') + ' |');
export const probeRows = () => probeKinds.map((kind) => [low(probes[kind].kit), cr(probes[kind].price)].join(' | '));
export const starWords = () => [low(jobKit({ kind: 'mirror', at: 'home', given: {} })), low(keel.kit), cr(keel.price), ...(['sea', 'ice', undefined] as const).map((water) => cr(tellPays({}, { air: 'air', water })))];
