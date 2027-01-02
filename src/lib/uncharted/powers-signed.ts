import { enter, enterFor, tell } from './company-books';
import { supplied } from './fuel-supply';
import { Called, powers } from './powers';
import { fed, mark, powersOf, withPowers } from './powers-standing';
import type { Contract, Ended } from './powers-types';
import { cr, DAY, type Game, type GoodsId, type TownId } from './types';

// A contract we have signed: what counts for it, and how it ends. Where the
// offers come from is in `powers-contracts.ts`. This file knows neither lines
// nor bases, so the exchange itself can count what the captain brings.

/** What a power thinks of one that is done, or late, and what its friends do. */
const DONE = 10, LATE = -8, FRIEND = 2;
/** The last second of one we have signed. */
export const contractUntil = (c: Contract) => c.signed! + c.days * DAY;

/** A dozen of them, and no more than four that others signed: our own are remembered longer. */
const kept = (list: Ended[]) => { let others = 0; return list.filter((e) => e.how !== 'rival' || ++others <= 4).slice(0, 12); };
export const endContract = (game: Game, c: Contract, row: Omit<Ended, 'id' | 'of'>): Game => {
  const p = powersOf(game);
  return withPowers(game, { offers: p.offers.filter((o) => o.id !== c.id), signed: p.signed.filter((o) => o.id !== c.id), ended: kept([{ id: c.id, of: c.of, ...row }, ...p.ended]) });
};
export function fail(game: Game, c: Contract, t: number, given = false): Game {
  let next = endContract(game, c, { at: t, how: 'late', text: c.title });
  if (c.advance) next = enter(next, 'contracts', -c.advance, t);
  next = mark(next, c.of, LATE, given ? 'We gave back a contract' : 'We did not keep a contract', t);
  return tell(next, (given ? 'We gave back a contract with ' : 'We ran out of days on a contract with ') + powers[c.of].called + ': ' + c.title + '.' + (c.advance ? ' The advance is paid back.' : ''), t, 'power/' + c.of);
}
function finish(game: Game, c: Contract, t: number, ship?: string): Game {
  let next = endContract(game, c, { at: t, how: 'done', text: c.title });
  next = ship ? enterFor(next, ship, 'contracts', c.prize, t) : enter(next, 'contracts', c.prize, t);
  next = mark(next, c.of, DONE, 'We kept a contract: ' + c.title, t);
  for (const friend of powers[c.of].friends) next = mark(next, friend, FRIEND, 'We kept our word to ' + powers[c.of].called, t, 'friend/' + c.of);
  return tell(next, c.title + ': done. ' + Called(c.of) + (c.forPrint ? ' keeps the money, and we get the drawings.' : ' paid ' + cr(c.prize) + '.'), t, 'power/' + c.of);
}

// ── Doing it ───────────────────────────────────────────────────────────

const open = (game: Game, kind: Contract['kind'], town: TownId, goods?: GoodsId) => powersOf(game).signed.find((c) => c.kind === kind && c.town === town && c.goods === goods && c.done! < c.want);
/** Pods a port still has coming by contract. */
export const owes = (game: Game, town: TownId, goods: GoodsId) => { const c = game.powers?.signed.length ? open(game, 'supply', town, goods) : undefined; return c ? c.want - c.done! : 0; };
/** What a contract adds to a load on the day it is sold. */
export const extraFor = (game: Game, town: TownId, goods: GoodsId, pods: number) => { const c = game.powers?.signed.length ? open(game, 'supply', town, goods) : undefined; return c ? c.each * Math.min(pods, c.want - c.done!) : 0; };
export function count(game: Game, c: Contract | undefined, n: number, t: number, ship?: string): Game {
  const taken = c ? Math.min(n, c.want - c.done!) : 0;
  if (!c || taken < 1) return game;
  const now = { ...c, done: c.done! + taken };
  let next = ship ? enterFor(game, ship, 'contracts', taken * c.each, t) : enter(game, 'contracts', taken * c.each, t);
  next = withPowers(next, { signed: powersOf(next).signed.map((o) => (o.id === c.id ? now : o)) });
  return now.done >= now.want ? finish(next, now, t, ship) : next;
}
export const brought = (before: Game, town: TownId, goods: GoodsId, pods: number, t: number, ship?: string): Game => broughtTo(supplied(before, town, goods, pods), town, goods, pods, t, ship);
const broughtTo = (game: Game, town: TownId, goods: GoodsId, pods: number, t: number, ship?: string): Game =>
  (game.powers?.signed.length ? count(game, open(game, 'supply', town, goods), pods, t, ship) : game);
export const gotOff = (game: Game, town: TownId, n: number, t: number, ship?: string): Game =>
  (game.powers?.signed.length ? count(game, open(game, 'people', town), n, t, ship) : game);


/** What the captain brings in person counts like what our lines bring, once there is a company. */
export const landed = (game: Game, town: TownId, goods: GoodsId, pods: number): Game => (game.company ? brought(fed(game, town, goods, pods), town, goods, pods, game.at) : game);
