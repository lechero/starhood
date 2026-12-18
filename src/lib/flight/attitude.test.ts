import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { Attitude } from './attitude';
import { FlightSimulation } from './simulation';

describe('body-frame controls', () => {
  it('banks without changing the thrust axis, then pitches along the banked axis', () => {
    const a = new Attitude(0);
    a.rotate(0, 0, Math.PI / 2);
    expect(a.forward.x).toBeCloseTo(1);
    expect(a.angles().roll).toBeCloseTo(90);
    a.rotate(Math.PI / 2, 0, 0);
    expect(a.forward.y).toBeCloseTo(-1);
    expect(a.forward.z).toBeCloseTo(0);
  });

  it('stays normalized through repeated loops and aligns to out-of-plane velocity', () => {
    const a = new Attitude(0);
    for (let i = 0; i < 10000; i++) a.rotate(0.08, -0.01, 0.07);
    expect(a.orientation.length()).toBeCloseTo(1, 12);
    a.align([0, 0, 2]);
    expect(a.angles().pitch).toBeCloseTo(90);
    a.align([0, 0, -1]);
    expect(a.forward.z).toBeCloseTo(-1);
  });

  it('applies pitched thrust to vertical velocity and the trajectory', () => {
    const f = new FlightSimulation(sol, 'earth', J2000);
    f.controls.add('pitchUp');
    for (let i = 0; i < 6; i++) f.advance(0.1);
    f.controls.clear();
    expect(f.prograde).toBe(false);
    const before = f.relativeVelocity()[2];
    f.controls.add('thrust');
    f.advance(0.1);
    expect(f.relativeVelocity()[2] - before).toBeCloseTo(0.045, 3);
    expect(f.predict().points[90][2]).toBeGreaterThan(100);
    f.controls.clear();
    f.prograde = true;
    f.advance(0.1);
    expect(f.telemetry().pitch).toBeGreaterThan(0);
  });
});
