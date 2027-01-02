import { Box3, type Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { plots, terraced } from '~/lib/uncharted/base-ground';
import { hullIds } from '~/lib/uncharted/old-hulls';
import { PAD, rockForm, roomScale } from '~/lib/uncharted/rock-form';
import { regionIds, rockOf, rocksIn } from '~/lib/uncharted/rocks';
import { oldHullGeometry } from '../old-hulls';
import { girthOf } from './hull-girth';
import { LAUNCH, liftOff, makeSlip, slipPlace } from './slip-works';

const rocks = regionIds.slice(0, 4).flatMap((region) => rocksIn({ seed: 7 }, region)).map((id) => rockOf(id)!).filter((rock) => rock.solid);
const skin = new MeshStandardMaterial(), lamps = new MeshBasicMaterial();

describe('the slip of a base', () => {
  it('holds her clear of the rig, the other works and the ground, on every rock and for every hull', () => {
    for (const rock of rocks)
      for (const kind of hullIds) {
        const bare = rockForm(rock), on = plots(bare, rock.metres), form = terraced(bare, on), girth = girthOf(oldHullGeometry(kind, { use: 'freighter' }, 0.5)), at = slipPlace(form, girth), name = rock.name + ', ' + kind;
        expect(at.y - girth.deck, name).toBeGreaterThan(PAD + 5);
        expect(at.foot, name).toBeGreaterThan(at.floor + 2);
        // The last place on the list is the one the slip stands on.
        for (const plot of on.slice(0, -1)) {
          const [x, y] = plot.at, r = plot.r * 1.02;
          const aside = Math.max(Math.abs(x) - at.wide, at.front - y, y - at.back);
          expect(aside > r - 1 || at.floor > plot.at[2] + 21 * roomScale(rock.metres), name + ' ' + (plot.way * 57.3).toFixed(0)).toBe(true);
        }
      }
  });
  it('shows more of her every day, and all of her at the end', () => {
    const form = rockForm(rocks[0]), slip = makeSlip(form, 'ox', skin, lamps);
    const size = () => new Box3().setFromObject(slip.ship).getSize(new Vector3());
    slip.set(1, true, undefined);
    expect(slip.ship.visible).toBe(false);
    slip.set(1, true, { name: 'Firstborn', share: 0.4 });
    expect(slip.ship.visible).toBe(true);
    expect(size().z).toBeGreaterThan(150);
    const stage = slip.root.children.find((o) => o.children.some((c) => c.name === 'Stage'))!, low = stage.position.z;
    slip.set(1, true, { name: 'Firstborn', share: 0.8 });
    expect(stage.position.z).toBeGreaterThan(low + 50);
    slip.set(1, true, { name: 'Firstborn', share: 1 }, 60);
    expect(stage.visible).toBe(false);
    expect(slip.ship.position.z).toBeCloseTo(slip.place.foot + 60);
    slip.dispose();
  });
  it('lets her go up, and no flame touches the hall', () => {
    for (const height of [60, 110, 420]) {
      let before = -1;
      for (let t = 0; t <= LAUNCH; t += 0.1) {
        const { up, burns } = liftOff(t, height);
        expect(up).toBeGreaterThanOrEqual(before);
        expect(up - Math.max(0, before)).toBeLessThan(20);
        if (burns) expect(up).toBeGreaterThanOrEqual(height * 0.8 - 1e-9);
        before = up;
      }
    }
    expect(liftOff(LAUNCH, 110).up).toBeGreaterThan(220);
    const form = rockForm(rocks[0]), slip = makeSlip(terraced(form, plots(form, rocks[0].metres)), 'ox', skin, lamps), stands = slip.ship.position.z;
    slip.set(1, true, { name: 'Anvil', share: 1 }, 0);
    expect(slip.ship.position.z).toBeCloseTo(stands);
    slip.set(1, true, { name: 'Anvil', share: 1 }, 200, 1);
    expect(slip.ship.position.z).toBeCloseTo(stands + 200);
    // The crane is out of her way, and so are its arms.
    const hull = new Box3().setFromObject(slip.ship.children[0]), p = (slip.solid[0] as Mesh).geometry.getAttribute('position'), v = new Vector3(), { y } = slip.place;
    for (let i = 0; i < p.count; i++) if (v.fromBufferAttribute(p, i).z > slip.place.foot + 24) expect(v.y, v.toArray().map(Math.round).join()).toBeGreaterThan(y + (hull.max.y - hull.min.y) * 0.2);
    slip.set(1, true, undefined);
    expect(slip.ship.visible).toBe(false);
    slip.dispose();
  });
});
