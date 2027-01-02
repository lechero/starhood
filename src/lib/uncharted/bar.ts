import { sheet } from './upgrades';
import { captainOf } from './captains';
import { siteOf, sites, trueReserve } from './claims';
import { hires, has, looking, stationNames } from './crew';
import { goodsNames, listPrice } from './goods';
import { WINDOW_DAYS, board } from './jobs';
import { swingOn, whisperHolds, whispers, whisperWords } from './market';
import { pay } from './money';
import { PATROLLED_AU, RAIDER_DAYS, abroad, meetingChance } from './raiders';
import { cr, did, no, pick, roll, dayOf, DAY, townIds, type Did, type Game, type GoodsId, type Rumour, type RumourKind, type TownId } from './types';
import { keepers, placeName, towns } from './towns';
import { answer, say } from './words';
import { talkedOf } from './far-ports';

// The bar: rumours that are true. A rumour is a fact of the game on that
// day, said by a person. It has a day it stops being true.

export const ROUND = 20;
export const DEAR_ROUND = 60;
export const ROUNDS_A_CALL = 3;
export const rumourKinds: RumourKind[] = ['price', 'job', 'claim', 'raider', 'crew'];
/** Somebody a bar names stays at their port to the end of this many days. */
const CREW_DAYS = 60;

/** Every rumour that can be told here today, each one checked against the game. */
export function rumoursAt(game: Game, town: TownId): Rumour[] {
  const day = dayOf(game.at);
  const out: Rumour[] = [];
  // A rumour is true for a window of days, and stops with it: the id carries the window, so it is told once.
  const add = (kind: RumourKind, key: string, text: string, days: number, target?: TownId) =>
    out.push({ id: [kind, town, key].join(':') + '@' + Math.floor(day / days), kind, text, town, target, heard: game.at, until: (Math.floor(day / days) + 1) * days * DAY });
  // No rumour is told the way the last one heard was, nor the way of another of its kind today.
  const lately = (kind: RumourKind) => [...out.filter((r) => r.kind === kind).map((r) => r.text).reverse(), ...game.rumours.slice(0, 1).map((r) => r.text)];
  // Prices: the best place to carry what this port sells.
  for (const goods of towns[town].sells) {
    const here = listPrice(town, goods)!;
    const best = talkedOf(game)
      .filter((t) => t !== town && towns[t].wants.includes(goods))
      .sort((a, b) => listPrice(b, goods)! - listPrice(a, goods)!)[0];
    // While something goes on at either end, the news tells of that instead.
    const quiet = (t: TownId) => [0, 1].every((n) => swingOn({ ...game, at: game.at + n * 20 * DAY }, t, goods) === 1);
    if (best && listPrice(best, goods)! > here * 1.3 && quiet(town) && quiet(best))
      add('price', goods + '>' + best, say.rumour('price', { goods: goodsNames[goods], cargo: goodsNames[goods].toLowerCase(), to: towns[best].name, here: cr(here), there: cr(listPrice(best, goods)!) }, [game.seed, town, goods, day], lately('price')), 20, best);
  }
  // What is about to happen somewhere, before the news has it. It stays true until it is over.
  for (const { key, swing } of whispers(game, town))
    out.push({ id: ['price', town, key].join(':') + '@0', kind: 'price', text: whisperWords(game, swing, swing.goods.map((g) => goodsNames[g].toLowerCase())), town, target: swing.town, heard: game.at, until: swing.until });
  // Jobs: what the board at another port holds today.
  for (const other of talkedOf(game).filter((t) => t !== town)) {
    const offer = board(game, other).sort((a, b) => b.pay - a.pay)[0];
    if (offer) add('job', offer.id, say.rumour('job', { town: towns[other].name, job: offer.title, pay: cr(offer.pay) }, [game.seed, town, offer.id, day], lately('job')), WINDOW_DAYS, other);
  }
  // Claims: a site whose ground is better than its paper.
  for (const s of sites.filter((x) => !game.deeds.some((d) => d.site === x.id)))
    if (trueReserve(game, s) > s.reserve[1]) add('claim', s.id, say.rumour('claim', { site: s.name }, [game.seed, town, s.id, day], lately('claim')), 60);
  // Raiders: who has been seen, and that the lane inside Mars is clean.
  const seen = abroad(game, day);
  add('raider', seen.name, say.rumour('raider', { raider: seen.name, line: PATROLLED_AU }, [game.seed, town, seen.name, day], lately('raider')), RAIDER_DAYS);
  // Crew: somebody looking for a berth at another port.
  for (const p of hires.filter((x) => x.town !== town && !has(game, x.id)))
    if (roll(game.seed, 'crew-rumour', p.id, Math.floor(day / CREW_DAYS)) < 0.35)
      add('crew', p.id, say.rumour('crew', { name: p.name, town: towns[p.town].name, desk: stationNames[p.station], wage: cr(p.wage), was: p.was }, [game.seed, town, p.id, day], lately('crew')), CREW_DAYS, p.town);
  return out;
}

/** An open introduction still sets a real price even after other reports arrive. */
export function addRumour(game: Game, rumour: Rumour) {
  const live = [rumour, ...game.rumours.filter((r) => r.until > game.at)];
  if (live.length > 30) {
    const oldest = live.findLastIndex((r) => !r.premium);
    if (oldest > 0) live.splice(oldest, 1);
  }
  return live;
}

export const heard = (game: Game, id: string) => game.rumours.some((r) => r.id === id);
/** What the barkeeper still has to tell: never one you have heard. */
export const fresh = (game: Game, town: TownId, kind?: RumourKind) =>
  rumoursAt(game, town).filter((r) => !heard(game, r.id) && (!kind || r.kind === kind));

/** Buy a round and hear one rumour. A dear round picks the kind. */
export function round(game: Game, kind?: RumourKind): Did {
  const call = game.call;
  if (!call) return no('She is not in port.');
  const who = keepers[towns[call.town].keepers.bar!].name;
  if (call.rounds >= ROUNDS_A_CALL) return no(answer(game, call.town, 'bar', 'enough', who + ' has told you three things today. Come back next call.'));
  const list = fresh(game, call.town, kind);
  if (!list.length) return no(answer(game, call.town, 'bar', 'nothing', kind ? 'Nothing of that kind to tell today. No charge.' : placeName(towns[call.town], 'bar') + ' has nothing new to tell. No charge.'));
  const cost = kind ? DEAR_ROUND : ROUND;
  const paid = pay(game, 'Bar', say.booking('round', { town: towns[call.town].name }), cost);
  if ('no' in paid) return no(answer(game, call.town, 'bar', 'short', paid.no));
  const rumour = pick(list, game.seed, 'round', call.town, call.since, call.rounds);
  return did(
    {
      ...paid.game,
      call: { ...call, rounds: call.rounds + 1 },
      rumours: addRumour(game, rumour),
    },
    answer(game, call.town, 'bar', 'round', rumour.text),
  );
}
/** Whether a rumour is still true on this day: for the test that checks every one. */
export function holdsTrue(game: Game, rumour: Rumour) {
  if (rumour.until <= game.at) return false;
  // A captain reports an observed price. Keep that dated lead for this
  // posting period even when the player has since filled the other order.
  if (rumour.lead) return !!rumour.source && captainOf(rumour.id.split(':')[1])?.ship.name === rumour.source;
  const [kind, town, rest] = rumour.id.split(':') as [RumourKind, TownId, string];
  const key = rest.split('@')[0];
  if (kind === 'price' && key.startsWith('swing/')) return whisperHolds(game, key);
  if (kind === 'price') {
    const [goods, to] = key.split('>') as [GoodsId, TownId];
    return listPrice(to, goods)! > listPrice(town, goods)! * 1.3;
  }
  if (kind === 'claim') return trueReserve(game, siteOf(key)!) > siteOf(key)!.reserve[1];
  // Somebody a bar named is at their port for as long as the rumour runs: `looking` keeps them there.
  if (kind === 'crew') return hires.some((p) => p.id === key && !has(game, p.id) && looking({ ...game, rumours: [rumour] }, p.town).some((x) => x.id === key));
  // A posting is on that board today, and nobody has taken it.
  if (kind === 'job') return townIds.some((t) => board(game, t).some((o) => o.id === key));
  // She is the one working the lane, and a full hold does draw her.
  const full: Game = { ...game, hold: [{ goods: 'machinery', pods: sheet(game).pods }] };
  return abroad(game, dayOf(game.at)).name === key && meetingChance(full) > meetingChance({ ...game, hold: [], cabins: [] });
}
