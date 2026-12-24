import { Box3, MeshBasicMaterial, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { wingTypes } from '../../lib/flight/aurora/grid';
import { apron, apronSpots, apronX, apronY, deckScale, lengthM, locks, parking } from './airframes';
import { spec } from './canon';
import { eagleGeometry, eagleParts } from './eagles';
import { makePetrel } from './petrel';
import { metresPerUnit } from './profile';
import { ApronControl, callSigns, organisation, station, wingPlan, type LaneState } from './squadrons';

describe('squadron make-up', () => {
  it('seats the whole complement of the spec poster in four squadrons of three flights of four', () => {
    const { squadrons, seats } = wingPlan('eagle');
    expect(seats).toHaveLength(spec.fighters);
    expect(squadrons.map((s) => s.name)).toEqual(callSigns.map((call) => call + ' Squadron'));
    for (const squadron of squadrons) {
      expect(squadron.seats).toHaveLength(12);
      expect(squadron.flights.map((f) => f.length)).toEqual([4, 4, 4]);
      expect(squadron.seats.map((s) => s.number)).toEqual(Array.from({ length: 12 }, (_, i) => i + 1));
    }
    expect(organisation.tier).toBe('E');
  });
  it('gives every seat its own stand and call sign, and every flight one fighter per tube', () => {
    for (const wing of wingTypes) {
      const { squadrons, seats } = wingPlan(wing);
      const { stands } = parking(wing);
      expect(seats).toHaveLength(stands.length);
      expect(new Set(seats.map((s) => s.stand)).size).toBe(stands.length);
      expect(new Set(seats.map((s) => s.name)).size).toBe(stands.length);
      for (const seat of seats) {
        expect([seat.x, seat.y]).toEqual([stands[seat.stand].x, stands[seat.stand].y]);
        expect(Math.sign(seat.y)).toBe(seat.side);
      }
      for (const flight of squadrons.flatMap((s) => s.flights))
        expect(flight.map((s) => s.side + ':' + s.lane).sort()).toEqual(['-1:0', '-1:1', '1:0', '1:1']);
    }
    expect(wingPlan('eagle').seats[0].name).toBe('Eagle Alpha 1');
  });
  it('splits the forty wider interceptors unevenly, larger squadrons first', () => {
    for (const wing of ['corinari', 'takaran'] as const)
      expect(wingPlan(wing).squadrons.map((s) => s.seats.length)).toEqual([12, 12, 8, 8]);
  });
  it('stands Alpha at the bow end of both bays, nearest the tubes, and Delta furthest aft', () => {
    const { squadrons } = wingPlan('eagle');
    const reach = squadrons.map((s) => [Math.min(...s.seats.map((x) => x.x)), Math.max(...s.seats.map((x) => x.x))]);
    for (let i = 1; i < reach.length; i++) expect(reach[i][1]).toBeLessThan(reach[i - 1][0]);
  });
  it('keeps every seat a separate station, port craft to port', () => {
    const { seats } = wingPlan('eagle');
    const points = seats.map(station);
    for (const [i, a] of points.entries()) {
      expect(Math.sign(a.y)).toBe(seats[i].side);
      for (const b of points.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeGreaterThan(6);
    }
  });
});

describe('apron touchdown spots', () => {
  const fighter = Math.max(...wingTypes.map((w) => lengthM[w])) / metresPerUnit;
  it('lie on the apron plate in line with the three locks, a fore and an aft spot to a lane', () => {
    expect(apronSpots).toHaveLength(6);
    for (const spot of apronSpots) {
      expect(spot.y).toBe(locks[spot.lane].y);
      expect(spot.x - fighter / 2).toBeGreaterThan(apron.aft);
      expect(spot.x + fighter / 2).toBeLessThan(apron.fore - 0.5);
      expect(Math.abs(spot.y) + 1).toBeLessThan(apron.half);
    }
    // The side lanes are the two Petrel stands. The centre lane is no shuttle's.
    expect(apronSpots.filter((s) => s.row === 'fore').map((s) => [s.x, s.y])).toEqual([
      [apronX, -apronY],
      [apronX, 0],
      [apronX, apronY],
    ]);
  });
  it('leaves room nose to tail in a lane, and between a centre fighter and a Petrel either side', () => {
    const [fore, aft] = apronSpots.filter((s) => s.lane === 1);
    expect(fore.x - aft.x - fighter).toBeGreaterThan(1);
    // The widest fighter, wings spread, beside a Petrel standing on her own stand.
    const half = (geometry: BufferGeometry) =>
      geometry.boundingBox?.max.y ?? (geometry.computeBoundingBox(), geometry.boundingBox!.max.y);
    const parts = eagleParts(0.45);
    const widest = Math.max(
      half(eagleGeometry(false, 0.45)) * deckScale('eagle'),
      half(parts.bodies.corinari) * deckScale('corinari'),
      half(parts.bodies.takaran) * deckScale('takaran'),
    );
    const petrel = new Box3().setFromObject(makePetrel(new MeshBasicMaterial()).root).max.y * deckScale('petrel');
    expect(apronY - widest - petrel).toBeGreaterThan(0.5);
  });
});

describe('apron spot allocation', () => {
  const both: LaneState[] = ['standing', 'open', 'standing'];
  const place = (spot?: { lane: number; row: string }) => spot && spot.lane + spot.row;
  it('gives fighters only the centre lane while both shuttles stand on theirs, fore spot first', () => {
    const deck = new ApronControl<string>();
    expect(place(deck.reserve('a', both))).toBe('1fore');
    expect(place(deck.reserve('b', both))).toBe('1aft');
    expect(deck.reserve('c', both)).toBeUndefined();
    expect(deck.occupied).toBe(2);
    expect(deck.busy(1)).toBe(true);
    expect(deck.busy(0) || deck.busy(2)).toBe(false);
  });
  it('opens a Petrel lane only while that shuttle is away, never when she stands, loads or is due back', () => {
    for (const state of ['standing', 'inbound', 'held'] as const) {
      const deck = new ApronControl<string>();
      const lanes: LaneState[] = [state, 'open', 'standing'];
      deck.reserve('a', lanes);
      deck.reserve('b', lanes);
      expect(deck.reserve('c', lanes)).toBeUndefined();
    }
    const deck = new ApronControl<string>();
    const lanes: LaneState[] = ['standing', 'open', 'open'];
    expect(['a', 'b', 'c', 'd'].map((craft) => place(deck.reserve(craft, lanes)))).toEqual([
      '1fore',
      '1aft',
      '2fore',
      '2aft',
    ]);
    expect(deck.reserve('e', lanes)).toBeUndefined();
    // Her shuttle turns for home: the fighters there finish, and no more follow.
    lanes[2] = 'inbound';
    deck.release('c');
    expect(deck.busy(2)).toBe(true);
    expect(deck.reserve('e', lanes)).toBeUndefined();
    deck.release('d');
    expect(deck.busy(2)).toBe(false);
  });
  it('tows a lane nose first through its lock and keeps the fore spot empty for the fighter behind', () => {
    const deck = new ApronControl<string>();
    deck.reserve('fore', both);
    deck.reserve('aft', both);
    expect(deck.canTow('aft')).toBe(false);
    expect(deck.tow('aft')).toBe(false);
    expect(deck.tow('fore')).toBe(true);
    // The lock is in use, so the next arrival takes the aft spot, never the one under the tow.
    expect(deck.canTow('aft')).toBe(false);
    expect(deck.reserve('late', both)).toBeUndefined();
    deck.release('fore');
    expect(deck.offer(both)).toBeUndefined();
    expect(deck.tow('aft')).toBe(true);
    expect(place(deck.reserve('late', both))).toBe('1aft');
    expect(deck.canTow('late')).toBe(false);
    deck.release('aft');
    expect(deck.tow('late')).toBe(true);
    deck.release('late');
    expect(deck.busy(1)).toBe(false);
    expect(place(deck.offer(both))).toBe('1fore');
  });
});
