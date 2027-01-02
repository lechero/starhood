import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, DoubleSide, Points, Quaternion, Vector3, type Material, type PerspectiveCamera,
} from 'three';
import type { Caller } from '../../lib/uncharted/company-callers';
import type { Arm } from '../../lib/flight/ship-docking';
import type { MapHit } from '../ship-rendezvous';
import { stock, taken } from '../shelf';
import { bellsOf, companyHull, hullKey, nameBoards, type Bell } from './company-hull';
import { apart, fitsArm, gazeOf, passages, piers, wayOut, type Gaze, type Place } from './company-places';
import { beats, liveLamps } from './live-lamps';
import { nameTags } from './name-tags';
import { flameMaterial, lampMaterial } from './point-traffic';

// The ships of the company where Windfall lies: each at her berth or standing
// off, with her plume as she comes and goes. Where they lie and how they move is
// in company-places.ts; this draws them. A hull is a draw, her boards are
// another, and the flames, lamps and names of all of them are three.

interface Shape { geometry: BufferGeometry; bells: Bell[]; users: number; aft: number; fore: number; port: number; wide: number; deck: number; keel: number }
interface Craft { ship: Caller; key: string; shape: Shape; body: Group; boards?: Mesh; sparks?: Mesh; place: Place; rest: Vector3; now: Vector3; burn: number; out: number; beat: number }
const MOST = 20, MOST_FLAMES = 90;
/** Bow along +y becomes bow along +x. */
const turned = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2), aftward = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
const ahoy = new Color('#7ff0c8');

/** Makes the hulls ahead of the view, one at a time. */
export function* companyParts(ships: readonly Caller[]) {
  for (const ship of ships) {
    stock(hullKey(ship), () => companyHull(ship));
    yield;
  }
}

/** Torches and lamps of the yard's people about a hull, in her own frame. */
function yardLights({ geometry, aft, fore }: Shape) {
  const p = geometry.getAttribute('position'), xyz: number[] = [], rgb: number[] = [], beat: number[] = [], index: number[] = [], tone = new Color();
  for (let i = 0; i < 26; i++) {
    // On her plates, here and there: always the same places.
    const k = Math.floor((((Math.sin(i * 91.7) * 43758.5) % 1) + 1) % 1 * p.count), torch = i % 3 !== 0, r = torch ? 0.9 : 0.6, n = xyz.length / 3;
    const at = [p.getX(k) * 1.03, Math.max(aft + 4, Math.min(fore - 2, p.getY(k))), p.getZ(k) * 1.03];
    tone.set(torch ? 0xcdeeff : 0xffd79a);
    for (const [x, y, z] of [[r, 0, 0], [-r, 0, 0], [0, r, 0], [0, -r, 0], [0, 0, r], [0, 0, -r]]) {
      xyz.push(at[0] + x, at[1] + y, at[2] + z);
      rgb.push(tone.r, tone.g, tone.b);
      beat.push((torch ? beats.spark : beats.steady) + ((i * 0.37) % 1) * 0.99);
    }
    for (const [a, b, c] of [[0, 2, 4], [2, 1, 4], [1, 3, 4], [3, 0, 4], [2, 0, 5], [1, 2, 5], [3, 1, 5], [0, 3, 5]]) index.push(n + a, n + b, n + c);
  }
  const g = new BufferGeometry();
  for (const [name, list, size] of [['position', xyz, 3], ['color', rgb, 3], ['beat', beat, 1]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(list), size));
  g.setIndex(index);
  return g;
}

/**
 * `paint` is the material of the hulls. An arm only takes a hull that fits it,
 * and only while `free` says so. The others get a place in the roads, which
 * depend on where the captain looks from as we come to a station.
 */
export function companyCraft(paint: Material) {
  const root = new Group();
  root.name = 'Ships of the company';
  const moves = passages(), craft = new Map<string, Craft>(), shapes = new Map<string, Shape>();
  const lit = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }), fire = flameMaterial(), light = lampMaterial(), sparks = liveLamps(), tags = nameTags();
  const cone = new CylinderGeometry(0, 1, 1, 14, 1, true).translate(0, 0.5, 0).rotateZ(Math.PI / 2) as BufferGeometry;
  const flames = new InstancedMesh(cone, fire, MOST_FLAMES);
  flames.instanceMatrix.setUsage(DynamicDrawUsage);
  flames.frustumCulled = false;
  const spots = new BufferGeometry();
  for (const [name, size] of [['position', 3], ['color', 3], ['size', 1]] as const) spots.setAttribute(name, new BufferAttribute(new Float32Array(MOST * size), size).setUsage(DynamicDrawUsage));
  const lamps = new Points(spots, light);
  lamps.frustumCulled = false;
  root.add(flames, lamps, tags.mesh);
  // The view is known once it has been drawn from.
  const look = new Vector3(), back = new Quaternion();
  let gaze: Gaze | undefined, chosen: Gaze | undefined;
  lamps.onBeforeRender = (_renderer, _scene, camera) => {
    camera.getWorldDirection(look).applyQuaternion(root.getWorldQuaternion(back).invert());
    gaze = gazeOf(look.x, look.y, look.z);
  };

  function shapeOf(ship: Caller, key: string): Shape {
    let shape = shapes.get(key);
    if (!shape) {
      const geometry = taken(key, () => companyHull(ship));
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      shape = { geometry, bells: ship.use && !ship.works ? bellsOf(geometry) : [], users: 0, aft: min.y, fore: max.y, port: -min.x, wide: max.x - min.x, deck: max.z, keel: -min.z };
      shapes.set(key, shape);
    }
    return shape;
  }
  function drop(id: string) {
    const one = craft.get(id);
    if (!one) return;
    craft.delete(id);
    root.remove(one.body);
    one.boards?.geometry.dispose();
    one.sparks?.geometry.dispose();
    // A hull that nobody wears any more leaves the card's memory with her.
    if (!--one.shape.users) {
      one.shape.geometry.dispose();
      shapes.delete(one.key);
    }
  }
  function placeFor(shape: Shape, roads: readonly Place[], free: (arm: Arm) => boolean) {
    const used = [...craft.values()].map((c) => c.place), open = (p: Place) => used.every((u) => apart(p, u));
    return piers.find((p) => open(p) && free(p.arm!) && fitsArm(shape.fore - shape.aft, shape.wide, shape.deck + shape.keel)) ?? roads.find(open);
  }
  /** At an arm her middle is over the clamp and her side meets it. In the roads her stern is at the place. */
  function rest({ aft, fore, port, deck, keel }: Shape, { at: [x, y, z], arm }: Place, to: Vector3) {
    return to.set(arm ? x - (aft + fore) / 2 : x - aft, arm ? y - port : y, z - (deck - keel) / 2);
  }
  function bring(ship: Caller, roads: readonly Place[], free: (arm: Arm) => boolean) {
    const key = hullKey(ship), shape = shapeOf(ship, key), place = craft.size < MOST ? placeFor(shape, roads, free) : undefined;
    if (!place) {
      if (!shape.users) {
        shape.geometry.dispose();
        shapes.delete(key);
      }
      return;
    }
    shape.users++;
    const body = new Group(), hull = new Mesh(shape.geometry, paint);
    hull.name = body.name = ship.name;
    body.quaternion.copy(turned);
    body.add(hull);
    const one: Craft = { ship, key, shape, body, place, now: new Vector3(), burn: 0, out: 0, beat: craft.size * 0.31, rest: rest(shape, place, new Vector3()) };
    const boards = ship.works ? undefined : nameBoards(ship.name, shape.geometry);
    if (boards) body.add((one.boards = new Mesh(boards, lit)));
    if (ship.works) body.add((one.sparks = new Mesh(yardLights(shape), sparks.material)));
    root.add(body);
    craft.set(ship.id, one);
  }
  /** We have just come here, and the view is from another side than was thought: everybody gets the place that suits it. */
  function shift(roads: readonly Place[]) {
    const all = [...craft];
    for (const [id, one] of all) if (!one.place.arm) craft.delete(id);
    for (const [id, one] of all)
      if (!one.place.arm) {
        one.place = placeFor(one.shape, roads, () => false) ?? one.place;
        rest(one.shape, one.place, one.rest);
        craft.set(id, one);
      }
  }

  const spot = new Vector3(), size = new Vector3(), m = new Matrix4(), step = { off: [0, 0, 0] as [number, number, number], burn: 0 };
  let shown: readonly Caller[] = [], seconds = 0, before: number | undefined;
  /** Whose name would lie over that of a ship nearer by. */
  const crowded = new Set<string>();
  const far: Vector3 = new Vector3(), pen = new Vector3(), ends = [new Vector3(), new Vector3()];
  return {
    root,
    craft: craft as ReadonlyMap<string, Craft>,
    /** Whether a ship of ours has this arm. */
    has: (arm: Arm) => [...craft.values()].some((c) => c.place.arm === arm),
    /** Another place: everybody goes, and nobody is seen to leave. */
    clear() {
      for (const id of [...craft.keys()]) drop(id);
      moves.forget();
      shown = [];
      gaze = chosen = undefined;
    },
    /** Somebody else needs this arm: whoever of ours lies there is given another place. */
    yield(arm: Arm) {
      for (const [id, one] of craft) if (one.place.arm === arm) drop(id);
    },
    /** `dt`: real seconds since the last time. `still`: nothing moves. */
    update(ships: readonly Caller[], roads: Record<Gaze, readonly Place[]>, clock: number, dt: number, still = false, free: (arm: Arm) => boolean = () => true) {
      const on = moves.step(ships, clock, dt, still);
      // Lamps and flames keep real time, however fast the clock runs, and stop when it does.
      if (clock !== before) seconds += Math.min(0.1, dt);
      before = clock;
      if (ships !== shown) {
        // A refit or a new name is a new ship to look at.
        for (const ship of ships) { const one = craft.get(ship.id); if (one && (one.key !== hullKey(ship) || one.ship.name !== ship.name)) drop(ship.id); else if (one) one.ship = ship; }
        shown = ships;
      }
      for (const id of [...craft.keys()]) if (!on.has(id)) drop(id);
      // The first view counts. Whoever turns it round afterwards does not move the ships.
      if (!chosen && gaze) {
        chosen = gaze;
        if (chosen !== 'low') shift(roads[chosen]);
      }
      for (const ship of ships) if (on.has(ship.id) && !craft.has(ship.id)) bring(ship, roads[chosen ?? 'low'], free);
      const { position, color, size: wide } = spots.attributes as Record<string, BufferAttribute>;
      let n = 0, i = 0;
      const names: { name: string; at: Vector3; ink: number }[] = [];
      for (const [id, one] of craft) {
        const { out, reach } = on.get(id)!, { shape, body } = one;
        wayOut(one.place, out, reach, step);
        one.out = out;
        one.burn = still ? 0 : step.burn;
        one.now.set(...step.off).add(one.rest);
        // The very last of her is a point of light, and then that is gone as well.
        const near = Math.min(1, (1 - out) * 8) || 1e-4;
        body.position.copy(one.now);
        body.scale.setScalar(near);
        body.updateMatrix();
        if (one.burn > 0)
          for (const [x, y, z, r] of shape.bells) {
            if (n >= MOST_FLAMES) break;
            const long = Math.max(r * 9, (shape.fore - shape.aft) * 0.62) * one.burn * (still ? 1 : 0.94 + 0.06 * Math.sin(seconds * 31 + x));
            flames.setMatrixAt(n++, m.compose(spot.set(x, y, z), aftward, size.set(long, r * 0.9, r * 0.9)).premultiply(body.matrix));
          }
        const on01 = still || (seconds / 2.1 + one.beat) % 1 < 0.3 ? 1 : 0.35;
        spot.set(0, shape.aft * 0.55, shape.deck + 2).applyMatrix4(body.matrix);
        position.setXYZ(i, spot.x, spot.y, spot.z);
        color.setXYZ(i, ahoy.r * on01 * near, ahoy.g * on01 * near, ahoy.b * on01 * near);
        wide.setX(i++, 12);
        names.push({ name: one.ship.name, at: new Vector3(0, (shape.aft + shape.fore) / 2, shape.deck + 4).applyMatrix4(body.matrix), ink: crowded.has(id) ? 0 : Math.max(0, Math.min(1, (0.8 - out) * 5)) });
      }
      flames.count = n;
      flames.instanceMatrix.needsUpdate = true;
      spots.setDrawRange(0, i);
      for (const one of [position, color, wide]) one.needsUpdate = true;
      tags.show(names);
      sparks.uniforms.clock.value = still ? 0 : seconds % 1000;
      sparks.uniforms.calm.value = Number(still);
      // With nobody here one empty draw stays: it is how we hear where the view is from.
      root.visible = ships.length > 0;
    },
    /** Where they are in the picture, for a tap: her hull, and the name over it. From the middle of it, x to the right and y down. */
    spots(camera: PerspectiveCamera, width: number, height: number, id: (ship: string) => string): MapHit[] {
      const hits: MapHit[] = [];
      if (!root.visible) return hits;
      root.updateWorldMatrix(true, false);
      const seen = (p: Vector3, to: Vector3) => {
        to.copy(p).applyMatrix4(root.matrixWorld);
        far.copy(to).applyMatrix4(camera.matrixWorldInverse);
        to.project(camera);
        to.x *= width / 2;
        to.y *= -height / 2;
        return far.z < 0;
      };
      const names: (MapHit & { ship: string; away: number })[] = [];
      for (const [key, { shape, body, now, out, ship }] of craft) {
        if (out > 0.75) continue;
        const ok = seen(pen.set(0, shape.aft, 0).applyMatrix4(body.matrix), ends[0]) && seen(pen.set(0, shape.fore, 0).applyMatrix4(body.matrix), ends[1]);
        if (!ok || !seen(now, spot)) continue;
        const [a, b] = ends, beam = ((shape.deck + shape.keel) / (shape.fore - shape.aft)) * Math.max(40, a.distanceTo(b));
        hits.push({ id: id(key), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: Math.max(36, Math.abs(a.x - b.x)), h: Math.max(30, Math.abs(a.y - b.y) + beam * 0.5) });
        if (!seen(pen.set(0, (shape.aft + shape.fore) / 2, shape.deck + 4).applyMatrix4(body.matrix), spot)) continue;
        const [w, h] = tags.size(ship.name);
        names.push({ id: id(key), ship: key, away: -far.z, x: spot.x, y: spot.y - 9 - h / 2, w, h });
      }
      // The nearest keeps her name. One that would lie over it waits until there is room.
      crowded.clear();
      const shownNames: MapHit[] = [];
      for (const { ship, away: _, ...name } of names.sort((a, b) => a.away - b.away)) {
        if (shownNames.some((n) => Math.abs(n.x - name.x) < (n.w + name.w) / 2 && Math.abs(n.y - name.y) < (n.h + name.h) / 2)) crowded.add(ship);
        else shownNames.push(name);
      }
      hits.push(...shownNames);
      return hits;
    },
    dispose() {
      for (const id of [...craft.keys()]) drop(id);
      for (const { geometry } of shapes.values()) geometry.dispose();
      for (const thing of [cone, spots, lit, fire, light, sparks.material]) thing.dispose();
      flames.dispose();
      tags.dispose();
    },
  };
}
export type CompanyCraft = ReturnType<typeof companyCraft>;
