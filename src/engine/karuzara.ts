import { Group, Mesh } from 'three';
import { TAU } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import {
  auroraMaterial,
  black,
  bronze,
  gold,
  HullBuilder,
  ice,
  navy,
  pearl,
  silver,
  slate,
  steel,
  white,
} from './aurora/mesh';
import { metresPerUnit, sides } from './aurora/shell';
import { explorerGeometry } from './aurora/fittings';
import { interceptorGeometry } from './aurora/interceptors';
import { frigateGeometry } from './frigates';
import { karuzaraRock, stoneMaterial } from './karuzara-rock';
import { modelMetres, type Detail, type FieldTest } from './capitals';
import { jumpArray } from './karuzara-field';

const heat = 0xff7227,
  mint = 0x5dffc6,
  violet = 0xc39aff;
const unit = modelMetres.karuzara / 400; // metres per rock unit
function ring(b: HullBuilder, y: number, w: number, h: number, t: number, d: number, tone: number, glow = 0, z = 0) {
  const loop = (v: number, r: number) =>
    Array.from({ length: 65 }, (_, i): Vec3 => [
      (w + r) * Math.cos((TAU * i) / 64),
      v,
      z + (h + r) * Math.sin((TAU * i) / 64),
    ]);
  const front = loop(y, 0);
  b.patch([front, loop(y, t), loop(y + d, t), loop(y + d, 0), front], tone, glow);
}
function town(b: HullBuilder, x: number, y: number, z: number, scale: number, n: number) {
  for (let i = 0; i < n; i++) {
    const height = scale * (2.5 + 2.6 * Math.cos(i * 17 + x) ** 2);
    const cx = x + (i - (n - 1) / 2) * 3.2 * scale;
    b.box(cx, y, z + height / 2, 2.95 * scale, 3.8 * scale, height, slate);
    for (let j = 1; j <= 4; j++)
      b.box(
        cx,
        y - 1.91 * scale,
        z + height * j * 0.186,
        2.37 * scale,
        0.13 * scale,
        0.14 * scale,
        (j + i) % 3 ? ice : gold,
        1.52,
      );
    b.box(cx, y, z + height, 2.37 * scale, 3 * scale, 0.42 * scale, i % 3 ? steel : bronze);
  }
}
function surface() {
  const b = new HullBuilder();
  // Recessed pressure collars, segmented shutters, control blocks.
  ring(b, -154, 30.5, 20.2, 12.5, 19, navy);
  ring(b, -155, 32, 21.5, 2.3, 1.1, silver);
  ring(b, -155.5, 30.4, 20.1, 0.94, 2, ice, 1.75);
  ring(b, -156, 39, 28, 2, 1.4, bronze);
  for (let i = 0; i < 32; i++) {
    const a = (TAU * i) / 32,
      c = Math.cos(a),
      s = Math.sin(a);
    b.box(39 * c, -151, 27 * s, 7.36, 11, 5.51, i % 4 ? steel : gold);
    b.box(39 * c, -156.79, 27 * s, 3.61, 0.71, 2.5, navy);
    b.box(39 * c, -157.18, 27 * s, 2.48, 0.46, 0.61, i % 4 ? ice : heat, 2);
  }
  for (const s of sides) {
    b.box(s * 50, -137, 1, 16, 43, 26, slate);
    b.box(s * 50, -159, 0, 11, 4, 22, steel);
    b.box(s * 50, -162, 0, 6, 2, 18, black);
    for (let i = 0; i < 7; i++) b.box(s * 50, -163.2, -7 + i * 2.35, 4, 1, 1.22, i % 4 ? ice : heat, 2);
    for (let j = 0; j < 4; j++) {
      b.box(s * (57 + j * 9), -111, 0, 10, 57, 15, slate);
      b.box(s * (57 + j * 9), -140, 0, 7, 3, 11, j % 2 ? steel : bronze);
      b.box(s * (57 + j * 9), -142, 0, 6, 1, 1.65, gold, 1.44);
    }
    b.box(s * 24, -146, -31, 39, 35, 11, steel);
    town(b, s * 22, -158, -26, 1.21, 6);
    // Landing guidance arrays cantilever out of the mine.
    b.box(s * 28, -158, -18, 6, 69, 4, slate);
    b.box(s * 28, -169, -15.8, 2, 47, 0.65, bronze);
    for (let i = 0; i < 8; i++) b.box(s * 28, -148 - i * 6, -15.18, 1.22, 2, 0.72, mint, 1.9);
    b.box(s * 28, -188, -12, 1, 1, 11, steel);
    b.box(s * 28, -188, -6, 1.8, 1.8, 2, heat, 2.15);
  }
  b.box(0, -132, 34, 52, 29, 12, slate);
  town(b, 0, -147, 37, 1.57, 10);
  return b.geometry();
}
function antennae() {
  const b = new HullBuilder();
  b.box(-31, -53, 113, 63, 18, 8, navy);
  for (let j = 0; j < 4; j++) {
    const x = -55 + j * 16;
    for (let i = 0; i < 5; i++) {
      b.box(x, -61, 115 + 2 * i, 9, 1, 1.5, navy);
      b.box(x, -61.6, 115 + 2 * i, 6, 0.45, 0.61, j === 1 ? heat : ice, 1.83);
    }
    b.box(x, -53, 93, 13, 16, 66, slate);
    b.box(x, -53, 129, 12, 12, 11, steel);
    b.box(x, -53, 144, 1, 1, 26, silver);
    b.box(x, -53, 157, 2, 2, 2, heat, 2.1);
    const z = j === 1 ? 150 : 137;
    b.lathe(
      x,
      -53,
      z,
      [
        [0, -5],
        [4, -4],
        [8, 1],
        [9, 1.6],
        [7, 1.9],
        [2, -1],
      ],
      silver,
    );
    b.lathe(
      x,
      -53,
      z,
      [
        [0.68, 0],
        [0.68, 6],
        [0, 6],
      ],
      ice,
      1.6,
    );
  }
  return b.geometry();
}
function cavern() {
  const b = new HullBuilder();
  for (let i = 0; i < 6; i++) {
    const y = -149 + i * 9;
    ring(b, y, 28, 18, 2.3, 2, steel);
    ring(b, y - 0.2, 28, 18, 0.61, 0.66, i % 2 ? gold : ice, 1.22);
  }
  // The old mine galleries climb the side walls of the cutaway.
  for (const s of sides) {
    for (let j = 0; j < 8; j++) {
      const y = -69 + j * 17;
      b.box(s * 82, y, -31, 45, 14, 28, slate);
      b.box(s * 81, y, -16, 38, 12, 4, steel);
      town(b, s * 81, y, -14, 1.6, 6);
      b.box(s * 57, y, -30, 10, 16, 36, navy);
      b.box(s * 57, y, -11.8, 8, 15, 0.9, bronze);
      for (let k = 0; k < 8; k++) b.box(s * 57, y - 6 + k * 1.67, -11, 5, 0.44, 0.44, k % 3 ? ice : gold, 1.27);
      b.box(s * 45, y, -25, 19, 2, 3, steel);
    }
    b.box(44 * s, 0, -25, 6, 168, 4, slate);
    for (let j = 0; j < 10; j++) {
      const x = s * (4.4 + j * 4);
      b.box(x, 76, -26, 3.7, 30, 39, steel);
      b.box(x, 60, -14, 3.7, 4, 12, navy);
      for (let i = 0; i < 5; i++) b.box(x, 57, -9 - i * 2.4, 2.6, 2, 0.75, i % 3 ? gold : ice, 1.4);
    }
    for (const z of [-19, -21, -23]) b.box(30 * s, -69, z, 3.4, 130, 1.25, z === -21 ? bronze : steel);
    for (let i = 0; i < 18; i++) b.box(s * 30, -131 + 7 * i, -18, 1.6, 2.8, 0.72, i % 4 ? ice : mint, 2);
  }
  b.box(0, 0, -61, 112, 112, 12, slate);
  b.box(0, 0, -36, 8, 86, 44, navy);
  for (let j = -4; j <= 4; j++) b.box(0, 11 * j, -26, 92, 3.2, 4, steel);
  for (let j = 0; j < 14; j++) {
    const y = -46 + j * 7;
    b.box(0, y, -17, 7, 5.5, 13, slate);
    b.box(0, y, -10, 5.4, 5.4, 1.35, j % 2 ? silver : bronze);
  }
  return b.geometry();
}
export const slips = [-11.4, -3.8, 3.8, 11.4];
const floor = -4.5;
function refitHall() {
  const b = new HullBuilder();
  b.box(0, 0, -15, 36, 26, 19, navy);
  b.box(0, 0, floor - 0.83, 36, 26, 1.6, slate);
  for (const x of slips) {
    b.box(x, 0, floor, 6.8, 19, 0.4, black);
    for (const s of sides) {
      b.box(x + s * 2.96, 0, floor + 0.29, 0.65, 19, 0.4, steel);
      b.box(x + s * 2.76, 0, floor + 0.54, 0.11, 19, 0.14, ice, 1.33);
      b.box(x + s * 3.1, 0, floor + 3.84, 0.32, 17, 0.47, bronze);
      b.box(x + s * 3.1, 0, floor + 4.12, 0.15, 17, 0.1, gold, 1.51);
      for (let j = 0; j < 10; j++) {
        const y = -8.1 + 1.8 * j;
        b.box(x + s * 3.12, y, floor + 2, 0.38, 0.55, 4, steel);
        b.box(x + s * 3.12, y - 0.31, floor + 2, 0.16, 0.1, 2.1, ice, 1.63);
        b.box(x + s * 2.61, y, floor + 0.68, 0.99, 0.67, 0.53, j % 2 ? steel : gold);
        b.box(x + s * 3.13, y, floor + 4.34, 0.16, 0.16, 0.23, heat, 2);
      }
    }
    for (const y of [-6.4, 5.7]) {
      b.box(x, y, floor + 4.36, 6.8, 1, 0.48, bronze);
      b.box(x, y, floor + 4.64, 6.8, 0.55, 0.18, gold);
      b.box(x - 0.58, y, floor + 3.91, 1.47, 1.24, 0.47, steel);
      b.box(x - 0.58, y, floor + 3.5, 0.1, 0.1, 0.6, slate);
      b.box(x - 0.58, y, floor + 3.22, 0.94, 0.33, 0.13, ice, 1.76);
    }
    for (let i = 0; i < 12; i++) {
      const y = -7.65 + 1.36 * i;
      b.box(x, y, floor + 0.35, 4.9, 0.26, 0.33, slate);
      b.box(x, y, floor + 0.56, 1.35, 0.61, 0.13, i % 3 ? steel : bronze);
    }
    // Numbered-by-bars landing beacons on the four slip sills.
    b.box(x, -10, floor, 6, 1.47, 0.38, navy);
    for (let i = 0; i <= slips.indexOf(x); i++) b.box(x - 1 + i * 0.7, -10, floor + 0.22, 0.31, 1, 0.15, gold, 1.54);
  }
  for (const s of sides) {
    town(b, s * 8, 11, floor, 0.62, 8);
    b.box(s * 17.6, 0, -4, 2.31, 28, 1.61, steel);
    for (let i = 0; i < 9; i++) {
      b.box(s * 17.6, -11 + i * 2.73, -2, 2.1, 2.35, 3.3, slate);
      b.box(s * 17.6, -11 + i * 2.73, -0.32, 1.66, 1.75, 0.26, i % 3 ? steel : heat);
    }
  }
  b.box(0, 11, -0.6, 2.4, 3, 7.8, slate);
  for (let i = 0; i < 3; i++) {
    b.box(0, 11, 1 + i * 0.75, 4.1, 3.1, 0.65, pearl);
    b.box(0, 9.37, 1 + i * 0.75, 3.4, 0.31, 0.29, ice, 1.55);
  }
  return b.geometry();
}

// The separate fighter gallery connects to the starboard side of the
// repair floor. Dimensions here also use 150 metres per unit.
const bay = [21.6, -7.2, -1.45] as const;
function airfield() {
  const b = new HullBuilder();
  b.box(0, 0, -0.17, 4.92, 5.72, 0.31, slate);
  b.box(0, 0, 0, 4.65, 5.68, 0.04, navy);
  for (const s of sides) {
    b.box(s * 0.66, -4.13, 0.22, 0.11, 3.04, 0.18, navy);
    b.box(s * 0.66, -4.13, 0.319, 0.032, 3.04, 0.03, gold, 1.1);
    for (let j = 0; j < 24; j++) {
      const y = -2.64 + j * 0.23;
      b.box(s * 0.27, y, 0.023, 0.42, 0.217, 0.006, slate);
      b.box(s * 0.435, y, 0.034, 0.057, 0.086, 0.012, j % 3 ? steel : gold);
    }
    b.box(s * 0.52, 0, 0.03, 0.025, 5.68, 0.02, gold, 0.82);
    b.box(s * 2.24, 0, 0.55, 0.23, 5.75, 1.2, slate);
    for (let j = 0; j < 9; j++) {
      const y = -2.56 + j * 0.64;
      b.box(s * 2.11, y, 0.5, 0.18, 0.17, 1.09, steel);
      b.box(s * 2.01, y, 0.5, 0.05, 0.083, 0.73, j % 3 ? ice : violet, 1.57);
      b.box(s * 1.34, y, 0.064, 1.41, 0.57, 0.091, black);
      b.box(s * 1.34, y - 0.28, 0.115, 1.37, 0.026, 0.014, steel);
      b.box(s * 0.73, y, 0.119, 0.02, 0.28, 0.02, ice, 1.3);
    }
    for (const z of [0.66, 1.16]) {
      b.box(s * 2.06, 0, z, 0.62, 5.6, 0.083, steel);
      b.box(s * 1.75, 0, z, 0.035, 5.63, 0.042, violet, 1.9);
    }
    for (let j = 0; j < 5; j++) b.box(s * 0.4, -2.14 + j, 0.045, 0.06, 0.33, 0.02, ice, 1.28);
  }
  b.box(0, 2.76, 0.53, 4.4, 0.31, 1, slate);
  town(b, 0, 2.63, 0.99, 0.094, 12);
  for (let j = 0; j < 14; j++) b.box(0, -2.64 + j * 0.36, 0.046, 0.026, 0.16, 0.018, white, 0.43);
  for (const y of [-2.4, 1.94]) {
    b.box(0, y, 1.24, 4.31, 0.1, 0.12, bronze);
    b.box(0, y, 1.31, 4.19, 0.07, 0.045, gold, 0.7);
  }
  for (let i = 0; i < 7; i++) {
    const y = -3.28 - i * 0.37;
    ring(b, y, 0.62, 0.49, 0.09, 0.13, steel, 0, 0.22);
    ring(b, y - 0.01, 0.614, 0.484, 0.025, 0.03, i % 3 ? ice : gold, 1.75, 0.22);
  }
  return b.geometry();
}

// Relative to the center of the flight line. Brake clear of the last
// guide ring before the half-turn, then fly the inbound leg nose first.
export function falconPose(seconds: number) {
  const t = seconds % 18;
  const ease = (v: number) => {
    const u = Math.max(0, Math.min(v, 1));
    return u * u * (3 - 2 * u);
  };
  const leg = t < 8 ? t : 16 - t;
  const run = ease((leg - 1) / 6);
  const heading = -Math.PI / 2 + Math.PI * (ease((t - 7) / 2) + ease((t - 16) / 2));
  return { y: 1.52 - 9.16 * run, z: 0.095 + 0.125 * ease(leg / 1.82), heading, thrust: Math.sin(Math.PI * run) };
}

export function karuzara() {
  const stone = stoneMaterial(),
    skin = auroraMaterial();
  const root = new Group();
  const shell = karuzaraRock();
  const add = (name: string, geometry: ReturnType<HullBuilder['geometry']>, rock = false) => {
    const m = new Mesh(geometry, rock ? stone : skin);
    m.name = name;
    root.add(m);
    return m;
  };
  const field = jumpArray(root, shell.sites, skin);
  const crown = add('Upper crust', shell.crown, true);
  add('Mined shell', shell.keel, true);
  const lip = add('Section through the mine', shell.lip, true);
  lip.visible = false;
  add('Approach collars', surface());
  const mast = add('Antenna array', antennae());
  add('Excavation galleries', cavern());
  add('Repair slips', refitHall());
  // Hulls in the works are independent display examples, never the active ship.
  const hulls = [frigateGeometry('vigil'), explorerGeometry(), frigateGeometry('wayfarer')];
  for (const [i, g] of hulls.entries()) {
    const m = add(['Picket berth', 'Explorer berth', 'Tender berth'][i], g);
    g.computeBoundingBox();
    const length = g.boundingBox!.max.x - g.boundingBox!.min.x;
    const metres = [modelMetres.vigil, metresPerUnit * length, modelMetres.wayfarer][i];
    m.scale.setScalar(metres / (length * unit));
    m.rotation.z = -Math.PI / 2;
    m.position.set(slips[i], 0, floor + 1.53);
  }
  const terminal = add('Falcon hangar', airfield());
  terminal.position.set(...bay);
  const mount = new HullBuilder();
  mount.box(bay[0], bay[1], -6, 4.2, 5.2, 8.52, slate);
  mount.box(19.2, bay[1], -2.37, 4.6, 1.32, 0.84, steel);
  add('Hangar supports', mount.geometry());
  const falcon = interceptorGeometry('falcon');
  falcon.computeBoundingBox();
  const scale = modelMetres.falcon / (unit * (falcon.boundingBox!.max.x - falcon.boundingBox!.min.x));
  function craft(x: number, y: number, angle: number) {
    const f = add('Falcon', falcon);
    f.rotation.z = angle;
    f.position.set(bay[0] + x, bay[1] + y, bay[2] + 0.16);
    f.scale.setScalar(scale);
    return f;
  }
  for (const s of sides)
    for (let j = 0; j < 9; j++) for (const r of [0.97, 1.41]) craft(s * r, -2.56 + j * 0.64, s > 0 ? Math.PI : 0);
  const duty = craft(0, 1.52, -Math.PI / 2);
  duty.name = 'Duty Falcon';
  const jets = new HullBuilder();
  for (const s of sides)
    jets.lathe(
      0,
      s * 3.92,
      0,
      [
        [0.68, 0],
        [0.5, -1.7],
        [0.02, -4.5],
      ],
      ice,
      2,
      'x',
      12,
    );
  const plumes = new Mesh(jets.geometry(), skin);
  plumes.name = 'Twin exhaust';
  plumes.position.x = -8.77;
  duty.add(plumes);
  let t = 0;
  return {
    root,
    duty,
    dispose: field.dispose,
    update(detail: Detail, dt: number, reduced: boolean, test: FieldTest) {
      const cut = detail === 'Section' || detail === 'Battery' || detail === 'Bays';
      crown.visible = mast.visible = !cut;
      lip.visible = cut;
      const pulsing = field.update(cut, detail === 'Hull' ? test : 'idle', dt, reduced);
      const flying = detail === 'Bays' && !reduced;
      t = flying ? (t + dt) % 18 : 0;
      const { y, z, heading, thrust } = falconPose(t);
      duty.position.set(bay[0], bay[1] + y, bay[2] + z);
      duty.rotation.z = heading;
      plumes.visible = thrust > 0.02;
      plumes.scale.x = thrust;
      return flying || pulsing;
    },
  };
}
