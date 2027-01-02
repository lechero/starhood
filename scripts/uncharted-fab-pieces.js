import * as T from 'three';
import { piece, streak } from './uncharted-freight-page.js';

// What plants make of the sand of the Moon and the stone of Vesta. Drawn by
// `uncharted-freight-page.js`, in the same light and the same ink.
const navy = '#26374f', steel = '#aeb6c4', white = '#eceae6', gold = '#ffc21f', orange = '#f07a1c', dark = '#333c4c', H = Math.PI / 2;
const dice = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };

export const fabFreight = {
  titanium() {
    const p = piece(); p.pallet();
    // Plates on edge in a rack, each burnt to another colour along its top, and a few tubes in front.
    const burnt = ['#7fa6ff', '#b48cf2', '#ffcf5e', '#62d6e8', '#8f9dff'];
    for (let i = 0; i < 5; i++) {
      const z = -0.66 + i * 0.2, h = 1.62 - i * 0.16;
      p.box(1.9, h, 0.11, i % 2 ? '#aebbd0' : '#c3cee0', [0, 0.42 + h / 2, z], undefined, { r: 0.02 });
      p.box(1.9, 0.15, 0.13, burnt[i], [0, 0.42 + h - 0.06, z], undefined, { r: 0.02, lit: 0.25 });
    }
    streak(p, 0.2, 0.62, 0.3, [-0.72, 0.62, 0.2], undefined, '#f2f7ff'); streak(p, 0.07, 0.62, 0.3, [-0.42, 0.62, 0.2], undefined, '#f2f7ff');
    for (const x of [-1.03, 1.03]) {
      p.box(0.13, 1.5, 0.13, navy, [x, 1.12, -0.72]); p.box(0.13, 0.9, 0.13, navy, [x, 0.82, 0.26]);
      p.box(0.12, 0.12, 1.06, navy, [x, 0.74, -0.24]); p.box(0.19, 0.16, 0.19, gold, [x, 1.3, 0.26]);
    }
    for (const [x, y] of [[-0.62, 0.56], [-0.25, 0.56], [0.12, 0.56], [0.49, 0.56], [-0.43, 0.86], [-0.06, 0.86], [0.31, 0.86]]) {
      p.tube(0.18, 0.5, '#93a7c8', [x, y, 0.56], [H, 0, 0], { n: 28 }); p.tube(0.11, 0.52, dark, [x, y, 0.56], [H, 0, 0], { n: 24 });
    }
    p.box(1.66, 0.1, 0.12, orange, [-0.06, 0.4, 0.72]); for (const x of [-0.9, 0.78]) p.box(0.12, 0.7, 0.14, orange, [x, 0.7, 0.6]);
    return p.g;
  },
  silicon() {
    const p = piece(); p.pallet();
    const crystal = '#566a9c';
    p.box(2.0, 0.14, 1.4, navy, [0, 0.44, 0]);
    // One grown crystal, hanging by its thin end the way it was pulled.
    p.tube(0.06, 0.34, steel, [-0.42, 2.2, -0.1]); p.tube(0.42, 0.34, crystal, [-0.42, 1.9, -0.1], undefined, { r2: 0.08, n: 48, lit: 0.16 });
    p.tube(0.42, 1.0, crystal, [-0.42, 1.24, -0.1], undefined, { n: 48, lit: 0.16 }); p.tube(0.1, 0.2, crystal, [-0.42, 0.64, -0.1], undefined, { r2: 0.42, n: 48, lit: 0.16 });
    streak(p, 0.09, 1.0, 0, [-0.66, 0.78, 0.26], [0, -0.5, 0], '#cfdcff'); streak(p, 0.035, 1.0, 0, [-0.51, 0.78, 0.32], [0, -0.25, 0], '#cfdcff');
    for (const x of [-0.98, 0.14]) p.box(0.13, 1.98, 0.13, navy, [x, 1.46, -0.1]);
    p.box(1.3, 0.15, 0.2, gold, [-0.42, 2.42, -0.1]); p.box(1.02, 0.1, 0.13, orange, [-0.42, 0.56, -0.1]);
    // Slices of another, in a tray, and one that looks at us.
    p.box(0.74, 0.16, 0.96, white, [0.66, 0.58, -0.02]);
    for (let i = 0; i < 7; i++) p.tube(0.32, 0.045, i % 2 ? '#7f93c6' : '#98abd8', [0.66, 0.94, -0.36 + i * 0.11], [H, 0, 0], { n: 40 });
    const wafer = p.tube(0.36, 0.05, '#8fa6e8', [0.52, 0.94, 0.56], [H - 0.16, 0, 0], { n: 48, lit: 0.3 }); void wafer;
    for (const a of [-0.2, -0.07, 0.07, 0.2]) { p.box(0.56, 0.018, 0.012, '#dfe8ff', [0.52, 0.94 + a, 0.595 + a * 0.16], [-0.16, 0, 0], { glow: true, flat: true }); p.box(0.018, 0.56, 0.012, '#dfe8ff', [0.52 + a, 0.94, 0.597], [-0.16, 0, 0], { glow: true, flat: true }); }
    return p.g;
  },
  ilmenite() {
    const p = piece(); p.pallet();
    const sand = '#3b3644', roll = dice(71);
    // A tub of black sand, and a magnet that came up with a beard.
    p.box(2.0, 0.86, 1.46, orange, [0, 0.82, 0], undefined, { r: 0.05 }); p.box(1.84, 0.1, 1.3, dark, [0, 1.24, 0]);
    for (const x of [-0.66, 0, 0.66]) p.box(0.13, 0.9, 1.54, '#c65c10', [x, 0.82, 0]);
    p.box(2.1, 0.12, 1.56, navy, [0, 1.25, 0], undefined, { r: 0.04 }); p.box(1.86, 0.14, 1.32, sand, [0, 1.27, 0]);
    const heap = new T.ConeGeometry(0.84, 0.62, 26, 5), at = heap.attributes.position;
    for (let i = 0; i < at.count; i++) { const k = 1 + (roll() - 0.5) * 0.08; at.setXYZ(i, at.getX(i) * k, at.getY(i) + (roll() - 0.5) * 0.03, at.getZ(i) * k * 0.76); }
    heap.computeVertexNormals(); p.add(heap, sand, [-0.06, 1.62, -0.04]);
    for (let i = 0; i < 26; i++) { const a = roll() * 6.28, r = 0.2 + roll() * 0.6; p.ball(0.022 + roll() * 0.022, i % 3 ? '#8f86a6' : '#d9d2f0', [Math.cos(a) * r, 1.36 + (0.84 - r) * 0.66, Math.sin(a) * r * 0.76 + 0.04], { glow: true, flat: true }); }
    p.tube(0.05, 0.9, steel, [0.58, 2.34, 0.1], [0, 0, -0.2]); p.tube(0.24, 0.2, '#d8362f', [0.49, 1.92, 0.1], [0, 0, -0.2]); p.tube(0.25, 0.09, white, [0.46, 1.79, 0.1], [0, 0, -0.2]);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.28; p.add(new T.ConeGeometry(0.06, 0.24, 6), sand, [0.44 + Math.cos(a) * 0.15, 1.68, 0.1 + Math.sin(a) * 0.15], [Math.PI + Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4]); }
    return p.g;
  },
  oxygen() {
    const p = piece(); p.pallet();
    const sky = '#8fd6ff';
    p.box(2.1, 0.14, 1.5, navy, [0, 0.44, 0]);
    // One fat cold tank in a frame, with frost on the lower half.
    p.tube(0.62, 1.2, white, [0, 1.24, 0], [0, 0, H], { n: 56 });
    for (const x of [-1, 1]) { const end = p.add(new T.SphereGeometry(0.62, 40, 20, 0, 2 * Math.PI, 0, H), sky, [x * 0.6, 1.24, 0], [0, 0, -x * H]); end.scale.set(1, 0.52, 1); }
    for (const x of [-0.42, 0.42]) p.tube(0.645, 0.13, navy, [x, 1.24, 0], [0, 0, H], { n: 56 });
    p.tube(0.636, 0.34, sky, [0, 1.24, 0], [0, 0, H], { n: 56, lit: 0.25 });
    p.box(0.5, 0.05, 0.05, '#ffffff', [0, 1.86, 0.1], undefined, { glow: true, flat: true }); streak(p, 0.3, 0.05, 0, [-0.34, 1.62, 0.5], [-0.7, 0, 0]);
    p.tube(0.17, 0.12, gold, [0, 1.92, 0]); p.tube(0.05, 0.22, steel, [0, 2.06, 0]); p.add(new T.TorusGeometry(0.16, 0.035, 10, 28), orange, [0, 2.18, 0], [H, 0, 0]);
    // A gauge that says it is full.
    p.tube(0.17, 0.08, navy, [0.0, 1.24, 0.66], [H, 0, 0]); p.tube(0.125, 0.09, white, [0.0, 1.24, 0.67], [H, 0, 0]); p.box(0.03, 0.12, 0.03, '#e5383b', [0.035, 1.27, 0.72], [0, 0, -0.7], { glow: true, flat: true });
    for (const x of [-1.06, 1.06]) for (const z of [-0.68, 0.72]) p.box(0.13, 1.62, 0.13, orange, [x, 1.26, z]);
    for (const z of [-0.68, 0.72]) p.box(2.24, 0.12, 0.12, orange, [0, 2.04, z]); for (const x of [-1.06, 1.06]) for (const y of [0.62, 2.04]) p.box(0.12, 0.12, 1.4, orange, [x, y, 0.02]);
    return p.g;
  },
};
