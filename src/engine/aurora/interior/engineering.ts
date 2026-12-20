import { AdditiveBlending, Group, Mesh, Sprite, SpriteMaterial, type Texture } from 'three';
import { bronze, black, gold, ice, silver, slate, steel, navy, HullBuilder } from '../mesh';
import { driveOffsets, sides } from '../shell';
import { illuminate } from '../power-lights';
import { roomSystem } from '../systems';
import type { Distribution } from '../../../lib/flight/aurora/grid';
import { cabinMaterial } from './rooms';
import { decks, engineSpaces } from './layout';

const cyan = 0x44ddff,
  orange = 0xff794a,
  blue = 0x1870cb;
const base = decks[6].z;
const cores = engineSpaces.filter((s) => s.room.fitting === 'reactor');
const levels = [base, decks[4].z, decks[2].z, decks[0].z];

function piping(b: HullBuilder) {
  const pipe = (x: number, y: number, z: number, r: number, length: number, paint: number, glow = 0) =>
    b.lathe(
      x,
      y,
      z,
      [
        [r, 0],
        [r, length],
        [0, length],
      ],
      paint,
      glow,
      'x',
      12,
    );
  return pipe;
}

// Detach the nearer maintenance gallery for inside views of the machinery.
export function maintenanceGallery(side: number) {
  const b = new HullBuilder(),
    pipe = piping(b);
  const y = side * 20.8;
  b.box(-76, y, -4.3, 79, 1, 12, slate);
  for (let i = 0; i < 15; i++) {
    const x = -111 + 5 * i;
    b.box(x, y, -4.4, 4.2, 1.8, 10, navy);
    b.box(x, y - side, -3, 3.8, 0.24, 2.6, steel);
    b.box(x, y - side * 1.14, -3, 2.95, 0.09, 1.6, i % 4 ? blue : gold, 0.82);
    b.box(x, y, 1, 1.6, 1.4, 19, steel);
    b.box(x, y - side * 0.86, 3, 0.52, 0.22, 10, ice, 1.67);
  }
  for (const z of levels) {
    // Three service galleries and the overhead maintenance rail.
    const short = Math.abs(z) < 5;
    const length = short ? 46.5 : 62;
    const mid = -43 - length / 2;
    b.box(mid, side * 17.9, z, length, 3.45, 0.65, steel);
    b.box(mid, side * 17.8, z + 0.4, length - 1, 2.66, 0.15, slate);
    b.box(mid, side * 16.19, z + 0.19, length, 0.23, 0.22, gold, 1);
    for (let j = short ? 5 : 0; j < 20; j++) {
      const x = -104 + 3.1 * j;
      b.box(x, side * 16.24, z + 0.91, 0.13, 0.15, 1.31, silver);
      b.box(x, side * 17.9, z + 0.52, 0.35, 1.85, 0.09, j % 3 ? steel : gold);
    }
    b.box(mid, side * 16.2, z + 1.53, length, 0.21, 0.18, bronze);
  }
  for (const z of [-8, -6, -4, 4.9]) {
    pipe(-106, side * 15.46, z, 0.56, 59, steel);
    for (let x = -103; x < -47; x += 4) pipe(x, side * 15.46, z, 0.68, 0.55, bronze);
  }
  // Sidewall coolant manifolds.
  for (let j = 0; j < 6; j++) {
    const x = -64 + j * 3;
    b.lathe(
      x,
      side * 19,
      3,
      [
        [0.83, -7],
        [0.83, 6],
        [0.51, 7],
      ],
      silver,
      0,
      'z',
      10,
    );
    b.lathe(
      x,
      side * 19,
      3,
      [
        [0.92, 1],
        [0.92, 2],
      ],
      cyan,
      1.28,
    );
  }

  return b.geometry();
}

// The four primary containment vessels continue up to the centres of
// the four radiation domes. Each has a separate line to its drive.
export function machinery() {
  const b = new HullBuilder(),
    pipe = piping(b);
  b.box(-77, 0, base - 0.54, 78, 43, 1, slate);
  b.box(-77, 0, base - 0.08, 77, 41, 0.25, navy);
  for (let i = 0; i < 37; i++) b.box(-112 + 2 * i, 0, base + 0.09, 0.07, 40, 0.04, steel);
  for (const [index, y] of driveOffsets.entries()) {
    pipe(-116, y, 0, 4.65, 23, navy);
    // The aft end of each cut barrel looks into its exhaust throat.
    b.lathe(
      -116,
      y,
      0,
      [
        [4.65, 0],
        [4.12, -0.14],
        [3.72, 0],
        [2.68, 2.4],
        [0, 2.4],
      ],
      steel,
      0,
      'x',
      24,
    );
    b.lathe(
      -116,
      y,
      0,
      [
        [3.71, 0.02],
        [3.55, 0.29],
        [3.42, 0.51],
      ],
      cyan,
      1.35,
      'x',
      24,
    );
    b.lathe(
      -116,
      y,
      0,
      [
        [2.71, 2.28],
        [2.12, 2.14],
        [0, 2.14],
      ],
      black,
      0,
      'x',
      24,
    );
    for (const dy of [-1, 0, 1]) b.box(-114, y + dy, 0, 0.24, 0.31, 3.54, ice, 1.62);
    pipe(-114, y, 0, 4.92, 3, silver);
    for (let i = 0; i < 9; i++) {
      const x = -109 + i * 1.84;
      pipe(x, y, 0, 4.9, 0.99, i % 3 === 0 ? bronze : steel);
      pipe(x + 1.03, y, 0, 4.74, 0.44, cyan, 1.32);
    }
    pipe(-92.85, y, 0, 4.76, 1.7, steel);
    pipe(-91.15, y, 0, 3.7, 1.1, gold, 0.57);
    const length = index === 0 || index === 3 ? 10 : 27;
    pipe(-90.5, y, 0, 1.42, length, slate);
    pipe(-90.5, y, 1.23, 0.31, length, ice, 1.78);
    b.box(-90.5 + length, y * 0.5 + Math.sign(y) * 4, 0, 2.7, Math.abs(Math.abs(y) - 8) + 1, 2.5, bronze);
    for (let j = 0; j < 4; j++) b.box(-111 + j * 5.7, y, -6.7, 1.6, 6.1, 7, steel);
  }
  for (const {
    room: { x, y },
  } of cores) {
    const ring = (r: number, z: number, h: number, tone: number, e = 0) =>
      b.lathe(
        x,
        y,
        z,
        [
          [r * 0.83, -h * 0.5],
          [r, -h * 0.32],
          [r, h * 0.32],
          [r * 0.83, h * 0.5],
        ],
        tone,
        e,
        'z',
        32,
      );
    b.lathe(
      x,
      y,
      base,
      [
        [6.52, 0],
        [6.76, 1],
        [5, 4],
        [4.4, 6],
        [4.4, 21],
        [5.62, 24],
        [6.37, 26.8],
        [0, 26.8],
      ],
      navy,
      0,
      'z',
      40,
    );
    for (const z of [-7, -3.2, 2.8, 9.1, 14.4]) {
      ring(6.7, z, 1.66, steel);
      ring(6.83, z, 0.39, z === -7 ? orange : gold, 1.04);
      ring(5.77, z + 0.91, 0.45, black);
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6,
        dx = Math.cos(a),
        dy = Math.sin(a);
      b.lathe(
        x + 5 * dx,
        y + 5 * dy,
        -3,
        [
          [0.65, 0],
          [0.65, 16.9],
        ],
        j % 3 ? silver : bronze,
        0,
        'z',
        8,
      );
      b.lathe(
        x + 4.55 * Math.cos(a + 0.26),
        y + 4.55 * Math.sin(a + 0.26),
        -4,
        [
          [0.455, 0],
          [0.455, 18],
        ],
        cyan,
        1.46,
        'z',
        8,
      );
      b.box(x + 5.88 * dx, y + 5.88 * dy, 14.5, 1.1, 1.1, 3.4, slate);
      b.box(x + 5.88 * dx, y + 5.88 * dy, 16.21, 0.86, 0.86, 0.38, ice, 1.4);
    }
    for (let z = -2; z < 13; z += 1.3) ring(4.66, z, 0.3, blue, 1.35);
    // Exposed coil crown. In hull view the radiation dome covers it.
    ring(6.22, 16.42, 0.78, silver);
    ring(4.7, 16.79, 0.55, gold, 0.9);
    b.lathe(
      x,
      y,
      16.8,
      [
        [4.5, 0],
        [4.35, 0.28],
        [2.5, 0.4],
        [0, 0.41],
      ],
      blue,
      1.34,
      'z',
      36,
    );
    ring(2.84, 17.1, 0.42, ice, 2);
    b.lathe(
      x,
      y,
      17.16,
      [
        [1.83, 0],
        [1.68, 0.22],
        [0, 0.26],
      ],
      whiteHot,
      2,
    );
  }
  // Elevated control dais, rows of lit switchgear and a central spine.
  for (const z of levels.slice(0, 3)) {
    b.box(-71.5, 0, z, 2.4, 34, 0.48, steel);
    b.box(-71.5, 0, z + 0.31, 1.67, 34, 0.26, navy);
    for (const side of sides) b.box(-71.5 + side, 0, z + 0.45, 0.15, 34, 0.17, gold, 0.72);
  }
  for (const side of sides) {
    b.box(-49, side * 6, base + 2, 12, 2.8, 4, steel);
    for (let j = 0; j < 5; j++) {
      const x = -53 + j * 2;
      b.box(x, side * 6, base + 4.41, 1.81, 1.35, 1.4, navy);
      b.box(x, side * 5.22, base + 4.64, 1.58, 0.27, 0.87, j % 4 ? ice : gold, 1);
    }
  }
  b.box(-48, 0, base + 0.35, 16, 10, 0.88, slate);
  for (let j = 0; j < 6; j++) b.box(-53 + j * 2, 0, base + 0.84, 1.66, 8, 0.12, steel);
  b.box(-43, 0, base + 5, 1.7, 15, 10, navy);
  for (let j = -2; j <= 2; j++) {
    b.box(-44, j * 2.83, base + 6.6, 0.25, 2.52, 4.55, steel);
    b.box(-44.15, j * 2.83, base + 6.6, 0.18, 2.32, 3.72, blue, 0.56);
  }
  return b.geometry();
}
const whiteHot = 0xb6fcff;

export function engineHall(dot: Texture) {
  const root = new Group();
  const material = cabinMaterial(true);
  const shell = new Mesh(machinery(), material);
  const galleries = sides.map((side) => new Mesh(maintenanceGallery(side), material));
  root.add(shell, ...galleries);
  const glow = new SpriteMaterial({ map: dot, color: cyan, blending: AdditiveBlending, depthWrite: false });
  const halos = cores.map(({ room }) => {
    const s = new Sprite(glow);
    s.position.set(room.x, room.y, 17.65);
    root.add(s);
    return s;
  });
  let seconds = 0;
  return {
    root,
    update(dt: number, drive: number, reduced: boolean, cutSide: number, grid?: Distribution) {
      if (grid) illuminate(material, grid);
      for (const [i, wall] of galleries.entries()) wall.visible = sides[i] !== cutSide;
      if (!reduced) seconds += dt;
      for (const [i, s] of halos.entries()) {
        s.visible = !grid || grid.rows[roomSystem.get(cores[i].room.name)!].status === 'Online';
        s.scale.setScalar(12 + 4 * drive + (reduced ? 0 : 1.55 * Math.sin(seconds * 2 + i)));
      }
    },
    dispose() {
      for (const wall of galleries) wall.geometry.dispose();
      shell.geometry.dispose();
      material.dispose();
      glow.dispose();
    },
  };
}
