import {
  CanvasTexture,
  PlaneGeometry,
  MeshBasicMaterial,
  SRGBColorSpace,
  BufferGeometry,
  DoubleSide,
  Mesh,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type Object3D,
  type PerspectiveCamera,
} from 'three';
import type { Berth } from '../lib/flight/ship-docking';
import { TAU } from '../lib/astro/constants';
import { armSpacing, axial, stationScale } from './docking';
export { stationReference, stationScale } from './docking';
import { makeMiningYard } from './mining-yard';
import { miningBerth, shiftSeconds, type ShiftView } from './mining-shift';
import { followsSun, SUN_SHAFT, sunHeads } from './lagrange-works';
import { surveyBuoy } from './lagrange-modules';
import { attachModules } from './station-modules';
import { designFor, facilityKey, hasModule } from './facilities';
import { stock, taken } from './shelf';
import type { Port } from './ship-ports';
import type { MapHit } from './ship-rendezvous';
import { paneLights, ROUND, StationKit, strobe, type P } from './station-kit';
import { makeMoored, stockMoored } from './moored-ships';

const silver = 0xc3d2e0,
  white = 0xedf5ff,
  blue = 0x51718a,
  graphite = 0x233349,
  rubber = 0x0a1525,
  glass = 0x18304c;
const ice = 0x82faff,
  warm = 0xffc270,
  red = 0xff4821;
// Photovoltaic paint. The shader recognises these two blues as cells.
const cellPaint = [0x29508e, 0x244481],
  busBar = 0x709acf;
// One pane per deck: six to eight metres wide and four to six tall,
// depending on the station's scale.
const decks = { u: 1.5, v: 1.05 };

export const rimRadius = (port: Port) =>
  designFor(port) === 'habitat' ? 119 : designFor(port) === 'terminal' ? 144 : 100;

// Metres in the ship's local frame. The berth is at the origin, the docking
// arm runs outboard from the port rail, and the wheel turns around +Y.
// Bake the fittings into one vertex-coloured mesh, including the lights.
// Round parts are swept, so a low `detail` only thins their segments.
// Heads that follow the Sun are left out where the view turns them itself.
export function stationGeometry(port: Port, reserveSlip: Berth | boolean = false, twinArms = true, detail = 1, setback = 0, heads = true) {
  const k = new StationKit(detail);
  const { color: trim } = port;
  const type = designFor(port);
  const ring = rimRadius(port);
  const wheel = hasModule(port, 'wheel'),
    wings = hasModule(port, 'solar');
  const metres = stationScale(port);
  // Nobody is in a buoy: no arms, no service hub and no pier.
  if (type === 'buoy') {
    surveyBuoy(port, k);
    return k.geometry();
  }
  const center = 222;
  // Below the flare one grid unit is a metre across but `metres` along the
  // boom, so lamps there are flattened to come out round.
  const lamp = (x: number, y: number, z: number, r: number, tone: number, glow = 2) =>
    k.ball(x, y, z, r, tone, glow, y < 142 ? (1 + (metres - 1) * Math.max(0, (y - 46) / 96)) / metres : 1);

  function fork() {
    // A soft-capture collar meets the port rail. Behind it are the bellows,
    // eight telescoping stages and the paired transfer lines.
    k.lathe(
      [0, 0, 0],
      'y',
      [
        [6, 21, white, 0],
        [10.2, 21],
        [11.2, 22],
        [11.2, 25.4],
        [10.2, 26.4],
      ],
      white,
    );
    k.lathe(
      [0, 0, 0],
      'y',
      Array.from({ length: 13 }, (_, i) => [9.4 + (i % 2) * 0.9, 26.4 + i * 0.7]),
      rubber,
      { crease: 4 },
    );
    k.hoop(11.6, 23.7, 0.4, ice, 1.7, 5);
    const boom: number[][] = [[9.4, 34.8, graphite, 0]];
    for (let j = 0; j < 8; j++) {
      const y = 36 + 21 * j,
        r = 7.6 + 0.32 * j;
      boom.push(
        [r, y, j % 2 ? blue : silver, 0],
        [r, y + 14.5],
        [r + 1.6, y + 15, j === 0 ? ice : j % 3 === 1 ? trim : graphite, j === 0 ? 1 : 0],
        [r + 2.6, y + 15.6],
        [r + 2.6, y + 18.6],
        [r + 1.6, y + 19.4],
        [r + 0.8, y + 19.8, graphite, 0],
      );
    }
    boom.push([10.2, 204], [10.2, 206], [8, 207.5], [4, 208.2], [0, 208.3]);
    k.lathe([0, 0, 0], 'y', boom, graphite);
    for (const s of [-1, 1]) {
      k.tube([s * 13.4, 33, 0], [s * 13.4, 190, 0], 2.1, blue, { sides: k.seg(10) });
      k.tube([s * 13.4, 190, 0], [s * 7, 200, 0], 1.8, blue, { sides: k.seg(8) });
      lamp(s * 13.4, 190, 0, 2.7, silver, 0);
      for (let i = 0; i < 7; i++) {
        const y = 53 + i * 21;
        k.tube([s * 8, y, 0], [s * 13.4, y, 0], 0.8, silver, { sides: 5 });
        k.collar([s * 13.4, y, 0], 'y', 2.1, 1.5, 0.8, silver);
      }
      // Capture latches bear on the hull on either side of the collar.
      k.pod(s * 14.6, 40, 0, 8.4, 38, 12.4, white, { round: 0.5 });
      k.pod(s * 14.6, 28, 0, 9.4, 6, 13.4, trim, { round: 0.5, bevel: 0.6 });
      for (const face of [-1, 1]) k.box(s * 14.6, 34, face * 6.35, 4.6, 9, 0.5, ice, 0, 1.8);
      lamp(s * 14.6, 60, 0, 1.4, warm);
    }
  }
  fork();
  const secondStart = k.count;
  if (twinArms) fork();
  const secondEnd = k.count;

  // The service hub: a sealed throat for the boom, six banded decks with
  // their own windows, then a shoulder, a neck and the beacon mast.
  const hub: number[][] = [
    [0, 149.2, white, 0],
    [15.6, 149.2],
    [17, 150.6],
    [17, 153],
    [21.4, 153.4, rubber, 0],
    [22, 156.4],
    [24.6, 157, blue, 0],
    [26.5, 160],
    [26.5, 163.4],
    [32.6, 164.4, graphite, 0],
    [33, 166],
  ];
  for (let i = 0; i < 6; i++) {
    const y = 166 + 22 * i;
    const tone = i === 1 ? trim : i % 2 ? white : silver;
    hub.push(
      [34.4, y, tone, 0],
      [36, y + 1.4],
      [36, y + 4.4, tone, i === 1 ? 0 : -1],
      [36, y + 11.6, tone, 0],
      [36, y + 14.6],
      [34.4, y + 16],
      [33, y + 16.6, graphite, 0],
      [33, y + 22],
    );
  }
  hub.push(
    [30.5, 300.5, white, 0],
    [22.5, 304.5],
    [17, 306.5],
    [16.4, 308],
    [16.4, 314],
    [14, 317.4, blue, 0],
    [7, 320.4],
    [3.4, 322, silver, 0],
    [3, 324],
    [2.1, 368],
    [0, 368],
  );
  k.lathe([0, 0, 0], 'y', hub, white, { cells: decks });
  k.hoop(19.6, 151.4, 0.5, ice, 1.6, 5);
  lamp(0, 369.6, 0, 2.6, red, strobe(0));
  for (let i = 0; i < 6; i++) {
    const a = (TAU * (i + 0.5)) / 6;
    k.tube([14.6 * Math.cos(a), 314, 14.6 * Math.sin(a)], [17.5 * Math.cos(a), 331 + (i % 3) * 5, 17.5 * Math.sin(a)], 0.34, silver, {
      sides: 3,
      r2: 0.12,
    });
  }
  for (let j = 0; j < 4; j++) {
    const y = 197 + j * 23;
    // Avionics bays face away from the sign; sensor pods flank it.
    k.pod(0, y, -37, 25, 15, 9, graphite, { round: 0.5 });
    k.box(0, y, -41.7, 15, 2.2, 0.5, warm, 0, 1.3);
    for (const s of [-1, 1]) {
      k.pod(s * 31, y, 19, 11, 13, 11, white, { round: 0.6 });
      k.tube([s * 36, y, 19], [s * 38.2, y, 19], 2.6, rubber, { sides: k.seg(10), caps: true });
    }
  }
  for (const s of [-1, 1]) {
    const aim: P = [s * 0.8, -0.45, -0.4];
    k.tube([s * 15, 311, -3], [s * 21, 310, -6], 0.9, silver, { sides: 5 });
    k.dish([s * 21, 310, -6], aim, 7.5, 2.2, white, silver);
  }

  // One closed section for a pressurised rim: tread outside, glazing
  // toward the hub and windows on both walls. Each sector is its own sweep
  // so the paint can alternate, with a bulkhead frame over every joint.
  function rim(radius: number, y: number, a: number, b: number, sectors: number, paint: (i: number) => number) {
    const corner = Math.min(a, b) * 0.48;
    const section = (grow: number, wall: number): number[][] => {
      const arc = (cx: number, cy: number, from: number) =>
        [1, 2].map((i) => {
          const t = from + (Math.PI / 2) * (i / 3);
          return [radius + cx + (corner + grow) * Math.cos(t), y + cy + (corner + grow) * Math.sin(t)];
        });
      const p = a - corner,
        q = b - corner;
      return [
        [radius + a + grow, y - q, grow ? wall : graphite, 0],
        [radius + a + grow, y + q, wall, 0],
        ...arc(p, q, 0),
        [radius + p, y + b + grow, wall, grow ? 0 : -1],
        [radius - p, y + b + grow, wall, 0],
        ...arc(-p, q, Math.PI / 2),
        [radius - a - grow, y + q, grow ? wall : glass, grow ? 0 : -1.5],
        [radius - a - grow, y - q, wall, 0],
        ...arc(-p, -q, Math.PI),
        [radius - p, y - b - grow, wall, grow ? 0 : -1],
        [radius + p, y - b - grow, wall, 0],
        ...arc(p, -q, Math.PI * 1.5),
      ];
    };
    const span = TAU / sectors,
      gap = span * 0.035;
    const steps = Math.max(2, k.seg(96 / sectors, 2));
    for (let i = 0; i < sectors; i++) {
      k.lathe([0, 0, 0], 'y', section(0, paint(i)), white, {
        start: i * span + gap,
        sweep: span - 2 * gap,
        steps,
        cells: decks,
        closed: true,
      });
      k.lathe([0, 0, 0], 'y', section(1.3, i % 4 ? silver : graphite), silver, {
        start: i * span - gap * 1.4,
        sweep: gap * 2.8,
        steps: 1,
        closed: true,
        caps: true,
      });
    }
    for (const side of [-1, 1]) k.hoop(radius + a + 0.5, y + side * b * 0.45, 0.9, graphite, 0, 5);
    k.hoop(radius - a - 0.8, y, 0.55, ice, 1.6, 5);
  }

  if (wheel) {
    const sectors = type === 'habitat' ? 32 : 24;
    const span = TAU / sectors;
    rim(ring, center, 10.5, 16, sectors, (i) => (i % 4 === 1 ? trim : i % 2 ? white : silver));
    if (type === 'habitat') {
      // A second, slimmer deck ring rides above the first.
      rim(ring, center + 37, 8, 11, sectors, (i) => (i % 4 === 3 ? trim : i % 2 ? silver : white));
      k.hoop(ring + 9.4, center + 37, 1.6, white, 0, 6);
    }
    for (let i = 0; i < sectors; i += 4) {
      const a = i * span,
        c = Math.cos(a),
        s = Math.sin(a);
      const out: P = [c, 0, s];
      const at = (r: number, y = center): P => [r * c, y, r * s];
      const reach = ring - 10.5;
      // A pressurised spoke with fairings, a lift car and guy rods.
      k.tube(at(35), at(reach), 5.2, i % 8 ? silver : white, { sides: k.seg(14) });
      k.lathe(at(0), out, [[9.4, 34], [9.4, 38], [6.6, 45], [5.2, 48]], blue);
      k.lathe(at(0), out, [[5.2, reach - 13], [7.6, reach - 6], [9.4, reach - 2], [9.4, reach + 1]], blue);
      k.capsule(at(35 + (reach - 35) * (i % 8 ? 0.42 : 0.66)), out, 7.2, 17, trim, { head: 0.8 });
      k.tube(at(47, center - 5.7), at(reach - 12, center - 5.7), 0.5, ice, { sides: 4, glow: 1.4 });
      for (const side of [-1, 1])
        k.tube(at(31, center + side * 50), at(reach + 3, center + side * 13), 0.7, silver, { sides: 4 });
      // Rim node and its outward docking port.
      k.pod(ring * c, center, ring * s, 26, 42, 12, graphite, { angle: a, round: 0.55 });
      for (const side of [-1, 1]) k.pod(ring * c, center + side * 17, ring * s, 27, 3, 13, trim, { angle: a, round: 0.55, bevel: 0.5 });
      // The rotary joints of the solar wings take the two ports on their axis.
      if (!(wings && Math.abs(s) < 0.01))
        k.lathe(
        at(0),
        out,
        [
          [4.6, ring + 13, trim, 0],
          [6.4, ring + 14.4],
          [6.4, ring + 19],
          [5, ring + 20, rubber, 0],
          [5, ring + 21.4],
          [0, ring + 21.4],
        ],
        trim,
      );
      k.ball(...at(ring + 22.4), 1.6, red, 2);
      // A shuttle on every other port gives the rim its scale.
      if (i % 8 === 4 || (wings && Math.abs(s) < 0.01)) {
        const berth = wings && Math.abs(s) < 0.01 ? at(ring - 2, center - 27) : at(ring + 27.4);
        const nose: P = wings && Math.abs(s) < 0.01 ? [0, -1, 0] : out;
        k.capsule(berth, nose, 2.3, 10.5, white, { head: 1.5, steps: k.seg(10) });
        k.collar(berth, nose, 2.3, 0.9, 0.35, warm);
        for (const side of [-1, 1]) {
          const pod: P = [berth[0] - s * side * 3.1, berth[1], berth[2] + c * side * 3.1];
          k.capsule(pod, nose, 0.95, 5, graphite, { head: 1.2, steps: 6 });
        }
      }
      if (type === 'habitat') {
        k.tube(at(ring, center + 15), at(ring, center + 27), 2.2, silver, { sides: 8 });
        k.tube(at(35, center + 37), at(ring - 7, center + 37), 2.8, silver, { sides: k.seg(10) });
      }
    }
  } else {
    // Without a rim, an outrigger carries the call sign clear of the hub.
    k.truss([0, center - 23, 32], [0, center - 23, ring - 9], 11, blue);
    k.tube([0, center - 23, 30], [0, center - 23, ring - 9], 2.6, silver, { sides: 8 });
  }
  attachModules(port, ring, k, reserveSlip === true ? 'slip-2' : reserveSlip || undefined);

  // Mineral terminals have a twin gantry, removable ore drums and two
  // loader booms behind the wheel, clear of the approach corridor.
  if (type === 'mining') {
    for (const side of [-1, 1]) {
      const x = side * 57;
      for (const rail of [-13, 13]) {
        k.truss([x + rail, center, 0], [x + rail, center + 124, 0], 6.5, graphite, { bays: 10 });
        k.pod(x + rail, center + 104, 0, 7, 20, 9, trim, { round: 0.5 });
      }
      for (let row = 0; row < 3; row++) {
        const y = center + 40 + row * 28;
        k.capsule([x, y, 0], 'z', 12, 54, blue, { head: 0.5 });
        for (const z of [-19, 19]) {
          k.collar([x, y, z], 'z', 12.1, 7, 1.5, row === 1 ? silver : trim);
          for (const rib of [-5, 0, 5]) k.collar([x, y, z + rib], 'z', 13.5, 0.7, 0.7, graphite);
        }
      }
      k.pod(x, center + 123, 0, 34, 10, 19, white, { round: 0.5 });
      k.truss([x, center + 123, -71], [x, center + 123, 71], 8, warm, { bays: 14 });
      for (const z of [-67, 67]) {
        k.pod(x, center + 110, z, 13, 34, 10, graphite, { round: 0.5 });
        k.pod(x, center + 96, z, 20, 10, 11, trim, { round: 0.5 });
        k.box(x, center + 90.4, z, 8, 1, 8, ice, 0, 2);
      }
    }
  }

  // Backlit call sign with its end posts and floodlights.
  k.pod(0, center - 25, ring, 78, 17, 20, blue, { round: 0.3, bevel: 0.8 });
  for (const s of [-1, 1]) {
    k.pod(s * 39.5, center - 25, ring, 5, 19, 23, trim, { round: 0.6 });
    k.ball(s * 39.5, center - 35.4, ring + 8, 1.5, ice, 2);
  }

  if (wings) {
    const relay = type === 'relay';
    if (!wheel) {
      k.tube([-(ring + 12), center, 0], [ring + 12, center, 0], 5.5, blue, { sides: k.seg(14) });
      k.tube([0, center, 4 - ring], [0, center, ring + 4], 3.6, white, { sides: k.seg(10) });
    }
    // A lattice boom carries each wing: rotary joints, thin photovoltaic
    // leaves on stayed masts and a running light at the tip.
    for (const side of [-1, 1]) {
      const start = ring + 22;
      const cols = relay ? 4 : 3;
      const tip = side * (start + cols * 31 + 15);
      k.truss([side * (ring + 21), center, 0], [tip, center, 0], 9, white, { bays: cols * 4 });
      k.tube([side * (ring + 10), center, 0], [tip, center, 0], 1.7, silver, { sides: 6 });
      for (let i = 0; i < 5; i++) {
        const x = side * (ring + 10.5 + i * 2.2);
        k.tube([x, center, 0], [x + side * 2.2, center, 0], 7.6, i % 2 ? graphite : warm, {
          sides: k.seg(16),
          caps: i % 4 === 0,
        });
      }
      for (let i = 0; i < cols; i++) {
        const at = side * (start + 15 + i * 31);
        k.lathe(
          [at, center, 0],
          'x',
          [
            [0, -6],
            [6.4, -6],
            [7.6, -4.6],
            [7.6, 4.6],
            [6.4, 6],
            [0, 6],
          ],
          i % 2 ? trim : graphite,
        );
        for (const face of [-1, 1]) {
          const height = (relay ? 92 : 70) - (i === cols - 1 ? 12 : 0);
          const z = face * (14 + height / 2),
            edge = face * (14 + height);
          k.tube([at, center, face * 6], [at, center, edge], 0.9, warm, { sides: 5 });
          for (const e of [-1, 1]) k.tube([at, center, face * 8], [at + e * 13, center, face * 15], 0.5, silver, { sides: 4 });
          k.box(at, center, z, 28, 0.9, height, blue);
          k.box(at, center, z, 26.6, 1.3, height - 1.6, cellPaint[i % 2]);
          for (let j = 1; j < 7; j++) k.box(at, center, face * (14 + (j * height) / 7), 26.6, 1.5, 0.5, busBar);
          k.tube([at - 14, center, edge], [at + 14, center, edge], 0.8, silver, { sides: 5, caps: true });
        }
      }
      k.pod(tip, center, 0, 6, 11, 13, trim, { round: 0.6 });
      k.ball(tip + side * 4.2, center, 0, 2.2, side > 0 ? red : ice, 2);
      // Lattice mast with whip antennas and a steerable dish. Habitats
      // give this side of the rim to their gardens.
      if (hasModule(port, 'gardens')) continue;
      const far = side * (ring + 70);
      k.truss([0, center, side * (ring + 9)], [0, center, side * (ring + 46)], 5.5, silver, { bays: 7 });
      k.tube([0, center, side * (ring + 46)], [0, center, far], 0.9, white, { sides: 5, r2: 0.4 });
      k.ball(0, center, far + side * 0.8, 1.7, red, 2);
      k.tube([-15, center, side * (ring + 31)], [15, center, side * (ring + 31)], 1.1, blue, { sides: 6 });
      for (const e of [-1, 1])
        k.tube([e * 14, center, side * (ring + 30)], [e * 14, center, side * (ring + 58)], 0.45, silver, {
          sides: 4,
          r2: 0.2,
        });
      k.tube([0, center, side * (ring + 40)], [0, center - 7, side * (ring + 42)], 0.9, silver, { sides: 5 });
      k.dish([0, center - 7, side * (ring + 42)], [0, -0.76, side * 0.65], 9, 2.6, white, silver);
    }
  }

  if (heads && followsSun(port)) {
    const from = k.count;
    sunHeads(port, k);
    k.warp(from, k.count, (x, y, z) => [x, y + SUN_SHAFT, z]);
  }
  k.warp(0, k.count, (x, y, z) => {
    const taper = 1 + (metres - 1) * Math.max(0, Math.min(1, (y - 46) / 96));
    return [x * taper, axial(y, metres), z * taper];
  });
  // Retract both telescoping booms to make room for a pier. The cross-members
  // and everything from the service hub upwards stay at their original height.
  if (setback) {
    const joint = axial(145, metres);
    k.warp(0, secondEnd, (x, y, z) => [x, y + setback * Math.max(0, (joint - y) / (joint - 21)), z]);
  }
  k.warp(secondStart, secondEnd, (x, y, z) => [x, y, z - armSpacing]);
  // Twin cross-members are built directly in metres so every station
  // has the same clearance between the two transfer arms.
  if (twinArms)
    for (const y of [145, 178]) {
      const joint = axial(y, metres);
      k.truss([0, joint, -34], [0, joint, 34 - armSpacing], 46, graphite, { bays: 8, rod: 3 });
      k.tube([0, joint, 0], [0, joint, -armSpacing], 13, silver, { sides: k.seg(14) });
      for (let j = 1; j < 6; j++) {
        const z = (-armSpacing * j) / 6;
        k.tube([0, joint, z - 5], [0, joint, z + 5], 14.4, ice, { sides: k.seg(14), glow: 1.6 });
      }
      for (const z of [0, -armSpacing])
        k.lathe(
          [0, joint, z],
          'y',
          [
            [9.6 * metres, -26],
            [12.4 * metres, -26],
            [13.4 * metres, -19],
            [13.4 * metres, 19],
            [12.4 * metres, 26],
            [9.6 * metres, 26],
          ],
          trim,
        );
    }
  return k.geometry();
}

export function stationMaterial(sunlight: Vector3) {
  return new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    uniforms: { sun: { value: sunlight }, clock: { value: 0 } },
    vertexShader: `
      uniform float clock;
      attribute float glow, turns;
      attribute vec2 cell;
      varying vec3 paint, N, eye, local, spot;
      varying vec2 grid;
      varying float emissive;
      void main(){
        vec3 way=normal;
        spot=position;
        // Ships at their moorings are one shape, set down many times.
        #ifdef USE_INSTANCING
          spot=(instanceMatrix*vec4(spot,1.)).xyz;
          way=mat3(instanceMatrix)*way;
        #endif
        if(turns!=0.){
          float a=turns*clock*${(TAU / ROUND).toFixed(9)}, c=cos(a), s=sin(a);
          spot.xz=mat2(c,s,-s,c)*spot.xz;
          way.xz=mat2(c,s,-s,c)*way.xz;
        }
        vec4 p=modelViewMatrix*vec4(spot,1.);
        local=position;
        paint=color;
        emissive=glow;
        grid=cell;
        eye=-p.xyz;
        N=normalMatrix*way;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform float clock;
      varying vec3 paint, N, eye, local, spot;
      varying vec2 grid;
      varying float emissive;
      uniform vec3 sun;
      ${paneLights}
      // Lamps that flash once in a second and a half, and torches that spit in bursts. See station-kit.ts.
      float lampAt(float glow){
        if(glow<7.5)return max(glow,0.);
        float id=fract(glow);
        if(glow<9.5)return .25+2.6*(1.-smoothstep(.05,.2,fract(clock/1.5+id)));
        float busy=step(.45,hash(vec2(floor(clock/4.+id*9.),id*31.)));
        float beat=clock*7.+id*5.;
        return .12+busy*3.4*mix(hash(vec2(floor(beat),id)),hash(vec2(floor(beat)+1.,id)),fract(beat));
      }
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(eye);
        float key=max(0.,dot(n,sun));
        float highlight=pow(max(0.,dot(n,normalize(sun+v))),28.);
        float fill=max(0.,dot(n,normalize(vec3(-.25,.72,.6))));
        vec3 light=vec3(.095,.135,.21)+vec3(1.06,.96,.84)*key+vec3(.31,.43,.58)*fill;
        vec3 axis=abs(normalize(cross(dFdx(local),dFdy(local))));
        vec2 face = axis.y>.64 ? local.xz : axis.z>.64 ? local.xy : local.yz;
        bool cells=paint.r<.04 && paint.b>.16 && paint.g<.11;
        vec2 tile=face/(cells?vec2(2.6,3.):vec2(10.,6.));
        vec2 seam=abs(fract(tile+.5)-.5);
        vec2 pixel=max(fwidth(tile),vec2(.0001));
        vec2 lines=1.-smoothstep(vec2(.0),pixel+.025,seam);
        float noise=hash(floor(tile));
        float edge=max(lines.x,lines.y)*(1.-smoothstep(.2,.8,max(pixel.x,pixel.y)));
        float panel=mix(.75,1.,noise)*(1.-edge*.35);
        // Ice has no plates. It says so with a glow nothing else has: far-stations.ts.
        if(abs(emissive-.032)<.0015)panel=1.;
        if(cells)panel*=.54+.33*noise;
        float shadow=smoothstep(22.,64.,length(spot.xz)+abs(spot.y-194.)*.25);
        vec3 base=paint;
        vec3 lamps=paint*lampAt(emissive);
        if(emissive<0.)lamps=panes(grid,-emissive,base,panel);
        vec3 c=base*light*panel*(.68+.32*shadow)+lamps+vec3(.48,.62,.75)*(highlight*.4+.16*pow(max(0.,1.-abs(dot(n,v))),3.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** An optional set of berths fitted to the ends of the transfer arms, in station metres. */
export interface StationPier {
  setback: number;
  /** The shapes of the ships that lie there, one at a time. They are kept, and `make` finds them ready. */
  parts?: (port?: Port) => Generator<void>;
  make: (material: ShaderMaterial) => {
    root: Object3D;
    update: (port: Port, berth?: Berth, elapsed?: number) => void;
    /** What of it can be picked, and where in the picture that is. */
    spots?: (camera: PerspectiveCamera, width: number, height: number) => MapHit[];
    dispose: () => void;
  };
}

const stationKey = (port: Port, reserveSlip: Berth | false) =>
  facilityKey(port) + (reserveSlip ? '/' + reserveSlip : '');
const slipOf = (berth?: Berth) => (berth === 'slip-1' || berth === 'slip-2' ? berth : false);
/** Builds the station she is moored at ahead of the view that shows it. */
export function buildStation(port: Port, berth: Berth | undefined, setback = 0) {
  const slip = slipOf(berth);
  stock('Station/' + stationKey(port, slip) + '/' + setback, () => stationGeometry(port, slip, true, 1, setback, false));
  if (followsSun(port)) stock('Station/heads/' + designFor(port) + port.color, () => headGeometry(port));
}
/** Builds the ships that lie moored at a station, a class at a time. */
export const buildMoored = stockMoored;
/** What of a station follows the Sun, in metres, about the shaft it turns on. */
function headGeometry(port: Port) {
  const k = new StationKit();
  sunHeads(port, k);
  const metres = stationScale(port);
  k.warp(0, k.count, (x, y, z) => [x * metres, y * metres, z * metres]);
  return k.geometry();
}

export function makeStation({ twinArms = false, pier }: { twinArms?: boolean; pier?: StationPier } = {}) {
  const sunlight = new Vector3();
  const material = stationMaterial(sunlight);
  const mesh = new Mesh(new BufferGeometry(), material);
  const plate = document.createElement('canvas');
  plate.width = 512;
  plate.height = 128;
  const label = plate.getContext('2d')!;
  const map = new CanvasTexture(plate);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const sign = new Mesh(new PlaneGeometry(70, 16), new MeshBasicMaterial({ map }));
  sign.rotation.x = Math.PI / 2;
  mesh.add(sign);
  const berths = pier?.make(material);
  if (berths) mesh.add(berths.root);
  const moored = makeMoored(material);
  mesh.add(moored.root);
  let heads: Mesh | undefined;
  const toSun = new Vector3(),
    back = new Quaternion();
  let yard: ReturnType<typeof makeMiningYard> | undefined;
  let shift = 3;
  let current = '',
    callSign = '';
  return {
    mesh,
    sunlight,
    show(port: Port, berth?: Berth, elapsed?: number) {
      const buoy = designFor(port) === 'buoy';
      if (berths) berths.root.visible = !buoy;
      if (!buoy) berths?.update(port, berth, elapsed);
      if (port.name !== callSign) {
        callSign = port.name;
        label.fillStyle = '#0c1926';
        label.fillRect(0, 0, 512, 128);
        label.fillStyle = '#' + port.color.toString(16).padStart(6, '0');
        for (const y of [0, 119]) label.fillRect(0, y, 512, 9);
        label.font = 'bold 80px monospace';
        label.fillStyle = '#ddf7ff';
        label.textAlign = 'center';
        label.fillText(callSign.toUpperCase(), 256, 92, 478);
        map.needsUpdate = true;
        const scale = stationScale(port);
        // A buoy has no board to write on.
        sign.visible = !buoy;
        sign.scale.setScalar(scale);
        sign.position.set(0, axial(188, scale), rimRadius(port) * scale);
      }
      const reserveSlip = slipOf(berth);
      const key = stationKey(port, reserveSlip);
      if (key === current) return;
      mesh.geometry.dispose();
      const build = () => stationGeometry(port, reserveSlip, twinArms, 1, pier?.setback, false);
      mesh.geometry = twinArms ? taken('Station/' + key + '/' + (pier?.setback ?? 0), build) : build();
      mesh.name = port.name;
      moored.show(port);
      if (heads) {
        mesh.remove(heads);
        heads.geometry.dispose();
        heads = undefined;
      }
      if (followsSun(port)) {
        heads = new Mesh(taken('Station/heads/' + designFor(port) + port.color, () => headGeometry(port)), material);
        heads.position.y = axial(SUN_SHAFT, stationScale(port));
        mesh.add(heads);
      }
      yard?.dispose();
      const mine = miningBerth(port);
      yard = mine ? makeMiningYard(mine, stationScale(port)) : undefined;
      if (yard) mesh.add(yard.root);
      current = key;
    },
    /** Turn what follows the Sun. `way` leads there, in the frame the station itself is turned in. */
    face(way: Vector3) {
      if (!heads) return;
      toSun.copy(way).applyQuaternion(back.copy(mesh.quaternion).invert());
      // At rest they look along -Y.
      if (Math.hypot(toSun.x, toSun.y) > 1e-6) heads.rotation.z = Math.atan2(toSun.x, -toSun.y);
    },
    /** What about the pier can be picked, from the middle of the picture. */
    spots: (camera: PerspectiveCamera, width: number, height: number) => berths?.spots?.(camera, width, height) ?? [],
    advance(dt: number, reduced: boolean) {
      if (reduced) return false;
      const { clock } = material.uniforms;
      clock.value = (clock.value + dt) % ROUND;
      if (!yard) return false;
      shift = (shift + dt) % shiftSeconds;
      yard.update(shift);
      return true;
    },
    inspect(view: ShiftView, seconds: number, pivot: Vector3) {
      if (!yard) return false;
      yard.update(seconds);
      pivot.copy(yard.focus[view]);
      yard.root.localToWorld(pivot);
      return true;
    },
    dispose() {
      berths?.dispose();
      moored.dispose();
      heads?.geometry.dispose();
      yard?.dispose();
      mesh.geometry.dispose();
      material.dispose();
      sign.geometry.dispose();
      sign.material.dispose();
      map.dispose();
    },
  };
}
