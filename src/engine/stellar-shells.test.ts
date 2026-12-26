import { describe, expect, it } from 'vitest';

import nearby from '../data/nearby.json';
import { LY_AU } from '../lib/astro/constants';
import { displayDistance } from '../lib/astro/scale';
import { stellarShells } from '../lib/astro/stellar-shells';
import type { MapLayers } from './layers';
import { StarFieldLayer } from './starfield';

const layers: MapLayers = {
  lightTime: false,
  mapNames: true, mapStalks: true, mapSolLine: true, mapRings: true,
  mapClouds: true, mapWind: true, mapWindEnlarged: true,
  galaxyModel: true, galaxyArms: true, galaxyPlaces: true, galaxyGuides: true,
        universeGalaxies: true, universeQuasars: true, universeBackground: true, universeFlows: true, universePlaces: true,
};

describe('Stellar shells', () => {
  it('scales both cloud edges with the cube root of mass and handles wind separately', () => {
    expect(stellarShells('sol', null)).toEqual({
      innerAu: 2000, outerAu: 100000, cloudReference: false, windAu: 120, windReference: false,
    });
    expect(stellarShells('dwarf', { solar: 0.125, derived: true })).toEqual({
      innerAu: 1000, outerAu: 50000, cloudReference: false, windAu: 120, windReference: true,
    });
    expect(stellarShells('proxima-cen', null)).toMatchObject({
      cloudReference: true, windAu: 75, windReference: false,
    });
    expect(stellarShells('gj-411', null)).toMatchObject({ windAu: 6, windReference: false });
    expect(stellarShells('au-mic', null)).toMatchObject({ windAu: 980, windReference: false });
  });

  it('keeps the bundled field aligned and free of duplicate stars or assumed multiple-system masses', () => {
    expect(nearby.masses).toHaveLength(80);
    expect(nearby.ids).toHaveLength(nearby.masses.length);
    expect(new Set(nearby.ids.concat(nearby.focus)).size).toBe(81);
    expect(nearby.masses[nearby.ids.indexOf('wolf-359')]?.derived).toBe(true);
    expect(nearby.masses[nearby.ids.indexOf('barnard-s-star')]?.derived).toBe(false);
    nearby.stars.forEach((count, i) => {
      if (count > 1) expect(nearby.masses[i]).toBeNull();
    });
  });

  it.each([0, 1])('centres one shell per system at the interstellar scale (distance blend %i)', (blend) => {
    const field = new StarFieldLayer(nearby);
    const display = (au: number) => displayDistance(au, 0.1, blend, 115000);
    field.remap(display);
    const unit = display(LY_AU * 5) / (LY_AU * 5);
    const { mesh } = field.shells;
    const set = (changes: Partial<MapLayers>, selected = -1) =>
      field.setView({
        map: 1, mapActive: true, opacity: 1, pixelRatio: 1, target: [0, 0, 0], reach: display(9 * LY_AU),
        layers: { ...layers, ...changes }, selected, pixelsPerUnit: 50 / (unit * LY_AU),
      });
    set({ mapWind: false });
    const cloudCount = mesh.geometry.instanceCount;
    expect(cloudCount).toBeGreaterThan(2);
    expect(cloudCount).toBeLessThan(nearby.ids.length);
    const spheres = mesh.geometry.getAttribute('aSphere');
    const styles = mesh.geometry.getAttribute('aStyle');
    expect(spheres.getX(0)).toBeCloseTo(field.pos[0]);
    expect(spheres.getY(0)).toBeCloseTo(field.pos[1]);
    expect(spheres.getZ(0)).toBeCloseTo(field.pos[2]);
    expect(spheres.getW(cloudCount - 1) / unit).toBeCloseTo(100000, 1);
    expect(styles.getY(0)).toBe(1);
    set({ mapWind: false }, 79);
    expect(mesh.geometry.instanceCount).toBe(cloudCount + 1);
    expect(styles.getZ(cloudCount - 1)).toBe(1);
    set({ mapRings: false });
    expect(mesh.geometry.instanceCount).toBeGreaterThan(cloudCount);
    expect(mesh.geometry.instanceCount).toBeLessThanOrEqual(cloudCount * 2);
    expect(spheres.getW(1) / unit).toBeCloseTo(75 * 200, 1);
    set({ mapWindEnlarged: false });
    expect(mesh.geometry.instanceCount).toBe(cloudCount);
    set({ galaxyModel: false });
    expect(mesh.visible).toBe(false);
    set({ mapClouds: false, mapWind: false });
    expect(mesh.visible).toBe(false);
    field.shells.showLocal(display, display(100000) * 3, 1);
    expect(mesh.geometry.instanceCount).toBe(3);
    expect(spheres.getW(0)).toBeCloseTo(display(120));
    expect(spheres.getW(1)).toBeCloseTo(display(2000));
    field.dispose();
  });
});
