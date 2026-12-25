import { afterEach, expect, it, vi } from 'vitest';
import { sol } from '../../data/sol';
import { planCourse, type Order, type Result } from '../../lib/flight/navigation';
import { account } from '../../lib/flight/ship-economy';
import { openIndustry } from '../../lib/flight/ship-industry';
import { LOADING, STORES } from '../../lib/story/script';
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
  const store = () => new ShipStore(vi.fn(), () => storage);
  return { store, read: () => JSON.parse(raw!) };
}

// Fly the course a new flight opens with, all the way to her berth at the Moon.
function toTheMoon(session: ReturnType<ShipStore['open']>) {
  expect(session.nav.execute()).toBe(true);
  session.ship.clock.rate = 3600;
  for (let i = 0; i < 400 && session.ship.phase !== 'arrived'; i++) session.advance(60);
  expect(session.here).toBe('moon');
}

it('starts no story by itself, and a flight saved before the story still opens', () => {
  const { store, read } = setup();
  const first = store();
  const session = first.open(() => {}, 1000);
  expect(session.story).toBeNull();
  expect(session.snapshot(true).story).toBeUndefined();
  first.write(session, 1000);
  expect(read().story).toBeUndefined();
  expect(store().open(() => {}, 2000).story).toBeNull();
});

it('plays the muster on a real flight and keeps it through a save', () => {
  const { store, read } = setup();
  const first = store();
  const session = first.open(() => {}, 1000);
  expect(session.beginStory()).toBe(true);
  expect(session.beginStory()).toBe(false);
  expect(session.snapshot(true).story?.chapter.id).toBe('muster');
  // Nothing is loaded from Earth.
  expect(session.storyOrder({ kind: 'load' })).toBe(false);
  toTheMoon(session);
  expect(session.snapshot(true).story?.objectives[0].done).toBe(true);
  const metal = session.industry.stores.metal;
  expect(session.storyOrder({ kind: 'load' })).toBe(true);
  expect(session.storyOrder({ kind: 'muster' })).toBe(true);
  session.ship.clock.elapsed += LOADING;
  const told = session.snapshot(true);
  expect(told.storyMoved).toBe(true);
  expect(told.story?.chapter.id).toBe('claims');
  expect(told.story?.stores.aboard).toBe(STORES);
  expect(session.industry.stores.metal).toBe(metal + 300);
  // The same reading again moves nothing, so nothing is saved for it.
  expect(session.snapshot(true).storyMoved).toBe(false);

  first.write(session, 5000);
  expect(read().story.chapter).toBe('claims');
  const again = store().open(() => {}, 5000);
  expect(again.story).toEqual(session.story);
  expect(again.snapshot(true).story?.force.every((ship) => ship.joined)).toBe(true);
});

it('counts her as at a world while she manoeuvres round it off her berth, as in a fight', () => {
  const { store } = setup();
  const session = store().open(() => {}, 1000);
  session.beginStory();
  toTheMoon(session);
  expect(session.snapshot(true).story?.objectives[0].done).toBe(true);
  session.ship.setFlight(structuredClone(session.ship.state), session.ship.fuel);
  expect(session.here).toBeUndefined();
  expect(session.storyFacts()).toMatchObject({ world: 'moon', berthed: false });
  // An arrival stays made.
  expect(session.snapshot(true).story?.objectives[0].done).toBe(true);
  // The yard loads only alongside.
  expect(session.storyOrder({ kind: 'load' })).toBe(false);
});

it('waits for the Admiral deck: other decks read the flight without telling the story', () => {
  const { store } = setup();
  const session = store().open(() => {}, 1000);
  session.beginStory();
  toTheMoon(session);
  const before = session.story;
  expect(session.snapshot().storyMoved).toBe(false);
  expect(session.story).toBe(before);
  expect(session.snapshot(true).storyMoved).toBe(true);
});

it('drops a story that does not read back and keeps the flight', () => {
  const { store, read } = setup();
  const first = store();
  const session = first.open(() => {}, 1000);
  session.beginStory();
  first.write(session, 1000);
  const saved = read();
  saved.story.chapter = 'mutiny';
  const { store: reopened } = setup(JSON.stringify(saved));
  const next = reopened().open(() => {}, 2000);
  expect(next.story).toBeNull();
  expect(next.ship.phase).toBe('parked');
});

it('leaves the flight as it is when the story is abandoned, and ends with a reset', () => {
  const { store } = setup();
  const first = store();
  const session = first.open(() => {}, 1000);
  session.beginStory();
  toTheMoon(session);
  session.storyOrder({ kind: 'load' });
  session.ship.clock.elapsed += LOADING;
  session.snapshot(true);
  const stores = session.industry.stores;
  expect(session.abandonStory()).toBe(true);
  expect(session.story).toBeNull();
  expect(session.industry.stores).toEqual(stores);
  expect(session.here).toBe('moon');
  session.beginStory();
  const fresh = first.reset(() => {}, 9000)!;
  expect(fresh.story).toBeNull();
});

it('pays a retainer into the account and the ledger, and turns ore away from full bunkers', () => {
  const { store } = setup();
  const session = store().open(() => {}, 1000);
  session.beginStory();
  const before = account(session.fleet, session.mining).balance;
  // The session applies what the story asks through one private door.
  const apply = (session as unknown as { apply(effects: unknown[]): void }).apply.bind(session);
  apply([{ kind: 'credits', amount: 60, text: 'Ahuna Ice Combine · retainer' }]);
  expect(account(session.fleet, session.mining).balance).toBe(before + 60);
  expect(session.fleet.exchange.history[0]).toMatchObject({ kind: 'Retainer', change: 60 });
  session.industry = { ...openIndustry(), stores: { ice: 0, basalt: 0, hydrate: 0, metal: 1990, pgm: 0 } };
  apply([{ kind: 'stock', material: 'ice', kg: 40 }]);
  expect(session.industry.stores.ice).toBe(10);
  session.industry = { ...session.industry, drones: 2 };
  apply([{ kind: 'drone' }]);
  expect(session.industry.drones).toBe(1);
  session.ship.clock.rate = 86400;
  apply([{ kind: 'slow' }]);
  expect(session.ship.clock.rate).toBe(60);
});
