import { TAU } from '~/lib/astro/constants';
import { Parts, sides, tank, type XYZ } from '../outposts/parts';
import { amber, brick, cold, copper, dark, door, floor, hull, mint, pale, panes, pipe, post, red, slate, steel, warm, white, yellow, type Kit } from './works-kit';

// The plants that make a thing out of what another plant made. Each has one
// shape that is seen from the port: a stack of panes, a flame, a row of glass
// jars, the ribs of a hull. What they make stands before the door.

const sea = [0x7fd6d0, 0x9be4e0, 0x63bdbb], sheetBlue = 0x1c3f8a, alloy = [0x8f9fc4, 0xa9b8d8, 0x7685ab], sweet = [0xe86a8a, 0xf2b84b, 0x58b7d9, 0x8fce6a];

export const plants: Record<string, (k: Kit) => void> = {
  // A round furnace with light in every mouth, and panes as high as a house in their racks.
  glassworks({ p, beacon, ember }) {
    floor(p, 0x3c4a50);
    const y = 4.6;
    p.disc(0, y, 2.6, 5.6, 4.4, brick);
    p.disc(0, y, 5.2, 5.2, 1, slate);
    p.sphere(0, y, 5.6, 4.9, 4.9, 3.6, brick);
    for (let i = 0; i < 9; i++) {
      const a = (TAU * (i + 0.5)) / 9;
      p.radial(0, y, 2.6, 5.5, a, 0.5, 2, 2.6, slate);
      ember.radial(0, y, 2.6, 5.72, a, 0.2, 1.3, 1.8, i % 3 ? 0xffc46a : 0xfff0c0, true);
      p.radial(0, y, 6.2, 5, a, 0.4, 0.4, 2.2, steel);
    }
    p.disc(0, y, 11.4, 1.3, 6.4, 0x8a4a3c);
    for (const z of [9.6, 12, 14.2]) p.disc(0, y, z, 1.5, 0.36, pale);
    ember.disc(0, y, 14.7, 1, 0.16, 0xffa04a, true);
    beacon.sphere(1.5, y, 14.6, 0.36, 0.36, 0.36, red, true);
    // The racks, and a pane in every slot.
    for (const s of sides) {
      const x = s * 7.4;
      p.box(x, -4.8, 0.8, 7, 5.2, 0.5, hull);
      for (const e of sides) p.beam([x + e * 3.4, -4.8, 0.8], [x + e * 3.4, -4.8, 6.4], 0.24, yellow);
      p.beam([x - 3.4, -4.8, 6.4], [x + 3.4, -4.8, 6.4], 0.2, yellow);
      for (let i = 0; i < 8; i++) {
        p.box(x - 2.8 + i * 0.8, -4.8, 3.5, 0.16, 4.4, 4.8, sea[i % 3]);
        p.box(x - 2.8 + i * 0.8, -7.02, 3.5, 0.2, 0.08, 4.8, 0xc8fff8, 0, true);
      }
    }
    // One pane on its way out, flat on the rollers.
    p.box(0, -5.4, 1, 3.4, 9, 0.6, slate);
    for (let i = 0; i < 6; i++) p.beam([-1.6, -9.2 + i * 1.5, 1.5], [1.6, -9.2 + i * 1.5, 1.5], 0.24, steel, false, true);
    ember.box(0, -5.8, 1.84, 2.6, 5.4, 0.14, 0x8ff2ea, 0, true);
    post(p, 4, -10.4, 3.8);
    post(p, -4, -10.4, 3.8);
  },
  // Three columns in their cages, a tangle of pipes, and a flame that says it runs.
  cracker({ p, beacon, ember }) {
    floor(p, 0x37393f);
    for (const [x, y, r, h] of [[-4.6, 4.4, 1.5, 12], [0, 5.6, 1.9, 15.4], [4.8, 4.2, 1.3, 9.6]]) {
      p.disc(x, y, 0.4 + h / 2, r, h, pale);
      p.sphere(x, y, 0.4 + h, r, r, r * 0.7, steel);
      for (let z = 2.4; z < h; z += 2.6) {
        p.disc(x, y, z, r + 0.5, 0.2, yellow);
        p.box(x, y - r - 0.06, z + 1.1, 0.6, 0.12, 0.5, amber, 0, true);
      }
      for (const a of [0.5, 2.6, 4.7]) p.beam([x + Math.cos(a) * (r + 0.5), y + Math.sin(a) * (r + 0.5), 0.4], [x + Math.cos(a) * (r + 0.5), y + Math.sin(a) * (r + 0.5), h], 0.1, steel);
    }
    pipe(p, [[-4.6, 4.4, 12.6], [-4.6, 2.2, 13.4], [0, 2.2, 13.4], [0, 5, 13.4]], 0.34, copper);
    pipe(p, [[0, 3.6, 10.4], [4.8, 2, 10.4], [4.8, 3.4, 9.4]], 0.34, 0x4f8fb4);
    pipe(p, [[-4.6, 2.8, 4], [0, 1.6, 4], [4.8, 2.8, 4]], 0.3, copper);
    // The flame, well away from everybody.
    p.beam([9.4, 6, 0.4], [9.4, 6, 15.4], 0.34, steel, false, true);
    for (const s of sides) p.beam([9.4 + s * 2, 6 - 2, 0.4], [9.4, 6, 11], 0.1, steel);
    p.disc(9.4, 6, 15.6, 0.7, 0.9, slate);
    ember.sphere(9.4, 6, 17, 0.8, 0.8, 1.5, 0xff9a3a, true);
    ember.sphere(9.4, 6, 16.7, 0.45, 0.45, 0.9, 0xfff0b8, true);
    beacon.sphere(0, 5.6, 17.6, 0.4, 0.4, 0.4, red, true);
    // Tar in from the left, black, and beads out to the right in every colour a pod comes in.
    for (const y of [-3, -7.2]) tank(p, -8 + (y + 7.2) * -0.4, y, 4.2, 1.9, 0x2b2b30, 0.4);
    pipe(p, [[-7, -3, 1.2], [-4.6, 0, 1.2], [-4.6, 3, 1.2]], 0.34, dark);
    p.box(3.4, -2.2, 3, 9, 4.6, 5.2, pale);
    p.box(3.4, -2.2, 5.8, 9.5, 5.1, 0.5, slate);
    for (let i = 0; i < 4; i++) {
      p.disc(0.4 + i * 2, -2.2, 6.9, 0.8, 1.8, sweet[i]);
      p.box(0.4 + i * 2, -4.58, 3.4, 1.3, 0.1, 2, panes[i * 2], 0, true);
      p.box(0.4 + i * 2.3, -7.4, 1.4, 1.9, 2.4, 1.9, sweet[(i + 1) % 4]);
      p.box(0.4 + i * 2.3, -7.4, 2.42, 1.5, 2, 0.16, white);
    }
    post(p, -3.4, -9.2, 3.8);
  },
  // Three rods as thick as a man go down into a pot, and what comes out is harder than what went in.
  furnace({ p, beacon, ember, spark }) {
    floor(p, 0x363b4a);
    const y = 3;
    for (const s of sides) for (const t of sides) p.beam([s * 5.4, y + t * 4.4, 0.4], [s * 4.6, y + t * 3.8, 14.4], 0.44, yellow);
    for (const z of [8.6, 14.4]) for (const s of sides) {
      const w = z > 9 ? 4.6 : 4.95, d = z > 9 ? 3.8 : 4.1;
      p.beam([-w, y + s * d, z], [w, y + s * d, z], 0.3, yellow);
      p.beam([s * w, y - d, z], [s * w, y + d, z], 0.3, yellow);
    }
    p.box(0, y, 14.6, 8, 6, 0.6, slate);
    p.disc(0, y, 3, 3.9, 4.6, 0x4a4650);
    p.disc(0, y, 5.5, 4.2, 0.6, steel);
    ember.disc(0, y, 5.84, 3.3, 0.16, 0xffe2b0, true);
    for (const z of [1.6, 3.4]) ember.disc(0, y, z, 3.96, 0.24, 0xff7a34, true);
    for (let i = 0; i < 3; i++) {
      const a = (TAU * i) / 3 + 0.5, x = Math.cos(a) * 1.6, v = y + Math.sin(a) * 1.6;
      p.disc(x, v, 11.4, 0.6, 9, 0x24262c);
      p.disc(x, v, 13.2, 0.95, 1.2, copper);
      spark.sphere(x, v, 6.5, 0.7, 0.7, 0.8, 0xdfeaff, true);
      pipe(p, [[x, v, 14.9], [x * 2, v + 2.6, 15.8], [x * 2, 9.6, 12.4]], 0.18, copper);
    }
    beacon.sphere(0, y, 15.6, 0.4, 0.4, 0.4, red, true);
    // Where the current comes from.
    p.box(0, 9.4, 3.2, 11, 3.4, 5.4, hull);
    for (let i = 0; i < 6; i++) p.box(-4.4 + i * 1.76, 7.62, 3.4, 1.1, 0.12, 2.6, i % 2 ? 0x8cc8ff : 0x4c78b8, 0, true);
    for (const x of [-3.2, 0, 3.2]) { p.disc(x, 9.4, 6.9, 0.7, 2, pale); p.disc(x, 9.4, 8, 0.95, 0.3, brick); }
    // Cobalt by the spoon, out of a bin of its own, and the bars in rows, blue as a cold morning.
    p.disc(-8.6, 2.4, 3.2, 1.8, 5.4, 0x3554a8);
    p.disc(-8.6, 2.4, 6.2, 2.1, 0.5, yellow);
    pipe(p, [[-7.4, 2.4, 5.2], [-4, 2.8, 6.6]], 0.3, 0x6f8fd8);
    for (let i = 0; i < 12; i++) {
      const col = i % 6, row = Math.floor(i / 6);
      for (let j = 0; j < 2 + ((i * 5) % 3); j++) p.box(-6.6 + col * 2.6, -5.4 - row * 2.6, 0.9 + j * 0.72, 2.1, 1.6, 0.58, alloy[(i + j) % 3]);
    }
    ember.box(-6.6, -5.4, 2.4, 2.1, 1.6, 0.2, 0xff8a4a, 0, true);
    post(p, 9.8, -4.4, 4);
  },
  // A hall that is open along the front, with a sheet running through it, blue, and never done.
  sheetmill(k) {
    const { p, beacon } = k;
    floor(p);
    p.box(0, 5.2, 3.4, 21, 6.4, 6, pale);
    p.box(0, 5.2, 0.9, 21.3, 6.7, 1, hull);
    p.beam([-10.6, 5.2, 6.4], [10.6, 5.2, 6.4], 3.3, steel, false, true);
    for (let i = 0; i < 6; i++) p.box(-7.5 + i * 3, 1.94, 3.7, 2.2, 0.12, 2.4, [cold, warm, cold, 0x2b5f74, cold, warm][i], 0, true);
    for (const x of [-9, -3, 3, 9]) p.beam([x - 0.2, 5.2, 6.4], [x + 0.2, 5.2, 6.4], 3.5, white, false, true);
    // The run of it: over one roller and under the next, out into the light.
    const rollers: XYZ[] = [[-9.4, -2.6, 3.4], [-5.6, -2.6, 2.2], [-1.8, -2.6, 3.4], [2, -2.6, 2.2], [5.6, -2.6, 3.4]];
    for (const [i, [x, y, z]] of rollers.entries()) {
      p.beam([x, y - 2.6, z], [x, y + 2.6, z], 0.5, pale, false, true);
      for (const s of sides) p.beam([x, y + s * 2.8, 0.4], [x, y + s * 2.8, z + 0.5], 0.24, slate);
      const next = rollers[i + 1];
      if (!next) continue;
      const mid = [(x + next[0]) / 2, (z + next[2]) / 2 + 0.3], rise = next[2] - z;
      for (let j = -2; j <= 2; j++) {
        p.beam([x, y + j * 0.94, z + 0.5], [next[0], y + j * 0.94, next[2] + 0.5], 0.42, sheetBlue);
        if (j % 2) p.box(mid[0], y + j * 0.94, mid[1] + 0.62, 0.3, 1.7, 0.1, rise > 0 ? 0x9cc4ff : 0x6ea0f0, 0, true);
      }
    }
    // And laid out to dry, as they say, where nothing was ever wet.
    for (const [x, a] of [[-7.4, 0.06], [-2.2, -0.04], [3, 0.05]]) {
      p.box(x, -8, 1.3, 4.6, 4, 0.2, sheetBlue, a);
      p.box(x, -8, 1.44, 4.4, 0.1, 0.06, 0xaecbff, a, true);
      p.box(x, -8, 1.44, 0.1, 3.8, 0.06, 0xaecbff, a, true);
      for (const s of sides) p.beam([x + s * 1.8, -8, 0.4], [x + s * 1.8, -8, 1.2], 0.16, steel);
    }
    beacon.sphere(10.2, 5.2, 10, 0.4, 0.4, 0.4, red, true);
    p.beam([10.2, 5.2, 9], [10.2, 5.2, 9.8], 0.12, steel);
    for (const s of sides) p.beam([9.4, -2.6 + s * 3.2, 0.4], [9.4, -2.6 + s * 3.2, 4.6], 0.34, yellow);
    const roll = new Parts();
    roll.beam([0, -2.5, 0], [0, 2.5, 0], 2, sheetBlue, false, true);
    for (const s of sides) roll.beam([0, s * 2.5 - 0.14, 0], [0, s * 2.5 + 0.14, 0], 2.4, yellow, false, true);
    for (let i = 0; i < 5; i++) roll.beam([Math.cos((i * TAU) / 5) * 2, -2.3, Math.sin((i * TAU) / 5) * 2], [Math.cos((i * TAU) / 5) * 2, 2.3, Math.sin((i * TAU) / 5) * 2], 0.12, 0x9cc4ff);
    for (const s of sides) for (let i = 0; i < 3; i++) roll.beam([0, s * 2.7, 0], [Math.cos((i * TAU) / 3) * 2.2, s * 2.7, Math.sin((i * TAU) / 3) * 2.2], 0.2, slate);
    k.turns = { parts: roll, at: [9.4, -2.6, 4.6], axis: 'y', speed: 0.7 };
  },
  // A shop with a drill head over its door that is as large as the shop, and turns.
  toolshop(k) {
    const { p, spark, beacon } = k;
    floor(p, 0x3e3a40);
    p.box(0, 5, 3.6, 17, 8, 6.4, 0xc9b48a);
    p.box(0, 5, 0.9, 17.4, 8.4, 1, hull);
    p.box(0, 5, 7, 17.6, 8.6, 0.6, slate);
    for (const x of [-6, -2, 2, 6]) { p.box(x, 5, 7.9, 1.6, 6.6, 1.2, steel); p.box(x - 0.86, 5, 7.9, 0.1, 6, 0.8, amber, 0, true); }
    for (let i = 0; i < 4; i++) p.box(-6.6 + i * 1.7, 0.92, 4, 1.3, 0.1, 1.8, panes[i], 0, true);
    p.box(5, 0.9, 2.9, 5.2, 0.2, 4.6, slate);
    p.box(5, 0.78, 2.7, 4.4, 0.1, 4, 0xc98a3e, 0, true);
    spark.box(4, 0.7, 2.4, 1.2, 0.1, 1.2, 0xd6f4ff, 0, true);
    p.disc(7.4, 7, 10, 0.8, 4.4, slate);
    beacon.sphere(7.4, 7, 12.6, 0.4, 0.4, 0.4, red, true);
    // The stand it turns in.
    for (const s of sides) {
      p.beam([-3.6, -4.8 + s * 3.2, 0.4], [-3.6, -4.8, 5.4], 0.36, yellow);
      p.box(-3.6, -4.8 + s * 3.2, 0.7, 1.6, 1.6, 0.6, slate);
    }
    p.beam([-6.2, -4.8, 5.4], [-2.2, -4.8, 5.4], 0.7, steel, false, true);
    p.box(-7, -4.8, 3, 2.4, 3.4, 5.2, hull);
    p.box(-7, -6.56, 3.6, 1.4, 0.1, 1, mint, 0, true);
    // The small ones, in a row with their teeth up.
    for (let i = 0; i < 5; i++) {
      const x = -1.4 + i * 2.5;
      p.disc(x, -9, 0.9, 0.95, 0.9, slate);
      p.disc(x, -9, 1.8, 0.8, 0.9, steel);
      p.disc(x, -9, 2.5, 0.52, 0.6, copper);
      p.disc(x, -9, 3, 0.24, 0.5, 0xdfe6ee);
    }
    post(p, 9.8, -5.2, 4);
    const head = new Parts();
    for (let i = 0; i < 5; i++) {
      head.beam([i * 1.1, 0, 0], [i * 1.1 + 1.1, 0, 0], 2.9 - i * 0.56, i % 2 ? copper : steel, false, true);
      for (let j = 0; j < 7 - i; j++) {
        const a = (TAU * j) / (7 - i) + i * 0.5, r = 2.9 - i * 0.56;
        head.beam([i * 1.1 + 0.5, Math.cos(a) * r, Math.sin(a) * r], [i * 1.1 + 1.3, Math.cos(a) * (r + 0.34), Math.sin(a) * (r + 0.34)], 0.26, j % 2 ? yellow : white);
      }
    }
    k.turns = { parts: head, at: [-1.4, -4.8, 5.4], axis: 'x', speed: 1.1 };
  },
  // Glass jars as high as a house, with a green light in them, and a white house with a cross.
  vats({ p, beacon, ember }) {
    floor(p, 0x45525a);
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.06 + (0.88 * i) / 5), x = Math.cos(a) * 8.4, y = Math.sin(a) * 7.4 + 0.6, tone = [0x69e8a4, 0x8ff0c0, 0x53c99a][i % 3];
      p.disc(x, y, 1, 2.1, 1.2, slate);
      // The brew is lit from below and glows through the glass. Hoops hold it.
      ember.disc(x, y, 4.4, 1.6, 5.4, tone, true);
      p.disc(x, y, 7.6, 1.9, 0.9, pale);
      p.sphere(x, y, 8, 1.8, 1.8, 1, white);
      for (const z of [3, 5.4]) p.disc(x, y, z, 1.76, 0.2, steel);
      for (let j = 0; j < 4; j++) p.beam([x + Math.cos(a + j * 1.571 + 0.8) * 1.76, y + Math.sin(a + j * 1.571 + 0.8) * 1.76, 1.4], [x + Math.cos(a + j * 1.571 + 0.8) * 1.76, y + Math.sin(a + j * 1.571 + 0.8) * 1.76, 7.4], 0.12, white);
      pipe(p, [[x, y, 8.8], [x * 0.72, y * 0.72 + 0.4, 9.8], [x * 0.4, 2.4, 8]], 0.18, [0x58b7d9, copper][i % 2]);
    }
    p.disc(0, 1.6, 4, 4.3, 7.2, white);
    p.sphere(0, 1.6, 7.6, 4.3, 4.3, 2.4, pale);
    for (let i = 0; i < 13; i++) p.radial(0, 1.6, 5.6, 4.32, (TAU * i) / 13, 0.2, 1.3, 1.1, panes[(i * 3) % 8], true);
    p.disc(0, 1.6, 3.9, 4.44, 0.34, mint);
    p.beam([0, 1.6, 9.6], [0, 1.6, 12.6], 0.14, steel);
    beacon.sphere(0, 1.6, 12.8, 0.4, 0.4, 0.4, 0x6dffb8, true);
    // The way in, where everybody washes, and a green cross over it.
    p.box(0, -4.4, 2, 5, 5, 3.2, white);
    p.box(0, -4.4, 3.8, 5.4, 5.4, 0.4, slate);
    door(p, 0, -7, 2, 2.2, mint);
    p.box(0, -6.9, 5.6, 2.9, 0.4, 2.9, slate);
    for (const [w, h] of [[2.3, 0.8], [0.8, 2.3]]) p.box(0, -7.14, 5.6, w, 0.12, h, 0x5dffae, 0, true);
    for (const s of sides) {
      post(p, s * 5, -9.2, 3.4);
      for (let i = 0; i < 4; i++) {
        p.box(s * (4.4 + i * 1.6), -6, 1.2, 1.3, 1.8, 1.5, white);
        p.box(s * (4.4 + i * 1.6), -6.94, 1.3, 0.8, 0.1, 0.24, 0x5dffae, 0, true);
      }
    }
  },
  // The ribs of a ship nobody has ordered yet, under a crane that is wider than she is.
  frameshop({ p, spark, beacon }) {
    floor(p, 0x3a4046);
    for (const s of sides) {
      p.beam([s * 11, -7.6, 0.6], [s * 11, 7.6, 0.6], 0.34, steel);
      for (const y of [-1.6, 3.4]) p.beam([s * 11, y, 0.6], [s * 10, 0.9, 15], 0.4, yellow);
      p.box(s * 11, 0.9, 1, 1.4, 7.6, 1, slate);
    }
    p.box(0, 0.9, 15.2, 22, 1.8, 1.4, yellow);
    for (let i = 0; i < 9; i++) p.box(-9 + i * 2.25, -0.06, 15.2, 0.5, 0.12, 1.2, slate, 0);
    p.box(3.6, 0.9, 14, 2.4, 2.4, 1.1, slate);
    p.box(3.6, -0.36, 14, 1.6, 0.1, 0.6, warm, 0, true);
    p.beam([3.6, 0.9, 13.6], [3.6, 0.9, 10.9], 0.1, dark);
    beacon.sphere(-10, 0.9, 16.4, 0.4, 0.4, 0.4, red, true);
    beacon.sphere(10, 0.9, 16.4, 0.4, 0.4, 0.4, red, true);
    // Five frames on a keel. The last one hangs in the crane.
    p.box(-0.4, 1.4, 1.5, 15, 1.6, 1, hull);
    for (let i = 0; i < 5; i++) {
      const x = -7 + i * 3.3 + (i > 3 ? 0.6 : 0), lift = i > 3 ? 1.6 : 0, r = 4.2 - Math.abs(i - 1.6) * 0.34;
      let last: XYZ | undefined;
      for (let j = 0; j <= 10; j++) {
        const a = -Math.PI / 2 + (TAU * j) / 10, next: XYZ = [x, 1.4 + Math.cos(a) * r, 5.9 + lift + Math.sin(a) * r];
        if (last) p.beam(last, next, 0.34, i % 2 ? pale : 0xb9c4d0);
        last = next;
      }
    }
    for (const a of [-0.5, 0.5, 1.571, 2.64, 3.64]) p.beam([-7, 1.4 + Math.cos(a) * 3.8, 5.9 + Math.sin(a) * 3.8], [2.9, 1.4 + Math.cos(a) * 3.8, 5.9 + Math.sin(a) * 3.8], 0.2, steel);
    // Her first plates.
    for (const x of [-5.4, -2.1]) for (let j = 0; j < 3; j++) p.beam([x - 1.4, 1.4 - 3.5 - j * 0.3, 3.6 + j * 1.9], [x + 1.4, 1.4 - 3.5 - j * 0.3, 3.6 + j * 1.9], 0.78, [0xd9563c, 0xc44a33][j % 2]);
    for (const [x, y, z] of [[-3.7, -2.6, 7.6], [1.2, -2.4, 5.2], [6.4, 1.4, 11.8]]) spark.sphere(x, y, z, 0.6, 0.6, 0.6, 0xdff6ff, true);
    // Sections that are sold, each on its cradle.
    for (const [x, tone] of [[-7, 0xe2b23f], [-0.6, pale], [5.8, 0x3f9f83]]) {
      p.box(x, -8, 0.8, 4.4, 3.2, 0.5, slate);
      p.beam([x - 1.9, -8, 2.5], [x + 1.9, -8, 2.5], 1.6, tone, false, true);
      for (const e of sides) p.beam([x + e * 1.9 - 0.12, -8, 2.5], [x + e * 1.9 + 0.12, -8, 2.5], 1.74, steel, false, true);
    }
    p.box(7.4, 7.6, 2.2, 5.4, 3.6, 3.6, pale);
    p.box(7.4, 5.74, 2.6, 4, 0.1, 1.2, warm, 0, true);
  },
  // A hangar with six doors. Something small looks out of each, and waits to be told.
  droneshop(k) {
    const { p, beacon, spark } = k;
    floor(p, 0x2f3c48);
    const y = 3.6;
    p.disc(0, y, 2.9, 6.9, 4.8, pale);
    p.disc(0, y, 0.9, 7.2, 1, hull);
    p.disc(0, y, 5.5, 7.3, 0.6, slate);
    p.disc(0, y, 7, 4.4, 2.6, white);
    for (let i = 0; i < 9; i++) p.radial(0, y, 7.1, 4.42, (TAU * i) / 9, 0.16, 1.9, 1.1, [cold, cold, 0x2b5f74][i % 3], true);
    p.disc(0, y, 8.6, 4.7, 0.5, slate);
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI / 2 + (i - 2.5) * 0.5;
      p.radial(0, y, 2.6, 6.8, a, 0.5, 2.7, 3.2, slate);
      p.radial(0, y, 2.5, 7.06, a, 0.12, 2.1, 2.6, i % 2 ? 0x2c5a7c : warm, true);
    }
    /** One of them: a body, four arms and an eye. */
    const drone = (x: number, v: number, z: number, tone: number, a: number) => {
      p.box(x, v, z, 1.3, 1, 0.6, tone, a);
      p.box(x + Math.sin(a) * 0.52, v - Math.cos(a) * 0.52, z, 0.5, 0.1, 0.24, 0x9fe8ff, a, true);
      for (const s of sides) for (const t of sides) {
        const ex = x + Math.cos(a) * s * 1.1 - Math.sin(a) * t * 0.9, ey = v + Math.sin(a) * s * 1.1 + Math.cos(a) * t * 0.9;
        p.beam([x, v, z], [ex, ey, z + 0.2], 0.09, steel);
        p.box(ex, ey, z + 0.3, 0.84, 0.2, 0.1, slate, a + s * t * 0.7);
      }
    };
    // Pads before the doors, some with a drone on them, and two that are being tried out.
    for (const [x, v, tone, on] of [[-8.4, -4.6, yellow, 1], [-4.4, -8.4, mint, 0], [0, -6, white, 1], [4.4, -8.4, 0xd9563c, 1], [8.4, -4.6, yellow, 1]] as const) {
      p.disc(x, v, 0.66, 1.9, 0.3, slate);
      for (let i = 0; i < 4; i++) p.radial(x, v, 0.84, 1.6, i * 1.571 + 0.785, 0.3, 0.3, 0.1, mint, true);
      if (on) drone(x, v, 1.5, tone, x * 0.08);
    }
    drone(-4.4, -8.4, 6, mint, 0.3);
    drone(6.6, -2.4, 9.4, 0xd9563c, -0.5);
    for (const [x, v, z] of [[-4.4, -8.4, 5.5], [6.6, -2.4, 8.9]]) spark.sphere(x, v, z, 0.24, 0.24, 0.24, 0xbff0ff, true);
    p.beam([0, y, 8.8], [0, y, 11.6], 0.34, steel);
    beacon.sphere(0, y, 15.2, 0.36, 0.36, 0.36, red, true);
    p.beam([0, y, 11.6], [0, y, 15], 0.1, steel);
    for (const s of sides) tank(p, s * 9.4, 4.8, 3.6, 1.4, yellow, 0.4);
  },
};

/** What a larger bay has more of: two stores with a lit belt behind it for the first size up, and two beside it for the second. They stand on the edge of the same floor. */
export function annex({ p, ember }: Kit, size: number) {
  for (let i = 0; i < size * 2; i++) {
    const a = Math.PI / 2 + (i % 2 ? 1 : -1) * (i < 2 ? 0.76 : 1.5), x = Math.cos(a) * 11.9, y = Math.sin(a) * 11.9, h = i < 2 ? 11 : 8;
    p.disc(x, y, 0.5 + h / 2, 1.05, h, white);
    p.sphere(x, y, 0.5 + h, 1.05, 1.05, 0.8, steel);
    for (const z of [h * 0.5, h - 0.3]) p.disc(x, y, z, 1.18, 0.34, yellow);
    ember.disc(x, y, h * 0.76, 1.12, 0.6, size > 1 ? 0xffd27a : cold, true);
    p.beam([x * 0.96, y * 0.96, 2], [x * 0.7, y * 0.7, 2], 0.3, copper);
  }
}
