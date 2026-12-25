import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../astro/kepler';
import { LINK_RANGE, passiveRange, QUIET_RANGE, silentRange } from '../flight/ranges';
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
  shadowed,
  postures,
  signalReach,
  track,
  type Emitter,
  type Mover,
  type Posture,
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
  const show = (heat: number, posture: Posture, metres = 700, thrust?: number) =>
    heatReach({ metres, heat, posture, thrust });

  it('radiates with the area of the hull and nine times as much with a burn in her radiators', () => {
    expect(emission(700, 0)).toBe(1);
    expect(emission(700, 1)).toBe(9);
    expect(emission(1400, 0)).toBe(4);
    expect(signalReach.silent).toBe(0);
    expect(signalReach.radar).toBeGreaterThan(signalReach.link);
  });

  it('shows a cold hull at the range of the orbit chart, and a silent one by her length', () => {
    for (const posture of ['link', 'radar'] as const) {
      expect(show(0, posture)).toBe(QUIET_RANGE);
      expect(show(0, posture, 90)).toBe(QUIET_RANGE);
    }
    expect(show(0, 'silent')).toBe(9000);
    expect(show(0, 'silent', 2800)).toBe(36_000);
    expect(show(0, 'silent', 90)).toBeLessThan(1200);
    // Silence hides nothing on a hull twenty kilometres long.
    expect(show(0, 'silent', 20_000)).toBeGreaterThan(QUIET_RANGE);
    expect(show(0, 'link', 20_000)).toBe(show(0, 'silent', 20_000));
  });

  it('shows a lit drive by its thrust, and lets no warm hull run silent', () => {
    for (const posture of postures) {
      expect(show(1, posture, 700, 0.95)).toBe(passiveRange(0.95));
      expect(show(1, posture, 700, 0.95)).toBeGreaterThan(show(1, posture, 700, 0.48));
      // Out, the plume is gone at once. The radiators fade from three times the cold reach.
      expect(show(0.99, posture, 700, 0.95)).toBeCloseTo(QUIET_RANGE * Math.sqrt(1 + 8 * 0.99), 6);
      expect(show(cold + 0.001, posture)).toBeGreaterThan(QUIET_RANGE);
      // A drive she reports nothing of still leaves her hot.
      expect(show(1, posture)).toBe(3 * QUIET_RANGE);
    }
    expect(show(cold, 'silent')).toBe(silentRange(700));
    expect(show(cold, 'link')).toBe(QUIET_RANGE);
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
    const lit = { heat: 1, thrust: 0.95 };
    expect(holds(watcher, hull('vigil', at(8000)), earth)).toBe('Heat');
    expect(holds(watcher, hull('vigil', at(10_000)), earth)).toBeUndefined();
    expect(holds(watcher, hull('vigil', at(10_000), lit), earth)).toBe('Heat');
    expect(holds(watcher, hull('vigil', at(970_000), lit), earth)).toBe('Heat');
    expect(holds(watcher, hull('vigil', at(980_000), lit), earth)).toBeUndefined();
    // A battleship four times her length cannot hide at the same range.
    expect(holds(watcher, hull('defender', at(35_000), { metres: 2800 }), earth)).toBe('Heat');
  });

  it('hears a ship by what she sends, and sees her heat past that', () => {
    expect(holds(watcher, hull('vigil', at(8000), { posture: 'link' }), earth)).toBe('Signals');
    expect(holds(watcher, hull('vigil', at(12_000), { posture: 'link' }), earth)).toBe('Heat');
    expect(holds(watcher, hull('vigil', at(81_000), { posture: 'link' }), earth)).toBeUndefined();
    // A search radar is heard far beyond the range at which it finds anything.
    expect(holds(watcher, hull('vigil', at(85_000), { posture: 'radar' }), earth)).toBe('Signals');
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
    thrust: 0.95,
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
    expect(exposure(burn, frigate, [still('raider', [20_000, 980_000, 0])], earth)).toEqual({ state: 'unseen' });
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
    // Forty minutes on they are not yet cold enough to shut. At forty-six she runs silent.
    expect(exposure(burn, frigate, [rounding(2400)], earth)).toMatchObject({ state: 'seen', after: 2400 });
    expect(exposure(burn, frigate, [rounding(2760)], earth)).toEqual({ state: 'unseen' });
  });

  it('does not blame the burn for a ship the watcher comes to hold anyway', () => {
    // Half an hour on the raider comes round the world. Cold or hot, a ship under way is held.
    const linked = { ...frigate, posture: 'link' as const };
    const rounding = (range: number): Mover => ({
      ...still('raider', [0, 0, 0]),
      at: (time) => (time >= burn.at + 1800 ? [20_000, range, 0] : [-20_000, 0, 0]),
    });
    const held = (range: number) => exposure(burn, linked, [rounding(range)], earth);
    expect(held(LINK_RANGE - 1000)).toMatchObject({ state: 'held', source: 'Signals', after: 1800 });
    expect(held(20_000)).toMatchObject({ state: 'held', source: 'Heat', after: 1800 });
    // Silent, the same pass is seen only because she is still warm: 20,000 km is past a cold frigate.
    const seen = exposure(burn, frigate, [rounding(20_000)], earth);
    expect(seen).toMatchObject({ state: 'seen', source: 'Heat', after: 1800 });
  });

  it('looks where the ship will be, not where she was', () => {
    // She burns behind the world and comes round into view four minutes later, still hot.
    const moving: Mover = { ...frigate, at: (time) => (time >= burn.at + 240 ? [20_000, 0, 0] : [-20_000, 0, 0]) };
    const raider = still('raider', [20_000, 10_000, 0]);
    expect(exposure(burn, moving, [raider], earth)).toMatchObject({ state: 'seen', after: 240, range: 10_000 });
  });
});
