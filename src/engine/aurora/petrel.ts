import { Group, Mesh, type Material } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { black, gold, HullBuilder, ice, navy, pearl, red, silver, slate, steel, white } from './mesh';
import { sides } from './shell';

const rescue = 0xff6728,
  glass = 0x128cbc,
  deep = 0x063650;
const frame = (x: number, w: number, bottom: number, top: number): Vec3[] => {
  const h = top - bottom;
  return [
    [x, -w * 0.61, top],
    [x, w * 0.61, top],
    [x, w * 0.9, top - h * 0.14],
    [x, w, top - h * 0.31],
    [x, w, bottom + h * 0.2],
    [x, 0.68 * w, bottom],
    [x, -0.68 * w, bottom],
    [x, -w, bottom + h * 0.2],
    [x, -w, top - h * 0.31],
    [x, -w * 0.9, top - h * 0.14],
  ];
};

// Petrel utility launch. High cockpit, faceted pressure cabin, an armored
// belly and a pair of articulated drive pods clear of the cargo ramp.
export function petrelGeometry() {
  const b = new HullBuilder();
  b.loft(
    [
      frame(-5.3, 1.05, -0.86, 1),
      frame(-4.3, 1.48, -1.03, 1.36),
      frame(1.7, 1.48, -1.03, 1.36),
      frame(3.55, 1.31, -0.92, 1.04),
      frame(5.2, 0.96, -0.63, 0.37),
      frame(5.9, 0.59, -0.34, 0.13),
    ],
    pearl,
    slate,
  );
  b.loft(
    [
      frame(-5.22, 1.03, -0.94, -0.46),
      frame(-4.22, 1.51, -1.13, -0.41),
      frame(1.88, 1.51, -1.13, -0.41),
      frame(3.8, 1.29, -0.95, -0.35),
      frame(5.6, 0.79, -0.56, -0.11),
    ],
    navy,
  );
  b.loft(
    [
      frame(1.45, 1.28, 0.88, 1.38),
      frame(2.29, 1.37, 0.68, 1.63),
      frame(3.15, 1.36, 0.27, 1.49),
      frame(4.92, 1.12, 0.18, 0.6),
      frame(5.28, 0.98, 0.12, 0.32),
    ],
    black,
  );
  b.loft([frame(-2.87, 0.62, 1.21, 1.48), frame(1.46, 0.65, 1.19, 1.5), frame(2.6, 0.61, 1.39, 1.66)], white);
  // Recessed rear hatch, docking collar and ramp hinges.
  b.box(-5.32, 0, -0.04, 0.09, 1.82, 1.45, black);
  b.box(-5.38, 0, -0.08, 0.08, 1.48, 1.24, steel);
  for (let j = 0; j < 5; j++) b.box(-5.43, 0, 0.32 - j * 0.195, 0.04, 1.41, 0.039, navy);
  b.box(-5.4, 0, 0.79, 0.08, 1.18, 0.082, ice, 1.8);
  for (const [r, z, c] of [
    [0.65, 1.53, slate],
    [0.53, 1.585, rescue],
    [0.44, 1.64, navy],
    [0.37, 1.69, steel],
  ]) {
    b.lathe(
      -1.61,
      0,
      z,
      [
        [r, -0.15],
        [r, 0],
        [0, 0],
      ],
      c,
      0,
      'z',
      20,
    );
  }
  for (const s of sides) {
    // Multi-pane glazing, with a central mullion and a blue horizon reflection.
    const pane = (a: Vec3, b1: Vec3, c: Vec3, d: Vec3, col: number, glow = 0.24) => {
      const mirror = ([x, y, z]: Vec3): Vec3 => [x, y * s, z];
      b.quad(mirror(a), mirror(b1), mirror(c), mirror(d), col, glow);
    };
    pane([3.08, 0.06, 1.516], [3.08, 0.8, 1.516], [4.91, 0.655, 0.623], [4.91, 0.06, 0.623], glass);
    pane([3.48, 0.06, 1.322], [3.48, 0.77, 1.322], [3.63, 0.76, 1.249], [3.63, 0.06, 1.249], ice, 0.48);
    pane([3.12, 0.87, 1.493], [3.12, 1.235, 1.322], [4.91, 1.018, 0.54], [4.91, 0.708, 0.611], deep);
    pane([3.15, 1.253, 1.305], [3.15, 1.385, 1.101], [4.78, 1.16, 0.362], [4.78, 1.05, 0.598], glass);
    pane([2.31, 1.398, 1.25], [3, 1.392, 1.09], [3, 1.395, 0.603], [2.31, 1.403, 0.74], glass);
    b.box(5.48, s * 0.52, 0.14, 0.49, 0.21, 0.115, ice, 1.34);
    b.box(5.94, s * 0.24, -0.064, 0.14, 0.24, 0.086, white, 1.4);
    // Window ribbon, cabin entry, sill stripes and rescue-orange bands.
    b.box(-1.46, s * 1.491, 0.49, 5.51, 0.05, 0.535, navy);
    for (let i = 0; i < 6; i++) {
      const x = -3.83 + i * 0.672;
      b.box(x, s * 1.527, 0.5, 0.456, 0.034, 0.316, i % 3 === 0 ? 0xffcc79 : ice, 1);
      b.box(x, s * 1.548, 0.591, 0.456, 0.02, 0.055, white, 1.3);
    }
    b.box(0.78, s * 1.51, 0.201, 1.12, 0.103, 1.28, slate);
    b.box(0.78, s * 1.571, 0.187, 1, 0.035, 1.15, silver);
    b.box(0.78, s * 1.599, 0.46, 0.49, 0.041, 0.35, deep);
    b.box(0.78, s * 1.629, 0.45, 0.385, 0.012, 0.26, ice, 0.65);
    b.box(1.09, s * 1.611, 0.008, 0.134, 0.05, 0.068, navy);
    b.box(-1.28, s * 1.521, -0.29, 6.12, 0.051, 0.164, rescue);
    for (const [x, w] of [
      [-3.99, 0.23],
      [-3.29, 0.934],
      [1.61, 0.274],
    ]) {
      const ring = (u: number): Vec3[] =>
        frame(u, 1.512, -0.38, 1.398)
          .slice(0, 5)
          .map(([a, y, z]) => [a, s * y, z]);
      b.patch([ring(x - w / 2), ring(x + w / 2)], rescue);
    }
    b.box(-0.67, s * 0.865, 1.368, 2.77, 0.122, 0.054, slate);
    for (let i = 0; i < 6; i++) b.box(-0.61 + 0.221 * i, s * 0.423, 1.512, 0.11, 0.265, 0.042, navy);
    // Wing root with a swept tail vane and contrasting cap.
    const fin = (z: number, x: number, w: number, y: number): Vec3[] => [
      [x - w, s * y - 0.073, z],
      [x + w, s * y - 0.073, z],
      [x + w, s * y + 0.073, z],
      [x - w, s * y + 0.073, z],
    ];
    // Outboard shoulders leave the entire dorsal cargo rail clear.
    b.loft([fin(0.59, -3.96, 1.29, 1.22), fin(1.46, -4.74, 0.98, 1.73), fin(2.15, -5.24, 0.631, 1.93)], slate);
    b.loft([fin(2.15, -5.24, 0.631, 1.93), fin(2.427, -5.54, 0.48, 2.02)], rescue);
    b.box(-5.43, s * 2.02, 2.45, 0.51, 0.168, 0.058, s < 0 ? ice : red, 1.65);
    b.box(-3.87, s * 1.28, 0.78, 1.88, 0.46, 0.44, steel);
    // Recessed belly vents, handrails and cargo tie-downs.
    for (let j = 0; j < 5; j++) {
      const x = -3.76 + 0.49 * j;
      b.box(x, s * 1.5, -0.63, 0.38, 0.08, 0.42, slate);
      b.box(x, s * 1.55, -0.63, 0.22, 0.06, 0.31, navy);
    }
    for (let j = 0; j < 4; j++) {
      const x = -3.26 + 1.54 * j;
      b.box(x, s * 0.94, 1.33, 0.41, 0.39, 0.16, steel);
      b.box(x, s * 0.94, 1.42, 0.24, 0.11, 0.058, gold, 0.55);
    }
    for (const edge of [-1, 1]) {
      b.box(0.78 + edge * 0.59, s * 1.617, 0.08, 0.055, 0.074, 1.31, gold);
      b.box(0.78 + edge * 0.59, s * 1.617, 0.73, 0.085, 0.1, 0.13, ice, 1.5);
    }
    b.box(-1.06, s * 1.6, 0.043, 2.67, 0.536, 0.42, steel);
    b.box(-0.87, s * 1.74, 0.307, 0.81, 0.39, 0.123, gold);
    b.box(-4.85, s * 0.92, -0.716, 0.77, 0.13, 0.148, gold);
    // Auxiliary braking ports on the forward cheek.
    b.box(2.31, s * 1.421, -0.021, 0.739, 0.184, 0.441, slate);
    for (let j = 0; j < 3; j++) b.box(2.07 + j * 0.23, s * 1.529, -0.03, 0.12, 0.05, 0.25, black);
  }
  return b.geometry();
}
function podGeometry() {
  const b = new HullBuilder();
  b.lathe(
    0,
    0,
    0,
    [
      [0, -1.66],
      [0.445, -1.66],
      [0.536, -1.43],
      [0.566, -0.99],
      [0.61, -0.77],
      [0.61, 0.86],
      [0.53, 1.22],
      [0.314, 1.48],
      [0, 1.59],
    ],
    navy,
    0,
    'x',
    20,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [0.621, -0.654],
      [0.655, -0.55],
      [0.655, 0.534],
      [0.618, 0.66],
    ],
    silver,
    0,
    'x',
    20,
  );
  for (const k of [-0.78, 0.74])
    b.lathe(
      0,
      0,
      0,
      [
        [0.628, k - 0.114],
        [0.633, k + 0.114],
      ],
      rescue,
      0,
      'x',
      20,
    );
  b.lathe(
    0,
    0,
    0,
    [
      [0.558, 0.98],
      [0.56, 1.22],
      [0.316, 1.52],
      [0.174, 1.57],
    ],
    pearl,
    0,
    'x',
    20,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [0.516, -1.53],
      [0.48, -1.69],
      [0.329, -1.69],
    ],
    steel,
    0,
    'x',
    20,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [0.314, -1.695],
      [0.311, -1.71],
      [0, -1.71],
    ],
    ice,
    1.4,
    'x',
    20,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [0.545, -1.295],
      [0.554, -1.17],
    ],
    ice,
    1.72,
    'x',
    20,
  );
  for (const s of sides) {
    b.box(0, s * 0.619, 0, 0.869, 0.134, 0.36, slate);
    b.box(0, s * 0.697, 0, 0.62, 0.046, 0.091, ice, 1.2);
  }
  for (let i = 0; i < 4; i++) b.box(-0.366 + i * 0.218, 0, 0.656, 0.122, 0.32, 0.034, black);
  return b.geometry();
}
function gearGeometry() {
  const b = new HullBuilder();
  for (const s of sides)
    for (const x of [-3.34, 2.45]) {
      const y = s * 0.882;
      b.lathe(
        x,
        y,
        -1.74,
        [
          [0.084, 0],
          [0.09, 0.46],
          [0.178, 0.51],
          [0.18, 0.96],
        ],
        silver,
      );
      b.box(x, y, -1.538, 0.222, 0.222, 0.097, gold);
      b.box(x, y, -1.783, 0.922, 0.392, 0.17, black);
      b.box(x, y, -1.677, 0.705, 0.324, 0.09, steel);
    }
  return b.geometry();
}

export function makePetrel(material: Material) {
  const root = new Group();
  const hull = new Mesh(petrelGeometry(), material);
  const gear = new Mesh(gearGeometry(), material);
  const drive = podGeometry();
  const pods = sides.map((s) => {
    const pod = new Mesh(drive, material);
    pod.position.set(-0.86, s * 2.236, 0.03);
    root.add(pod);
    return pod;
  });
  root.add(hull, gear);
  function rig(extension: number, tilt: number) {
    gear.position.z = (1 - extension) * 0.895;
    gear.visible = extension > 0.012;
    for (const pod of pods) pod.rotation.y = -Math.PI * 0.5 * tilt;
  }
  return { root, pods, rig };
}
