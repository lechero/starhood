import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { Combat } from './combat';
import { Defense, EVADE_DURATION, EVADE_RANGE, PD_RANGE, PD_RECOVERY, sidestep } from './defense';
import { Missile } from './missile';
import { Propagator, type State } from './propagator';
import type { Signal } from './sensors';
import { ContactPlot } from './tracks';

const earth: Vec3 = [0, 0, 0];
const ship: Signal = { id: 1, position: [1e8, 0, 0], burn: 0, pulse: null };
const state: State = { position: ship.position, velocity: [0, 30, 0], elapsed: 0, impact: null };

function incoming(number: number, distance: number, target = ship.id) {
  const start = { ...state, position: [ship.position[0] + distance, 0, 0] as Vec3 };
  return new Missile(number, -1, target, start, ship.position, earth);
}

describe('ship defenses', () => {
  it('only shares batteries with nearby living fleetmates who have authorized cover', () => {
    const combat = new Combat(new ContactPlot(), String);
    const target = { ...ship, fleet: 1 };
    const teammate = { ...ship, id: 2, fleet: 1 };
    const outsider = { ...ship, id: 3, fleet: 2 };
    const distant = { ...ship, id: 4, fleet: 1, position: [1e8 + PD_RANGE + 1, 0, 0] as Vec3 };
    const side = [target, teammate, outsider, distant];
    expect(combat.escorts(0, target, side)).toEqual([teammate]);
    expect(combat.escorts(0, ship, side)).toEqual([]);
    const escort = combat.unit(2);
    escort.defense.cover = false;
    expect(combat.escorts(0, target, side)).toEqual([]);
    escort.defense.cover = true;
    escort.defense.pd = false;
    expect(combat.escorts(0, target, side)).toEqual([]);
    escort.defense.pd = true;
    escort.defense.intercept(0, 10);
    expect(combat.escorts(1, target, side)).toEqual([]);
    expect(combat.escorts(PD_RECOVERY, target, side)).toEqual([teammate]);
    escort.hull = 0;
    expect(combat.escorts(PD_RECOVERY, target, side)).toEqual([]);
  });

  it('requires actual missile range and spends just the closest escort’s burst', () => {
    const g = new Propagator(sol, J2000);
    const plot = new ContactPlot();
    const combat = new Combat(plot, String);
    const target = { ...ship, id: -1, fleet: -1, position: [1e8 + 3000, 0, 0] as Vec3 };
    const near = { ...target, id: -2, position: [1e8 + 3550, 0, 0] as Vec3 };
    const far = { ...target, id: -3, position: [1e8 + 3800, 0, 0] as Vec3 };
    const enemies = [target, near, far];
    combat.unit(-1).defense.pd = false;
    combat.unit(-1).defense.evade = false;
    plot.observe(0, earth, [ship], enemies);
    expect(combat.fire(1, 1, { ...state, velocity: [0, 0, 0] }, earth)).toBe(true);
    combat.step(5, g, earth, [ship], enemies, () => [0, 0, 0]);
    expect(combat.unit(-2).defense.bursts).toBe(2);
    for (let t = 10; t <= 25; t += 5) combat.step(t, g, earth, [ship], enemies, () => [0, 0, 0]);
    expect(combat.unit(-1).defense.bursts).toBe(2);
    expect(combat.unit(-2).defense.bursts).toBe(1);
    expect(combat.unit(-3).defense.bursts).toBe(3); // Carrier kept its full screen.
    const event = combat.snapshot(1, 1, 25, ship.position, false, g).events.find((e) => e.beam && e.danger);
    expect(event?.beam).toEqual(near.position);
    expect(event?.message).toContain('H2 PD intercepted M1 for H1');
  });
  it('respects hold fire, the ring boundary, recharge and a finite magazine', () => {
    const d = new Defense(false);
    d.pd = false;
    expect(d.intercept(0, PD_RANGE - 1)).toBe(false);
    d.pd = true;
    expect(d.intercept(0, PD_RANGE + 1)).toBe(false);
    expect(d.intercept(0, PD_RANGE)).toBe(true);
    expect(d.intercept(PD_RECOVERY - 1, 200)).toBe(false);
    expect(d.intercept(PD_RECOVERY, 200)).toBe(true);
    expect(d.intercept(3 * PD_RECOVERY, 200)).toBe(false);
    expect(d.snapshot(0).bursts).toBe(0);
    d.service();
    expect(d.depleted).toBe(false);
    expect(d.intercept(3 * PD_RECOVERY, 200)).toBe(true);
  });

  it('reserves the battery for the closest missile and diverts only one other seeker', () => {
    const d = new Defense(true);
    const far = incoming(1, EVADE_RANGE + 1);
    const next = incoming(2, 8000);
    const closest = incoming(3, 5000);
    const otherShip = incoming(4, 4200, 2);
    expect(d.respond(0, ship, [far, otherShip, next])).toBeUndefined();
    expect(d.respond(5, ship, [far, otherShip, next, closest])).toBe(2);
    const actual = d.position(ship.position, 205);
    expect(d.decoy(actual, 205, 2)).toEqual(ship.position);
    expect(d.decoy(actual, 205, 3)).toBeUndefined();
    expect(d.respond(205, ship, [closest], true)).toBeUndefined();
    expect(d.snapshot(205).packs).toBe(1);
  });

  it('rejects unseen threats and cannot spend a third maneuver pack before service', () => {
    const d = new Defense(false);
    const hidden = incoming(1, 100000);
    hidden.trail.length = 0;
    expect(d.respond(0, ship, [hidden], true)).toBeUndefined();
    expect(d.respond(0, ship, [incoming(2, 5000)], true)).toBe(2);
    expect(d.respond(EVADE_DURATION, ship, [incoming(3, 5000)], true)).toBe(3);
    expect(d.respond(2 * EVADE_DURATION, ship, [incoming(4, 5000)], true)).toBeUndefined();
    d.service();
    expect(d.snapshot(2 * EVADE_DURATION).packs).toBe(2);
  });

  it('reflects the lateral burn on return and recovers the original velocity without altering the route', () => {
    const d = new Defense(false);
    d.respond(0, ship, [incoming(1, 8000)], true);
    const outward = d.state({ ...state, elapsed: 100 });
    const inward = d.state({ ...state, elapsed: 300 });
    expect(outward.position).toEqual(inward.position);
    expect(outward.velocity[1] - state.velocity[1]).toBeCloseTo(state.velocity[1] - inward.velocity[1]);
    expect(sidestep(200).speed).toBe(0);
    expect(d.signal(ship, 200).burn).toBeCloseTo(3);
    const returned = { ...state, elapsed: EVADE_DURATION };
    expect(d.state(returned)).toBe(returned);
    expect(d.signal(ship, EVADE_DURATION)).toBe(ship);
  });

  it('does not disclose the position or defense status of a patrol lost after launch', () => {
    const g = new Propagator(sol, J2000);
    const plot = new ContactPlot();
    const combat = new Combat(plot, () => 'Aster');
    const patrol = { ...ship, id: -1, position: [ship.position[0] + 3000, 0, 0] as Vec3 };
    plot.observe(0, earth, [ship], [patrol]);
    expect(combat.fire(1, 1, state, earth)).toBe(true);
    plot.observe(5, earth, [], [patrol]);
    combat.step(5, g, earth, [], [patrol], () => state.velocity);
    const report = combat.snapshot(1, 1, 5, ship.position, false, g);
    expect(report.missiles).toHaveLength(0);
    expect(report.targetHull).toBeNull();
    expect(report.targetEvading).toBe(false);
    expect(report.events[0].message).toBe('M1 lost');
    expect(report.events[0].beam).toBeUndefined();
    expect(report.events[0].impact).toBeUndefined();
  });
});
