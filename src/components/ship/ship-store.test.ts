import { afterEach, expect, it, vi } from 'vitest';
import { sol } from '../../data/sol';
import { planCourse, type Order, type Result } from '../../lib/flight/navigation';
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
