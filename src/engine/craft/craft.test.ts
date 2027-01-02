import { describe, expect, it } from 'vitest';
import { partById } from '../../lib/fitting/components';
import { frameFor } from '../fitting/fleet-frames';
import { craftGeometry } from './hulls';
import { craftIds, craftPlans, readyCraft } from './plans';

describe.each(craftIds)('%s', (id) => {
  const plan = craftPlans[id];
  const mesh = craftGeometry(id);
  mesh.computeBoundingBox();
  const { min, max } = mesh.boundingBox!;

  it('is as long in her plan as in her mesh', () => {
    expect(Math.abs(max.x - min.x - plan.mesh) / plan.mesh).toBeLessThan(0.005);
  });

  it('is one sound mesh with a coarser build for parked rows', () => {
    for (const name of ['position', 'normal', 'color', 'glow'])
      expect([...mesh.getAttribute(name).array].every(Number.isFinite)).toBe(true);
    expect(mesh.index!.count / 3).toBeLessThan(60_000);
    expect(craftGeometry(id, { detail: 0.4 }).index!.count).toBeLessThan(mesh.index!.count * 0.7);
  });

  it('carries her guns and bays on the hull', () => {
    expect(partById(plan.gun.part)).toBeDefined();
    const places = [...plan.guns, ...plan.bays.map((bay) => bay.at)];
    for (const [x, y, z] of places) {
      expect(x).toBeGreaterThan(min.x);
      expect(x).toBeLessThan(max.x);
      expect(Math.abs(y)).toBeLessThanOrEqual(max.y);
      expect(z).toBeGreaterThan(min.z - 0.1);
      expect(z).toBeLessThan(max.z + 0.1);
    }
    // Ids are in saves, so no two rooms may share one.
    expect(new Set(plan.bays.map((bay) => bay.id)).size).toBe(plan.bays.length);
  });

  it('has a plan view with the bow at the right', () => {
    const { outline } = plan;
    expect(outline.length % 2).toBe(0);
    expect(outline[0]).toBeGreaterThan(44);
    expect(outline.every((v) => Math.abs(v) <= 100)).toBe(true);
  });
});

it('gives every finished craft a frame on the fitting screen', () => {
  for (const id of readyCraft) expect(frameFor(id)).toBeDefined();
});
