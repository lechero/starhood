import { afterEach, expect, it, vi } from 'vitest';
import { sol } from '../../data/sol';
import { OTHER_HULL } from '../../engine/ship-session';
import { admiralProfile, profileFor, SHIP_KEY, shipProfile, vesselProfile } from '../../lib/flight/deck-profile';
import { planCourse, type Order, type Result } from '../../lib/flight/navigation';
import { UNCHARTED_KEY, UNCHARTED_ORDERS_KEY, unchartedProfile } from '../../lib/uncharted/profile';
import { connectFleetBook, ORDERS_KEY } from '../../lib/vessel/fleet-book';
import { OrderBook } from '../../lib/vessel/orders';
import { ShipStore, storeShip } from './ship-store';

// Two ships are flown from one browser: Aurora on /admiral, /ship and
// /vessel, and Windfall on /uncharted. These tests hold what keeps them
// apart: what a profile says of each, and that neither flight can read,
// write or reset the other's save or orders.

// A parked ship asks for a course to every world, to compare them. Only the
// Moon's is solved, the one both ships open with: no save holds the others,
// and Windfall's took 15 s and more for each flight opened.
class WorkerStub {
  onmessage!: (event: { data: Result }) => void;
  postMessage(order: Order) {
    if (order.target === 'moon') this.onmessage({ data: { course: planCourse(sol, order) } });
  }
  terminate() {}
}
afterEach(() => vi.unstubAllGlobals());

// One storage for both pages, as one browser tab has.
function browser() {
  vi.stubGlobal('Worker', WorkerStub);
  const kept = new Map<string, string>();
  const writes: string[] = [];
  const storage = {
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => {
      writes.push(key);
      kept.set(key, value);
    },
  };
  vi.stubGlobal('localStorage', storage);
  const said: string[] = [];
  // A write that lands clears the last complaint with an empty word.
  const report = (message: string) => void (message && said.push(message));
  return {
    kept,
    writes,
    said,
    admiral: () => new ShipStore(report, () => storage, () => storeShip(admiralProfile)),
    uncharted: () => new ShipStore(report, () => storage, () => storeShip(unchartedProfile)),
  };
}

it('gives Aurora’s three decks the values her code used before there were profiles', () => {
  for (const profile of [admiralProfile, vesselProfile, shipProfile]) {
    expect(profile.saveKey).toBe('starhood:ship');
    expect(profile.ordersKey).toBe('starhood:vessel-orders');
    expect(profile.ship).toMatchObject({ name: 'Aurora', prefix: 'UES', registry: 'CV-01', dryKg: 10_000, tankKg: 20_000, pods: 32, shuttles: 2 });
    expect([...profile.ship.drives]).toEqual([1, 1.5, 2, 2.5, 3]);
    expect(profile.ship.hull).toBeUndefined();
    expect(profile.fleet).toBe('navy');
    expect(profile.freeFuel).toBe(true);
    expect(profile.game).toBeUndefined();
    // A store that is told nothing keeps the key and the flight it always had.
    expect(storeShip(profile)).toBeUndefined();
  }
  expect(admiralProfile.story).toBe('first-command');
  expect(profileFor(true, true)).toBe(admiralProfile);
  expect(profileFor(true, false)).toBe(vesselProfile);
  expect(profileFor(false, false)).toBe(shipProfile);
  expect(profileFor()).toBe(shipProfile);
  expect(SHIP_KEY).toBe('starhood:ship');
  expect(ORDERS_KEY).toBe('starhood:vessel-orders');
});

it('gives Windfall a ship, a save and an orders book of her own, and no word of Aurora’s', () => {
  expect(unchartedProfile.saveKey).toBe('starhood:uncharted');
  expect(unchartedProfile.ordersKey).toBe('starhood:uncharted-orders');
  expect(UNCHARTED_KEY).not.toBe(SHIP_KEY);
  expect(UNCHARTED_ORDERS_KEY).not.toBe(ORDERS_KEY);
  expect(unchartedProfile.ship).toMatchObject({ hull: 'magpie', name: 'Windfall', class: 'Magpie', lengthM: 140, dryKg: 8_000, tankKg: 12_000, pods: 32, shuttles: 2 });
  expect([...unchartedProfile.ship.drives]).toEqual([1, 1.5]);
  expect(unchartedProfile.fleet).toBe('none');
  expect(unchartedProfile.freeFuel).toBe(false);
  expect(unchartedProfile.story).toBeNull();
  // Every label a board takes from the profile.
  const labels = [unchartedProfile.ship.name, unchartedProfile.ship.prefix, unchartedProfile.ship.registry, unchartedProfile.ship.class, unchartedProfile.rank ?? ''];
  for (const label of labels) expect(label).not.toMatch(/aurora|cv-01|admiral|ues/i);
  expect(storeShip(unchartedProfile)?.key).toBe('starhood:uncharted');
  expect(storeShip(unchartedProfile)?.flight.navy).toBe(false);
});

it('saves the outer arms for Windfall and keeps the original pair for Aurora', () => {
  const b = browser();
  const store = b.uncharted();
  const windfall = store.open(() => {}, 1_000);
  const aurora = b.admiral().open(() => {}, 1_000);
  expect(windfall.snapshot().local?.dock).toBe('arm-a');
  for (const arm of ['arm-c', 'arm-d'] as const) {
    expect(aurora.reserveDock(aurora.berth!, arm)).toBe(false);
    expect(windfall.reserveDock(windfall.berth!, arm)).toBe(true);
    store.write(windfall, 1_000);
    expect(b.uncharted().open(() => {}, 1_000).snapshot().local?.dock).toBe(arm);
  }
  expect(b.said).toEqual([]);
});

it('keeps two flights on one storage, and neither changes a byte of the other', () => {
  const b = browser();
  const admiral = b.admiral();
  const aurora = admiral.open(() => {}, 1_000);
  admiral.write(aurora, 1_000);
  const auroraFirst = b.kept.get('starhood:ship')!;
  expect(b.kept.has('starhood:uncharted')).toBe(false);

  // The player goes to /uncharted in the same tab.
  const uncharted = b.uncharted();
  const windfall = uncharted.open(() => {}, 2_000);
  uncharted.write(windfall, 2_000);
  const windfallFirst = b.kept.get('starhood:uncharted')!;
  expect(b.kept.get('starhood:ship')).toBe(auroraFirst);
  expect(JSON.parse(windfallFirst).hull).toBe('magpie');
  expect(JSON.parse(auroraFirst).hull).toBeUndefined();

  // And back, and there again: each write lands under its own key only.
  b.writes.length = 0;
  admiral.write(aurora, 3_000);
  expect(new Set(b.writes)).toEqual(new Set(['starhood:ship']));
  expect(b.kept.get('starhood:uncharted')).toBe(windfallFirst);
  const auroraSecond = b.kept.get('starhood:ship')!;
  b.writes.length = 0;
  uncharted.write(windfall, 4_000);
  expect(new Set(b.writes)).toEqual(new Set(['starhood:uncharted']));
  expect(b.kept.get('starhood:ship')).toBe(auroraSecond);

  // After a reload each page finds its own ship and says nothing.
  const again = b.admiral().open(() => {}, 5_000);
  const hers = b.uncharted().open(() => {}, 5_000);
  expect(again.hull).toBeUndefined();
  expect(hers.hull).toBe('magpie');
  expect(again.ship.fuel).toBe(20_000);
  expect(hers.ship.fuel).toBeLessThan(12_000);
  expect(b.said).toEqual([]);
});

it('begins Windfall again without touching Aurora’s flight, and the other way round', () => {
  const b = browser();
  const admiral = b.admiral();
  const aurora = admiral.open(() => {}, 1_000);
  admiral.write(aurora, 1_000);
  const uncharted = b.uncharted();
  const windfall = uncharted.open(() => {}, 1_000);
  uncharted.write(windfall, 1_000);
  const auroraRaw = b.kept.get('starhood:ship')!;
  const windfallRaw = b.kept.get('starhood:uncharted')!;

  b.writes.length = 0;
  expect(uncharted.reset(() => {}, 9_000)).toBeTruthy();
  expect(new Set(b.writes)).toEqual(new Set(['starhood:uncharted']));
  expect(b.kept.get('starhood:ship')).toBe(auroraRaw);
  expect(b.kept.get('starhood:uncharted')).not.toBe(windfallRaw);

  const windfallNew = b.kept.get('starhood:uncharted')!;
  b.writes.length = 0;
  expect(admiral.reset(() => {}, 9_000)).toBeTruthy();
  expect(new Set(b.writes)).toEqual(new Set(['starhood:ship']));
  expect(b.kept.get('starhood:uncharted')).toBe(windfallNew);
});

it('refuses a flight that was saved for the other ship, with a clear word, and repairs nothing', () => {
  const b = browser();
  const admiral = b.admiral();
  admiral.write(admiral.open(() => {}, 1_000), 1_000);
  const uncharted = b.uncharted();
  uncharted.write(uncharted.open(() => {}, 1_000), 1_000);
  const auroraRaw = b.kept.get('starhood:ship')!;
  const windfallRaw = b.kept.get('starhood:uncharted')!;

  // Each save turns up under the other page's key, as a careless copy would do.
  b.kept.set('starhood:ship', windfallRaw);
  b.kept.set('starhood:uncharted', auroraRaw);
  b.writes.length = 0;
  const wrongAurora = b.admiral();
  const flownA = wrongAurora.open(() => {}, 2_000);
  const wrongWindfall = b.uncharted();
  const flownW = wrongWindfall.open(() => {}, 2_000);
  expect(b.said).toHaveLength(2);
  for (const word of b.said) expect(word).toContain(OTHER_HULL);
  // Each page flies a fresh ship of its own kind, and the foreign save stays as it was until a course is flown.
  expect(flownA.hull).toBeUndefined();
  expect(flownW.hull).toBe('magpie');
  // A course that is only plotted is not flown yet.
  for (const flown of [flownA, flownW]) expect(flown.nav.course?.target).toBe('moon');
  wrongAurora.write(flownA, 2_000);
  wrongWindfall.write(flownW, 2_000);
  expect(b.writes).toEqual([]);
  expect(b.kept.get('starhood:ship')).toBe(windfallRaw);
  expect(b.kept.get('starhood:uncharted')).toBe(auroraRaw);
});

it('keeps each ship’s orders in a book of its own', () => {
  const kept = new Map<string, string>();
  const keys: string[] = [];
  const storage = {
    getItem: (key: string) => (keys.push(key), kept.get(key) ?? null),
    setItem: (key: string, value: string) => (keys.push(key), void kept.set(key, value)),
  };
  const hers = new OrderBook();
  connectFleetBook(hers, storage, unchartedProfile.ordersKey);
  hers.sight(2_461_000.5);
  expect(new Set(keys)).toEqual(new Set(['starhood:uncharted-orders']));

  // A new epoch empties a book. It must be her book, never Aurora's.
  keys.length = 0;
  const auroras = new OrderBook();
  connectFleetBook(auroras, storage);
  auroras.sight(2_461_100.5);
  expect(new Set(keys)).toEqual(new Set(['starhood:vessel-orders']));
  const before = kept.get('starhood:vessel-orders');
  hers.sight(2_462_000.5);
  expect(kept.get('starhood:vessel-orders')).toBe(before);
});
