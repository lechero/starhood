import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';
import { jdFromIso } from '~/lib/astro/time';
import { farWorlds } from '~/lib/flight/far-worlds';
import { facilitiesFor, facilityKey, orbitalPort, stationWorlds } from '~/lib/flight/ship-stations';
import { destination } from '~/lib/uncharted/destinations';
import { firstOffers } from '~/lib/uncharted/jobs';
import { DAY, HOUR } from '~/lib/uncharted/types';
import { deliveryTiming, markLabel, previewDestination, reviewingOrder, stationPicture, voyageMark } from './course';

const epoch = jdFromIso('2027-01-01T00:00:00Z');
const propellant = { ...firstOffers.find(o => o.id === 'first-propellant')!, taken: 2 * HOUR + 39 * 60 + 30, loaded: true };
const phobos = destination('phobos-yard')!;

it('names the preview stop without mistaking another station, ship or world for the town', () => {
  expect(previewDestination({ ...phobos, name: 'Ares 01' })).toBe('Phobos Yard');
  expect(previewDestination({ world: 'moon', stop: 'station/moon/0', name: 'Selene 01' })).toBe('Shackleton Port');
  expect(previewDestination({ world: 'mars', stop: 'station/mars/1', name: 'Ares 02' })).toBe('Ares 02');
  expect(previewDestination({ world: 'mars', stop: 'fleet/courier', name: 'Courier' })).toBe('Courier');
  expect(previewDestination({ world: 'mars', name: 'Mars' })).toBe('Mars');
});

it('calls a place on the course key what its pod in the ring is called', () => {
  expect(markLabel({ ...phobos, name: 'Ares 01' })).toBe('Mars');
  expect(markLabel({ ...destination('occator')!, name: 'Occator 01' })).toBe('Ceres');
  expect(markLabel({ world: 'moon', name: 'Moon' })).toBe('Moon');
  expect(markLabel({ world: 'mars', stop: 'station/mars/1', name: 'Ares 02' })).toBe('Ares 02');
  expect(markLabel({ world: 'mars', stop: 'fleet/courier', name: 'Courier' })).toBe('Courier');
});

it('keeps the original deadline through loading and compares the absolute planned arrival', () => {
  const arrival = 24 * DAY + 21 * HOUR + 42 * 60;
  expect(deliveryTiming([propellant], phobos, arrival, epoch)).toEqual({
    due: propellant.taken + propellant.days * DAY,
    port: 'Phobos Yard', arrival: '25 Jan 9:42 PM', deadline: '10 Feb 2:39 AM', margin: '15d 4h early', late: false,
  });
});

it('checks the earliest due job at this berth and distinguishes just on time from late', () => {
  const urgent = { ...propellant, id: 'urgent', days: 30 };
  const due = urgent.taken + urgent.days * DAY;
  const jobs = [propellant, urgent];
  expect(deliveryTiming(jobs, phobos, due, epoch)).toMatchObject({ margin: 'At deadline', late: false });
  expect(deliveryTiming(jobs, phobos, due + 1, epoch)).toMatchObject({ margin: '1s late', late: true });
  expect(jobs[0]).toBe(propellant);
});

it('does not promise a delivery at another station, to a ship or for freight left ashore', () => {
  expect(deliveryTiming([propellant], { ...phobos, stop: 'station/mars/1' }, DAY, epoch)).toBeUndefined();
  expect(deliveryTiming([propellant], { world: 'mars' }, DAY, epoch)).toBeUndefined();
  expect(deliveryTiming([{ ...propellant, recipient: 'fleet/courier' }], phobos, DAY, epoch)).toBeUndefined();
  expect(deliveryTiming([{ ...propellant, loaded: false }], phobos, DAY, epoch)).toBeUndefined();
});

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
  const stops = [...stationWorlds, ...farWorlds.map((world) => world.id)].flatMap(facilitiesFor).map(facilityKey);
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
