import { Group, Matrix4, Mesh, type Material } from 'three';

import { Kit, paint, type RGB } from './kit';

// What the robot arms of the dock stand on. The big one rides on a carriage
// that rolls along a bridge. The others stand on a head that is clamped over
// the top of a painted tower. Everything here counts from the middle of what
// it carries: y = 0 is the top of the rails, or the underside of an arm.

/** From the top of the rails to the underside of the arm on the carriage. */
export const RISE = 27;
/** Half the distance between the two rails. */
export const GAUGE = 17;
const WEST = -66,
  EAST = 172,
  MIDDLE = (WEST + EAST) / 2,
  LONG = EAST - WEST;
/** Where the painted tower carries the bridge. */
const ON_TOWER = 130;

const turned = (angle: number) => new Matrix4().makeRotationY(angle);

/** A plate that stands out from a face, with a bolt in every corner. */
function plate(kit: Kit, x: number, y: number, z: number, side: number, w: number, h: number, color: RGB) {
  kit.box([x, y, z + side], [w, h, 2.6], color);
  for (const u of [-1, 1])
    for (const v of [-1, 1])
      kit.box([x + u * (w / 2 - 2.6), y + v * (h / 2 - 2.6), z + side * 2.6], [1.8, 1.8, 1], paint.pitch);
}

/** Yellow and dark by turns, along a face. */
function hazard(kit: Kit, x0: number, x1: number, y: number, z: number, side: number, h: number) {
  kit.box([(x0 + x1) / 2, y, z], [x1 - x0, h, 2], paint.pitch);
  const step = h * 1.9;
  for (let x = x0 + step * 0.3; x + step * 0.8 < x1; x += step)
    kit.prism(
      [
        [x, y - h / 2],
        [x + step * 0.45, y - h / 2],
        [x + step * 0.8, y + h / 2],
        [x + step * 0.35, y + h / 2],
      ],
      Math.min(z, z + side * 1.5),
      Math.max(z, z + side * 1.5),
      paint.brass,
    );
}

/** The foot of an arm: a cone with ribs all round, between two bolted rings. */
function pedestal(kit: Kit, r: number, high: number) {
  const base = r * 1.24;
  kit.drum([0, -high + 1.2, 0], 'y', base, 2.4, paint.steel, 0, base, 30);
  kit.drum([0, -high / 2, 0], 'y', r * 1.06, high - 2, paint.ivory, 0, r * 0.84, 30);
  kit.drum([0, -1, 0], 'y', r, 2.4, paint.dark, 0, r, 30);
  for (let i = 0; i < 12; i++)
    kit.in(turned((i / 12) * Math.PI * 2 + 0.13), () => {
      kit.prism(
        [
          [r * 0.8, -high + 2],
          [base - 1, -high + 2],
          [r * 0.98, -1.8],
          [r * 0.8, -1.8],
        ],
        -1,
        1,
        paint.pale,
      );
      kit.drum([base - 1.9, -high + 2.8, r * 0.27], 'y', 1.1, 1.6, paint.pitch, 0, 1.1, 6);
    });
}

function bridge() {
  const kit = new Kit(1);
  for (const s of [1, -1]) {
    const z = s * GAUGE,
      face = z + s * 5;
    kit.box([MIDDLE, -1.8, z], [LONG - 8, 3.6, 3], paint.rod);
    kit.box([MIDDLE, -4.6, z], [LONG - 4, 2.4, 9], paint.dark);
    kit.box([MIDDLE, -7.2, z], [LONG, 3, 15], paint.steel);
    kit.box([MIDDLE, -22, z], [LONG, 28, 9], paint.dark);
    kit.box([MIDDLE, -37.4, z], [LONG, 3.4, 15], paint.steel);
    for (let i = 0; i < 6; i++) {
      const x = WEST + 32 + i * 35;
      plate(kit, x, -22, face, s, 32, 24, i === 2 || i === 5 ? paint.pale : paint.ivory);
      if (i % 2) kit.box([x + 4, -19, face + s * 2.8], [13, 8, 1.2], paint.pale);
      else for (let w = 0; w < 4; w++) kit.box([x - 9 + w * 6, -25, face + s * 2.8], [3.8, 3.6, 1.2], paint.lamp, 1);
    }
    // Chairs under the rail.
    for (let x = WEST + 8; x < EAST; x += 12) kit.box([x, -4.4, z + s * 5.4], [3.4, 2.6, 3], paint.pitch);
    for (const end of [WEST + 7, EAST - 7]) {
      kit.box([end, -22, z + s * 1.4], [14, 31, 14], paint.orange);
      kit.box([end, -22, face + s * 4], [8, 16, 1.6], paint.rust);
      // The stop that holds the carriage if all else fails.
      const way = end < 0 ? 1 : -1,
        foot = end < 0 ? WEST : EAST;
      kit.prism(
        [
          [foot, -6],
          [foot + way * 15, -6],
          [foot + way * 5, 13],
          [foot, 13],
        ],
        z - 4,
        z + 4,
        paint.orange,
      );
      kit.drum([foot + way * 9, 7, z], 'x', 3.8, 11, paint.pitch, 0, 3.8, 12);
    }
  }
  for (let x = WEST + 10; x < EAST; x += 15) kit.box([x, -8, 0], [5, 3, GAUGE * 2], paint.steel);
  for (const end of [WEST + 3, EAST - 3]) {
    kit.box([end, -22, 0], [7, 33, GAUGE * 2 + 13], paint.orange);
    for (const z of [-10, 0, 10]) kit.box([end + Math.sign(end) * 3.8, -18, z], [1.4, 4, 5], paint.lamp, 1);
  }
  // The head on the painted tower: a cross beam, a neck, and a clamp on each side.
  const x = ON_TOWER;
  kit.box([x, -43, 0], [66, 8, 50], paint.steel);
  kit.prism(
    [
      [x - 31, -46],
      [x + 31, -46],
      [x + 25, -60],
      [x - 25, -60],
    ],
    -21,
    21,
    paint.ivory,
  );
  kit.box([x, -63, 0], [58, 7, 46], paint.dark);
  for (const u of [-1, 1]) {
    kit.box([x + u * 25, -58, 23.6], [9, 26, 5], paint.orange);
    kit.box([x + u * 25, -50, 26.4], [4, 4, 1.4], paint.pitch);
    kit.box([x + u * 25, -62, 26.4], [4, 4, 1.4], paint.pitch);
  }
  for (let i = -1; i <= 1; i++) kit.box([x + i * 9, -53, 21.6], [6, 4.4, 1.6], paint.lamp, 1);
  return kit.build();
}

/** The tower under the west end of the bridge, `high` from the rails to the pier. */
function tower(high: number) {
  const kit = new Kit(1),
    top = -50,
    foot = -high + 7;
  const wide = (y: number) => 21 + (17 * (top - y)) / (top - foot);
  kit.box([0, -43, 0], [58, 8, 50], paint.steel);
  kit.box([0, -49, 0], [50, 6, 44], paint.orange);
  for (const s of [1, -1]) {
    const z = s * 18;
    for (const u of [1, -1]) {
      kit.prism(
        [
          [u * wide(foot) - 6, foot],
          [u * wide(foot) + 6, foot],
          [u * wide(top) + 4.5, top],
          [u * wide(top) - 4.5, top],
        ],
        z - 5,
        z + 5,
        paint.ivory,
      );
      // A band of orange round each leg, and the shoe it stands on.
      const y = top - 26;
      kit.box([u * wide(y), y, z], [13, 15, 12.5], paint.orange);
      kit.box([u * wide(foot), foot - 2, z], [25, 9, 17], paint.steel);
      for (const b of [-8, 8]) kit.drum([u * wide(foot) + b, foot + 3.4, z + s * 5], 'y', 2, 2.4, paint.pitch, 0, 2, 7);
    }
    const levels = 5,
      step = (top - foot - 8) / levels;
    for (let i = 0; i < levels; i++) {
      const y0 = foot + 6 + step * i,
        y1 = y0 + step;
      kit.rod([-wide(y0), y0, z], [wide(y1), y1, z], 2.1, paint.steel);
      kit.rod([wide(y0), y0, z], [-wide(y1), y1, z], 2.1, paint.steel);
      if (i) kit.box([0, y0, z], [wide(y0) * 2 + 9, 5.4, 9], paint.pale);
    }
  }
  // Two cabins with somebody at home, half way up and near the top.
  for (const [y, tall] of [
    [top - 64, 23],
    [foot + 66, 26],
  ]) {
    const w = wide(y) * 2 - 6;
    kit.box([0, y, 4], [w, tall, 38], paint.pale);
    kit.box([0, y + tall / 2, 4], [w + 9, 3, 44], paint.dark);
    kit.box([0, y - tall / 2, 4], [w + 9, 3, 44], paint.dark);
    for (let x = -w / 2 + 7; x < w / 2 - 3; x += 8) kit.box([x, y + 2, 23.4], [5.2, 6, 1.4], paint.lamp, 1);
    kit.box([-w / 2 + 9, y - 7, 23.4], [11, 4, 1.4], paint.orange);
  }
  // The rails of the lift, on the side of the sun.
  for (const z of [-7, 7]) kit.rod([-wide(foot) - 9, foot, z], [-wide(top) - 9, top, z], 1.5, paint.rod, 5);
  return kit.build();
}

function cabin() {
  const kit = new Kit(1);
  kit.box([0, 0, 0], [13, 19, 20], paint.ivory);
  kit.box([0, 10, 0], [15, 2.6, 22], paint.orange);
  kit.box([0, -10, 0], [15, 2.6, 22], paint.dark);
  kit.box([0, 2, 10.4], [8, 7, 1.4], paint.lamp, 1);
  kit.box([-6.9, 2, 0], [1.4, 7, 12], paint.lamp, 1);
  return kit.build();
}

/** The carriage: four pairs of wheels, a frame, and the foot of the arm on top. */
function carriage(r: number) {
  const kit = new Kit(1);
  pedestal(kit, r, 10);
  kit.box([0, -13, 0], [88, 7, GAUGE * 2 + 18], paint.steel);
  for (const s of [1, -1]) {
    const z = s * (GAUGE + 9.4);
    hazard(kit, -43, 43, -13, z, s, 6);
    for (const u of [1, -1]) {
      const x = u * 29;
      kit.prism(
        [
          [x - 13, -16],
          [x + 13, -16],
          [x + 10, -23],
          [x - 10, -23],
        ],
        s * GAUGE - 5.5,
        s * GAUGE + 5.5,
        paint.orange,
      );
      for (const w of [-7, 7]) {
        kit.drum([x + w, -RISE + 5.4, s * GAUGE], 'z', 5.4, 15, paint.dark, 0, 5.4, 16);
        kit.drum([x + w, -RISE + 5.4, s * GAUGE], 'z', 2.4, 17, paint.brass, 0, 2.4, 10);
      }
    }
    // Hooks that reach under the top of the girder, so that no load can tip it.
    kit.box([0, -25, z], [18, 20, 3.4], paint.ivory);
    kit.box([0, -36, z - s * 2], [18, 4, 7], paint.orange);
    for (const x of [-5, 5]) kit.drum([x, -24, z + s * 1.4], 'z', 1.8, 2.4, paint.pitch, 0, 1.8, 8);
    // Lamps at both ends.
    for (const u of [1, -1]) kit.box([u * 44.4, -13, s * 15], [1.8, 4, 8], paint.lamp, 1);
  }
  // Motors, and the cable from the chain to the arm.
  for (const u of [1, -1]) {
    kit.drum([u * 37, -4, 15], 'y', 5, 12, paint.pale);
    kit.drum([u * 37, 3, 15], 'y', 3.4, 3, paint.orange);
  }
  kit.box([-37, -5, -14], [12, 10, 14], paint.pale);
  kit.hose(
    [
      [-37, 0, -12],
      [-36, 8, -8],
      [-30, 9, -3],
      [-22, 4, 0],
    ],
    1.9,
    paint.pitch,
  );
  return kit.build();
}

function link() {
  const kit = new Kit(1);
  kit.box([0, 0, 0], [9.4, 5.6, 8], paint.pitch);
  kit.box([0, 0, 4.3], [5, 2.6, 1], paint.steel);
  return kit.build();
}

/** Puts things together that share one material. */
function bench(material: Material) {
  const shapes = new Set<Mesh['geometry']>();
  return {
    add(to: Group, shape: Mesh['geometry']) {
      const mesh = new Mesh(shape, material);
      mesh.frustumCulled = false;
      to.add(mesh);
      shapes.add(shape);
      return mesh;
    },
    dispose() {
      for (const shape of shapes) shape.dispose();
    },
  };
}

/** The bridge with its tower. Its group stands on the rails over the tower, and x runs along them. */
export function createRunway(high: number, run: number, material: Material) {
  const root = new Group(),
    { add, dispose } = bench(material);
  add(root, bridge());
  add(root, tower(high));
  const lift = add(root, cabin());
  // The chain that feeds the arm lies along the front of the bridge. It is fixed
  // half way and folds back over itself, so its bend goes half as far as the carriage.
  const shape = link(),
    BEND = 7,
    PITCH = 9.6,
    fixed = run / 2,
    chain = fixed + Math.PI * BEND + 24,
    links = Array.from({ length: Math.floor(chain / PITCH) }, () => add(root, shape));
  return {
    root,
    /** `at` is the place of the carriage on the rails, and `up` that of the lift from 0 to 1. */
    set(at: number, up: number) {
      const end = at - 8,
        bend = (fixed + end + chain - Math.PI * BEND) / 2;
      links.forEach((mesh, i) => {
        let d = (i + 0.5) * PITCH;
        const z = GAUGE + 17,
          low = -40;
        if (d < bend - fixed) mesh.position.set(fixed + d, low, z);
        else if ((d -= bend - fixed) < Math.PI * BEND) {
          const a = d / BEND;
          mesh.position.set(bend + Math.sin(a) * BEND, low + (1 - Math.cos(a)) * BEND, z);
          mesh.rotation.z = a;
          return;
        } else mesh.position.set(bend - (d - Math.PI * BEND), low + BEND * 2, z);
        mesh.rotation.z = 0;
      });
      const y = -high + 26 + (high - 92) * up;
      lift.position.set(-30 - (17 * (-50 - y)) / (high - 57), y, 0);
    },
    dispose,
  };
}
export type Runway = ReturnType<typeof createRunway>;

/** The carriage under an arm with a foot of this radius, turned the way the rails run. */
export function createCarriage(r: number, yaw: number, material: Material) {
  const root = new Group(),
    { add, dispose } = bench(material);
  add(root, carriage(r));
  root.rotation.y = -yaw;
  return { root, dispose };
}

export interface Head {
  /** How wide the top of the painted tower is that it goes over, and how far down. */
  wide: number;
  tall: number;
  /** From the deck up to the arm. */
  rise: number;
  yaw: number;
}

/** A head over the top of a painted tower, with the foot of an arm on it. */
export function createHead({ wide, tall, rise, yaw }: Head, r: number, material: Material) {
  const root = new Group(),
    { add, dispose } = bench(material);
  const kit = new Kit(1),
    deep = wide * 0.84,
    x = wide / 2,
    z = deep / 2,
    low = -rise - 4;
  pedestal(kit, r, rise);
  kit.box([0, -rise - 1.6, 0], [wide + 4, 3.2, deep + 4], paint.steel);
  // Girders on all four sides, so that the tower goes up into it.
  kit.box([0, low - tall / 2, 0], [wide - 3, tall - 1, deep - 3], paint.dark);
  for (const s of [1, -1]) {
    plate(kit, 0, low - tall * 0.42, s * (z - 1.5), s, wide * 0.5, tall * 0.72, paint.ivory);
    for (const u of [1, -1]) {
      kit.box([u * (x - 5), low - tall / 2, s * (z - 1)], [11, tall, 5], paint.orange);
      // The clamp that holds on below.
      kit.box([u * (x - 5), low - tall - 2.5, s * (z - 2)], [7, 7, 6], paint.dark);
      kit.drum([u * (x - 5), low - tall * 0.3, s * (z + 1.6)], 'z', 1.7, 2, paint.pitch, 0, 1.7, 8);
      kit.drum([u * (x - 5), low - tall * 0.72, s * (z + 1.6)], 'z', 1.7, 2, paint.pitch, 0, 1.7, 8);
      kit.in(turned(Math.PI / 2), () =>
        kit.box([s * (z - 5), low - tall / 2, u * (x - 1)], [11, tall, 5], paint.orange),
      );
    }
    for (let i = -1; i <= 1; i++)
      kit.box([i * wide * 0.13, low - tall * 0.4, s * (z + 0.6)], [wide * 0.08, tall * 0.22, 1.4], paint.lamp, 1);
  }
  kit.in(turned(Math.PI / 2), () => {
    for (const s of [1, -1]) plate(kit, 0, low - tall * 0.42, s * (x - 1.5), s, deep * 0.44, tall * 0.72, paint.pale);
  });
  // The box the power comes from, and its cable.
  kit.box([-x + 6, -rise + 4, z - 6], [8, 9, 7], paint.pale);
  kit.box([-x + 6, -rise + 5, z - 2.2], [4, 3, 1], paint.ice, 1);
  kit.hose(
    [
      [-x + 7, -rise + 8, z - 7],
      [-r * 0.9, 1, z * 0.5],
      [-r * 0.7, 3, 4],
    ],
    1.1,
    paint.pitch,
  );
  add(root, kit.build());
  root.rotation.y = -yaw;
  return { root, dispose };
}
