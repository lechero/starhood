import { expect, it } from 'vitest';
import { figureMeshes } from './figure';
import { figureFiles, loadFigure } from './figure-files';

// The species whose bodies the books describe. The others get an emblem only.
const drawn = [
  'human', 'kristang', 'verd-kris', 'ruhar', 'thuranin', 'bosphuraq', 'wurgalan', 'jeraptha',
  'esselgin', 'maxolhx', 'rindhalu', 'elder', 'newark',
];

it('has a figure for every species with a known body, and for no other', () => {
  expect([...figureFiles].sort()).toEqual([...drawn].sort());
});

it.each(drawn)('sculpts the %s at its true height', async (id) => {
  const figure = await loadFigure(id);
  const { clay, extras } = figureMeshes(figure);
  let low = Infinity,
    high = -Infinity,
    triangles = 0;
  for (const mesh of extras ? [...clay, extras] : clay) {
    const { position, normal, color, glow } = mesh.attributes;
    for (const a of [position, normal, color, glow]) expect(a.array.every(Number.isFinite)).toBe(true);
    expect(mesh.index!.array.every((i) => i < position.count)).toBe(true);
    triangles += mesh.index!.count / 3;
    mesh.computeBoundingBox();
    low = Math.min(low, mesh.boundingBox!.min.z);
    if (clay.includes(mesh)) high = Math.max(high, mesh.boundingBox!.max.z);
  }
  // It stands on the floor and is as tall as its page says.
  expect(Math.abs(low)).toBeLessThan(0.05);
  expect(Math.abs(high - figure.height)).toBeLessThan(0.06 * figure.height);
  expect(triangles).toBeGreaterThan(20000);
  expect(triangles).toBeLessThan(140000);
});
