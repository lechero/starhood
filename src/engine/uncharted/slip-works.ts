import { BackSide, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshDepthMaterial, MeshStandardMaterial, Quaternion, RGBADepthPacking, type ShaderMaterial, TorusGeometry, Vector3, type BufferGeometry, type MeshBasicMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { groundAt } from '~/lib/uncharted/base-ground';
import type { HullId } from '~/lib/uncharted/old-hulls';
import { PAD, type RockForm, type V3 } from '~/lib/uncharted/rock-form';
import { Parts, sides, type XYZ } from '../outposts/parts';
import { Yard } from './base-works';
import { aftward, flameCone } from './company-craft';
import { bellsOf, companyHull } from './company-hull';
import { girthOf, STEP, type Girth } from './hull-girth';
import { beats } from './live-lamps';
import { nameBars } from './name-board';
import { flameMaterial } from './point-traffic';

// The slip of a base, in metres: a hall open to the sky behind the rig, a mast
// over it as tall as the ship, and the ship herself, standing on her stern. She
// grows from there to the bow: the keel first, frames ahead of the plates, and
// a stage with lamps and torches that goes up with the work.

const steel = 0x8d9dae, slate = 0x33424f, hullTone = 0x5d6f80, dark = 0x141d27, yellow = 0xe0a02c, pale = 0xd5dee6, lamp = 0xfff0cf, amber = 0xffa53a, red = 0xff5140, gold = 0xffdf9c;

const hulls = new Map<HullId, { geometry: BufferGeometry; girth: Girth; users: number }>();
function hullOf(kind: HullId) {
  let found = hulls.get(kind);
  if (!found) {
    const geometry = companyHull({ hull: kind, use: 'freighter', sound: 100 }, 0.7);
    hulls.set(kind, (found = { geometry, girth: girthOf(geometry), users: 0 }));
  }
  found.users++;
  return found;
}
/** Where a slip stands on a rock, and how large it is for the hull in it: the axis of the ship, and the floor under her. */
export function slipPlace(form: RockForm, girth: Girth) {
  // Behind the rig, and behind the works to both sides of it.
  const ahead = Math.min(girth.deck, 30) + 5, y = Math.max(PAD + 9 + girth.deck, PAD + 15 + ahead), wide = Math.max(17, Math.min(girth.side, 34) + 5), front = y - ahead, back = y + girth.keel + 11;
  // The floor lies over the highest ground below it. Behind a small rock there is none, and it hangs on its struts.
  let floor = form.top - 9;
  for (let i = -3; i <= 3; i++)
    for (let k = 0; k <= 6; k++) {
      const at: V3 = [(i / 3) * wide, front + ((back - front) * k) / 6, form.top - 6], g = groundAt(form, at);
      if (Math.hypot(g[0] - at[0], g[1] - at[1]) < 9) floor = Math.max(floor, g[2] + 1.4);
    }
  return { y, floor, wide, front, back, foot: floor + 5, height: girth.bow - girth.stern };
}
export type SlipPlace = ReturnType<typeof slipPlace>;
/** How far a slip reaches behind the rig: our ships fly behind that. One with a hull of many masts stands farther back, and says so itself. */
export const SLIP_REACH = PAD + 140;

/** Seconds of a hull that leaves her slip: she waits, goes up on her thrusters, and lights her engine when that is clear of everybody. */
export const LAUNCH = 13;
export function liftOff(seconds: number, height: number) {
  const t = Math.max(0, seconds - 1.6), clear = height * 0.8, first = Math.sqrt(clear / 2.6);
  if (t < first) return { up: 2.6 * t * t, burns: 0 };
  const on = t - first;
  return { up: clear + 5.2 * first * on + 9 * on * on, burns: Math.min(1, on / 0.7) };
}

/** Nothing of her is there over `built`, and the last plates before it are put on one at a time. */
function cutAt(built: { value: number }) {
  return (shader: WebGLProgramParametersWithUniforms) => {
    shader.uniforms.uBuilt = built;
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHull;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHull=position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vHull; uniform float uBuilt;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        vec3 cell=floor(vHull/vec3(4.,3.4,4.));
        float laid=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
        if(vHull.y>uBuilt-9.*laid)discard;`);
  };
}

/** The slip on a rock. `open` is how much of it is cut itself. */
export function makeSlip(form: RockForm, kind: HullId, skin: MeshStandardMaterial, lamps: MeshBasicMaterial) {
  const hull = hullOf(kind), { girth } = hull, place = slipPlace(form, girth), root = new Group(), { y, floor, wide, front, back, foot, height } = place;
  root.name = 'Slip';
  const built = { value: 0 }, paint = new MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.58, side: DoubleSide, shadowSide: BackSide }), depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  paint.onBeforeCompile = (shader) => {
    cutAt(built)(shader);
    // Her own lamps: the kit says how bright a face is, and dark windows are less than nothing.
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=clamp(glow,0.,1.);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*vGlow*.8;');
  };
  depth.onBeforeCompile = cutAt(built);
  const ship = new Group(), body = new Mesh(hull.geometry, paint);
  // Stern down and bow up, with her deck to whoever comes to look.
  body.rotation.x = Math.PI / 2;
  body.position.z = -girth.stern;
  body.customDepthMaterial = depth;
  body.castShadow = body.receiveShadow = true;
  body.name = 'Hull on the slip';
  ship.add(body);
  ship.position.set(0, y, foot);
  root.add(ship);
  // The keel stands from the first day, and frames go ahead of the plates.
  const spine = new Parts(), core = Math.max(1.2, Math.min(...girth.slices.slice(2, -3).map((s) => Math.min(s.side, s.deck, s.keel))) * 0.5);
  for (const sx of sides) for (const sy of sides) spine.beam([sx * core, sy * core, 1], [sx * core * 0.5, sy * core * 0.5, height * 0.93], 0.34, 0xb4574a);
  for (let z = 6; z < height * 0.92; z += 7) {
    const c = core * (1 - (0.5 * z) / height);
    for (const s of sides) spine.beam([-c, s * c, z], [c, s * c, z], 0.2, 0xb4574a), spine.beam([s * c, -c, z], [s * c, c, z], 0.2, 0xb4574a);
  }
  const keel = spine.build('Keel');
  ship.add(keel);
  // A frame is square with round corners, as the hull is.
  const frame = new TorusGeometry(1, 0.022, 4, 32), rim = frame.attributes.position;
  for (let i = 0; i < rim.count; i++) {
    const a = Math.atan2(rim.getY(i), rim.getX(i)), k = (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** -0.25;
    rim.setXY(i, rim.getX(i) * k, rim.getY(i) * k);
  }
  frame.computeVertexNormals();
  const ribs = new InstancedMesh(frame, new MeshStandardMaterial({ color: 0xa8665a, metalness: 0.3, roughness: 0.6 }), girth.slices.length);
  ribs.name = 'Frames';
  ribs.castShadow = true;
  ribs.frustumCulled = false;
  ship.add(ribs);
  const m = new Matrix4(), none = new Quaternion(), v = new Vector3(), size = new Vector3();

  // ── The stage that goes up with the work ──
  const stage = new Group(), wideStage = Math.min(girth.side, 34) + 4.5, fore = Math.min(girth.deck, 44) + 4, aft = girth.keel + 2.4;
  {
    const p = new Parts(), spark = new Parts(), yard = new Yard(), flat = new Matrix4();
    for (const z of [0, 2.6]) {
      for (const s of sides) p.beam([s * wideStage, -fore, z], [s * wideStage, aft + 4, z], 0.34, yellow);
      for (const at of [-fore, aft]) p.beam([-wideStage, at, z], [wideStage, at, z], 0.34, yellow);
    }
    for (const s of sides) {
      p.box(s * (wideStage - 1), (aft - fore) / 2, -0.2, 2, aft + fore, 0.24, 0x8a6b44);
      for (let i = 0; i <= 6; i++) p.beam([s * wideStage, -fore + ((aft + fore) * i) / 6, 0], [s * wideStage, -fore + ((aft + fore) * (i + 0.5)) / 6, 2.6], 0.12, steel);
      for (const at of [-fore + 1, (aft - fore) / 2, aft - 1]) {
        p.box(s * (wideStage - 0.4), at, 3.6, 1.6, 1.7, 1.3, slate);
        p.box(s * (wideStage - 1.3), at, 3.5, 0.2, 1.4, 1, 0xfff8e2, 0, true);
      }
      // A cabin on rails at each side, with an arm that reaches in.
      p.box(s * (wideStage - 1.4), -fore * 0.35, 1.8, 2.4, 3.4, 2.8, pale);
      p.box(s * (wideStage - 2.7), -fore * 0.35, 2.1, 0.1, 2.6, 1.3, amber, 0, true);
      p.beam([s * (wideStage - 2.6), -fore * 0.35, 1.2], [s * wideStage * 0.55, -fore * 0.3, 3], 0.26, yellow);
      spark.sphere(s * wideStage * 0.52, -fore * 0.3, 2.6, 0.9, 0.9, 0.9, 0xe4f8ff, true);
      spark.sphere(s * wideStage * 0.3, -fore * 0.6, -1, 0.8, 0.8, 0.8, 0xe4f8ff, true);
    }
    spark.sphere(0, -fore * 0.75, 1, 0.9, 0.9, 0.9, 0xe4f8ff, true);
    p.box(0, -fore + 1, -0.2, 2 * wideStage, 2, 0.24, 0x8a6b44);
    yard.add(p.build('Stage'), flat);
    // Every torch has a turn of its own.
    for (const [i, part] of [spark.build('Torches')].entries()) yard.add(part, flat, { beat: beats.spark + 0.2 + i * 0.3 });
    stage.add(...yard.build('Stage', skin, lamps));
    stage.position.y = y;
    root.add(stage);
  }
  let still: Mesh[] = [], key = '', framed = -1;

  /** What does not move: the floor with its struts, the hall, the mast and its arms, and the name over the door. */
  function bake(open: number, lit: boolean, name: string, leaves = false) {
    for (const mesh of still) mesh.removeFromParent(), mesh.geometry.dispose();
    const p = new Parts(), tips = new Parts(), flat = new Matrix4(), mid = (front + back) / 2, tall = height + 16;
    p.box(0, mid, floor - 0.7, 2 * wide, back - front, 1.6, slate);
    p.box(0, mid, floor + 0.16, 2 * wide - 2, back - front - 2, 0.12, 0x2a333c);
    for (const s of sides) p.box(s * (wide - 0.3), mid, floor + 0.3, 0.3, back - front, 0.3, yellow);
    for (let i = 0; i <= 8; i++) for (const s of sides) if (lit) p.box(s * (wide - 0.8), front + ((back - front) * i) / 8, floor + 0.34, 0.5, 0.9, 0.26, lamp, 0, true);
    // Struts from every corner to the rock, wherever that is.
    for (const sx of [-1, 0, 1])
      for (const at of [front + 1, mid, back - 1]) {
        const from: XYZ = [sx * (wide - 2), at, floor - 1.4], g = groundAt(form, [from[0] * 0.8, from[1] * 0.9, from[2] - 6]);
        p.beam(from, [g[0] * 0.96, g[1] * 0.96, g[2] * 0.96], 0.8, hullTone);
        p.sphere(...from, 1.3, 1.3, 1.3, slate);
      }
    // The way over from the rig.
    for (const s of sides) {
      p.beam([s * 1.6, PAD - 9, form.top + 1], [s * 1.6, front + 1, floor + 0.6], 0.24, steel);
      p.beam([s * 1.6, PAD - 9, form.top + 2.6], [s * 1.6, front + 1, floor + 2.2], 0.12, yellow);
    }
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      p.box(0, PAD - 9 + (front + 10 - PAD) * t, form.top + 0.9 + (floor - form.top - 0.4) * t, 3.4, 1.2, 0.2, slate);
      if (lit) p.box(1.6, PAD - 9 + (front + 10 - PAD) * t, form.top + 2.8 + (floor - form.top - 0.4) * t, 0.3, 0.5, 0.3, lamp, 0, true);
    }
    // The hall: walls on three sides of the stern, and a lit floor one can see into.
    const low = 20 * Math.min(1, open * 2);
    for (const s of sides) {
      p.box(s * (wide - 1.4), mid + 2, floor + low / 2, 1.4, back - front - 8, low, pale);
      for (let i = 0; i < 6; i++) p.box(s * (wide - 0.5), front + 8 + ((back - front - 14) * i) / 5, floor + low / 2, 0.5, 0.9, low, hullTone);
      if (lit) for (let i = 0; i < 5; i++) for (const z of [0.38, 0.72]) p.box(s * (wide - 0.66), front + 11 + ((back - front - 20) * i) / 4, floor + low * z, 0.16, 3.2, 1.5, [0xffd39a, 0xe3a566, 0x6a5030, 0xffe3bd, 0xf0b87a][(i + Math.round(z * 9)) % 5], 0, true);
      p.box(s * (wide - 1.4), mid + 2, floor + low + 0.4, 2, back - front - 7, 0.8, yellow);
      if (lit) p.box(s * (wide - 2.2), mid, floor + low - 2, 0.16, back - front - 12, 0.7, 0xffe3bd, 0, true);
      // Leaves of the door, run to the sides.
      p.box(s * (wide - 5), front + 2.4, floor + low / 2, 7.4, 0.9, low, hullTone);
      for (let i = 0; i < 6; i++) p.box(s * (wide - 1.9), front + 1.86, floor + 1.6 + (i * (low - 2)) / 6, 1, 0.1, (low - 2) / 12, i % 2 ? yellow : dark);
    }
    p.box(0, back - 1.6, floor + low / 2, 2 * wide - 2, 1.4, low, pale);
    if (lit) p.box(0, back - 2.5, floor + low * 0.4, 2 * wide - 8, 0.14, low * 0.5, 0x7a5322, 0, true);
    // The mast behind her, with an arm to her every thirty metres.
    const post: [number, number][] = [[-6, back - 7], [6, back - 7], [-6, back], [6, back]], top = tall * open;
    for (const [px, py] of post) p.beam([px, py, floor], [px, py, floor + top], 0.55, pale);
    for (let z = 0, i = 0; z < top - 9; z += 9, i++) {
      for (const py of [back - 7, back]) p.beam([-6, py, floor + z], [6, py, floor + z], 0.24, steel), p.beam([i % 2 ? -6 : 6, py, floor + z], [i % 2 ? 6 : -6, py, floor + z + 9], 0.2, steel);
      for (const px of [-6, 6]) p.beam([px, back - 7, floor + z], [px, back, floor + z + 9], 0.2, steel);
      if (lit && i % 2) for (const px of [-6.6, 6.6]) p.box(px, back - 7, floor + z, 0.5, 0.5, 0.9, i % 4 === 1 ? lamp : amber, 0, true);
    }
    for (const slice of girth.slices) {
      const z = foot + slice.at - girth.stern;
      if (Math.round((slice.at - girth.stern) / STEP) % 4 !== 3 || z > floor + top) continue;
      // The arms let go of her before she leaves.
      for (const s of sides) p.beam([s * 3.4, back - 6, z], leaves ? [s * 4.4, back - 9.5, z + 3] : [s * 1.6, y + Math.max(1, slice.keel * 0.9), z], 0.5, yellow);
      p.box(0, back - 9, z - 0.9, 8, 4, 0.4, slate);
    }
    if (open >= 1) {
      p.beam([0, back - 3.5, floor + top], [0, back - 3.5, floor + top + 9], 0.3, steel);
      // The crane over her bow. It is out of the way when she goes up.
      const reach = y - 6 - (back - 3.5), [tx, ty] = leaves ? [-reach, back - 3.5] : [0, y - 6];
      p.beam([0, back + (leaves ? -3.5 : 5), floor + top + 1], [tx, ty, floor + top + 1], 0.7, yellow);
      p.beam([0, back - 3.5, floor + top + 8], [tx * 0.95, ty + (leaves ? 0 : 1), floor + top + 1.4], 0.12, steel);
      if (lit) for (const [px, py, pz] of [[0, back - 3.5, top + 9.5], [6, back, top + 0.6], [-6, back, top + 0.6], [tx, ty, top + 1]]) tips.sphere(px, py, floor + pz, 0.9, 0.9, 0.9, red, true);
    }
    // Her name over the door, from the day the keel is down.
    if (name && lit) {
      const { bars, wide: cells } = nameBars(name, 16), cell = Math.min(0.9, (2 * wide - 6) / Math.max(1, cells));
      p.box(0, front + 2.2, floor + low + 1.2 + 3.2 * cell, cells * cell + 3, 0.5, 6.6 * cell, dark);
      p.beam([-wide + 1.5, front + 2.6, floor + low + 0.6], [wide - 1.5, front + 2.6, floor + low + 0.6], 0.6, yellow);
      for (const [bx, by, bw, bh] of bars) p.box(bx * cell, front + 1.86, floor + low + 1.2 + (3.2 + by) * cell, bw * cell * 0.94, 0.14, bh * cell * 0.94, gold, 0, true);
    }
    const yard = new Yard();
    yard.add(p.build('Slip'), flat);
    yard.add(tips.build('Slip tips'), flat, { beat: beats.beacon + 0.6 });
    still = yard.build('Slip', skin, lamps);
    root.add(...still);
  }
  // ── Her first burn ──
  let fire: InstancedMesh | undefined, bells: ReturnType<typeof bellsOf> = [];
  function burn(strength: number) {
    if (!strength && !fire) return;
    if (!fire) {
      bells = bellsOf(hull.geometry);
      fire = new InstancedMesh(flameCone(), flameMaterial(), Math.max(1, bells.length));
      fire.name = 'Flames of the new hull';
      fire.frustumCulled = false;
      body.add(fire);
    }
    fire.visible = strength > 0;
    fire.count = bells.length;
    bells.forEach(([x, y, z, r], i) => fire!.setMatrixAt(i, m.compose(v.set(x, y, z), aftward, size.set(Math.max(r * 9, height * 0.6) * strength, r * 0.9, r * 0.9))));
    fire.instanceMatrix.needsUpdate = true;
  }
  return {
    root, ship, place, kind,
    get solid(): Mesh[] { return [...still.slice(0, 1), body]; },
    /** `open` is how much of the slip is cut, and `share` how much of her is built: nothing when none is on it. `gone` lifts her out of it, in metres, and `burns` is how bright her engine is. */
    set(open: number, runs: boolean, on: { name: string; share: number } | undefined, gone = -1, burns = 0) {
      const now = Math.floor(open * 8) / 8, leaves = gone >= 0, next = [now, runs, on?.name, leaves].join();
      if (next !== key) {
        key = next;
        bake(Math.max(0.12, now), runs && open >= 1, on?.name ?? '', leaves);
      }
      ship.visible = !!on;
      const share = on?.share ?? 0, whole = share >= 1, z = (girth.bow - girth.stern) * share;
      ship.position.z = foot + Math.max(0, gone);
      burn(burns);
      // The first plates are on by the evening of the first day.
      built.value = whole ? 1e6 : girth.stern + 6 + z * 0.98;
      keel.visible = ribs.visible = !whole;
      stage.visible = !!on && !leaves;
      stage.position.z = foot + Math.min(height - 4, whole ? height * 0.5 : z + 3);
      if (whole || framed === Math.round(z)) return;
      framed = Math.round(z);
      girth.slices.forEach((slice, i) => {
        const up = slice.at - girth.stern, seen = up > z - 10 && up < z + 42;
        const sideways = Math.min(slice.side, 28) * 0.94, high = ((slice.deck + slice.keel) / 2) * 0.94;
        ribs.setMatrixAt(i, m.compose(v.set(0, (slice.keel - slice.deck) / 2, up), none, seen ? size.set(Math.max(1, sideways), Math.max(1, Math.min(high, 30)), 30) : size.set(0, 0, 0)));
      });
      ribs.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const mesh of still) mesh.geometry.dispose();
      for (const mesh of [...stage.children, ...keel.children] as Mesh[]) mesh.geometry.dispose();
      for (const mesh of keel.children as Mesh[]) (mesh.material as MeshStandardMaterial).dispose();
      ribs.geometry.dispose();
      (ribs.material as MeshStandardMaterial).dispose();
      ribs.dispose();
      paint.dispose();
      depth.dispose();
      root.removeFromParent();
      fire?.geometry.dispose();
      (fire?.material as ShaderMaterial | undefined)?.dispose();
      fire?.dispose();
      if (!--hull.users) hull.geometry.dispose(), hulls.delete(kind);
    },
  };
}
export type Slip = ReturnType<typeof makeSlip>;
