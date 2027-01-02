import { enter, tell } from './company-books';
import type { FuelSupply, FuelTerms } from './fuel-types';
import { ownerAt } from './owners';
import { mark } from './powers-standing';
import { towns } from './towns';
import { cr, DAY, did, no, pick, roll, type Did, type Game, type GoodsId, type TownId } from './types';

// A port that cannot wait for fuel asks for it by the month. The pods are sold
// on its exchange as always. What is paid on top grows with every month that is
// kept, and a month that is missed costs something. A shipload counts for the
// months ahead, so a slow tanker can keep a promise too.

interface Ask { town: TownId; goods: GoodsId; pods: number; each: number; fine: number; grace: number; months: number; why: string }
/** Who asks, for how many pods a month, and why. */
export const asks: Ask[] = [
  { town: 'phobos-yard', goods: 'propellant', pods: 70, each: 16, fine: 26, grace: 150, months: 12, why: 'Ships leave the slips with empty tanks. Nobody is proud of it.' },
  { town: 'rheasilvia', goods: 'propellant', pods: 45, each: 22, fine: 34, grace: 150, months: 12, why: 'The ore ships go nowhere on basalt. Halden has tried.' },
  { town: 'psyche-deep', goods: 'propellant', pods: 45, each: 28, fine: 42, grace: 150, months: 12, why: 'Ironvale’s cutters fly on what is left over. They would like more to be left over.' },
  { town: 'pluto', goods: 'propellant', pods: 7, each: 70, fine: 80, grace: 540, months: 24, why: 'One hose, eleven wardens, and the next one is two years away.' },
  { town: 'highport', goods: 'oxygen', pods: 45, each: 20, fine: 26, grace: 180, months: 12, why: 'The ring leaks. It has always leaked, and now somebody has measured it.' },
  { town: 'terminator', goods: 'oxygen', pods: 30, each: 26, fine: 32, grace: 210, months: 12, why: 'The furnaces breathe first, and the town gets the rest.' },
  { town: 'titan', goods: 'oxygen', pods: 12, each: 90, fine: 90, grace: 420, months: 18, why: 'They live on a sea of fuel, and there is nothing to burn it with.' },
  { town: 'phobos-yard', goods: 'reactor-fuel', pods: 2, each: 420, fine: 600, grace: 240, months: 12, why: 'The long-haul drives go through a pod a fortnight.' },
  { town: 'triton', goods: 'reactor-fuel', pods: 1, each: 1_500, fine: 1_400, grace: 600, months: 18, why: 'A long ship stands in the dock with everything aboard but fire.' },
];
const MONTH = 30;
/** What a month kept in a row adds to the next, and where that ends. */
const GROWS = 0.1, MOST = 5;
/** One that missed so many is ended, and so many months ahead are as much as a port has room for. */
const PATIENCE = 3, AHEAD = 12;
/** A new round of offers every so many days, and how many are open at once. */
const ROUND = 120, OPEN = 3;

export const suppliesOf = (game: Pick<Game, 'company'>): FuelSupply[] => game.company?.fuel?.supply ?? [];
const withSupply = (game: Game, supply: FuelSupply[]): Game => ({ ...game, company: { ...game.company!, fuel: { ...game.company!.fuel, supply } } });
const putSupply = (game: Game, s: FuelSupply) => withSupply(game, suppliesOf(game).map((o) => (o.id === s.id ? s : o)));
export const supplyAt = (game: Pick<Game, 'company'>, town: TownId, goods: GoodsId) => suppliesOf(game).find((s) => s.town === town && s.goods === goods);
/** The reason a port gives. */
export const askWhy = (s: Pick<FuelTerms, 'town' | 'goods'>) => asks.find((a) => a.town === s.town && a.goods === s.goods)?.why ?? '';
/** What a kept month pays with so many in a row before it. */
export const monthPays = (s: Pick<FuelTerms, 'pods' | 'each'>, row: number) => Math.round(s.pods * s.each * (1 + GROWS * Math.min(MOST, row)));

/** What the ports ask for now. Only ports that we have been to. */
export function supplyOffers(game: Game): (FuelTerms & { why: string })[] {
  const c = game.company;
  if (!c) return [];
  const round = Math.floor(game.at / (ROUND * DAY)), passed = new Set(c.fuel?.passed ?? []);
  const open = asks.filter((a) => game.tally.visited.includes(a.town) && !supplyAt(game, a.town, a.goods)).flatMap((a) => {
    const id = a.town + '/' + a.goods + '/' + round, dice = (what: string) => roll(game.seed, 'supply', id, what);
    // One thing goes away and another comes, and the sums are never quite the same.
    if (passed.has(id) || dice('is') > 0.6) return [];
    const size = pick([0.75, 1, 1, 1.25], game.seed, 'supply', id, 'size'), each = Math.round(a.each * (0.9 + 0.25 * dice('each')));
    return [{ id, town: a.town, goods: a.goods, pods: Math.max(1, Math.round(a.pods * size)), months: a.months, each, fine: a.fine, grace: a.grace, why: a.why, n: dice('order') }];
  });
  return open.sort((a, b) => a.n - b.n).slice(0, OPEN).map((o) => ({ id: o.id, town: o.town, goods: o.goods, pods: o.pods, months: o.months, each: o.each, fine: o.fine, grace: o.grace, why: o.why }));
}
const SIGNED = 6;
export function signSupply(game: Game, id: string): Did {
  const o = supplyOffers(game).find((s) => s.id === id);
  if (!o) return no('Somebody else has it.');
  if (suppliesOf(game).length >= SIGNED) return no('Six of these are as many as we can keep an eye on.');
  const { why: _, ...terms } = o;
  const s: FuelSupply = { ...terms, signed: game.at, due: game.at + (o.grace + MONTH) * DAY, ahead: 0, kept: 0, missed: 0, row: 0 };
  return did(tell(withSupply(game, [...suppliesOf(game), s]), towns[s.town].name + ' counts on us for ' + s.pods + ' pods a month.'), 'Signed. The first month is counted in ' + (o.grace + MONTH) + ' days.');
}
export const passSupply = (game: Game, id: string): Did =>
  (game.company ? did({ ...game, company: { ...game.company, fuel: { ...game.company.fuel, passed: [...(game.company.fuel?.passed ?? []), id].slice(-24) } } }, 'They will ask somebody else.') : no('There is no company.'));
/** Pods a port would still count, and whether it waits for them. */
export const supplyWants = (game: Pick<Game, 'company'>, town: TownId, goods: GoodsId) => { const s = supplyAt(game, town, goods); return s ? Math.max(0, s.pods * Math.min(AHEAD, s.months - s.kept - s.missed) - s.ahead) : 0; };
/** Pods that were sold there count, whoever brought them. */
export function supplied(game: Game, town: TownId, goods: GoodsId, pods: number): Game {
  const s = supplyAt(game, town, goods), taken = Math.min(pods, supplyWants(game, town, goods));
  return s && taken > 0 ? putSupply(game, { ...s, ahead: s.ahead + taken }) : game;
}
/** What it costs to take our word back: a month that is missed. */
export const leaveCosts = (s: FuelSupply) => s.pods * s.fine;
export function dropSupply(game: Game, id: string): Did {
  const s = suppliesOf(game).find((o) => o.id === id);
  if (!s) return no('There is no such contract.');
  const next = mark(enter(withSupply(game, suppliesOf(game).filter((o) => o !== s)), 'contracts', -leaveCosts(s)), ownerAt(s.town).id, -6, 'We took back our word on fuel', game.at);
  return did(tell(next, 'We gave back the fuel contract with ' + towns[s.town].name + '.'), 'It is ended, for ' + cr(leaveCosts(s)) + '.');
}
/** Count the months that are over. */
export function supplyDay(game: Game, t: number): Game {
  let next = game;
  for (const s of suppliesOf(game)) {
    if (s.due > t) continue;
    const at = 'supply/' + s.id, name = towns[s.town].name, owner = ownerAt(s.town).id;
    if (s.ahead >= s.pods) {
      const now = { ...s, ahead: s.ahead - s.pods, kept: s.kept + 1, row: s.row + 1, due: s.due + MONTH * DAY };
      next = putSupply(enter(next, 'contracts', monthPays(s, s.row), t), now);
      if (now.kept % 3 === 0) next = mark(next, owner, 2, 'Three months of fuel, on the day', t, 'supply');
      if (now.kept + now.missed >= now.months) next = over(next, now, t);
      continue;
    }
    const short = s.pods - s.ahead, fine = Math.round(short * s.fine), now = { ...s, ahead: 0, missed: s.missed + 1, row: 0, due: s.due + MONTH * DAY };
    next = putSupply(enter(next, 'contracts', -fine, t), now);
    if (now.missed >= PATIENCE) {
      next = mark(withSupply(next, suppliesOf(next).filter((o) => o.id !== s.id)), owner, -8, 'We left a port without fuel', t);
      next = tell(next, name + ' waited for fuel three times. It has found somebody else.', t, at);
    } else {
      next = tell(next, name + ' waited for ' + short + ' pods this month. That cost us ' + cr(fine) + '.', t, at);
      if (now.kept + now.missed >= now.months) next = over(next, now, t);
    }
  }
  return next;
}
function over(game: Game, s: FuelSupply, t: number): Game {
  const all = !s.missed, prize = all ? Math.round(s.pods * s.each * s.months * 0.2) : 0;
  let next = enter(withSupply(game, suppliesOf(game).filter((o) => o.id !== s.id)), 'contracts', prize, t);
  next = mark(next, ownerAt(s.town).id, all ? 8 : 3, 'We kept a port in fuel', t);
  return tell(next, 'The fuel contract with ' + towns[s.town].name + ' is over. ' + (all ? 'Not a month was missed, and there is ' + cr(prize) + ' for that.' : s.kept + ' months of ' + s.months + ' were kept.'), t, 'supply/' + s.id);
}
