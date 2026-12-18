import { describe, expect, it } from 'vitest';
import { Attitude } from './attitude';

describe('automatic attitude', () => {
  it('turns smoothly in three dimensions independent of prior attitude', () => {
    const a = new Attitude(Math.PI / 3);
    a.turn([1, 0, 0], [0, 0, 1], 0.5);
    expect(a.angles().pitch).toBeCloseTo(45);
    a.turn([1, 0, 0], [-1, 0, 0], 0.5);
    expect(a.forward.x).toBeCloseTo(0);
    a.turn([1, 0, 0], [-1, 0, 0], 1);
    expect(a.forward.x).toBeCloseTo(-1);
  });

  it('aligns to an out-of-plane engine vector through either pole', () => {
    const a = new Attitude(0);
    a.align([0, 0, 2]);
    expect(a.angles().pitch).toBeCloseTo(90);
    a.align([0, 0, -1]);
    expect(a.angles().pitch).toBeCloseTo(-90);
    expect(a.orientation.length()).toBeCloseTo(1, 12);
  });
});
