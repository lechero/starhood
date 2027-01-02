import { createRoot, flush } from 'solid-js';
import { afterEach, expect, it, vi } from 'vitest';
import type { DeckFrame } from '../ship/deck-frame';
import type { Game } from '~/lib/uncharted/types';
import { openAbout } from './company-open';
import { createUi } from './play';
import { useBack } from './step-back';

const owners: (() => void)[] = [];
afterEach(() => {
  for (const dispose of owners.splice(0)) dispose();
  vi.unstubAllGlobals();
});

/** The interface, and a deck that knows of its fan and its ring of places. */
function aboard() {
  const kept = new Map<string, string>();
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('sessionStorage', {
    getItem: (id: string) => kept.get(id) ?? null, setItem: (id: string, value: string) => kept.set(id, value), removeItem: (id: string) => kept.delete(id),
  });
  const deck = { fan: false, camera: false, picking: false, sheet: undefined as string | undefined };
  const frame = {
    fan: { open: () => deck.fan, toggle: () => { deck.fan = !deck.fan; } },
    camera: { open: () => deck.camera, toggle: () => { deck.camera = !deck.camera; } },
    picking: () => deck.picking,
    change: (sheet?: string) => { deck.sheet = sheet; deck.picking = false; deck.fan = false; },
  } as unknown as DeckFrame;
  const ui = createRoot((dispose) => {
    owners.push(dispose);
    return createUi();
  });
  const booked = vi.fn();
  ui.returns({ unfold: (ring) => { deck.fan = true; ui.setRing(ring); }, aboard: booked });
  const back = () => {
    const went = useBack(() => frame, () => ui)();
    flush();
    return went;
  };
  const where = () => [ui.ashore() && 'ashore', ui.place(), ui.board(), ui.ring() && 'ring ' + ui.ring(), deck.fan && 'fan', deck.camera && 'view', deck.picking && 'places', deck.sheet].filter(Boolean).join(', ') || 'deck';
  return { deck, ui, back, where, booked };
}

it('folds a ring into the fan, and leaves the fan to the deck', () => {
  const { deck, ui, back, where } = aboard();
  deck.fan = true;
  ui.setRing('exchange');
  flush();
  expect(back()).toBe(true);
  expect(where()).toBe('fan');
  expect(back()).toBe(false);
});

it('leads from a desk to the ring it was opened from, and from a shortcut to the deck', () => {
  const { deck, ui, back, where } = aboard();
  deck.fan = true;
  ui.setRing('operations');
  flush();
  ui.through('operations', () => { deck.fan = false; ui.setBoard('ledger'); });
  flush();
  // Another page of the same desk is no step.
  ui.turnPage('jobs');
  flush();
  expect(where()).toBe('jobs');
  back();
  expect(where()).toBe('ring operations, fan');
  back();
  deck.fan = false;
  ui.setBoard('jobs');
  flush();
  back();
  expect(where()).toBe('deck');
});

it('leads from the company, opened from Operations or from an alert on another of its pages, back to that ring', () => {
  const { deck, ui, back, where } = aboard();
  deck.fan = true;
  ui.setRing('operations');
  flush();
  ui.through('operations', () => { deck.fan = false; ui.setBoard('company'); });
  flush();
  // An alert opens the ship or the base it is about: another page of the desk, and no step.
  openAbout(ui, { oldShips: [{ id: 'ship/one' }], deeds: [{ site: 'rock/one' }] } as unknown as Game, 'ship/one');
  flush();
  expect([where(), ui.aim()]).toEqual(['lines', 'ship/one']);
  openAbout(ui, { oldShips: [], deeds: [{ site: 'rock/one' }] } as unknown as Game, 'rock/one');
  flush();
  expect([where(), ui.aim()]).toEqual(['bases', 'rock/one']);
  back();
  expect(where()).toBe('ring operations, fan');
});

it('leads from a counter to the ring aboard, and books the trip', async () => {
  const { deck, ui, back, where, booked } = aboard();
  deck.fan = true;
  ui.setRing('harbour');
  flush();
  ui.through('harbour', () => { deck.fan = false; ui.setAshore(true); ui.setPlace('harbour'); });
  flush();
  expect(where()).toBe('ashore, harbour');
  back();
  // The ring opens when the steps ashore have been walked back.
  await Promise.resolve();
  flush();
  expect(where()).toBe('ring harbour, fan');
  expect(booked).toHaveBeenCalledOnce();
});

it('leads from a counter to the ring in the station, the street it was entered from, and then aboard', () => {
  const { ui, back, where, booked } = aboard();
  ui.setAshore(true);
  flush();
  ui.setRing('exchange');
  flush();
  ui.through('exchange', () => ui.setPlace('exchange'));
  flush();
  back();
  expect(where()).toBe('ashore, ring exchange');
  back();
  expect(where()).toBe('ashore');
  ui.showStreet();
  ui.setPlace('bar');
  flush();
  back();
  expect(ui.street()).toBe(true);
  expect(ui.place()).toBeUndefined();
  back();
  expect(ui.street()).toBe(false);
  back();
  expect(where()).toBe('deck');
  expect(booked).toHaveBeenCalledOnce();
});

it('closes the settings and the view tools ashore first, and leaves the counter as it was', () => {
  const { deck, ui, back, where } = aboard();
  ui.setAshore(true);
  flush();
  ui.setRing('exchange');
  flush();
  ui.through('exchange', () => ui.setPlace('exchange'));
  flush();
  ui.toggle('settings');
  flush();
  expect(where()).toBe('ashore, exchange, settings');
  back();
  expect(where()).toBe('ashore, exchange');
  deck.camera = true;
  back();
  expect(where()).toBe('ashore, exchange');
  // The counter still knows the ring it was opened from.
  back();
  expect(where()).toBe('ashore, ring exchange');
});

it('takes the settings along to no other room, nor aboard', () => {
  const { ui, where } = aboard();
  ui.toggle('settings');
  flush();
  ui.setAshore(true);
  flush();
  expect(where()).toBe('ashore');
  ui.toggle('settings');
  flush();
  ui.setPlace('bar');
  flush();
  expect(where()).toBe('ashore, bar');
  ui.toggle('settings');
  flush();
  ui.goAboard();
  flush();
  expect(where()).toBe('deck');
});

it('folds the places to fly to into the fan, or into the course they were asked from', () => {
  const { deck, ui, back, where } = aboard();
  deck.picking = true;
  back();
  expect(where()).toBe('fan');
  deck.fan = false;
  deck.picking = true;
  ui.setOverCourse(true);
  back();
  expect(where()).toBe('course');
});
