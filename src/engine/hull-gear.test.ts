import { Box3 } from 'three';
import { describe, expect, it } from 'vitest';
import { hullClasses, hullIds, type HullId } from '../lib/uncharted/old-hulls';
import { hows, takeGear, type HullNotes } from './hull-gear';
import { oldHullGeometry } from './old-hulls';
import { bellsOf } from './uncharted/company-hull';
import { warmed } from './uncharted/live-gear';

const useOf = (hull: HullId) => hullClasses[hull].uses.find((use) => ['freighter', 'tanker', 'liner'].includes(use)), flies = hullIds.filter((id) => hullClasses[id].trim);
describe('what moves on a ship', () => {
  it('comes off her hull without a triangle lost, and with everything a shader asks for', () => {
    for (const hull of flies) {
      const whole = oldHullGeometry(hull, { use: useOf(hull) }, 0.8), all = whole.index!.count, { gears, plain: small } = whole.userData as HullNotes;
      expect(gears.length, hull).toBeGreaterThan(2);
      expect(small, hull).toBeLessThanOrEqual(all);
      const { hull: rest, gear, plain } = takeGear(whole);
      expect(rest.index!.count + gear!.index!.count, hull).toBe(all);
      expect(plain, hull).toBeLessThanOrEqual(rest.index!.count);
      for (const shape of [rest, gear!]) for (const name of ['position', 'normal', 'color', 'glow', 'cell']) expect(shape.getAttribute(name).count, hull + ' ' + name).toBe(shape.getAttribute('position').count);
    }
  });
  it('swings and slides, and stays within ten metres of her', () => {
    for (const hull of flies) {
      const whole = oldHullGeometry(hull, { use: useOf(hull) }, 0.8), box = new Box3().setFromBufferAttribute(whole.getAttribute('position') as never).expandByScalar(10), { gear } = takeGear(whole);
      const [p, turn, hub, axle] = ['position', 'turn', 'hub', 'axle'].map((name) => gear!.getAttribute(name));
      for (let i = 0; i < p.count; i++) {
        const how = hows[turn.getX(i)], by = turn.getZ(i), at = [p.getX(i), p.getY(i), p.getZ(i)], c = [hub.getX(i), hub.getY(i), hub.getZ(i)], a = [axle.getX(i), axle.getY(i), axle.getZ(i)];
        if (how === 'heat') continue;
        for (const s of how === 'spin' ? [0, 1, 2, 3, 4, 5] : [-1, 1]) {
          const t = how === 'spin' ? s : s * by, d = at.map((v, k) => v - c[k]), dot = d[0] * a[0] + d[1] * a[1] + d[2] * a[2];
          const cross = [a[1] * d[2] - a[2] * d[1], a[2] * d[0] - a[0] * d[2], a[0] * d[1] - a[1] * d[0]];
          const now: number[] = how === 'slide' ? at.map((v, k) => v + a[k] * t) : d.map((v, k) => c[k] + v * Math.cos(t) + cross[k] * Math.sin(t) + a[k] * dot * (1 - Math.cos(t)));
          if (!(now[0] >= box.min.x && now[0] <= box.max.x && now[1] >= box.min.y && now[1] <= box.max.y && now[2] >= box.min.z && now[2] <= box.max.z)) expect.fail(`${hull}: a part that should ${how} is at ${now.map(Math.round)}`);
        }
      }
    }
  });
  it('leaves each bell with one flame', () => {
    const many: Partial<Record<HullId, number>> = { mule: 1, pelican: 2, starling: 3, ox: 4, whippet: 4, parasol: 1, centipede: 4, abacus: 5, windjammer: 3, albatross: 1, scarab: 4, samovar: 3, dormouse: 3 };
    for (const hull of flies) expect(bellsOf(oldHullGeometry(hull, { use: useOf(hull) }, 0.8)).length, hull).toBe(many[hull]);
  });
  it('heats up in a moment and takes half a minute to go dark', () => {
    let heat = 0;
    for (let i = 0; i < 60; i++) heat = warmed(heat, 1, 0.05);
    expect(heat).toBeGreaterThan(0.95);
    for (let i = 0; i < 200; i++) heat = warmed(heat, 0, 0.05);
    expect(heat).toBeGreaterThan(0.3);
    for (let i = 0; i < 600; i++) heat = warmed(heat, 0, 0.05);
    expect(heat).toBeLessThan(0.03);
  });
  it('is not drawn on a ship in a row of fifty', () => {
    for (const hull of flies) expect(oldHullGeometry(hull, { use: useOf(hull), fine: 0.5 }, 0.8).index!.count, hull).toBeLessThan(oldHullGeometry(hull, { use: useOf(hull) }, 0.8).index!.count);
  });
});
