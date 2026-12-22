import { Group, Mesh, type Material } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { blue, gold, HullBuilder, ice, navy, pearl, red, silver, slate, steel, white } from './mesh';
import { fighterCannons, canopyFrame } from './fighter-armament';
import { interceptorGeometry } from './interceptors';
import type { Wing } from '../../lib/flight/aurora/grid';
import { sides } from './shell';

export function eagleGeometry(airframeOnly = false) {
  const b = new HullBuilder();
  fighterCannons(b, 'eagle', gold);
  canopyFrame(b, 1.94, 0.97, 0.94);
  const body = (x: number, y: number, z: number, r: number, h: number): Vec3[] => [
    [x, y - r * 0.56, z + h],
    [x, y + r * 0.56, z + h],
    [x, y + r, z],
    [x, y + 0.8 * r, z - h],
    [x, y - 0.8 * r, z - h],
    [x, y - r, z],
  ];
  b.loft(
    [body(-5, 0, 0, 1.3, 0.7), body(0, 0, 0, 1.8, 1.1), body(4, 0, 0, 0.92, 0.6), body(8, 0, 0, 0.1, 0.12)],
    pearl,
    slate,
  );
  b.loft(
    [
      body(-1, 0, 1, 1, 0.23),
      body(1.7, 0, 1, 1.12, 0.96),
      body(3.4, 0, 0.87, 0.79, 0.64),
      body(4.9, 0, 0.51, 0.38, 0.16),
    ],
    navy,
  );
  b.loft([body(0.1, 0, 1.59, 0.66, 0.1), body(1.7, 0, 1.88, 0.75, 0.16), body(3.4, 0, 1.39, 0.51, 0.19)], 0x187eb5);
  for (const s of sides) {
    const y = s * 1.72;
    // A divided canopy with a bright horizon line and a swept nose flash.
    b.quad([0.14, 0, 1.71], [1.71, 0, 2.06], [1.71, s * 0.38, 2.06], [0.14, s * 0.31, 1.71], 0x53cafa);
    b.quad([1.74, 0, 2.06], [3.38, 0, 1.6], [3.38, s * 0.26, 1.6], [1.74, s * 0.38, 2.06], 0x0e527c);
    b.quad([1.84, 0, 2.04], [2.01, 0, 2], [2.01, s * 0.38, 2], [1.84, s * 0.4, 2.04], ice, 0.66);
    b.quad([4.3, s * 0.24, 0.58], [7.6, s * 0.03, 0.18], [6.8, s * 0.14, 0.28], [4.3, s * 0.49, 0.58], gold);
    b.box(-1.41, s * 0.52, 1, 1.69, 0.24, 0.12, steel);
    b.loft([body(-5.84, y, 0, 0.82, 0.83), body(-3, y, 0, 1.18, 1.04), body(2, y, 0, 0.61, 0.52)], silver, navy);
    b.box(-3, y, 1, 2.4, 0.86, 0.21, gold);
    b.lathe(
      -6.34,
      y,
      0,
      [
        [0.64, 0],
        [0.76, 0.04],
        [0.87, 0.49],
        [0.93, 1.38],
      ],
      slate,
      0,
      'x',
      14,
    );
    for (let i = 0; i < 4; i++)
      b.lathe(
        -6 + i * 0.34,
        y,
        0,
        [
          [0.89 + i * 0.034, 0],
          [0.89 + i * 0.034, 0.14],
        ],
        i === 0 ? gold : steel,
        0,
        'x',
        14,
      );
    b.box(-2.51, y, 1.145, 0.95, 0.48, 0.095, navy);
    b.box(-2.51, y, 1.197, 0.56, 0.11, 0.031, ice, 1.3);
    b.box(3.8, s * 0.72, 0.41, 1.28, 0.071, 0.11, gold);
    b.lathe(
      -5.91,
      y,
      0,
      [
        [0.75, 0],
        [0.58, -0.34],
        [0, -0.34],
      ],
      blue,
      1,
      'x',
      10,
    );
    b.lathe(
      -6.3,
      y,
      0,
      [
        [0.51, 0],
        [0, -0.1],
      ],
      ice,
      2,
      'x',
      10,
    );
    // Swept delta, leading edge paint, and outward-canted stabilizer.
    const rib = (span: number, a: number, c: number, z: number, h: number): Vec3[] => [
      [a, s * span, z - h],
      [c, s * span, z - h],
      [c, s * span, z + h],
      [a, s * span, z + h],
    ];
    b.loft([rib(1, -4, 3.8, 0, 0.39), rib(3.08, -4.47, 1.66, 0, 0.24)], white, slate);
    if (!airframeOnly) wingPanel(b, s);
    b.loft([rib(1.89, -5, -1, 0.6, 0.23), rib(2.81, -5.64, -3.77, 2.74, 0.07)], slate);
    b.box(-4.42, s * 2.7, 2.57, 1.72, 0.24, 0.31, gold);
    b.box(-1.55, s * 2.88, 0.27, 4.35, 0.18, 0.18, navy);
    for (let i = 0; i < 3; i++) b.box(-4.46 + i * 0.38, y, 0.91, 0.16, 0.58, 0.21, slate);
    b.box(0.4, s * 1.52, 0.762, 1.13, 0.14, 0.12, ice, 0.83);
  }
  return b.geometry();
}

function wingPanel(b: HullBuilder, s: number) {
  const rib = (span: number, a: number, c: number, z: number, h: number): Vec3[] => [
    [a, s * span, z - h],
    [c, s * span, z - h],
    [c, s * span, z + h],
    [a, s * span, z + h],
  ];
  b.loft(
    [rib(2.96, -4.47, 1.66, 0, 0.24), rib(4, -4.75, 0.7, 0.04, 0.22), rib(6.6, -5.7, -3.3, 0.22, 0.11)],
    white,
    slate,
  );
  b.loft([rib(4.6, -5, -0.05, 0.08, 0.28), rib(5.56, -5.35, -1.47, 0.16, 0.24)], gold);
  for (let i = 0; i < 5; i++) {
    const y = s * (3.28 + i * 0.38);
    b.box(-3.27 - 0.18 * i, y, 0.263, 0.93, 0.21, 0.064, i === 0 ? slate : silver);
  }
  // Hot leading edge, control-surface gap and paired recognition chevrons.
  b.quad([0.52, s * 4, 0.28], [-3.34, s * 6.6, 0.35], [-3.64, s * 6.6, 0.35], [0.1, s * 4, 0.28], slate);
  b.quad([-4.29, s * 3.2, 0.27], [-5.28, s * 6.41, 0.36], [-5.13, s * 6.41, 0.36], [-4.16, s * 3.2, 0.27], navy);
  for (const x of [-3.57, -2.91]) {
    const mark = (u: number, v: number): Vec3 => [x + u, s * v, 0.382 + (v - 4.6) * 0.04];
    b.quad(mark(0, 4.65), mark(0.39, 5.08), mark(0.12, 5.08), mark(-0.27, 4.65), white);
    b.quad(mark(0.39, 5.08), mark(0, 5.51), mark(-0.27, 5.51), mark(0.12, 5.08), white);
  }
  b.box(-3.5, s * 6.6, 0.24, 4.24, 0.42, 0.49, navy);
  b.box(-1.35, s * 6.6, 0.24, 0.44, 0.42, 0.5, s > 0 ? red : ice, 2);
}

export function eagleParts() {
  const wings = sides.map((s) => {
    const b = new HullBuilder();
    wingPanel(b, s);
    return b.geometry().translate(0, -s * 3, 0);
  });
  const struts = new HullBuilder();
  for (const [x, y] of [
    [-2.95, -1.74],
    [-2.95, 1.74],
    [3.32, 0],
  ]) {
    struts.box(x, y, -1, 0.16, 0.17, 1.1, silver);
    struts.box(x, y, -1.5, 0.9, 0.42, 0.15, slate);
  }
  return {
    bodies: {
      eagle: eagleGeometry(true),
      takaran: interceptorGeometry('takaran'),
      corinari: interceptorGeometry('corinari'),
    },
    wings,
    struts: struts.geometry(),
  };
}

export function makeEagle(parts: ReturnType<typeof eagleParts>, material: Material) {
  const root = new Group();
  const gear = new Mesh(parts.struts, material);
  const frame = new Mesh(parts.bodies.eagle, material);
  root.add(frame, gear);
  const wings = parts.wings.map((geo, i) => {
    const panel = new Mesh(geo, material);
    panel.position.y = sides[i] * 3;
    root.add(panel);
    return panel;
  });
  function rig(extension: number, spread: number) {
    for (const [i, panel] of wings.entries()) panel.rotation.x = sides[i] * (1 - spread) * 1.13;
    gear.position.z = (1 - extension) * 1.1;
    gear.visible = extension > 0.012;
  }
  function equip(type: Wing) {
    frame.geometry = parts.bodies[type];
    for (const panel of wings) panel.visible = type === 'eagle';
  }
  return { root, rig, equip };
}
