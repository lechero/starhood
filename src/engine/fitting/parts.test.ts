import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../lib/astro/kepler';
import { components, partById } from '../../lib/fitting/components';
import { capModel, hasModel, macCoils, partModel } from './parts';
import { ringRadius } from './shapes';

// Every model a hull or a page can ask for: each part on each kind of mount.
const models = components.flatMap((part) =>
  part.mounts.flatMap((mount) =>
    (['near', 'far'] as const).map((detail) => ({
      part,
      mount,
      detail,
      name: `${part.id} (${mount}, ${detail})`,
      ...partModel(part, mount, detail),
    })),
  ),
);
const extent = (geometry: BufferGeometry) => {
  geometry.computeBoundingBox();
  return geometry.boundingBox!;
};
const triangles = (geometry: BufferGeometry) => geometry.index!.count / 3;
/** Metres from a point to the model along a line, or nothing. */
function sight(geometry: BufferGeometry, from: Vec3, toward: Vec3) {
  const ray = new Raycaster(new Vector3(...from), new Vector3(...toward));
  return ray.intersectObject(new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide })))[0]?.distance;
}

describe('part models', () => {
  it('gives every part of the catalog a model of its own', () => {
    expect(components.filter((part) => !hasModel(part.id)).map((part) => part.id)).toEqual([]);
  });

  it('writes no broken numbers', () => {
    for (const { geometry, muzzles, hatches, name } of models) {
      for (const key of ['position', 'normal', 'color', 'glow'])
        expect((geometry.attributes[key].array as Float32Array).every(Number.isFinite), `${name} ${key}`).toBe(true);
      expect([...muzzles, ...hatches].flat().every(Number.isFinite), name).toBe(true);
    }
  });

  it('keeps near models detailed and far models cheap', () => {
    for (const { part, detail, geometry, name } of models) {
      const n = triangles(geometry);
      if (detail === 'near') {
        expect(n, name).toBeGreaterThanOrEqual(300);
        expect(n, name).toBeLessThanOrEqual(part.size === 'XL' ? 6000 : 3000);
      } else if (!part.mounts.includes('internal') || part.mounts.length > 1) expect(n, name).toBeLessThanOrEqual(200);
    }
  });

  it('makes every part as long as the catalog says', () => {
    for (const { part, geometry, name } of models) {
      const size = extent(geometry).getSize(new Vector3());
      const off = Math.max(...size.toArray()) / part.length - 1;
      expect(Math.abs(off), `${name}: ${(off * 100).toFixed(0)}%`).toBeLessThanOrEqual(0.15);
    }
  });

  it('keeps bay equipment nearly flush with the plating', () => {
    for (const { part, mount, geometry, name } of models) {
      if (mount !== 'bay') continue;
      const { min, max } = extent(geometry);
      // A drop block hangs outside, as large as the 18 m of room in it.
      if (part.id === 'drop-block') expect(max.z).toBeGreaterThan(18);
      else expect(max.z, name).toBeLessThanOrEqual(0.15 * part.length);
      expect(min.z, name).toBeGreaterThanOrEqual(-0.1 * part.length);
    }
  });

  it('puts every muzzle at the end of its barrel with nothing in front', () => {
    for (const { part, geometry, muzzles, hatches, name } of models)
      for (const [points, way] of [
        [muzzles, [1, 0, 0]],
        [hatches, [0, 0, 1]],
      ] as [Vec3[], Vec3][])
        for (const at of points) {
          const ahead = at.map((v, k) => v + way[k] * 1e-4 * part.length) as Vec3;
          expect(sight(geometry, ahead, way), `${name}: in front`).toBeUndefined();
          const behind = sight(geometry, ahead, way.map((v) => -v) as Vec3);
          expect(behind, `${name}: behind`).toBeLessThan(part.length);
        }
  });

  it('fires from the same places whichever model is shown', () => {
    for (const { part, mount } of models) {
      const [near, far] = (['near', 'far'] as const).map((detail) => partModel(part, mount, detail));
      expect(far.muzzles, part.id).toEqual(near.muzzles);
      expect(far.hatches, part.id).toEqual(near.hatches);
    }
  });

  it('gives muzzles to guns, launchers and defenses alone', () => {
    // A trap opens when its ship dies and a drone bay lets its drones out, so neither has one.
    const silent = ['trap-rack', 'drone-bay'];
    for (const { part, muzzles, hatches, name } of models) {
      const shoots = ['gun', 'launcher', 'defense'].includes(part.effect.kind) && !silent.includes(part.id);
      expect(muzzles.length + hatches.length > 0, name).toBe(shoots);
    }
  });

  it('stands every turret of one size on the same ring', () => {
    for (const { part, mount, geometry, name } of models) {
      if (mount !== 'turret') continue;
      const { position } = geometry.attributes;
      let foot = 0;
      for (let i = 0; i < position.count; i++)
        if (position.getZ(i) < 0) foot = Math.max(foot, Math.hypot(position.getX(i), position.getY(i)));
      expect(foot, name).toBeCloseTo(ringRadius[part.size], 3);
    }
    for (const size of Object.keys(ringRadius) as (keyof typeof ringRadius)[])
      expect(extent(capModel(size)).max.x, size).toBeLessThanOrEqual(ringRadius[size]);
  });

  it('puts a ring of light on the coils where the charge meter expects it', () => {
    const counts: number[] = [];
    for (const { part, mount, detail, geometry, muzzles, name } of models) {
      const coils = macCoils(part, mount);
      if (part.family !== 'mac') expect(coils, name).toEqual([]);
      if (part.family !== 'mac' || detail === 'far') continue;
      if (mount === 'fixed') counts.push(coils.length);
      const { position, glow } = geometry.attributes;
      for (const { x, radius, height } of coils) {
        expect(x).toBeLessThan(muzzles[0][0]);
        let lit = 0;
        for (let i = 0; i < position.count; i++)
          if (glow.getX(i) > 0 && Math.abs(position.getX(i) - x) < 0.005 * part.length)
            if (Math.abs(Math.hypot(position.getY(i), position.getZ(i) - height) - radius) < 1e-3 * part.length) lit++;
        expect(lit, `${name} at ${x.toFixed(1)} m`).toBeGreaterThan(8);
      }
    }
    // A longer gun has more coils.
    expect(counts).toEqual([...counts].sort((a, b) => a - b));
    expect(new Set(counts).size).toBe(counts.length);
  });

  it('builds a model once and shares it', () => {
    const gun = partById('chain-gun')!;
    expect(partModel(gun).geometry).toBe(partModel(gun, 'turret', 'near').geometry);
  });
});
