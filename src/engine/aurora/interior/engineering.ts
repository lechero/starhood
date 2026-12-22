import { AdditiveBlending, Group, Mesh, Sprite, SpriteMaterial, type Texture } from 'three';
import { bronze, black, gold, ice, silver, slate, steel, navy, HullBuilder } from '../mesh';
import { domes } from '../fittings';
import { driveOffsets, halfBeam, sides } from '../shell';
import { illuminate } from '../power-lights';
import { roomSystem } from '../systems';
import type { Distribution } from '../../../lib/flight/aurora/grid';
import { cabinMaterial } from './rooms';
import { decks, driveBank, engineSpaces, well } from './layout';

const cyan = 0x44ddff,
  orange = 0xff794a,
  blue = 0x1870cb;
// The reactor hall stands on G deck and the drive bank on D deck, which
// lies just under the thrust chambers.
const base = decks[6].z,
  driveDeck = decks[3].z;
const levels = [base, decks[4].z, decks[2].z, decks[0].z];
// Each core rises to the platform of its own radiation dome.
export const cores = engineSpaces
  .filter((s) => s.room.fitting === 'reactor')
  .map((s) => ({ ...s, crown: domes.find((d) => Math.hypot(d.x - s.room.x, d.y - s.room.y) < 1)!.z }));
// The hall runs from the drive bank bulkhead to the forward end of the well.
export const hall = { aft: driveBank, fore: well.fore + 0.5, half: 26.8 };
const hallLength = hall.fore - hall.aft,
  hallMid = (hall.fore + hall.aft) / 2;
const walk = hall.half - 2.4,
  between = (well.aft + well.fore) / 2;
// The inner pair of feed lines pass between the aft reactors.
const lane = 2.4;
// A thrust chamber is as wide as the hull allows, so the outer pair begin
// further forward. Each necks down to a nozzle inside its cowl.
export const chamber = (y: number) =>
  Math.abs(y) < 10 ? { nozzle: -116.4, aft: -111, fore: -93.4 } : { nozzle: -114, aft: -105.5, fore: -93.4 };
const chamberRadius = 4.25,
  nozzleRadius = 2.3;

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
  const y = side * (hall.half - 0.5);
  b.box(hallMid, y, base + 6.1, hallLength, 1, 12.2, slate);
  for (let i = 0; i < 10; i++) {
    const x = hall.aft + 2.5 + 5 * i;
    b.box(x, y, base + 6, 4.2, 1.8, 10, navy);
    b.box(x, y - side, base + 7.2, 3.8, 0.24, 2.6, steel);
    b.box(x, y - side * 1.14, base + 7.2, 2.95, 0.09, 1.6, i % 4 ? blue : gold, 0.82);
    b.box(x, y, base + 9.85, 1.6, 1.4, 19.7, steel);
    b.box(x, y - side * 0.86, base + 13.2, 0.52, 0.22, 8, ice, 1.67);
  }
  for (const z of levels) {
    // Three service galleries and the overhead maintenance rail.
    b.box(hallMid, side * walk, z, hallLength, 3.45, 0.65, steel);
    b.box(hallMid, side * (walk - 0.1), z + 0.4, hallLength - 1, 2.66, 0.15, slate);
    b.box(hallMid, side * (walk - 1.71), z + 0.19, hallLength, 0.23, 0.22, gold, 1);
    for (let j = 0; j < 16; j++) {
      const x = hall.aft + 1.5 + 3.1 * j;
      b.box(x, side * (walk - 1.66), z + 0.91, 0.13, 0.15, 1.31, silver);
      b.box(x, side * walk, z + 0.52, 0.35, 1.85, 0.09, j % 3 ? steel : gold);
    }
    b.box(hallMid, side * (walk - 1.7), z + 1.53, hallLength, 0.21, 0.18, bronze);
  }
  for (const z of [base + 2, base + 4, base + 6, base + 14.6]) {
    pipe(hall.aft + 0.5, side * (walk - 2.3), z, 0.56, hallLength - 1, steel);
    for (let x = hall.aft + 3; x < hall.fore - 2; x += 4) pipe(x, side * (walk - 2.3), z, 0.68, 0.55, bronze);
  }
  // Sidewall coolant manifolds.
  for (let j = 0; j < 6; j++) {
    const x = between - 7.5 + j * 3;
    b.lathe(
      x,
      side * (walk + 1.1),
      base + 13.2,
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
      side * (walk + 1.1),
      base + 13.2,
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
  // The hall floor keeps inside the turn of the bilge at its aft corners.
  for (let x = hall.aft; x < hall.fore; x++) {
    const w = Math.min(hall.half, halfBeam(x, base - 1.04) - 0.3, halfBeam(x + 1, base - 1.04) - 0.3);
    b.box(x + 0.5, 0, base - 0.54, 1, 2 * w, 1, slate);
  }
  b.box(hallMid, 0, base - 0.08, hallLength - 1, 2 * hall.half - 5, 0.25, navy);
  for (let x = hall.aft + 1; x < hall.fore; x += 2) b.box(x, 0, base + 0.09, 0.07, 2 * hall.half - 3, 0.04, steel);
  // The drive bank stands a deck and a half higher, on a floor that
  // narrows with the quarters, behind a bulkhead across the hall.
  b.box(hall.aft - 0.3, 0, (base + driveDeck) / 2 - 0.27, 0.6, 2 * hall.half, driveDeck - base + 0.54, slate);
  for (let x = -115; x < hall.aft; x++) {
    const w = Math.min(hall.half, halfBeam(x, driveDeck - 0.5) - 0.4, halfBeam(x + 1, driveDeck - 0.5) - 0.4);
    if (w < 2) continue;
    b.box(x + 0.5, 0, driveDeck - 0.25, 1, 2 * w, 0.5, x % 4 ? navy : slate);
  }
  for (const [index, y] of driveOffsets.entries()) {
    const { nozzle, aft, fore } = chamber(y),
      throat = aft - 1.6;
    // The aft end of each cut nozzle looks into its exhaust throat.
    pipe(nozzle, y, 0, nozzleRadius, throat - nozzle, navy);
    b.lathe(
      nozzle,
      y,
      0,
      [
        [nozzleRadius, 0],
        [2.05, -0.12],
        [1.85, 0],
        [1.35, 1.6],
        [0, 1.6],
      ],
      steel,
      0,
      'x',
      24,
    );
    b.lathe(
      nozzle,
      y,
      0,
      [
        [1.84, 0.02],
        [1.76, 0.2],
        [1.7, 0.4],
      ],
      cyan,
      1.35,
      'x',
      24,
    );
    b.lathe(
      nozzle,
      y,
      0,
      [
        [1.36, 1.5],
        [1.05, 1.42],
        [0, 1.42],
      ],
      black,
      0,
      'x',
      24,
    );
    for (const dy of [-0.5, 0, 0.5]) b.box(nozzle + 1.4, y + dy, 0, 0.2, 0.18, 1.8, ice, 1.62);
    b.lathe(
      throat,
      y,
      0,
      [
        [nozzleRadius, 0],
        [chamberRadius, 1.6],
      ],
      steel,
      0,
      'x',
      24,
    );
    pipe(aft, y, 0, chamberRadius, fore - aft, navy);
    pipe(aft, y, 0, chamberRadius + 0.27, 1.6, silver);
    for (let x = aft + 2.2; x < fore - 1.5; x += 1.84) {
      pipe(x, y, 0, chamberRadius + 0.25, 0.99, Math.round((x - aft) / 1.84) % 3 === 1 ? bronze : steel);
      pipe(x + 1.03, y, 0, chamberRadius + 0.09, 0.44, cyan, 1.32);
    }
    pipe(fore, y, 0, chamberRadius + 0.11, 1.5, steel);
    pipe(fore + 1.5, y, 0, 3.3, 1, gold, 0.57);
    for (let x = aft + 1.5; x < fore; x += 4.2) b.box(x, y, driveDeck + 0.5, 1.6, 6.1, 1, steel);
    // The outer drives draw on the aft reactors along the hall walls. The
    // inner lines step inboard and run between them to the forward pair.
    const outer = index === 0 || index === 3,
      side = Math.sign(y),
      core = cores.find((c) => Math.sign(c.room.y) === side && c.room.x < between === outer)!.room,
      run = outer ? y : side * lane,
      start = fore + 2.5,
      reach = Math.abs(run - core.y);
    if (!outer) b.box(start + 0.8, (y + run) / 2, 0, 1.6, Math.abs(y - run) + 2.6, 2.4, bronze);
    pipe(start, run, 0, outer ? 1.42 : 1.3, core.x - start, slate);
    pipe(start, run, outer ? 1.23 : 1.12, 0.31, core.x - start, ice, 1.78);
    b.box(core.x, (run + core.y) / 2, 0, 2.7, reach + 1, 2.5, bronze);
  }
  for (const {
    room: { x, y },
    crown,
  } of cores) {
    // The vessel ends under the crown plating, below its dome.
    const top = crown - 1.5,
      height = top - base;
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
        [4.4, height - 5.8],
        [5.62, height - 2.8],
        [6.37, height],
        [0, height],
      ],
      navy,
      0,
      'z',
      40,
    );
    // A collar at each gallery, clear of the feed lines on the thrust axis.
    for (const z of [base + 3.1, levels[1] + 0.3, levels[2] + 0.2, levels[3] + 0.3, top - 2.3]) {
      ring(6.7, z, 1.66, steel);
      ring(6.83, z, 0.39, z === base + 3.1 ? orange : gold, 1.04);
      ring(5.77, z + 0.91, 0.45, black);
    }
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6,
        dx = Math.cos(a),
        dy = Math.sin(a);
      b.lathe(
        x + 5 * dx,
        y + 5 * dy,
        base + 7.1,
        [
          [0.65, 0],
          [0.65, height - 9.9],
        ],
        j % 3 ? silver : bronze,
        0,
        'z',
        8,
      );
      b.lathe(
        x + 4.55 * Math.cos(a + 0.26),
        y + 4.55 * Math.sin(a + 0.26),
        base + 6.1,
        [
          [0.455, 0],
          [0.455, height - 8.8],
        ],
        cyan,
        1.46,
        'z',
        8,
      );
      b.box(x + 5.88 * dx, y + 5.88 * dy, top - 2.2, 1.1, 1.1, 3.4, slate);
      b.box(x + 5.88 * dx, y + 5.88 * dy, top - 0.49, 0.86, 0.86, 0.38, ice, 1.4);
    }
    for (let z = base + 8.1; z < top - 3.7; z += 1.3) ring(4.66, z, 0.3, blue, 1.35);
    // Exposed coil crown. In hull view the radiation dome covers it.
    ring(6.22, top - 0.28, 0.78, silver);
    ring(4.7, top + 0.09, 0.55, gold, 0.9);
    b.lathe(
      x,
      y,
      top + 0.1,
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
    ring(2.84, top + 0.4, 0.42, ice, 2);
    b.lathe(
      x,
      y,
      top + 0.46,
      [
        [1.83, 0],
        [1.68, 0.22],
        [0, 0.26],
      ],
      whiteHot,
      2,
    );
  }
  // Cross walks between the two pairs of reactors join the side galleries.
  for (const z of levels.slice(0, 3)) {
    b.box(between, 0, z, 2.4, 2 * walk - 3.4, 0.48, steel);
    b.box(between, 0, z + 0.31, 1.67, 2 * walk - 3.4, 0.26, navy);
    for (const side of sides) b.box(between + side, 0, z + 0.45, 0.15, 2 * walk - 3.4, 0.17, gold, 0.72);
  }
  // The control deck stands between the reactors and the drive bank:
  // rows of lit switchgear, a raised dais and the display wall abaft it.
  const control = (hall.aft + well.aft) / 2;
  for (const side of sides) {
    b.box(control, side * 6, base + 2, 11, 2.8, 4, steel);
    for (let j = 0; j < 5; j++) {
      const x = control - 4 + j * 2;
      b.box(x, side * 6, base + 4.41, 1.81, 1.35, 1.4, navy);
      b.box(x, side * 5.22, base + 4.64, 1.58, 0.27, 0.87, j % 4 ? ice : gold, 1);
    }
  }
  b.box(control, 0, base + 0.35, 14, 10, 0.88, slate);
  for (let j = 0; j < 6; j++) b.box(control - 5 + j * 2, 0, base + 0.84, 1.66, 8, 0.12, steel);
  b.box(hall.aft + 2.2, 0, base + 5, 1.7, 15, 10, navy);
  for (let j = -2; j <= 2; j++) {
    b.box(hall.aft + 3.2, j * 2.83, base + 6.6, 0.25, 2.52, 4.55, steel);
    b.box(hall.aft + 3.35, j * 2.83, base + 6.6, 0.18, 2.32, 3.72, blue, 0.56);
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
  const halos = cores.map(({ room, crown }) => {
    const s = new Sprite(glow);
    s.position.set(room.x, room.y, crown - 0.55);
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
