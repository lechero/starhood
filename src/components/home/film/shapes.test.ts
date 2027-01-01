import { InstancedBufferGeometry } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';

import { shapeOf } from './built';
import { type Built, buffers, build } from './shapes';

describe('what the worker builds for the film', () => {
  let built: Built;
  beforeAll(async () => {
    built = await build(true);
  }, 60_000);

  it('comes across to the page whole', () => {
    const sent = structuredClone(built, { transfer: buffers(built) as ArrayBuffer[] });
    for (const shape of [sent.ship, sent.ring, sent.port, sent.moonlet, sent.yard, sent.shuttle, sent.claim]) {
      const drawn = shapeOf(shape);
      const at = drawn.getAttribute('position');
      expect(at.count).toBeGreaterThan(20);
      expect(Array.from(at.array).every(Number.isFinite)).toBe(true);
      expect(drawn.getAttribute('normal').count).toBe(at.count);
      if (drawn.index) expect(Math.max(...Array.from(drawn.index.array).slice(0, 50_000))).toBeLessThan(at.count);
    }
    expect(sent.lamps.length).toBeGreaterThan(0);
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
