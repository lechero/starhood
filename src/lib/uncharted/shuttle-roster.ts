import { isShuttle } from './ship';
import type { Game, ShuttleTrip } from './types';

type Book = Pick<Game, 'shuttle'>;
const empty: readonly ShuttleTrip[] = [];
export const runsOf = (game: Book) => game.shuttle?.runs ?? empty;
export const flying = (game: Book, cradle: number) => runsOf(game).some((run) => run.cradle === cradle);

/** The cradle of the boat that takes the captain ashore: the Lark where there is one, or else the first Wren. */
export function shoreBoat(game: Pick<Game, 'craft'>) {
  const lark = game.craft.findIndex((c) => c.kind === 'lark');
  return lark < 0 ? game.craft.findIndex((c) => isShuttle(c.kind)) : lark;
}

/** Mining and passenger work draw on the same watch. Specialists take the
 * fastest available assignment first. Absence of a pilot ID means the watch. */
export function roster(game: Pick<Game, 'shuttle' | 'crew' | 'craft'>) {
  const runs = runsOf(game);
  const pilots = game.crew.filter((m) => m.station === 'pilot').sort((a, b) => b.skill - a.skill);
  const shuttles = game.craft.filter((c) => isShuttle(c.kind) && !c.away).length;
  const miners = game.craft.filter((c) => c.away).length;
  const seats = Math.max(0, 1 + pilots.length - miners);
  const capacity = Math.min(shuttles, seats);
  const freeCradles = game.craft.flatMap((c, i) =>
    isShuttle(c.kind) && !c.away && !flying(game, i) ? [i] : []);
  const freePilots = [...pilots, undefined].filter((mate) =>
    !runs.some((r) => r.pilot === mate?.id) && !game.craft.some((c) => c.away && c.away.pilot === mate?.id));
  // Older saves can have more than one unnamed mining crew.
  const available = freePilots.slice(0, Math.max(0, seats - runs.length));
  return {
    cradle: freeCradles[0] ?? -1, pilot: available[0], freeCradles, freePilots: available,
    capacity, seats, miners, shuttles, pilots: pilots.length,
  };
}

/** Which free craft flies a run, by her cradle, or -1. A Lark takes no pods, and where both are free she has the passengers. */
export function cradleFor(game: Pick<Game, 'shuttle' | 'crew' | 'craft'>, pods: boolean, chosen?: number) {
  const { freeCradles } = roster(game);
  const fit = freeCradles.filter((i) => (chosen === undefined || i === chosen) && !(pods && game.craft[i].kind === 'lark'));
  return (pods ? undefined : fit.find((i) => game.craft[i].kind === 'lark')) ?? fit[0] ?? -1;
}

export function pilotSkill(game: Pick<Game, 'crew' | 'short'>, id?: string) {
  const skill = game.crew.find((m) => m.id === id && m.station === 'pilot')?.skill ?? 0;
  return Math.max(0, skill - (game.short && !game.crew.some((m) => m.station === 'steward') ? 1 : 0));
}

export function pilotName(game: Pick<Game, 'crew'>, pilot?: string) {
  return game.crew.find((m) => m.id === pilot)?.name ?? 'Ship’s watch';
}
