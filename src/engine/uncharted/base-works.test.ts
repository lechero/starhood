import { Box3, InstancedMesh, Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { plots, terraced, WORKS_HIGH } from '~/lib/uncharted/base-ground';
import { bayIds } from '~/lib/uncharted/company-types';
import { rockForm, roomScale } from '~/lib/uncharted/rock-form';
import type { BaseLook, BayLook } from '~/lib/uncharted/rock-site';
import { regionIds, rockOf, rocksIn } from '~/lib/uncharted/rocks';
import { drawn, ferryAt, FERRIES, makeBase, mirrorSpots, RECEIVER, standOn, worksOf } from './base-works';
import { nameBars, plainName } from './name-board';

const rocks = regionIds.slice(0, 4).flatMap((region) => rocksIn({ seed: 7 }, region)).map((id) => rockOf(id)!).filter((rock) => rock.solid).sort((a, b) => a.metres - b.metres);
const big = rocks.find((rock) => rock.metres >= 350)!;
const make = (rock = big) => {
  const bare = rockForm(rock), on = plots(bare, rock.metres), form = terraced(bare, on);
  return { form, on, base: makeBase(form, on, roomScale(rock.metres)) };
};
const bay = (id: string, plot: number, state: BayLook['state'] = 'runs', share = 1): BayLook => ({ id, plot, state, share });
const look = (bays: BayLook[], more: Partial<BaseLook> = {}): BaseLook => ({ name: 'Anvil Row', bays, people: 0, town: false, ...more });
const corners = (root: Object3D) => { let n = 0; root.traverse((o) => { if (o instanceof Mesh) n += o.geometry.attributes.position.count; }); return n; };
/** How bright the lamps are, all together. */
const light = (root: Object3D) => {
  const lamps = root.children.find((o) => o.name === 'Works lamps') as Mesh, c = lamps.geometry.attributes.color;
  return Array.from({ length: c.count }, (_, i) => c.getX(i) + c.getY(i) + c.getZ(i)).reduce((a, b) => a + b, 0);
};

describe('the works of a base', () => {
  it('have a drawing for every bay but the slip, which has a file of its own, and one for a bay that is new', () => {
    expect([...drawn].sort()).toEqual(bayIds.filter((id) => id !== 'slip').sort());
    for (const id of [...drawn, 'perfumery']) {
      const box = new Box3();
      for (const [part] of worksOf(id).parts) box.expandByObject(part);
      // Each keeps to its own floor, and under the lanes of the ferries.
      for (const side of [box.min.x, box.min.y, -box.max.x, -box.max.y]) expect(side, id).toBeGreaterThan(-13.2);
      expect(box.max.z, id).toBeLessThan(WORKS_HIGH);
      expect(box.max.z, id).toBeGreaterThan(5);
      expect(box.min.z, id + ' reaches into the rock').toBeLessThan(-6);
    }
  });
  it('are two draws and the mirrors, however many there are', () => {
    const { base } = make();
    base.set(look([bay('sun', 2), bay('reactor', 5), bay('habitat', 6), bay('greenhouse', 0), bay('still', 3), bay('habitat', 1), bay('perfumery', 4)]));
    let draws = 0;
    base.root.traverse((o) => { if (o instanceof Mesh) draws++; });
    expect(draws).toBe(3);
    // Light enough for a phone.
    expect(corners(base.root)).toBeLessThan(75_000);
    base.dispose();
  });
  it('are light enough with a plant of every new kind, each enlarged twice', () => {
    const { base } = make();
    base.set(look(['glassworks', 'cracker', 'furnace', 'sheetmill', 'toolshop', 'vats', 'frameshop', 'droneshop'].map((id, plot) => ({ ...bay(id, plot), size: 2 }))));
    expect(corners(base.root)).toBeLessThan(92_000);
    base.set(look(['separator', 'crystals', 'chipworks', 'furnace', 'toolshop', 'vats', 'frameshop', 'droneshop'].map((id, plot) => ({ ...bay(id, plot), size: 2 }))));
    expect(corners(base.root)).toBeLessThan(92_000);
    base.dispose();
  });
  it('have frost on the spheres of a tank farm, as high as the fuel in them stands', () => {
    const { base } = make(), seen = [0, 0.25, 0.5, 0.75, 1].map((full) => { base.set(look([{ ...bay('tankfarm', 3), full }])); return (base.solid[0].geometry as Mesh['geometry']).index!.count; });
    expect([...new Set(seen)].sort((a, b) => a - b)).toEqual(seen);
    base.dispose();
  });
  it('are light enough with the fuel plants beside the others', () => {
    const { base } = make();
    base.set(look([...['refinery', 'refinery', 'reactor', 'habitat'].map((id, plot) => ({ ...bay(id, plot), size: 2 as const })), { ...bay('tankfarm', 4), size: 2, full: 1 }, { ...bay('tankfarm', 5), size: 2, full: 1 }]));
    expect(corners(base.root)).toBeLessThan(92_000);
    base.dispose();
  });
  it('show that a bay is larger, and that it is being made so', () => {
    const { base } = make(), seen = ([{}, { size: 1 }, { size: 2 }, { size: 2, grows: true }] as Partial<BayLook>[]).map((more) => {
      expect(base.set(look([{ ...bay('glassworks', 3), ...more }]))).toBe(true);
      return corners(base.root);
    });
    expect([...new Set(seen)].sort((a, b) => a - b)).toEqual(seen);
    base.dispose();
    const box = new Box3();
    for (const [part] of worksOf('+annex2').parts) box.expandByObject(part);
    for (const side of [box.min.x, box.min.y, -box.max.x, -box.max.y]) expect(side).toBeGreaterThan(-13.2);
  });
  it('are dark when they stand still, and baked again only when something changed', () => {
    const { base } = make();
    expect(base.set(look([bay('smelter', 3)]))).toBe(true);
    const lit = light(base.root);
    expect(base.set(look([bay('smelter', 3)]))).toBe(false);
    expect(base.set(look([bay('smelter', 3, 'still')]))).toBe(true);
    expect(light(base.root)).toBeLessThan(lit * 0.05);
    base.dispose();
  });
  it('go up inside their scaffold', () => {
    const { base } = make(), seen: number[] = [];
    for (const share of [0, 0.3, 0.6, 0.95]) {
      base.set(look([bay('workshop', 3, 'cut', share)]));
      seen.push((base.solid[0].geometry as Mesh['geometry']).index!.count);
    }
    expect([...seen].sort((a, b) => a - b)).toEqual(seen);
    expect(new Set(seen).size).toBe(4);
    base.set(look([bay('workshop', 3, 'waits', 0)]));
    expect(base.solid[0].geometry.index!.count).toBeLessThan(seen[0]);
    base.dispose();
  });
  it('turn every mirror so that the sun falls on the tower, and lay them flat at night', () => {
    const { base, on } = make(), sun = new Vector3(-0.84, -0.34, 0.42).normalize();
    base.set(look([bay('sun', 2)]));
    const mirrors = () => base.root.children.find((o) => o instanceof InstancedMesh) as InstancedMesh;
    const at = standOn(on[2], roomScale(big.metres)), head = new Vector3(...RECEIVER).applyMatrix4(at), m = at.clone();
    const ways = (to: Vector3) => {
      base.turn(0, to, 1, false);
      return mirrorSpots.map(([x, y], i) => {
        mirrors().getMatrixAt(i, m);
        return { place: new Vector3(x, y, 2.3).applyMatrix4(at), way: new Vector3().setFromMatrixColumn(m, 2).normalize() };
      });
    };
    expect(mirrors().count).toBe(mirrorSpots.length);
    for (const { place, way } of ways(sun)) {
      // The light comes in along the sun and leaves as a mirror throws it.
      const thrown = sun.clone().negate().reflect(way);
      expect(thrown.dot(head.clone().sub(place).normalize())).toBeGreaterThan(0.999);
    }
    for (const { way } of ways(new Vector3(0.2, 0.1, -0.9).normalize())) expect(way.dot(new Vector3(...on[2].up))).toBeCloseTo(1);
    base.dispose();
  });
  it('have ferries over a town that touch neither the works, the rig nor the tug', () => {
    for (const rock of rocks) {
      const { form, on, base } = make(rock), p = new Vector3(), scale = roomScale(rock.metres);
      base.set(look([bay('habitat', 0), bay('habitat', 1)], { town: true, people: 12 }));
      expect(base.root.children.some((o) => o.name === 'Ferries')).toBe(true);
      const seats = Array.from({ length: FERRIES }, () => new Vector3());
      for (let t = 0; t < 180; t += 0.5) {
        seats.forEach((seat, i) => ferryAt(form, i, t, seat));
        for (const [i, seat] of seats.entries()) {
          // The rig with its stays, and the tug that stands before it.
          expect(Math.hypot(seat.x, seat.y), rock.name).toBeGreaterThan(30);
          expect(seat.y).toBeLessThan(-32);
          for (const plot of on) {
            p.set(...plot.at);
            const d = seat.clone().sub(p), high = d.dot(new Vector3(...plot.up));
            expect(high > WORKS_HIGH * scale + 2 || d.addScaledVector(new Vector3(...plot.up), -high).length() > 13 * scale + 4, rock.name + ' ' + t).toBe(true);
          }
          for (const other of seats.slice(i + 1)) expect(seat.distanceTo(other)).toBeGreaterThan(6);
        }
      }
      base.dispose();
    }
  });
});

describe('a name in lights', () => {
  it('has a letter for what people write, and leaves out what it cannot', () => {
    expect(plainName('Café O’Neill – 7 & Sön')).toBe("CAFE O'NEILL - 7 & SON");
    expect(nameBars('').bars).toEqual([]);
    expect(nameBars('星の町').bars).toEqual([]);
    const { bars, wide } = nameBars('Anvil Row');
    expect(bars.length).toBeGreaterThan(20);
    // About its own middle.
    expect(Math.min(...bars.map(([x, , w]) => x - w / 2))).toBeCloseTo(-wide / 2);
    expect(Math.max(...bars.map(([x, , w]) => x + w / 2))).toBeCloseTo(wide / 2);
    for (const [, y, , h] of bars) expect(Math.abs(y) + h / 2).toBeLessThanOrEqual(2.5);
  });
});
