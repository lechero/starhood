import {
  Box3,
  ConstantAlphaFactor,
  CustomBlending,
  Group,
  Mesh,
  OneMinusConstantAlphaFactor,
  Vector3,
  type Material,
  type Object3D,
  type PerspectiveCamera,
  type Texture,
} from 'three';
import { HullBuilder, auroraMaterial } from './aurora/mesh';
import { TAU } from '../lib/astro/constants';
import type { MarkerFrame } from './admiral-fleet';
import { MARKED_RING, type localFrame } from './ship-local';
import { isCanon, unitOf, type Capital, type Hull } from './capitals';
import { canonFleet, type Station } from './canon-fleet';
import { isJungShip, jungFleet } from './jung-fleet';
import { makeCapital } from './capital-model';
import { merchantGeometry } from './uncharted/merchant-ships';
import { karuzaraRock, stoneMaterial } from './karuzara-rock';

// One diamond section of a hull symbol, from the beam, crown and keel there.
const ring = ([half, crown, keel]: Station, i: number) => {
  const x = 20 - i * 4;
  return [
    [x, -half * 0.04, 0],
    [x, 0, crown * 0.04],
    [x, half * 0.04, 0],
    [x, 0, keel * 0.04],
  ] as [number, number, number][];
};

// The orbital chart exaggerates the ships to a few dozen pixels. A symbol keeps
// the hull silhouette but drops the individual windows, gun barrels and rails.
// It stands in for a marker too small to show more, and until her model is built.
function symbol(hull: Hull) {
  const b = new HullBuilder();
  if (hull === 'karuzara') {
    b.lathe(
      0,
      0,
      0,
      [
        [10, -8],
        [17, -3],
        [20, 3],
        [15, 9],
        [7, 11],
        [0, 11],
      ],
      0x947c69,
      0,
      'z',
      9,
    );
    b.box(0, -14, 8, 18, 6, 6, 0x29354a);
    for (const s of [-1, 1]) b.box(s * 6, -15, 11, 5, 3, 2, 0xffac49, 2);
  } else if (hull === 'vigil' || hull === 'wayfarer') {
    const color = hull === 'vigil' ? 0x55ffc5 : 0xff9f42;
    b.box(0, 0, 0, 38, 7, 5, 0xd1ecff);
    for (const s of [-1, 1]) {
      b.box(-14, 5 * s, 0, 11, 6, 4, color);
      b.box(-20, 5 * s, 0, 2, 5, 5, 0x70edff, 2);
      if (hull === 'wayfarer') for (const x of [-4, 3, 10]) b.box(x, s * 6, 1, 6, 5, 5, color);
      else if (s === 1) b.box(0, 0, 5, 4, 22, 4, color, 1);
    }
  } else if (hull === 'simurgh') {
    // Her lane down the middle, and a wing of five broad feathers on each side.
    b.box(0, 0, 0, 40, 3.6, 1.8, 0xe6eef9);
    b.box(0, 0, 1, 39, 1.9, 0.3, 0x2b3a52);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) b.box(-6.2 - i * 1.5, s * (2.8 + i * 1.35), 0.2 + i * 0.16, 22 - i * 2.9, 1.25, 1, i % 2 ? 0xb9c6d8 : 0xe6eef9);
      for (let i = 0; i < 5; i++) b.box(5 - i * 2.95, s * (2.8 + i * 1.35), 0.2 + i * 0.16, 1, 0.9, 0.8, 0x79edff, 1.6);
      b.box(-19.3, s * 4.4, 0.2, 1, 3, 1, 0x68eaff, 2);
    }
    b.box(0.2, -1.8, 1.7, 2.4, 0.9, 1.6, 0xffd7a1, 0.6);
  } else if (isCanon(hull)) {
    // Trace the measured outline at every fourth station.
    const { stations } = canonFleet[hull];
    const rings = stations.filter((_, i) => i % 4 === 0).map(ring);
    b.loft(rings, hull === 'intrepid' ? 0xb9c3d3 : 0xe6eef9);
    if (hull === 'cruiser') for (const x of [5, -12]) b.box(x, 0, 0, x > 0 ? 5 : 3, 13.6, 5.4, 0x2c5cc4, 0.5);
    if (hull === 'avendahl') for (const x of [13.8, -16.3]) b.box(x, 0, 0, x > 0 ? 7.4 : 2.6, 14, 4.6, 0x2c5cc4, 0.5);
    // Blue faces on the four gun wings.
    if (hull === 'battleship')
      for (const x of [11.7, -15.1]) for (const s of [-1, 1]) b.box(x, s * 7.6, 0, 7.4, 1.8, 2.6, 0x2c5cc4, 0.5);
    if (hull === 'scout') for (const x of [-3, -7.4, -11.8, -16]) b.box(x, 0, 5.4, 3, 3, 1, 0x79edff, 1);
    for (const s of [-1, 1]) b.box(-20, s * 3, 0.6, 1.6, 3.6, 2.6, 0x68eaff, 2);
  } else if (isJungShip(hull)) {
    // Gunmetal with a crimson band and orange drives.
    const { outline, hoop } = jungFleet[hull];
    b.loft(outline.map(ring), 0x9aa0a8);
    if (hoop) {
      // An open octagon round the hull, outer face first.
      const x = 20 - hoop[0] * 0.04;
      const octagon = (at: number, r: number) =>
        Array.from({ length: 9 }, (_, i): [number, number, number] => {
          const a = ((i + 0.5) * Math.PI) / 4;
          return [at, r * 0.04 * Math.cos(a), r * 0.04 * Math.sin(a)];
        });
      const [outer, inner] = [hoop[1], hoop[1] * 0.8];
      b.patch(
        [
          octagon(x + 0.7, outer),
          octagon(x - 0.7, outer),
          octagon(x - 0.7, inner),
          octagon(x + 0.7, inner),
          octagon(x + 0.7, outer),
        ],
        0x9aa0a8,
      );
    }
    const [half, crown] = outline[6];
    b.box(-4, 0, crown * 0.02, 3, half * 0.084, crown * 0.044, 0xb83a22, 0.5);
    for (const s of [-1, 1]) b.box(-20, s * 3, 0.6, 1.6, 3.6, 2.6, 0xff6a2a, 2);
  } else {
    b.lathe(
      0,
      0,
      0,
      [
        [10, 0],
        [10, 2],
        [6, 4],
        [0, 4],
      ],
      0xce4b3b,
    );
    b.lathe(
      0,
      0,
      5,
      [
        [5, -2],
        [3, 1],
        [0, 1],
      ],
      0xff8b46,
      2,
    );
    for (let i = 0; i < 8; i++) {
      const a = (TAU * i) / 8;
      const radial = (r: number, w: number, z: number): [number, number, number] => [
        r * Math.cos(a) - w * Math.sin(a),
        r * Math.sin(a) + w * Math.cos(a),
        z,
      ];
      b.quad(radial(7, -2, 2), radial(7, 2, 2), radial(19, 5, 1), radial(19, -5, 1), 0xd6adb0, 0.35);
      b.quad(radial(10, -1, 3), radial(10, 1, 3), radial(20, 1, 2), radial(20, -1, 2), 0xff6324, 1.5);
    }
  }
  return b.geometry();
}
// A marker this many pixels long has room for the hull's own model.
export const DETAIL_PX = 24;
// What the models on one chart may cost together, in triangles. The largest
// markers are served first, so a crowded ring on a phone keeps symbols for
// the rest and a close-up shows every hull in full.
export const DETAIL_BUDGET = { fine: 1_200_000, coarse: 320_000 };
// The cost of a model nobody has built and counted yet.
const ESTIMATE = 60_000;

// How much of a hull behind the world is still drawn. The world shows through the rest.
export const GHOST = 0.34;

type Marked = { ship: Capital; size: number };
type Drawn = Object3D & { material?: Material | Material[] };

// Let a marker be drawn thin. A solid skin blends by a constant of the draw,
// so no shader of any hull has to know of it and one material serves hulls of
// different weights in a frame. A glow that already blends fades by its opacity.
function thinned(root: Object3D, weight: () => number) {
  root.traverse((node: Drawn) => {
    if (!node.material) return;
    for (const material of [node.material].flat()) {
      if (material.userData.solid !== undefined) continue;
      material.userData.solid = !material.transparent;
      if (material.transparent) continue;
      material.transparent = true;
      material.blending = CustomBlending;
      material.blendSrc = ConstantAlphaFactor;
      material.blendDst = OneMinusConstantAlphaFactor;
    }
    node.onBeforeRender = (_renderer, _scene, _camera, _geometry, material) => {
      const w = weight();
      const { userData: kept } = material;
      if (kept.solid) material.blendAlpha = w;
      else if (w < 1) {
        // Her own flicker goes on underneath: keep what it last set.
        if (kept.lit === undefined || material.opacity !== kept.dimmed) kept.lit = material.opacity;
        material.opacity = kept.dimmed = kept.lit * w;
      } else if (kept.lit !== undefined) {
        if (material.opacity === kept.dimmed) material.opacity = kept.lit;
        kept.lit = kept.dimmed = undefined;
      }
    };
  });
}

// Which ships get their own model this frame: those with room for it, the
// largest first and the lightest of equals, for as long as the budget lasts.
// Each is named by her unit, so two sisters of a class are told apart.
export function detailed(fleet: Marked[], visibility: number, budget: number, cost: (hull: Hull, ship: Capital) => number) {
  const chosen = new Set<string>();
  let spent = 0;
  const wanted = fleet
    .map((p) => ({ unit: unitOf(p.ship), px: p.size * visibility, cost: cost(p.ship.hull, p.ship) }))
    .filter((p) => p.px >= DETAIL_PX)
    .sort((a, b) => b.px - a.px || a.cost - b.cost);
  for (const p of wanted) {
    if (spent + p.cost > budget) continue;
    spent += p.cost;
    chosen.add(p.unit);
  }
  return chosen;
}

// The asteroid base is drawn as her rock alone. Her slips, arrays and flight
// line are finer than a marker can show and cost as much as ten hulls.
function rock(): Pick<ReturnType<typeof makeCapital>, 'root' | 'update' | 'dispose'> {
  const { crown, keel, lip } = karuzaraRock();
  lip.dispose();
  const stone = stoneMaterial();
  const root = new Group();
  root.add(new Mesh(crown, stone), new Mesh(keel, stone));
  return {
    root,
    update: () => false,
    dispose() {
      root.removeFromParent();
      crown.dispose();
      keel.dispose();
      stone.dispose();
    },
  };
}

// The model of a hull, centred on a pivot and measured, so that one length
// of it fills her marker whatever she is built from.
function build(ship: Marked['ship'], dot: Texture) {
  const model = ship.hull === 'karuzara' ? rock() : makeCapital(ship, dot);
  model.update('Hull', 0, true);
  const pivot = new Group();
  pivot.add(model.root);
  pivot.updateMatrixWorld(true);
  // Measure the hull alone. A drive halo is light, not structure.
  const bounds = new Box3();
  const part = new Box3();
  let triangles = 0;
  model.root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const g = node.geometry;
    triangles += (g.index ? g.index.count : g.attributes.position.count) / 3;
    let seen = true;
    for (let up: Object3D | null = node; up; up = up.parent) seen &&= up.visible;
    if (!seen) return;
    if (!g.boundingBox) g.computeBoundingBox();
    bounds.union(part.copy(g.boundingBox!).applyMatrix4(node.matrixWorld));
  });
  const size = bounds.getSize(new Vector3());
  model.root.position.sub(bounds.getCenter(new Vector3()));
  return { model, pivot, triangles, length: Math.max(size.x, size.y, 1) };
}

// How much of each marker is drawn, read when it is.
const weightOf = (icon: Object3D) => (icon.userData.weight as number | undefined) ?? 1;

export function capitalMarkers(dot: Texture, budget = DETAIL_BUDGET.fine) {
  const root = new Group();
  const skin = auroraMaterial();
  // One symbol and one model a ship, by her unit: a sister flies her class
  // leader's hull, and both may be on one chart.
  const icons = new Map<string, Mesh>();
  const models = new Map<string, ReturnType<typeof build>>();
  // What a class costs to draw, once one of her has been built and counted.
  const counted = new Map<string, number>();
  return {
    root,
    // The ships drawn from their own models in the last frame, by unit.
    shown: new Set<string>(),
    // The hulls of the ring were drawn in the last frame, and can be pointed at.
    ringed: false,
    // Somebody still stands there as a symbol who should have her own model.
    waiting: false,
    update(
      local: ReturnType<typeof localFrame> | MarkerFrame | null,
      camera: PerspectiveCamera,
      focal: number,
      visibility: number,
      dt = 0,
      reduced = true,
      /** Leaves the symbols for now: a model takes longer to build than a picture may take. */
      held = false,
    ) {
      this.shown.clear();
      this.waiting = false;
      // The hulls of the ring are drawn while the ring is, and thin out with
      // it. A ship on a run in open space is drawn on any chart of her world.
      const blended = local && !('ring' in local);
      const ringed =
        !!local &&
        (blended
          ? local.resolved
          : visibility * local.resolve > 0 && (local.radius * local.ring.radius) / local.reach > MARKED_RING);
      this.ringed = ringed;
      const marked = !local
        ? []
        : blended
          ? local.fleet.map((p) => ({ p, px: p.size * visibility }))
          : [
              ...(ringed ? local.fleet.map((p) => ({ p, px: visibility * local.resolve * p.size })) : []),
              ...local.runs.map((p) => ({ p, px: visibility * p.ink * p.size })),
            ];
      root.visible = visibility > 0 && marked.length > 0;
      if (!root.visible || !local) return;
      for (const icon of icons.values()) icon.visible = false;
      for (const { pivot } of models.values()) pivot.visible = false;
      const full = detailed(
        marked.map(({ p, px }) => ({ ship: p.ship, size: px })),
        1,
        budget,
        (hull, ship) => counted.get(ship.merchant ?? hull) ?? ESTIMATE,
      );
      // One new model a frame, so a chart full of strangers opens without a stall.
      let building = !held;
      // Where the Admiral's ships cross, the nearer hull hides the other.
      const order = local.view?.follow?.admiral ? marked.toSorted((a, b) => a.p.depth - b.p.depth) : undefined;
      for (const mark of marked) {
        const { p, px } = mark;
        const { hull } = p.ship;
        const unit = unitOf(p.ship);
        if (px < 1) continue;
        let built = full.has(unit) ? models.get(unit) : undefined;
        if (!built && full.has(unit) && !building) this.waiting = true;
        if (!built && full.has(unit) && building) {
          building = false;
          const made = (built = build(p.ship, dot));
          thinned(made.pivot, () => weightOf(made.pivot));
          models.set(unit, made);
          counted.set(p.ship.merchant ?? hull, made.triangles);
          root.add(made.pivot);
        }
        if (built) {
          this.shown.add(unit);
          built.model.update('Hull', dt, reduced);
        } else if (!icons.has(unit)) {
          const icon = p.ship.merchant ? merchantGeometry(p.ship.merchant, true).scale(0.1, 0.1, 0.1) : symbol(hull);
          const mesh = new Mesh(icon, skin);
          thinned(mesh, () => weightOf(mesh));
          icons.set(unit, mesh);
          root.add(mesh);
        }
        const icon: Object3D = built?.pivot ?? icons.get(unit)!;
        icon.visible = true;
        // Behind the world she is a ghost: the world shows through her.
        icon.userData.weight = 1 - (1 - GHOST) * p.behind;
        const depth = 12 + (order ? order.indexOf(mark) * 0.35 : 0);
        icon.position
          .set((p.x - local.axis.x) / focal, (local.axis.y - p.y) / focal, -1)
          .applyQuaternion(camera.quaternion)
          .multiplyScalar(depth)
          .add(camera.position);
        icon.quaternion.copy(camera.quaternion);
        icon.rotateZ(p.bearing);
        icon.rotateX(0.25);
        icon.scale.setScalar((px * depth) / ((built?.length ?? 40) * focal));
      }
    },
    dispose() {
      for (const m of icons.values()) m.geometry.dispose();
      for (const { model, pivot } of models.values()) {
        model.dispose();
        pivot.removeFromParent();
      }
      skin.dispose();
    },
  };
}
