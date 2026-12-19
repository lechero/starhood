import { describe, it, expect } from 'vitest';
import { sol } from '../../data/sol';
import { availableDeltaV, fuelAt } from '../flight/fuel';
import { matchesDeparture, afterStop, onwardOrder } from '../flight/route';
import { planCourse } from '../flight/navigation';
import { advance, buy, cancel, newRun, profile, quote, sell, shipmentOrder, launch } from './delivery';
import { Lanes, locationAt, terminals } from './traffic';

describe('freight service', () => {
  it('changes the propellant budget at the same departure and keeps the hold through refueling', () => {
    const plans = [0, 20, 40].map((tonnes) => {
      const order = shipmentOrder(quote(newRun(), 'Hauler', tonnes), 0, 1);
      return planCourse(sol, order);
    });
    const budget = plans.map((c) => availableDeltaV(c.startFuel, c.mass));
    expect(budget[0]).toBeCloseTo(286.283, 3);
    expect(budget[1]).toBeCloseTo(158.131, 3);
    expect(budget[2]).toBeCloseTo(110.458, 3);
    expect(plans[0].fuelUsed).toBeLessThan(plans[1].fuelUsed);
    expect(plans[1].fuelUsed).toBeLessThan(plans[2].fuelUsed);
    for (const c of plans) {
      expect(c.arrival).toBe(plans[0].arrival);
      expect(fuelAt(c, c.arrival)).toBeCloseTo(c.startFuel - c.fuelUsed, 5);
      expect(fuelAt(c, c.flip)).toBeCloseTo(fuelAt(c, c.cutoff));
      const stop = { course: c, refuel: true };
      expect(afterStop(stop)).toBe(30000);
      expect(onwardOrder(0, stop, 'earth', 1, false).mass).toEqual(c.mass);
    }
    expect(matchesDeparture(plans[1], shipmentOrder(quote(newRun(), 'Hauler', 1), 0, 1))).toBe(false);
    expect(availableDeltaV(20000, profile('Frigate', 0))).toBe(availableDeltaV(20000));
  });
  it('guards the ledger against negative loads, forged quotes, duplicates, insufficient stock and overdrafts', () => {
    const r = newRun();
    for (const t of [-1, 0, 1.3, 6, 41, NaN]) expect(buy(r, quote(r, 'Hauler', t))).toBe(r);
    const job = quote(r, 'Hauler', 1);
    const empty = { ...r, stock: { earth: 0, moon: 0 } };
    expect(buy(empty, job)).toBe(empty);
    expect(buy(r, { ...job, cost: 0 })).toBe(r);
    expect(buy(r, { ...job, proceeds: 400 })).toBe(r);
    const paid = buy(r, job);
    expect(buy(paid, job)).toBe(paid);
    const refund = cancel(paid, job.id);
    expect(refund.credits).toBe(1000);
    expect(refund.stock).toEqual(r.stock);
    expect(cancel(refund, job.id)).toBe(refund);
    expect(buy(refund, job)).toBe(refund);
  });
  it('only pays for a confirmed arrival at the quoted berth and can fly back', () => {
    let r = newRun();
    for (const goal of [1100, 1160]) {
      const job = quote(r, 'Hauler', 1);
      const course = planCourse(sol, shipmentOrder(job, r.time, 1));
      const before = r.credits;
      r = buy(r, job);
      expect(r.credits).toBe(before - job.cost);
      expect(sell(r, job.id)).toBe(r);
      expect(launch(r, job.id, { ...course, slot: 7 })).toBe(r);
      r = launch(r, job.id, course);
      expect(cancel(r, job.id)).toBe(r);
      expect(buy(r, quote(r, 'Courier', 1))).toBe(r);
      r = advance(r, course.arrival - 1);
      expect(sell(r, job.id)).toBe(r);
      r = advance(r, course.arrival + 100);
      expect(sell(r, job.id + 1)).toBe(r);
      r = sell(r, job.id);
      expect(r.credits).toBe(goal);
      expect(r.job).toBeNull();
      expect(sell(r, job.id)).toBe(r);
    }
    expect(r.ledger.map((t) => t.amount)).toEqual([160, -100, 300, -200]);
  });
});

describe('public lane diagram', () => {
  it('keeps scheduled arrivals and local stocks stable across different clock steps', () => {
    const a = new Lanes(),
      b = new Lanes();
    expect(a.ships.length).toBe(163);
    const initial = a.ships.map((s) => s.to);
    a.advance(42);
    for (let i = 0; i < 42 * 16; i++) b.advance(1 / 16);
    expect(a.markets).toEqual(b.markets);
    expect(a.ships).toEqual(b.ships);
    expect(a.ships.map((s) => s.to)).not.toEqual(initial);
    for (const s of a.ships) {
      expect(Object.values(locationAt(s, a.time)).every(Number.isFinite)).toBe(true);
      if (s.cargo) expect(s.cargo).toBe(terminals[s.to].need);
    }
    for (const [index, m] of a.markets.entries()) {
      expect(Math.min(m.reserve, m.stock, m.inbound)).toBeGreaterThanOrEqual(0);
      expect(m.inbound).toEqual(a.ships.reduce((n, s) => n + (s.to === index ? s.tonnes : 0), 0));
    }
  });
});
