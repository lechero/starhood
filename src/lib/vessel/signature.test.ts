import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import {
  cold,
  coolIn,
  cooling,
  emission,
  exposure,
  heatAt,
  heatReach,
  heatWord,
  holds,
  radarReach,
  shadowed,
  signalReach,
  track,
  type Emitter,
  type Mover,
} from './signature';

const earth = 6371;
const hull = (id: string, at: Vec3, over: Partial<Emitter> = {}): Emitter => ({
  id,
  at,
  metres: 700,
  heat: 0,
  posture: 'silent',
  ...over,
});

describe('heat', () => {
  const burns = [{ at: 1000, seconds: 40 }];

  it('is cold before a burn, at the instant it is due and long after', () => {
    expect(heatAt(burns, 500)).toBe(0);
    // The burn is made when the clock moves past its start.
    expect(heatAt(burns, 1000)).toBe(0);
    expect(heatAt(burns, 1000 + 40 + 6 * 3600)).toBeLessThan(1e-9);
    expect(heatAt([], 5000)).toBe(0);
  });

  it('is full with the drive lit and fades by a factor of e every quarter hour', () => {
    expect(heatAt(burns, 1001)).toBe(1);
    expect(heatAt(burns, 1040)).toBe(1);
    expect(heatAt(burns, 1040 + cooling)).toBeCloseTo(1 / Math.E, 12);
    expect(heatAt(burns, 1040 + 2 * cooling)).toBeCloseTo(Math.E ** -2, 12);
  });

  it('takes the hottest of several burns', () => {
    const two = [...burns, { at: 4000, seconds: 30 }];
    expect(heatAt(two, 3990)).toBeCloseTo(Math.exp(-(3990 - 1040) / cooling), 12);
    expect(heatAt(two, 4010)).toBe(1);
  });

  it('says when she is cold again', () => {
    expect(coolIn(burns, 900)).toBe(0);
    const wait = coolIn(burns, 1040);
    expect(wait).toBeCloseTo(-cooling * Math.log(cold), 9);
    expect(heatAt(burns, 1040 + wait)).toBeCloseTo(cold, 12);
    expect(heatWord(heatAt(burns, 1040 + wait + 1))).toBe('Cold');
    expect(heatWord(heatAt(burns, 1041))).toBe('Cooling');
    expect(heatWord(heatAt(burns, 1020))).toBe('Drive lit');
    // Never a wait in the past.
    expect(coolIn(burns, 1040 + wait + 60)).toBe(0);
  });
});

describe('signature', () => {
  it('radiates with the area of the hull and nine times as much with the drive lit', () => {
    expect(emission(700, 0)).toBe(1);
    expect(emission(700, 1)).toBe(9);
    expect(emission(1400, 0)).toBe(4);
    // Reach goes with the root of power: with the length of the hull, and three times with a plume.
    expect(heatReach(700, 0)).toBe(6000);
    expect(heatReach(700, 1)).toBe(18_000);
    expect(heatReach(2800, 0)).toBe(24_000);
    expect(radarReach(700)).toBe(30_000);
    expect(radarReach(2800)).toBe(60_000);
    expect(signalReach.silent).toBe(0);
    expect(signalReach.radar).toBeGreaterThan(signalReach.link);
  });

  it('knows when the world stands between two hulls', () => {
    expect(shadowed([20_000, 0, 0], [-20_000, 0, 0], earth)).toBe(true);
    expect(shadowed([20_000, 0, 0], [0, 20_000, 0], earth)).toBe(false);
    // Both on the same side: the nearest point of the line is one of its ends.
    expect(shadowed([20_000, 0, 0], [9000, 100, 0], earth)).toBe(false);
    expect(shadowed([20_000, 0, 0], [20_000, 0, 0], earth)).toBe(false);
    // A line that grazes the limb is clear. One that dips below it is not.
    expect(shadowed([20_000, 6400, 0], [-20_000, 6400, 0], earth)).toBe(false);
    expect(shadowed([20_000, 6300, 0], [-20_000, 6300, 0], earth)).toBe(true);
  });
});

describe('who holds whom', () => {
  const watcher = hull('watcher', [20_000, 0, 0]);
  const at = (km: number): Vec3 => [20_000, km, 0];

  it('loses a cold, silent frigate beyond her radiators and finds her when she burns', () => {
    expect(holds(watcher, hull('vigil', at(5000)), earth)).toBe('Heat');
    expect(holds(watcher, hull('vigil', at(7000)), earth)).toBeUndefined();
    expect(holds(watcher, hull('vigil', at(7000), { heat: 1 }), earth)).toBe('Heat');
    expect(holds(watcher, hull('vigil', at(19_000), { heat: 1 }), earth)).toBeUndefined();
    // A battleship four times her length cannot hide at the same range.
    expect(holds(watcher, hull('defender', at(19_000), { metres: 2800 }), earth)).toBe('Heat');
  });

  it('hears a ship by what she sends', () => {
    expect(holds(watcher, hull('vigil', at(8000), { posture: 'link' }), earth)).toBe('Signals');
    expect(holds(watcher, hull('vigil', at(12_000), { posture: 'link' }), earth)).toBeUndefined();
    // A search radar is heard far beyond the range at which it finds anything.
    expect(holds(watcher, hull('vigil', at(40_000), { posture: 'radar' }), earth)).toBe('Signals');
    expect(holds(hull('vigil', at(40_000), { posture: 'radar' }), watcher, earth)).toBeUndefined();
  });

  it('finds a cold, silent ship with a radar, and gives the radar away', () => {
    const searcher = hull('searcher', [20_000, 0, 0], { posture: 'radar' });
    const quiet = hull('scout', at(25_000));
    expect(holds(searcher, quiet, earth)).toBe('Radar');
    expect(holds(quiet, searcher, earth)).toBe('Signals');
    expect(holds(searcher, hull('scout', at(31_000)), earth)).toBeUndefined();
  });

  it('holds nothing behind the world, whatever it sends', () => {
    const far = hull('vigil', [-20_000, 0, 0], { heat: 1, posture: 'radar' });
    expect(holds(watcher, far, earth)).toBeUndefined();
    expect(holds(hull('searcher', [20_000, 0, 0], { posture: 'radar' }), far, earth)).toBeUndefined();
    expect(holds(watcher, watcher, earth)).toBeUndefined();
  });

  it('gives a group its firmest track, and of two alike the nearer ship', () => {
    const contact = hull('raider', at(20_000), { metres: 2800 });
    const near = hull('near', at(15_000));
    const radar = hull('radar', at(-30_000), { posture: 'radar' });
    expect(track([watcher, near], contact, earth)).toMatchObject({ source: 'Heat', by: 'near', range: 5000 });
    expect(track([watcher, near, radar], contact, earth)).toMatchObject({ source: 'Radar', by: 'radar' });
    expect(track([hull('blind', [-20_000, 0, 0])], contact, earth)).toBeUndefined();
    expect(track([], contact, earth)).toBeUndefined();
  });
});

describe('what a burn gives away', () => {
  const burn = { at: 1000, seconds: 40 };
  const still = (id: string, at: Vec3, over: Partial<Mover> = {}): Mover => ({
    id,
    metres: 700,
    posture: 'silent',
    ...over,
    at: () => at,
  });
  const frigate = still('vigil', [20_000, 0, 0]);

  it('finds a silent frigate by the burn she makes', () => {
    const raider = still('raider', [20_000, 10_000, 0]);
    expect(exposure(burn, frigate, [raider], earth)).toEqual({
      state: 'seen',
      by: 'raider',
      source: 'Heat',
      range: 10_000,
      after: 0,
    });
    // Out of reach of a lit drive, or behind the world, the burn is hers alone.
    expect(exposure(burn, frigate, [still('raider', [20_000, 19_000, 0])], earth)).toEqual({ state: 'unseen' });
    expect(exposure(burn, frigate, [still('raider', [-20_000, 0, 0])], earth)).toEqual({ state: 'unseen' });
    expect(exposure(burn, frigate, [], earth)).toEqual({ state: 'unseen' });
  });

  it('says so when she was held before she lit the drive', () => {
    const near = still('raider', [20_000, 5000, 0]);
    expect(exposure(burn, frigate, [near], earth)).toMatchObject({ state: 'held', source: 'Heat', after: 0 });
    const linked = { ...frigate, posture: 'link' as const };
    expect(exposure(burn, linked, [still('raider', [20_000, 8000, 0])], earth)).toMatchObject({
      state: 'held',
      source: 'Signals',
      by: 'raider',
    });
    const sweeping = still('raider', [20_000, 25_000, 0], { posture: 'radar' });
    expect(exposure(burn, frigate, [sweeping], earth)).toMatchObject({ state: 'held', source: 'Radar' });
  });

  it('follows her heat until she is cold: a watcher that rounds the world in time finds her', () => {
    const rounding = (after: number): Mover => ({
      ...still('raider', [0, 0, 0]),
      at: (time) => (time >= burn.at + after ? [20_000, 10_000, 0] : [-20_000, 0, 0]),
    });
    // Ten minutes on, her radiators still show at 10,000 km.
    expect(exposure(burn, frigate, [rounding(600)], earth)).toMatchObject({ state: 'seen', after: 600 });
    // Forty minutes on she has cooled below that range.
    expect(exposure(burn, frigate, [rounding(2400)], earth)).toEqual({ state: 'unseen' });
  });

  it('does not blame the burn for a link the watcher comes to hear', () => {
    // Half an hour on the raider closes inside the range of her link. Cold or hot, she is held.
    const linked = { ...frigate, posture: 'link' as const };
    const closing: Mover = {
      ...still('raider', [0, 0, 0]),
      at: (time) => (time >= burn.at + 1800 ? [20_000, 8000, 0] : [20_000, 30_000, 0]),
    };
    expect(exposure(burn, linked, [closing], earth)).toMatchObject({ state: 'held', source: 'Signals', after: 1800 });
    // Silent, the same pass is seen only because she is still warm: 8,000 km is past a cold frigate.
    expect(exposure(burn, frigate, [closing], earth)).toMatchObject({ state: 'seen', source: 'Heat', after: 1800 });
  });

  it('looks where the ship will be, not where she was', () => {
    // She burns behind the world and comes round into view four minutes later, still hot.
    const moving: Mover = { ...frigate, at: (time) => (time >= burn.at + 240 ? [20_000, 0, 0] : [-20_000, 0, 0]) };
    const raider = still('raider', [20_000, 10_000, 0]);
    expect(exposure(burn, moving, [raider], earth)).toMatchObject({ state: 'seen', after: 240, range: 10_000 });
  });
});
