import { TAU } from '~/lib/astro/constants';
import { sides } from '../outposts/parts';
import { amber, cold, copper, dark, door, floor, hull, lamp, pale, panes, pipe, post, red, slate, steel, white, yellow, type Kit } from './works-kit';

// The two plants of a base that deal in fuel. In the refinery water goes in at
// one end and comes out as two cold liquids, and what nobody can use burns on
// top of a stack. The tank farm is four spheres on legs, a reel of hose and a
// boom for whoever comes alongside. A sphere with cold fuel in it has frost on
// it, as high as the fuel stands: that is how everybody reads a tank.

const frost = 0xf3fbff, rime = 0xcfe9f5, oxygen = 0x7fc4f0;
/** A sphere without frost is dull steel, so that the white line on it can be read from far off. */
const bare = 0x71828c;
/** Middle and size of each sphere of the farm. */
export const spheres: readonly [x: number, y: number, z: number, r: number][] = [[-5.6, 5.2, 7.4, 4.4], [5.6, 5.2, 7.4, 4.4], [-7.4, -4.4, 5.4, 3.1], [7.4, -4.4, 5.4, 3.1]];
/** How high the frost stands on the spheres, from empty to full, over the floor. */
export const frostTo = (full: number) => (full <= 0 ? -Infinity : full >= 1 ? Infinity : 2.2 + full * 9.6);

export const fuelPlants: Record<string, (k: Kit) => void> = {
  refinery(k) {
    const { p, beacon, ember, spark } = k;
    floor(p, 0x39424a);
    // The hall where water is taken apart: cells in rows behind glass.
    p.box(-4.2, -3.4, 3.1, 9.6, 6.4, 5.2, pale);
    p.box(-4.2, -3.4, 5.9, 10.2, 7, 0.6, slate);
    for (let i = 0; i < 6; i++) {
      const x = -8.2 + i * 1.6;
      p.box(x, -6.66, 3.2, 1.24, 0.14, 3.4, dark);
      ember.box(x, -6.76, 3.2, 0.86, 0.08, 2.9, i % 2 ? 0x8fe6ff : 0x5fc8ff, 0, true);
      p.box(x, -6.84, 3.2, 1.3, 0.1, 0.16, yellow);
    }
    for (let i = 0; i < 3; i++) {
      p.disc(-7.2 + i * 3, -3.4, 6.9, 1, 1.5, hull);
      for (let j = 0; j < 6; j++) p.radial(-7.2 + i * 3, -3.4, 7.7, 0.62, (TAU * j) / 6, 0.14, 0.9, 0.14, steel);
    }
    // Two cold columns in their cages. The thick one is hydrogen, the slim one is oxygen.
    for (const [x, y, r, h, tone] of [[-5.4, 5.2, 2, 15.6, white], [-0.4, 6.8, 1.4, 12.6, oxygen]] as const) {
      p.disc(x, y, 0.5 + h / 2, r, h, tone);
      p.sphere(x, y, 0.5 + h, r, r, r * 0.8, steel);
      for (let z = 2.8; z < h; z += 3) {
        p.disc(x, y, z, r + 0.66, 0.18, yellow);
        for (let i = 0; i < 5; i++) p.radial(x, y, z + 0.6, r + 0.6, (TAU * i) / 5, 0.08, 0.08, 1.1, steel);
        ember.box(x, y - r - 0.08, z + 1.6, 0.5, 0.1, 0.7, panes[Math.round(z) % 3], 0, true);
      }
      p.beam([x + r + 0.3, y, 0.4], [x + r + 0.3, y, h], 0.12, steel);
      p.beam([x + r + 0.3, y + 0.7, 0.4], [x + r + 0.3, y + 0.7, h], 0.12, steel);
      for (let z = 1.2; z < h; z += 1.2) p.box(x + r + 0.3, y + 0.35, z, 0.08, 0.7, 0.08, steel);
    }
    pipe(p, [[-5.4, 3.4, 14.4], [-5.4, 1.8, 14.4], [-5.4, 1.8, 6.2]], 0.36, copper);
    pipe(p, [[-3.4, 5.8, 11], [-1.8, 6.5, 11]], 0.3, 0x4f8fb4);
    pipe(p, [[-0.4, 5.4, 8.4], [-0.4, 1.4, 8.4], [-0.4, 1.4, 1.4], [3, -1, 1.4]], 0.32, 0x4f8fb4);
    // What is made waits in two drums and a cold sphere.
    p.sphere(6.6, -3.4, 4.6, 3, 3, 3, frost);
    p.ring(6.6, -3.4, 4.6, 3.06, 0.2, oxygen);
    for (let i = 0; i < 6; i++) { const a = (TAU * i) / 6; p.beam([6.6 + 2.9 * Math.cos(a), -3.4 + 2.9 * Math.sin(a), 0.4], [6.6 + 2.7 * Math.cos(a), -3.4 + 2.7 * Math.sin(a), 4.6], 0.2, steel); }
    ember.box(6.6, -6.5, 4.6, 1.5, 0.1, 0.8, cold, 0, true);
    for (const s of sides) {
      p.beam([2.6, -9 + s * 1.1, 1.7], [8.6, -9 + s * 1.1, 1.7], 0.95, white, false, true);
      for (const x of [3.6, 7.6]) p.box(x, -9 + s * 1.1, 0.8, 0.5, 2, 0.9, slate);
    }
    // The pipe rack across the yard.
    for (const x of [-2, 2.6, 7.2]) { for (const y of [0.4, 2.6]) p.beam([x, y, 0.4], [x, y, 4.6], 0.2, hull); p.beam([x, 0, 4.6], [x, 3, 4.6], 0.2, hull); }
    for (let i = 0; i < 4; i++) p.beam([-4, 0.5 + i * 0.66, 4.95], [9.4, 0.5 + i * 0.66, 4.95], 0.22, [copper, 0x4f8fb4, pale, 0xd9a13a][i], false, true);
    // The flare, on three stays, well away from everybody.
    const [fx, fy] = [9, 6.4];
    p.beam([fx, fy, 0.4], [fx, fy, 15.6], 0.42, steel, false, true);
    for (let i = 0; i < 3; i++) { const a = (TAU * i) / 3 + 0.3; p.beam([fx + 2.4 * Math.cos(a), fy + 2.4 * Math.sin(a), 0.4], [fx, fy, 12.4], 0.1, steel); }
    for (const z of [4, 8, 12]) p.disc(fx, fy, z, 0.8, 0.16, yellow);
    p.disc(fx, fy, 15.9, 0.95, 0.9, slate);
    ember.sphere(fx, fy, 17.6, 1.15, 1.15, 2, 0xff8a2e, true);
    ember.sphere(fx + 0.3, fy, 17.2, 0.72, 0.72, 1.4, 0xffcf6a, true);
    ember.sphere(fx, fy, 16.8, 0.44, 0.44, 0.8, 0xfff6d0, true);
    for (const [x, y, z, r] of [[0.7, 0.2, 18.9, 0.5], [-0.6, -0.3, 18.5, 0.42], [0.1, 0.5, 19.7, 0.34]]) spark.sphere(fx + x, fy + y, z, r, r, r * 1.8, 0xffa440, true);
    beacon.sphere(-5.4, 5.2, 18, 0.4, 0.4, 0.4, red, true);
    door(p, 1.9, -6.62, 1.6, 2.4, lamp);
    post(p, -10.6, 1.6, 4);
    post(p, 10.8, -7, 4);
    k.turns = { parts: compressor(k), at: [3, 4.6, 2.9], axis: 'y', speed: 2.4 };
  },
  tankfarm(k) {
    const { p, beacon, ember } = k;
    floor(p, 0x3a444d);
    for (const [x, y, z, r] of spheres) {
      p.sphere(x, y, z, r, r, r, bare);
      p.ring(x, y, z, r + 0.08, 0.24, yellow);
      for (let i = 0; i < 8; i++) {
        const a = (TAU * (i + 0.5)) / 8, [c, s] = [Math.cos(a), Math.sin(a)];
        p.beam([x + r * c, y + r * s, 0.4], [x + r * 0.98 * c, y + r * 0.98 * s, z], 0.2, steel);
        const b = (TAU * (i + 1.5)) / 8;
        if (i % 2) p.beam([x + r * c, y + r * s, 0.8], [x + r * Math.cos(b), y + r * Math.sin(b), z * 0.72], 0.07, steel);
      }
      // A walk round the crown, and the gauge everybody looks at first.
      p.disc(x, y, z + r, 1, 0.5, slate);
      for (let i = 0; i < 6; i++) p.radial(x, y, z + r + 0.6, 1.2, (TAU * i) / 6, 0.08, 1.2, 0.08, yellow);
      p.box(x, y - r - 0.2, z, 0.5, 0.24, r * 1.1, dark);
      ember.box(x, y - r - 0.36, z, 0.24, 0.06, r * 0.9, cold, 0, true);
      pipe(p, [[x, y, z - r + 0.1], [x, y, 1], [x * 0.4, 0.4, 1], [0, 0.4, 1]], 0.34, y > 0 ? copper : 0x4f8fb4);
      beacon.sphere(x, y, z + r + 1.5, 0.26, 0.26, 0.26, red, true);
    }
    // The pump house in the middle of them, and the pier the boom stands on.
    p.box(0, 0.4, 1.8, 3.4, 3.6, 2.8, hull);
    p.box(0, 0.4, 3.4, 3.9, 4.1, 0.4, slate);
    ember.box(0, -1.46, 2, 2.4, 0.1, 0.8, amber, 0, true);
    p.disc(0, -7.6, 2, 1.7, 3.2, slate);
    p.disc(0, -7.6, 3.5, 1.84, 0.2, yellow);
    p.disc(0, -7.6, 5.4, 0.8, 4, steel);
    // The reel, with more hose on it than anybody has ever needed.
    for (const s of sides) p.box(s * 1.5, -10.6, 1.7, 0.3, 2.6, 2.8, slate);
    for (let i = 0; i < 5; i++) p.beam([-1.2 + i * 0.6 - 0.28, -10.6, 2], [-1.2 + i * 0.6 + 0.28, -10.6, 2], 1.1 + (i % 2) * 0.1, dark, false, true);
    post(p, -4.4, -9.6, 4);
    post(p, 4.4, -9.6, 4);
    k.turns = { parts: boom(k), at: [0, -7.6, 7.6], axis: 'z', speed: 0.11, sway: 0.7 };
  },
};

/** The wheel of the big compressor, half in the floor. */
function compressor({ p }: Kit) {
  const wheel = new (p.constructor as new () => Kit['p'])();
  wheel.beam([0, -0.5, 0], [0, 0.5, 0], 0.5, yellow, false, true);
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12, b = (TAU * (i + 1)) / 12, r = 2.3;
    wheel.beam([r * Math.cos(a), 0, r * Math.sin(a)], [r * Math.cos(b), 0, r * Math.sin(b)], 0.26, slate);
    if (i % 2) wheel.beam([0, 0, 0], [r * Math.cos(a), 0, r * Math.sin(a)], 0.14, i === 1 ? yellow : steel);
  }
  for (const s of sides) { p.box(3, 4.6 + s * 1, 1.6, 1.1, 0.5, 2.8, hull); }
  p.box(5.4, 4.6, 1.5, 2.2, 2.4, 2.2, 0x3f6f86);
  return wheel;
}
/** An arm of lattice with the hose under it, and the coupling at the end. It looks for somebody to fill up. */
function boom({ p }: Kit) {
  const arm = new (p.constructor as new () => Kit['p'])(), out = -5.4, n = 6;
  for (const x of [-0.6, 0.6]) { arm.beam([x, 2.2, 0], [x * 0.4, out, 2.2], 0.14, yellow); arm.beam([x, 2.2, 1.2], [x * 0.4, out, 2.9], 0.14, yellow); }
  for (let i = 0; i < n; i++) {
    const at = (t: number, top: number, s: number): [number, number, number] => [s * (0.6 - 0.36 * t), 2.2 + (out - 2.2) * t, (top ? 1.2 : 0) + (top ? 1.7 : 2.2) * t];
    for (const s of sides) arm.beam(at(i / n, 0, s), at((i + 1) / n, 1, s), 0.07, yellow);
    arm.beam(at(i / n, 1, -1), at(i / n, 1, 1), 0.07, yellow);
  }
  arm.box(0, 2.6, 0.5, 1.8, 1.2, 1.5, slate);
  // The hose hangs in two bights from the arm.
  const line: [number, number, number][] = Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [0, 1.6 + (out - 1.6) * t, 2.2 * t - 0.3 - 1.1 * Math.abs(Math.sin(t * TAU))]; });
  line.slice(1).forEach((b, i) => arm.beam(line[i], b, 0.2, dark, false, true));
  arm.beam([0, out, 1.9], [0, out, -0.6], 0.24, dark, false, true);
  arm.disc(0, out, -0.9, 0.5, 0.7, frost);
  arm.disc(0, out, -1.2, 0.58, 0.16, yellow);
  return arm;
}
/** A skin of frost for the spheres. Only as much of it is drawn as there is fuel under it. */
export function frosted({ p }: Kit) {
  for (const [x, y, z, r] of spheres) p.sphere(x, y, z, r + 0.07, r + 0.07, r + 0.07, frost);
  for (const [x, y, z, r] of spheres) for (let i = 0; i < 5; i++) { const a = i * 1.257 + x; p.beam([x + 0.6 * r * Math.cos(a), y + 0.6 * r * Math.sin(a), z - 0.8 * r], [x + 0.6 * r * Math.cos(a), y + 0.6 * r * Math.sin(a), z - 0.8 * r - 0.9 - (i % 3) * 0.3], 0.09, rime); }
}
