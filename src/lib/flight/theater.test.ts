import { describe, expect, it } from 'vitest';
import { INNER, LIMIT, Nightwatch, OUTER, Passage, REINFORCEMENTS, RELAY } from './theater';
import { PD_RANGE } from './defense';

describe('Nightwatch command', () => {
  it('synchronizes multiple groups on a measured lead and invalidates outdated orders', () => {
    const battle = new Nightwatch();
    battle.select(1, true);
    battle.prepareIntercept();
    expect(battle.commitIntercept()).toBe(false);
    battle.toggle();
    battle.advance(60);
    battle.prepareIntercept(3000);
    const draft = battle.snapshot().interceptDraft!.plan!;
    expect(draft.routes.map((r) => r.route.end)).toEqual([draft.arrival, draft.arrival]);
    expect(draft.routes[0].route.to).not.toEqual(draft.routes[1].route.to);
    expect(battle.snapshot().groups.every((g) => !g.eta)).toBe(true);
    battle.lock(2);
    expect(battle.commitIntercept()).toBe(false);
    battle.lock(1);
    battle.prepareIntercept(3000);
    expect(battle.commitIntercept()).toBe(true);
    const groups = battle.snapshot().groups;
    expect(groups.map((g) => g.intercept)).toEqual([1, 1, undefined]);
    expect(groups[0].eta).toBe(groups[1].eta);
    expect(battle.move()).toBe(true);
    expect(battle.snapshot().groups.every((g) => !g.intercept)).toBe(true);
  });

  it('dispatches a single raider to intercept a moving screen while others keep attacking the relay', () => {
    const moving = new Nightwatch(),
      parked = new Nightwatch();
    moving.move();
    const positions = (mission: Nightwatch) => mission.snapshot().targets.map((t) => t.position);
    for (const n of [moving, parked]) {
      n.toggle();
      n.advance(120);
    }
    expect(positions(moving)).toEqual(positions(parked));
    for (const n of [moving, parked]) n.advance(180);
    const a = positions(moving),
      b = positions(parked);
    expect(a[0]).not.toEqual(b[0]);
    expect(a.slice(1)).toEqual(b.slice(1));
  });

  it('starts in planning mode with a fixed fleet and independent reserve stores', () => {
    const battle = new Nightwatch();
    const before = battle.snapshot();
    expect(before).toMatchObject({ now: 0, relay: 100, covered: 2, surviving: 6, selected: 'Vanguard', shots: 4 });
    expect(before.groups.map((g) => g.members.map((m) => m.design.hull))).toEqual([
      ['Destroyer', 'Frigate'],
      ['Cruiser', 'Destroyer'],
      ['Carrier', 'Frigate'],
    ]);
    battle.advance(LIMIT);
    expect(battle.snapshot()).toEqual(before);
    battle.select(2);
    expect(battle.snapshot().blocked).toBe(2);
    expect(battle.batteries()).toBe(false);
    battle.lock(3);
    expect(battle.batteries()).toBe(true);
    const ordered = battle.snapshot();
    expect(ordered.groups.map((g) => g.members.map((m) => m.stock))).toEqual([
      [4, 4],
      [3, 4],
      [2, 3],
    ]);
    expect(ordered.flights.map((m) => m.kind)).toEqual(['drone', 'drone', 'drone', 'mac']);
    expect(ordered.blocked).toBe(0);
    expect(new Nightwatch().snapshot()).toEqual(before);
  });

  it('keeps task group assignments independent of each other and of the inspected contact', () => {
    const battle = new Nightwatch();
    battle.engage();
    battle.select(1);
    battle.lock(2);
    battle.engage();
    battle.select(0, true);
    battle.lock(3);
    const assigned = battle.snapshot();
    expect(assigned.selected).toBe('2 groups');
    expect(assigned.groups.map((g) => g.focus)).toEqual([1, 2, undefined]);
    expect(assigned.flights).toHaveLength(0);
    battle.toggle();
    battle.advance(5);
    battle.pause();
    const fired = battle.snapshot();
    expect(fired.events.some((e) => e.message === 'MAC cannon · H1')).toBe(true);
    expect(fired.target?.number).toBe(3);
    battle.select(0);
    battle.lock(1);
    expect(battle.snapshot().disengage).toBe(true);
    battle.engage();
    expect(battle.snapshot().groups.map((g) => g.focus)).toEqual([undefined, 2, undefined]);
    const frozen = battle.snapshot();
    battle.advance(500);
    expect(battle.snapshot()).toEqual(frozen);
  });

  it('spreads a common move, rejects unsafe points, and leaves unselected groups on station', () => {
    const battle = new Nightwatch();
    expect(battle.move([0, 0])).toBe(false);
    expect(battle.move([OUTER + 1, 0])).toBe(false);
    expect(battle.move([NaN, 0])).toBe(false);
    battle.select(1, true);
    expect(battle.move([0, 14000])).toBe(true);
    const { groups } = battle.snapshot();
    expect(groups[0].path.at(-1)).not.toEqual(groups[1].path.at(-1));
    expect(groups[2].path).toEqual([]);
    battle.toggle();
    battle.advance(60);
    const mid = battle.snapshot().groups;
    expect(mid[0].position).not.toEqual(groups[0].position);
    expect(mid[2].position).toEqual(groups[2].position);
    battle.move();
    for (const g of battle.snapshot().groups.filter((g) => g.selected)) {
      expect(g.position).toEqual(mid.find((m) => m.name === g.name)!.position);
      const [x, y] = g.path.at(-1)!;
      expect(Math.hypot(x - RELAY[0], y - RELAY[1])).toBeLessThan(PD_RANGE);
    }
  });

  it('takes an orbital arc around Earth even between opposite waypoints', () => {
    const p = new Passage([INNER, 0], [-INNER, 0], 100);
    expect(p.at(0)).toEqual([INNER, 0]);
    expect(p.at(p.end + 1)).toEqual([-INNER, 0]);
    for (let i = 100; i < p.end; i += 10) expect(Math.hypot(...p.at(i))).toBeCloseTo(INNER, 5);
  });

  it('coordinates available launchers and cancels only unfired missiles', () => {
    const battle = new Nightwatch();
    battle.all();
    battle.setWaves(3);
    expect(battle.snapshot().shots).toBe(18);
    expect(battle.salvo()).toBe(true);
    const launched = battle.snapshot();
    expect(launched.flights.length).toBeGreaterThan(0);
    expect(launched.orders[0].remaining + launched.flights.length).toBe(18);
    expect(battle.salvo()).toBe(false);
    expect(battle.cancel(1)).toBe(true);
    expect(battle.snapshot().orders).toEqual([]);
    expect(battle.snapshot().flights).toEqual(launched.flights);
  });

  it('uses the screen to protect Beacon against an unprovoked raid', () => {
    const battle = new Nightwatch();
    battle.toggle();
    battle.advance(600);
    const s = battle.snapshot();
    expect(
      s.events.filter((e) => e.message.includes('PD intercepted') && e.message.endsWith('for Beacon')),
    ).toHaveLength(2);
    expect(s.relay).toBe(72);
    expect(s.groups[1].members.map((m) => m.pd.bursts)).toEqual([2, 1]);
  });

  it('withholds the quiet wave until a pulse, keeps a stale fix, then reacquires live tracks', () => {
    const battle = new Nightwatch();
    battle.toggle();
    battle.advance(REINFORCEMENTS);
    expect(battle.snapshot().targets).toHaveLength(3);
    expect(battle.pulse()).toBe(true);
    battle.lock(4);
    const fix = battle.snapshot().target!;
    expect(fix).toMatchObject({ number: 4, live: false, age: 0, type: undefined, hull: undefined });
    expect(battle.engage()).toBe(false);
    expect(battle.batteries()).toBe(false);
    battle.advance(5);
    expect(battle.snapshot().target).toEqual({ ...fix, age: 5 });
    expect(battle.salvo()).toBe(false);
    battle.advance(55);
    expect(battle.snapshot().target).toMatchObject({ number: 4, live: true, type: 'Destroyer' });
    expect(battle.pulse()).toBe(true);
    expect(battle.pulse()).toBe(false);
  });

  it('ends an unattended defense at the same tick across time acceleration and locks the outcome', () => {
    const fast = new Nightwatch(),
      slow = new Nightwatch();
    fast.toggle();
    slow.toggle();
    fast.advance(LIMIT * 2);
    for (let i = 0; i < 800; i++) slow.advance(3);
    const after = fast.snapshot();
    expect(after).toMatchObject({ relay: 0, result: 'breached', running: false });
    expect(slow.snapshot()).toEqual(after);
    fast.toggle();
    fast.all();
    expect(fast.move()).toBe(false);
    expect(fast.engage()).toBe(false);
    expect(fast.salvo()).toBe(false);
    expect(fast.batteries()).toBe(false);
    expect(fast.snapshot()).toEqual(after);
  });

  it('wins through actual interceptions and weapon impacts with no scripted kills', () => {
    const battle = new Nightwatch();
    battle.all();
    battle.toggle();
    for (let i = 0; i < LIMIT; i += 120) {
      const s = battle.snapshot();
      const next = s.targets.find((t) => t.live);
      if (next && !s.groups.some((g) => g.focus)) {
        battle.lock(next.number);
        battle.engage();
        battle.salvo();
      }
      battle.advance(120);
    }
    expect(battle.snapshot()).toMatchObject({
      now: LIMIT,
      running: false,
      relay: 100,
      result: 'held',
      surviving: 6,
      destroyed: 6,
      targets: [],
    });
  });
});
