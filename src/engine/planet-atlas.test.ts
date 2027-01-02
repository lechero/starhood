import { existsSync } from 'node:fs';
import { SphereGeometry, Texture } from 'three';
import { beforeEach, expect, it, vi } from 'vitest';
import { planetMap } from '../lib/astro/planet-map';
import { beltSite, shipSite } from '../lib/flight/ship-belt';
import { livingSol } from '../lib/world/system';
import { unpack, type Picture } from './picture';
import { shapeSurface, surfaceMaps } from './planet-atlas';

vi.mock('./picture', () => ({ unpack: vi.fn() }));
beforeEach(() => {
  vi.mocked(unpack).mockReset();
});

it('ships the overview and detail assets for each port and the Sun', () => {
  for (const body of livingSol.bodies.filter((b) => shipSite(b) || b.id === 'sun')) {
    for (const overview of [true, false]) {
      expect(existsSync('public' + planetMap(body.id, overview)), body.id).toBe(true);
    }
    if (!beltSite(body.id)) continue;
    const mesh = new SphereGeometry(1, 64, 32);
    shapeSurface(body, mesh);
    for (const key of ['normal', 'position']) {
      const data = mesh.attributes[key];
      expect(data.array.every(Number.isFinite)).toBe(true);
      for (let j = 0; j <= 32; j++) {
        const start = j * 65 * 3;
        const end = start + 64 * 3;
        for (let i = 0; i < 3; i++) expect(data.array[start + i]).toBeCloseTo(data.array[end + i], 5);
      }
    }
    mesh.dispose();
  }
});

it('keeps only overview textures after zooming out, even when old requests resolve late', async () => {
  const loads: { url: string; finish: (picture: Picture) => void; fail: () => void }[] = [];
  vi.mocked(unpack).mockImplementation((url) => new Promise((finish, fail) => loads.push({ url, finish, fail })));
  const closed: string[] = [];
  const bitmap = (name: string) => ({ width: 2, height: 1, close: () => closed.push(name) }) as ImageBitmap;
  const told = () => new Promise((done) => setTimeout(done));
  const maps = surfaceMaps('mars', new Texture<HTMLImageElement>(), () => {});
  const shown = () => maps.surface.value.image;
  expect(loads.map((r) => r.url)).toEqual(['/worlds/mars-small.webp']);
  maps.resolve(true);
  maps.resolve(true);
  expect(loads.map((r) => r.url)).toEqual(['/worlds/mars-small.webp', '/worlds/mars.webp', '/worlds/mars-slopes.webp']);
  const small = bitmap('small'),
    large = bitmap('large');
  loads[1].finish(large);
  loads[0].finish(small);
  await told();
  expect(shown()).toBe(large);
  // The browser turned it while it unpacked it, and must not turn it again.
  expect(maps.surface.value.flipY).toBe(false);
  maps.resolve(false);
  loads[2].finish(bitmap('slopes'));
  await told();
  expect(closed).toEqual(['large', 'slopes']);
  expect(shown()).toBe(small);
  expect(maps.relief.value).toBe(false);
  // One that never comes leaves the overview up.
  maps.resolve(true);
  loads[3].fail();
  await told();
  expect(shown()).toBe(small);
  maps.dispose();
  loads[4].finish(bitmap('late'));
  await told();
  expect(closed).toEqual(['large', 'slopes', 'small', 'late']);
});
