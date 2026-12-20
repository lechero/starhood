import { Mesh, Box3, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { mines } from '../../lib/flight/ship-belt';
import { atWorld, cycle, inOrbit, sites } from './catalog';
import { buildSite } from './model';
import { disposeModel } from './parts';

it('indexes each belt claim, two lunar bases and the three ports separately', () => {
  expect(new Set(sites.map((s) => s.id)).size).toBe(sites.length);
  expect(
    sites
      .filter(inOrbit)
      .map((s) => s.world)
      .sort(),
  ).toEqual(['earth', 'mars', 'moon']);
  expect(sites.filter((s) => s.world === 'moon' && !inOrbit(s))).toHaveLength(2);
  for (const mine of mines) expect(atWorld(mine.id)?.world).toBe(mine.id);
  expect(atWorld('sun')).toBeUndefined();
});

it.each(sites)('builds a finite $name model with reachable cameras and repeatable scrubbing', (site) => {
  const { root, shots, update } = buildSite(site);
  expect(shots[0].name).toBe('Overview');
  expect(new Set(shots.map((s) => s.name)).size).toBe(shots.length);
  let draws = 0,
    triangles = 0;
  root.traverse((m) => {
    if (!(m instanceof Mesh)) return;
    draws++;
    const g = m.geometry;
    triangles += (g.index ?? g.attributes.position).count / 3;
    for (const a of Object.values(g.attributes)) {
      if (!(a as { array: Float32Array }).array.every(Number.isFinite)) throw Error('Nonfinite ' + m.name);
    }
  });
  expect(draws).toBeGreaterThan(0);
  expect(draws).toBeLessThan(50);
  expect(triangles).toBeLessThan(200000);
  const sample = (t: number) => {
    update(t);
    root.updateMatrixWorld(true);
    const state: number[] = [];
    root.traverse((m) => state.push(...m.matrixWorld.elements, Number(m.visible)));
    return state;
  };
  const start = sample(2.5);
  expect(start.every(Number.isFinite)).toBe(true);
  expect(sample(15)).not.toEqual(start);
  expect(sample(2.5)).toEqual(start);
  const loop = sample(cycle + 2.5);
  expect(loop.every((x, i) => Math.abs(x - start[i]) < 1e-6)).toBe(true);
  for (const shot of shots) {
    expect([...shot.target, shot.az, shot.polar, shot.range].every(Number.isFinite)).toBe(true);
    expect(shot.range).toBeGreaterThan(0);
    if (shot.follow) expect(root.getObjectById(shot.follow.id) === shot.follow).toBe(true);
  }
  disposeModel(root);
});

it('clears Selene’s stacks before lowering the load and keeps the hoist attached', () => {
  const { root, update } = buildSite(sites.find((s) => s.id === 'selene')!);
  const bin = root.getObjectByName('Container')!,
    cables = root.getObjectByName('Hoist cables')!;
  const bounds = new Box3(),
    wire = new Box3();
  for (let t = 0; t <= cycle; t += 0.25) {
    update(t);
    root.updateMatrixWorld(true);
    bounds.setFromObject(bin, true);
    wire.setFromObject(cables, true);
    expect(wire.min.z).toBeCloseTo(bounds.max.z - 0.8, 4);
    if (bounds.min.x < 79) expect(bounds.min.z).toBeGreaterThan(22);
    expect(bounds.min.z).toBeGreaterThanOrEqual(-6.66);
    if (t === 18) expect(bounds.min.z).toBeCloseTo(-6.63, 2);
  }
  disposeModel(root);
});

it('touches down on the raised apron, cuts thrust and lifts off again', () => {
  const { root, update } = buildSite(sites[0]);
  const craft = root.getObjectByName('Swift lander')!;
  const jet = craft.getObjectByName('Descent engines')!;
  for (const time of [0, 9, 15, 21, 30]) {
    update(time);
    const landed = time >= 9 && time <= 21;
    const xyz = craft.getWorldPosition(new Vector3());
    expect(jet.visible).toBe(!landed);
    expect(xyz.z).toBeCloseTo(landed ? 0.71 : 52.71);
    if (landed) expect(xyz.toArray()).toEqual([60, -24, 0.71]);
  }
  disposeModel(root);
});
