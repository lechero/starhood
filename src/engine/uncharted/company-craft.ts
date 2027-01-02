import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, Quaternion, Vector3, Vector4, type Material, type PerspectiveCamera,
} from 'three';
import type { Caller } from '../../lib/uncharted/company-callers';
import type { Arm } from '../../lib/flight/ship-docking';
import type { MapHit } from '../ship-rendezvous';
import { takeGear } from '../hull-gear';
import { stock, taken } from '../shelf';
import { bellsOf, companyHull, hullKey, nameBoards, type Bell } from './company-hull';
import { apart, fitsArm, gazeOf, isVast, passages, piers, wayOut, type Gaze, type Place } from './company-places';
import { lampCloud, writer } from './fresh-buffer';
import { sunlitPaint } from './company-paint';
import { liveGear, warmed } from './live-gear';
import { beats, liveLamps } from './live-lamps';
import { nameTags } from './name-tags';
import { flameMaterial, lampMaterial } from './point-traffic';

// The ships of the company where Windfall lies: each at her berth or standing
// off, with her plume as she comes and goes. Where they lie and how they move is
// in company-places.ts; this draws them. A hull is a draw, and the boards, what
// moves, flames, lamps and names of all of them are five more.

interface Shape { geometry: BufferGeometry; gear?: BufferGeometry; plain: number; bells: Bell[]; users: number; aft: number; fore: number; port: number; wide: number; deck: number; keel: number }
interface Craft { ship: Caller; key: string; shape: Shape; body: Mesh; boards?: BufferGeometry; sparks?: Mesh; place: Place; rest: Vector3; now: Vector3; burn: number; heat: number; out: number; beat: number }
const MOST = 20, MOST_FLAMES = 90;
/** A hull shorter than this part of the picture's height goes without her small things. */
const SMALL = 0.16;
/** Bow along +y becomes bow along +x. */
const turned = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2);
/** A flame of one metre for `flameMaterial`, and the turn that puts it behind a hull. */
export const flameCone = () => new CylinderGeometry(0, 1, 1, 14, 1, true).translate(0, 0.5, 0).rotateZ(Math.PI / 2) as BufferGeometry;
export const aftward = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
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
 * The boards with the names on, of all the ships in one draw. Nobody turns on
 * the way, so where a ship lies is a place and a size, and the card adds it.
 */
function allBoards() {
  const lies = Array.from({ length: MOST }, () => new Vector4(0, 0, 0, 1)), skin = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  skin.onBeforeCompile = (shader) => {
    shader.uniforms.lies = { value: lies };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float who;\nuniform vec4 lies[${MOST}];`)
      .replace('#include <begin_vertex>', 'vec4 hers=lies[int(who+.5)];\nvec3 transformed=position*hers.w+hers.xyz;');
  };
  skin.customProgramCacheKey = () => 'boards of the company';
  const mesh = new Mesh(new BufferGeometry(), skin);
  mesh.name = 'Name boards';
  mesh.frustumCulled = false;
  mesh.visible = false;
  return {
    mesh,
    lies,
    /** Somebody came or went. In the order of `lies`. */
    gather(list: readonly (BufferGeometry | undefined)[]) {
      const xyz: number[] = [], rgb: number[] = [], who: number[] = [], index: number[] = [];
      list.forEach((g, n) => {
        if (!g) return;
        const p = g.getAttribute('position'), c = g.getAttribute('color'), base = who.length;
        for (let i = 0; i < p.count; i++) {
          xyz.push(p.getY(i), -p.getX(i), p.getZ(i));
          rgb.push(c.getX(i), c.getY(i), c.getZ(i));
          who.push(n);
        }
        for (const i of g.index!.array) index.push(base + i);
      });
      mesh.geometry.dispose();
      mesh.geometry = new BufferGeometry();
      for (const [name, from, size] of [['position', xyz, 3], ['color', rgb, 3], ['who', who, 1]] as const) mesh.geometry.setAttribute(name, new BufferAttribute(new Float32Array(from), size));
      mesh.geometry.setIndex(index);
      mesh.visible = index.length > 0;
    },
    dispose() {
      mesh.geometry.dispose();
      skin.dispose();
    },
  };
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
  const boards = allBoards(), gear = liveGear(MOST, paint), fire = flameMaterial(), light = lampMaterial(), sparks = liveLamps(), tags = nameTags();
  const cone = flameCone(), skin = paint instanceof MeshStandardMaterial ? sunlitPaint(paint) : paint;
  const flames = new InstancedMesh(cone, fire, MOST_FLAMES);
  const fires = writer(flames.instanceMatrix);
  flames.frustumCulled = false;
  const cloud = lampCloud(MOST), lamps = new Points(cloud.geometry, light);
  lamps.frustumCulled = false;
  root.add(flames, lamps, tags.mesh, boards.mesh, gear.mesh);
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
      const whole = taken(key, () => companyHull(ship)), flies = ship.use && !ship.works, bells = flies ? bellsOf(whole) : [];
      whole.computeBoundingBox();
      const { min, max } = whole.boundingBox!;
      // On a ship in the works nothing moves yet.
      const { hull: geometry, gear, plain } = flies ? takeGear(whole) : { hull: whole, gear: undefined, plain: Infinity };
      shape = { geometry, gear, plain, bells, users: 0, aft: min.y, fore: max.y, port: -min.x, wide: max.x - min.x, deck: max.z, keel: -min.z };
      shapes.set(key, shape);
    }
    return shape;
  }
  function drop(id: string) {
    const one = craft.get(id);
    if (!one) return;
    craft.delete(id);
    root.remove(one.body);
    gathered = false;
    one.sparks?.geometry.dispose();
    // A hull that nobody wears any more leaves the card's memory with her.
    if (!--one.shape.users) {
      one.shape.geometry.dispose();
      one.shape.gear?.dispose();
      shapes.delete(one.key);
    }
  }
  /** The first arm is for ours: another company’s ship takes one of the lower two, or stands off. */
  function placeFor(shape: Shape, roads: readonly Place[], free: (arm: Arm) => boolean, house?: string) {
    const used = [...craft.values()].map((c) => c.place), open = (p: Place) => used.every((u) => apart(p, u));
    const size = [shape.fore - shape.aft, shape.wide, shape.deck + shape.keel] as const, large = isVast(...size);
    return (house ? piers.slice(1) : piers).find((p) => open(p) && free(p.arm!) && fitsArm(...size)) ?? roads.find((p) => !!p.vast === large && open(p));
  }
  /** At an arm her middle is over the clamp and her side meets it. In the roads her stern is at the place. */
  function rest({ aft, fore, port, deck, keel }: Shape, { at: [x, y, z], arm }: Place, to: Vector3) {
    return to.set(arm ? x - (aft + fore) / 2 : x - aft, arm ? y - port : y, z - (deck - keel) / 2);
  }
  function bring(ship: Caller, roads: readonly Place[], free: (arm: Arm) => boolean) {
    const key = hullKey(ship), shape = shapeOf(ship, key), place = craft.size < MOST ? placeFor(shape, roads, free, ship.house) : undefined;
    if (!place) {
      if (!shape.users) {
        shape.geometry.dispose();
        shape.gear?.dispose();
        shapes.delete(key);
      }
      return;
    }
    shape.users++;
    const body = new Mesh(shape.geometry, skin);
    body.name = ship.name;
    body.quaternion.copy(turned);
    // She lies still for days: her matrix is made when she moves.
    body.matrixAutoUpdate = false;
    body.scale.setScalar(0);
    const long = shape.fore - shape.aft;
    body.onBeforeRender = (_renderer, _scene, camera) => {
      const view = camera as PerspectiveCamera, away = far.setFromMatrixPosition(body.matrixWorld).applyMatrix4(view.matrixWorldInverse).length();
      // How much of the picture's height she would fill if she stood upright in it.
      const tall = (long * view.projectionMatrix.elements[5] * body.matrixWorld.getMaxScaleOnAxis()) / (2 * Math.max(1, away));
      shape.geometry.setDrawRange(0, tall < SMALL ? shape.plain : Infinity);
    };
    gathered = false;
    const one: Craft = { ship, key, shape, body, place, now: new Vector3(), burn: 0, heat: 0, out: 0, beat: craft.size * 0.31, rest: rest(shape, place, new Vector3()) };
    if (!ship.works) one.boards = nameBoards(ship.name, shape.geometry, ship.ink, ship.ink);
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
  let shown: readonly Caller[] = [], seconds = 0, before: number | undefined, gathered = true;
  /** Whose name would lie over that of a ship nearer by. */
  const crowded = new Set<string>();
  const far: Vector3 = new Vector3(), pen = new Vector3(), ends = [new Vector3(), new Vector3()];
  return {
    root,
    craft: craft as ReadonlyMap<string, Craft>,
    /** Where the captain looks from, once the station has been drawn. */
    get gaze() { return chosen; },
    /** Real seconds since we came here. They stop while the clock does. */
    get seconds() { return seconds; },
    /** Real seconds of a way out, as the clock runs now. */
    get leaving() { return moves.seconds; },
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
      const passed = clock !== before ? Math.min(0.1, dt) : 0;
      seconds += passed;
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
      if (!gathered) {
        boards.gather([...craft.values()].map((one) => one.boards));
        gear.gather([...craft.values()].map((one) => one.shape.gear));
        gathered = true;
      }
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
        if (!body.position.equals(one.now) || body.scale.x !== near) {
          body.position.copy(one.now);
          body.scale.setScalar(near);
          body.updateMatrix();
        }
        boards.lies[i].set(one.now.x, one.now.y, one.now.z, near);
        one.heat = warmed(one.heat, one.burn, passed);
        gear.lies[i].copy(boards.lies[i]);
        gear.heats[i] = one.heat;
        if (one.burn > 0)
          for (const [x, y, z, r] of shape.bells) {
            if (n >= MOST_FLAMES) break;
            const long = Math.max(r * 9, (shape.fore - shape.aft) * 0.62) * one.burn * (still ? 1 : 0.94 + 0.06 * Math.sin(seconds * 31 + x));
            fires.copy(n++, m.compose(spot.set(x, y, z), aftward, size.set(long, r * 0.9, r * 0.9)).premultiply(body.matrix).elements);
          }
        const on01 = still || (seconds / 2.1 + one.beat) % 1 < 0.3 ? 1 : 0.35;
        spot.set(0, shape.aft * 0.55, shape.deck + 2).applyMatrix4(body.matrix);
        cloud.put(i++, spot.x, spot.y, spot.z, ahoy.r * on01 * near, ahoy.g * on01 * near, ahoy.b * on01 * near, 12);
        names.push({ name: one.ship.name, at: new Vector3(0, (shape.aft + shape.fore) / 2, shape.deck + 4).applyMatrix4(body.matrix), ink: crowded.has(id) ? 0 : Math.max(0, Math.min(1, (0.8 - out) * 5)) });
      }
      flames.count = n;
      flames.visible = n > 0;
      fires.send(n);
      cloud.send(i);
      tags.show(names);
      sparks.uniforms.clock.value = still ? 0 : seconds % 1000;
      sparks.uniforms.calm.value = Number(still);
      gear.clock.value = still ? 0 : seconds % 20_000;
      // With nobody here one empty draw stays: it is how we hear where the view is from.
      root.visible = true;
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
      for (const { geometry, gear: moving } of shapes.values()) { geometry.dispose(); moving?.dispose(); }
      for (const thing of [cone, cloud.geometry, boards, gear, fire, light, sparks.material]) thing.dispose();
      flames.dispose();
      if (skin !== paint) skin.dispose();
      tags.dispose();
    },
  };
}
export type CompanyCraft = ReturnType<typeof companyCraft>;
