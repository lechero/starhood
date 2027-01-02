import { Mesh, Texture, type BufferGeometry, type Object3D } from 'three';
import { afterAll, describe, expect, it } from 'vitest';
import { classShip, magpieStart } from '../../lib/fitting/class-frames';
import { displayDesign, registry } from '../../lib/flight/registry';
import { seats } from '../../lib/uncharted/pods';
import { lines } from '../../lib/uncharted/upgrades';
import { classHull } from '../classes/index';
import { ease } from '../classes/kit';
import { podHalf, podMiddle } from '../classes/magpie-cargo';
import { magpieBells, magpieBodies, magpieMetresPerUnit } from '../classes/magpie';
import { magpieGuns } from '../gun-points';
import { hullGeometry } from '../hull-material';
import { flightSeconds, runOut, windfallCradles } from './cradles';
import windfallHull from './windfall';
import { bellShutter, dressLine, gunRings, nameBoards, windfallDamage, windfallDress } from './windfall-dress';
import { stepsOf } from '../../lib/uncharted/engine-marks';
import { burnOf, burns, mouthsOf, shutterIn, withoutBells } from './engine-bells';
import { engineIds } from '../../lib/uncharted/types';
import {
  dressLines,
  dressOf,
  hurtOf,
  lateLines,
  lookKey,
  showWindfall,
  windfallLook,
  windfallLookVersion,
  type Dress,
  type WindfallLook,
} from './windfall-look';

const paint = parseInt(registry.Magpie.paint.slice(1), 16);
const bare = Object.fromEntries(dressLines.map((line) => [line, 0])) as Dress;
const all = (tier: number) => Object.fromEntries(dressLines.map((line) => [line, tier])) as Dress;
const model = classHull(displayDesign('Magpie', registry.Magpie.hold), paint, 'display', 8);
const hull: number[][] = [];
for (let i = 0; i < model.vertices.length; i += 3) hull.push([...model.vertices.subarray(i, i + 3)]);
const points = (geometry: BufferGeometry) => {
  const at = geometry.attributes.position;
  return Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i)]);
};
const triangles = (geometry: BufferGeometry | undefined) => (geometry ? geometry.index!.count / 3 : 0);
const station = (x: number) => x + 120;
// Her own corners by the two-unit cell they lie in: a point touches her when one is in its cell or the next.
const cell = (v: number) => Math.floor(v / 2);
const cells = new Set(hull.map(([x, y, z]) => `${cell(x)},${cell(y)},${cell(z)}`));
const touches = ([x, y, z]: number[]) => {
  for (const dx of [-1, 0, 1])
    for (const dy of [-1, 0, 1])
      for (const dz of [-1, 0, 1]) if (cells.has(`${cell(x) + dx},${cell(y) + dy},${cell(z) + dz}`)) return true;
  return false;
};
const start: WindfallLook = { pods: 0, cradles: ['empty', undefined] };
afterAll(() => showWindfall(start));

describe('what Windfall wears', () => {
  it('has a place on her for every line a yard sells but the tooling', () => {
    expect([...dressLines, 'tooling'].sort()).toEqual(Object.keys(lines).sort());
    expect(lines.tooling.seen.every((seen) => seen.startsWith('nothing outside'))).toBe(true);
    expect(windfallDress(bare, paint)).toBeUndefined();
    expect(dressOf({ ...start, upgrades: { drive: 2, tooling: 3 } })).toEqual({ ...bare, drive: 2 });
    expect([...lateLines].sort()).toEqual(Object.entries(lines).filter(([, line]) => line.late).map(([id]) => id).sort());
  });

  it('shows more at every tier of every line, and stays inside her box', () => {
    for (const line of dressLines) {
      let last = 0;
      for (const tier of lateLines.includes(line) ? [1, 2, 3, 4] : [1, 2, 3]) {
        const drawn = dressLine(line, tier, paint),
          count = triangles(drawn);
        expect(count, `${line} ${tier}`).toBeGreaterThan(last);
        last = count;
        for (const [x, y, z] of points(drawn)) {
          expect(Math.abs(x), `${line} ${tier} fore and aft`).toBeLessThanOrEqual(121);
          expect(Math.abs(y), `${line} ${tier} abeam`).toBeLessThanOrEqual(56);
          expect(Math.abs(z), `${line} ${tier} high and low`).toBeLessThanOrEqual(34);
        }
        // It is built onto her: some of it lies on her plating or her frames.
        expect(points(drawn).some(touches), `${line} ${tier} stands off`).toBe(true);
        drawn.dispose();
      }
    }
  });

  it('keeps every tier of every line and every engine clear of her glass, her gun rings and her cradles', () => {
    for (const [tier, engine] of [[1, 'twins'], [2, 'twins'], [3, 'twins'], [4, 'lantern'], [4, 'hotfoot'], [4, 'hush'], [4, 'torch'], [4, 'bonfire']] as const) {
      const drawn = windfallDress(all(tier), paint, engine)!;
      for (const [x, y, z] of points(drawn)) {
        const s = station(x);
        // The bridge glazing, from the paint band up and over the roof.
        expect(s > 200.4 && s < 212.6 && z > 3.2, `tier ${tier} on the glass at ${s.toFixed(1)}`).toBe(false);
        // Her two guns turn on the deck ring and the chin ring.
        for (const [gx, gy, gz] of magpieGuns)
          expect(Math.hypot(x - gx, y - gy) < 6 && Math.abs(z - gz) < 5 && Math.sign(z - gz) === Math.sign(gz), `tier ${tier} by a gun`).toBe(false);
        // A craft hangs under each cradle she has: nothing is built where it hangs.
        for (const [cx, cy, cz] of windfallCradles)
          expect(Math.abs(x - cx) < 16 && Math.abs(y - cy) < 7.6 && z < cz + 3.5 && z > cz - 3.5, `tier ${tier} in a cradle`).toBe(false);
        // A station's arm meets her amidships: she is no wider there than she was built.
        if (Math.abs(x) < 14) expect(Math.abs(y), `tier ${tier} amidships`).toBeLessThan(13.3);
      }
      drawn.dispose();
    }
  });

  it('has a rack round every place her hold is sold with, and nothing standing in one', () => {
    expect([0, 1, 2, 3].map((tier) => seats(tier).length)).toEqual(lines.hold.steps);
    const places = seats(3).map((seat) => podMiddle({ ...seat, size: 1 })),
      [long, wide, high] = podHalf(1);
    for (const [i, at] of places.entries())
      for (const other of places.slice(i + 1)) {
        const apart = [2 * long, 2 * wide, 2 * high].some((size, k) => Math.abs(at[k] - other[k]) >= size - 0.05);
        expect(apart, `place ${i}`).toBe(true);
      }
    // Her plating, her spine, her frames and all that a yard adds stay out of the middle of each.
    const built = [...points(hullGeometry(classHull({ ...displayDesign('Magpie', 0), live: true }, paint, 'display', 0))), ...points(windfallDress(all(4), paint)!)];
    for (const [i, [cx, cy, cz]] of places.entries())
      expect(built.filter(([x, y, z]) => Math.abs(x - cx) < long - 0.6 && Math.abs(y - cy) < wide - 0.6 && Math.abs(z - cz) < high - 0.5), `place ${i} is taken`).toEqual([]);
    // Each tier of the racks has its bearers or its latches under the places it adds.
    for (const tier of [1, 2, 3] as const) {
      const drawn = points(dressLine('hold', tier, paint));
      for (const seat of seats(tier).slice(seats(tier - 1).length)) {
        const [cx, cy, cz] = podMiddle({ ...seat, size: 1 });
        expect(drawn.some(([x, y, z]) => Math.abs(x - cx) < 5 && Math.abs(y - cy) < 5 && z < cz - high + 0.2 && z > cz - high - 2), `tier ${tier}`).toBe(true);
      }
    }
  });

  it('carries her name on both sides of her racks, no wider than she is amidships', () => {
    const boards = points(nameBoards('Windfall'));
    for (const side of [1, -1]) expect(boards.filter((p) => p[1] * side > 12).length).toBeGreaterThan(200);
    for (const [x, y] of boards) {
      expect(Math.abs(x)).toBeLessThan(14);
      expect(Math.abs(y)).toBeLessThan(13.3);
    }
  });

  it('stands her new gun rings on the foredeck, under the cabin and at the fore end of the after deck', () => {
    expect(gunRings).toHaveLength(lines.mounts.steps[3] - lines.mounts.steps[0]);
    const xs = hull.map((p) => p[0]),
      [aft, fore] = [Math.min(...xs), Math.max(...xs)];
    for (const [i, ring] of gunRings.entries()) {
      // Each stands on her plating: on the crown of the deck it is on, or on the keel.
      const [, , crown, keel] = ease(ring.s < 100 ? magpieBodies.stern : magpieBodies.cabin, ring.s);
      expect(Math.abs(ring.z - (ring.up > 0 ? crown : keel)), `ring ${i}`).toBeLessThan(1.2);
      // None is where a part already stands on her frame's mounts.
      for (const mount of classShip('Magpie').frame.hardpoints) {
        if (mount.mount === 'internal') continue;
        // A fitting screen draws her 400 units long, about her middle.
        const x = (mount.at[0] * (fore - aft)) / 400 + (fore + aft) / 2,
          z = (mount.at[2] * (fore - aft)) / 400;
        expect(Math.hypot(x - (ring.s - 120), z - ring.z), `ring ${i} on ${mount.id}`).toBeGreaterThan(ring.r + 4);
      }
      // Nor where the longest part a yard fits on her defense mount would lie: a sensor suite, 18 m, about station 40.
      const half = 9 / magpieMetresPerUnit;
      if (ring.up > 0 && ring.s < 100) expect(Math.abs(ring.s - 40), `ring ${i} by the defense mount`).toBeGreaterThan(ring.r + half);
    }
  });

  it('keeps the full dress within what a flight hull may cost', () => {
    const dress = windfallDress(all(3), paint)!;
    // Fifteen lines show on her. Her own hull is some 17,000.
    expect(triangles(dress)).toBeLessThan(16_000);
    expect(triangles(dress)).toBeGreaterThan(6_000);
    dress.dispose();
    for (const id of engineIds.filter((id) => id !== 'twins')) {
      const drawn = windfallDress(bare, paint, id)!, worked = windfallDress(bare, paint, id, stepsOf(id))!;
      expect(triangles(drawn), id).toBeLessThan(5_200);
      expect(triangles(worked), id).toBeLessThan(6_200);
      for (const shape of [drawn, worked]) shape.dispose();
    }
  });
});

describe('the engines she can hang', () => {
  it('takes the built bells off her hull and leaves everything else of it', () => {
    const plain = withoutBells(model),
      gone = (model.vertices.length - plain.vertices.length) / 9;
    expect(gone).toBeGreaterThan(1_500);
    expect([plain.colors.length, plain.normals.length, plain.glow.length]).toEqual([1, 9, 3].map((n) => (n * plain.vertices.length) / 9));
    // What is left astern is her stern face and the hatch in it: nothing glows there.
    for (let i = 0; i < plain.vertices.length; i += 3) {
      if (station(plain.vertices[i]) < 18) throw new Error('left astern at ' + station(plain.vertices[i]));
      if (station(plain.vertices[i]) < 19.5) expect(plain.glow[i / 3]).toBeLessThan(1);
    }
  });

  it('draws each with bells of its own, longer at every step of the drive and fast to her stern', () => {
    const shapes = new Set<string>();
    for (const id of engineIds.filter((id) => id !== 'twins')) {
      let last = 0;
      for (const tier of [0, 1, 2, 3]) {
        const drawn = dressLine('drive', tier, paint, id),
          aft = Math.min(...points(drawn).map(([x]) => station(x)));
        expect(triangles(drawn), `${id} ${tier}`).toBeGreaterThan(last);
        last = triangles(drawn);
        expect(aft, `${id} ${tier}`).toBeGreaterThan(-1);
        expect(aft, `${id} ${tier}`).toBeLessThan(5);
        for (const [, y, z] of points(drawn)) if (Math.abs(z) > 34 || Math.abs(y) > 56) throw new Error(id + ' stands out of her box');
        // Every lit bed is ahead of its shutter, so nothing shines while she coasts.
        const at = drawn.attributes.position, glow = drawn.attributes.glow;
        for (let i = 0; i < at.count; i++) {
          if (glow.getX(i) < 1.8 || station(at.getX(i)) > 18) continue;
          const near = mouthsOf(id, tier).filter((m) => Math.hypot(at.getY(i) - m.y, at.getZ(i) - m.z) < shutterIn(m).r);
          expect(near.length, `${id} ${tier} has a light outside its bells`).toBe(1);
          expect(station(at.getX(i))).toBeGreaterThan(shutterIn(near[0]).s);
        }
        drawn.dispose();
      }
      shapes.add(mouthsOf(id).map((m) => m.r).join());
    }
    expect(shapes.size).toBe(5);
  });

  it('changes her bells, her shutters and her plume with the engine, and gives them back', () => {
    showWindfall(start);
    const she = windfallHull.make(new Texture()),
      hullMesh = she.hull as unknown as Mesh,
      built = hullMesh.geometry;
    expect(she.burns!()).toBeUndefined();
    const looks = engineIds.filter((id) => id !== 'twins').map((id) => {
      showWindfall({ ...start, engine: id });
      she.chart(false);
      const look = she.burns!()!;
      expect(she.burns!()).toBe(look);
      expect(look).toMatchObject({ sheath: burns[id]!.sheath, reach: burns[id]!.reach });
      expect(hullMesh.geometry).not.toBe(built);
      return look;
    });
    expect(new Set(looks.map((look) => look.sheath.join())).size).toBe(5);
    expect(looks.map((look) => look.at.length)).toEqual([2, 2, 2, 1, 1]);
    expect(looks[0].at[1]).toBeCloseTo(she.engines[1]);
    showWindfall(start);
    she.chart(false);
    expect(hullMesh.geometry).toBe(built);
    expect(she.burns!()).toBeUndefined();
    she.dispose();
  });
});

describe('an engine worked up in a yard', () => {
  it('shows every step on the bells, inside the box of the engine, with no light where it would shine while she coasts', () => {
    for (const id of engineIds) {
      let last = id === 'twins' ? 0 : triangles(dressLine('drive', 0, paint, id));
      for (let mark = 1; mark <= stepsOf(id); mark++) {
        const drawn = dressLine('drive', 0, paint, id, mark), word = id + ' ' + mark;
        expect(triangles(drawn), word).toBeGreaterThan(last);
        last = triangles(drawn);
        const at = points(drawn), glow = drawn.attributes.glow;
        for (const [i, [x, y, z]] of at.entries()) {
          if (station(x) < -1 || Math.abs(z) > 34 || Math.abs(y) > 56) throw new Error(word + ' stands out of her box');
          if (glow.getX(i) > 1.8 && station(x) < 18 && !mouthsOf(id).some((m) => Math.hypot(y - m.y, z - m.z) < shutterIn(m).r)) throw new Error(word + ' has a light outside its bells');
        }
        drawn.dispose();
      }
    }
  });
  it('changes the plume with every step, and says the same thing twice with the same words', () => {
    for (const id of engineIds) {
      const looks = Array.from({ length: stepsOf(id) + 1 }, (_, mark) => burnOf(id, mark));
      expect(looks[0]).toBe(burns[id]);
      expect(new Set(looks.map((look) => JSON.stringify(look))).size, id).toBe(stepsOf(id) + 1);
      expect(burnOf(id, 1)).toBe(burnOf(id, 1));
      const at = looks.map((look) => look?.at.length ?? 2);
      expect(new Set(at).size, id).toBe(1);
    }
    // The cold one burns fainter and every other one longer.
    expect(burnOf('hush', 3)!.core[2]).toBeLessThan(burns.hush!.core[2]);
    for (const id of ['lantern', 'hotfoot', 'torch'] as const) expect(burnOf(id, 2)!.reach).toBeGreaterThan(burns[id]!.reach);
  });
  it('is drawn on her when the page says so', () => {
    showWindfall({ ...start, engine: 'lantern' });
    const she = windfallHull.make(new Texture());
    she.chart(false);
    const before = she.burns!()!;
    showWindfall({ ...start, engine: 'lantern', mark: 2 });
    she.chart(false);
    expect(she.burns!()!.reach).toBeGreaterThan(before.reach);
    showWindfall({ ...start, mark: 1 });
    she.chart(false);
    expect(she.burns!()!.at).toHaveLength(2);
    showWindfall(start);
    she.dispose();
  });
});

describe('what a fight leaves on her', () => {
  it('has three looks by how much hull is left, and none when she is whole', () => {
    expect([1, 0.76, 0.75, 0.74, 0.5, 0.49, 0.25, 0.24, 0].map((hull) => hurtOf(hull))).toEqual([0, 0, 0, 1, 1, 2, 2, 3, 3]);
    expect(hurtOf()).toBe(0);
    expect(windfallDamage(0, model.lights, paint)).toBeUndefined();
    const counts = ([1, 2, 3] as const).map((hurt) => triangles(windfallDamage(hurt, model.lights, paint)));
    expect(counts[1]).toBeGreaterThan(counts[0]);
    expect(counts[2]).toBeGreaterThan(counts[1]);
  });

  it('puts out the starboard running light when she is half gone', () => {
    const light = model.lights.find((at) => at[1] < 0)!;
    const covers = (hurt: 1 | 2 | 3) => {
      const cap = points(windfallDamage(hurt, model.lights, paint)!).filter((p) => Math.hypot(p[0] - light[0], p[1] - light[1], p[2] - light[2]) < 1.6);
      return cap.length;
    };
    expect(covers(1)).toBe(0);
    expect(covers(2)).toBeGreaterThanOrEqual(8);
    expect(covers(3)).toBeGreaterThanOrEqual(8);
  });
});

describe('the look the page hands over', () => {
  it('changes only when something she shows has changed', () => {
    showWindfall(start);
    const before = windfallLookVersion();
    showWindfall({ pods: 0, cradles: ['empty', undefined], upgrades: {}, hull: 1, shield: false });
    showWindfall({ ...start, hull: 0.8, upgrades: { tooling: 2 } });
    expect(windfallLookVersion()).toBe(before);
    showWindfall({ ...start, hull: 0.7 });
    expect(windfallLookVersion()).toBe(before + 1);
    showWindfall({ ...start, hull: 0.7, shield: true });
    showWindfall({ ...start, hull: 0.7, shield: true, upgrades: { drive: 1 } });
    showWindfall({ ...start, hull: 0.7, shield: true, upgrades: { drive: 1 }, fit: { ring: 'pdl' } });
    expect(windfallLookVersion()).toBe(before + 4);
    expect(windfallLook().fit).toEqual({ ring: 'pdl' });
    expect(lookKey({ ...start, fit: { a: 'x', b: 'y' } })).toBe(lookKey({ ...start, fit: { b: 'y', a: 'x' } }));
    showWindfall(start);
  });
});

describe('Windfall on the main view', () => {
  const named = (root: Object3D, name: string) => {
    let found: Mesh | undefined;
    root.traverse((part) => {
      if (part.name === name) found = part as Mesh;
    });
    return found;
  };
  const lit = (geometry: BufferGeometry) => {
    const glow = geometry.attributes.glow;
    let count = 0;
    for (let i = 0; i < glow.count; i++) if (glow.getX(i) > 1) count++;
    return count;
  };

  it('is 140 m in the view’s frame, with her stern on the drive lamps', () => {
    // Her mesh is 238 units of the 240 her class is drawn on.
    expect(windfallHull.metres).toBeGreaterThan(138);
    expect(windfallHull.metres).toBeLessThanOrEqual(140);
    showWindfall(start);
    const she = windfallHull.make(new Texture());
    she.chart(false);
    she.ship.updateMatrixWorld(true);
    const hullMesh = named(she.ship, 'Windfall · MG-0417')!;
    hullMesh.geometry.computeBoundingBox();
    const box = hullMesh.geometry.boundingBox!.clone().applyMatrix4(hullMesh.matrixWorld);
    expect(box.min.x).toBeCloseTo(-118, 3);
    expect(box.max.x).toBeCloseTo(118, 3);
    expect(she.engines).toHaveLength(2);
    she.dispose();
  });

  it('wears her starting guns, and changes what she wears without a new hull', () => {
    showWindfall(start);
    const she = windfallHull.make(new Texture());
    const guns = named(she.ship, 'Fitted parts')!;
    expect(guns).toBeDefined();
    expect(Object.keys(magpieStart.fit)).toEqual(['ring', 'chin']);
    // The guns stand where her rings are: one above the spine, one under the chin.
    guns.geometry.computeBoundingBox();
    she.ship.updateMatrixWorld(true);
    const reach = guns.geometry.boundingBox!.clone().applyMatrix4(guns.matrix);
    expect(reach.max.z).toBeGreaterThan(magpieGuns[0][2]);
    expect(reach.min.z).toBeLessThan(magpieGuns[1][2]);
    expect(named(she.ship, 'Yard work')).toBeUndefined();
    expect(named(she.ship, 'Battle damage')).toBeUndefined();

    // A yard and a fight later: the new work is on her, and what it replaced is given back.
    const gone: string[] = [];
    const watch = (name: string) => named(she.ship, name)?.geometry.addEventListener('dispose', () => gone.push(name));
    watch('Fitted parts');
    watch('Cradle lamps');
    showWindfall({ pods: 30, cradles: ['two', 'drill', 'cabin'], upgrades: { hold: 2, cradles: 1, drive: 3 }, hull: 0.4, fit: { ring: 'pdl' } });
    she.dress(undefined);
    expect(gone.sort()).toEqual(['Cradle lamps', 'Fitted parts']);
    expect(triangles(named(she.ship, 'Yard work')!.geometry)).toBeGreaterThan(1000);
    expect(named(she.ship, 'Battle damage')).toBeDefined();
    watch('Yard work');
    watch('Battle damage');
    showWindfall({ pods: 30, cradles: ['two', 'drill', 'cabin'], upgrades: { hold: 2, cradles: 1, drive: 3 }, hull: 1, fit: { ring: 'pdl' } });
    she.chart(false);
    // Repaired: the damage is gone and nothing else was rebuilt.
    expect(gone.sort()).toEqual(['Battle damage', 'Cradle lamps', 'Fitted parts']);
    expect(named(she.ship, 'Battle damage')).toBeUndefined();
    showWindfall(start);
    she.chart(false);
    expect(gone).toContain('Yard work');
    expect(named(she.ship, 'Yard work')).toBeUndefined();
    she.dispose();
  });

  it('flies with both named cutters and another freighter only during the protected crossing', () => {
    showWindfall(start);
    const she = windfallHull.make(new Texture());
    expect(she.ship.getObjectByName('Lantern')).toBeUndefined();
    showWindfall({ ...start, escorts: { lead: 'Lantern', wing: 'Lookout' } });
    she.chart(false);
    const formation = she.ship.getObjectByName('Lantern')!.parent!;
    expect(formation.visible).toBe(true);
    expect(formation.children.map(ship => ship.name)).toEqual(['Lantern', 'Lookout', 'Convoy freighter']);
    showWindfall(start);
    she.chart(false);
    expect(formation.visible).toBe(false);
    she.dispose();
  });

  it('sets the arm to work when her load changes under somebody’s eyes, and not before, nor with her drive lit', () => {
    const load = (pods: number): WindfallLook => ({ ...start, pods, cargo: [{ goods: 'food', pods }] });
    showWindfall(load(2));
    const she = windfallHull.make(new Texture());
    const damage = she.damage as unknown as { update(d: unknown, dt: number, v: number, still?: boolean): boolean };
    const moving = () => she.ship.getObjectByName('Cargo deck')!.children.filter((part) => part.name === 'Pod on the move').length;
    const size = () => triangles(named(she.ship, 'Cargo')!.geometry);
    const two = size();
    // Nobody has kept time for her yet: a picture shows her as she is.
    showWindfall(load(4));
    she.chart(false);
    expect(moving()).toBe(0);
    expect(size()).toBe(2 * two);
    expect(damage.update(undefined, 0.016, 800)).toBe(false);
    showWindfall(load(6));
    expect(damage.update(undefined, 0.016, 800)).toBe(true);
    expect(moving()).toBe(1);
    // She lights her drive: whatever was under way is stowed.
    she.bells!(0.5);
    expect(damage.update(undefined, 0.016, 800)).toBe(false);
    expect(moving()).toBe(0);
    expect(size()).toBe(3 * two);
    showWindfall(load(8));
    expect(damage.update(undefined, 0.016, 800)).toBe(false);
    expect(size()).toBe(4 * two);
    // Who asks for less motion sees it done.
    she.bells!(0);
    showWindfall(load(2));
    expect(damage.update(undefined, 0.016, 800, true)).toBe(false);
    expect(size()).toBe(two);
    showWindfall(start);
    she.dispose();
  });

  it('lights a lamp over a craft in a cradle and none over an empty one', () => {
    showWindfall({ pods: 0, cradles: ['empty', undefined] });
    const she = windfallHull.make(new Texture());
    const lamps = () => lit(named(she.ship, 'Cradle lamps')!.geometry);
    const one = lamps();
    expect(one).toBeGreaterThan(0);
    showWindfall({ pods: 0, cradles: ['empty', 'drill'] });
    she.chart(false);
    expect(lamps()).toBe(2 * one);
    showWindfall({ pods: 0, cradles: ['away', undefined] });
    she.chart(false);
    expect(lamps()).toBe(0);
    // She has two cradles until a yard hangs more: a craft named for a third is not shown.
    showWindfall({ pods: 0, cradles: ['empty', 'empty', 'empty', 'empty'] });
    she.chart(false);
    expect(lamps()).toBe(2 * one);
    showWindfall({ pods: 0, cradles: ['empty', 'empty', 'empty', 'empty'], upgrades: { cradles: 2 } });
    she.chart(false);
    expect(lamps()).toBe(4 * one);
    const boats = named(she.ship, 'Cradles')!;
    const shown = boats.children.filter((child) => child.visible && child.type === 'Group');
    expect(shown).toHaveLength(4);
    for (const [i, boat] of shown.entries()) {
      expect(boat.position.toArray()).toEqual(windfallCradles[i]);
      expect(boat.scale.x).toBeCloseTo(1 / magpieMetresPerUnit, 12);
    }
    showWindfall(start);
    she.dispose();
  });

  it('flies a Wren out of her cradle and home again, and nobody flies at the first look', () => {
    showWindfall({ pods: 0, cradles: ['away', 'drill'] });
    const she = windfallHull.make(new Texture());
    const damage = she.damage as unknown as { update(d: unknown, dt: number, v: number, still?: boolean): boolean };
    const boats = named(she.ship, 'Cradles')!.children.filter((child) => child.type === 'Group');
    const [first, second] = boats;
    // As she is found: one away, one in her clamps, and nothing under way.
    expect(damage.update(undefined, 0.016, 800)).toBe(false);
    expect([first.visible, second.visible]).toEqual([false, true]);

    // A paid trip has its own moving hull. Do not run a second short launch
    // or recovery behind it, including on an instant wait for return.
    showWindfall({ pods: 0, cradles: ['away', 'away'], flying: [1] });
    expect(damage.update(undefined, 0.016, 800)).toBe(false);
    expect(second.visible).toBe(false);
    showWindfall({ pods: 0, cradles: ['away', 'drill'] });
    expect(damage.update(undefined, 0.016, 800)).toBe(false);
    expect(second.visible).toBe(true);

    // The second lets go: down off the clamps first, bow still with the ship, and the load she had.
    showWindfall({ pods: 0, cradles: ['away', 'away'] });
    expect(damage.update(undefined, 0.5, 800)).toBe(true);
    expect(second.visible).toBe(true);
    expect(second.position.z).toBeLessThan(windfallCradles[1][2]);
    expect(second.position.y).toBeCloseTo(windfallCradles[1][1], 9);
    // Then she turns outboard and runs out to where she is lost to sight.
    for (let s = 0.5; s < flightSeconds - 1; s += 0.5) expect(damage.update(undefined, 0.5, 800)).toBe(true);
    const out = Math.abs(second.position.y - windfallCradles[1][1]) * magpieMetresPerUnit;
    expect(out).toBeGreaterThan(runOut / 2);
    expect(Math.abs(second.rotation.z)).toBeCloseTo(Math.PI / 2, 9);
    expect(damage.update(undefined, 2, 800)).toBe(false);
    expect(second.visible).toBe(false);

    // Home again: she comes in from out there and ends in her clamps, to the unit.
    showWindfall({ pods: 0, cradles: ['empty', 'away'] });
    expect(damage.update(undefined, 0.016, 800)).toBe(true);
    expect(first.visible).toBe(true);
    expect(Math.abs(first.position.y - windfallCradles[0][1]) * magpieMetresPerUnit).toBeGreaterThan(runOut * 0.9);
    for (let s = 0; s < flightSeconds + 1; s += 0.5) damage.update(undefined, 0.5, 800);
    expect(damage.update(undefined, 0.016, 800)).toBe(false);
    expect(first.visible).toBe(true);
    expect(first.position.toArray()).toEqual(windfallCradles[0]);
    expect(first.rotation.z).toBe(0);

    // Called back on the way out, she turns where she is and not from the cradle.
    showWindfall({ pods: 0, cradles: ['away', 'away'] });
    damage.update(undefined, flightSeconds / 3, 800);
    const turned = first.position.toArray();
    showWindfall({ pods: 0, cradles: ['empty', 'away'] });
    damage.update(undefined, 0, 800);
    expect(first.position.toArray()).toEqual(turned);

    // Who asks for less motion sees her gone, and sees her home, with no flight between.
    showWindfall({ pods: 0, cradles: ['away', 'away'] });
    expect(damage.update(undefined, 0.016, 800, true)).toBe(false);
    expect(first.visible).toBe(false);
    showWindfall({ pods: 0, cradles: ['cabin', 'away'] });
    expect(damage.update(undefined, 0.016, 800, true)).toBe(false);
    expect(first.visible).toBe(true);
    expect(first.position.toArray()).toEqual(windfallCradles[0]);
    showWindfall(start);
    she.dispose();
  });

  it('keeps her bells dark until she burns, once a view tells her the drive', () => {
    showWindfall(start);
    const she = windfallHull.make(new Texture());
    const shutters = named(she.ship, 'Bell shutters') as Mesh;
    // A view that never says leaves them open: her beds show as the class draws them.
    expect(shutters.visible).toBe(false);
    expect(she.bells!(0)).toBe(0);
    expect(shutters.visible).toBe(true);
    expect(she.bells!(0.02)).toBeCloseTo(0.5);
    expect(shutters.visible).toBe(false);
    expect(she.bells!(1)).toBe(1);
    expect(shutters.visible).toBe(false);
    expect(she.bells!(0)).toBe(0);
    expect(shutters.visible).toBe(true);

    // Each shutter fills the throat astern of everything lit in its bell.
    const lit: number[][] = [];
    const glow = model.glow;
    for (const [i, p] of hull.entries()) if (glow[i] > 1 && p[0] < bellShutter.s - 120 + 4 && Math.abs(p[2]) < magpieBells.r) lit.push(p);
    expect(lit.length).toBeGreaterThan(20);
    for (const [x, y, z] of lit) {
      expect(x).toBeGreaterThan(bellShutter.s - 120);
      expect(Math.min(...magpieBells.y.map((axis) => Math.hypot(y - axis, z)))).toBeLessThan(bellShutter.r);
    }
    for (const [x, y, z] of points(shutters.geometry)) {
      expect(x).toBeLessThanOrEqual(bellShutter.s - 120 + 1e-6);
      expect(x).toBeGreaterThan(bellShutter.s - 121);
      expect(Math.min(...magpieBells.y.map((axis) => Math.hypot(y - axis, z)))).toBeLessThan(bellShutter.r + 1e-6);
    }
    she.dispose();
  });

  it('raises a shell only once a shield is fitted, and vents a tank only when she is nearly lost', () => {
    showWindfall(start);
    const she = windfallHull.make(new Texture());
    she.chart(false);
    const shields = she.shields as unknown as { root: Object3D; update(charge: number, show: boolean, play: boolean, dt: number, reduced: boolean): boolean };
    const damage = she.damage as unknown as { hide(): void; update(grid: unknown, dt: number, viewport: number, still?: boolean): boolean };
    expect(shields.update(100, true, false, 0.016, false)).toBe(false);
    expect(shields.root.visible).toBe(false);
    expect(damage.update(undefined, 0.016, 800)).toBe(false);
    showWindfall({ ...start, shield: true, hull: 0.2 });
    shields.update(100, true, false, 0.016, false);
    expect(shields.root.visible).toBe(true);
    shields.update(100, false, false, 0.016, false);
    expect(shields.root.visible).toBe(false);
    // The gas moves, so the view must draw again. Not for a viewer who asked for stillness.
    expect(damage.update(undefined, 0.016, 800)).toBe(true);
    expect(damage.update(undefined, 0.016, 800, true)).toBe(false);
    expect(named(she.ship, 'Venting tank')!.visible).toBe(true);
    showWindfall({ ...start, shield: true, hull: 0.6 });
    expect(damage.update(undefined, 0.016, 800)).toBe(false);
    expect(named(she.ship, 'Venting tank')!.visible).toBe(false);
    showWindfall(start);
    she.dispose();
  });
});
describe('what lives on her', () => {
  const part = (root: Object3D, name: string) => root.getObjectByName(name);
  const settle = (she: ReturnType<typeof windfallHull.make>, seconds: number, still = false) => { for (let i = 0; i < seconds * 10; i++) she.damage.update(undefined as never, 0.1, 900, still); };
  it('lets her bells cool behind the shutters, and leaves them dark for whoever wants nothing to move', () => {
    showWindfall({ pods: 0, cradles: [] });
    const she = windfallHull.make(new Texture()), embers = part(she.ship, 'Bell heat') as Mesh;
    she.bells!(0);
    settle(she, 1);
    expect(embers.visible).toBe(false);
    she.bells!(1);
    settle(she, 4);
    // While she burns the fire itself is seen.
    expect(embers.visible).toBe(false);
    she.bells!(0);
    settle(she, 5);
    expect(embers.visible).toBe(true);
    settle(she, 60);
    expect(embers.visible).toBe(false);
    she.bells!(1);
    settle(she, 4);
    she.bells!(0);
    settle(she, 0.2, true);
    expect(embers.visible).toBe(false);
    she.dispose();
  });
  it('turns the bar of her radar, and holds it still when asked', () => {
    showWindfall({ pods: 0, cradles: [] });
    const she = windfallHull.make(new Texture()), bar = part(she.ship, 'Radar bar') as Mesh, was = bar.rotation.z;
    settle(she, 1);
    const now = bar.rotation.z;
    expect(now).not.toBe(was);
    settle(she, 1, true);
    expect(bar.rotation.z).toBe(now);
    she.dispose();
  });
});
