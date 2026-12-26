import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { sol } from '../../data/sol';
import { DRIVE_SETTINGS } from '../../lib/flight/controls';
import { DRY_MASS, TANK_CAPACITY } from '../../lib/flight/fuel';
import { planCourse, type Order, type Result } from '../../lib/flight/navigation';
import { emptyFleet, petrels } from '../../lib/flight/ship-dispatch';
import { holdCapacity, podKg } from '../../lib/flight/ship-freight';
import { openIndustry } from '../../lib/flight/ship-industry';
import { parseShipSave } from '../../lib/flight/ship-save';
import { OrderBook } from '../../lib/vessel/orders';
import { connectFleetBook } from '../../lib/vessel/fleet-book';
import type { ShipSession } from '../../engine/ship-session';
import { ShipStore } from './ship-store';

// The guard rails of /admiral. Other decks share her code through a profile,
// and every value that profile replaces has today's as its default. These
// tests hold today's values, so a seam that changes Aurora's flight, her
// save or her keys fails here before anybody sees it on the page.
//
// The numbers were taken from main at c611e72 (26 December 2026). Change one
// only when Admiral itself is meant to change.

class WorkerStub {
  onmessage!: (event: { data: Result }) => void;
  postMessage(order: Order) {
    try {
      this.onmessage({ data: { course: planCourse(sol, order) } });
    } catch (error) {
      this.onmessage({ data: { error: String(error) } });
    }
  }
  terminate() {}
}

afterEach(() => vi.unstubAllGlobals());

function setup(raw: string | null = null) {
  vi.stubGlobal('Worker', WorkerStub);
  const writes: string[] = [];
  const storage = {
    getItem: () => raw,
    setItem: (key: string, value: string) => {
      writes.push(key);
      raw = value;
    },
  };
  const report = vi.fn();
  return { store: () => new ShipStore(report, () => storage), writes, report, raw: () => raw };
}

const round = (value: number, digits = 6) => Number(value.toPrecision(digits));
// What a session says of her flight, with numbers short enough to hold on
// another machine: where she is, what is in the tank and what she owns.
function digest(session: ShipSession) {
  const s = session.snapshot(true);
  const c = s.course;
  return {
    phase: s.phase,
    reference: s.reference,
    berth: s.berth?.name,
    here: s.here,
    fuel: round(s.liveFuel),
    credits: s.credits,
    paused: s.paused,
    elapsed: round(s.voyage.elapsed, 9),
    position: s.state.position.map((x) => round(x)),
    course: c && {
      target: c.target,
      drive: c.drive,
      deltaV: round(c.deltaV),
      fuelUsed: round(c.fuelUsed),
      days: round((c.arrival - c.departure) / 86400, 5),
    },
    story: s.story?.chapter,
    force: s.force?.ships.length,
  };
}

const read = (name: string) => readFileSync(join(import.meta.dirname, '../../lib/old-saves', name + '.json'), 'utf8');

it('keeps the numbers Aurora is built on', () => {
  expect([DRY_MASS, TANK_CAPACITY]).toEqual([10_000, 20_000]);
  expect([...DRIVE_SETTINGS]).toEqual([1, 1.5, 2, 2.5, 3]);
  expect([holdCapacity, podKg, petrels.length]).toEqual([32, 50, 2]);
  const fleet = emptyFleet();
  expect(fleet.hold).toHaveLength(32);
  expect(fleet.shuttles.map((f) => f.at)).toEqual(['aurora', 'aurora']);
  const industry = openIndustry();
  expect(industry.bays).toHaveLength(2);
  expect(industry.craft).toEqual({ scout: 1, harvester: 1 });
});

it('opens a fresh Admiral flight the way main does', () => {
  const { store } = setup();
  const session = store().open(() => {}, 1_000);
  expect(session.ship.fuel).toBe(TANK_CAPACITY);
  expect(session.ship.mass).toBeUndefined();
  expect(digest(session)).toMatchInlineSnapshot(`
    {
      "berth": "Meridian Yard",
      "course": {
        "days": 1.1345,
        "deltaV": 7.38104,
        "drive": 1,
        "fuelUsed": 872.777,
        "target": "moon",
      },
      "credits": 0,
      "elapsed": 0,
      "force": undefined,
      "fuel": 20000,
      "here": "earth",
      "paused": true,
      "phase": "parked",
      "position": [
        -26991800,
        144591000,
        9763.47,
      ],
      "reference": "earth",
      "story": undefined,
    }
  `);
}, 120_000);

it('flies the first crossing to the Moon on the same clock and the same fuel', () => {
  const { store } = setup();
  const session = store().open(() => {}, 1_000);
  expect(session.nav.execute()).toBe(true);
  const course = session.ship.course!;
  const marks = [0.25, 0.5, 0.75, 1].map((part) => {
    session.ship.clock.elapsed = course.departure + part * (course.arrival - course.departure);
    session.ship.sync();
    return { fuel: round(session.ship.fuel), position: session.ship.state.position.map((x) => round(x)) };
  });
  expect(marks).toMatchInlineSnapshot(`
    [
      {
        "fuel": 19514,
        "position": [
          -28024500,
          144390000,
          2691.59,
        ],
      },
      {
        "fuel": 19514,
        "position": [
          -28833400,
          144200000,
          -2852.54,
        ],
      },
      {
        "fuel": 19514,
        "position": [
          -29636200,
          144009000,
          -8047.2,
        ],
      },
      {
        "fuel": 19127.2,
        "position": [
          -30435700,
          143816000,
          -13055.7,
        ],
      },
    ]
  `);
  expect(digest(session)).toMatchInlineSnapshot(`
    {
      "berth": "Selene 07",
      "course": {
        "days": 1.1345,
        "deltaV": 7.38104,
        "drive": 1,
        "fuelUsed": 872.777,
        "target": "moon",
      },
      "credits": 0,
      "elapsed": 104001.658,
      "force": undefined,
      "fuel": 19127.2,
      "here": "moon",
      "paused": false,
      "phase": "arrived",
      "position": [
        -30435700,
        143816000,
        -13055.7,
      ],
      "reference": "moon",
      "story": undefined,
    }
  `);
}, 120_000);

// A save is written in the order the session holds it and read back in the
// order of the schema, so the first reload may reorder keys. What it says
// must be the same, and from then on the bytes are too.
function reload(raw: string, at: number) {
  const next = setup(raw);
  const store = next.store();
  const session = store.open(() => {}, at);
  store.write(session, at);
  return { raw: next.raw()!, session, report: next.report };
}

it('writes a save that says the same after a reload, and the same bytes from then on', () => {
  const first = setup();
  const a = first.store();
  const session = a.open(() => {}, 1_000);
  session.nav.execute();
  session.advance(40);
  a.write(session, 1_000);
  const once = first.raw()!;
  const twice = reload(once, 1_000).raw;
  expect(JSON.parse(twice)).toEqual(JSON.parse(once));
  expect(reload(twice, 1_000).raw).toBe(twice);
  expect(Object.keys(JSON.parse(once)).sort()).toMatchInlineSnapshot(`
    [
      "atMs",
      "cinematic",
      "course",
      "docks",
      "draft",
      "elapsed",
      "epoch",
      "fleet",
      "industry",
      "jobs",
      "mining",
      "orbit",
      "paused",
      "rate",
      "refueled",
      "systems",
      "version",
    ]
  `);
}, 120_000);

function openOld(name: string) {
  const old = read(name);
  const at = parseShipSave(old).atMs + 60_000;
  const first = reload(old, at);
  expect(first.report).toHaveBeenLastCalledWith('');
  const second = reload(first.raw, at);
  expect(JSON.parse(second.raw)).toEqual(JSON.parse(first.raw));
  expect(reload(second.raw, at).raw).toBe(second.raw);
  return digest(first.session);
}

it('opens the old save of a flight under way as before', () => {
  expect(openOld('flight-under-way')).toMatchInlineSnapshot(`
    {
      "berth": "Selene 05",
      "course": {
        "days": 1.0785,
        "deltaV": 6.63821,
        "drive": 1,
        "fuelUsed": 786.102,
        "target": "moon",
      },
      "credits": 0,
      "elapsed": 93181.7661,
      "force": undefined,
      "fuel": 19213.9,
      "here": "moon",
      "paused": true,
      "phase": "arrived",
      "position": [
        -7535800,
        147294000,
        10061.7,
      ],
      "reference": "moon",
      "story": undefined,
    }
  `);
}, 120_000);

it('opens the old save of a flight with refits as before', () => {
  expect(openOld('flight-with-refits')).toMatchInlineSnapshot(`
    {
      "berth": "Meridian Yard",
      "course": {
        "days": 1.0785,
        "deltaV": 6.63821,
        "drive": 1,
        "fuelUsed": 786.102,
        "target": "moon",
      },
      "credits": 0,
      "elapsed": 0,
      "force": undefined,
      "fuel": 20000,
      "here": "earth",
      "paused": true,
      "phase": "parked",
      "position": [
        -4599200,
        147067000,
        -9004.77,
      ],
      "reference": "earth",
      "story": undefined,
    }
  `);
}, 120_000);

it('writes an Admiral flight to starhood:ship and her orders to starhood:vessel-orders, and nowhere else', () => {
  const { store, writes } = setup();
  const a = store();
  const session = a.open(() => {}, 1_000);
  session.nav.execute();
  a.write(session, 1_000);
  expect(new Set(writes)).toEqual(new Set(['starhood:ship']));

  const keys: string[] = [];
  const book = new OrderBook();
  connectFleetBook(book, {
    getItem: (key) => (keys.push(key), null),
    setItem: (key) => void keys.push(key),
  });
  book.sight(session.ship.epoch);
  expect(new Set(keys)).toEqual(new Set(['starhood:vessel-orders']));
}, 120_000);
