import { siteOf, sites, trueReserve } from './claims';
import { hires, has } from './crew';
import { goodsNames, listPrice } from './goods';
import { board } from './jobs';
import { pay } from './money';
import { raiders } from './raiders';
import { cr, did, no, pick, roll, dayOf, DAY, townIds, type Did, type Game, type GoodsId, type Rumour, type RumourKind, type TownId } from './types';
import { keepers, placeName, towns } from './towns';

// The bar: rumours that are true. A rumour is a fact of the game on that
// day, said by a person. It has a day it stops being true.

export const ROUND = 20;
export const DEAR_ROUND = 60;
export const ROUNDS_A_CALL = 3;
export const rumourKinds: RumourKind[] = ['price', 'job', 'claim', 'raider', 'crew'];

/** Every rumour that can be told here today, each one checked against the game. */
export function rumoursAt(game: Game, town: TownId): Rumour[] {
  const day = dayOf(game.at);
  const out: Rumour[] = [];
  const add = (kind: RumourKind, key: string, text: string, days: number) =>
    out.push({ id: [kind, town, key].join(':'), kind, text, town, heard: game.at, until: game.at + days * DAY });
  // Prices: the best place to carry what this port sells.
  for (const goods of towns[town].sells) {
    const here = listPrice(town, goods)!;
    const best = townIds
      .filter((t) => t !== town && towns[t].wants.includes(goods))
      .sort((a, b) => listPrice(b, goods)! - listPrice(a, goods)!)[0];
    if (best && listPrice(best, goods)! > here * 1.3)
      add('price', goods + '>' + best, pick(pricePatterns, town, goods, day)(goodsNames[goods], towns[best].name, here, listPrice(best, goods)!), 20);
  }
  // Jobs: what the board at another port holds today.
  for (const other of townIds.filter((t) => t !== town)) {
    const offer = board(game, other).sort((a, b) => b.pay - a.pay)[0];
    if (offer) add('job', offer.id, towns[other].name + ' has a posting: ' + offer.title.toLowerCase() + ', ' + cr(offer.pay) + '.', 3);
  }
  // Claims: a site whose ground is better than its paper.
  for (const s of sites.filter((x) => !game.deeds.some((d) => d.site === x.id)))
    if (trueReserve(game, s) > s.reserve[1]) add('claim', s.id, s.name + ' is better than its paper. Whoever surveyed it was in a hurry.', 60);
  // Raiders: who has been seen, and that the lane inside Mars is clean.
  const seen = pick(raiders, game.seed, 'seen', Math.floor(day / 8));
  add('raider', seen.name + Math.floor(day / 8), seen.name + ' works the lane past Mars. A full hold draws her, an empty one does not.', 8);
  // Crew: somebody looking for a berth at another port.
  for (const p of hires.filter((x) => x.town !== town && !has(game, x.id)))
    if (roll(game.seed, 'crew-rumour', p.id, Math.floor(day / 10)) < 0.35)
      add('crew', p.id, p.name + ', ' + p.was.toLowerCase().replace(/\.$/, '') + ', is looking for a berth at ' + towns[p.town].name + '.', 30);
  return out;
}
const pricePatterns: ((goods: string, to: string, here: number, there: number) => string)[] = [
  (g, to, here, there) => g + ' is short at ' + to + ': ' + there + ' cr a pod there, ' + here + ' here.',
  (g, to, _h, there) => to + ' is paying ' + there + ' cr a pod for ' + g.toLowerCase() + '. It will not last.',
  (g, to, here, there) => 'Buy ' + g.toLowerCase() + ' here at ' + here + ' and carry it to ' + to + '. They give ' + there + '.',
];

export const heard = (game: Game, id: string) => game.rumours.some((r) => r.id === id);
/** What the barkeeper still has to tell: never one you have heard. */
export const fresh = (game: Game, town: TownId, kind?: RumourKind) =>
  rumoursAt(game, town).filter((r) => !heard(game, r.id) && (!kind || r.kind === kind));

/** Buy a round and hear one rumour. A dear round picks the kind. */
export function round(game: Game, kind?: RumourKind): Did {
  const call = game.call;
  if (!call) return no('She is not in port.');
  const who = keepers[towns[call.town].keepers.bar!].name;
  if (call.rounds >= ROUNDS_A_CALL) return no(who + ' has told you three things today. Come back next call.');
  const list = fresh(game, call.town, kind);
  if (!list.length) return no(kind ? 'Nothing of that kind to tell today. No charge.' : placeName(towns[call.town], 'bar') + ' has nothing new to tell. No charge.');
  const cost = kind ? DEAR_ROUND : ROUND;
  const paid = pay(game, 'Bar', 'A round at ' + towns[call.town].name, cost);
  if ('no' in paid) return paid;
  const rumour = pick(list, game.seed, 'round', call.town, call.since, call.rounds);
  return did(
    {
      ...paid.game,
      call: { ...call, rounds: call.rounds + 1 },
      rumours: [rumour, ...game.rumours.filter((r) => r.until > game.at)].slice(0, 30),
    },
    rumour.text,
  );
}
/** Whether a rumour is still true on this day: for the test that checks every one. */
export function holdsTrue(game: Game, rumour: Rumour) {
  if (rumour.until < game.at) return false;
  const [kind, town, key] = rumour.id.split(':') as [RumourKind, TownId, string];
  if (kind === 'price') {
    const [goods, to] = key.split('>') as [GoodsId, TownId];
    return listPrice(to, goods)! > listPrice(town, goods)! * 1.3;
  }
  if (kind === 'claim') return trueReserve(game, siteOf(key)!) > siteOf(key)!.reserve[1];
  if (kind === 'crew') return hires.some((p) => p.id === key && !has(game, p.id));
  if (kind === 'job') return townIds.some((t) => board({ ...game, at: rumour.heard }, t).some((o) => o.id === key));
  return raiders.some((r) => key.startsWith(r.name));
}
