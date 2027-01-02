import { expect, it } from 'vitest';
import type { Vec3 } from '../lib/astro/kepler';
import { skyNames, type SkyPlace } from './sky-names';

// A view 800 by 600 that looks along +Y, with X to the right and Z up.
const focal = 600;
const sight = {
  eye: [0, 0, 0] as Vec3,
  aim: ([x, y, z]: Vec3) => (y > 0 ? { x: 400 + (x / y) * focal, y: 300 - (z / y) * focal } : undefined),
  focal,
  w: 800,
  h: 600,
  measure: (text: string) => text.length * 7,
  range: (km: number) => Math.round(km) + ' km',
};
const place = (name: string, position: Vec3, radiusKm = 1): SkyPlace => ({
  key: name,
  name,
  color: '#fff',
  position,
  radiusKm,
});
const named = (places: SkyPlace[]) => skyNames(places, sight).map((name) => name.name);

it('writes a name and its range beside the mark, on the side that has room', () => {
  const [near, edge] = skyNames([place('Moon', [0, 1000, 0], 10), place('Mars', [660, 1000, 0])], sight);
  expect(near).toMatchObject({ name: 'Moon', range: '1000 km', x: 400, y: 300 });
  expect(near.left).toBeGreaterThan(near.x + near.disc);
  expect(edge.left + edge.width).toBeLessThan(edge.x);
});

it('leaves out what is behind the eye, out of view or behind a nearer world', () => {
  expect(named([place('Behind', [0, -1000, 0]), place('Aside', [900, 1000, 0])])).toEqual([]);
  expect(named([place('Sun', [1, 90_000, 0], 50), place('Moon', [0, 1000, 0], 40)])).toEqual(['Moon']);
  // In front of the Moon and not behind it.
  expect(named([place('Moon', [0, 1000, 0], 40), place('Port', [1, 900, 0], 0)])).toContain('Port');
});

it('has no name for a world that fills the view', () => {
  expect(named([place('Earth', [0, 1000, 0], 600)])).toEqual([]);
});

it('gives the room to the first place and to a port before the smaller worlds', () => {
  const crowd = [
    place('Sun', [0, 9000, 0]),
    place('Venus', [30, 1000, 2], 5),
    place('Port', [-500, 1000, 0], 0),
    place('Ceres', [-503, 1000, 3], 2),
  ];
  // Venus and Ceres would be written across them.
  expect(named(crowd)).toEqual(['Sun', 'Port']);
});
