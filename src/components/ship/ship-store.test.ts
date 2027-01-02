import { afterEach, expect, it, vi } from 'vitest';
import { sol } from '../../data/sol';
import { TANK_CAPACITY } from '../../lib/flight/fuel';
import { emptyJobs, posting } from '../../lib/flight/ship-jobs';
import { planCourse, type Order, type Result } from '../../lib/flight/navigation';
import { account, offerFor, signContract, shiftMs } from '../../lib/flight/ship-economy';
import { purchase } from '../../lib/flight/ship-upgrades';
import { assignedDock } from '../../engine/docking';
import { orbitalPort } from '../../engine/ship-ports';
import { ShipStore } from './ship-store';

class WorkerStub {
  onmessage!: (event: { data: Result }) => void;
  postMessage(order: Order) {
    if (order.target === 'moon') this.onmessage({ data: { course: planCourse(sol, order) } });
  }
  terminate() {}
}

afterEach(() => vi.unstubAllGlobals());

function setup(raw: string | null = null) {
  vi.stubGlobal('Worker', WorkerStub);
  const storage = {
    getItem: () => raw,
    setItem: (_key: string, value: string) => {
      raw = value;
    },
  };
  const report = vi.fn();
  const store = () => new ShipStore(report, () => storage);
  return { store, storage, report };
}

it('saves the local dock and a separate arrival berth without changing the course', () => {
  const { store, report } = setup();
  const first = store();
  const session = first.open(() => {}, 1000);
  const yard = session.berth!;
  const drydock = orbitalPort('moon', 4);
  const course = session.nav.course;
  expect(assignedDock(yard, session.docks)).toBe('arm-a');
  expect(session.reserveDock(yard, 'slip-1')).toBe(true);
  expect(session.reserveDock(drydock, 'cradle')).toBe(true);
  expect(session.reserveDock(drydock, 'slip-2')).toBe(false);
  expect(session.reserveDock(orbitalPort('moon', 8), 'arm-b')).toBe(false);
  expect(session.reserveDock(orbitalPort('vesta', 6), 'arm-b')).toBe(true);
  expect(session.reserveDock(orbitalPort('vesta', 5), 'arm-b')).toBe(false);
  expect(session.nav.course).toBe(course);
  expect([session.dockAt(yard), session.dockAt(drydock)]).toEqual(['slip-1', 'cradle']);
  first.write(session, 1000);
  const next = store()
    .open(() => {}, 2000)
    .snapshot();
  expect(assignedDock(next.berth!, next.docks)).toBe('slip-1');
  expect(assignedDock(drydock, next.docks)).toBe('cradle');
  expect(assignedDock(orbitalPort('moon', 3), next.docks)).toBe('arm-a');
  expect(report).toHaveBeenLastCalledWith('');
});

it('never saves a preview as a launch or a proposed replan over the confirmed leg', () => {
  const { store } = setup();
  const first = store();
  const session = first.open(() => {}, 1000);
  session.seek(1);
  first.write(session, 1000);
  const next = store();
  const fresh = next.open(() => {}, 100000);
  expect(fresh.ship.phase).toBe('parked');
  expect(fresh.nav.snapshot().preview).toBeNull();
  expect(fresh.nav.execute()).toBe(true);
  fresh.advance(2);
  fresh.nav.plan('venus', 2);
  next.write(fresh, 101000);
  const restored = store().open(() => {}, 999999);
  expect(restored.nav.target).toBe('moon');
  expect(restored.nav.planning).toBe(false);
  expect(restored.ship.clock.paused).toBe(true);
  expect(restored.ship.state).toEqual(fresh.ship.state);
  expect(restored.ship.fuel).toEqual(fresh.ship.fuel);
});

it('protects the newer order from a stale tab', () => {
  const { store, report, storage } = setup();
  const a = store(),
    b = store();
  const first = a.open(() => {}, 1000);
  const stale = b.open(() => {}, 1000);
  first.nav.execute();
  a.write(first, 1000);
  const original = storage.getItem();
  b.write(stale, 2000);
  expect(storage.getItem()).toBe(original);
  expect(report).toHaveBeenLastCalledWith(expect.stringContaining('another tab'));
});

it('replaces the saved flight with a full tank and a new Earth departure, even after reload', () => {
  const { store, storage, report } = setup();
  const current = store();
  const session = current.open(() => {}, 1000);
  session.nav.execute();
  session.advance(3);
  current.write(session, 4000);
  const other = store();
  const stale = other.open(() => {}, 4000);
  const fresh = current.reset(() => {}, 5000)!;
  expect(fresh.ship.epoch).toBeGreaterThan(session.ship.epoch);
  const clean = storage.getItem();
  other.write(stale, 6000);
  expect(storage.getItem()).toEqual(clean);
  expect(report).toHaveBeenLastCalledWith(expect.stringContaining('another tab'));
  const restored = store().open(() => {}, 90000);
  expect(restored.ship.reference.id).toBe('earth');
  expect(restored.ship.phase).toBe('parked');
  expect(restored.ship.clock.elapsed).toBe(0);
  expect(restored.ship.fuel).toBe(TANK_CAPACITY);
  expect(restored.nav.target).toBe('moon');
  expect(restored.nav.drive).toBe(1);
  expect(restored.nav.longCoast).toBe(false);
  expect(restored.nav.planning).toBe(true);
});

it('does not let a stale tab reset a newer save', () => {
  const { store, storage, report } = setup();
  const stale = store();
  stale.open(() => {}, 1000);
  const active = store();
  const session = active.open(() => {}, 2000);
  session.nav.execute();
  active.write(session, 2000);
  const raw = storage.getItem();
  expect(stale.reset(() => {}, 3000)).toBeUndefined();
  expect(storage.getItem()).toBe(raw);
  expect(report).toHaveBeenLastCalledWith(expect.stringContaining('another tab'));
});

it('can explicitly replace an unreadable save and keeps it intact if writing fails', () => {
  const { store, storage, report } = setup('invalid');
  const log = store();
  log.open(() => {}, 1000);
  const setItem = vi.spyOn(storage, 'setItem').mockImplementationOnce(() => {
    throw new Error('full');
  });
  expect(log.reset(() => {}, 2000)).toBeUndefined();
  expect(storage.getItem()).toBe('invalid');
  expect(report).toHaveBeenLastCalledWith(expect.stringContaining('Could not save'));
  expect(log.reset(() => {}, 3000)).toBeDefined();
  expect(setItem).toHaveBeenLastCalledWith('starhood:ship', expect.any(String));
  expect(report).toHaveBeenLastCalledWith('');
  expect(store().open(() => {}, 4000).ship.phase).toBe('parked');
});

it('keeps an unreadable save until a new flight is explicitly launched', () => {
  const { store, report, storage } = setup('invalid');
  const log = store();
  const fresh = log.open(() => {}, 1000);
  log.write(fresh, 2000);
  expect(storage.getItem()).toBe('invalid');
  expect(report).toHaveBeenCalledWith(expect.stringContaining('restore'));
  fresh.nav.execute();
  log.write(fresh, 3000);
  expect(store().open(() => {}, 3000).ship.course?.target).toBe('moon');
});

it('reports blocked storage without preventing flight', () => {
  const { store, report, storage } = setup();
  storage.setItem = () => {
    throw new Error('full');
  };
  const log = store();
  const fresh = log.open(() => {}, 1000);
  expect(fresh.nav.execute()).toBe(true);
  log.write(fresh, 2000);
  expect(report).toHaveBeenLastCalledWith(expect.stringContaining('Could not save'));
});

it('restores equipment independently of previews and still opens pre-grid saves', () => {
  const { store, storage } = setup();
  const first = store();
  const session = first.open(() => {}, 1000);
  session.systems.health.r1 = 17;
  session.systems.port = 73;
  session.systems.teams[0].job = { system: 'r1' };
  session.seek(0.4);
  first.write(session, 2000);
  expect(store().open(() => {}, 3000).systems).toEqual(session.systems);
  const original = JSON.parse(storage.getItem()!);
  for (const systems of [undefined, { ...original.systems, port: -1 }]) {
    const log = setup(JSON.stringify({ ...original, systems }));
    const old = log.store().open(() => {}, 4000);
    expect(old.systems.health).toEqual({});
    expect(old.ship.epoch).toEqual(session.ship.epoch);
    expect(log.report).not.toHaveBeenCalled();
  }
  expect(first.reset(() => {}, 6000)?.systems.health).toEqual({});
});

it('resumes a real shuttle trip across reloads, holds Aurora until recovery and resets the ledger', () => {
  const { store } = setup();
  const first = store(),
    session = first.open(() => {}, 1000);
  expect(session.dispatchFreight({ kind: 'fly', to: 'quarry' })).toBe(true);
  expect(session.nav.execute()).toBe(false);
  session.advanceShuttle(11);
  first.write(session, 1000);
  const checkpoint = store();
  const fresh = checkpoint.open(() => {}, 900000);
  expect(fresh.fleet.shuttles[0].job?.time).toBe(11);
  fresh.advanceShuttle(14);
  expect(fresh.fleet.shuttles[0].at).toBe('quarry');
  expect(fresh.dispatchFreight({ kind: 'load', own: false, pods: 4 })).toBe(true);
  fresh.advanceShuttle(13);
  expect(fresh.dispatchFreight({ kind: 'fly', to: 'gateway' })).toBe(true);
  fresh.advanceShuttle(25);
  expect(fresh.fleet.exchange.shift).toBe(7);
  expect(fresh.dispatchFreight({ kind: 'sell', pods: 4 })).toBe(true);
  const locked = fresh.fleet.shuttles[0].job!.bid!;
  fresh.advanceShuttle(12);
  checkpoint.write(fresh, 900000);
  const last = store();
  const restored = last.open(() => {}, 950000);
  expect(restored.fleet.shuttles[0].earned).toBe(0);
  restored.advanceShuttle(1);
  expect(restored.fleet.shuttles[0].earned).toBe((locked - 6) * 200);
  expect(restored.nav.execute()).toBe(false);
  expect(restored.dispatchFreight({ kind: 'fly', to: 'aurora' })).toBe(true);
  expect(restored.nav.execute()).toBe(false);
  restored.advanceShuttle(25);
  expect(restored.nav.execute()).toBe(true);
  expect(restored.dispatchFreight({ kind: 'fly', to: 'ice' })).toBe(false);
  const reset = last.reset(() => {}, 1000000);
  expect(reset?.fleet.shuttles[0]).toMatchObject({ at: 'aurora', earned: 0, job: null, cargo: null });
});

it('upgrades the lead flight, saves both routes in progress and holds departure until both recover', () => {
  const first = setup();
  const store = first.store(),
    session = store.open(() => {}, 1000);
  session.dispatchFreight({ kind: 'fly', to: 'ice' });
  session.advanceShuttle(3);
  store.write(session, 1000);
  const old = JSON.parse(first.storage.getItem()!);
  old.freight = old.fleet.shuttles[0];
  delete old.fleet;
  const upgraded = setup(JSON.stringify(old));
  const log = upgraded.store(),
    live = log.open(() => {}, 2000);
  expect(live.fleet.shuttles[0]).toMatchObject(old.freight);
  expect(live.fleet.shuttles[1].at).toBe('aurora');
  expect(
    live.dispatchFreight({ mode: 'collect', runs: 1, source: 'quarry', port: 'selene', pods: 4, own: false }, 1),
  ).toBe(true);
  live.advanceShuttle(22);
  live.dispatchFreight({ kind: 'fly', to: 'aurora' });
  live.advanceShuttle(25);
  for (const dt of [25, 13, 25, 11]) live.advanceShuttle(dt, 1);
  expect(live.nav.execute()).toBe(false);
  log.write(live, 3000);
  const restored = upgraded.store().open(() => {}, 999999);
  expect(restored.fleet.shuttles[1].job).toMatchObject({ order: { kind: 'stow' }, time: 11 });
  expect(restored.fleet.hold.filter(Boolean)).toHaveLength(0);
  expect(restored.nav.execute()).toBe(false);
  restored.advanceShuttle(10, 1);
  expect(restored.fleet.hold.filter(Boolean)).toHaveLength(4);
  expect(restored.nav.execute()).toBe(true);
  expect(upgraded.report).not.toHaveBeenCalledWith(expect.stringMatching(/restore/));
});

it('saves station jobs across a real offline arrival without counting the preview or paying twice', () => {
  const { store } = setup();
  const launch = store();
  const session = launch.open(() => {}, 1000);
  const offer = posting(session.jobs, session.berth!, 'courier');
  expect(session.accept(offer)).toBe(true);
  session.seek(1);
  session.advance(1000);
  expect(session.claim()).toBe(false);
  expect(session.jobs.active?.step).toBe(0);
  session.seek(0);
  expect(session.nav.execute()).toBe(true);
  launch.write(session, 1000);
  const landing = store();
  const docked = landing.open(() => {}, 86401000);
  expect(docked.berth?.id).toBe('moon');
  expect(docked.jobs.active?.step).toBe(1);
  expect(docked.claim()).toBe(true);
  expect(docked.fleet.exchange.history[0]).toMatchObject({
    kind: 'Bonus',
    change: offer.reward,
    text: 'Station mission · Moon express',
  });
  expect(docked.snapshot().credits).toBe(offer.reward);
  docked.fleet = purchase(docked.fleet, docked.mining, docked.ship.clock.elapsed, {
    asset: 'aurora',
    part: 'lift',
    level: 0,
  });
  landing.write(docked, 86401000);
  const saved = store();
  const again = saved.open(() => {}, 86401000);
  expect(again.claim()).toBe(false);
  expect(again.snapshot().credits).toBe(offer.reward - 1000);
  expect(again.fleet.exchange.upgrades.lift).toBe(1);
  expect(again.accept(posting(again.jobs, again.berth!, 'supply'))).toBe(true);
  again.abandon();
  expect(again.jobs.active).toBeUndefined();
  expect(again.fleet.exchange.rewards).toBe(offer.reward);
  expect(saved.reset(() => {}, 86402000)!.jobs).toEqual(emptyJobs());
});

it('migrates a two-shuttle save, keeps purchases and partial contracts through market updates, then clears on reset', () => {
  const { store, storage, report } = setup();
  const original = store(),
    initial = original.open(() => {}, 1000);
  initial.fleet.shuttles[1].earned = 1000;
  initial.mining.vesta = { extracted: 100, started: null, sold: 100 };
  original.write(initial, 1000);
  const old = JSON.parse(storage.getItem()!);
  delete old.fleet.exchange;
  storage.setItem('starhood:ship', JSON.stringify(old));
  const next = store(),
    session = next.open(() => {}, 2000);
  expect(account(session.fleet, session.mining).balance).toBe(1600);
  const c = offerFor(session.fleet, 'gateway');
  session.fleet = signContract(session.fleet, c, true);
  session.dispatchFreight({ mode: 'trade', source: c.source, port: c.port, own: false, pods: 2, runs: 1 });
  for (let i = 0; i < 5; i++) session.advanceShuttle(30);
  session.fleet = purchase(session.fleet, session.mining, 0, { asset: 'vesta', part: 'silo', level: 0 });
  next.write(session, 2000);
  const last = store(),
    restored = last.open(() => {}, 2000 + shiftMs * 10);
  expect(restored.fleet.exchange).toMatchObject({
    shift: 10,
    contracts: [{ ...c, delivered: 2 }],
    spent: 500,
    stock: {},
  });
  expect(account(restored.fleet, restored.mining).balance).toBe(1700);
  expect(restored.mining.vesta?.silo).toBe(1);
  expect(report).not.toHaveBeenCalledWith(expect.stringMatching(/restore|save/));
  const reset = last.reset(() => {}, 2000 + shiftMs * 11)!;
  expect(reset.fleet.exchange).toMatchObject({ contracts: [], spent: 0, history: [], shift: 0 });
  expect(account(reset.fleet, reset.mining).balance).toBe(0);
  expect(reset.mining).toEqual({});
});

it('keeps the bunkers, a scout on its way and a job in a bay across a reload, and opens them for an older save', () => {
  const { store, storage } = setup();
  const first = store();
  const session = first.open(() => {}, 1000);
  expect(session.fabricate('missiles')).toBe(true);
  expect(session.prospect({ craft: 'scout', field: 0 })).toBe(true);
  // She sailed with the one scout.
  expect(session.prospect({ craft: 'scout', field: 1 })).toBe(false);
  expect(session.snapshot().industry.sorties).toHaveLength(1);
  first.write(session, 2000);
  const again = store().open(() => {}, 3000);
  expect(again.industry).toEqual(session.industry);
  expect(again.industry.bays[0]?.recipe).toBe('missiles');
  const original = JSON.parse(storage.getItem()!);
  for (const industry of [
    undefined,
    { ...original.industry, bays: [] },
    { ...original.industry, taken: { '0/2': 50 } },
  ]) {
    const log = setup(JSON.stringify({ ...original, industry }));
    const old = log.store().open(() => {}, 4000);
    expect(old.industry.bays).toEqual([null, null]);
    expect(old.industry.sorties).toEqual([]);
    expect(old.ship.epoch).toEqual(session.ship.epoch);
    expect(log.report).not.toHaveBeenCalled();
  }
  expect(first.reset(() => {}, 6000)?.industry.sorties).toEqual([]);
});

it('a plain flight or an abandoned dispatch pays nothing and leaves the next courier available', () => {
  for (const abandoned of [false, true]) {
    const { store } = setup();
    const outbound = store();
    const live = outbound.open(() => {}, 1000);
    if (abandoned) {
      expect(live.accept(posting(live.jobs, live.berth!, 'courier'))).toBe(true);
      live.abandon();
    }
    expect(live.nav.execute()).toBe(true);
    outbound.write(live, 1000);
    const arrived = store().open(() => {}, 86401000);
    expect(arrived.berth?.id).toBe('moon');
    expect(arrived.claim()).toBe(false);
    expect(arrived.fleet.exchange.rewards).toBe(0);
    const back = posting(arrived.jobs, arrived.berth!, 'courier');
    expect(back.steps[0].world).toBe('earth');
    expect(arrived.accept(back)).toBe(true);
  }
});
