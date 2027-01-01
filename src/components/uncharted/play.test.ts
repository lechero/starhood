import { createRoot, flush } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import type { DeckFrame } from '../ship/deck-frame';
import { musterLead } from '../../lib/uncharted/convoys';
import { launchShuttle, shuttleOffers } from '../../lib/uncharted/shuttle';
import { lying, ok } from '../../lib/uncharted/test-kit';
import { newGame } from '../../lib/uncharted/game';
import { payBerth } from '../../lib/uncharted/harbour';
import { accept, board, load } from '../../lib/uncharted/jobs';
import { readCard } from '../../lib/uncharted/story';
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

function savedRoom(room: string) {
  const kept = new Map<string, string>([[key, room]]);
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('sessionStorage', {
    getItem: (id: string) => kept.get(id) ?? null,
    setItem: (id: string, value: string) => kept.set(id, value),
    removeItem: (id: string) => kept.delete(id),
  });
  return kept;
}

it.each(['bar', 'office'] as const)('restores the %s on its selected deck and forgets the plan when boarding', room => {
  const kept = savedRoom('exchange');
  const old = open();
  expect(old.place()).toBe('exchange');
  expect(old.decks()).toBeUndefined();
  const view = { key: 'station/earth/yard', floor: 2 };
  old.setPlace(undefined);
  old.setDecks(view);
  old.setPlace(room);
  flush();

  const reloaded = open();
  expect(reloaded.ashore()).toBe(true);
  expect(reloaded.place()).toBe(room);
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
    onShip: () => true,
    play: (move: (g: unknown) => unknown) => { game = move(game) as typeof game; },
    bunker,
  } as unknown as DeckFrame;
  const { takeFuel } = usePlay(() => deck, () => ui);
  expect(takeFuel('highport', 1000)).toBeUndefined();
  expect(game).toBe(start);
  expect(takeFuel('shackleton', 1000)).toEqual({ kg: 500, cost: 30 });
  expect(game.fuel).toBe(900);
  expect(game.purse).toBe(start.purse - 30);
  expect(game.ledger).toHaveLength(start.ledger.length + 1);
  game = { ...game, purse: 0 };
  expect(takeFuel('highport', 1000)).toBeUndefined();
  expect(bunker).toHaveBeenCalledTimes(2);
});

it('keeps Local through a shuttle watch and reload, then lets Pip pick the tab on a new visit', () => {
  savedRoom('jobs|station/earth/yard|2');
  const ui = open();
  ui.setJobView('local');
  ui.watch(0);
  flush();
  ui.watch(undefined);
  flush();
  expect(ui.jobView()).toBe('local');
  const reloaded = open();
  expect(reloaded.jobView()).toBe('local');
  expect(reloaded.decks()).toEqual({ key: 'station/earth/yard', floor: 2 });
  reloaded.setPlace('bar');
  reloaded.setPlace('jobs');
  flush();
  expect(reloaded.jobView()).toBeUndefined();
  expect(open().jobView()).toBeUndefined();
});

it('bounds a shuttle wait by convoy muster and leaves previews alone', () => {
  savedRoom('jobs');
  const ui = open();
  const game = lying();
  const trip = ok(launchShuttle(game, shuttleOffers(game)[0].id, 0, undefined, { cradle: 0, ashore: true }));
  const pause = vi.fn();
  const deck = {
    played: () => ({ ...trip, convoy: { from: 'highport', to: 'shackleton', depart: musterLead + 1800 } }),
    status: () => ({ state: { elapsed: 0 } }),
    onShip: () => true,
    preview: vi.fn().mockReturnValueOnce(true).mockReturnValue(false),
    pause,
  } as unknown as DeckFrame;
  const { skipAhead } = usePlay(() => deck, () => ui);
  expect(skipAhead(3600)).toBe(false);
  flush();
  expect(ui.skip()).toBeUndefined();
  expect(pause).not.toHaveBeenCalled();
  expect(skipAhead(3600)).toBe(true);
  flush();
  expect(ui.skip()?.until).toBe(1800);
  expect(ui.shuttlePaused()).toBe(true);
  expect(pause).toHaveBeenCalledWith(true);
});

it.each([true, false])('films a load while the view is on her, and only then (%s)', (onShip) => {
  savedRoom('jobs');
  const ui = open();
  let game = ok(payBerth(readCard(lying())));
  for (const id of ['first-machinery', 'first-survey']) game = ok(accept(game, board(game, 'highport', 12000).find((o) => o.id === id)!));
  const deck = {
    played: () => game,
    status: () => ({ state: { elapsed: game.at } }),
    onShip: () => onShip,
    preview: () => false,
    pause: vi.fn(),
  } as unknown as DeckFrame;
  const { watchLoad } = usePlay(() => deck, () => ui);
  // With a job left on the dock there is something else to sign for first.
  game = ok(load(game, 'first-machinery'));
  watchLoad();
  flush();
  expect(ui.skip()).toBeUndefined();
  game = ok(load(game, 'first-survey'));
  watchLoad();
  flush();
  if (!onShip) return expect(ui.skip()).toBeUndefined();
  const { scene, from, until, speed } = ui.skip()!;
  expect(scene).toBe('cargo');
  expect(until).toBe(game.busy!.until);
  expect((until - from) / speed).toBeGreaterThanOrEqual(5);
  expect((until - from) / speed).toBeLessThanOrEqual(10);
});

it('starts on pods and preserves the street or lift return path until boarding', () => {
  savedRoom('town');
  const shore = open();
  expect(shore.street()).toBe(false);
  shore.showStreet();
  shore.setPlace('jobs');
  flush();
  const resumed = open();
  expect(resumed.street()).toBe(true);
  expect(resumed.place()).toBe('jobs');
  resumed.setPlace();
  resumed.setDecks({ key: 'station/earth/yard', floor: 2 });
  flush();
  expect(resumed.street()).toBe(false);
  resumed.showStreet();
  flush();
  expect(resumed.decks()).toBeUndefined();
  resumed.setAshore(false);
  flush();
  expect(resumed.street()).toBe(false);
});
