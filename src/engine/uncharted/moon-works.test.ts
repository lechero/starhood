import { Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { moonForm } from '~/lib/uncharted/moon-ground';
import { skyOver } from '~/lib/uncharted/moon-look';
import { moonSite, moonSites } from '~/lib/uncharted/moon-sites';
import { soilSteps } from './moon-soil';
import { facingOf, standAt, towards } from './moon-view';
import { HOP, hopAt, makeRound } from './moon-works';

describe('a base on a moon, drawn', () => {
  test('the hopper stands on its pad, goes up, and is back on it when the round is over', () => {
    const highs = Array.from({ length: HOP * 2 }, (_, i) => hopAt(i / 2));
    // For a part of the round it is away, and there is nothing to draw.
    for (const hop of highs) for (const n of Object.values(hop ?? {})) expect(Number.isFinite(n)).toBe(true);
    expect(highs.some((hop) => !hop)).toBe(true);
    expect(hopAt(20)).toMatchObject({ up: 0, burn: 0 });
    expect(hopAt(0)).toEqual(hopAt(HOP));
    expect(new Set(highs.map((h) => JSON.stringify(h))).size).toBeGreaterThan(20);
  });
  test('the ground is one sheet with no more corners than it may have, made in pieces', () => {
    const s = moonSite('moon/tranquillity')!;
    let pieces = 0, last: IteratorResult<void, import('three').BufferGeometry>;
    const steps = soilSteps(s, moonForm(s), 54);
    do { last = steps.next(); pieces++; } while (!last.done);
    const geometry = last.value, high = geometry.attributes.position.array;
    expect(pieces).toBeGreaterThan(5);
    expect(geometry.attributes.position.count).toBeLessThan(60_000);
    for (let i = 0; i < high.length; i += 101) expect(Number.isFinite(high[i])).toBe(true);
    geometry.dispose();
  });
  test('a visitor stands on the ground, off the way and not inside anything', () => {
    for (const s of moonSites) {
      const form = moonForm(s), [x, y] = standAt(form, facingOf(s, skyOver(s, 2_461_400.5)));
      expect(Math.hypot(x, y), s.id).toBeGreaterThan(40);
      expect(Math.hypot(x, y), s.id).toBeLessThan(400);
      expect(form.into(x, y), s.id).toBeLessThan(0.5);
    }
  });
  test('the sky is turned with the ground: what is overhead stays overhead', () => {
    expect(towards({ high: 90, round: 0 }, 130).z).toBeCloseTo(1, 5);
    const east = towards({ high: 0, round: 90 }, 0, new Vector3()), west = towards({ high: 0, round: 270 }, 0, new Vector3());
    expect(east.distanceTo(west)).toBeCloseTo(2, 5);
  });
  test('the rover keeps to its round', () => {
    const round = makeRound(moonForm(moonSite('moon/littrow')!));
    expect(round).toBeTruthy();
  });
});
