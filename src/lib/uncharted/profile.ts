import type { DeckGame, DeckProfile, PlayerShip } from '../flight/deck-profile';
import { START_FUEL_KG, courseHold, courseWarning, massOf, tick } from './game';
import { note } from './money';
import { openGame, readGame } from './save';
import { magpie } from './ship';
import { sheet } from './upgrades';
import type { Game } from './types';

// The deck profile of the Uncharted page: one small ship of the captain's
// own, no navy, no free fuel, and a game of trade and claims on the flight.

export const UNCHARTED_KEY = 'starhood:uncharted';
export const UNCHARTED_ORDERS_KEY = 'starhood:uncharted-orders';

export const windfall: PlayerShip = {
  hull: magpie.id,
  name: magpie.name,
  prefix: '',
  registry: magpie.registry,
  class: magpie.class,
  lengthM: magpie.metres,
  dryKg: magpie.dryKg,
  tankKg: magpie.tankKg,
  drives: magpie.drive,
  pods: magpie.pods,
  shuttles: 1,
};

/** Where a slice this page could not read is set aside, so it is never simply lost. */
export const UNCHARTED_UNREAD_KEY = 'starhood:uncharted:unread';
/** Open the game the save kept. One that cannot be read is kept aside, and the new log says so. */
function open(saved: unknown): Game {
  const read = readGame(saved);
  if (read || saved === undefined || saved === null) return read ?? openGame(saved);
  let aside = false;
  try {
    localStorage.setItem(UNCHARTED_UNREAD_KEY, JSON.stringify(saved));
    aside = true;
  } catch {
    // No storage to keep it in: the new game still opens.
  }
  return note(openGame(undefined), 'Her old log could not be read, so she starts afresh.' + (aside ? ' A copy of it is kept.' : ''));
}

export const unchartedGame: DeckGame<Game> = {
  open,
  mass: massOf,
  drives: (game) => sheet(game).drives,
  startFuel: START_FUEL_KG,
  hold: courseHold,
  warn: courseWarning,
  tick,
  name: (game) => game.name,
};

export const unchartedProfile: DeckProfile = {
  id: 'uncharted',
  layout: { unified: true, admiral: true },
  saveKey: UNCHARTED_KEY,
  ordersKey: UNCHARTED_ORDERS_KEY,
  ship: windfall,
  fleet: 'none',
  story: null,
  freeFuel: false,
  rank: 'Captain',
  resetNote: 'Her purse, her crew, her upgrades and every deed go with the flight. Aurora’s flight on the Admiral page is not touched.',
  game: unchartedGame as DeckGame,
};
