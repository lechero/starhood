import { cr, did, no, type Did, type Game, type LedgerKind } from './types';

// The purse and the ledger. Money only moves through these two functions,
// so every amount on a screen is the amount that was booked.

export const LEDGER_ROWS = 200;
/** What a captain begins with. It fills the tanks and the store room, pays the berth, and leaves enough to trade on. */
export const OPENING_PURSE = 4_000;

/** Book an amount, in or out. The purse never goes below zero here: ask `afford` first. */
export function book(game: Game, kind: LedgerKind, text: string, amount: number): Game {
  if (!amount) return game;
  return {
    ...game,
    purse: Math.max(0, Math.round(game.purse + amount)),
    ledger: [{ at: game.at, kind, text, amount: Math.round(amount) }, ...game.ledger].slice(0, LEDGER_ROWS),
  };
}

export const short = (game: Game, cost: number) => Math.max(0, Math.round(cost) - game.purse);

/** Pay for something, or say what is missing. */
export function pay(game: Game, kind: LedgerKind, text: string, cost: number, say?: string): Did {
  const missing = short(game, cost);
  if (missing) return no('You are ' + cr(missing) + ' short.');
  return did(book(game, kind, text, -Math.round(cost)), say);
}

export const note = (game: Game, text: string, who?: string): Game => ({
  ...game,
  log: [{ at: game.at, who, text }, ...game.log].slice(0, 60),
});
