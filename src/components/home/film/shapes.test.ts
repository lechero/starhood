import { InstancedBufferGeometry } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';

import { shapeOf } from '../plain-shape';
import { type Built, buffers, build } from './shapes';

describe('what the worker builds for the film', () => {
  let built: Built;
  beforeAll(async () => {
    built = await build(true);
  }, 60_000);

  it('comes across to the page whole', () => {
    const sent = structuredClone(built, { transfer: buffers(built) as ArrayBuffer[] });
    const drones = Object.values(sent.drones);
    for (const shape of [
      sent.ring,
      sent.port,
      sent.moonlet,
      sent.yard,
      sent.shuttle,
      sent.claim,
      sent.station,
      ...drones,
      ...sent.ore,
    ]) {
      const drawn = shapeOf(shape);
      const at = drawn.getAttribute('position');
      expect(at.count).toBeGreaterThan(20);
      expect(Array.from(at.array).every(Number.isFinite)).toBe(true);
      expect(drawn.getAttribute('normal').count).toBe(at.count);
      if (drawn.index) expect(Math.max(...Array.from(drawn.index.array).slice(0, 50_000))).toBeLessThan(at.count);
    }
    // The rock before its face was cut has a corner for every one of the cut rock.
    const claim = shapeOf(sent.claim);
    for (const name of ['rough', 'roughNormal'])
      expect(claim.getAttribute(name).count).toBe(claim.getAttribute('position').count);
    // A phone draws all of this at once with the ship.
    expect(shapeOf(sent.station).getAttribute('position').count / 3).toBeLessThan(32_000);
    for (const drone of drones) expect(shapeOf(drone).getAttribute('position').count / 3).toBeLessThan(3_000);
    expect(sent.ore).toHaveLength(2);
    // How far along its vein every place is, from where the drones hear it to the end.
    for (const vein of sent.ore) {
      const mark = shapeOf(vein).getAttribute('mark');
      const far = Array.from({ length: mark.count }, (_, i) => mark.getY(i));
      expect(Math.min(...far)).toBeLessThan(0.02);
      expect(Math.max(...far)).toBeCloseTo(1, 3);
    }

    expect(sent.logo.sheet).toHaveLength(sent.logo.wide * sent.logo.high * 4);

    // Every rock of the Belt has its own seat.
    expect(sent.belt.reduce((sum, { count }) => sum + (count ?? 0), 0)).toBe(150);
    for (const rocks of sent.belt) {
      const drawn = shapeOf(rocks) as InstancedBufferGeometry;
      expect(drawn.instanceCount).toBe(rocks.count);
      expect(drawn.getAttribute('seat').count).toBe(rocks.count);
      expect('isInstancedBufferAttribute' in drawn.getAttribute('seat')).toBe(true);
      expect('isInstancedBufferAttribute' in drawn.getAttribute('position')).toBe(false);
    }
  });
});
