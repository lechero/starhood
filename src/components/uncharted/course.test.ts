import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { facilitiesFor, facilityKey, orbitalPort, stationWorlds } from '~/lib/flight/ship-stations';
import { reviewingOrder, stationPicture, voyageMark } from './course';

it('retains the berth after launch without replacing a world selection or an onward rendezvous', () => {
  const moon = { world: 'moon', name: 'Moon' };
  const selene = orbitalPort('moon', 0);
  expect(voyageMark(moon, true, selene)).toBe(moon);
  expect(voyageMark(moon, false, selene)).toEqual({ world: 'moon', stop: 'station/moon/0', name: 'Selene 01' });
  const ship = { ...moon, stop: 'fleet/courier' };
  expect(voyageMark(ship, false, selene)).toBe(ship);
  expect(voyageMark(moon, false, orbitalPort('earth', null))).toBe(moon);
});

it('uses a matching portrait for each station and none for a bare world or ship', () => {
  const stops = stationWorlds.flatMap(facilitiesFor).map(facilityKey);
  const pictures = stops.map(stationPicture);
  expect(new Set(pictures).size).toBe(stops.length);
  expect(pictures.filter((src) => !src || !existsSync('public' + src))).toEqual([]);
  expect(stationPicture('station/moon/0')).toBe('/encyclopedia/index/station-moon-0.webp');
  expect(stationPicture()).toBeUndefined();
  expect(stationPicture('fleet/courier')).toBeUndefined();
});

it('drops the duplicate plot shortcut only when reviewing the right stop', () => {
  const order = { go: 'course', to: 'moon' } as const;
  const moon = { world: 'moon', stop: 'station/moon/0' };
  expect(reviewingOrder(order, moon)).toBe(true);
  expect(reviewingOrder(order, { world: 'moon' })).toBe(false);
  expect(reviewingOrder(order, { ...moon, stop: 'station/moon/1' })).toBe(false);
  expect(reviewingOrder(order, { world: 'mars' })).toBe(false);
  expect(reviewingOrder({ go: 'jobs' }, moon)).toBe(false);
});
