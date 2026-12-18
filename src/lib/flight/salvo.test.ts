import { describe, expect, it } from 'vitest';
import { sol } from '../../data/sol';
import { J2000 } from '../astro/constants';
import type { Vec3 } from '../astro/kepler';
import { Combat } from './combat';
import { Propagator } from './propagator';
import { RELOAD, Salvos, timing } from './salvo';
import type { Signal } from './sensors';
import { ContactPlot } from './tracks';

const group = [
  { id: 1, distance: 13000 },
  { id: 2, distance: 22000 },
];
const zero: Vec3 = [0, 0, 0];
const ship = (id: number, x: number): Signal => ({
  id,
  burn: 0,
  pulse: null,
  position: [1e8 + x, 0, 0],
});

describe('salvo orders', () => {
  it('uses the same five-second launch slots for both sides and supports simultaneous fire', () => {
    const synced = timing(group, true);
    expect(synced[0].delay).toBeGreaterThan(0);
    expect(synced[0].delay % 5).toBe(0);
    expect(synced[1].delay).toBe(0);
    expect(Math.abs(synced[1].eta - synced[0].eta)).toBeLessThanOrEqual(2.5);
    expect(timing(group, false).map((shot) => shot.delay)).toEqual([0, 0]);
    const orders = new Salvos();
    const enemy = orders.schedule(
      0,
      1,
      group.map((m) => ({ ...m, id: -m.id })),
      1,
      true,
    );
    expect(orders.friendly()).toEqual([]);
    expect(orders.cancel(enemy)).toBe(false);
    const fired: number[] = [];
    orders.dispatch(0, (_, shot) => !!fired.push(shot.owner));
    expect(fired).toEqual([-2]);
    orders.dispatch(synced[0].delay, (_, shot) => !!fired.push(shot.owner));
    expect(fired).toEqual([-2, -1]);
    expect(orders.pending).toBe(false);
  });

  it('drops a disabled launcher and only cancels orders for the destroyed target', () => {
    const orders = new Salvos();
    orders.schedule(0, -1, group, 2, false);
    const other = orders.schedule(
      0,
      -2,
      group.map((m) => ({ ...m, id: m.id + 2 })),
      3,
      false,
    );
    orders.removeShip(1);
    expect(orders.has(1)).toBe(false);
    expect(orders.has(2)).toBe(true);
    orders.removeShip(-1);
    expect(orders.has(2)).toBe(false);
    expect(orders.friendly().map((order) => order.number)).toEqual([other]);
    orders.dispatch(0, (_, shot) => shot.owner === 3);
    expect(orders.friendly()[0].shots.map((s) => [s.owner, s.at])).toEqual([
      [3, RELOAD],
      [3, RELOAD * 2],
    ]);
    expect(orders.cancel(other)).toBe(true);
    expect(orders.pending).toBe(false);
  });

  it('refuses invalid wave counts and insufficient magazines before spending any rounds', () => {
    const plot = new ContactPlot();
    const combat = new Combat(plot, String);
    const allies = [ship(1, 0), ship(2, 2000)];
    plot.observe(0, zero, allies, [ship(-1, 18000)]);
    combat.unit(2).rounds = 2;
    for (const waves of [-1, 0, 1.5, 3, 4]) {
      expect(combat.order(new Set([1, 2]), 1, 0, allies, waves, true, zero, () => zero)).toBe(false);
    }
    expect(combat.unit(1).rounds).toBe(6);
    expect(combat.unit(2).rounds).toBe(2);
    expect(combat.active).toBe(false);
  });

  it('lets the other launcher finish when one ship leaves range between waves', () => {
    const plot = new ContactPlot();
    const combat = new Combat(plot, String);
    const gravity = new Propagator(sol, J2000);
    const allies = [ship(1, 0), ship(2, 2000)];
    const patrols = [ship(-1, 18000)];
    plot.observe(0, zero, allies, patrols);
    combat.order(new Set([1, 2]), 1, 0, allies, 2, false, zero, () => zero);
    allies[0] = ship(1, 600000);
    for (let t = 5; t <= RELOAD; t += 5) {
      plot.observe(t, zero, allies, patrols);
      combat.step(t, gravity, zero, allies, patrols, () => zero);
    }
    expect(combat.unit(1).rounds).toBe(5);
    expect(combat.unit(2).rounds).toBe(4);
    const report = combat.snapshot(2, 1, RELOAD, allies[1].position, false, gravity);
    expect(report.orders).toHaveLength(0);
    expect(report.events.some((e) => e.message.includes('Out of range'))).toBe(true);
  });
});
