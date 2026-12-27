import { createRoot, flush } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import { createUi } from './play';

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
