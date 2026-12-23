import { describe, expect, it } from 'vitest';
import { TAU } from '../astro/constants';
import { OrderBook, totalDeltaV, type Plan, type Quote, type Ring } from './orders';
import { fix, type Circle } from './track';

const ring: Ring = { period: 15_950, speed: 5.39, radius: 13_700 };
const charted: Record<string, Circle> = {
  vigil: { kind: 'circle', from: 0, radius: 1.13, angle: -1.84 },
  wayfarer: { kind: 'circle', from: 0, radius: 1.32, angle: 1.84 },
  karuzara: { kind: 'circle', from: 0, radius: 1.55, angle: 0.68 },
};
const chart = (hull: string) => charted[hull];
const accepted = (quote: Quote) => {
  if (!quote.ok) throw new Error(quote.reason);
  return quote as Plan;
};
const turn = (angle: number) => ((angle % TAU) + TAU) % TAU;

describe('order book', () => {
  it('leaves a ship without orders on its charted orbit', () => {
    const book = new OrderBook();
    expect(book.fix('vigil', 500, ring.period)).toBeUndefined();
    expect(book.phase('vigil', 500)).toBe('holding');
  });

  it('quotes a climb as two burns and half an ellipse', () => {
    const book = new OrderBook();
    const plan = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 1000, ring, chart));
    expect(plan.depart).toBe(1000);
    expect(plan.arrive - plan.depart).toBeCloseTo((ring.period * ((1.13 + 1.6) / 2) ** 1.5) / 2, 6);
    expect(plan.deltaV[0]).toBeGreaterThan(0);
    expect(plan.deltaV[1]).toBeGreaterThan(0);
    expect(totalDeltaV(plan)).toBeLessThan(ring.speed);
  });

  it('flies an issued order and holds the new orbit', () => {
    const book = new OrderBook();
    const plan = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 1000, ring, chart));
    expect(book.issue('vigil', plan, 1000)).toBe(true);
    // No jump at the moment the order is given.
    const before = fix(charted.vigil, 1000, ring.period);
    expect(book.fix('vigil', 1000, ring.period)!.angle).toBeCloseTo(before.angle, 9);
    expect(book.phase('vigil', 1001)).toBe('transfer');
    expect(book.phase('vigil', plan.arrive + 1)).toBe('arrived');
    expect(book.fix('vigil', plan.arrive + 5000, ring.period)!.radius).toBe(1.6);
    expect(book.spent('vigil')).toBeCloseTo(totalDeltaV(plan), 12);
  });

  it('refuses a new order between the burns', () => {
    const book = new OrderBook();
    const plan = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 0, ring, chart));
    book.issue('vigil', plan, 0);
    const mid = (plan.depart + plan.arrive) / 2;
    expect(book.quote('vigil', { kind: 'orbit', radius: 1.2 }, mid, ring, chart)).toEqual({
      ok: false,
      reason: 'Committed until the second burn',
    });
    expect(book.issue('vigil', plan, mid)).toBe(false);
    expect(book.cancel('vigil', mid)).toBe(false);
  });

  it('starts the next order from where the last one ended', () => {
    const book = new OrderBook();
    const up = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 0, ring, chart));
    book.issue('vigil', up, 0);
    const later = up.arrive + 3000;
    const down = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.2 }, later, ring, chart));
    const held = book.fix('vigil', later, ring.period)!;
    book.issue('vigil', down, later);
    expect(book.fix('vigil', later, ring.period)!.radius).toBeCloseTo(1.6, 9);
    expect(book.fix('vigil', later, ring.period)!.angle).toBeCloseTo(held.angle, 9);
    expect(book.spent('vigil')).toBeCloseTo(totalDeltaV(up) + totalDeltaV(down), 12);
  });

  it('meets another ship and stays with her', () => {
    const book = new OrderBook();
    const trail = 0.001;
    const plan = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'karuzara' }, 200, ring, chart, { trail }));
    expect(plan.depart).toBeGreaterThanOrEqual(200);
    book.issue('vigil', plan, 200);
    expect(book.phase('vigil', (200 + plan.depart) / 2)).toBe(plan.depart > 200 ? 'waiting' : 'transfer');
    for (const later of [0, 40_000]) {
      const at = plan.arrive + later;
      const gap = fix(charted.karuzara, at, ring.period).angle - book.fix('vigil', at, ring.period)!.angle;
      expect(turn(gap + 1e-7)).toBeCloseTo(trail, 6);
    }
  });

  it('aims at where a moving target will end up', () => {
    const book = new OrderBook();
    const move = accepted(book.quote('karuzara', { kind: 'orbit', radius: 1.8 }, 0, ring, chart));
    book.issue('karuzara', move, 0);
    const plan = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'karuzara' }, 10, ring, chart));
    expect(plan.arrive).toBeGreaterThanOrEqual(move.arrive);
    book.issue('vigil', plan, 10);
    const theirs = book.fix('karuzara', plan.arrive, ring.period)!;
    const ours = book.fix('vigil', plan.arrive, ring.period)!;
    expect(ours.radius).toBeCloseTo(theirs.radius, 9);
    expect(Math.min(turn(theirs.angle - ours.angle), TAU - turn(theirs.angle - ours.angle))).toBeLessThan(1e-6);
  });

  it('explains orders it cannot plan', () => {
    const book = new OrderBook();
    const reason = (hull: string, order: Parameters<OrderBook['quote']>[1], budget?: number) => {
      const quote = book.quote(hull, order, 0, ring, chart, { budget, name: (id) => id.toUpperCase() });
      return quote.ok ? '' : quote.reason;
    };
    expect(reason('vigil', { kind: 'orbit', radius: 1.13 })).toBe('Already holds this orbit');
    expect(reason('vigil', { kind: 'orbit', radius: 3 })).toBe('Outside the fleet’s orbits');
    expect(reason('vigil', { kind: 'rendezvous', target: 'vigil' })).toBe('Cannot meet herself');
    expect(reason('vigil', { kind: 'rendezvous', target: 'ghost' })).toBe('Target is not in orbit here');
    expect(reason('ghost', { kind: 'orbit', radius: 1.5 })).toBe('Not in orbit here');
    expect(reason('vigil', { kind: 'orbit', radius: 1.6 }, 0.1)).toMatch(/^Needs \d\.\d\d km\/s, 0\.10 left$/);
    charted.twin = { ...charted.karuzara, angle: 2 };
    expect(reason('twin', { kind: 'rendezvous', target: 'karuzara' })).toBe(
      'Shares KARUZARA’s orbit. Change orbit first to close the gap',
    );
    delete charted.twin;
  });

  it('withdraws an order before the first burn and refunds it', () => {
    const book = new OrderBook();
    const plan = accepted(book.quote('wayfarer', { kind: 'rendezvous', target: 'karuzara' }, 100, ring, chart));
    book.issue('wayfarer', plan, 100);
    const held = book.fix('wayfarer', 150, ring.period)!;
    expect(book.cancel('wayfarer', 150)).toBe(true);
    expect(book.standing('wayfarer')).toBeUndefined();
    expect(book.spent('wayfarer')).toBeCloseTo(0, 12);
    expect(book.fix('wayfarer', 150, ring.period)!.angle).toBeCloseTo(held.angle, 12);
    expect(book.fix('wayfarer', plan.arrive, ring.period)!.radius).toBe(1.32);
  });

  it('hands back unburned Δv when a waiting order is replaced', () => {
    const book = new OrderBook();
    const first = accepted(book.quote('wayfarer', { kind: 'rendezvous', target: 'karuzara' }, 100, ring, chart));
    book.issue('wayfarer', first, 100);
    const budget = totalDeltaV(first) + 0.01;
    const second = accepted(book.quote('wayfarer', { kind: 'orbit', radius: 1.5 }, 120, ring, chart, { budget }));
    book.issue('wayfarer', second, 120);
    expect(book.spent('wayfarer')).toBeCloseTo(totalDeltaV(second), 12);
  });

  it('survives a reload', () => {
    const book = new OrderBook();
    const plan = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 50, ring, chart));
    book.issue('vigil', plan, 50, 2_461_000.5);
    const copy = new OrderBook();
    copy.restore(book.save());
    expect(copy.standing('vigil')).toEqual(book.standing('vigil'));
    expect(copy.spent('vigil')).toBe(book.spent('vigil'));
    expect(copy.fix('vigil', 9000, ring.period, 2_461_000.5)).toEqual(book.fix('vigil', 9000, ring.period));
    copy.restore('{"v":0}');
    expect(copy.all()).toEqual([]);
    copy.restore('not json');
    expect(copy.all()).toEqual([]);
  });

  it('logs every order with how it stands or how it ended', () => {
    const book = new OrderBook();
    expect(book.log(0)).toEqual([]);
    const meet = accepted(book.quote('wayfarer', { kind: 'rendezvous', target: 'karuzara' }, 100, ring, chart));
    book.issue('wayfarer', meet, 100);
    expect(book.log(100).map((entry) => entry.state)).toEqual(['waiting']);
    const climb = accepted(book.quote('wayfarer', { kind: 'orbit', radius: 1.5 }, 120, ring, chart));
    book.issue('wayfarer', climb, 120);
    const first = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'karuzara' }, 130, ring, chart));
    book.issue('vigil', first, 130);
    expect(book.cancel('vigil', 130)).toBe(true);
    expect(book.log(climb.depart + 1).map((entry) => [entry.hull, entry.state])).toEqual([
      ['vigil', 'withdrawn'],
      ['wayfarer', 'transfer'],
      ['wayfarer', 'replaced'],
    ]);
    const next = accepted(book.quote('wayfarer', { kind: 'orbit', radius: 1.2 }, climb.arrive + 5, ring, chart));
    book.issue('wayfarer', next, climb.arrive + 5);
    const copy = new OrderBook();
    copy.restore(book.save());
    expect(copy.log(next.arrive).map((entry) => entry.state)).toEqual(['arrived', 'withdrawn', 'flown', 'replaced']);
    expect(copy.log(next.arrive)).toEqual(book.log(next.arrive));
  });

  it('names the next burn any hull has to make', () => {
    const book = new OrderBook();
    expect(book.next(0)).toBeUndefined();
    const climb = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 1000, ring, chart));
    book.issue('vigil', climb, 1000);
    const meet = accepted(book.quote('wayfarer', { kind: 'rendezvous', target: 'karuzara' }, 1000, ring, chart));
    book.issue('wayfarer', meet, 1000);
    // Vigil burned at once, so her second burn and Wayfarer's first are left.
    const first = [
      { hull: 'vigil', time: climb.arrive, burn: 'second' },
      { hull: 'wayfarer', time: meet.depart, burn: 'first' },
    ].sort((a, b) => a.time - b.time);
    expect(book.next(1000)).toEqual(first[0]);
    expect(book.next(first[0].time)).toEqual(first[1]);
    // Once Wayfarer has burned too, only second burns remain.
    expect(book.next(meet.depart)?.burn).toBe('second');
    expect(book.next(Math.max(climb.arrive, meet.arrive))).toBeUndefined();
  });

  it('forgets the oldest orders once the log is full', () => {
    const book = new OrderBook();
    for (let i = 0; i < 30; i++) {
      const plan = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'karuzara' }, i, ring, chart));
      book.issue('vigil', plan, i);
      expect(book.cancel('vigil', i)).toBe(true);
    }
    expect(book.log(30)).toHaveLength(24);
    expect(book.log(30)[0].issued).toBe(29);
  });

  it('drops every order when the flight starts over', () => {
    const book = new OrderBook();
    let changes = 0;
    book.subscribe(() => changes++);
    const plan = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 0, ring, chart));
    book.issue('vigil', plan, 0, 2_461_000.5);
    expect(book.fix('vigil', 10, ring.period, 2_461_000.5)).toBeDefined();
    expect(book.fix('vigil', 10, ring.period, 2_461_003.25)).toBeUndefined();
    expect(book.all()).toEqual([]);
    expect(book.log(10)).toEqual([]);
    expect(book.spent('vigil')).toBe(0);
    expect(changes).toBe(2);
  });
});
