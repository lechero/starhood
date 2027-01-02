import {
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  NormalBlending,
  OneFactor,
  ShaderMaterial,
  Vector2,
  Vector3,
  ZeroFactor,
  type Quaternion,
} from 'three';
import { stock, taken } from '../shelf';
import { paneLights, StationKit, type P } from '../station-kit';
import { HARBOR } from './navy-patrol';
import { flames } from './navy-ships';
import { squads as navySquads } from './navy-work';
import { roadShapes } from './navy-roads';
import { roadSquads } from './navy-roads-work';
import { navyShapes } from './navy-yard';
import {
  JOINT,
  JOINTS_A_BERTH,
  RING_ASIDE,
  RING_DEEP,
  RING_RADIUS,
  RING_TALL,
  stationMast,
  type RingPlace,
} from './ring-place';
import { bareAt, bareShader, sitesFrom } from './ring-sites';
import { CABLE, cars, liftCar, liftHead } from './ring-lift';
import { bones, depot, halfJoint, plateTug, rafts, stands, straddler, tugs } from './ring-works';

// The Ring round the Earth: one station, all the way round, as the homepage shows
// it in its painting of Highport. A slim pale deck with amber windows under its
// edge, towers and saucers with red lamps on their masts, and at every berth a
// great tower under a saucer, whose foot has a bridge to the station. Metres, in
// a frame that goes round with the band: x along it, y towards the Earth, z north.
//
// It is far longer than the view is deep, and far thinner than a pixel from
// high up. So every point of it is worked out from the nearest hub, on the ship's
// side of the sum, and the shader brings it to where the view has room for it. It
// never gets thinner than a line that can be seen, which is what keeps it still.

const white = 0xe9edf6,
  pale = 0xcdd5e4,
  steel = 0x9aa7bf,
  shade = 0x515e7a,
  dark = 0x2b3550,
  amber = 0xffa02e,
  red = 0xff3b22;
/** One window, in metres. The pattern repeats from joint to joint, so the joint the shape is hung from can change. */
const PANES = 512,
  PANE = { u: JOINT / PANES, v: 17 };
const cells = PANE;
/** How thick the Ring is drawn at the least, in pixels. */
const LINE = 2.2;
/** How thick it is when the line has taken the place of the band, in pixels. */
const LINE_TAKES_OVER = 1.6;
/** The glow of a tram line: trams run east on one and west on the other. */
const TRAM = 10;
/** Where on a great tower the bridge to its station begins, in metres from the middle of the band. */
export const BRIDGE = -2130;
const H = RING_TALL / 2,
  D = RING_DEEP / 2;
/** Ribs to a joint, and how far off things are still drawn, in joints: what stands on the deck, ribs and
 * saucers, small hubs, and the great tower in full. The band itself goes on until the line takes over. */
const BAYS = 8,
  HOUSES = 1.5,
  NEAR = 2,
  FAR = 9,
  GREAT = 24,
  BAND = 30;
/** The small hubs on either side that are drawn with all they carry. */
const WHOLE_HUBS = 1;
/** How far off the harbor of the Navy is still drawn, in joints. */
const HARBOR_FAR = 5;
/** And what stands where the Ring is still being built. */
const WORKS_FAR = 3;
/** All that moves about the Ring: the Navy, the cars of the elevator, and the tugs that bring plates. */
const squads = [
  ...navySquads,
  ...roadSquads(),
  { name: 'Ring/car', build: liftCar, movers: cars },
  { name: 'Ring/tug', build: plateTug, movers: tugs },
];
/** What stands on its own beside every berth: the name of the shape, and where, in joints from the great tower. */
const beside: [name: string, build: () => BufferGeometry, at: number[], far: number][] = [
  ['Ring/lift', liftHead, [0], HARBOR_FAR],
  ['Ring/bones', bones, stands.bones, WORKS_FAR],
  ['Ring/crane', straddler, stands.cranes, WORKS_FAR],
  ['Ring/half', halfJoint, stands.towers, WORKS_FAR],
  ['Ring/depot', depot, rafts.map((x) => x / JOINT), WORKS_FAR],
];

type Strip = [y0: number, z0: number, y1: number, z1: number, tone: number, glow?: number];
/** One side of the band, from the roof down: a smooth wall, the windows in the shade of its edge, and a gallery below. */
const side: Strip[] = [
  [-D + 190, H, -D + 46, H - 4, white],
  [-D + 46, H - 4, -D, H - 26, white],
  [-D, H - 26, -D, 42, pale],
  [-D, 42, -D + 34, 34, dark],
  [-D + 34, 34, -D + 34, -34, shade, -1.15],
  [-D + 34, -34, -D + 6, -40, steel],
  [-D + 6, -40, -D + 6, -84, pale],
  [-D + 6, -84, -D + 62, -92, dark],
  [-D + 62, -92, -D + 62, -H + 40, shade, -0.8],
  [-D + 62, -H + 40, -D + 120, -H, steel],
];
const across = (strips: Strip[]) =>
  strips.map(([y0, z0, y1, z1, ...rest]): Strip => [-y1, z1, -y0, z0, ...rest]).reverse();
/** Half of the floor: a walk along either side, and a lit trench down the middle. */
const keel: Strip[] = [
  [-D + 120, -H, -84, -H, steel],
  [-84, -H, -76, -H - 16, pale],
  [-76, -H - 16, -50, -H - 16, pale],
  [-50, -H - 16, -44, -H + 6, dark],
  [-44, -H + 6, 0, -H + 6, shade, -0.9],
];
/** The band, cut across, from the middle of its roof round the side the berths are on, and back up the other. */
const section: Strip[] = [
  [-26, H + 14, -60, H + 26, steel],
  [-60, H + 26, -D + 190, H, pale],
  ...side,
  ...keel,
  ...across(keel),
  ...across(side),
  [D - 190, H, 60, H + 26, pale],
  [60, H + 26, 26, H + 14, steel],
  // Trams run in a cutting in the roof.
  [26, H + 14, 0, H + 14, dark, TRAM],
  [0, H + 14, -26, H + 14, dark, TRAM + 1],
];
/** How far along the band and how far towards the Earth a place is that lies `s` metres round, and the turn to it. */
export function arcAt(s: number): [along: number, inward: number, sin: number, cos: number] {
  const a = s / RING_RADIUS,
    half = Math.sin(a / 2);
  return [RING_RADIUS * Math.sin(a), 2 * RING_RADIUS * half * half, Math.sin(a), Math.cos(a)];
}

/** The band between places `s` metres round from where it is hung. */
function band(strips: Strip[], places: number[]) {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [],
    glow: number[] = [],
    cell: number[] = [],
    arc: number[] = [],
    index: number[] = [];
  const tone = new Color();
  for (const [y0, z0, y1, z1, hex, lit = 0] of strips) {
    const long = Math.hypot(y1 - y0, z1 - z0),
      decks = Math.max(1, Math.round(long / PANE.v));
    tone.setHex(hex);
    const first = position.length / 3;
    places.forEach((s, i) => {
      const at = arcAt(s);
      for (const end of [0, 1]) {
        position.push(0, end ? y1 : y0, end ? z1 : z0);
        normal.push(0, (z1 - z0) / long, -(y1 - y0) / long);
        color.push(tone.r, tone.g, tone.b);
        glow.push(lit);
        cell.push(s / PANE.u, lit < 0 ? end * decks : 0);
        arc.push(...at);
      }
      const a = first + 2 * i;
      if (i < places.length - 1) index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    });
  }
  const geometry = new InstancedBufferGeometry();
  geometry.instanceCount = 1;
  for (const [name, values, size] of [
    ['position', position, 3],
    ['normal', normal, 3],
    ['color', color, 3],
    ['glow', glow, 1],
    ['cell', cell, 2],
    ['arc', arc, 4],
  ] as const)
    geometry.setAttribute(name, new Float32BufferAttribute(values, size));
  geometry.setIndex(index);
  return geometry;
}

/** Places from `from` metres round to `to`, close together near by, and further apart the further off they are. */
function places(from: number, to: number) {
  const all = [from];
  for (let s = from; s < to;) all.push((s = Math.min(to, s + Math.min(300_000, Math.max(JOINT / BAYS, s * 0.08)))));
  return all;
}
const back = (half: number[]) => half.map((s) => -s).reverse();
/** As far as the band can be thicker than a line. */
const about = () => {
  const half = places(0, BAND * JOINT);
  return [...back(half.slice(1)), ...half];
};

/** A ribbon all the way round. Which way it is wide, the view decides. */
function ribbon() {
  const half = places(0, Math.PI * RING_RADIUS),
    round = [...back(half.slice(1)), ...half];
  const arc: number[] = [],
    cell: number[] = [],
    index: number[] = [];
  round.forEach((s, i) => {
    for (const side of [-1, 1]) {
      arc.push(...arcAt(s));
      cell.push(s / PANE.u, side);
    }
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  });
  const geometry = new InstancedBufferGeometry();
  geometry.instanceCount = 1;
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(round.length * 6), 3));
  geometry.setAttribute('cell', new Float32BufferAttribute(cell, 2));
  geometry.setAttribute('arc', new Float32BufferAttribute(arc, 4));
  geometry.setIndex(index);
  return geometry;
}

/** The tape of the elevator: pairs of points from the wheel it hangs on down to the Bob, closer together at the top. */
function tape() {
  const cell: number[] = [],
    index: number[] = [];
  for (let s = -CABLE.over, i = 0; ; i++) {
    cell.push(s, -1, s, 1);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
    if (s >= CABLE.long) break;
    s = Math.min(CABLE.long, s + Math.max(160, Math.min(200_000, 0.12 * (s + CABLE.over))));
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(new Float32Array((cell.length / 2) * 3), 3));
  shape.setAttribute('cell', new Float32BufferAttribute(cell, 2));
  shape.setIndex(index);
  return shape;
}

/** One shape at many places round the ring. */
function row(shape: BufferGeometry, count: number) {
  const geometry = new InstancedBufferGeometry();
  for (const name in shape.attributes) geometry.setAttribute(name, shape.attributes[name]);
  geometry.setIndex(shape.index);
  geometry.setAttribute('arc', new InstancedBufferAttribute(new Float32Array(count * 4), 4));
  geometry.instanceCount = count;
  return geometry;
}
function stand(geometry: InstancedBufferGeometry, at: number[]) {
  const arc = geometry.attributes.arc as InstancedBufferAttribute;
  at.forEach((s, i) => arc.setXYZW(i, ...arcAt(s)));
  geometry.instanceCount = at.length;
  arc.needsUpdate = true;
}

/** A frame round the band, `out` metres clear of it. */
function frame(k: StationKit, x: number, wide: number, out: number, tone: number) {
  const y = D + out,
    z = H + out;
  const ring: [number, number][] = [
    [-y + 46, z + 8],
    [-y, z - 26],
    [-y, -74],
    [-y + 110, -z],
    [y - 110, -z],
    [y, -74],
    [y, z - 26],
    [y - 46, z + 8],
  ];
  const row = (at: number, inner = 0): P[] => ring.map(([b, c]) => [at, b * (1 - inner), c * (1 - inner)]);
  k.patch([row(x - wide / 2, 0.1), row(x - wide / 2), row(x + wide / 2), row(x + wide / 2, 0.1)], tone, 0, true);
}

/** A mast with a red lamp on it. */
function mast(k: StationKit, x: number, y: number, z: number, tall: number, thick = 7) {
  k.tube([x, y, z], [x, y, z + tall * 0.55], thick * 1.7, pale, { r2: thick, sides: 5 });
  k.tube([x, y, z + tall * 0.5], [x, y, z + tall], thick * 0.7, white, { r2: thick * 0.4, sides: 4 });
  k.ball(x, y, z + tall, thick * 1.6, red, 2.4);
}
/** A deck house with a lit row under its roof. */
function house(k: StationKit, x: number, y: number, z: number, w: number, d: number, h: number, tone = pale) {
  k.box(x, y, z + h / 2, w, d, h, tone);
  k.box(x, y, z + h + 3, w + 10, d + 10, 8, white);
  for (const s of [-1, 1]) k.box(x, y + (s * (d + 2)) / 2, z + h * 0.52, w * 0.82, 3, h * 0.3, amber, 0, 0.9);
}
/** A gallery slung under the edge of the deck. */
function gallery(k: StationKit, x: number, s: number, w: number, deep = 46) {
  const y = s * (D - 24),
    z = -H + 26 - deep / 2;
  k.box(x, y, z, w, 74, deep, pale);
  k.box(x, y, z - deep / 2 - 5, w * 0.94, 60, 10, shade);
  k.plate([x, y + s * 39, z], [w * 0.46, 0, 0], [0, 0, deep * 0.34], shade, 1.2, cells);
  for (const end of [-0.42, 0.42]) k.box(x + end * w, y - s * 8, z + deep / 2 + 16, 14, 40, 40, steel);
}

/** A seam of the band, as it is seen from some way off. */
function rib() {
  const k = new StationKit(0.6);
  frame(k, 0, 30, 9, pale);
  frame(k, 26, 10, 4, shade);
  return k.geometry();
}

/** What stands on the deck about a seam, an eighth of a joint long. */
function bay() {
  const k = new StationKit(0.6);
  const long = JOINT / BAYS;
  house(k, -long * 0.36, -96, H + 6, 190, 90, 26);
  house(k, -long * 0.45, 110, H + 6, 100, 110, 38, white);
  house(k, long * 0.13, -120, H + 2, 84, 70, 22, steel);
  house(k, long * 0.31, -70, H + 10, 240, 76, 20);
  house(k, long * 0.42, 130, H + 6, 90, 80, 46, white);
  mast(k, -long * 0.45, 110, H + 50, 120, 5);
  // Lamps along both edges, and pipes between the houses.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 6; i++)
      k.box(((i + 0.5) / 6 - 0.5) * long, s * (D - 30), H + 12, 9, 9, 20, i % 3 === 1 ? red : amber, 0, 1.7);
    k.tube([-long * 0.3, s * 160, H + 12], [long * 0.34, s * 160, H + 12], 7, steel, { sides: 4 });
    gallery(k, s * long * 0.2, s, 330);
    gallery(k, -s * long * 0.31, s, 180, 34);
    // Plates that stand out on the wall, and a landing for lighters.
    k.box(s * long * 0.36, s * (D + 5), 84, 210, 10, 66, white);
    k.box(-s * long * 0.1, s * (D + 4), 78, 150, 8, 48, steel);
  }
  return k.geometry();
}

const round = (k: StationKit, z: number, profile: number[][], steps: number) =>
  k.lathe([0, 0, z], 'z', profile, pale, { cells, steps });

/** The same tower from some way off. */
function farJoint() {
  const k = new StationKit(0.4);
  round(
    k,
    0,
    [
      [0, -700, pale, 0],
      [88, -430],
      [235, -340, pale, 0],
      [172, -306, pale, -1],
      [172, 300, white, 0],
      [374, 360],
      [360, 384],
      [200, 400, pale, -1],
      [110, 480, pale, 0],
      [92, 572],
      [12, 660],
      [0, 930],
    ],
    12,
  );
  return k.geometry();
}

/** A tower through the band: a broad plate over it, a collar under it, and a mast. */
function joint() {
  const k = new StationKit(0.8);
  round(
    k,
    0,
    [
      [0, -700, pale, 0],
      [16, -690],
      [34, -520, shade, 0],
      [70, -505, pale, 0],
      [88, -430],
      [88, -400, steel, 0],
      [150, -385],
      [235, -350, pale, 0],
      [235, -318, dark, 0],
      [172, -306, pale, -1],
      [172, -215, pale, 0],
      [172, 210, pale, -1],
      [172, 292, dark, 0],
      [200, 300, shade, -1],
      [214, 340, white, 0],
      [368, 352],
      [374, 372, white, 0],
      [360, 384],
      [210, 400, pale, -1],
      [196, 462, white, 0],
      [180, 474],
      [112, 480, pale, -1],
      [104, 560, white, 0],
      [92, 572],
      [52, 578, pale, 0],
      [46, 660],
      [0, 664],
    ],
    28,
  );
  k.tube([0, 0, 655], [0, 0, 930], 15, white, { r2: 6, sides: 5 });
  k.ball(0, 0, 936, 17, red, 2.4);
  k.ball(0, 0, -706, 15, red, 2.4);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      c = Math.cos(a),
      s = Math.sin(a);
    k.tube([180 * c, 180 * s, -300], [180 * c, 180 * s, 296], 15, white, { sides: 5 });
    if (i % 2) mast(k, 250 * c, 250 * s, 380, 130, 6);
  }
  for (const side of [-1, 1]) {
    frame(k, side * 196, 40, 20, white);
    frame(k, side * 250, 16, 12, steel);
  }
  return k.geometry();
}

/** A saucer on the roof, with a turret. */
function saucer() {
  const k = new StationKit(0.8);
  round(
    k,
    H,
    [
      [150, -6, shade, 0],
      [170, 26, shade, -1.2],
      [214, 50, white, 0],
      [330, 62],
      [338, 74, white, 0],
      [300, 96],
      [190, 122, pale, -1],
      [176, 146, white, 0],
      [120, 164],
      [62, 172, pale, -1],
      [56, 232, white, 0],
      [40, 244],
      [0, 248],
    ],
    30,
  );
  mast(k, 0, 0, H + 240, 210, 9);
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.3) * Math.PI) / 3;
    k.box(262 * Math.cos(a), 262 * Math.sin(a), H + 112, 12, 12, 22, i % 2 ? amber : red, 0, 1.8);
  }
  for (const s of [-1, 1]) gallery(k, 0, s, 420, 60);
  return k.geometry();
}

/** A short mast on a house, half-way between two towers. */
function post() {
  const k = new StationKit(0.7);
  house(k, 0, 0, H + 8, 300, 250, 44);
  round(
    k,
    H + 60,
    [
      [96, -4, pale, -1],
      [92, 86, white, 0],
      [124, 92],
      [124, 108, white, 0],
      [60, 120, pale, 0],
      [48, 220],
      [0, 224],
    ],
    12,
  );
  mast(k, 0, 0, H + 270, 240, 10);
  for (const s of [-1, 1]) gallery(k, 0, s, 520, 72);
  round(
    k,
    -H,
    [
      [0, -210, pale, 0],
      [20, -200],
      [44, -90, steel, 0],
      [110, -80, pale, 0],
      [110, -50, shade, -1],
      [104, 4],
    ],
    12,
  );
  return k.geometry();
}

/** The great tower at a berth. The bridge to the station leaves it at `BRIDGE`. */
function hub() {
  const k = new StationKit(1);
  const steps = 56;
  // The shaft, with columns and lit wells between them.
  round(
    k,
    0,
    [
      [0, -2560, pale, 0],
      [40, -2550],
      [90, -2420, shade, 0],
      [210, -2390, pale, 0],
      [235, -2330, pale, -1],
      [235, -2240, white, 0],
      [420, -2210],
      [430, BRIDGE - 36, white, 0],
      [430, BRIDGE + 36, shade, -1.2],
      [410, BRIDGE + 90, white, 0],
      [300, BRIDGE + 110, shade, -0.7],
      [300, -1290, white, 0],
      [440, -1270],
      [440, -1220, white, 0],
      [300, -1200, shade, -0.7],
      [300, -380, white, 0],
      [470, -350],
      [520, -320, white, 0],
      [520, -262, shade, -1.2],
      [505, -214, white, 0],
      [440, -196, pale, 0],
      [320, -180, shade, -0.8],
      [320, 300, dark, 0],
      // Under the saucer, its broad edge, and the terraces on top of it.
      [430, 330, shade, -1.3],
      [520, 372, steel, 0],
      [640, 392, shade, -1.3],
      [690, 412, pale, 0],
      [890, 438, amber, 0.8],
      [950, 446, pale, 0],
      [1000, 452],
      [1040, 478, white, 0],
      [1030, 500],
      [800, 542],
      [660, 560, pale, -1.1],
      [650, 622, white, 0],
      [640, 634],
      [520, 650, pale, -1],
      [500, 706, white, 0],
      [480, 716],
      [300, 730, pale, -0.9],
      [290, 830, white, 0],
      [300, 838],
      [230, 852, pale, 0],
      [215, 1010, white, 0],
      [226, 1018],
      [170, 1030, pale, -0.9],
      [156, 1190, white, 0],
      [110, 1206, pale, 0],
      [92, 1290],
      [0, 1296],
    ],
    steps,
  );
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) * Math.PI) / 6,
      c = Math.cos(a),
      s = Math.sin(a);
    const wide = i % 3 === 1 ? 62 : 38;
    k.tube([318 * c, 318 * s, -2200], [318 * c, 318 * s, -340], wide, i % 3 === 1 ? white : pale, { sides: 8 });
    k.tube([330 * c, 330 * s, -190], [330 * c, 330 * s, 340], wide, i % 3 === 1 ? white : pale, { sides: 8 });
    // Lamps and masts on the saucer.
    if (i % 2) mast(k, 590 * c, 590 * s, 620, i % 4 === 1 ? 210 : 120, 9);
    k.box(900 * c, 900 * s, 536, 18, 18, 30, i % 2 ? amber : red, 0, 1.8);
  }
  // The crown.
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.25) * Math.PI) / 3,
      c = Math.cos(a),
      s = Math.sin(a),
      tall = i % 2 ? 330 : 210;
    k.tube([330 * c, 330 * s, 700], [330 * c, 330 * s, 716 + tall], 34, pale, { r2: 28, sides: 8, caps: true });
    mast(k, 330 * c, 330 * s, 712 + tall, i % 2 ? 260 : 150, 9);
  }
  k.tube([0, 0, 1280], [0, 0, 1620], 26, pale, { r2: 15 });
  k.tube([0, 0, 1600], [0, 0, 1960], 11, white, { r2: 6 });
  k.ball(0, 0, 1970, 24, red, 2.6);
  k.ball(0, 0, -2566, 18, red, 2.4);
  for (const s of [-1, 1]) {
    frame(k, s * 480, 90, 40, white);
    frame(k, s * 590, 26, 22, steel);
    // Arms under the edge of the band, to the shaft.
    for (const y of [-1, 1]) k.tube([s * 900, y * (D - 60), -H], [s * 300, y * 200, -520], 26, pale, { sides: 6 });
  }
  return k.geometry();
}
/** The bridge from the foot of a great tower to its station: y from 0 to 1,000, which the shader lays from one to the other. */
function bridge() {
  const k = new StationKit(1);
  const panes = Math.round(2400 / PANE.u);
  const beam: [x0: number, z0: number, x1: number, z1: number, tone: number, glow: number][] = [
    [-44, 48, 44, 48, white, 0],
    [44, 48, 62, 34, white, 0],
    [62, 34, 62, 12, pale, 0],
    [56, 12, 56, -22, shade, -1.2],
    [60, -22, 44, -48, pale, 0],
    [44, -48, -44, -48, steel, 0],
    [-44, -48, -60, -22, pale, 0],
    [-56, -22, -56, 12, shade, -1.2],
    [-62, 12, -62, 34, pale, 0],
    [-62, 34, -44, 48, white, 0],
  ];
  for (const [x0, z0, x1, z1, tone, glow] of beam)
    k.patch(
      [
        [
          [x0, 0, z0],
          [x0, 1000, z0],
        ],
        [
          [x1, 0, z1],
          [x1, 1000, z1],
        ],
      ],
      tone,
      glow,
      false,
      false,
      (j, i) => [i * panes, j * 2],
    );
  for (let i = 1; i < 12; i++) k.box(0, (i * 1000) / 12, 0, 138, 9, 108, i % 3 ? pale : white);
  for (let i = 0; i < 12; i++)
    for (const s of [-1, 1]) k.box(s * 50, ((i + 0.5) * 1000) / 12, 56, 9, 4, 14, i % 4 ? amber : red, 0, 1.8);
  return k.geometry();
}

/** A great tower from far off. */
function bead() {
  const k = new StationKit(0.5);
  k.lathe(
    [0, 0, 0],
    'z',
    [
      [0, -2560, pale, 0],
      [235, -2330],
      [420, -2210],
      [420, BRIDGE + 90, pale, 0],
      [345, BRIDGE + 110],
      [345, 320, white, 0],
      [1000, 450],
      [1035, 500, white, 0],
      [650, 590],
      [500, 710],
      [330, 800],
      [180, 1060],
      [90, 1290],
      [0, 1960],
    ],
    pale,
    { steps: 12 },
  );
  return k.geometry();
}

/** What every part of it is worked out from: where the place stands, and how deep in the scene that is. */
const standing = `
  attribute vec2 cell;
  attribute vec4 arc;
  uniform vec3 base, inward, along, pole, sunward;
  uniform float nearScale, farScale, lid, deepest, pixel;
  varying vec3 paint, N, eye, sunlight, ground;
  varying vec2 grid;
  varying float emissive, day, lit, slight, edge, wide, flood;
  vec3 down, on, middle;
  float off;
  void stand(){
    down=arc.w*inward-arc.z*along; on=arc.w*along+arc.z*inward;
    middle=base+arc.y*inward+arc.x*along;
    off=length(middle);
  }
  // As far as the view has room, at its true depth; past that, where the worlds stand.
  float depthAt(float away){
    float room=away*nearScale, knee=.7*lid;
    if(room>knee)room=knee+(lid-knee)*(1.-knee/room);
    return min(deepest,max(room,away*farScale));
  }
  void sky(float high){
    sunlight=mat3(viewMatrix)*sunward;
    ground=mat3(viewMatrix)*down;
    // The shadow of the Earth, whose radius is one here.
    vec3 site=-high*down;
    float noon=dot(site,sunward);
    day=noon>0.?1.:smoothstep(.985,1.025,length(site-noon*sunward));
    lit=smoothstep(-.25,.6,-dot(down,sunward));
    flood=0.;
  }
#ifdef SKIN
  varying vec2 skin;
#endif`;
const vertexShader = `
  attribute float glow;
  // For a ship: where she is, how large, her turn, and how long her flames are.
  attribute vec4 spot, turn;
  attribute float burn;
  uniform float thin, reach, bridge, ship, grey, lamplit, hold;
  uniform vec2 foot;
  ${standing}
  void main(){
    stand();
    sky(2.15);
    // A great hub never gets smaller than a dot. What stands on the band sinks into it before it is left
    // out, and the band itself is gone where the line has taken its place.
    float tall=${RING_TALL.toFixed(1)}/(pixel*off);
    float thick=max(1.,thin/tall);
    if(thin==0.&&reach==0.)thick=smoothstep(${LINE_TAKES_OVER.toFixed(1)},2.,tall);
    // Where the band is open it would be seen in there, so that goes away altogether.
    float sunk=reach>0.?1.-(lamplit>0.?1.:.9)*smoothstep(.5,1.,off/reach):1.;
    vec3 shape=reach>0.?vec3(position.x,position.yz*sunk):position*thick;
    vec3 facing=normal;
    // Paint on a deck: a few coats, each lifted by more than the view can tell two depths apart over there.
    float coats=glow>0.&&glow<.01?floor(glow*1000.+.5):0.;
    // A lamp that flashes never gets much smaller than a dot, and neither do the engines of a fighter.
    float glare=0., engine=abs(glow-${flames.light.toFixed(2)})<.02?burn:-1.;
    if((glow>2.8&&glow<5.)||engine>0.){
      vec3 lamp=ship>0.?spot.xyz:position;
      glare=min(8.,.8*pixel*length(middle+lamp.x*on+lamp.y*down+lamp.z*pole))*(engine>0.?.6+.8*engine:1.);
    }
    shape+=normal*(coats*1.1e-7*off*off+glare*sunk);
    if(ship>0.){
      vec3 p=position;
      if(abs(glow-${flames.glow})<.004)p.x=mix(${flames.from.toFixed(1)},p.x,burn);
      if(engine==0.)p=vec3(${flames.from.toFixed(1)},0.,3.2);
      p=(p*spot.w+normal*(coats*1.1e-7*off*off+glare*spot.w))*sunk;
      shape=p+2.*cross(turn.xyz,cross(turn.xyz,p)+turn.w*p)+vec3(spot.x,spot.yz*mix(sunk,1.,hold));
      facing=normal+2.*cross(turn.xyz,cross(turn.xyz,normal)+turn.w*normal);
    }
    if(bridge>0.){
      // From the foot of the tower to the mast of the station, wherever that leans.
      vec2 from=vec2(0.,${BRIDGE.toFixed(1)}), way=normalize(foot-from), rise=vec2(way.y,-way.x);
      shape=vec3(position.x,mix(from,foot,position.y/1000.)+rise*position.z);
      facing=vec3(normal.x,way*normal.y+rise*normal.z);
    }
    vec3 at=middle+shape.x*on+shape.y*down+shape.z*pole;
    float away=length(at);
    vec3 v=mat3(viewMatrix)*at;
    gl_Position=projectionMatrix*vec4(v*(depthAt(away)/away),1.);
    eye=-v;
    N=mat3(viewMatrix)*(facing.x*on+facing.y*down+facing.z*pole);
    slight=thick>1.?1.-1./thick:0.; edge=0.; wide=-1.;
    // At night the harbor of the Navy lies under its own lamps.
    flood=max(grey,lamplit)*(1.-day);
    // Stripes of a pixel or two would crawl, so their tones run together before they get so thin.
    paint=mix(color,mix(vec3(.62,.67,.77),vec3(.34,.37,.41),grey),.85*(1.-smoothstep(8.-5.*grey,30.-20.*grey,tall))); emissive=glow;
    grid=glow<0.||glow>5.?cell:vec2(arc.x+position.x,position.y+position.z);
#ifdef SKIN
    skin=vec2(cell.x*${PANE.u.toFixed(4)},position.y+position.z);
#endif
  }`;
/** The band from so far off that it is a line: a ribbon that faces the view, as thin as can be drawn, with edges of its own. */
const lineShader = `
  ${standing}
  void main(){
    stand();
    sky(2.15);
    float tall=${RING_TALL.toFixed(1)}/(pixel*off);
    // Half of it, in pixels, and one more for the edge.
    wide=max(${(LINE / 2).toFixed(2)},.5*tall);
    edge=cell.y*(wide+1.);
    vec3 v=mat3(viewMatrix)*middle, t=mat3(viewMatrix)*on;
    vec3 across=normalize(cross(t,v)+vec3(0.,1e-6,0.)), at=v+across*edge*pixel*off;
    gl_Position=projectionMatrix*vec4(at*(.999*depthAt(off)/off),1.);
    // It is lit as the side that is seen.
    vec3 facing=-v-dot(-v,t)*t;
    N=normalize(facing+vec3(1e-6)); eye=-v;
    float inner=smoothstep(-.3,.3,dot(N,mat3(viewMatrix)*down));
    paint=mix(vec3(.84,.87,.93),vec3(.6,.68,.84),inner);
    slight=1.-smoothstep(2.4,4.,tall); emissive=-1.;
    grid=vec2(cell.x,edge*4.);
    skin=vec2(cell.x*${PANE.u.toFixed(4)},0.);
  }`;
/** The cable of the elevator: a tape that faces the view and never gets much thinner than a pixel. */
const cableShader = `
  uniform float tape, drop;
  ${standing}
  void main(){
    stand();
    // Straight towards the middle of the Earth, beside the band.
    middle+=cell.x*down+drop*pole;
    off=length(middle);
    sky(2.15*(1.-cell.x/${RING_RADIUS.toFixed(1)}));
    float real=.5*tape/(pixel*off);
    // The Bob at the end of it is a dot of light.
    float end=smoothstep(${(CABLE.long - 60_000).toFixed(1)},${CABLE.long.toFixed(1)},cell.x);
    wide=max(.62+1.1*end,real);
    edge=cell.y*(wide+1.);
    vec3 v=mat3(viewMatrix)*middle, t=mat3(viewMatrix)*down;
    vec3 across=normalize(cross(t,v)+vec3(0.,1e-6,0.)), at=v+across*edge*pixel*off;
    gl_Position=projectionMatrix*vec4(at*(depthAt(off)/off),1.);
    N=normalize(-v-dot(-v,t)*t+vec3(1e-6)); eye=-v;
    paint=vec3(.8,.84,.92); emissive=end;
    // What is far thinner than a pixel is faint, but not gone: gone only from so far that the Ring is a small ring.
    slight=mix(mix(.34,1.,smoothstep(.05,.62,real)),1.,end)*(1.-smoothstep(6e7,2.6e8,off));
    grid=vec2(cell.x,edge/max(real,.001));
    flood=real;
  }`;
const cableLight = `
  varying vec3 paint, N, eye, sunlight, ground;
  varying vec2 grid;
  varying float emissive, day, lit, slight, edge, wide, flood;
  uniform float opacity, clock;
  // How much of a pixel lies on a bar: how far from it, half its width and a pixel, in the same measure.
  float bar(float at,float half_,float px){return clamp((half_+.5*px-abs(at))/px,0.,1.)*min(1.,2.*half_/px);}
  float near(float at,float every){return (fract(at/every+.5)-.5)*every;}
  void main(){
    vec3 n=normalize(N);
    vec2 px=max(fwidth(grid),vec2(1e-5));
    vec3 light=vec3(.12,.16,.23)*mix(.5,1.,day)+vec3(1.06,.96,.84)*max(0.,dot(n,sunlight))*day+vec3(.16,.27,.46)*.5*lit;
    // Four strands with ties between them, as long as they can be told apart.
    float strands=max(max(bar(abs(grid.y)-.92,.08,px.y),bar(abs(grid.y)-.34,.05,px.y)),bar(near(grid.x,64.),2.4,px.x)*step(abs(grid.y),1.));
    float told=smoothstep(3.,8.,flood);
    float whole=mix(1.,strands,told)*clamp(wide+.5-abs(edge),0.,1.)*slight;
    // A lamp every 128 m, and far down the cars, one behind the other: down on the right, up on the left.
    float lamp=mix(bar(near(grid.x,128.),5.,px.x),.11,smoothstep(40.,130.,px.x));
    float beads=0.;
    for(int i=0;i<2;i++){
      float way=i<1?1.:-1., gap=near(grid.x-way*clock*900.,180000.);
      beads+=bar(gap,max(900.,px.x*.8),px.x);
    }
    beads*=smoothstep(7e4,1.4e5,grid.x)*(1.-smoothstep(.15,.4,px.x/180000.));
    vec3 c=paint*light+vec3(1.,.66,.24)*(lamp*1.2+.16)+vec3(1.,.84,.55)*(beads*1.6+emissive*1.5);
    whole=clamp(whole+.6*beads*slight*clamp(wide+.5-abs(edge),0.,1.),0.,1.);
    if(whole<=.003)discard;
    gl_FragColor=vec4(c,opacity*whole);
    #include <colorspace_fragment>
  }`;
const fragmentShader = `
  varying vec3 paint, N, eye, sunlight, ground;
  varying vec2 grid;
  varying float emissive, day, lit, slight, edge, wide, flood;
  uniform float opacity, clock;
  ${paneLights}
#ifdef SKIN
  varying vec2 skin;
  ${bareShader}
  float across(float at,float every,float wide,float px){
    float d=abs(fract(at/every+.5)-.5)*every;
    return clamp((wide+.5*px-d)/px,0.,1.)*min(1.,2.*wide/px);
  }
#endif
  // The windows of a station. Their pattern comes round again at every joint, and far off they run together.
  vec4 pane(vec2 at,float size,float px){
    vec2 id=floor(at/vec2(size,max(1.,size/2.)));
    id.x=mod(id.x,${PANES.toFixed(1)}/size);
    float f=fract(at.x/size), w=px/size;
    float gap=smoothstep(.15-w,.15+w,f)*(1.-smoothstep(.85-w,.85+w,f));
    float busy=mix(.12,1.,smoothstep(.2,.55,hash(floor(id*vec2(size/8.,.5))+3.7)));
    float on=step(1.-busy,hash(id+size*.37));
    vec3 tint=mix(vec3(1.,.44,.07),vec3(1.,.66,.2),hash(id+11.3));
    return vec4(tint*on,1.)*gap;
  }
  vec3 windows(float level,inout vec3 base,inout float panel){
    vec2 px=fwidth(grid);
    float lod=clamp(log2(max(px.x,px.y)*5.),0.,7.), size=exp2(floor(lod)), f=fract(grid.y);
    float deck=mix(smoothstep(.22-px.y,.22+px.y,f)*(1.-smoothstep(.78-px.y,.78+px.y,f)),.56,smoothstep(.2,.75,px.y));
    vec4 a=mix(pane(grid,size,px.x),pane(grid,min(size*2.,256.),px.x),fract(lod));
    a=mix(a,vec4(.5,.27,.07,.7),smoothstep(2.,7.,max(px.y,px.x*.25)))*deck;
    base*=1.-.6*(a.a-max(a.r,max(a.g,a.b)));
    panel=mix(panel,1.,a.a);
    return a.rgb*level*1.25;
  }
  void main(){
    vec3 n=normalize(N), v=normalize(eye);
    if(dot(n,v)<0.)n=-n;
    float key=max(0.,dot(n,sunlight))*day;
    float highlight=pow(max(0.,dot(n,normalize(sunlight+v))),28.)*day;
    float fill=max(0.,dot(n,normalize(vec3(-.25,.72,.6))));
    vec3 light=vec3(.095,.135,.21)*mix(.45,1.,day)+vec3(1.06,.96,.84)*key+vec3(.31,.43,.58)*fill*mix(.22,1.,day)
      +vec3(.16,.27,.46)*max(0.,dot(n,ground))*lit
      +vec3(.72,.7,.64)*flood*(.3+.7*max(0.,-dot(n,ground)));
    vec3 base=paint, lamps=paint*max(emissive,0.);
    float panel=1., there=1.;
#ifdef SKIN
    // Where it is still being built: plates are missing, more and more, and behind them stand the frames.
    vec2 skinPx=max(fwidth(skin),vec2(1e-4));
    float bare=bareAt(skin.x/${JOINT.toFixed(3)},skinPx.x/${JOINT.toFixed(3)});
    float dim=1.-.9*bare;
#endif
    if(emissive<0.)lamps=windows(-emissive,base,panel);
    else if(emissive>5.){
      // A tram every quarter of a joint, a hundred metres long.
      float way=emissive>10.5?-1.:1., w=grid.x*4./${PANES.toFixed(1)}-way*clock*.055, px=fwidth(w), f=fract(w);
      float tram=mix(smoothstep(-px,px,f)*(1.-smoothstep(.042-px,.042+px,f)),.05,smoothstep(.1,.5,px));
      lamps=vec3(1.,.86,.6)*tram*1.5+vec3(.1,.28,.34);
    }else if(emissive>2.95){
      // A lamp that flashes in its turn, or somebody who welds for a while and then looks at it.
      float p=emissive<3.95?fract(clock*.7+(emissive-3.)/.9):hash(vec2(floor(clock*7.),floor(emissive*100.)));
      float flash=emissive<3.95?smoothstep(0.,.06,p)*(1.-smoothstep(.12,.45,p)):step(.45,p)*p*step(.45,fract(clock*.09+emissive*7.));
      lamps=paint*(.3+2.7*flash);
    }else if(emissive==0.){
      vec2 tile=grid/vec2(128.,64.), seam=abs(fract(tile+.5)-.5), px=max(fwidth(tile),vec2(.0001));
      vec2 lines=1.-smoothstep(vec2(0.),px+.01,seam);
      float seen=1.-smoothstep(.2,.8,max(px.x,px.y));
      panel=mix(.95,mix(.89,1.,hash(mod(floor(tile),vec2(82.,97.)))),seen)*(1.-.3*max(lines.x,lines.y)*seen);
    }
#ifdef SKIN
    lamps*=dim;
    if(bare>0.&&wide<0.){
      vec2 size=vec2(${(JOINT / 128).toFixed(4)},52.), tile=floor(skin/size);
      tile.x=mod(tile.x,128.);
      float blur=smoothstep(.3,.9,max(skinPx.x/size.x,skinPx.y/size.y));
      float plate=mix(step(bare*1.01,hash(tile+.5)),1.-bare,blur);
      float every=${(JOINT / 72).toFixed(4)};
      float frames=max(across(skin.x-.5*every,every,6.,skinPx.x),across(skin.y,76.,3.5,skinPx.y));
      // From far off it is a dark lattice, thin enough to see that it is not done.
      frames=mix(frames,.55,smoothstep(.12,.5,skinPx.x/every));
      there=max(plate,frames);
      // Some plates have only their first coat, and from inside there is no paint at all.
      vec3 raw=mix(vec3(.3,.33,.38),vec3(.42,.2,.12),step(.72,hash(tile+7.3)));
      bool inside=dot(N,v)<0.;
      float first=inside?1.:step(1.-.75*bare,hash(tile+3.1));
      float skinned=plate>frames?first:1.;
      base=mix(base,raw,mix(skinned,bare,blur)*(1.-.35*blur));
      if(inside)lamps*=0.;
      // The lamps of those who work on it.
      vec2 lot=vec2(${(JOINT / 24).toFixed(4)},170.), at=fract(skin/lot+hash(floor(skin/lot))*.4)-.5;
      float lampPx=max(skinPx.x,skinPx.y), r=max(3.5,.75*lampPx);
      float dot_=(1.-smoothstep(r-.5*lampPx,r+.5*lampPx,length(at*lot)))*step(.45,hash(mod(floor(skin/lot),vec2(24.,97.))+.9));
      dot_*=bare*(1.-smoothstep(.12,.35,lampPx/170.));
      lamps+=vec3(1.,.74,.38)*1.7*dot_;
      there=max(there,dot_);
      if(there<.1)discard;
    }else if(bare>0.){
      base=mix(base,vec3(.3,.32,.37),bare); there=1.-.62*bare;
    }
#endif
    vec3 c=base*light*panel+lamps+vec3(.48,.62,.75)*(highlight*.4+.12*pow(max(0.,1.-abs(dot(n,v))),3.)*mix(.3,1.,day));
    // A line drawn thicker than it is shines, as a thing so large would.
#ifdef SKIN
    float shine=slight*dim;
#else
    float shine=slight;
#endif
    c=mix(c,c*1.3+vec3(.1,.13,.17)*mix(.55,1.,day),shine);
    float whole=(wide<0.?1.:slight*clamp(wide+.5-abs(edge),0.,1.))*there;
    if(whole<=0.)discard;
    gl_FragColor=vec4(c,opacity*whole);
    #include <colorspace_fragment>
  }`;

/** What the view knows of the picture it is drawing. */
export interface RingView {
  place: RingPlace;
  /** Where the berth or the joint is in the scene, from the ship, in metres. Left out, where `place` has it. */
  berth?: Vector3;
  /** How the station there is turned. */
  station?: Quaternion;
  /** The ship, in the scene, and units of the scene to a metre. */
  ship: Vector3;
  scale: number;
  /** How deep in the scene the middle of the Earth stands, and how far off it is, in kilometres. */
  depth: number;
  earthKm: number;
  /** From the Sun to the ship, in kilometres. */
  origin: Vector3;
  /** Pixels to a unit of slope. */
  focal: number;
  opacity: number;
  /** Seconds of the screen since the last picture. None for a reader who wants things to keep still. */
  dt: number;
  /** How many stages of it are closed. Left out: none. */
  stage?: number;
}

export type EarthRing = ReturnType<typeof makeEarthRing>;
export function makeEarthRing() {
  const shared = {
    base: { value: new Vector3() },
    inward: { value: new Vector3() },
    along: { value: new Vector3() },
    pole: { value: new Vector3() },
    sunward: { value: new Vector3() },
    foot: { value: new Vector2() },
    nearScale: { value: 1 },
    farScale: { value: 1 },
    lid: { value: 12 },
    deepest: { value: 200 },
    pixel: { value: 0.001 },
    opacity: { value: 1 },
    clock: { value: 0 },
    sites: { value: sitesFrom(0).map(([from, to]) => new Vector2(from, to)) },
  };
  const paints: ShaderMaterial[] = [];
  const root = new Group();
  root.name = 'The Ring';
  function part(
    geometry: InstancedBufferGeometry,
    own: {
      thin?: number;
      reach?: number;
      line?: boolean;
      tape?: boolean;
      skin?: boolean;
      bridge?: boolean;
      grey?: boolean;
      lamplit?: number;
      ship?: boolean;
      hold?: boolean;
    } = {},
  ) {
    const clear = !!own.line || !!own.tape;
    const material = new ShaderMaterial({
      side: DoubleSide,
      vertexColors: !clear,
      // The band and its line, which are open where it is still being built.
      defines: own.skin || own.line ? { SKIN: '' } : {},
      alphaToCoverage: !!own.skin,
      // What covers an edge only partly must not leave a hole in the picture behind it.
      blending: own.skin ? CustomBlending : NormalBlending,
      blendSrc: OneFactor,
      blendDst: ZeroFactor,
      blendSrcAlpha: OneFactor,
      blendDstAlpha: OneFactor,
      uniforms: {
        ...shared,
        thin: { value: own.thin ?? 0 },
        reach: { value: own.reach ?? 0 },
        bridge: { value: own.bridge ? 1 : 0 },
        // The Navy's paint, which keeps its tones longer, and a hull that stands by itself.
        grey: { value: own.grey ? 1 : 0 },
        ship: { value: own.ship ? 1 : 0 },
        lamplit: { value: own.lamplit ?? 0 },
        // A car gets smaller with the distance, and stays where it is on its cable.
        hold: { value: own.hold ? 1 : 0 },
        many: { value: 0 },
        tape: { value: CABLE.tape },
        drop: { value: CABLE.z },
      },
      vertexShader: own.line ? lineShader : own.tape ? cableShader : vertexShader,
      fragmentShader: own.tape ? cableLight : fragmentShader,
      transparent: clear,
      depthWrite: !clear,
    });
    if (!clear) paints.push(material);
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    // Each camera that looks at the scene stands somewhere else.
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      shared.base.value
        .copy(anchor)
        .addScaledVector(from.setFromMatrixPosition(camera.matrixWorld).sub(ship), -1 / scale);
      material.uniformsNeedUpdate = true;
    };
    root.add(mesh);
    return mesh;
  }
  const from = new Vector3(),
    anchor = new Vector3(),
    ship = new Vector3(),
    lean = new Vector3();
  let scale = 1;

  const bayShape = taken('Ring/bay', bay),
    jointShape = taken('Ring/joint', joint),
    hubShape = taken('Ring/hub', hub),
    saucerShape = saucer(),
    postShape = post(),
    bridgeShape = bridge(),
    ribShape = rib(),
    farShape = farJoint(),
    beadShape = bead();
  const line = part(ribbon(), { line: true });
  const walls = part(taken('Ring/band', buildBand) as InstancedBufferGeometry, { skin: true });
  // An elevator hangs at each of the eight berths.
  const cable = part(row(tape(), 8), { tape: true });
  const bays = part(row(bayShape, 2 * HOUSES * BAYS), { reach: HOUSES * JOINT });
  const ribs = part(row(ribShape, 2 * NEAR * BAYS), { reach: NEAR * JOINT });
  const joints = part(row(jointShape, 2 * WHOLE_HUBS + 1), { reach: FAR * JOINT });
  const farJoints = part(row(farShape, 2 * FAR), { reach: FAR * JOINT });
  const beads = part(row(beadShape, 8), { thin: 0.9 });
  /** Whole numbers from `-far` to `far`, without those nearer than `from`. */
  const both = (from: number, far: number) =>
    Array.from({ length: 2 * far + 1 }, (_, i) => i - far).filter((i) => Math.abs(i) >= from);
  stand(
    ribs.geometry,
    both(1, NEAR * BAYS)
      .filter((i) => i % BAYS)
      .map((i) => (i * JOINT) / BAYS),
  );
  // Saucers a quarter of the way from tower to tower, and a mast half-way.
  const saucers = part(row(saucerShape, 4 * NEAR), { reach: NEAR * JOINT });
  const posts = part(row(postShape, 2 * NEAR), { reach: NEAR * JOINT });
  const great = part(row(hubShape, 1));
  const span = part(row(bridgeShape, 1), { bridge: true });
  stand(span.geometry, [0]);
  // The harbor of the Navy, and what goes round it.
  const harborShapes = harbors.map((name) =>
    taken(name, shapeOf(name)).rotateX(Math.PI / 2).translate(HARBOR.x, HARBOR.y, HARBOR.z),
  );
  const harbor = harborShapes.map((shape) => part(row(shape, 1), { reach: HARBOR_FAR * JOINT, grey: true }));
  const shapes = beside.map(([name, build]) => taken(name, build));
  const works = beside.map(([, , at, far], i) => part(row(shapes[i], at.length), { reach: far * JOINT, lamplit: 0.8 }));
  const hulls = squads.map(({ name, build }) => taken(name, build));
  const fleets = squads.map(({ name, movers }, i) => {
    const grey = name.startsWith('Navy/');
    const mesh = part(row(hulls[i], movers.length), {
      reach: HARBOR_FAR * JOINT,
      grey,
      lamplit: 0.8,
      ship: true,
      hold: movers === cars,
    });
    for (const [name, size] of [
      ['spot', 4],
      ['turn', 4],
      ['burn', 1],
    ] as const)
      mesh.geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(size * movers.length), size));
    return mesh;
  });
  const navy = [...harbor, ...fleets];
  /** Seconds since she came to the Ring, for all that moves about the harbor. */
  let watch = 0,
    sailed = NaN;
  function sail() {
    if (sailed === watch) return;
    sailed = watch;
    fleets.forEach(({ geometry }, i) => {
      const { spot, turn, burn } = geometry.attributes as Record<string, InstancedBufferAttribute>;
      squads[i].movers.forEach((move, n) => move(watch, { spot, turn, burn }, n));
      spot.needsUpdate = turn.needsUpdate = burn.needsUpdate = true;
    });
  }
  /** The joint it is hung from, and the great tower that is nearest to it, in joints from there. */
  let hung = NaN,
    ahead = 0,
    closed = 0,
    whole: boolean | undefined;
  function hang(place: RingPlace, range: number, stage: number) {
    const past = place.joint % JOINTS_A_BERTH,
      tower = past > JOINTS_A_BERTH / 2 ? JOINTS_A_BERTH - past : -past;
    great.visible = Math.abs(tower) <= GREAT && range < GREAT * JOINT;
    if (hung === place.joint && whole === great.visible && closed === stage) return;
    closed = stage;
    hung = place.joint;
    ahead = tower;
    whole = great.visible;
    // Nothing that is finished stands where it is still being built.
    const done = (joints: number) => bareAt(hung + joints, stage) < 0.02;
    const open = sitesFrom(hung, stage);
    open.forEach(([from, to], i) => shared.sites.value[i].set(from, to));
    const near = open.filter(([from, to]) => from < BAND && to > -BAND).length;
    for (const [mesh, many] of [
      [walls, near],
      [line, open.length],
    ] as const)
      mesh.material.uniforms.many.value = many;
    const shares = (parts: number, far: number, which: (i: number) => boolean) =>
      both(1, far * parts)
        .filter((i) => which(i) && done(i / parts))
        .map((i) => (i * JOINT) / parts);
    stand(
      bays.geometry,
      shares(BAYS, HOUSES, (i) => i % BAYS !== 0),
    );
    stand(
      saucers.geometry,
      shares(4, NEAR, (i) => i % 2 !== 0),
    );
    stand(
      posts.geometry,
      shares(4, NEAR, (i) => i % 4 !== 0 && i % 2 === 0),
    );
    // The simple shape of a great tower, except where the whole of it stands.
    stand(
      beads.geometry,
      Array.from({ length: 8 }, (_, i) => (ahead + i * JOINTS_A_BERTH) * JOINT).slice(whole ? 1 : 0),
    );
    const small = (from: number, far: number) =>
      both(from, far)
        .filter((i) => i !== ahead && done(i))
        .map((i) => i * JOINT);
    stand(joints.geometry, small(0, WHOLE_HUBS));
    stand(farJoints.geometry, small(WHOLE_HUBS + 1, FAR));
    if (whole) stand(great.geometry, [ahead * JOINT]);
    for (const mesh of navy) stand(mesh.geometry, patrolled(mesh, ahead * JOINT));
    works.forEach((mesh, i) =>
      stand(
        mesh.geometry,
        beside[i][2].map((at) => (ahead + at) * JOINT),
      ),
    );
    stand(
      cable.geometry,
      Array.from({ length: 8 }, (_, i) => (ahead + i * JOINTS_A_BERTH) * JOINT + CABLE.x),
    );
  }

  root.visible = false;
  return {
    root,
    /** Draw it from where she is. Says whether anything on it moves. */
    show(view: RingView) {
      const { place, station } = view;
      root.visible = view.opacity > 0.004;
      if (!root.visible) return false;
      const { inward, along, pole } = shared;
      inward.value.fromArray(place.inward);
      along.value.fromArray(place.along);
      pole.value.fromArray(place.pole);
      anchor.fromArray(place.from);
      span.visible = !!place.port && !!station;
      if (place.port) {
        if (view.berth) anchor.copy(view.berth);
        anchor.addScaledVector(inward.value, RING_ASIDE.inward).addScaledVector(pole.value, RING_ASIDE.north);
      }
      if (place.port && station) {
        // The mast of the station ends here, whichever way it leans.
        lean.set(0, stationMast(place.port), 0).applyQuaternion(station);
        shared.foot.value.set(lean.dot(inward.value) - RING_ASIDE.inward, lean.dot(pole.value) - RING_ASIDE.north);
      }
      ship.copy(view.ship);
      scale = view.scale;
      shared.sunward.value.copy(view.origin).negate().normalize();
      shared.nearScale.value = scale;
      shared.farScale.value = view.depth / (view.earthKm * 1000);
      // In front of the Earth, and behind everything that is near.
      shared.lid.value = 0.86 * view.depth * Math.max(0.05, 1 - RING_RADIUS / 2150 / view.earthKm);
      // The far side of it, which nothing may cut off.
      shared.deepest.value = 2.7 * view.depth;
      shared.pixel.value = 1 / view.focal;
      shared.opacity.value = view.opacity;
      shared.clock.value += view.dt;
      const range = anchor.length();
      hang(place, range, view.stage ?? 0);
      // Each only where it can be made out. All of it has sunk into the band by then, so nothing jumps.
      walls.visible = RING_TALL * view.focal > LINE_TAKES_OVER * range;
      bays.visible = range < HOUSES * JOINT;
      ribs.visible = saucers.visible = posts.visible = range < NEAR * JOINT;
      span.visible &&= range < 4 * JOINT;
      joints.visible = farJoints.visible = range < FAR * JOINT;
      const manned = Math.abs(ahead) < HARBOR_FAR && range < HARBOR_FAR * JOINT;
      // With the harbour side closed the cranes are gone, and so are the rafts and their tugs.
      navy.forEach((mesh, i) => { mesh.visible = manned && (!closed || squads[i - harbor.length]?.name !== 'Ring/tug'); });
      works.forEach((mesh, i) => { mesh.visible = (!closed || beside[i][0] === 'Ring/lift') && Math.abs(ahead) < 2 * HARBOR_FAR && range < HARBOR_FAR * JOINT; });
      if (manned) {
        watch += view.dt;
        sail();
      }
      const clear = view.opacity < 1;
      for (const paint of paints)
        if (paint.transparent !== clear) {
          paint.transparent = clear;
          if (paint === walls.material) {
            paint.alphaToCoverage = !clear;
            paint.blending = clear ? NormalBlending : CustomBlending;
          }
          paint.needsUpdate = true;
        }
      return ribs.visible && view.dt > 0;
    },
    hide() {
      root.visible = false;
    },
    dispose() {
      for (const mesh of root.children) (mesh as Mesh).geometry.dispose();
      for (const shape of [
        bayShape,
        ribShape,
        jointShape,
        farShape,
        beadShape,
        hubShape,
        saucerShape,
        postShape,
        bridgeShape,
        ...harborShapes,
        ...shapes,
        ...hulls,
      ])
        shape.dispose();
      for (const paint of [...paints, line.material, cable.material]) paint.dispose();
    },
  };
}

/** The old piers, and the Roads one level below them. */
const harbors = ['Navy/yard', 'Navy/roads'];
const harborParts = [...navyShapes, ...roadShapes()];
const shapeOf = (name: string) => harborParts.find(([n]) => n === name)![1];
/** All the ships of a patrol are counted from the same great tower. */
const patrolled = (mesh: Mesh, s: number) =>
  Array.from({ length: (mesh.geometry.attributes.arc as InstancedBufferAttribute).count }, () => s);
const buildBand = () => band(section, about());

/** Makes its shapes ahead of the view, one at a time. */
export function* ringParts(): Generator<void> {
  for (const [name, build] of [
    ['band', buildBand],
    ['bay', bay],
    ['joint', joint],
    ['hub', hub],
  ] as const) {
    stock('Ring/' + name, build);
    yield;
  }
  for (const [name, build] of [...harborParts, ...beside, ...squads.map(({ name, build }) => [name, build] as const)]) {
    stock(name, build);
    yield;
  }
}
