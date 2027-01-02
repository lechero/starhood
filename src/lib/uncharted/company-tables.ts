import { bayList, growDays, type BayKind } from './bays';
import { ranks } from './company';
import { goodsNames } from './goods';
import { ringPays, stages } from './ring-orders';
import { goodsIn, type Kit } from './rooms';
import { cr, daysOf } from './types';

// The rows of the tables in docs/COMPANY.md, from the rules themselves. A test
// compares them, so a number that changes here cannot stay behind there.

const low = (kit: Kit) => goodsIn(kit).map((g) => kit[g] + ' ' + goodsNames[g].toLowerCase()).join(', ');
const signed = (n: number) => (n ? (n > 0 ? '+' : '−') + Math.abs(n) : '·');
const flow = (k: BayKind) => k.from && k.to
  ? k.takes + ' ' + k.from.map((g) => goodsNames[g].toLowerCase()).join(' or ') + goodsIn(k.also ?? {}).map((g) => ' and ' + k.also![g] + ' ' + goodsNames[g].toLowerCase()).join('') + ' → ' + k.gives + ' ' + goodsNames[k.to].toLowerCase()
  : k.uses ? 'uses ' + goodsIn(k.uses).map((g) => Math.round(k.uses![g]! * 100) / 100 + ' ' + goodsNames[g].toLowerCase()).join(', ') : '·';
export const bayRows = () => bayList.map((k) => '| ' + [k.name, low(k.kit), daysOf(k.days), signed(k.power), signed(k.people), flow(k)].join(' | ') + ' |');
export const growRows = () => bayList.flatMap((k) => (k.grow ? '| ' + [k.name, ...k.grow.flatMap((kit, n) => [low(kit), daysOf(growDays(k.id, n as 0 | 1))])].join(' | ') + ' |' : []));
export const stageRows = () => stages.map((s) => '| ' + [s.name, low(s.wants), cr(s.prize)].join(' | ') + ' |');
export const payRow = () => goodsIn(ringPays).map((g) => goodsNames[g].toLowerCase() + ' ' + ringPays[g]).join(', ');
export const rankRows = () => ranks.map((r) => '| ' + [r.name, r.worth ? cr(r.worth) : '·', r.lines, r.papers].join(' | ') + ' |');
