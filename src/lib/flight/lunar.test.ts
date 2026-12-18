import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import { planLunarFlyby } from './lunar';
import { FlightSimulation } from './simulation';

describe('lunar planning and flight', () => {
  it.each([
    [J2000, 2],
    [2461392, 3],
    [2461380, 4],
  ])(
    'reaches the moving Moon at epoch %d in about %d days',
    (epoch, days) => {
      const sim = new FlightSimulation(sol, 'earth', epoch);
      sim.advance(0.025);
      const start = structuredClone(sim.state);
      const plan = planLunarFlyby(sol, { state: sim.state, epoch, days });
      expect(sim.state).toEqual(start);
      expect(plan.altitude).toBeGreaterThan(500);
      expect(plan.altitude).toBeLessThan(15000);
      expect(Math.hypot(...plan.deltaV)).toBeLessThan(4);
      expect(Math.hypot(...plan.moonPath[0].map((x, i) => x - plan.moonPath.at(-1)![i]))).toBeGreaterThan(100000);
      sim.execute(plan);
      for (let n = 0; n < 2000 && !sim.paused; n++) sim.advance(0.03367);
      expect(sim.state.impact).toBeNull();
      expect(sim.transfer?.phase).toBe('arrived');
      expect(sim.paused).toBe(true);
      expect(sim.state.elapsed).toBe(plan.encounter);
      const altitude = Math.hypot(...sim.moonRelative()) - sol.bodies.find((b) => b.id === 'moon')!.radiusKm;
      expect(Math.abs(plan.altitude - altitude)).toBeLessThan(50);
      expect(sim.rate).toBe(120);
    },
    15000,
  );

  it('lets the pilot override a queued burn without changing position or keeping fast warp', () => {
    const sim = new FlightSimulation(sol, 'earth', J2000);
    sim.execute({ departure: 1, encounter: 100, deltaV: [1, 2, 3], path: [], moonPath: [], altitude: 1234 });
    sim.controls.add('thrust');
    sim.advance(0.05);
    expect(sim.transfer).toBeNull();
    expect(sim.state.elapsed).toBe(6);
    expect(sim.telemetry().speed).toBeLessThan(5.5);
  });
});
