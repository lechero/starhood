import { Mesh, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { classMetres, classShip, magpieStart, startChanges } from '../../lib/fitting/class-frames';
import { partById } from '../../lib/fitting/components';
import { STANDARD_USE, faults, totals } from '../../lib/fitting/hardpoints';
import { loadoutOf } from '../../lib/fitting/locker';
import { classes, displayDesign, laneClasses, registry } from '../../lib/flight/registry';
import { hullDrives } from '../../lib/flight/ranges';
import { magpieGuns } from '../gun-points';
import { makeLark } from '../uncharted/lark';
import { SCOUTS } from '../uncharted/scouts';
import { makeWren } from '../uncharted/wren';
import { classHull } from './index';
import { magpieBodies, magpieCollar, magpieCradles, magpieEngineHouse, magpieGrip, magpieMetresPerUnit, magpiePassage, magpiePodMetres, magpieRacks, magpieScouts, passageWindows } from './magpie';

const paint = parseInt(registry.Magpie.paint.slice(1), 16);
const corners = (load: number) => {
  const { vertices } = classHull(displayDesign('Magpie', registry.Magpie.hold), paint, 'display', load);
  return Array.from({ length: vertices.length / 3 }, (_, i) => [...vertices.subarray(3 * i, 3 * i + 3)]);
};
const hull = corners(8);
const nearest = (to: number[]) => Math.min(...hull.map((p) => Math.hypot(p[0] - to[0], p[1] - to[1], p[2] - to[2])));

describe('the Magpie', () => {
  it('is the captain’s own boat, and no ship of the lanes', () => {
    expect(registry.Magpie.playerOnly).toBe(true);
    expect(laneClasses).toEqual(classes.filter((name) => name !== 'Magpie'));
    expect(laneClasses).toHaveLength(11);
    // She stands left of the cutter wherever the classes line up.
    expect(classes.indexOf('Magpie')).toBe(classes.indexOf('Cutter') - 1);
  });

  it('is the smallest of the small ones, and makes a g and a half', () => {
    expect(classMetres.Magpie).toBe(140);
    for (const name of classes) if (name !== 'Magpie') expect(classMetres[name], name).toBeGreaterThan(140);
    expect(magpieMetresPerUnit).toBe(140 / 240);
    expect(hullDrives.magpie.g).toBe(1.5);
  });

  it('leaves the yard with a reactor and a flare box, and takes her two guns from her captain', () => {
    const ship = classShip('Magpie');
    expect(ship.standard.fit).toEqual({ reactor: 'reactor-s', spare: 'decoys-xs' });
    expect(ship.frame.hardpoints.map((p) => [p.id, p.size, p.mount])).toEqual([
      ['ring', 'S', 'turret'],
      ['chin', 'S', 'turret'],
      ['defense', 'M', 'external'],
      ['belt', 'M', 'external'],
      ['mast', 'M', 'external'],
      ['bay', 'M', 'bay'],
      ['reactor', 'M', 'internal'],
      ['spare', 'S', 'internal'],
    ]);
    const first = loadoutOf(ship, magpieStart);
    // A fitting bench opens on that, for her and for no other class.
    expect(startChanges('Magpie')).toBe(magpieStart);
    expect(['Courier', 'Cutter', 'aurora', ''].map(startChanges)).toEqual([undefined, undefined, undefined, undefined]);
    expect(first.fit).toEqual({ ring: 'pdl', chin: 'chain-gun', reactor: 'reactor-s', spare: 'decoys-xs' });
    expect(faults(ship.frame, first, partById)).toEqual([]);
    // A small reserve: the guns run, and there is power and cooling left for more.
    const sum = totals(ship.frame, first, partById);
    expect(sum.power).toBeGreaterThan(0);
    expect(sum.power / sum.supply).toBeLessThanOrEqual(STANDARD_USE);
    expect(sum.steady).toBeLessThan(sum.cooling);
    expect(sum.mass).toBeLessThan(sum.carries);
  });

  it('has a ring under each gun, where her frame says the mounts are', () => {
    const { hardpoints } = classShip('Magpie').frame;
    // A fitting screen draws her 400 units long, about her middle.
    const xs = hull.map((p) => p[0]),
      [aft, fore] = [Math.min(...xs), Math.max(...xs)],
      scale = 400 / (fore - aft);
    for (const [i, id] of ['ring', 'chin'].entries()) {
      const [x, y, z] = magpieGuns[i],
        { at } = hardpoints.find((p) => p.id === id)!;
      const off = Math.hypot(at[0] - (x - (fore + aft) / 2) * scale, at[1] - y * scale, at[2] - z * scale);
      expect(off, id).toBeLessThan(0.3);
    }
    // One stands on her back and looks up. The other hangs under her chin.
    expect(magpieGuns[0][2]).toBeGreaterThan(0);
    expect(magpieGuns[1][2]).toBeLessThan(0);
    expect(hardpoints.find((p) => p.id === 'chin')!.up).toEqual([0, 0, -1]);
  });

  it('carries her collar on the port wall of the cabin, proud of everything near it', () => {
    const [x, y, z] = magpieCollar;
    expect(y).toBeGreaterThan(0);
    expect(x).toBeGreaterThan(50);
    const near = hull.filter((p) => Math.abs(p[0] - x) < 8 && Math.abs(p[2] - z) < 8);
    expect(Math.max(...near.map((p) => p[1]))).toBeCloseTo(y, 1);
    expect(Math.min(...near.map((p) => p[1]))).toBeGreaterThan(-y);
  });

  it('has a way aft for her crew, from the cabin to the stern quarter, between the pods and under the arm', () => {
    const { from, to, z, r, trunk } = magpiePassage, { inner, firstBay, bays, pitch, top } = magpieRacks;
    // Each end is inside a body: past the racks, with plating further on.
    expect(from).toBeLessThan(firstBay);
    expect(to).toBeGreaterThan(firstBay + bays * pitch);
    const full = corners(32), mid = (s: number) => full.filter((p) => Math.abs(p[0] + 120 - s) < 1.3 && Math.hypot(p[1], p[2] - z) < r + 0.1);
    for (const s of passageWindows) expect(mid(s).length, 'station ' + s).toBeGreaterThan(8);
    expect(passageWindows).toHaveLength(bays);
    // People fit in, and no pod or rail of the arm does.
    expect(2 * r * magpieMetresPerUnit).toBeGreaterThan(2.4);
    expect(inner - magpiePodMetres[1] / magpieMetresPerUnit / 2).toBeGreaterThan(r + 1);
    expect(z + r).toBeLessThan(top);
    for (const [x, y, h] of full) if (x + 120 > firstBay && x + 120 < firstBay + bays * pitch) expect(Math.hypot(y, h - z), [x, y, h].join()).toBeGreaterThan(r - 0.8);
    // Its ladder comes up in the gun tub.
    expect(trunk).toBe(magpieGuns[0][0] + 120);
  });

  it('keeps three scouts on the after deck, clear of each other', () => {
    const { stations, y, deck } = magpieScouts;
    expect(stations).toHaveLength(SCOUTS);
    for (const s of stations) expect(nearest([s - 120, y, deck + 1.58]), 'scout at ' + s).toBeLessThan(0.1);
    expect(stations[1] - stations[0]).toBeGreaterThan(3);
  });

  it('has an engine house on the after deck, clear of the scouts and under the sweep of the arm', () => {
    const { from, to, half, deck, roof } = magpieEngineHouse, { stations, y } = magpieScouts;
    const [[aft], , [fore]] = [magpieBodies.stern[1], 0, magpieBodies.stern[2]] as [number[], number, number[]];
    expect(from).toBeGreaterThan(aft);
    expect(to).toBeLessThan(fore);
    expect(Math.abs(y) - 2.5).toBeGreaterThan(half + 1);
    expect(stations).toHaveLength(SCOUTS);
    // Somebody can stand in it, and it is drawn as high as it says.
    expect((roof - deck) * magpieMetresPerUnit).toBeGreaterThan(2.2);
    expect(nearest([(from + to) / 2 - 120, 0, roof])).toBeLessThan(5);
  });

  const loaded = () => {
    const wren = makeWren();
    wren.load('two');
    return wren;
  };
  it.each([['Wren', loaded], ['Lark', () => makeLark()]] as const)('hangs a %s in each cradle by her lugs, clear of the hull and of her sister', (_, make) => {
    expect(magpieCradles).toHaveLength(2);
    const [port, starboard] = magpieCradles;
    expect(port[1]).toBeGreaterThan(0);
    expect(starboard).toEqual([port[0], -port[1], port[2]]);
    // The cradles are under the stern quarter, below everything else she has.
    expect(port[0]).toBeLessThan(-60);
    const boat = make();
    const box = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (const part of boat.root.children as Mesh<BufferGeometry>[]) {
      part.geometry.computeBoundingBox();
      const { min, max } = part.geometry.boundingBox!;
      for (const [k, key] of (['x', 'y', 'z'] as const).entries()) {
        box.min[k] = Math.min(box.min[k], min[key] / magpieMetresPerUnit);
        box.max[k] = Math.max(box.max[k], max[key] / magpieMetresPerUnit);
      }
    }
    boat.dispose();
    expect(box.max[2]).toBeCloseTo(magpieGrip.above / magpieMetresPerUnit, 1);
    for (const cradle of magpieCradles) {
      // A jaw of the cradle closes on each of her four lugs.
      for (const fore of [1, -1])
        for (const side of [1, -1]) {
          const lug = [
            cradle[0] + (fore * magpieGrip.fore) / magpieMetresPerUnit,
            cradle[1] + (side * magpieGrip.abeam) / magpieMetresPerUnit,
            cradle[2] + magpieGrip.above / magpieMetresPerUnit,
          ];
          expect(nearest(lug), `${cradle[1]} ${fore} ${side}`).toBeLessThan(1);
        }
      // Nothing of the ship is inside the space she hangs in, under the jaws.
      const inside = hull.filter((p) =>
        p.every((v, k) => v > cradle[k] + box.min[k] + 0.05 && v < cradle[k] + box.max[k] - (k === 2 ? 0.6 : 0.05)),
      );
      expect(inside).toEqual([]);
    }
    // Two of them hang side by side with room between.
    expect(port[1] + box.min[1]).toBeGreaterThan(1);
  });
});
