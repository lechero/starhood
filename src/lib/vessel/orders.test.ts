import { describe, expect, it } from 'vitest';
import { TAU } from '../astro/constants';
import { OrderBook, berthId, berthSlot, totalDeltaV, type Plan, type Quote, type Ring } from './orders';
import { fix, lapsOf, type Circle } from './track';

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

describe('intercept reservations', () => {
  const dispatch = {
    hull: 'wayfarer',
    world: 'jupiter',
    name: 'Raider',
    target: 'pirate',
    issued: 0,
    arrive: 1e7,
    burn: 600,
  };
  const meet = { kind: 'rendezvous', target: 'wayfarer' } as const;

  it('respects pending rendezvous and burns in both directions, including old quotes', () => {
    const book = new OrderBook();
    const climb = { kind: 'orbit', radius: 1.8 } as const;
    const move = accepted(book.quote('wayfarer', climb, 0, ring, chart));
    const chase = accepted(book.quote('vigil', meet, 0, ring, chart));
    expect(book.dispatch(dispatch, 0)).toBe(true);
    expect(book.issue('wayfarer', move, 0)).toBe(false);
    expect(book.issue('vigil', chase, 0)).toBe(false);
    expect(book.quote('wayfarer', climb, 0, ring, chart).ok).toBe(false);
    expect(book.quote('vigil', meet, 0, ring, chart).ok).toBe(false);
    expect(book.recall('wayfarer', 0)).toBe(true);
    expect(book.issue('vigil', chase, 0)).toBe(true);
    expect(book.dispatch(dispatch, 0)).toBe(false);
    book.clear();
    expect(book.issue('wayfarer', move, 0)).toBe(true);
    expect(book.dispatch(dispatch, 0)).toBe(false);
  });

  it('accepts earlier saves and rejects invalid patrol times', () => {
    const book = new OrderBook();
    const order = accepted(book.quote('vigil', meet, 0, ring, chart));
    book.issue('vigil', order, 0);
    const old = JSON.parse(book.save());
    delete old.intercepts;
    book.restore(JSON.stringify(old));
    expect(book.standing('vigil')?.order).toEqual(meet);
    expect(book.intercepts(0)).toEqual([]);
    book.restore(JSON.stringify({ ...old, intercepts: [{ ...dispatch, arrive: -1 }] }));
    expect(book.intercepts(0)).toEqual([]);
    expect(book.standing('vigil')).toBeUndefined();
  });
});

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
    charted.twin = { ...charted.karuzara, angle: charted.karuzara.angle - 0.0001 };
    expect(reason('twin', { kind: 'rendezvous', target: 'karuzara' })).toBe('Already in company with KARUZARA');
    charted.twin = { ...charted.karuzara, angle: 2 };
    expect(reason('twin', { kind: 'rendezvous', target: 'karuzara' }, 0.01)).toMatch(/^Needs \d\.\d\d km\/s, 0\.01 left$/);
    delete charted.twin;
  });

  it('closes on a ship that shares her orbit with laps of a phasing orbit', () => {
    const trail = 0.002;
    for (const angle of [charted.karuzara.angle - 0.8, charted.karuzara.angle + 0.8, charted.karuzara.angle + 3]) {
      const book = new OrderBook();
      charted.twin = { ...charted.karuzara, angle };
      const plan = accepted(book.quote('twin', { kind: 'rendezvous', target: 'karuzara' }, 700, ring, chart, { trail }));
      // She leaves at once: there is no window to wait for on one orbit.
      expect(plan.depart).toBe(700);
      expect(plan.deltaV[0]).toBeCloseTo(plan.deltaV[1], 12);
      expect(plan.deltaV[0]).toBeGreaterThan(0);
      expect(lapsOf(plan.legs, ring.period)).toBeGreaterThan(0);
      book.issue('twin', plan, 700);
      expect(book.phase('twin', 701)).toBe('transfer');
      const there = plan.arrive + 5;
      expect(book.company('twin', there, ring.period, chart)).toBe('karuzara');
      const mine = book.fix('twin', there, ring.period)!;
      const theirs = fix(charted.karuzara, there, ring.period);
      expect(mine.radius).toBeCloseTo(1.55, 7);
      expect(turn(theirs.angle - mine.angle)).toBeCloseTo(trail, 6);
      // Every point of the way stays inside the limits.
      for (let i = 0; i <= 200; i++) {
        const { radius } = book.fix('twin', 700 + ((plan.arrive - 700) * i) / 200, ring.period)!;
        expect(radius).toBeGreaterThan(0.62 - 1e-9);
        expect(radius).toBeLessThan(2.2 + 1e-9);
      }
    }
    delete charted.twin;
  });

  it('takes more laps when the reserve will not pay for fewer', () => {
    const book = new OrderBook();
    charted.twin = { ...charted.karuzara, angle: charted.karuzara.angle - 0.8 };
    const meet = { kind: 'rendezvous', target: 'karuzara' } as const;
    const quick = accepted(book.quote('twin', meet, 0, ring, chart));
    const thrifty = accepted(book.quote('twin', meet, 0, ring, chart, { budget: totalDeltaV(quick) * 0.6 }));
    expect(lapsOf(thrifty.legs, ring.period)).toBeGreaterThan(lapsOf(quick.legs, ring.period));
    expect(totalDeltaV(thrifty)).toBeLessThan(totalDeltaV(quick) * 0.6);
    expect(thrifty.arrive).toBeGreaterThan(quick.arrive);
    delete charted.twin;
  });

  it('follows a ship that moves onto her own orbit, where it once stood her down', () => {
    const book = new OrderBook();
    const meet = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'wayfarer' }, 100, ring, chart));
    book.issue('vigil', meet, 100);
    // Wayfarer comes down to the orbit Vigil holds.
    const down = accepted(book.quote('wayfarer', { kind: 'orbit', radius: 1.13 }, 100, ring, chart));
    book.issue('wayfarer', down, 100);
    const again = book.standing('vigil')!;
    expect(again.revised).toBe(100);
    expect(lapsOf(again.legs, ring.period)).toBeGreaterThan(0);
    // She is not there before Wayfarer is.
    expect(again.arrive).toBeGreaterThanOrEqual(down.arrive);
    expect(book.company('vigil', again.arrive + 5, ring.period, chart)).toBe('wayfarer');
  });

  it('moves a ship along the ring from one station to the next', () => {
    const book = new OrderBook();
    const ports = (hull: string): Circle | undefined => {
      const slot = berthSlot(hull);
      return slot === undefined ? chart(hull) : { kind: 'circle', from: 0, radius: 1, angle: (TAU * slot) / 8 };
    };
    const trail = 6 / ring.radius;
    const call = accepted(book.quote('vigil', { kind: 'rendezvous', target: berthId(2) }, 0, ring, ports, { trail }));
    book.issue('vigil', call, 0);
    const docked = call.arrive + 10;
    const next = accepted(book.quote('vigil', { kind: 'rendezvous', target: berthId(3) }, docked, ring, ports, { trail }));
    expect(lapsOf(next.legs, ring.period)).toBe(1);
    // An eighth of a turn ahead: one short lap that dips under the ring.
    expect(next.arrive - docked).toBeCloseTo(ring.period * (1 - 1 / 8), 3);
    expect((next.legs[1] as { r2: number }).r2).toBeLessThan(1);
    book.issue('vigil', next, docked);
    expect(book.company('vigil', next.arrive + 10, ring.period, ports)).toBe(berthId(3));
    expect(book.quote('vigil', { kind: 'rendezvous', target: berthId(3) }, next.arrive + 10, ring, ports, { trail })).toEqual({
      ok: false,
      reason: 'Already in company with ' + berthId(3),
    });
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

  it('lets an order be withdrawn until the clock moves past its first burn', () => {
    const book = new OrderBook();
    const plan = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 1000, ring, chart));
    book.issue('vigil', plan, 1000);
    // The clock is held: no burn has been made yet.
    expect(book.phase('vigil', 1000)).toBe('waiting');
    const budget = totalDeltaV(plan);
    expect(book.quote('vigil', { kind: 'orbit', radius: 1.5 }, 1000, ring, chart, { budget }).ok).toBe(true);
    expect(book.cancel('vigil', 1000)).toBe(true);
    expect(book.spent('vigil')).toBeCloseTo(0, 12);
    expect(book.fix('vigil', 5000, ring.period)!.radius).toBe(1.13);
    book.issue('vigil', plan, 1000);
    expect(book.phase('vigil', 1001)).toBe('transfer');
    expect(book.cancel('vigil', 1001)).toBe(false);
    expect(book.spent('vigil')).toBeCloseTo(budget, 12);
  });

  it('plans a waiting rendezvous again when the ship to meet gets new orders', () => {
    const book = new OrderBook();
    const meet = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'wayfarer' }, 100, ring, chart, { trail: 0.001 }));
    expect(meet.depart).toBeGreaterThan(150);
    book.issue('vigil', meet, 100);
    const move = accepted(book.quote('wayfarer', { kind: 'orbit', radius: 1.7 }, 150, ring, chart));
    book.issue('wayfarer', move, 150);
    const again = book.standing('vigil')!;
    expect([again.issued, again.revised]).toEqual([100, 150]);
    expect((again.legs[2] as Circle).radius).toBe(1.7);
    expect(again.arrive).toBeGreaterThanOrEqual(move.arrive);
    expect(book.spent('vigil')).toBeCloseTo(totalDeltaV(again), 12);
    expect(book.log(150).filter((entry) => entry.hull === 'vigil')).toHaveLength(1);
    for (const later of [10, 60_000]) {
      const at = again.arrive + later;
      expect(book.company('vigil', at, ring.period, chart)).toBe('wayfarer');
      const gap = book.fix('wayfarer', at, ring.period)!.angle - book.fix('vigil', at, ring.period)!.angle;
      expect(turn(gap + 1e-7)).toBeCloseTo(0.001, 6);
    }
  });

  it('plans again when the ship to meet has her own order withdrawn', () => {
    const book = new OrderBook();
    const first = accepted(book.quote('wayfarer', { kind: 'rendezvous', target: 'karuzara' }, 100, ring, chart));
    book.issue('wayfarer', first, 100);
    // Vigil aims at the orbit Wayfarer is bound for.
    const meet = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'wayfarer' }, 100, ring, chart));
    expect((meet.legs[2] as Circle).radius).toBe(1.55);
    book.issue('vigil', meet, 100);
    expect(book.cancel('wayfarer', 100)).toBe(true);
    const again = book.standing('vigil')!;
    expect((again.legs[2] as Circle).radius).toBe(1.32);
    expect(book.company('vigil', again.arrive + 10, ring.period, chart)).toBe('wayfarer');
  });

  it('releases a rendezvous that can no longer be flown', () => {
    const book = new OrderBook();
    const cost = totalDeltaV(accepted(book.quote('vigil', { kind: 'rendezvous', target: 'wayfarer' }, 100, ring, chart)));
    const meet = accepted(
      book.quote('vigil', { kind: 'rendezvous', target: 'wayfarer' }, 100, ring, chart, { budget: cost + 0.01 }),
    );
    book.issue('vigil', meet, 100);
    // Wayfarer climbs higher than Vigil has the Δv to follow.
    book.issue('wayfarer', accepted(book.quote('wayfarer', { kind: 'orbit', radius: 1.9 }, 100, ring, chart)), 100);
    expect(book.standing('vigil')).toBeUndefined();
    expect(book.ended('vigil')?.state).toBe('released');
    expect(book.spent('vigil')).toBeCloseTo(0, 12);
    expect(book.fix('vigil', meet.arrive, ring.period)!.radius).toBe(1.13);
  });

  it('says whether two ships fly in company', () => {
    const book = new OrderBook();
    const meet = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'karuzara' }, 100, ring, chart));
    book.issue('vigil', meet, 100);
    expect(book.company('vigil', meet.arrive - 1, ring.period, chart)).toBeUndefined();
    expect(book.company('vigil', meet.arrive + 40_000, ring.period, chart)).toBe('karuzara');
    expect(book.company('karuzara', meet.arrive, ring.period, chart)).toBeUndefined();
    // Karuzara leaves after Vigil's first burn. Vigil cannot follow.
    const later = meet.depart + 1;
    const away = accepted(book.quote('karuzara', { kind: 'orbit', radius: 1.8 }, later, ring, chart));
    book.issue('karuzara', away, later);
    expect(book.standing('vigil')!.revised).toBeUndefined();
    expect(book.company('vigil', Math.max(meet.arrive, away.arrive) + 10, ring.period, chart)).toBeUndefined();
  });

  it('keeps the standing order on top of ones it replaced at the same instant', () => {
    const book = new OrderBook();
    for (const target of ['karuzara', 'wayfarer', 'karuzara', 'wayfarer']) {
      book.issue('vigil', accepted(book.quote('vigil', { kind: 'rendezvous', target }, 500, ring, chart)), 500);
    }
    expect(book.log(500).map((entry) => [(entry.order as { target: string }).target, entry.state])).toEqual([
      ['wayfarer', 'waiting'],
      ['karuzara', 'replaced'],
      ['wayfarer', 'replaced'],
      ['karuzara', 'replaced'],
    ]);
  });

  it('leaves another flight’s orders alone', () => {
    const [first, second] = [2_461_000.5, 2_461_003.25];
    const give = (book: OrderBook, hull: string, epoch: number) =>
      book.issue(hull, accepted(book.quote(hull, { kind: 'orbit', radius: 1.6 }, 0, ring, chart)), 0, epoch);
    // Two tabs fly one flight, then tab A starts a new one.
    const [a, b] = [new OrderBook(), new OrderBook()];
    give(a, 'vigil', first);
    b.restore(a.save());
    expect(b.fix('vigil', 10, ring.period, first)).toBeDefined();
    const saves: boolean[] = [];
    b.subscribe((persist) => saves.push(persist));
    expect(a.fix('vigil', 10, ring.period, second)).toBeUndefined();
    b.restore(a.save(), true);
    give(a, 'wayfarer', second);
    b.restore(a.save(), true);
    // Tab B still flies the flight it has, with the orders it had.
    expect(b.all().map((order) => order.hull)).toEqual(['vigil']);
    expect(b.fix('vigil', 10, ring.period, first)).toBeDefined();
    expect(saves).toEqual([]);
    // A fresh tab on the new flight that finds B's old save forgets it
    // without writing over anything.
    give(b, 'karuzara', first);
    const c = new OrderBook();
    c.restore(b.save());
    c.subscribe((persist) => saves.push(persist));
    expect(c.fix('vigil', 10, ring.period, second)).toBeUndefined();
    expect(c.all()).toEqual([]);
    expect(saves).toEqual([true, false]);
  });

  it('starts empty from a save it cannot fly', () => {
    const book = new OrderBook();
    const plan = accepted(book.quote('wayfarer', { kind: 'rendezvous', target: 'karuzara' }, 0, ring, chart));
    book.issue('wayfarer', plan, 0);
    book.cancel('wayfarer', 0);
    book.issue('vigil', accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 0, ring, chart)), 0);
    const good = JSON.parse(book.save());
    const broken = [
      { ...good, orders: [{ hull: 'vigil' }] },
      { ...good, past: {} },
      { ...good, used: [['vigil', 'x']] },
      { ...good, stations: [['wayfarer', { kind: 'circle', radius: 0 }]] },
      { ...good, orders: [{ ...good.orders[0], legs: good.orders[0].legs.slice(0, 2) }] },
      { ...good, epoch: 'yesterday' },
    ];
    for (const save of broken) {
      const copy = new OrderBook();
      copy.restore(book.save());
      expect(copy.all()).toHaveLength(1);
      copy.restore(JSON.stringify(save));
      expect(copy.all()).toEqual([]);
      expect(copy.log(0)).toEqual([]);
      expect(copy.spent('vigil')).toBe(0);
      expect(copy.fix('wayfarer', 10, ring.period)).toBeUndefined();
    }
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
  it('lets a ship call at a station of the ring and take on reaction mass', () => {
    const book = new OrderBook();
    const berth = berthId(2);
    expect(berthSlot(berth)).toBe(2);
    expect(berthSlot('vigil')).toBeUndefined();
    const ports = (hull: string): Circle | undefined =>
      hull === berth ? { kind: 'circle', from: 0, radius: 1, angle: Math.PI / 2 } : chart(hull);
    const trail = 6 / ring.radius;
    const plan = accepted(book.quote('vigil', { kind: 'rendezvous', target: berth }, 1000, ring, ports, { budget: 24, trail }));
    book.issue('vigil', plan, 1000);
    const spent = book.spent('vigil');
    expect(spent).toBeCloseTo(totalDeltaV(plan), 9);
    // Nothing to take on before she is alongside.
    expect(book.resupply('vigil', plan.arrive - 60, ring.period, ports)).toBeUndefined();
    const there = plan.arrive + 60;
    expect(book.company('vigil', there, ring.period, ports)).toBe(berth);
    const station = fix(ports(berth)!, there, ring.period);
    const ship = book.fix('vigil', there, ring.period)!;
    // Astern of the station by the gap she was told to keep.
    expect(turn(station.angle - ship.angle)).toBeCloseTo(trail, 6);
    let saves = 0;
    book.subscribe(() => saves++);
    expect(book.resupply('vigil', there, ring.period, ports)).toBeCloseTo(spent, 9);
    expect(saves).toBe(1);
    expect(book.spent('vigil')).toBe(0);
    expect(book.standing('vigil')!.supplied).toBe(there);
    // A full reserve has nothing to take on.
    expect(book.resupply('vigil', there + 10, ring.period, ports)).toBeUndefined();
    const again = new OrderBook();
    again.restore(book.save());
    expect(again.standing('vigil')!.supplied).toBe(there);
    expect(again.spent('vigil')).toBe(0);
  });

  it('still resupplies a ship alongside a station after an order given and withdrawn there', () => {
    const book = new OrderBook();
    const berth = berthId(4);
    const ports = (hull: string): Circle | undefined =>
      hull === berth ? { kind: 'circle', from: 0, radius: 1, angle: Math.PI } : chart(hull);
    const plan = accepted(book.quote('vigil', { kind: 'rendezvous', target: berth }, 1000, ring, ports, { trail: 6 / ring.radius }));
    book.issue('vigil', plan, 1000);
    expect(book.alongside('vigil', plan.arrive - 60, ring.period, ports)).toBeUndefined();
    const there = plan.arrive + 60;
    expect(book.alongside('vigil', there, ring.period, ports)).toBe(berth);
    // A new order on a held clock, then second thoughts. She has not moved.
    const away = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.5 }, there, ring, ports));
    book.issue('vigil', away, there);
    // What the new order sets aside is not hers to refill, and stays on her account.
    expect(book.burned('vigil', there)).toBeCloseTo(totalDeltaV(plan), 9);
    expect(book.resupply('vigil', there, ring.period, ports)).toBeCloseTo(totalDeltaV(plan), 9);
    expect(book.spent('vigil')).toBeCloseTo(totalDeltaV(away), 9);
    expect(book.cancel('vigil', there)).toBe(true);
    expect(book.spent('vigil')).toBeCloseTo(0, 9);
    expect(book.standing('vigil')).toBeUndefined();
    // No order names the station now, and she is alongside it all the same.
    expect(book.alongside('vigil', there + 600, ring.period, ports)).toBe(berth);
    // A ship that only crosses near a station on another orbit is not alongside.
    expect(book.alongside('wayfarer', there, ring.period, ports)).toBeUndefined();
    // Between burns she is nowhere to take anything on.
    book.issue('vigil', accepted(book.quote('vigil', { kind: 'orbit', radius: 1.5 }, there + 600, ring, ports)), there + 600);
    expect(book.alongside('vigil', there + 900, ring.period, ports)).toBeUndefined();
  });

  it('refuses to phase onto an orbit that is near hers but not hers', () => {
    const book = new OrderBook();
    const near: Record<string, Circle> = {
      scout: { kind: 'circle', from: 0, radius: 1.4915, angle: 0.3 },
      defender: { kind: 'circle', from: 0, radius: 1.49, angle: 1.9 },
    };
    const meet = book.quote('scout', { kind: 'rendezvous', target: 'defender' }, 1000, ring, (hull) => near[hull], {
      name: (id) => id.toUpperCase(),
    });
    expect(meet).toEqual({ ok: false, reason: 'Too near DEFENDER’s orbit for a window. Change orbit first' });
    // On the very same orbit the phasing orbit flies, and she ends in company.
    near.scout = { ...near.scout, radius: 1.49 };
    const plan = accepted(book.quote('scout', { kind: 'rendezvous', target: 'defender' }, 1000, ring, (hull) => near[hull]));
    book.issue('scout', plan, 1000);
    expect(book.company('scout', plan.arrive + 3600, ring.period, (hull) => near[hull])).toBe('defender');
  });

  it('flies the cheaper of two phasing orbits that arrive together', () => {
    const book = new OrderBook();
    // The target is 0.8 of a turn ahead: two short laps and one long lap arrive at the same second.
    const pair: Record<string, Circle> = {
      scout: { kind: 'circle', from: 0, radius: 1.63, angle: 0 },
      defender: { kind: 'circle', from: 0, radius: 1.63, angle: 0.8 * TAU },
    };
    const plan = accepted(book.quote('scout', { kind: 'rendezvous', target: 'defender' }, 1000, ring, (hull) => pair[hull]));
    // One lap that swings out, not two that dip toward the planet.
    expect(lapsOf(plan.legs, ring.period)).toBe(1);
    expect((plan.legs[1] as { r2: number }).r2).toBeGreaterThan(1.63);
    expect(totalDeltaV(plan)).toBeLessThan(0.6);
    // The choice holds from one frame to the next.
    for (let frame = 1; frame < 200; frame++) {
      const next = accepted(book.quote('scout', { kind: 'rendezvous', target: 'defender' }, 1000 + frame / 60, ring, (hull) => pair[hull]));
      expect(lapsOf(next.legs, ring.period)).toBe(1);
    }
  });

  it('lets a ship take reaction mass from a tender she met', () => {
    const book = new OrderBook();
    // Vigil burns some of her reserve on a change of orbit, then meets the tender.
    const climb = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.2 }, 1000, ring, chart));
    book.issue('vigil', climb, 1000);
    const meet = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'wayfarer' }, climb.arrive + 10, ring, chart));
    book.issue('vigil', meet, climb.arrive + 10);
    const burned = book.spent('vigil');
    expect(burned).toBeCloseTo(totalDeltaV(climb) + totalDeltaV(meet), 9);
    // Nothing passes before she is there, or to a ship that is not the tender's company.
    expect(book.offer('vigil', 'wayfarer', 36, meet.arrive - 60, ring.period, chart)).toBe(0);
    const there = meet.arrive + 60;
    expect(book.offer('karuzara', 'wayfarer', 36, there, ring.period, chart)).toBe(0);
    expect(book.offer('vigil', 'vigil', 36, there, ring.period, chart)).toBe(0);
    expect(book.offer('vigil', 'wayfarer', 36, there, ring.period, chart)).toBeCloseTo(burned, 9);
    // A tender with little left gives what she has.
    expect(book.offer('vigil', 'wayfarer', 0.05, there, ring.period, chart)).toBeCloseTo(0.05, 12);
    expect(book.replenish('vigil', 'wayfarer', 0.05, there, ring.period, chart)).toBeCloseTo(0.05, 12);
    expect(book.spent('vigil')).toBeCloseTo(burned - 0.05, 9);
    expect(book.spent('wayfarer')).toBeCloseTo(0.05, 12);
    let saves = 0;
    book.subscribe(() => saves++);
    expect(book.replenish('vigil', 'wayfarer', 36, there + 5, ring.period, chart)).toBeCloseTo(burned - 0.05, 9);
    expect(saves).toBe(1);
    expect(book.spent('vigil')).toBeCloseTo(0, 9);
    // What the fleet has burned is the same: it only moved to the tender.
    expect(book.spent('wayfarer')).toBeCloseTo(burned, 9);
    expect(book.standing('vigil')!.supplied).toBe(there + 5);
    // A full reserve takes nothing, and a dry tender gives nothing.
    expect(book.replenish('vigil', 'wayfarer', 36, there + 9, ring.period, chart)).toBeUndefined();
    expect(saves).toBe(1);
    const again = new OrderBook();
    again.restore(book.save());
    expect(again.spent('wayfarer')).toBeCloseTo(burned, 9);
  });

  it('lets a tender bring reaction mass to a ship, but not for a burn she has yet to make', () => {
    const book = new OrderBook();
    // Vigil burns for a higher orbit and holds it. The tender comes to her.
    const climb = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.2 }, 1000, ring, chart));
    book.issue('vigil', climb, 1000);
    const burned = totalDeltaV(climb);
    const come = accepted(book.quote('wayfarer', { kind: 'rendezvous', target: 'vigil' }, climb.arrive + 10, ring, chart));
    book.issue('wayfarer', come, climb.arrive + 10);
    // The tender is between burns: nothing passes.
    expect(book.offer('vigil', 'wayfarer', 30, (come.depart + come.arrive) / 2, ring.period, chart)).toBe(0);
    const there = come.arrive + 60;
    expect(book.company('wayfarer', there, ring.period, chart)).toBe('vigil');
    expect(book.offer('vigil', 'wayfarer', 30, there, ring.period, chart)).toBeCloseTo(burned, 9);
    // Vigil is given a new order that waits for its window. Its Δv is set aside, not burned.
    const next = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'karuzara' }, there, ring, chart));
    expect(next.depart).toBeGreaterThan(there + 600);
    book.issue('vigil', next, there);
    // The tender waited to meet Vigil where she was, and has arrived there: she stays in company until Vigil burns.
    expect(book.offer('vigil', 'wayfarer', 30, there + 60, ring.period, chart)).toBeCloseTo(burned, 9);
    expect(book.replenish('vigil', 'wayfarer', 30, there + 60, ring.period, chart)).toBeCloseTo(burned, 9);
    // What is left on her account is the order she has yet to fly, and it can still be withdrawn in full.
    expect(book.spent('vigil')).toBeCloseTo(totalDeltaV(next), 9);
    expect(book.standing('vigil')!.supplied).toBeUndefined();
    expect(book.cancel('vigil', there + 120)).toBe(true);
    expect(book.spent('vigil')).toBeCloseTo(0, 9);
    expect(book.spent('wayfarer')).toBeCloseTo(totalDeltaV(come) + burned, 9);
  });

  it('gives no reaction mass to a ship that met another ship', () => {
    const book = new OrderBook();
    const plan = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'wayfarer' }, 1000, ring, chart));
    book.issue('vigil', plan, 1000);
    expect(book.company('vigil', plan.arrive + 60, ring.period, chart)).toBe('wayfarer');
    expect(book.resupply('vigil', plan.arrive + 60, ring.period, chart)).toBeUndefined();
    expect(book.spent('vigil')).toBeGreaterThan(0);
  });
  it('keeps a ship on her orbit at the instant of a first burn that is due', () => {
    const book = new OrderBook();
    const plan = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 4000, ring, chart));
    book.issue('vigil', plan, 4000);
    expect(book.phase('vigil', 4000)).toBe('waiting');
    const held = book.fix('vigil', 4000, ring.period)!;
    const before = fix(charted.vigil, 4000, ring.period);
    // The speed and period of the circle, not of the ellipse she has yet to enter.
    expect(held.radial).toBe(0);
    expect(held.along).toBeCloseTo(before.along, 12);
    expect(held.period).toBeCloseTo(before.period, 6);
    expect(book.fix('vigil', 4001, ring.period)!.period).toBeGreaterThan(before.period * 1.2);
    // Both burns are still to make.
    expect(book.course('vigil', 4000, ring.period)!.burns).toHaveLength(2);
    expect(book.course('vigil', 4001, ring.period)!.burns).toHaveLength(1);
  });

  it('will not send two ships to meet each other', () => {
    const book = new OrderBook();
    const meet = (hull: string, target: string, now: number) =>
      book.quote(hull, { kind: 'rendezvous', target }, now, ring, chart, { name: (id) => id.toUpperCase() });
    book.issue('wayfarer', accepted(meet('wayfarer', 'vigil', 100)), 100);
    expect(meet('vigil', 'wayfarer', 100)).toEqual({
      ok: false,
      reason: 'WAYFARER is waiting to meet her. Withdraw that order first',
    });
    // Nor through a third ship: Karuzara waits on Wayfarer, who waits on Vigil.
    charted.tender = { kind: 'circle', from: 0, radius: 1.75, angle: 0.2 };
    book.issue('tender', accepted(meet('tender', 'wayfarer', 100)), 100);
    expect(meet('vigil', 'tender', 100)).toEqual({
      ok: false,
      reason: 'TENDER is waiting to meet her. Withdraw that order first',
    });
    // Once Wayfarer has made her first burn she no longer plans again. She
    // is bound for the place Vigil would take, so there is nowhere to go.
    const flying = book.standing('wayfarer')!.depart + 1;
    expect(meet('vigil', 'wayfarer', flying)).toEqual({ ok: false, reason: 'WAYFARER is already coming to her' });
    expect(meet('vigil', 'karuzara', flying).ok).toBe(true);
    delete charted.tender;
  });

  it('keeps an old order in the log when it ends after many newer ones', () => {
    const book = new OrderBook();
    book.issue('vigil', accepted(book.quote('vigil', { kind: 'rendezvous', target: 'karuzara' }, 100, ring, chart)), 100);
    // Wayfarer's order is replaced thirty times while Vigil waits.
    for (let i = 0; i < 30; i++) {
      const radius = 1.5 + (i % 2) * 0.1;
      book.issue('wayfarer', accepted(book.quote('wayfarer', { kind: 'orbit', radius }, 200 + i, ring, chart)), 200 + i);
      book.cancel('wayfarer', 200 + i);
    }
    expect(book.cancel('vigil', 300)).toBe(true);
    expect(book.ended('vigil')?.state).toBe('withdrawn');
    const log = book.log(300);
    expect(log.some((entry) => entry.hull === 'vigil' && entry.state === 'withdrawn')).toBe(true);
    expect(log).toHaveLength(24);
  });
  it('keeps an emissions order until the next one, and saves it', () => {
    const book = new OrderBook();
    let heard = 0;
    book.subscribe(() => heard++);
    expect(book.posture('vigil')).toBeUndefined();
    expect(book.emit('vigil', 'silent')).toBe(true);
    expect(book.emit('vigil', 'silent')).toBe(false);
    expect(heard).toBe(1);
    expect(book.posture('vigil')).toBe('silent');
    expect(book.posture('wayfarer')).toBeUndefined();
    const copy = new OrderBook();
    copy.restore(book.save());
    expect(copy.posture('vigil')).toBe('silent');
    book.emit('vigil', 'radar');
    expect(book.posture('vigil')).toBe('radar');
    // A save from before emissions orders still opens. One that names a posture no ship has does not.
    const old = JSON.parse(book.save());
    delete old.emits;
    copy.restore(JSON.stringify(old));
    expect(copy.posture('vigil')).toBeUndefined();
    copy.restore(book.save());
    copy.restore(JSON.stringify({ ...old, emits: [['vigil', 'loud']] }));
    expect(copy.posture('vigil')).toBeUndefined();
    expect(copy.all()).toEqual([]);
  });

  it('forgets emissions orders with the flight they were given in', () => {
    const book = new OrderBook();
    book.emit('vigil', 'silent', 2_460_000);
    expect(book.posture('vigil', 2_460_000)).toBe('silent');
    expect(book.posture('vigil', 2_460_010)).toBeUndefined();
    book.emit('vigil', 'radar', 2_460_010);
    book.clear();
    expect(book.posture('vigil')).toBeUndefined();
  });

  it('lists the burns of an order only once they are hers to make', () => {
    const book = new OrderBook();
    expect(book.burnsOf('vigil')).toEqual([]);
    const climb = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 1000, ring, chart));
    book.issue('vigil', climb, 1000);
    expect(book.burnsOf('vigil')).toEqual([
      { at: climb.depart, deltaV: climb.deltaV[0] },
      { at: climb.arrive, deltaV: climb.deltaV[1] },
    ]);
    expect(book.burnsOf('wayfarer')).toEqual([]);
    // A second order after she arrived: the flown one keeps its burns.
    const later = climb.arrive + 500;
    const back = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.2 }, later, ring, chart));
    book.issue('vigil', back, later);
    const times = () => book.burnsOf('vigil').map((burn) => burn.at);
    expect(times()).toEqual([climb.depart, climb.arrive, back.depart, back.arrive]);
    // Replaced before its first burn, the order made none.
    const again = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.3 }, later, ring, chart));
    book.issue('vigil', again, later);
    expect(times()).toEqual([climb.depart, climb.arrive, again.depart, again.arrive]);
    book.cancel('vigil', later);
    expect(times()).toEqual([climb.depart, climb.arrive]);
  });

  it('keeps a ship in company through an order given and withdrawn', () => {
    const book = new OrderBook();
    const meet = accepted(book.quote('vigil', { kind: 'rendezvous', target: 'wayfarer' }, 0, ring, chart));
    book.issue('vigil', meet, 0);
    const there = meet.arrive + 100;
    expect(book.company('vigil', there, ring.period, chart)).toBe('wayfarer');
    expect(book.offer('vigil', 'wayfarer', 30, there, ring.period, chart)).toBeGreaterThan(0);
    // A new order that still waits has not moved her. Nor has one withdrawn.
    const climb = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, there, ring, chart));
    book.issue('vigil', climb, there);
    expect(book.company('vigil', there, ring.period, chart)).toBe('wayfarer');
    book.cancel('vigil', there);
    expect(book.company('vigil', there, ring.period, chart)).toBe('wayfarer');
    expect(book.offer('vigil', 'wayfarer', 30, there, ring.period, chart)).toBeGreaterThan(0);
    // Once she flies the climb she is with nobody: between the burns, and after.
    book.issue('vigil', climb, there);
    expect(book.company('vigil', there + 60, ring.period, chart)).toBeUndefined();
    expect(book.company('vigil', climb.arrive + 60, ring.period, chart)).toBeUndefined();
    expect(book.offer('vigil', 'wayfarer', 30, climb.arrive + 60, ring.period, chart)).toBe(0);
  });

  it('remembers the last order a ship flew however many end after it', () => {
    const book = new OrderBook();
    const climb = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 0, ring, chart));
    book.issue('vigil', climb, 0);
    const later = climb.arrive + 60;
    // Forty orders given and withdrawn with the clock held: far past what the log keeps.
    for (let i = 0; i < 40; i++) {
      const next = accepted(book.quote('vigil', { kind: 'orbit', radius: 1.2 + i * 0.001 }, later, ring, chart));
      book.issue('vigil', next, later);
      book.cancel('vigil', later);
    }
    expect(book.burnsOf('vigil').map((burn) => burn.at)).toEqual([climb.depart, climb.arrive]);
    // The log holds what it always held, and that one order more.
    expect(book.log(later).filter((entry) => entry.state === 'flown')).toHaveLength(1);
    expect(book.log(later)).toHaveLength(25);
    const copy = new OrderBook();
    copy.restore(book.save());
    expect(copy.burnsOf('vigil').map((burn) => burn.at)).toEqual([climb.depart, climb.arrive]);
  });

  it('takes up the orders another tab gave a new flight instead of wiping them', () => {
    // One save, as two tabs share it.
    let saved: string | null = null;
    const tab = () => {
      const book = new OrderBook();
      book.source = () => saved;
      book.subscribe((persist) => {
        if (persist) saved = book.save();
      });
      return book;
    };
    const [a, b] = [tab(), tab()];
    const first = 2_460_000;
    const second = 2_460_010;
    const plan = (book: OrderBook) => accepted(book.quote('vigil', { kind: 'orbit', radius: 1.6 }, 0, ring, chart));
    a.issue('vigil', plan(a), 0, first);
    b.restore(saved);
    b.sight(first);
    // Tab B resets the flight and gives the new one an order.
    b.sight(second);
    expect(b.standing('vigil')).toBeUndefined();
    b.issue('wayfarer', accepted(b.quote('wayfarer', { kind: 'orbit', radius: 1.5 }, 0, ring, chart)), 0, second);
    // Tab A still shows the old flight, then opens the new one.
    a.restore(saved, true);
    expect(a.standing('vigil')).toBeDefined();
    a.sight(second);
    expect(a.standing('vigil')).toBeUndefined();
    expect(a.standing('wayfarer')).toBeDefined();
    expect(JSON.parse(saved!).orders).toHaveLength(1);
    // A flight this tab resets itself still starts with an empty book, in the save too.
    a.sight(2_460_020);
    expect(a.all()).toEqual([]);
    expect(JSON.parse(saved!).orders).toEqual([]);
  });
});
