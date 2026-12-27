import { createRoot, flush } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import type { DeckFrame } from '../ship/deck-frame';
import { newGame } from '../../lib/uncharted/game';
import { createUi, usePlay } from './play';

const key = 'starhood:uncharted:ashore';
const owners: (() => void)[] = [];
const open = () => createRoot((dispose) => {
  owners.push(dispose);
  return createUi();
});

afterEach(() => {
  for (const dispose of owners.splice(0)) dispose();
  vi.unstubAllGlobals();
});

it('restores a room on its selected deck and forgets the plan when boarding', () => {
  const kept = new Map<string, string>([[key, 'exchange']]);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('sessionStorage', {
    getItem: (id: string) => kept.get(id) ?? null,
    setItem: (id: string, value: string) => kept.set(id, value),
    removeItem: (id: string) => kept.delete(id),
  });
  const old = open();
  expect(old.place()).toBe('exchange');
  expect(old.decks()).toBeUndefined();
  const view = { key: 'station/earth/yard', floor: 2 };
  old.setPlace(undefined);
  old.setDecks(view);
  old.setPlace('bar');
  flush();

  const reloaded = open();
  expect(reloaded.ashore()).toBe(true);
  expect(reloaded.place()).toBe('bar');
  expect(reloaded.decks()).toEqual(view);
  reloaded.setPlace(undefined);
  flush();
  expect(reloaded.decks()).toEqual(view);
  reloaded.setAshore(false);
  flush();
  expect(reloaded.decks()).toBeUndefined();
  expect(kept.has(key)).toBe(false);
});

it('charges the local rate for the fuel actually delivered and nothing for a closed line', () => {
  vi.stubGlobal('window', new EventTarget());
  const ui = open();
  const start = newGame(19);
  let game = start;
  const bunker = vi.fn().mockReturnValueOnce(0).mockReturnValueOnce(500);
  const deck = {
    status: () => ({ liveFuel: 400 }),
    play: (move: (g: unknown) => unknown) => { game = move(game) as typeof game; },
    bunker,
  } as unknown as DeckFrame;
  const { takeFuel } = usePlay(() => deck, () => ui);
  expect(takeFuel('highport', 1000)).toBeUndefined();
  expect(game).toBe(start);
  expect(takeFuel('shackleton', 1000)).toEqual({ kg: 500, cost: 40 });
  expect(game.fuel).toBe(900);
  expect(game.purse).toBe(start.purse - 40);
  expect(game.ledger).toHaveLength(start.ledger.length + 1);
  game = { ...game, purse: 0 };
  expect(takeFuel('highport', 1000)).toBeUndefined();
  expect(bunker).toHaveBeenCalledTimes(2);
});
