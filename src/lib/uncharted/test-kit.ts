import type { GameFacts } from '../flight/deck-profile';
import { jdFromUnixMs } from '../astro/time';
import { newGame, tick } from './game';
import { OPENING_PURSE } from './money';
import { towns } from './towns';
import type { Did, Game, TownId } from './types';

// Small helpers the tests of this folder share. Not used by the page.

/** The game after an action, or a thrown refusal. */
export const ok = (d: Did): Game => {
  if ('no' in d) throw new Error(d.no);
  return d.game;
};
/** Why an action was refused, or nothing. */
export const refusal = (d: Did) => ('no' in d ? d.no : undefined);
export const facts = (elapsed: number, world: string, phase = 'arrived', au = 1, fuel = 6_000): GameFacts => ({ elapsed, world, phase, au, fuel });
/** The day the page went up: the date the tables in the guide begin on. */
export const DEC_2026 = jdFromUnixMs(Date.UTC(2026, 11, 26));
/** A new game with her first containers sold, so a test counts only what it puts in the hold. */
export const unladen = (seed?: number, epoch?: number): Game => ({ ...newGame(seed, epoch), hold: [] });
/** An unladen ship lying at a port, with the call open. */
export const lying = (town: TownId = 'highport', seed = 7, epoch?: number) => tick(unladen(seed, epoch), facts(0, towns[town].world, 'parked'));
/** A game moved to another port at a later time, as the deck would tell it. */
export function sailTo(game: Game, town: TownId, days: number, au = 1): Game {
  const out = tick(game, facts(game.at + 60, towns[game.call?.town ?? 'highport'].world, 'burning', au));
  return tick(out, facts(game.at + days * 86_400, towns[town].world, 'arrived', au));
}
/** What the ledger says the purse must be. */
export const balance = (game: Game) => OPENING_PURSE + game.ledger.reduce((n, r) => n + r.amount, 0);
