import { lineHold, opensStores, startLine } from './company';
import { lineOf, putLine, tell } from './company-books';
import type { Convoy, Guard, Standing, Stop } from './company-types';
import { convoyRisk, freeShips, hauls, leaveConvoy, legRisk, placeName, sail, shipOf } from './lines';
import { nameOf } from './powers';
import { CONVOY_MOST, convoyById, convoyOf, convoysOf, guards, patrolOn, putConvoy, shipsIn, withConvoys } from './tanker-convoy';
import { did, no, type Did, type Game } from './types';

// What we tell a convoy: who flies in it, who flies beside it, and what it is
// to do when somebody comes alongside and we cannot be asked.

const names = ['the Milk Run', 'the Long Hose', 'Slow and Certain', 'the Washing Line', 'Cold Comfort', 'Wet Cargo', 'the Bucket Chain', 'Good Company', 'the Night Soup', 'Three Sheets', 'the Queue', 'Plain Sailing'];
const freeName = (game: Game) => { const used = new Set(convoysOf(game).map((c) => c.name)); return names.find((n) => !used.has(n)) ?? 'Convoy ' + (convoysOf(game).length + 1); };

/** Ships that could fly with a line: those with a line of their own, and those that are hired out. */
export const couldJoin = (game: Game, lead: string) => [
  ...(game.company?.lines ?? []).flatMap((l) => { const ship = shipOf(game, l.ship); return ship && l.ship !== lead && hauls(ship) && !convoyOf(game, l.ship) ? [ship] : []; }),
  ...freeShips(game).filter((s) => hauls(s) && !lineHold(game, s.id)),
];
export function joinHold(game: Game, lead: string, id: string): string | undefined {
  const line = lineOf(game, lead), ship = shipOf(game, id), convoy = convoyOf(game, lead);
  if (!line) return 'The ship in front needs a line first.';
  if (!ship || id === lead) return 'She is the one in front.';
  if (!hauls(ship) || !hauls(shipOf(game, lead)!)) return 'A liner keeps to her timetable, and her passengers to their cabins.';
  if (convoyOf(game, id)) return ship.name + ' flies in a convoy already.';
  if ((convoy?.ships.length ?? 1) >= CONVOY_MOST) return 'Six ships are as many as one captain can count in the dark.';
  return lineOf(game, id) ? undefined : lineHold(game, id);
}
/** A ship gives up her own loop for that of the convoy. She finishes the leg she is on first. */
function takes(game: Game, id: string, stops: Stop[]): Game {
  const line = lineOf(game, id);
  if (!line) { const begun = startLine(game, id, stops); return 'no' in begun ? game : begun.game; }
  const next = opensStores(putLine(game, { ...line, stops, next: stops.findIndex((s) => s.at === line.to), escort: undefined, rest: undefined, muster: undefined }), stops);
  return line.laid ? sail(next, id, line.to, game.at, 0) : next;
}
/** Put a ship into the convoy of another one. Where there is none yet, the two of them are one from now on. */
export function joinTheConvoy(game: Game, lead: string, id: string): Did {
  const hold = joinHold(game, lead, id);
  if (hold) return no(hold);
  const line = lineOf(game, lead)!, old = convoyOf(game, lead);
  const convoy: Convoy = old ? { ...old, ships: [...old.ships, id], formed: undefined } : { id: 'c' + Math.round(game.at) + '/' + lead, name: freeName(game), ships: [lead, id], guard: line.escort ? 'cutter' : undefined, standing: 'run', since: game.at, legs: 0, held: 0, lost: 0 };
  let next = old ? putConvoy(game, convoy) : withConvoys(game, [...convoysOf(game), convoy]);
  if (!old) next = takes(next, lead, line.stops);
  next = takes(next, id, line.stops);
  const first = line.stops.find((s) => s.at !== 'best')!;
  const text = shipOf(game, id)!.name + (old ? ' flies with ' + old.name + ' now.' : ' and ' + shipOf(game, lead)!.name + ' are a convoy: ' + convoy.name + '.') + ' They gather at ' + placeName(game, first.at) + '.';
  return did(tell(next, text, game.at, 'convoy/' + convoy.id), text);
}
/** She flies the same loop by herself from now on. */
export function leaveTheConvoy(game: Game, id: string): Did {
  const convoy = convoyOf(game, id);
  if (!convoy) return no('She flies in no convoy.');
  if (convoy.raid?.asked) return no('Somebody is alongside. They want an answer first.');
  const next = leaveConvoy(game, id), left = convoyById(next, convoy.id);
  return did(next, left ? shipOf(game, id)!.name + ' flies by herself again.' : convoy.name[0].toUpperCase() + convoy.name.slice(1) + ' is no more. Each of them flies by herself.');
}
const change = (game: Game, id: string, to: Partial<Convoy>, say: string): Did => { const convoy = convoyById(game, id); return convoy ? did(putConvoy(game, { ...convoy, ...to }), say) : no('There is no such convoy.'); };
/** Why nobody of that kind comes along, or nothing. */
export function guardHold(game: Game, convoy: Convoy, guard: Guard | undefined): string | undefined {
  const line = lineOf(game, convoy.ships[0]);
  if (guard === 'patrol' && line && !patrolOn(game, line.stops.map((s) => s.at))) return 'No power with a port on this loop trusts us enough to send one.';
}
export function guardConvoy(game: Game, id: string, guard: Guard | undefined): Did {
  const convoy = convoyById(game, id), hold = convoy && guardHold(game, convoy, guard);
  if (!convoy) return no('There is no such convoy.');
  if (hold) return no(hold);
  const who = guard === 'patrol' ? patrolOn(game, lineOf(game, convoy.ships[0])!.stops.map((s) => s.at)) : undefined;
  return change(game, id, { guard }, guard === 'cutter' ? 'A cutter joins them, for ' + guards.cutter.day + ' cr a day.' : who ? nameOf(who) + ' sends a patrol along, as far as its own ports.' : 'They fly alone.');
}
const orders: Record<Standing, string> = { pay: 'They pay, if the account has it, and run if it has not.', run: 'They run, and the slowest hopes for the best.', fight: 'They fight.' };
export const standingOrder = (game: Game, id: string, standing: Standing): Did => change(game, id, { standing }, orders[standing]);
export const trustConvoy = (game: Game, id: string, trust: boolean): Did => change(game, id, { trust: trust || undefined }, trust ? 'Her captain decides, and tells us later.' : 'They ask us first, for three days.');
/** Another one flies in front: her bill has the cutter on it, and the convoy takes her papers. */
export function leadConvoy(game: Game, id: string, ship: string): Did {
  const convoy = convoyById(game, id);
  return convoy?.ships.includes(ship) ? change(game, id, { ships: [ship, ...convoy.ships.filter((s) => s !== ship)] }, shipOf(game, ship)?.name + ' flies in front.') : no('She is not one of them.');
}
export const nameConvoy = (game: Game, id: string, name: string): Did => (name.trim() ? change(game, id, { name: name.trim().replace(/\s+/g, ' ').slice(0, 24) }, 'That is what they are called from today.') : no('It needs a name.'));

/** The chance of raiders on the worst leg of a loop, for a convoy or for one ship. */
export function worstLeg(game: Game, id: string): { from: string; to: string; risk: number } | undefined {
  const line = lineOf(game, id), convoy = convoyOf(game, id);
  if (!line) return;
  const legs = line.stops.map((s, i) => [s.at, line.stops[(i + 1) % line.stops.length].at]).filter(([a, b]) => a !== 'best' && b !== 'best');
  return legs.map(([from, to]) => ({ from, to, risk: convoy ? convoyRisk(game, convoy, from, to) : legRisk(game, line, from, to) })).sort((a, b) => b.risk - a.risk)[0];
}
/** Where they are, in a sentence. */
export function convoyWhere(game: Game, convoy: Convoy) {
  const ships = shipsIn(game, convoy), lead = ships[0] && lineOf(game, ships[0].id);
  if (!lead) return '';
  if (!convoy.formed) {
    const there = ships.filter((s) => lineOf(game, s.id)!.muster).length, place = placeName(game, lead.stops.find((s) => s.at !== 'best')!.at);
    return there ? there + ' of ' + ships.length + ' are at ' + place + '. They cast off when the last one is there.' : 'They gather at ' + place + '.';
  }
  return game.at < lead.left ? 'Loading at ' + placeName(game, lead.from) + ', bound for ' + placeName(game, lead.to) + '.' : 'On the way from ' + placeName(game, lead.from) + ' to ' + placeName(game, lead.to) + '.';
}
