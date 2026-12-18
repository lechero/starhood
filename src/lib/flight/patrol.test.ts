import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import { Patrol } from './patrol';
import { type Signal, transmit } from './sensors';
const zero: Vec3 = [0, 0, 0];
const patrol = (close = false) => new Patrol(-1, 0, 398600, 18000, 125000, 0, close);
const friend: Signal = { id: 1, position: [500000, 0, 0], burn: 0, pulse: null };

describe('orbital patrol decisions', () => {
  it('holds a distant orbit until a detectable engine or pulse prompts investigation', () => {
    const ai = patrol(),
      self = ai.signal(0, zero);
    ai.decide(0, self, [friend]);
    expect(ai.arrival).toBe(Infinity);
    ai.decide(0, self, [{ ...friend, pulse: transmit(friend, [self], 0) }]);
    expect(ai.arrival).toBeGreaterThan(0);
    expect(Number.isFinite(ai.arrival)).toBe(true);
    expect(ai.signal(0, zero).position).toEqual(self.position);
    expect(ai.signal(0, zero).burn).toBe(1);
    const mid = ai.signal(ai.arrival / 2, zero);
    expect(mid.burn).toBe(0);
    expect(Math.hypot(...mid.position)).toBeLessThan(125000);
    const end = ai.arrival;
    expect(ai.signal(end, zero).position[0]).toBeCloseTo(-18000, 6);
    expect(ai.signal(end, zero).burn).toBe(1);
    expect(Math.hypot(...ai.signal(end + 3600, zero).position)).toBeCloseTo(18000);
  });
  it('breaks away from close contacts, scans on loss and observes its cooldown', () => {
    const ai = patrol(true);
    ai.decide(0, ai.signal(0, zero), [{ ...friend, position: [1000, 0, 0] }]);
    expect(Number.isFinite(ai.arrival)).toBe(true);
    const self = ai.signal(1800, zero);
    ai.decide(1800, self, [friend]);
    expect(self.pulse?.time).toBe(1800);
    expect(self.pulse?.echoes.has(1)).toBe(true);
    const next = ai.signal(3600, zero);
    ai.decide(3600, next, []);
    expect(next.pulse?.time).toBe(1800);
    expect(Math.hypot(...ai.signal(ai.arrival, zero).position)).toBeCloseTo(125000);
  });
});
