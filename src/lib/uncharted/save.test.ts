import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import type { GameFacts } from '../flight/deck-profile';
import { round } from './bar';
import { newGame, stoodIn, tick, wentAshore } from './game';
import { buy, seePrices, sell } from './goods';
import { buyFuel, buyProvisions, payBerth } from './harbour';
import { accept, board, handOver, load } from './jobs';
import { gameSchema, readGame } from './save';
import { readCard } from './story';
import { DAY, HOUR, type Did, type Game } from './types';

const ok = (d: Did): Game => {
  if ('no' in d) throw new Error(d.no);
  return d.game;
};
const at = (elapsed: number, world: string, phase = 'arrived', au = 1, fuel = 6_000): GameFacts => ({ elapsed, world, phase, au, fuel });
/** What the page's storage would give back, or the reasons it would not. */
function kept(game: Game) {
  const stored = JSON.parse(JSON.stringify(game));
  const read = v.safeParse(gameSchema, stored);
  if (!read.success) throw new Error(read.issues.map((i) => (i.path ?? []).map((p) => p.key).join('.') + ': ' + i.message).join('\n'));
  expect(readGame(stored)).toEqual(stored);
  return game;
}

describe('the save', () => {
  it('reads back every step of the first run to the Moon', () => {
    let game = kept(tick(newGame(3), at(0, 'earth', 'parked', 1, 400)));
    game = kept(readCard(game));
    game = kept(wentAshore(game));
    game = kept(stoodIn(seePrices(game, 'highport'), 'exchange'));
    game = kept(ok(payBerth(game)));
    game = kept(ok(buyFuel(game, 'highport', 1_000)));
    game = kept(ok(buyProvisions(game, 'highport', 10)));
    game = kept(ok(round(game)));
    for (const offer of board(game, 'highport', 1_400).filter((o) => o.to === 'shackleton').slice(0, 2)) {
      game = kept(ok(accept(game, offer)));
      game = kept(ok(load(game, offer.id)));
    }
    game = kept(ok(buy(game, 'highport', 'machinery', 1)));
    game = kept(tick(game, at(4 * HOUR, 'earth', 'parked', 1, 1_400)));
    // Cast off, a day under way, and in at the Moon.
    game = kept(tick(game, at(5 * HOUR, 'earth', 'departing', 1, 1_300)));
    game = kept(tick(game, at(DAY, 'earth', 'coasting', 1, 900)));
    game = kept(tick(game, at(DAY + 6 * HOUR, 'moon', 'arrived', 1, 800)));
    expect(game.call?.town).toBe('shackleton');
    game = kept(wentAshore(game));
    for (const job of game.jobs) game = kept(ok(handOver(game, job.id)));
    game = kept(ok(sell(game, 'shackleton', 'machinery', 1)));
    expect(game.jobs).toEqual([]);
  });
  it('opens a save from before electronics were traded, and keeps them in one from after', () => {
    const before = JSON.parse(JSON.stringify(seePrices(tick(newGame(3), at(0, 'earth', 'parked', 1, 400)), 'highport')));
    const strip = (o: unknown): void => {
      if (!o || typeof o !== 'object') return;
      for (const key of Object.keys(o)) {
        if (key === 'electronics') Reflect.deleteProperty(o, key);
        else strip((o as Record<string, unknown>)[key]);
      }
    };
    strip(before);
    expect(JSON.stringify(before)).not.toContain('electronics');
    const opened = readGame(before)!;
    expect(opened).toEqual(before);
    const laden = kept(ok(buy(opened, 'highport', 'electronics', 2)));
    expect(laden.hold.find((l) => l.goods === 'electronics')).toMatchObject({ pods: 2 });
  });
  it('refuses a slice that is not a game', () => {
    expect(readGame({ ...newGame(1), purse: -5 })).toBeUndefined();
    expect(readGame('nonsense')).toBeUndefined();
  });
});

describe('opening a save', () => {
  it('keeps a slice it cannot read aside and says so in the new log', async () => {
    const { unchartedGame, UNCHARTED_UNREAD_KEY } = await import('./profile');
    const kept = new Map<string, string>();
    const storage = { setItem: (k: string, value: string) => void kept.set(k, value), getItem: (k: string) => kept.get(k) ?? null };
    Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
    try {
      const damaged = { ...newGame(4), owed: -0.5 };
      const opened = unchartedGame.open(damaged);
      expect(opened.owed).toBe(0);
      expect(opened.log.at(-1)?.text).toContain('could not be read');
      expect(JSON.parse(kept.get(UNCHARTED_UNREAD_KEY)!).owed).toBe(-0.5);
      // A flight with no game yet is simply a new game.
      expect(unchartedGame.open(undefined).log.some((l) => l.text.includes('could not be read'))).toBe(false);
      expect(kept.size).toBe(1);
    } finally {
      Reflect.deleteProperty(globalThis, 'localStorage');
    }
  });
});
