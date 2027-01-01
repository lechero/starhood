import { expect, it, vi } from 'vitest';
import { AU_KM } from '../lib/astro/constants';
import { admiralZoom, kmAt, scaleAt, stopFit, type RailStop } from './admiral-zoom';
import { chartZoom } from './ship-zoom';

// A frame that draws a place of its own puts its stops on the same rail, at the distance they really are.
const ceres = { stations: 1400, system: 3000, limit: 12 * AU_KM };
const scale = admiralZoom(ceres, 2200, 0, 0, 1, 0).read('navigation', chartZoom(ceres, 2200));
const stop = (name: RailStop['name'], km: number): RailStop => ({ name, km, title: name, press: vi.fn() });
const stops = [stop('Reach', 24_000), stop('Arm', 1.69 * AU_KM), stop('Belt', 3.6 * AU_KM)];

it('puts the stops of a frame in between its own, by distance', () => {
  const marks = [...scale.fits.filter((fit) => fit.name !== 'Route'), ...stops.map((one) => stopFit(scale, one, 'auto'))].sort((a, b) => a.log - b.log).map((fit) => fit.name);
  expect(marks.filter((name) => ['Ship', 'Fleet', 'Reach', 'Arm', 'Belt', 'Sol'].includes(name))).toEqual(['Ship', 'Fleet', 'Reach', 'Arm', 'Belt', 'Sol']);
});

it('reads back the distance it was given, wherever on the rail that is', () => {
  for (const km of [24_000, 1e6, 0.3 * AU_KM, 1.69 * AU_KM, 3.6 * AU_KM]) {
    const seen = scaleAt(scale, km, stops, 'auto');
    expect(seen.place.km).toBe(km);
    expect(kmAt(seen, seen.position) / km).toBeCloseTo(1, 6);
    // And from the deck's own scale the same place on the rail is the same distance.
    expect(kmAt(scale, stopFit(scale, stop('Belt', km), 'auto').position) / km).toBeCloseTo(1, 6);
  }
});

it('goes by the name of the nearest stop', () => {
  const name = (km: number) => scaleAt(scale, km, stops, 'auto').current.name;
  expect([name(20_000), name(1e6), name(AU_KM), name(2 * AU_KM), name(4 * AU_KM)]).toEqual(['Reach', 'Reach', 'Arm', 'Arm', 'Belt']);
});
