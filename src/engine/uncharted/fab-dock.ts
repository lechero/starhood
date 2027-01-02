import { Group, Matrix4, Mesh, type MeshBasicMaterial, type MeshStandardMaterial } from 'three';
import type { PieceId } from '~/lib/uncharted/fab-types';
import type { BaseLook } from '~/lib/uncharted/rock-site';
import { Parts, sides, type XYZ } from '../outposts/parts';
import { Yard } from './base-works';
import { layerPaint, shapeOf, welded } from './fab-shapes';
import { beats } from './live-lamps';
import { amber, cold, dark, hull, lamp, mint, pale, post, red, slate, steel, white, yellow } from './works-kit';

// The cradle beside the rig, where a base makes something for somebody else: a
// bed under a gantry that lays the piece down layer by layer, and an arm that
// takes small parts off a second bed and packs them in the pod it leaves in.
// It stands on the free side of the pad, between the pods in store and the house
// with the machines. The shaft and the place of the Wren are on the other side.

/** Where its floor is, from the middle of the pad. */
export const DOCK_AT: XYZ = [-17, -1.5, 2.6];
export const DOCK = { x: 6.5, y: 6.3, high: 10.6 };
export const BED: XYZ = [-2.3, 0.4, 0.5], TABLE: XYZ = [4.6, -4.2, 1.5], POD: XYZ = [4.7, 3.1, 0.3], ARM: XYZ = [4.6, -0.7, 0.3];
/** From where one looks at it: over the stored pods, with the rig behind. */
export const cradleShot = { az: -0.5, polar: 1.16, range: 40 };
/** Seconds the arm takes for one part: turn to it, lift, turn back, let go. */
const TURN = 11;
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const wave = (t: number) => Math.abs(((t % 2) + 2) % 2 - 1);

export type OrderLook = NonNullable<BaseLook['order']>;

/** What stands still: the floor, the gantry's posts, the pod, and the crates of what is not laid down yet. */
function still(crates: number, works: boolean, lit: boolean) {
  const p = new Parts(), spark = new Parts(), beacon = new Parts(), { x, y } = DOCK, top = DOCK.high;
  p.box(0, 0, -0.1, 2 * x, 2 * y, 0.5, slate);
  p.box(0, 0, 0.18, 2 * x - 0.7, 2 * y - 0.7, 0.08, 0x2a333c);
  for (const s of sides) {
    p.box(s * x, 0, 0.1, 0.2, 2 * y, 0.3, yellow);
    p.box(0, s * y, 0.1, 2 * x, 0.2, 0.3, yellow);
    for (const t of sides) { p.beam([s * (x - 1), t * (y - 1), -0.3], [s * (x - 0.4), t * (y - 0.4), -4.2], 0.34, steel); p.disc(s * (x - 0.4), t * (y - 0.4), -2.5, 1, 0.5, slate); }
    p.beam([x, s * 0.9, -0.1], [x + 3, s * 0.9, -0.1], 0.2, yellow);
  }
  // The way over from the floor of the rig.
  p.box(x + 1.5, 0, 0, 3.2, 1.8, 0.16, steel);
  // The bed, with a line of light round it, and the four posts of the gantry.
  p.box(BED[0], BED[1], 0.34, 7.4, 7.4, 0.3, hull);
  for (const s of sides) if (lit) { p.box(BED[0] + s * 3.72, BED[1], 0.44, 0.1, 7.2, 0.14, works ? amber : cold, 0, true); p.box(BED[0], BED[1] + s * 3.72, 0.44, 7.2, 0.1, 0.14, works ? amber : cold, 0, true); }
  for (const s of sides) {
    for (const t of sides) {
      p.beam([BED[0] + s * 4, BED[1] + t * 4.4, 0.1], [BED[0] + s * 4, BED[1] + t * 4.4, top], 0.2, pale);
      if (lit) p.box(BED[0] + s * 4, BED[1] + t * 4.4, top + 0.24, 0.5, 0.5, 0.4, lamp, 0, true);
    }
    p.beam([BED[0] + s * 4, BED[1] - 4.4, top - 0.2], [BED[0] + s * 4, BED[1] + 4.4, top - 0.2], 0.16, yellow);
    p.beam([BED[0] - 4, BED[1] + s * 4.4, top - 0.2], [BED[0] + 4, BED[1] + s * 4.4, top - 0.2], 0.16, yellow);
  }
  if (lit) beacon.sphere(BED[0] + 4, BED[1] + 4.4, top + 0.8, 0.26, 0.26, 0.26, red, true);
  // A small bed for small parts.
  p.box(TABLE[0], TABLE[1], 0.8, 2.6, 2.4, 1.3, hull);
  p.box(TABLE[0], TABLE[1], 1.46, 2.8, 2.6, 0.1, slate);
  if (lit) p.box(TABLE[0], TABLE[1] - 1.24, 1, 1.8, 0.08, 0.3, works ? mint : amber, 0, true);
  // The pod, with its lid up.
  const [px, py] = POD;
  p.box(px, py, 0.4, 3, 4.2, 0.24, slate);
  for (const s of sides) { p.box(px + s * 1.5, py, 1.3, 0.16, 4.2, 1.9, white); p.box(px, py + s * 2.1, 1.3, 3, 0.16, 1.9, white); p.box(px + s * 1.52, py, 1.3, 0.2, 4.3, 0.3, yellow); }
  p.box(px + 1.7, py, 3.3, 0.16, 4.2, 2, pale);
  // What the piece is still made of, in crates along the back.
  for (let i = 0; i < crates; i++) {
    const cx = -5.3 + (i % 5) * 1.5, cz = 0.85 + Math.floor(i / 5) * 1.24;
    p.box(cx, y - 1, cz, 1.3, 1.5, 1.14, [0x8f6b3a, steel, 0x4f7f73][i % 3]);
    p.box(cx, y - 1, cz, 1.36, 0.24, 1.18, dark);
  }
  p.disc(ARM[0], ARM[1], 0.5, 0.9, 0.7, slate);
  post(p, x - 0.5, -y + 0.6, 3.6, 0);
  if (works) spark.sphere(TABLE[0], TABLE[1], 1.9, 0.24, 0.24, 0.24, 0xe4f8ff, true);
  return { p, spark, beacon };
}

export function makeDock(top: number, skin: MeshStandardMaterial, lamps: MeshBasicMaterial) {
  const root = new Group(), { paint, built, heat } = layerPaint();
  root.name = 'Cradle';
  root.position.set(DOCK_AT[0], DOCK_AT[1], top + DOCK_AT[2]);
  const mover = (draw: (p: Parts) => void, name: string) => {
    const p = new Parts();
    draw(p);
    const mesh = new Mesh(welded(p), paint2);
    mesh.name = name;
    mesh.castShadow = true;
    root.add(mesh);
    return mesh;
  };
  // What moves is never cut, and its own lamps shine.
  const whole = layerPaint(), paint2 = whole.paint;
  whole.heat.value = 0;
  const beam = mover((p) => {
    for (const s of sides) { p.box(s * 4, 0, 0, 0.9, 1, 0.9, slate); p.beam([-4, s * 0.3, 0], [4, s * 0.3, 0], 0.13, yellow); }
    for (const s of sides) p.beam([s * 4, 0, 0.3], [s * 4, 0, 1.1], 0.1, steel);
  }, 'Gantry beam');
  const head = mover((p) => {
    p.box(0, 0, 0.1, 1.1, 1.4, 0.8, white);
    p.box(0, -0.72, 0.2, 0.6, 0.08, 0.3, 0x8fe3ff, 0, true);
    p.disc(0, 0, -0.6, 0.34, 0.7, steel);
    p.disc(0, 0, -1, 0.16, 0.34, 0xffd08a, true);
  }, 'Head');
  const arm = mover((p) => {
    p.disc(0, 0, 0.8, 0.62, 1, yellow);
    p.beam([0, 0, 1.2], [0, -1.5, 3.4], 0.3, yellow);
    p.sphere(0, -1.5, 3.4, 0.46, 0.46, 0.46, slate);
    p.beam([0, -1.5, 3.4], [0, -3.5, 3], 0.22, pale);
    p.disc(0, -3.5, 2.72, 0.34, 0.4, slate);
  }, 'Arm');
  arm.position.set(...ARM);
  const load = mover((p) => { p.box(0, 0, 0, 0.9, 0.9, 0.34, steel); p.disc(0, 0, 0.3, 0.34, 0.5, 0xb8683c); }, 'A part');

  let fixed: Mesh[] = [], key = '', piece: Mesh | undefined, kind: PieceId | undefined, height = 1, laid: number | undefined;
  function drop() {
    for (const mesh of fixed) { mesh.removeFromParent(); mesh.geometry.dispose(); }
    fixed = [];
  }
  return {
    root,
    get solid(): Mesh[] { return fixed.slice(0, 1); },
    /** What lies on it. Drawn again only when a crate more is gone. */
    set(look: OrderLook) {
      laid = look.laid;
      if (kind !== look.piece) {
        kind = look.piece;
        piece?.geometry.dispose();
        piece?.removeFromParent();
        const shape = shapeOf(kind);
        height = shape.height;
        piece = new Mesh(shape.geometry, paint);
        piece.name = 'On the cradle';
        piece.position.set(...BED);
        piece.castShadow = piece.receiveShadow = true;
        root.add(piece);
      }
      const works = laid !== undefined && look.runs, crates = Math.ceil(7 * (laid === undefined ? look.kit : 1 - laid)), next = [crates, works].join();
      piece!.visible = laid !== undefined;
      built.value = laid === undefined ? 0 : laid >= 1 ? 1e6 : 0.35 + (height - 0.35) * laid;
      heat.value = works ? 1 : 0;
      if (next === key) return false;
      key = next;
      drop();
      const yard = new Yard(), flat = new Matrix4(), { p, spark, beacon } = still(crates, works, true);
      yard.add(p.build('Cradle'), flat);
      yard.add(spark.build('Cradle sparks'), flat, { beat: beats.spark + 0.4 });
      yard.add(beacon.build('Cradle light'), flat, { beat: beats.beacon + 0.3 });
      fixed = yard.build('Cradle', skin, lamps);
      root.add(...fixed);
      return true;
    },
    /** `seconds` stands still for who wants no movement. */
    turn(seconds: number) {
      const works = laid !== undefined && heat.value > 0, z = BED[2] + Math.min(height, laid === undefined ? height : 0.35 + (height - 0.35) * laid);
      // Between two orders the gantry waits at the top. At work it goes over every line of the layer.
      const along = works ? 2.9 * (2 * wave(seconds * 0.05) - 1) : 3.9, over = works ? 2.9 * (2 * wave(seconds * 0.42) - 1) : -2.6, up = works ? z + 1.2 : DOCK.high - 1.2;
      beam.position.set(BED[0], BED[1] + along, up);
      head.position.set(BED[0] + over, BED[1] + along, up);
      // The arm: over the small bed, down, up with a part, round to the pod, and back with nothing.
      const t = works ? (seconds / TURN) % 1 : 0, out = ease((t - 0.3) / 0.25) - ease((t - 0.72) / 0.25);
      arm.rotation.z = Math.PI * out;
      arm.position.z = ARM[2] - 0.55 * (Math.exp(-(((t - 0.16) / 0.07) ** 2)) + Math.exp(-(((t - 0.63) / 0.05) ** 2)));
      const held = t > 0.16 && t < 0.63, a = arm.rotation.z;
      load.visible = works && t < 0.63;
      if (held) load.position.set(ARM[0] + 3.5 * Math.sin(a), ARM[1] - 3.5 * Math.cos(a), arm.position.z + 2.3);
      else load.position.set(TABLE[0], TABLE[1], TABLE[2] + 0.2);
      // It grows on its bed before the arm comes for it again.
      load.scale.setScalar(held ? 1 : Math.max(0.05, ease(t / 0.12)));
    },
    dispose() {
      drop();
      for (const mesh of [beam, head, arm, load, ...(piece ? [piece] : [])]) mesh.geometry.dispose();
      paint.dispose();
      paint2.dispose();
      root.removeFromParent();
    },
  };
}
export type Dock = ReturnType<typeof makeDock>;
