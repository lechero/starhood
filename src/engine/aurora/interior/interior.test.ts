import { afterEach, expect, it, vi } from 'vitest';
import { J2000 } from '../../../lib/astro/constants';
import { ShipSession } from '../../ship-session';
import { deckLoad, initialFlights } from '../sortie';
import { apron } from '../airframes';
import { domes } from '../fittings';
import { driveOffsets, halfBeam } from '../shell';
import { machinery, maintenanceGallery } from './engineering';
import { highBay } from './cutaway';
import { decks, roomFloor, engineSpaces, stations } from './layout';
import { choices, closer, parentOf, type InteriorFocus } from './navigation';
import { deckPlan, deckSlice } from './rooms';
import { instruments } from './telemetry';

it('zooms through the command deck and bridge to the captain and back to the hull', () => {
  const path: InteriorFocus[] = [
    { level: 'stack' },
    { level: 'deck', deck: 0 },
    { level: 'bridge' },
    { level: 'station', station: 0 },
  ];
  for (const [i, level] of path.entries()) {
    expect(closer(level)).toEqual(path[i + 1]);
    expect(parentOf(level)).toEqual(path[i - 1]);
  }
  expect(stations[0].name).toBe('Captain');
});

it('links every pickable room and console to its own directory entry', () => {
  const stack = { level: 'stack' } as const;
  expect(
    choices(stack)
      .map((d) => d.code)
      .join(''),
  ).toEqual('ABCDEFGH');
  let compartments = 0;
  for (const [i, d] of decks.entries()) {
    const deck = closer(stack, i)!;
    expect(choices(stack)[i].target).toEqual(deck);
    const list = choices(deck);
    expect(list).toHaveLength(d.rooms.length);
    expect(new Set(list.map((r) => r.code)).size).toBe(d.rooms.length);
    for (const [j, room] of d.rooms.entries()) {
      compartments++;
      expect(room.purpose).toBeTruthy();
      const entry = list[j];
      expect(entry.name).toBe(room.name);
      expect(entry.target).toEqual(closer(deck, j));
      expect(parentOf(entry.target)).toEqual(deck);
      expect(closer(entry.target) === undefined).toBe(room.fitting !== 'bridge');
      for (const other of d.rooms.slice(j + 1)) {
        const overlapX = Math.abs(room.x - other.x) < (room.w + other.w) / 2;
        const overlapY = Math.abs(room.y - other.y) < (room.h + other.h) / 2;
        expect(overlapX && overlapY, room.name + ' / ' + other.name).toBe(false);
      }
    }
  }
  expect(compartments).toBe(164);
  const bridge = { level: 'bridge' } as const;
  expect(new Set(stations.map((st) => st.code)).size).toBe(13);
  for (const [i, entry] of choices(bridge).entries()) {
    expect(entry.target).toEqual(closer(bridge, i));
    expect(parentOf(entry.target)).toEqual(bridge);
    expect(stations[i].action).toBeTruthy();
  }
});

it('builds finite indexed geometry including individual room close-ups centered at the origin', () => {
  for (const [i, d] of decks.entries()) {
    const rooms = d.rooms.map((r) => deckPlan(d, r));
    for (const room of rooms) {
      room.computeBoundingBox();
      const { min, max } = room.boundingBox!;
      expect(max.x + min.x).toBeCloseTo(0, 3);
      expect(max.y + min.y).toBeCloseTo(0, 3);
    }
    for (const g of [
      deckSlice(i),
      deckPlan(d),
      ...rooms,
      ...(i === 0 ? [machinery(), maintenanceGallery(1), maintenanceGallery(-1), highBay()] : []),
    ]) {
      const { position, normal, color, glow } = g.attributes;
      for (const attr of [position, normal, color, glow]) {
        expect(attr.count).toBe(position.count);
        expect(attr.array.every(Number.isFinite)).toBe(true);
      }
      expect(g.index!.array.every((n) => n < position.count)).toBe(true);
      expect(g.index!.count).toBeGreaterThan(0);
      g.dispose();
    }
  }
});

const patrol = deckLoad(initialFlights());
const docked = { ...patrol, eagles: 8, leadEagle: true, secondEagle: true };
it('fits every floor in the hull and keeps the upper islands separate', () => {
  for (const deck of decks) {
    for (const r of deck.rooms) {
      // The apron stands in the open notch, outside the pressure hull.
      if (r.name === 'Flight apron') {
        expect(r.x - r.w / 2).toBeGreaterThanOrEqual(apron.aft);
        expect(r.x + r.w / 2).toBeLessThanOrEqual(apron.fore);
        expect(Math.abs(r.y) + r.h / 2).toBeLessThanOrEqual(apron.half);
        continue;
      }
      for (let j = 0; j <= 32; j++) {
        const edge = halfBeam(r.x + r.w * (j / 32 - 0.5), roomFloor(deck, r));
        expect(edge, deck.id + ' ' + r.name).toBeGreaterThan(Math.abs(r.y) + r.h / 2);
      }
    }
  }
  // A and B decks stop at the waist, which lies below them, and resume aft.
  for (const deck of [decks[0], decks[1]]) {
    expect(halfBeam(18, deck.z)).toBe(0);
    expect(halfBeam(60, deck.z)).toBeGreaterThan(0);
    expect(halfBeam(-60, deck.z)).toBeGreaterThan(0);
  }
  expect(halfBeam(18, decks[3].z)).toBeGreaterThan(0);
});
it('lines up engineering with all four external drive nozzles and radiation domes', () => {
  const spaces = engineSpaces.map((s) => s.room);
  expect(
    spaces
      .filter((r) => r.fitting === 'plant')
      .map((r) => r.y)
      .sort((a, b) => a - b),
  ).toEqual(driveOffsets);
  // A reactor stands under each of the four radiation domes.
  const order = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1];
  const reactors = spaces
    .filter((r) => r.fitting === 'reactor')
    .map((r) => [r.x, r.y])
    .sort(order);
  const crowns = domes.map((d) => [d.x, d.y]).sort(order);
  expect(reactors).toHaveLength(4);
  for (const [i, [x, y]] of reactors.entries()) {
    expect(x).toBeCloseTo(crowns[i][0], 6);
    expect(y).toBeCloseTo(crowns[i][1], 6);
  }
});

afterEach(() => vi.unstubAllGlobals());

it('derives bridge readings from the ship snapshot before a course is available', () => {
  vi.stubGlobal(
    'Worker',
    class {
      postMessage() {}
      terminate() {}
    },
  );
  const session = new ShipSession(() => {}, J2000);
  const status = session.snapshot();
  const t = instruments({ ...status, heading: -Math.PI / 2, range: 299792.458 }, patrol);
  expect(t.heading).toBe('270.0°');
  expect(t.destination).toBe('Moon');
  expect(t.metrics.course[2][1]).toBe('No plot');
  expect(t.communications[2][1]).toBe('1.00 s');
  expect(t.metrics.wing[1][1]).toBe('4 Eagles');
  expect(instruments(status, docked).metrics.wing[1][1]).toBe('8 Eagles');
});
