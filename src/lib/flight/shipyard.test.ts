import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { Combat } from './combat';
import { Missile } from './missile';
import { Propagator } from './propagator';
import { ContactPlot } from './tracks';
import { type Signal, signatureRange } from './sensors';
import { blueprint } from './shipyard';

const zero: Vec3 = [0, 0, 0];
const ship: Signal = { id: 1, position: [1e8, 0, 0], burn: 0, pulse: null };
const start = { position: ship.position, velocity: zero, elapsed: 0, impact: null };
const enemy: Signal = { ...ship, id: -1, position: [1e8 + 14000, 0, 0] };

describe('fitted weapons', () => {
  it('checks range without withdrawing ammunition or disclosing a hidden velocity', () => {
    const plot = new ContactPlot(),
      combat = new Combat(plot, String);
    plot.observe(0, zero, [ship], [{ ...enemy, position: [1e8 + 60000, 0, 0] }]);
    expect(
      combat.fireBattery(1, 1, start, zero, () => {
        throw Error('out of range');
      }),
    ).toBe(false);
    expect(combat.unit(1).stock).toBe(4);
    expect(combat.fire(1, 1, start, zero)).toBe(true);
  });

  it('resolves both MAC crossings even with armed PD, with armor applied to the actual hit', () => {
    const plot = new ContactPlot(),
      combat = new Combat(plot, String);
    const g = new Propagator(sol, J2000);
    combat.refit(1, { ...blueprint('Cruiser'), battery: 'mac', module: 'Plating' });
    plot.observe(0, zero, [ship], [enemy]);
    expect(combat.fireBattery(1, 1, start, zero, () => zero)).toBe(true);
    for (let t = 5; t <= 65; t += 5) combat.step(t, g, zero, [ship], [enemy], () => zero);
    expect(combat.unit(-1).hull).toBe(58);
    expect(combat.unit(1).hull).toBe(61);
    expect(combat.unit(1).defense.bursts).toBe(3);
    expect(combat.unit(-1).defense.bursts).toBe(2);
  });

  it('keeps a ballistic shot on its original vector after the target turns', () => {
    const g = new Propagator(sol, J2000);
    const round = new Missile(1, 1, -1, start, enemy.position, zero, { kind: 'mac', damage: 42, targetVelocity: zero });
    let result = null;
    for (let t = 5; t <= 130; t += 5) result = round.step(g, t, [enemy.position[0], t * 15, 0], true, zero);
    expect(result).toBe('expired');
    expect(round.thrust).toBe(0);
    expect(round.fuel).toBe(0);
    expect(Math.abs(round.state.position[1])).toBeLessThan(1);
  });

  it('stops a slug at an intervening planet', () => {
    const g = new Propagator(sol, J2000);
    const [x, y, z] = g.position(3 * g.layout.indexOf('earth'));
    const aim: Vec3 = [x + 10000, y, z];
    const shot = new Missile(1, 1, -1, { ...start, position: [x - 10000, y, z] }, aim, zero, {
      kind: 'mac',
      damage: 42,
      targetVelocity: zero,
    });
    let result = null;
    for (let t = 5; !result && t <= 60; t += 5) result = shot.step(g, t, aim, true, zero);
    expect(result).toBe('surface');
    expect(shot.state.impact).toBe('Earth');
  });

  it('lets point defense intercept a guided heavy torpedo', () => {
    const g = new Propagator(sol, J2000);
    const plot = new ContactPlot(),
      combat = new Combat(plot, String);
    plot.observe(0, zero, [ship], [enemy]);
    combat.refit(1, blueprint('Cruiser'));
    expect(combat.fireBattery(1, 1, start, zero, () => zero)).toBe(true);
    expect(combat.unit(1).stock).toBe(2);
    for (let t = 5; t <= 500; t += 5) combat.step(t, g, zero, [ship], [enemy], () => zero);
    expect(combat.unit(-1).defense.bursts).toBe(1);
    expect(combat.unit(-1).hull).toBe(100);
  });

  it('only masks a coasting ship and preserves the last passive fix', () => {
    expect(signatureRange({ ...ship, quiet: 4500, burn: 1 })).toBeGreaterThan(1e6);
    const plot = new ContactPlot();
    plot.observe(0, zero, [enemy], [ship]);
    plot.observe(5, zero, [enemy], [{ ...ship, quiet: 4500 }]);
    expect(plot.trackFor(ship.id)).toMatchObject({ live: false, time: 0 });
  });
});
