import * as T from 'three';
import { piece, streak } from './uncharted-freight-page.js';

// The goods of the fuel trade. Drawn by `uncharted-freight-page.js`, in the same light and the same ink.
const navy = '#26374f', steel = '#aeb6c4', white = '#eceae6', gold = '#ffc21f', orange = '#f07a1c', dark = '#333c4c', H = Math.PI / 2;
const ball = (p, r, color, at, o = {}) => p.add(new T.SphereGeometry(r, 40, 24), color, at, undefined, o);
const hoop = (p, r, thick, color, at, turn = [H, 0, 0]) => p.add(new T.TorusGeometry(r, thick, 12, 48), color, at, turn);

export const fuelFreight = {
  /** One large cold flask, lying in its cradle, with frost on its belly and a blue band. */
  oxygen() {
    const p = piece(); p.pallet();
    const blue = '#3aa7e8', frost = '#cfeeff';
    for (const x of [-0.62, 0.62]) { p.box(0.2, 0.5, 1.3, navy, [x, 0.62, 0]); p.box(0.24, 0.12, 1.36, orange, [x, 0.42, 0]); }
    p.tube(0.62, 1.3, white, [0, 1.16, 0], [0, 0, H]);
    for (const s of [-1, 1]) p.add(new T.SphereGeometry(0.62, 36, 18), white, [0.65 * s, 1.16, 0]);
    p.tube(0.64, 0.22, blue, [-0.3, 1.16, 0], [0, 0, H]); p.tube(0.64, 0.22, blue, [0.3, 1.16, 0], [0, 0, H]);
    for (const x of [-0.62, 0.62]) p.tube(0.655, 0.09, steel, [x, 1.16, 0], [0, 0, H]);
    // The valve, its wheel and the hose that hangs from it.
    p.tube(0.13, 0.26, gold, [0, 1.86, 0]); hoop(p, 0.2, 0.045, orange, [0, 2.04, 0]); p.tube(0.05, 0.16, navy, [0, 1.98, 0]);
    hoop(p, 0.3, 0.06, dark, [1.3, 1.02, 0.34], [0, 0.5, 0]); p.tube(0.1, 0.16, gold, [1.24, 1.16, 0.1], [0, 0, H]);
    p.box(0.5, 0.26, 0.05, navy, [0, 1.06, 0.66], [-0.14, 0, 0]); p.box(0.38, 0.14, 0.04, frost, [0, 1.06, 0.69], [-0.14, 0, 0], { glow: true });
    streak(p, 0.06, 0.9, 0, [0, 1.55, 0.52], [-0.72, 0, H]);
    return p.g;
  },
  /** An armoured case, open, with the pellets in their rows. They are warm to look at and cold to touch. */
  'reactor-fuel'() {
    const p = piece(); p.pallet();
    const glow = '#ffe08a', lilac = '#8a7bf0';
    p.box(2.1, 0.72, 1.4, navy, [0, 0.76, 0]); p.box(2.18, 0.12, 1.48, gold, [0, 1.12, 0]);
    for (const x of [-1, 1]) for (const z of [-0.64, 0.64]) p.box(0.2, 0.8, 0.2, steel, [x, 0.76, z]);
    p.box(1.86, 0.06, 1.16, dark, [0, 1.17, 0]);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { p.tube(0.15, 0.12, lilac, [-0.72 + 0.36 * i, 1.22, -0.36 + 0.36 * j]); ball(p, 0.125, glow, [-0.72 + 0.36 * i, 1.33, -0.36 + 0.36 * j], { glow: true }); }
    // The lid, thrown back.
    p.box(2.1, 0.16, 1.4, navy, [0, 1.74, -0.92], [1.24, 0, 0]); p.box(1.7, 0.06, 1.02, lilac, [0, 1.75, -0.83], [1.24, 0, 0]);
    for (const x of [-0.6, 0.6]) p.tube(0.05, 0.84, steel, [x, 1.42, -0.5], [0.5, 0, 0]);
    p.box(0.44, 0.3, 0.06, orange, [0, 0.76, 0.73]); p.box(0.2, 0.12, 0.05, white, [0, 0.76, 0.77]);
    streak(p, 0.05, 0.5, 0, [-0.7, 0.78, 0.74], [0, 0, 0]);
    return p.g;
  },
  /** Two slim bottles strapped upright, rust red, with the flame that everybody knows. */
  methane() {
    const p = piece(); p.pallet();
    const red = '#d2552f', pale = '#ffd9a0';
    p.box(1.9, 0.14, 1.3, navy, [0, 0.44, 0]);
    for (const x of [-0.46, 0.46]) {
      p.tube(0.42, 1.36, red, [x, 1.2, 0]); p.add(new T.SphereGeometry(0.42, 32, 16, 0, 2 * Math.PI, 0, H), red, [x, 1.88, 0]);
      p.tube(0.435, 0.16, white, [x, 1.66, 0]); p.tube(0.435, 0.1, white, [x, 0.68, 0]);
      p.tube(0.11, 0.24, gold, [x, 2.36, 0]); p.tube(0.17, 0.07, navy, [x, 2.5, 0], undefined, { n: 8 });
      p.box(0.3, 0.42, 0.05, navy, [x, 1.16, 0.41]); p.add(new T.ConeGeometry(0.09, 0.26, 20), pale, [x, 1.2, 0.46], undefined, { glow: true }); ball(p, 0.09, pale, [x, 1.07, 0.46], { glow: true });
      streak(p, 0.045, 0.7, 0, [x - 0.24, 1.2, 0.35], [0, -0.6, 0]);
    }
    p.tube(0.045, 0.92, steel, [0, 2.36, 0], [0, 0, H]);
    for (const y of [0.92, 1.44]) p.box(1.98, 0.09, 0.98, orange, [0, y, 0]);
    for (const x of [-0.96, 0.96]) for (const z of [-0.44, 0.44]) p.box(0.11, 1.5, 0.11, navy, [x, 1.16, z]);
    return p.g;
  },
};
