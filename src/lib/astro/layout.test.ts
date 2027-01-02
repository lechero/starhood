import { describe, expect, it } from 'vitest';
import { voyageSol } from '../flight/lagrange';
import { SystemLayout } from './layout';

describe('the place of one body', () => {
  it('is to the last bit what moving all of them gives, and moves none', () => {
    const layout = new SystemLayout(voyageSol), other = new SystemLayout(voyageSol);
    layout.updatePositions(2_460_000);
    const before = [...layout.abs];
    for (const jd of [2_451_545, 2_460_310.37, 2_470_000.5]) {
      other.updatePositions(jd);
      for (const { index, body } of layout.nodes) expect(layout.positionOf(index, jd), body.id).toEqual([...other.abs.subarray(index * 3, index * 3 + 3)]);
    }
    expect([...layout.abs]).toEqual(before);
    expect(layout.jd).toBe(2_460_000);
  });
});
