import { TAU } from '~/lib/astro/constants';
import { Parts, sides } from '../outposts/parts';
import { amber, cold, copper, dark, door, floor, hull, pale, pipe, post, red, slate, steel, white, yellow, type Kit } from './works-kit';

// The plants that begin with sand and stone and end with a chip: a drum that
// pulls iron out of black sand, a crystal that grows in the light behind glass,
// and a white hall without a window where the slices of it become electronics.

const sand = 0x35313d, burnt = [0x7fa6ff, 0xb48cf2, 0xffcf5e, 0x62d6e8], crystal = 0x8ea3dc, sky = 0x8fd6ff;

export const fabs: Record<string, (k: Kit) => void> = {
  // Sand goes up on the left, over a drum with magnets in it, and comes down in three colours.
  separator(k) {
    const { p, beacon, ember } = k;
    floor(p, 0x3d3a46);
    // The heap it eats, and the belt out of it.
    for (const [x, y, r, h] of [[-8.4, 4.4, 3.1, 3.4], [-8, 1.2, 2.2, 2.2], [-6, 6.6, 2, 1.8]]) for (let i = 0; i < 4; i++) p.disc(x, y, 0.4 + (h * (i + 0.5)) / 4, r * (1 - i * 0.24), h / 4, sand);
    p.beam([-8.4, 2.6, 2], [-3.4, 2.6, 11.4], 0.7, slate);
    p.beam([-8.3, 2.6, 2.7], [-3.5, 2.6, 11.9], 0.46, sand);
    for (const s of sides) { p.beam([-8.6, 2.6 + s * 0.9, 2.2], [-3.4, 2.6 + s * 0.9, 11.8], 0.16, yellow); p.beam([-5.4, 2.6 + s * 0.9, 0.4], [-5.4, 2.6 + s * 0.9, 7.8], 0.2, steel); }
    // A hopper, and the frame the drum hangs in.
    p.box(-2.6, 2.6, 12.6, 3.2, 3.6, 2.2, yellow);
    p.box(-2.6, 2.6, 13.8, 3.6, 4, 0.3, slate);
    for (const x of [-4.2, 6.4]) for (const s of sides) p.beam([x, 2.6 + s * 3.4, 0.4], [x, 2.6 + s * 1.2, 11.4], 0.34, yellow);
    for (const x of [-4.2, 6.4]) p.box(x, 2.6, 8.2, 0.7, 2.6, 2.6, slate);
    p.box(1.1, 6.3, 6.4, 10, 0.6, 6.4, hull);
    for (let i = 0; i < 5; i++) ember.box(-2.9 + i * 2, 5.94, 7.8, 1.1, 0.1, 1.6, i % 2 ? 0xa88cff : 0xd2c2ff, 0, true);
    // Three ways down: bars, iron, and something to breathe.
    for (const [x, tone] of [[-2.6, burnt[0]], [1.1, 0x9a5b3c], [4.8, sky]] as const) {
      p.beam([x, 1.2, 4.6], [x, -3.6, 2], 0.6, slate);
      p.box(x, -4.2, 1.5, 2.9, 2.6, 2.2, hull);
      p.box(x, -5.54, 1.9, 2.3, 0.1, 0.5, tone, 0, true);
    }
    for (let i = 0; i < 4; i++) { p.box(-3.9 + i * 0.9, -8, 1.5, 0.3, 3.4, 2.4, 0xc3cee0); p.box(-3.9 + i * 0.9, -8, 2.8, 0.34, 3.4, 0.24, burnt[i]); }
    for (let i = 0; i < 6; i++) p.beam([-0.1 + (i % 3) * 1.1 + (i > 2 ? 0.5 : 0), -9.2, i > 2 ? 1.9 : 0.9], [-0.1 + (i % 3) * 1.1 + (i > 2 ? 0.5 : 0), -6.6, i > 2 ? 1.9 : 0.9], 0.5, 0x9a5b3c, false, true);
    p.sphere(8.4, -2.4, 4.4, 3, 3, 3, white);
    p.disc(8.4, -2.4, 4.4, 3.08, 0.5, sky);
    p.disc(8.4, -2.4, 7.5, 0.5, 0.7, yellow);
    for (let i = 0; i < 5; i++) { const a = (TAU * i) / 5 + 0.3; p.beam([8.4 + Math.cos(a) * 2.6, -2.4 + Math.sin(a) * 2.6, 0.4], [8.4 + Math.cos(a) * 2.3, -2.4 + Math.sin(a) * 2.3, 3.4], 0.22, steel); }
    pipe(p, [[4.8, -4.2, 2.8], [6.4, -4.2, 3.4], [6.9, -3.4, 4]], 0.3, sky);
    beacon.sphere(-2.6, 2.6, 14.5, 0.4, 0.4, 0.4, red, true);
    post(p, -7.4, -7.4, 3.8);
    post(p, 6.6, -9, 3.8);
    const drum = new Parts();
    drum.beam([-4.6, 0, 0], [4.6, 0, 0], 2.7, 0x5b5570, false, true);
    for (const x of [-4.5, -1.5, 1.5, 4.5]) drum.beam([x - 0.16, 0, 0], [x + 0.16, 0, 0], 2.95, yellow, false, true);
    for (let i = 0; i < 9; i++) { const a = (TAU * i) / 9; drum.beam([-4.2, Math.cos(a) * 2.7, Math.sin(a) * 2.7], [4.2, Math.cos(a) * 2.7, Math.sin(a) * 2.7], 0.24, i % 3 ? sand : 0xd0463c); }
    k.turns = { parts: drum, at: [1.1, 2.6, 8.2], axis: 'x', speed: 0.9 };
  },
  // A glass tower with a light at its foot, and the crystal that hangs in it and turns.
  crystals(k) {
    const { p, beacon, ember } = k;
    floor(p, 0x343c4e);
    const y = 2.4;
    p.disc(0, y, 1.7, 5.4, 2.6, slate);
    p.disc(0, y, 3.2, 5, 0.5, steel);
    // The pot, as bright as the inside of a star would like to be.
    p.disc(0, y, 4.1, 2.9, 1.6, 0x4a4650);
    ember.disc(0, y, 4.95, 2.5, 0.14, 0xffe6b4, true);
    ember.ring(0, y, 4.2, 3.05, 0.2, 0xff8a3c, true);
    for (let i = 0; i < 8; i++) {
      const a = (TAU * (i + 0.5)) / 8, x = Math.cos(a) * 4.3, v = y + Math.sin(a) * 4.3;
      p.beam([x, v, 3.2], [x, v, 15.2], 0.26, white);
      if (i !== 5 && i !== 6) ember.beam([Math.cos(a) * 4.1, y + Math.sin(a) * 4.1, 5], [Math.cos(a) * 4.1, y + Math.sin(a) * 4.1, 14.6], 0.08, 0xffb765, true);
    }
    for (const z of [10.2, 15.2]) p.ring(0, y, z, 4.3, 0.2, z > 15 ? yellow : white);
    p.disc(0, y, 15.9, 4.7, 1, slate);
    p.box(0, y, 16.9, 2.4, 2.4, 1.2, yellow);
    beacon.sphere(0, y, 17.9, 0.4, 0.4, 0.4, red, true);
    // Basalt by the basket on the left, and the argon the melt lies under on the right.
    for (let i = 0; i < 7; i++) p.stone(-9 + (i % 3) * 1.5, 4.2 - Math.floor(i / 3) * 1.6, 1.4 + (i % 2) * 0.5, 0.95, 0x5a6068);
    p.beam([-7.4, 3, 1.6], [-4.6, y, 5], 0.5, steel);
    for (const [x, v] of [[8, 4.4], [7.4, -0.6]]) { p.disc(x, v, 3.6, 1.1, 6.2, pale); p.sphere(x, v, 6.7, 1.1, 1.1, 0.9, sky); p.disc(x, v, 2.4, 1.16, 0.4, copper); }
    pipe(p, [[7.4, -0.6, 7.4], [6, 0.4, 8.4], [4.3, 1.4, 8.4]], 0.24, copper);
    // Three that are done, lying in their cradles, and a saw with a slice before it.
    for (const [x, tone] of [[-5.6, crystal], [-2.2, 0x7f95d2], [1.2, 0x9db0e6]]) {
      for (const v of [-9.4, -6.2]) p.box(x, v, 1, 2.5, 0.5, 1.2, yellow);
      p.beam([x, -9.9, 2.2], [x, -6.2, 2.2], 1, tone, false, true);
      p.beam([x, -6.2, 2.2], [x, -5.4, 2.2], 0.5, tone, false, true);
      p.box(x - 0.1, -8, 3.17, 0.24, 3.2, 0.06, 0xdfe8ff, 0, true);
    }
    p.box(6, -7.2, 1.8, 3.4, 4, 2.8, hull);
    door(p, 6, -9.2, 1.4, 1.9, cold);
    p.beam([6, -6.6, 4.9], [6, -6.9, 4.9], 1.6, 0xb7c8f4, false, true);
    for (const a of [-0.7, 0, 0.7]) p.box(6, -6.95, 4.9 + a, 2.4, 0.06, 0.07, 0xe8eeff, 0, true);
    post(p, -9, -5, 3.8);
    const boule = new Parts();
    boule.disc(0, 0, 4.6, 0.16, 5.2, steel);
    for (let i = 0; i < 5; i++) boule.disc(0, 0, 1.9 - i * 0.24, 0.34 + i * 0.3, 0.26, crystal);
    boule.disc(0, 0, -1.3, 1.65, 4.2, crystal);
    // Four edges run down a crystal, which is how one sees it turn.
    for (let i = 0; i < 4; i++) { const a = (TAU * i) / 4; boule.beam([Math.cos(a) * 1.66, Math.sin(a) * 1.66, -3.2], [Math.cos(a) * 1.66, Math.sin(a) * 1.66, 0.7], 0.13, 0xdbe5ff); }
    k.turns = { parts: boule, at: [0, y, 8.6], axis: 'z', speed: 0.55 };
  },
  // White, shut, and breathing: more fans than doors. A wafer as large as a house turns over the way in.
  chipworks(k) {
    const { p, beacon, ember } = k;
    floor(p, 0x46505c);
    p.box(0, 3.2, 4, 17, 11, 7.2, white);
    p.box(0, 3.2, 7.8, 17.6, 11.6, 0.6, slate);
    p.box(0, 3.2, 9.4, 13, 8, 2.6, pale);
    p.box(0, 3.2, 10.9, 13.5, 8.5, 0.4, slate);
    // One line of light round all of it. There is no window to see anything by.
    for (const s of sides) { p.box(0, 3.2 + s * 5.54, 5.4, 16.4, 0.1, 0.3, cold, 0, true); p.box(s * 8.54, 3.2, 5.4, 0.1, 10.4, 0.3, cold, 0, true); }
    for (let i = 0; i < 4; i++) for (const s of sides) {
      const x = -4.5 + i * 3;
      p.disc(x, 3.2 + s * 2.1, 11.5, 1.15, 0.9, i % 2 ? 0x5f7c92 : 0x49647a);
      for (const a of [0, TAU / 4]) p.box(x, 3.2 + s * 2.1, 12, 2, 0.24, 0.14, steel, i * 0.5 + s + a);
    }
    for (let i = 0; i < 5; i++) ember.box(-4 + i * 2, -0.86, 9.5, 1.2, 0.1, 0.9, i % 2 ? 0xffd479 : 0xffb13c, 0, true);
    // Two locks with a room between them, so that no dust comes in with the shift.
    p.box(0, -4, 2.5, 7, 4, 4.4, pale);
    p.box(0, -4, 4.9, 7.5, 4.5, 0.4, slate);
    door(p, 0, -6.02, 2.2, 2.9, cold);
    for (const s of sides) { p.box(s * 2.6, -6.06, 2.6, 0.9, 0.1, 2.2, amber, 0, true); p.beam([s * 2.9, -6.6, 0.4], [s * 2.9, -6.6, 9], 0.24, yellow); }
    p.beam([-2.9, -6.6, 9], [2.9, -6.6, 9], 0.24, yellow);
    // Clean water, in more tanks than a town has.
    for (let i = 0; i < 3; i++) { p.disc(10.2, 5.6 - i * 3, 2.2, 1.2, 3.4, sky); p.disc(-10.2, 5.6 - i * 3, 2.7, 1.2, 4.4, pale); }
    pipe(p, [[-10.2, -0.4, 5], [-10.2, 5.6, 5.4], [-8.5, 5.6, 6.2]], 0.26, sky);
    // What is done goes out in small boxes with a green lamp.
    for (let i = 0; i < 7; i++) { const x = 4.6 + (i % 4) * 1.5, z = i > 3 ? 2.2 : 1; p.box(x, -7.6, z, 1.2, 1.5, 1.1, 0x2f8f63); p.box(x, -8.38, z + 0.2, 0.7, 0.08, 0.24, 0x8dffc4, 0, true); }
    beacon.sphere(7.4, 7.6, 9, 0.4, 0.4, 0.4, red, true);
    post(p, -5.6, -8.6, 3.8);
    post(p, 3.4, -9.6, 3.8);
    const wafer = new Parts();
    wafer.beam([0, -0.14, 0], [0, 0.14, 0], 2.5, 0x6f88d6, false, true);
    wafer.beam([0, -0.05, 0], [0, 0.2, 0], 2.66, yellow, false, true);
    for (let i = -3; i <= 3; i++) { const half = Math.sqrt(2.4 * 2.4 - i * i * 0.45); wafer.beam([-half, -0.17, i * 0.67], [half, -0.17, i * 0.67], 0.05, 0xe4ecff); wafer.beam([i * 0.67, -0.17, -half], [i * 0.67, -0.17, half], 0.05, 0xe4ecff); }
    for (const [x, z, tone] of [[0.33, 0.33, 0xffc640], [-1, 1, 0x62d6e8], [1, -1, 0xb48cf2], [-0.33, -1.67, 0x62d6e8]]) wafer.box(x, -0.2, z, 0.54, 0.06, 0.54, tone);
    wafer.beam([0, 0.1, 0], [0, 0.9, 0], 0.5, dark, false, true);
    k.turns = { parts: wafer, at: [0, -7, 7.6], axis: 'y', speed: 0.45 };
  },
};
