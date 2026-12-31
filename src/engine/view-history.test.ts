import { expect, it } from 'vitest';
import { AU_KM } from '../lib/astro/constants';
import { admiralZoom } from './admiral-zoom';
import { lastView, leaveView, sameView, type ViewMark } from './view-history';
import { SHIP_MAX } from './ship-zoom';

const earth = { stations: 27121, system: 505000, limit: 12 * AU_KM };
const mars = { stations: 9800, system: 41000, limit: 12 * AU_KM };
const orbit: ViewMark = { name: 'Orbit', place: { km: 27121 }, world: 'earth', perspective: 'free' };
const sol: ViewMark = { ...orbit, name: 'Sol', place: { km: 52 * AU_KM } };

it('goes back to the view before the last jump, and then to the one before that', () => {
  const ship: ViewMark = { ...orbit, name: 'Ship', place: { km: 0.25, lens: 1 } };
  const past = leaveView(leaveView([], ship), orbit);
  expect(lastView(past, sol)).toBe(1);
  expect(lastView(past.slice(0, 1), orbit)).toBe(0);
  expect(lastView([], ship)).toBe(-1);
});

it('never offers the view already on screen', () => {
  // Sol was opened and left again with the wheel.
  expect(lastView([orbit], { ...orbit, place: { km: 27300 } })).toBe(-1);
  expect(lastView([sol, orbit], orbit)).toBe(0);
  // A finer look at the same ring is another view.
  expect(lastView([orbit], { ...orbit, place: { km: 9000 } })).toBe(0);
});

it('takes a look the other way for another view', () => {
  const look: ViewMark = { ...orbit, look: 'moon>earth' };
  expect(sameView(look, { ...look })).toBe(true);
  expect(sameView(look, orbit)).toBe(false);
  expect(lastView([look], { ...orbit, look: 'moon>sun' })).toBe(0);
});

it('keeps one mark for a button pressed twice, and a dozen in all', () => {
  expect(leaveView([orbit], orbit)).toHaveLength(1);
  let past: ViewMark[] = [];
  for (let i = 0; i < 40; i++) past = leaveView(past, { ...orbit, place: { km: 1000 * 1.5 ** i } });
  expect(past).toHaveLength(12);
  expect(past.at(-1)!.place.km).toBeCloseTo(1000 * 1.5 ** 39);
});

it('tells views apart by the ship, the world, the grid and the chosen angle', () => {
  expect(sameView(orbit, { ...orbit })).toBe(true);
  for (const change of [{ ship: 'fleet/vigil' }, { world: 'mars' }, { center: 'moon' }, { perspective: 'top' }])
    expect(sameView(orbit, { ...orbit, ...change })).toBe(false);
  // The fit of a course grows and shrinks as the ship flies it.
  const route = { ...orbit, name: 'Route', route: 'Route' };
  expect(sameView(route, { ...route, place: { km: 900000 } })).toBe(true);
  expect(sameView(route, { ...route, route: 'Arrival' })).toBe(false);
});

it('finds a kept range again on a ruler with other stops', () => {
  const plain = admiralZoom(earth, 13700, 0);
  const fight = admiralZoom(earth, 13700, 0, 17.5);
  for (const position of [2.4, 4, 5.7, 7]) {
    const { mode, distance } = plain.lens(position);
    const { place } = plain.read(mode, distance);
    expect(place.lens).toBeUndefined();
    expect(fight.range(fight.at(place))).toBeCloseTo(plain.range(position), 6);
    expect(plain.at(place)).toBeCloseTo(position, 6);
  }
  // Another world has another ring. The chart opens as wide as it was.
  const { place } = plain.read('solar', 2 * AU_KM);
  const away = admiralZoom(mars, 6000, 0);
  expect(away.range(away.at(place))).toBeCloseTo(2 * AU_KM, 0);
});

it('keeps a close-up by the size of the hull and not by its range', () => {
  const aurora = admiralZoom(earth, 13700, 0, 0, 1);
  const fighter = admiralZoom(earth, 13700, 0, 0, 0.05);
  const { place } = fighter.read('ship', SHIP_MAX * 0.75);
  expect(place.lens).toBeCloseTo(SHIP_MAX * 0.75, 6);
  expect(aurora.lens(aurora.at(place))).toMatchObject({ mode: 'ship', distance: expect.closeTo(SHIP_MAX * 0.75, 6) });
  // And a view past the hull stops never turns into one.
  expect(aurora.lens(aurora.at({ km: 0.3 })).mode).toBe('tactical');
});
