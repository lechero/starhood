import { siteOf } from './claims';
import { weekOfContracts } from './powers-contracts';
import { dug, powersOf, quarrelAt, quarrelSay, ringStage, settled, weigh, withPowers } from './powers-standing';
import { tell } from './company-books';
import { BOOKS, firstRivals, weekOfRivals } from './rivals';
import { DAY, type Game } from './types';

// The week of the powers, in the clock of the company: first what they make of
// us, then the contracts, and every fourth week the books of the others. A
// forecast leaves it all as it is today.

export function powersWeek(game: Game, t: number, dry = false): Game {
  if (dry || !game.company) return game;
  let next = rigs(weigh(game.powers ? game : history(game, t), t), t);
  if (!next.powers!.rivals.length) next = withPowers(next, { rivals: firstRivals(next, t) });
  else if (Math.round(t / DAY / 7) % (BOOKS / 7) === 0) next = weekOfRivals(next, t);
  next = weekOfContracts(next, t);
  const quarrel = quarrelAt(next, t);
  if (quarrel && !quarrelAt(next, t - 7 * DAY)) next = tell(next, quarrelSay(quarrel) + ' Both pay half as much again for two months, and both watch whom we sign with.', t, 'power/' + quarrel.a);
  return next;
}
/** A rig that went up this week, on somebody’s ground. */
const rigs = (game: Game, t: number): Game => game.deeds.reduce((next, d) => (d.outpost && d.outpost.ready <= t && d.outpost.ready > t - 7 * DAY && !powersOf(next).marks.some((m) => m.key === 'dug/' + d.site) ? dug(next, siteOf(d.site), t) : next), game);
/** A base of ours is a town now. */
export const tookRoot = (site: string, name: string, game: Game, t: number): Game => settled(game, siteOf(site), name, t);
/** What a company that was there before this was reckoned has done already. */
function history(game: Game, t: number): Game {
  let next = withPowers(game, {});
  for (let i = 0; i < (game.ring?.stage ?? 0); i++) next = ringStage(next, t);
  for (const deed of game.deeds) if (deed.outpost) next = dug(next, siteOf(deed.site), t);
  return next;
}
