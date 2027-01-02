import type { GameFacts } from '../flight/deck-profile';
import { lineOf, putLine, tell } from './company-books';
import type { Convoy, ConvoyRaid } from './company-types';
import { convoyRisk } from './lines';
import { note } from './money';
import type { HullId, UseId } from './old-hulls';
import { ownerAt } from './owners';
import { nameOf } from './powers';
import { called, cargoWorth, convoyById, convoysOf, crowd, drawRaid, guardOn, lure, patrolOn, putConvoy, robbedOne, shipsIn } from './tanker-convoy';
import { towns } from './towns';
import { DAY, did, no, townIds, type Did, type Game, type TownId } from './types';

// our own ship in front of a convoy of our own. They lie at the same port, they
// wait for her burn, and they fly her course beside her. From there on
// whoever wants them has to ask her first: a raider on her trail is a raider
// on theirs, and what she answers decides what becomes of them.

/** How long they wait for her before they go by themselves. */
export const WAITS = 14;
const asPort = (place?: string): TownId | undefined => (place && (townIds as readonly string[]).includes(place) ? (place as TownId) : undefined);
/** The convoy she is to lead, or leads. */
export const ledBy = (game: Pick<Game, 'company'>) => convoysOf(game).find((c) => c.ours);
/** The same, once they are under way together. */
export const leading = (game: Pick<Game, 'company'>) => convoysOf(game).find((c) => c.ours?.arrival !== undefined);
/** Our convoys that lie at this port, ready to go to another one. */
export const convoysHere = (game: Game, town: TownId) => convoysOf(game).filter((c) => c.formed && c.lane?.from === town && asPort(c.lane.to) && (c.lane.left > game.at || !!c.ours) && c.ours?.arrival === undefined);
export function takeHold(game: Game, convoy: Convoy): string | undefined {
  const lane = convoy.lane, other = ledBy(game);
  if (!game.inPort || !lane || game.call?.town !== lane.from) return 'She has to lie at the same port as they do.';
  if (!asPort(lane.to)) return 'They are bound for a base, and there is no berth for ' + game.name + '.';
  if (towns[asPort(lane.from)!].world === towns[asPort(lane.to)!].world) return 'They only go round the corner. Nobody is led there.';
  if (lane.left <= game.at) return 'They have cast off already.';
  if (other && other.id !== convoy.id) return 'She leads ' + other.name + ' already.';
  if (game.convoy) return 'She has a place in another convoy. Withdraw from that first.';
}
export function takeLead(game: Game, id: string): Did {
  const convoy = convoyById(game, id), hold = convoy ? takeHold(game, convoy) : 'There is no such convoy.';
  if (!convoy || hold) return no(hold!);
  const to = towns[asPort(convoy.lane!.to)!].name;
  return did(putConvoy(game, { ...convoy, ours: { until: game.at + WAITS * DAY }, raid: undefined }), called(convoy) + ' waits for us. Set a course for ' + to + ', and they burn when we do.');
}
/** They go by themselves after all. */
export function giveUpLead(game: Game, id: string): Did {
  const convoy = convoyById(game, id);
  if (!convoy?.ours || convoy.ours.arrival !== undefined) return no('We do not lead them.');
  return did(alone(game, convoy, game.at), called(convoy) + ' goes by herself.');
}
/** From here on nobody is in front of them but their own. */
function alone(game: Game, convoy: Convoy, t: number): Game {
  const lane = convoy.lane, free: Convoy = { ...convoy, ours: undefined };
  if (!lane) return putConvoy(game, free);
  const left = Math.max(lane.left, t), share = (lane.due - left) / Math.max(DAY, lane.due - lane.left);
  return putConvoy(game, drawRaid(game, free, convoyRisk(game, free, lane.from, lane.to, t) * Math.max(0, share), left, lane.due));
}
/** Move the hour they cast off, and the hour they are there. */
function shift(game: Game, convoy: Convoy, left: number, due: number): Game {
  let next = game;
  for (const ship of shipsIn(game, convoy)) next = putLine(next, { ...lineOf(next, ship.id)!, left, due });
  return putConvoy(next, { ...convoy, lane: { ...convoy.lane!, left, due } });
}
/** Once a day, while they wait for her. */
export function waitDay(game: Game, t: number): Game {
  const convoy = ledBy(game), lane = convoy?.lane;
  if (!convoy || !lane || convoy.ours!.arrival !== undefined) return game;
  if (t >= convoy.ours!.until) return tell(alone(game, convoy, t), called(convoy) + ' could not wait any longer, and went by herself.', t, 'convoy/' + convoy.id);
  return lane.left > t + DAY ? game : shift(game, convoy, t + DAY + 1, lane.due + t + DAY + 1 - lane.left);
}
/** They keep up with her, and no better than this share of their own time. */
const KEEPS_UP = 0.8;
/** On the live clock: she burns and they burn, she turns away and they fly on. */
export function trackLead(game: Game, facts: GameFacts): Game {
  const convoy = ledBy(game), lane = convoy?.lane;
  if (!convoy || !lane) return game;
  const from = towns[asPort(lane.from)!], to = towns[asPort(lane.to)!], flight = facts.withShip ? undefined : facts.transfer, { arrival } = convoy.ours!;
  const same = flight && flight.origin === from.world && flight.target === to.world;
  if (arrival === undefined) {
    if (!same || facts.phase === 'arrived' || facts.phase === 'parked') return game;
    const takes = lane.due - lane.left, due = Math.max(flight.arrival, flight.start + KEEPS_UP * takes), names = shipsIn(game, convoy).map((s) => s.name);
    const next = shift(game, { ...convoy, ours: { ...convoy.ours!, arrival: flight.arrival } }, flight.start, due);
    return note(next, names.slice(0, -1).join(', ') + ' and ' + names.at(-1) + ' burned with us. We lead ' + convoy.name + ' to ' + to.name + '.', 'Pip');
  }
  if (facts.phase === 'arrived' && facts.world === to.world) {
    const safe = putConvoy(game, { ...convoy, ours: undefined, raid: undefined });
    return note(safe, 'We brought ' + convoy.name + ' to ' + to.name + '.', 'Pip');
  }
  if (!same || flight.arrival !== arrival || facts.phase === 'parked') return note(alone(game, convoy, game.at), 'We left ' + convoy.name + '. They fly on without us.', 'Pip');
  return game;
}

// ── A raider on her trail ──────────────────────────────────────────────

/** How many times as likely a meeting is with them beside her. */
export function ledLure(game: Game) {
  const convoy = ledBy(game);
  return convoy ? lure(convoy.ships.flatMap((id) => lineOf(game, id)?.cargo ?? [])) * crowd(shipsIn(game, convoy).length + 1) : 1;
}
/** What raiders ask on top, for leaving them alone as well. */
export const ledToll = (game: Game) => { const convoy = leading(game); return convoy ? Math.round((0.05 * cargoWorth(game, convoy)) / 10) * 10 : 0; };
/** The meeting is over. Kept off, they fly on whole. Otherwise the raiders turn to the slowest of them. */
export function ledAfter(game: Game, id: string, held: boolean): Game {
  const convoy = leading(game);
  if (!convoy) return game;
  if (held) return putConvoy(game, { ...convoy, held: convoy.held + 1 });
  const { game: next, lost, ship } = robbedOne(game, convoy, { id } as ConvoyRaid, game.at);
  const after = putConvoy(next, { ...convoyById(next, convoy.id)!, lost: convoy.lost + lost });
  return lost ? note(after, 'They turned to ' + ship!.name + ', and took ' + lost + ' pods off her.', 'Pip') : after;
}
export const ledWord = (game: Game) => { const convoy = leading(game); return convoy ? called(convoy) + ' is behind us with ' + shipsIn(game, convoy).length + ' ships. If we only get away ourselves, they turn to them.' : undefined; };

/** Who flies beside them, and so beside her. */
export function ledCover(game: Game) {
  const convoy = leading(game), lane = convoy?.lane, guard = lane && guardOn(game, convoy, lane.from, lane.to);
  if (!guard) return;
  const power = guard === 'patrol' ? patrolOn(game, [lane.from, lane.to]) : undefined, name = power ? 'The patrol of ' + nameOf(power) : 'Our hired cutter';
  return { captain: shipsIn(game, convoy)[0].name, lead: name, wing: name, faction: ownerAt(asPort(lane.to)!).name };
}

/** The convoy beside her as the view draws it. */
export interface LedHull { name: string; hull: HullId; use?: UseId }
export function ledHulls(game: Game) {
  const convoy = leading(game), hulls = convoy ? shipsIn(game, convoy).map((s): LedHull => ({ name: s.name, hull: s.hull, use: s.use })) : [];
  return hulls.length ? { lead: hulls[0].name, wing: hulls.at(-1)!.name, ours: hulls, guard: ledCover(game)?.lead } : undefined;
}
