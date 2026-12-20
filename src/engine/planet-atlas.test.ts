import { existsSync } from 'node:fs';
import { SphereGeometry, Texture, TextureLoader } from 'three';
import { expect, it, vi } from 'vitest';
import { planetMap } from '../lib/astro/planet-map';
import { beltSite, shipSite } from '../lib/flight/ship-belt';
import { livingSol } from '../lib/world/system';
import { shapeSurface, surfaceMaps } from './planet-atlas';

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

it('keeps only overview textures after zooming out, even when old requests resolve late', () => {
  const loads: { url: string; finish: (texture: Texture<HTMLImageElement>) => void }[] = [];
  const spy = vi.spyOn(TextureLoader.prototype, 'load').mockImplementation((url, finish) => {
    loads.push({ url, finish: finish! });
    return new Texture<HTMLImageElement>();
  });
  try {
    const maps = surfaceMaps('mars', new Texture<HTMLImageElement>(), () => {});
    expect(loads.map((r) => r.url)).toEqual(['/worlds/mars-small.webp']);
    maps.resolve(true);
    maps.resolve(true);
    expect(loads.map((r) => r.url)).toEqual([
      '/worlds/mars-small.webp',
      '/worlds/mars.webp',
      '/worlds/mars-slopes.webp',
    ]);
    const small = new Texture<HTMLImageElement>(),
      large = new Texture<HTMLImageElement>(),
      slopes = new Texture<HTMLImageElement>();
    const released = vi.fn();
    large.addEventListener('dispose', released);
    slopes.addEventListener('dispose', released);
    loads[1].finish(large);
    loads[0].finish(small);
    expect(maps.surface.value).toBe(large);
    maps.resolve(false);
    loads[2].finish(slopes);
    expect(released).toHaveBeenCalledTimes(2);
    expect(maps.surface.value).toBe(small);
    expect(maps.relief.value).toBe(false);
    maps.resolve(true);
    maps.dispose();
    loads[3].finish(large);
    expect(released).toHaveBeenCalledTimes(3);
  } finally {
    spy.mockRestore();
  }
});
