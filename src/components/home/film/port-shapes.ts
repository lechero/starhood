import { Matrix4 } from 'three';

import { Kit, paint, type RGB } from '../highport/kit';

const TAU = Math.PI * 2;
const white: RGB = [0.86, 0.9, 0.95],
  slate: RGB = [0.26, 0.35, 0.47],
  navy: RGB = [0.1, 0.19, 0.36],
  teal: RGB = [0.18, 0.71, 0.66],
  rust: RGB = [0.72, 0.34, 0.22];

const turned = (a: number) => new Matrix4().makeRotationZ(a);

/** A row of lit windows round a drum that lies along z. */
function windows(kit: Kit, z: number, r: number, count: number) {
  for (let i = 0; i < count; i++)
    if (i % 5 !== 3) kit.in(turned((i / count) * TAU), () => kit.box([r, 0, z], [0.14, 0.34, 0.24], paint.ice, 1));
}

function solarWing(kit: Kit, x: number, side: number, panels: number) {
  kit.rod([x, 0, 0], [x + side * (panels * 3.3 + 1), 0, 0], 0.18, paint.steel);
  for (let i = 0; i < panels; i++)
    for (const y of [2.7, -2.7]) {
      const at = x + side * (2.2 + i * 3.3);
      kit.box([at, y, 0], [2.9, 4.6, 0.12], navy);
      kit.box([at, y, 0], [0.12, 4.7, 0.2], paint.steel);
      kit.box([at, y, 0], [3, 0.12, 0.2], paint.steel);
    }
}

function truss(kit: Kit, height: number, wide: number, tone: RGB) {
  const w = wide / 2,
    bays = Math.round(height / wide);
  for (const x of [-w, w]) for (const z of [-w, w]) kit.rod([x, 0, z], [x, height, z], 0.12, tone, 5);
  for (let i = 0; i < bays; i++) {
    const [a, b] = [(i / bays) * height, ((i + 1) / bays) * height];
    const s = i % 2 ? 1 : -1;
    for (const z of [-w, w]) kit.rod([-w * s, a, z], [w * s, b, z], 0.08, tone, 4);
    for (const x of [-w, w]) kit.rod([x, a, -w * s], [x, b, w * s], 0.08, tone, 4);
    kit.box([0, b, 0], [wide + 0.2, 0.14, wide + 0.2], tone);
  }
}

/** Shackleton Port: a hub with six tanks round it, wings of cells, and a mast. About forty units wide. */
export function portShape() {
  const kit = new Kit(0.42);
  kit.drum([0, 0, 0], 'z', 3.4, 9, white, 0, 3.4, 28);
  kit.drum([0, 0, 5.2], 'z', 4.1, 1.8, slate, 0, 3.6, 28);
  kit.drum([0, 0, -5.2], 'z', 3.6, 1.8, slate, 0, 4.1, 28);
  kit.drum([0, 0, 6.6], 'z', 2.5, 1.4, teal, 0, 2.2, 24);
  kit.drum([0, 0, 7.4], 'z', 1.7, 0.4, paint.ice, 1, 1.7, 20);
  for (const z of [-2.4, 0, 2.4]) windows(kit, z, 3.42, 30);
  for (let i = 0; i < 6; i++)
    kit.in(turned((i / 6) * TAU + 0.26), () => {
      kit.rod([3, 0, 0], [7, 0, 0], 0.42, paint.steel, 8);
      kit.drum([8.7, 0, 0], 'z', 2.3, 6.4, white, 0, 2.3, 20);
      for (const s of [1, -1]) {
        kit.drum([8.7, 0, s * 3.7], 'z', s > 0 ? 2.3 : 1.2, 1.2, i % 2 ? teal : slate, 0, s > 0 ? 1.2 : 2.3, 20);
        kit.drum([8.7, 0, s * 1.6], 'z', 2.42, 0.4, slate, 0, 2.42, 20);
      }
    });
  kit.in(new Matrix4().makeTranslation(0, 3, 0), () => {
    truss(kit, 15, 1.7, paint.steel);
    kit.box([0, 13, 0.9], [9, 2.3, 0.5], paint.pitch);
    for (let i = 0; i < 9; i++) kit.box([-3.6 + i * 0.9, 13, 1.2], [0.55, i % 4 === 3 ? 0.4 : 1.1, 0.1], paint.ice, 1);
    kit.drum([0, 16.2, 0], 'y', 0.5, 2.2, white, 0, 1.9, 16);
  });
  for (const side of [1, -1]) {
    kit.in(new Matrix4().makeTranslation(0, 0, -3), () => {
      kit.rod([side * 3, 0, 0], [side * 13, 0, 0], 0.4, paint.steel, 8);
      solarWing(kit, side * 12, side, 4);
    });
  }
  // The arm a freighter docks at.
  kit.rod([0, 0, 7], [0, 0, 19], 0.8, white, 12);
  for (let i = 0; i < 5; i++) kit.drum([0, 0, 9 + i * 2.2], 'z', 1, 0.5, i % 2 ? teal : slate, 0, 1, 14);
  kit.box([0, -0.4, 20], [3.6, 1.6, 3], slate);
  kit.box([0, -0.4, 21.6], [2.4, 0.7, 0.3], paint.ice, 1);
  return kit.build();
}

/** The yard on Phobos: slips with hulls in them, a tower, and tanks along the edge. It stands on y = 0. */
export function yardShape() {
  const kit = new Kit(0.42);
  kit.box([0, -0.5, 0], [34, 1.6, 15], slate);
  kit.box([0, 0.4, 0], [33, 0.3, 14], paint.steel);
  for (let i = 0; i < 12; i++) kit.box([-15.4 + i * 2.8, 0.7, 7.3], [0.8, 0.3, 0.4], paint.ice, 1);
  for (const x of [-11, 1]) {
    for (const z of [-5, 5])
      for (const dx of [-3.6, 3.6])
        kit.in(new Matrix4().makeTranslation(x + dx, 0.5, z), () => truss(kit, 10.5, 1.2, rust));
    for (const z of [-5, 5]) kit.box([x, 11.4, z], [9.4, 1, 1.5], rust);
    for (const dx of [-2.4, 2.4]) kit.box([x + dx, 11.4, 0], [0.9, 0.8, 11], rust);
    // A hull on the slip, half plated.
    kit.drum([x, 4.6, 0], 'z', 2.5, 7, white, 0, 2.5, 18);
    kit.drum([x, 4.6, 5.4], 'z', 2.5, 3.8, x < 0 ? teal : slate, 0, 0.7, 18);
    for (let i = 0; i < 4; i++) kit.drum([x, 4.6, -4.4 - i * 0.9], 'z', 2.4, 0.22, paint.steel, 0, 2.4, 18);
  }
  kit.in(new Matrix4().makeTranslation(12.6, 0.5, -1), () => {
    kit.box([0, 5, 0], [4.4, 10, 4.4], white);
    for (let k = 0; k < 6; k++)
      for (let i = 0; i < 4; i++)
        if ((i * 5 + k * 3) % 7) {
          kit.box([-1.5 + i, 1.8 + k * 1.4, 2.25], [0.55, 0.6, 0.1], paint.ice, 1);
          kit.box([-2.25, 1.8 + k * 1.4, -1.5 + i], [0.1, 0.6, 0.55], paint.ice, 1);
        }
    kit.drum([0, 11.4, 0], 'y', 3.4, 1.8, slate, 0, 2.8, 20);
    kit.drum([0, 12.6, 0], 'y', 2.8, 0.7, teal, 0, 2.8, 20);
    kit.rod([0, 12, 0], [0, 19, 0], 0.16, paint.steel);
  });
  for (const x of [7.4, 9.2]) kit.drum([x + 0.6, 2.4, 4.4], 'y', 0.85, 4, white, 0, 0.85, 14);
  return kit.build();
}

/** A short piece of the ring round the Earth, laid along x. The scene bends a row of them into the ring. */
export function ringShape(radius: number, pieces: number) {
  const size = 1.6,
    kit = new Kit(size);
  // The kit makes everything larger by its size, how far out the pieces are as well.
  const step = TAU / pieces,
    out = radius / size,
    long = out * step;
  for (let i = 0; i < pieces; i++) {
    const frame = new Matrix4().makeRotationY(i * step).multiply(new Matrix4().makeTranslation(0, 0, out));
    kit.in(frame, () => {
      kit.box([0, 0, 0], [long * 1.01, 1, 1.5], i % 3 ? white : slate);
      kit.box([0, 0.2, 0.9], [long * 0.86, 0.26, 0.5], i % 4 ? paint.ice : navy, i % 4 ? 0.9 : 0);
      if (i % 6 === 0) {
        kit.box([0, 0, 0.2], [2.6, 3.2, 3], slate);
        kit.box([0, 2.6, 0.2], [1.2, 2.6, 1.4], white);
      }
      if (i % 24 === 0) {
        kit.drum([0, 0, 0], 'y', 3, 6.6, white, 0, 3, 16);
        kit.drum([0, 4.6, 0], 'y', 4.4, 1.6, slate, 0, 3.4, 16);
        kit.rod([0, 5, 0], [0, 15, 0], 0.4, white);
      }
    });
  }
  return kit.build();
}
