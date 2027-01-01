import { expect, test } from 'vitest';
import { AU_KM } from '../lib/astro/constants';
import { admiralZoom, pressed } from './admiral-zoom';
import { LEAST_PLOT_KM, plotFrame } from './plot-framing';
import { PLOT_LIMIT_KM } from './plot-ruler';

const orbit = { stations: 27_121, system: 505_000, limit: 12 * AU_KM };
const edge = PLOT_LIMIT_KM;

test('at a berth the plot takes in the world, the next station and the nearest ships', () => {
  const ships = [14_426, 8948, 10_480, 10_481, 24_000];
  const km = plotFrame({ ships, world: 13_700, station: 10_480, edge });
  expect(km).toBe(15_000);
  // A ship far round the world is not worth a wider plot.
  expect(plotFrame({ ships: [...ships, 23_000], world: 13_700, station: 10_480, edge })).toBe(km);
});

test('close to a small world the plot opens close, and never among the hulls beside her', () => {
  expect(plotFrame({ ships: [300, 700], world: 820, station: 500, edge: 2000 })).toBe(1000);
  expect(plotFrame({ ships: [2, 3, 5], edge })).toBe(75);
});

test('under way it takes in the ends of the crossing that are on the plot', () => {
  const ends = [60_000, 324_000];
  expect(plotFrame({ ships: [], ends, edge: 500_000 })).toBe(300_000);
  expect(plotFrame({ ships: [], ends, edge: 200_000 })).toBe(75_000);
});

test('with nothing near her it goes as far as her own sensors', () => {
  expect(plotFrame({ ships: [], ends: [0.4 * AU_KM], sensors: 80_000, edge: 2_000_000 })).toBe(100_000);
  // And without a reading of any kind it still opens on a plot.
  expect(plotFrame({ ships: [], edge })).toBeGreaterThanOrEqual(LEAST_PLOT_KM);
});

test('the widest plot it opens on is short of where the next chart takes over', () => {
  for (const edge of [300, 2000, PLOT_LIMIT_KM, 4_000_000])
    expect(plotFrame({ ships: [edge * 0.9], world: edge * 5, edge })).toBeLessThan(edge);
});

test('the stop holds still while the ships go round', () => {
  let last: number | undefined;
  const seen = new Set<number>();
  for (let i = 0; i < 400; i++) {
    const turn = i / 20;
    last = plotFrame({ ships: [6000 + 3000 * Math.sin(turn), 9000 + 400 * Math.cos(3 * turn), 9300], world: 13_700, edge }, last);
    seen.add(last);
  }
  expect([...seen]).toEqual([15_000]);
  // It is not kept once the plot is far too wide, or too narrow.
  expect(plotFrame({ ships: [2000], edge }, 15_000)).toBe(3000);
  expect(plotFrame({ ships: [14_500], edge }, 5000)).toBe(20_000);
});

test('the Fleet stop opens the plot, stays inside Orbit, and a second press goes to the formation', () => {
  const zoom = admiralZoom(orbit, 13_700, 0, 0, 1, 0, 0, 4, 0, 'auto', false, false, false, 15_000);
  const { fits } = zoom.read('tactical', 15_000);
  const [ship, fleet, ring] = fits;
  expect(zoom.range(fleet.position)).toBeCloseTo(15_000);
  expect(zoom.range(fleet.near!.position)).toBeCloseTo(4);
  expect(ship.log).toBeLessThan(fleet.near!.log);
  expect(fleet.log).toBeLessThan(ring.log);
  // From anywhere else one press gives the tactical picture.
  expect(pressed(fleet, ship.position)).toBe(fleet);
  expect(pressed(fleet, fleet.position)).toBe(fleet.near);
  expect(pressed(fleet, fleet.near!.position)).toBe(fleet);
  expect(pressed(ring, ring.position)).toBe(ring);
  // Out between two worlds the plot takes in both, and Orbit makes room for it.
  const between = admiralZoom(orbit, 200_000, 400_000, 0, 1, 400_000, 0, 4, 0, 'auto', false, false, true, 300_000);
  const [, open, wider] = between.read('tactical', 4).fits;
  expect(between.range(open.position)).toBeCloseTo(300_000);
  expect(between.range(wider.position)).toBeCloseTo(375_000);
  // However wide it is asked for, the rail keeps its order.
  const rail = admiralZoom(orbit, 200_000, 400_000, 0, 1, 400_000, 0, 4, 0, 'auto', false, false, true, 3_000_000).read('tactical', 4).fits;
  const marks = rail.filter((fit) => fit.name !== 'Route').map((fit) => fit.log);
  expect(marks).toEqual([...marks].sort((a, b) => a - b));
  // A fight, and the helm in hand, keep the stop they had.
  for (const other of [admiralZoom(orbit, 13_700, 0, 40, 1, 0, 0, 4, 0, 'auto', false, false, false, 15_000), admiralZoom(orbit, 13_700, 0, 0, 1, 0, 0, 4, 0, 'auto', false, true, false, 15_000)])
    expect(other.read('tactical', 4).fits[1].near).toBeUndefined();
});
