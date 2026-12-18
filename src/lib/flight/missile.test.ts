import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { Missile, MISSILE_FUEL, MISSILE_G, MISSILE_LIFE } from './missile';
import { Propagator, type State, subtract } from './propagator';
import { FlightSimulation } from './simulation';

const start: State = { position: [1e8, 0, 0], velocity: [0, 28, 0], elapsed: 0, impact: null };
const goal: Vec3 = [1e8 + 250000, 0, 0];
const earth: Vec3 = [0, 0, 0];
const gravity = () => new Propagator(sol, J2000);

describe('independent missile flights', () => {
  it('inherits the launch state, burns its own fuel then coasts under gravity', () => {
    const g = gravity(),
      m = new Missile(1, 1, -1, start, goal, earth);
    const before = structuredClone(start);
    expect(m.state).toEqual(start);
    for (let i = 5; i <= 250; i += 5) {
      expect(m.step(g, i, [goal[0], 28 * i, 0], true, earth)).toBeNull();
      expect(m.thrust).toBeLessThanOrEqual(MISSILE_G + 1e-8);
    }
    expect(start).toEqual(before);
    expect(m.fuel).toBeGreaterThan(0);
    expect(m.fuel).toBeLessThan(MISSILE_FUEL);
    expect(m.thrust).toBe(0);
    const fuel = m.fuel;
    const velocity = [...m.state.velocity];
    m.step(g, 255, [goal[0], 28 * 255, 0], true, earth);
    expect(m.fuel).toBe(fuel);
    expect(m.state.velocity).not.toEqual(velocity);
    expect(m.trail[0].position).toEqual(before.position);
    expect(m.trail.at(-1)!.position).toEqual(m.state.position);
  });
  it('previews two minutes of coasting without spending fuel or moving the missile', () => {
    const m = new Missile(1, 1, -1, start, goal, earth);
    const g = gravity();
    const path = m.forecast(g);
    expect(path.length).toBe(12);
    expect(m.state).toEqual(start);
    expect(m.fuel).toBe(MISSILE_FUEL);
    expect(m.trail).toHaveLength(1);
    m.fuel = 0;
    for (let t = 10; t <= 120; t += 10) m.step(g, t, goal, false, earth);
    expect(m.state.position).toEqual(path.at(-1)!.position);
    expect(m.forecast(g)).not.toBe(path);
  });

  it('coasts with an empty tank and expires without a hit', () => {
    const g = gravity(),
      m = new Missile(1, 1, -1, start, goal, earth);
    m.fuel = 0.01;
    m.step(g, 5, goal, false, earth);
    expect(m.fuel).toBe(0);
    for (let t = 10; t < MISSILE_LIFE; t += 5) expect(m.step(g, t, goal, false, earth)).toBeNull();
    expect(m.thrust).toBe(0);
    expect(m.step(g, MISSILE_LIFE, goal, false, earth)).toBe('expired');
    expect(m.trail.length).toBeLessThanOrEqual(120);
  });
  it('does not steer toward unobserved changes in the target position', () => {
    const g = gravity();
    const a = new Missile(1, 1, -1, start, goal, earth);
    const b = new Missile(2, 1, -1, start, goal, earth);
    for (let t = 5; t <= 50; t += 5) {
      a.step(g, t, goal, false, earth);
      b.step(g, t, [goal[0], -100 * t, t], false, earth);
    }
    expect(a.state).toEqual(b.state);
    expect(a.fuel).toBe(b.fuel);
    a.step(g, 55, goal, true, earth);
    b.step(g, 55, [goal[0], -5500, 55], true, earth);
    expect(a.state.position).not.toEqual(b.state.position);
  });
  it('checks the swept path against a moving target between updates', () => {
    const p: Vec3 = [1e8 + 450, 0, 0];
    const m = new Missile(1, 1, -1, { ...start, velocity: [180, 0, 0] }, p, earth);
    expect(m.step(gravity(), 5, [p[0], 15, 0], true, earth)).toBe('hit');
  });
  it('can strike a decoy but still hits a ship that moves too late to clear the blast', () => {
    const aim: Vec3 = [1e8 + 450, 0, 0];
    const pass = (distance: number) => {
      const target: Vec3 = [aim[0], distance, 0];
      const m = new Missile(1, 1, -1, { ...start, velocity: [180, 0, 0] }, target, earth);
      return m.step(gravity(), 5, target, true, earth, aim);
    };
    expect(pass(290)).toBe('evaded');
    expect(pass(50)).toBe('hit');
  });
  it('ends a flight on a planet before reaching a contact on the far side', () => {
    const ship = new FlightSimulation(sol, 'earth', J2000);
    const g = ship.gravity;
    const index = g.layout.indexOf('earth') * 3;
    const centre = g.position(index);
    const aim = subtract(centre, ship.relativePosition());
    const m = new Missile(1, 1, -1, ship.state, aim, centre);
    let result = null;
    for (let t = 5; t <= 500 && !result; t += 5) {
      g.seek(t);
      const current = g.position(index);
      result = m.step(g, t, subtract(current, subtract(ship.state.position, centre)), true, current);
    }
    expect(result).toBe('surface');
    expect(m.state.impact).toBe('Earth');
  });
});
