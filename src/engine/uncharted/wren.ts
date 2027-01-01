import { Group, Mesh, type BufferGeometry, type Material, type Object3D } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { registry } from '../../lib/flight/registry';
import { legSeconds } from '../../lib/flight/ship-freight';
import { wren as sheet } from '../../lib/uncharted/ship';
import { HullBuilder } from '../aurora/mesh';
import { block, body, spin } from '../aurora/surfaces';
import {
  amber,
  green,
  ice,
  lamp,
  navy,
  pearl,
  pit,
  plasma,
  red,
  shade,
  silver,
  slate,
  steel,
  white,
} from '../classes/kit';
import { magpieGrip, magpieMetresPerUnit, magpiePodMetres } from '../classes/magpie';
import { hullMaterial } from '../hull-material';
import { stock, taken } from '../shelf';
import { onCradlePath } from './cradles';

// The Wren, the Magpie's utility shuttle: 19 m of blunt two-seat cabin and
// open frame. Two clamps in the frame take a freight pod each, or one
// passenger cabin or a drill pack between them. Four small thrusters stand
// off on outriggers and she sits on skids. In plain metres: +X is the bow,
// +Y is port and +Z is up, about her own middle. She hangs in a cradle by
// four lifting lugs, which are her highest points.

export type WrenLoad = 'empty' | 'one' | 'two' | 'cabin' | 'drill';
export const wrenLoads: readonly WrenLoad[] = ['empty', 'one', 'two', 'cabin', 'drill'];
export const wrenMetres = 19;

/** What her card says: what she is, what she carries in each state, how long a leg takes and what a second one costs. */
export const wrenCard = {
  name: sheet.class,
  role: 'Utility shuttle',
  metres: wrenMetres,
  crew: 2,
  /** What her two clamps hold, by the state that shows it. */
  carries: {
    empty: 'Nothing on the clamps',
    one: '1 pod',
    two: `${sheet.pods} pods`,
    cabin: `${sheet.seats} passengers in a cabin module`,
    drill: 'A drill pack',
  } satisfies Record<WrenLoad, string>,
  pods: sheet.pods,
  seats: sheet.seats,
  /** Seconds for one leg between the ship and a station or a site, the same as a Petrel takes. */
  legSeconds,
  /** Hours for one run out and back as the game counts it. */
  runHours: sheet.runHours,
  /** What a yard asks for a second one, in credits. */
  price: sheet.price,
  /** The jobs of the dispatch board she can do. */
  jobs: ['fly', 'load', 'sell', 'stow', 'withdraw'],
} as const;

const glass = 0x1b5f80,
  teal = parseInt(registry.Magpie.paint.slice(1), 16);
const sides = [1, -1];
const [podLong, podWide, podHigh] = magpiePodMetres;
// The frame: four rails round the two bays, wide enough to pass a pod.
const railY = 1.95,
  railTop = 2,
  railLow = -1.75,
  frameAft = -8.2,
  frameFore = 2.9;
// The middle of each bay, forward then aft, and the height a load rides at.
const bayX = [0.15, -4.85],
  loadZ = 0.1;
// The four lifting lugs stand where the Magpie's cradle closes its clamps.
const lugs = magpieGrip;

// A straight member between two points, square in section.
export function rod(b: HullBuilder, a: Vec3, c: Vec3, r: number, paint: number) {
  const axis = [c[0] - a[0], c[1] - a[1], c[2] - a[2]],
    length = Math.hypot(...axis) || 1,
    [ax, ay, az] = axis.map((v) => v / length);
  // Across the member: level where it can be, so both sides come out alike.
  const flat = Math.hypot(ax, ay),
    u: Vec3 = flat > 1e-6 ? [ay / flat, -ax / flat, 0] : [1, 0, 0],
    v: Vec3 = [ay * u[2] - az * u[1], az * u[0] - ax * u[2], ax * u[1] - ay * u[0]];
  const ring = (p: Vec3) =>
    [
      [1, 1],
      [-1, 1],
      [-1, -1],
      [1, -1],
    ].map(([i, j]): Vec3 => [
      p[0] + (u[0] * i + v[0] * j) * r,
      p[1] + (u[1] * i + v[1] * j) * r,
      p[2] + (u[2] * i + v[2] * j) * r,
    ]);
  b.loft([ring(a), ring(c)], paint);
}

/** One of a shuttle's four thrusters: a pod with its jet aft, and a running light on the two by the cabin. */
export function thruster(b: HullBuilder, x: number, y: number, z: number) {
  spin(
    b,
    [x, y, z],
    [
      [0, 0.95],
      [0.3, 0.8],
      [0.46, 0.4],
      [0.46, 0.1],
      [0.46, -0.15],
      [0.4, -0.78],
      [0.5, -1.1],
    ],
    (k) => (k === 3 ? teal : k > 3 ? slate : pearl),
    { n: 8 },
  );
  spin(
    b,
    [x, y, z],
    [
      [0.5, -1.1],
      [0.34, -0.76],
      [0, -0.72],
    ],
    (k) => (k < 1 ? pit : plasma),
    { n: 8, glow: (k) => (k < 1 ? 0 : 1.7) },
  );
  if (x > 0) b.box(x + 0.3, y + Math.sign(y) * 0.48, z, 0.3, 0.1, 0.2, y > 0 ? red : green, 2.2);
}

function hull() {
  const b = new HullBuilder();

  // The cabin: blunt, white over a slate belly, with one band of teal and a
  // windscreen wrapped round the two seats.
  const seen = (x: number, rise: number) =>
    (x > 6.5 && x < 8.6 && rise > 0.5) || (x > 4.1 && x < 5.9 && rise > 0.56 && rise < 0.76);
  body(
    b,
    [
      [2.7, 1.5, 1.6, -1.2],
      [3.3, 1.75, 1.85, -1.35],
      [4.1, 1.75, 1.85, -1.35],
      [5.9, 1.75, 1.85, -1.35],
      [6.5, 1.75, 1.85, -1.35],
      [7.9, 1.6, 1.3, -1.3],
      [8.6, 1.38, 0.86, -1.18],
      [9, 1.2, 0.55, -1.05],
    ],
    (x, rise) =>
      x > 9 ? slate : seen(x, rise) ? glass : rise < 0.26 ? slate : rise > 0.38 && rise < 0.5 && x < 8.6 ? teal : white,
    {
      n: 16,
      crown: 4,
      belly: 3.6,
      step: 1.4,
      fore: 0.5,
      capAft: slate,
      glow: (x, rise) => (seen(x, rise) ? 0.42 : 0),
    },
  );
  // The post between the two panes, the headlamps and a white light on the roof.
  rod(b, [6.55, 0, 1.87], [8.62, 0, 0.9], 0.07, white);
  for (const side of sides) b.box(9.3, side * 0.62, -0.42, 0.2, 0.5, 0.3, lamp, 1.7);
  b.box(4.6, 0, 1.9, 0.4, 0.4, 0.14, ice, 1.5);
  b.box(2.72, 0, 0.3, 0.1, 1.5, 2, navy);

  // The frame: two rails above and two below, three hoops and a brace down
  // each side of the after bay.
  const long = frameFore - frameAft,
    mid = (frameFore + frameAft) / 2;
  for (const side of sides) {
    b.box(mid, side * railY, railTop, long, 0.2, 0.2, silver);
    b.box(mid, side * railY, railLow, long, 0.2, 0.2, silver);
    for (const x of [frameAft + 0.1, -2.35, frameFore - 0.15])
      rod(b, [x, side * railY, railLow], [x, side * railY, railTop], 0.09, silver);
    rod(b, [frameAft + 0.1, side * railY, railLow], [-7.2, side * railY, -0.1], 0.06, steel);
    rod(b, [frameAft + 0.1, side * railY, railTop], [-7.2, side * railY, 0.3], 0.06, steel);
  }
  for (const x of [frameAft + 0.1, -2.35]) {
    b.box(x, 0, railTop, 0.2, 2 * railY, 0.2, silver);
    b.box(x, 0, railLow, 0.2, 2 * railY, 0.2, silver);
  }
  // The after end: a slate tank on two bearers between the rails, and a lamp on the beam over it.
  block(b, frameAft + 0.75, 0, -0.9, 1, 2.6, 1.3, slate, { n: 8 });
  for (const z of [-1.3, -0.5]) b.box(frameAft + 0.5, 0, z, 0.24, 2 * railY, 0.16, steel);
  for (const side of sides) b.box(frameAft + 0.3, side * railY, -0.9, 0.6, 0.18, 1, steel);
  b.box(frameAft - 0.02, 0, railTop, 0.1, 0.8, 0.16, amber, 1.3);

  // The pod clamps, one over each bay: a yoke across the rails and a jaw
  // down each side.
  for (const x of bayX) {
    b.box(x, 0, railTop, 0.5, 2 * railY, 0.18, slate);
    for (const side of sides) {
      b.box(x, side * (railY - 0.02), 1.3, 0.7, 0.16, 1.3, steel);
      b.box(x, side * (railY - 0.1), 0.62, 0.9, 0.2, 0.3, amber);
    }
  }

  // The lifting lugs: two on the cabin roof and two on a beam across the
  // after bay. A cradle closes its clamps on these.
  b.box(-lugs.fore, 0, railTop, 0.24, 2 * railY, 0.2, silver);
  for (const side of sides)
    for (const x of [lugs.fore, -lugs.fore]) {
      b.box(x, side * lugs.abeam, lugs.above - 0.35, 0.5, 0.3, 0.7, steel);
      b.box(x, side * lugs.abeam, lugs.above - 0.03, 0.7, 0.4, 0.06, amber);
    }

  // Four thrusters on outriggers, two by the cabin and two at the after
  // frame, with the running lights on the forward pair.
  for (const side of sides)
    for (const x of [3.45, -8.4]) {
      const y = side * 4.05,
        z = 0.1;
      b.box(x + 0.1, side * 2.9, z, 0.5, 2.1, 0.2, steel);
      rod(b, [x + 0.1, side * railY, x > 0 ? -1.1 : railLow], [x + 0.1, side * 3.6, z - 0.1], 0.06, slate);
      thruster(b, x, y, z);
    }

  // The skids: a runner each side on three legs.
  for (const side of sides) {
    block(b, -0.5, side * 1.5, -1.98, 12.6, 0.3, 0.24, slate, { n: 8, bevel: 0.1 });
    for (const [x, y, z] of [
      [-6.2, railY, railLow],
      [-0.6, railY, railLow],
      [4.7, 1.3, -1.2],
    ])
      rod(b, [x, side * y, z], [x, side * 1.5, -1.9], 0.07, steel);
  }
  return b.geometry();
}

// A freight pod as the Magpie carries it in her racks.
function pod(x: number, tone: number) {
  const b = new HullBuilder();
  block(b, x, 0, loadZ, podLong, podWide, podHigh, tone, { n: 8, round: 6, bevel: 0.3 });
  for (const at of [x - podLong / 2 + 0.9, x + podLong / 2 - 0.9])
    b.box(at, 0, loadZ, 0.5, podWide + 0.14, podHigh + 0.14, shade(tone, -0.42));
  b.box(x, 0, loadZ + podHigh / 2 + 0.02, 1.5, podWide * 0.5, 0.08, tone === white ? slate : white);
  for (const side of sides) b.box(x, side * (podWide / 2 + 0.02), loadZ + 0.8, 0.6, 0.08, 0.34, green, 1.2);
  return b.geometry();
}

// The passenger cabin: one pressure module across both bays, with a row of
// windows and a door each side.
function passengers() {
  const b = new HullBuilder();
  const aft = bayX[1] - podLong / 2,
    fore = bayX[0] + podLong / 2,
    h = podHigh / 2,
    w = podWide / 2,
    // Five panes a side between the doors, each one cell of the skin.
    pane = (x: number) => x > aft + 1.5 && x < fore - 0.5 && Math.floor((x - aft - 1.5) / 0.75) % 2 === 0;
  body(
    b,
    [
      [aft, w - 0.35, loadZ + h - 0.35, loadZ - h + 0.35],
      [aft + 0.5, w, loadZ + h, loadZ - h],
      [aft + 1.5, w, loadZ + h, loadZ - h],
      [fore - 0.5, w, loadZ + h, loadZ - h],
      [fore, w - 0.35, loadZ + h - 0.35, loadZ - h + 0.35],
    ],
    (x, rise) =>
      rise > 0.56 && rise < 0.76 && pane(x) ? glass : rise > 0.38 && rise < 0.5 ? teal : rise < 0.26 ? slate : white,
    {
      n: 12,
      crown: 5,
      step: 0.75,
      capAft: slate,
      capFore: slate,
      glow: (x, rise) => (rise > 0.56 && rise < 0.76 && pane(x) ? 1 : 0),
    },
  );
  for (const side of sides) {
    b.box(aft + 1, side * (w + 0.02), loadZ - 0.1, 0.8, 0.08, 2.1, silver);
    b.box(aft + 1, side * (w + 0.05), loadZ + 0.5, 0.4, 0.08, 0.4, ice, 1.2);
  }
  b.box((aft + fore) / 2, 0, loadZ + h + 0.02, 1.2, 1.2, 0.08, slate);
  return b.geometry();
}

// The drill pack: the power unit in the after bay and the drill itself in
// the forward one, bit down, with two rams between them.
function drill() {
  const b = new HullBuilder();
  const [x, back] = bayX;
  block(b, back, 0, loadZ - 0.2, podLong - 0.6, podWide - 0.4, podHigh - 0.7, slate, { n: 12, round: 6, bevel: 0.3 });
  for (const at of [back - 1.1, back, back + 1.1]) b.box(at, 0, loadZ + 1.2, 0.5, podWide - 1, 0.2, steel);
  for (const side of sides) {
    b.box(back, side * (podWide / 2 - 0.18), loadZ - 0.2, 2.6, 0.08, 1.2, amber);
    rod(b, [back + 1.9, side * 0.9, 0.9], [x - 0.3, side * 0.6, 0.4], 0.11, silver);
    rod(b, [back + 1.9, side * 0.9, -0.9], [x - 0.3, side * 0.6, -0.6], 0.08, steel);
  }
  // The drill: a motor housing on a collar, the fluted string and the bit.
  spin(
    b,
    [x, 0, 0],
    [
      [0, 1.72],
      [0.95, 1.6],
      [1.05, 1.2],
      [1.05, 0.5],
      [1.3, 0.4],
      [1.3, 0.05],
      [0.72, -0.05],
      [0.72, -0.4],
      [0.56, -0.5],
      [0.72, -0.6],
      [0.72, -0.95],
      [0.56, -1.05],
      [0.72, -1.15],
      [0.66, -1.5],
      [0.3, -1.9],
      [0, -2.06],
    ],
    (k) => (k < 3 ? amber : k < 5 ? slate : k > 12 ? pearl : k % 3 === 0 ? steel : silver),
    { axis: 'z', n: 8 },
  );
  b.box(x, 0, 0.22, 3.3, 3.3, 0.18, steel);
  for (const side of sides) b.box(x, side * 1.2, 0.85, 0.5, 0.12, 0.5, lamp, 1.4);
  return b.geometry();
}

/**
 * Put a Wren where she is on the way out of a cradle or back into it: 0 is the
 * start of the way and 1 its end. She must be drawn in the Magpie's own frame,
 * as the cradles hold her: metres to hull units, about the cradle's middle.
 */
export function wrenOnPath(root: Object3D, cradle: number, way: 'launch' | 'recovery', progress: number) {
  const { at, heading } = onCradlePath(cradle, way, progress);
  root.scale.setScalar(1 / magpieMetresPerUnit);
  root.position.set(...at);
  root.rotation.set(0, 0, heading);
  return { at, heading };
}

const shapes: Record<string, () => BufferGeometry> = {
  Hull: hull,
  'Pod, forward bay': () => pod(bayX[0], white),
  'Pod, after bay': () => pod(bayX[1], teal),
  'Passenger cabin': passengers,
  'Drill pack': drill,
};
/** Every shape of her, one at a time, made ahead for so many Wrens. */
export function* wrenParts(wrens: number) {
  for (const [name, build] of Object.entries(shapes)) {
    stock('Wren/' + name, build, wrens);
    yield;
  }
}

/**
 * The Wren, in metres. `load` shows what her clamps hold: nothing, one pod,
 * two pods, a passenger cabin or a drill pack. Give her a material of the
 * scene she flies in, or she takes the finish of the class hulls and frees it
 * herself.
 */
export function makeWren(material?: Material) {
  const skin = material ?? hullMaterial();
  const root = new Group();
  root.name = 'Wren';
  const part = (name: string, shown = false) => {
    const mesh = new Mesh(taken('Wren/' + name, shapes[name]), skin);
    mesh.name = name;
    mesh.visible = shown;
    root.add(mesh);
    return mesh;
  };
  part('Hull', true);
  const pods = [part('Pod, forward bay'), part('Pod, after bay')],
    cabin = part('Passenger cabin'),
    pack = part('Drill pack');
  return {
    root,
    pods,
    metres: wrenMetres as 19,
    load(state: WrenLoad) {
      pods[0].visible = state === 'one' || state === 'two';
      pods[1].visible = state === 'two';
      cabin.visible = state === 'cabin';
      pack.visible = state === 'drill';
    },
    dispose() {
      for (const child of root.children) (child as Mesh).geometry.dispose();
      if (!material) skin.dispose();
    },
  };
}
