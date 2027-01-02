import { benchPace } from './bench';
import { OWN_HULL } from './company';
import { enter, tell } from './company-books';
import { knows } from './fab-pieces';
import { printIds, type Fab, type PrintId } from './fab-types';
import { goodsNames, ownPods, unstow } from './goods';
import type { OwnerId } from './owners';
import { buysAt, Called, powers } from './powers';
import { mark, standingWith, tierFrom } from './powers-standing';
import { spoken } from './readings';
import { hasRoom } from './rooms';
import { cr, DAY, did, no, type Did, type Game, type GoodsId } from './types';

// Drawings of things we can learn to make. There are five, and each of them
// opens one thing. Every one can be had in three ways that cost something
// else: money of the company, the favour of whoever owns it, or weeks in which
// the engineer has one of them in pieces on the bench and the bench makes
// nothing. A few orders pay with one.

export interface Print {
  id: PrintId;
  name: string;
  /** Who owns the drawings, and what they ask. */
  of: OwnerId;
  price: number;
  /** Days the engineer needs with one in pieces. */
  days: number;
  /** What we have to own for that, and whether we do. Pods of it do not come back together. */
  part: string;
  owns: (game: Game) => boolean;
  eats?: [GoodsId, number];
  /** What it opens. */
  opens: string;
  where: string;
}
export const prints: Record<PrintId, Print> = {
  crates: { id: 'crates', name: 'Rig in crates', of: 'occator', price: 6_000, days: 12, part: 'a rig of ours that stands', owns: (g) => g.deeds.some((d) => d.outpost && d.outpost.ready <= g.at),
    opens: 'A whole rig from the bench, for metal and a little stone. It stands in four hours. A base with a workshop sends one to any claim of ours, by radio.', where: 'On the bench, and with every claim that has no rig.' },
  eyes: { id: 'eyes', name: 'Watch eye', of: 'meridian', price: 9_000, days: 16, part: 'a beacon or a watch room of ours', owns: (g) => g.deeds.some((d) => !!d.outpost?.works.includes('beacon') || hasRoom(d, 'watch')),
    opens: 'A small eye to leave over a world. Raiders come half as often to our ships on any lane that ends there, and its prices reach us every week.', where: 'On the bench. Leave it from there, at any world past Mars.' },
  boat: { id: 'boat', name: 'A boat of our own', of: 'selene', price: 4_000, days: 8, part: 'a Wren in a cradle', owns: (g) => g.craft.some((c) => c.kind === 'wren' && !c.away),
    opens: 'A Wren from our own bench, with the drill pack fitted. No yard needed.', where: 'On the bench.' },
  light: { id: 'light', name: 'Light frames', of: 'mars-commonwealth', price: 28_000, days: 40, part: 'a ship off our own slip', owns: (g) => (g.oldShips ?? []).some((s) => s.id.startsWith(OWN_HULL)),
    opens: 'Hulls in titanium on our slips. Such a ship is a tenth faster, holds a little more and burns a fifth less.', where: 'On the page of a base with a slip.' },
  chips: { id: 'chips', name: 'Chip masks', of: 'earth-accord', price: 40_000, days: 60, part: '6 pods of electronics of our own aboard', owns: (g) => ownPods(g, 'electronics') >= 6, eats: ['electronics', 6],
    opens: 'The chip works: silicon and plastics into electronics, in a base of ours.', where: 'Among the bays of a base.' },
};
export const printList = printIds.map((id) => prints[id]);
export const fabOf = (game: Pick<Game, 'fab'>): Fab => game.fab ?? { prints: [] };
export const withFab = (game: Game, change: Partial<Fab>): Game => ({ ...game, fab: { ...fabOf(game), ...change } });
/** Drawings that reach us, however they do. */
export function learn(game: Game, id: PrintId, how: string, t = game.at): Game {
  if (knows(game, id)) return game;
  return tell(withFab(game, { prints: [...fabOf(game).prints, id] }), prints[id].name + ': we have the drawings. ' + how, t, 'print/' + id);
}
/** The standing it costs to be given them, and the standing it takes to ask. */
export const FAVOUR = 12;
const knownHere = (game: Game, of: OwnerId) => buysAt(of).some((town) => game.tally.visited.includes(town));

export function buyHold(game: Game, id: PrintId): string | undefined {
  const p = prints[id];
  if (knows(game, id)) return 'We have them.';
  if (!game.company) return 'They sell to a company.';
  if (!knownHere(game, p.of)) return 'We have never been to a port of ' + powers[p.of].called + '.';
  if (game.company.account < p.price) return 'The account is ' + cr(p.price - game.company.account) + ' short.';
}
export function buyPrint(game: Game, id: PrintId): Did {
  const hold = buyHold(game, id), p = prints[id];
  return hold ? no(hold) : did(learn(enter(game, 'yard', -p.price), id, Called(p.of) + ' sold them to us for ' + cr(p.price) + '.'), p.name + '. ' + p.where);
}
export function askHold(game: Game, id: PrintId): string | undefined {
  const p = prints[id], now = standingWith(game, p.of);
  if (knows(game, id)) return 'We have them.';
  if (!game.company) return 'They give nothing to a stranger.';
  if (!knownHere(game, p.of)) return 'We have never been to a port of ' + powers[p.of].called + '.';
  if (now < tierFrom.Trusted) return 'They give it to those they trust. That takes a standing of ' + tierFrom.Trusted + ', and ours is ' + now + '.';
}
/** Ask for them as a favour. A favour is spent when it is done. */
export function askPrint(game: Game, id: PrintId): Did {
  const hold = askHold(game, id), p = prints[id];
  if (hold) return no(hold);
  return did(learn(mark(game, p.of, -FAVOUR, 'They gave us drawings', game.at), id, Called(p.of) + ' gave them to us.'), p.name + '. ' + p.where);
}
export const studyDays = (game: Game, id: PrintId) => Math.max(1, Math.round(prints[id].days * benchPace(game)));
export function studyHold(game: Game, id: PrintId): string | undefined {
  const p = prints[id], now = game.fab?.study;
  if (knows(game, id)) return 'We have them.';
  if (!game.company) return 'The engineer has enough to do. First comes a company.';
  if (!game.crew.some((m) => m.station === 'engineer')) return 'It takes an engineer.';
  if (now) return 'There is something in pieces on the bench already.';
  if (game.bench.queue.length) return 'The bench has to be empty.';
  if (!p.owns(game)) return 'It takes ' + p.part + ' to look at.';
}
/** The engineer takes one apart. The bench makes nothing until it is together again. */
export function studyPrint(game: Game, id: PrintId): Did {
  const hold = studyHold(game, id), p = prints[id];
  if (hold) return no(hold);
  const until = game.at + studyDays(game, id) * DAY, paid = p.eats ? { ...game, hold: unstow(game.hold, ...p.eats) } : game;
  return did(withFab(paid, { study: { print: id, until } }), 'It lies on the bench in pieces. The drawings are done in ' + spoken(until - game.at) + '.' + (p.eats ? ' The ' + goodsNames[p.eats[0]].toLowerCase() + ' will not go back together.' : ''));
}
export function stopStudy(game: Game): Did {
  return game.fab?.study ? did(withFab(game, { study: undefined }), 'Put back together, more or less. We learned nothing.') : no('Nothing lies on the bench.');
}
/** Whether the engineer is done, once the clock is there. */
export function studied(game: Game): Game {
  const s = game.fab?.study;
  return s && s.until <= game.at ? learn(withFab(game, { study: undefined }), s.print, 'Our engineer worked them out.', s.until) : game;
}
