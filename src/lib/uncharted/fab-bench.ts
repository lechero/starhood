import { seePrices } from './goods';
import { benchPace, hoursFor, metalKg, take, type ItemId } from './bench';
import { callers, captainOf } from './captains';
import { rankOf } from './company';
import { fabOf, withFab } from './fab-prints';
import type { Ask } from './fab-types';
import { book, note } from './money';
import { spoken } from './readings';
import { rememberMade } from './reputation';
import { homePort } from './shipboard';
import { DAY, did, HOUR, no, roll, townIds, type Did, type Game, type Work } from './types';
import { townOn } from './towns';

// What a captain in port asks of our bench: one part, today, because their own
// bench is what broke. It takes metal and the line for some hours, pays better
// than the metal, and they remember who stayed up for it. And the eyes that
// come off the same bench and are left over a world.

export interface Part { name: string; why: string; metal: number; hours: number; cr: number }
export const parts: readonly Part[] = [
  { name: 'Pump rotor', why: 'The coolant pump stopped, and the captain would like to leave before it is missed.', metal: 60, hours: 4, cr: 420 },
  { name: 'Valve block', why: 'It was welded twice. The third time it asked to be let go.', metal: 45, hours: 3, cr: 330 },
  { name: 'Antenna hinge', why: 'The dish points at the floor. The floor has nothing to say.', metal: 25, hours: 2, cr: 220 },
  { name: 'Winch drum', why: 'The cable went out last week and took the drum with it.', metal: 90, hours: 5, cr: 540 },
  { name: 'Injector plate', why: 'One engine in three burns on one side, and she flies in a very wide circle.', metal: 50, hours: 7, cr: 690 },
  { name: 'Airlock dog', why: 'The inner door holds. They would feel better with both.', metal: 35, hours: 2, cr: 260 },
];
/** How often somebody asks, and the days they wait for it. */
const ASKS = 0.55, WAITS = 2.5;
const here = (game: Game) => (game.inPort && game.call ? game.call.town : undefined);
const metalIs = 2.4;
export const askPays = (game: Game, part: number) => Math.round((parts[part].cr * (1 + 0.25 * rankOf(game).n) + metalIs * parts[part].metal) / 10) * 10;

/** Who asks for what at the berth we lie at, if anybody does. It follows from the day she came in, so looking twice changes nothing. */
export function askHere(game: Game): Ask | undefined {
  const town = here(game), f = fabOf(game);
  if (!town || !game.company) return;
  if (f.ask) return f.ask;
  const id = 'ask/' + town + '/' + Math.floor(game.call!.since), who = callers.filter((c) => homePort(c) === town), until = game.call!.since + WAITS * DAY;
  if (!who.length || f.asked?.includes(id) || roll(game.seed, id) >= ASKS || game.at > until - 6 * HOUR) return;
  const part = Math.floor(roll(game.seed, id, 'part') * parts.length);
  return { id, by: who[Math.floor(roll(game.seed, id, 'who') * who.length)].to, part, cr: askPays(game, part), until };
}
export const askHours = (game: Game, ask: Ask) => Math.round(parts[ask.part].hours * benchPace(game) * 10) / 10;
export function takeHold(game: Game, ask: Ask): string | undefined {
  const p = parts[ask.part];
  if (game.fab?.ask) return 'It is on the bench.';
  if (game.fab?.study) return 'The engineer has the bench in pieces.';
  if (game.bench.queue.length) return 'The bench is busy.';
  if (metalKg(game) < p.metal) return 'Needs ' + p.metal + ' kg of metal in the bunker. There is ' + Math.floor(metalKg(game)) + ' kg.';
  if (game.at + askHours(game, ask) * HOUR > ask.until) return 'They cannot wait that long.';
}
const PART = 'part';
/** Say yes. It is theirs as soon as it is done, if we are still there. */
export function takeAsk(game: Game): Did {
  const ask = askHere(game), hold = ask ? takeHold(game, ask) : 'Nobody asks for anything.';
  if (!ask || hold) return no(hold!);
  const until = game.at + askHours(game, ask) * HOUR, work: Work = { item: PART, count: 1, until };
  return did(withFab({ ...game, bench: { ...game.bench, stock: take(game.bench.stock, parts[ask.part].metal), queue: [work] } }, { ask: { ...ask, ready: until }, asked: [ask.id, ...(fabOf(game).asked ?? [])].slice(0, 8) }),
    parts[ask.part].name + ' for ' + captainOf(ask.by)!.ship.name + '. Ready in ' + spoken(until - game.at) + '.');
}
export function refuseAsk(game: Game): Did {
  const ask = askHere(game);
  return ask && !game.fab?.ask ? did(withFab(game, { asked: [ask.id, ...(fabOf(game).asked ?? [])].slice(0, 8) }), 'They will ask somebody else.') : no('Nobody asks for anything.');
}
/** It is off the bench. Whoever asked pays at the lock, and if we left without them it is metal again. */
export function partDone(game: Game): Game {
  const ask = game.fab?.ask, by = ask && captainOf(ask.by);
  const next = withFab(game, { ask: undefined });
  if (!ask || !by) return next;
  const p = parts[ask.part];
  if (here(game) !== homePort(by)) return note({ ...next, bench: { ...next.bench, stock: { ...next.bench.stock, metals: (next.bench.stock.metals ?? 0) + p.metal } } }, 'We left without ' + by.ship.name + '. The ' + p.name.toLowerCase() + ' is metal again.');
  return rememberMade(book(next, 'Trade', p.name + ' for ' + by.ship.name, ask.cr), by, p.name.toLowerCase());
}

// ── Eyes ───────────────────────────────────────────────────────────────

const worldName = (world: string) => townOn(world)?.worldName ?? world;
export function eyeHold(game: Game): string | undefined {
  const world = game.world, town = townOn(world ?? '');
  if (!game.fab?.kits?.eyes) return 'There is no eye aboard.';
  if (!game.inPort || !world || !town) return 'An eye is left over a world, from a berth there.';
  if (game.fab.eyes?.includes(world)) return 'We have one over ' + worldName(world) + ' already.';
}
export function leaveEye(game: Game): Did {
  const hold = eyeHold(game), f = fabOf(game);
  if (hold) return no(hold);
  return did(withFab(game, { eyes: [...(f.eyes ?? []), game.world!], kits: { ...f.kits, eyes: f.kits!.eyes! - 1 } }), 'It hangs over ' + worldName(game.world!) + ' and blinks once. Half the raiders will think of another lane.');
}
/** The ports an eye of ours looks down on. */
export const watched = (game: Game) => townIds.filter((id) => game.fab?.eyes?.some((w) => townOn(w)?.id === id));
/** An eye reads the board of its port every day, as if we stood in the hall. */
export const readEyes = (game: Game) => watched(game).reduce(seePrices, game);
/** "a pump seal", "an airlock dog". */
export const aPart = (part: number) => (/^[aeiou]/i.test(parts[part].name) ? 'an ' : 'a ') + parts[part].name.toLowerCase();
/** What the bench works on, and how much of it is there. A part for somebody else is a part, whatever they call it. */
export function onBench(game: Game, now = game.at): { item: string; share: number } | undefined {
  // What is done stays on the list until the game is next asked something.
  const work = game.bench.queue.find((w) => w.until > now);
  if (!work) return;
  const ask = game.fab?.ask, hours = work.item === 'part' ? (ask ? askHours(game, ask) : 4) : hoursFor(game, work.item as ItemId);
  return { item: work.item, share: Math.max(0, Math.min(1, 1 - (work.until - now) / (hours * HOUR))) };
}
