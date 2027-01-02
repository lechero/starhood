import * as T from 'three';
import { piece, streak } from './uncharted-freight-page.js';

// What comes from beyond the belt, and one thing from the quay of each port out there. Drawn by
// `uncharted-freight-page.js`, in the same light and the same ink.
const navy = '#26374f', steel = '#aeb6c4', white = '#eceae6', gold = '#ffc21f', orange = '#f07a1c', dark = '#333c4c', H = Math.PI / 2;
/** The same lumps each time. */
const dice = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
/** A lump of ice or stone: a ball with few sides, pushed about. */
function lump(r, seed, flat = 1) {
  const roll = dice(seed), g = new T.IcosahedronGeometry(r, 1), at = g.attributes.position, seen = new Map();
  for (let i = 0; i < at.count; i++) {
    const key = [at.getX(i), at.getY(i), at.getZ(i)].map((n) => n.toFixed(3)).join();
    if (!seen.has(key)) seen.set(key, 0.82 + roll() * 0.36);
    const k = seen.get(key); at.setXYZ(i, at.getX(i) * k, at.getY(i) * k * flat, at.getZ(i) * k);
  }
  g.computeVertexNormals(); return g;
}
/** A ring of tube, lying, standing or on edge. */
const hoop = (p, r, thick, color, at, turn = [H, 0, 0], o = {}) => p.add(new T.TorusGeometry(r, thick, 12, 48, o.arc), color, at, turn, o);

export const farFreight = {
  helium3() {
    const p = piece(); p.pallet();
    const violet = '#8a7bf0', glow = '#b9f3ff';
    p.box(2.1, 0.14, 1.5, navy, [0, 0.44, 0]);
    // Three cold bottles, each in two rings of the rack.
    for (const [x, z, s] of [[-0.62, -0.18, 1], [0.62, -0.18, 1], [0, 0.3, 1.06]]) {
      const r = 0.4 * s, h = 1.34 * s, y = 0.52;
      p.tube(r, h, white, [x, y + h / 2, z]);
      p.add(new T.SphereGeometry(r, 32, 16, 0, 2 * Math.PI, 0, H), white, [x, y + h, z]);
      p.tube(r * 1.03, 0.16, violet, [x, y + h * 0.86, z]); p.tube(r * 1.03, 0.1, violet, [x, y + h * 0.16, z]);
      p.tube(0.12, 0.22, gold, [x, y + h + r + 0.04, z]); p.tube(0.2, 0.06, navy, [x, y + h + r + 0.16, z], undefined, { n: 8 });
      p.tube(0.04, 0.3, gold, [x + 0.16, y + h + r + 0.02, z], [0, 0, H]);
      // How full it is: a strip that glows.
      p.box(0.15, h * 0.5, 0.06, navy, [x + r * 0.34, y + h * 0.5, z + r * 0.93], [0, 0.34, 0]); p.box(0.08, h * 0.42, 0.05, glow, [x + r * 0.35, y + h * 0.5, z + r * 0.97], [0, 0.34, 0], { glow: true });
      streak(p, 0.05, h * 0.5, 0, [x - r * 0.52, y + h * 0.22, z + r * 0.87], [0, -0.5, 0]);
    }
    for (const y of [0.86, 1.5]) { for (const z of [-0.68, 0.76]) p.box(2.14, 0.1, 0.09, orange, [0, y, z]); for (const x of [-1.06, 1.06]) p.box(0.09, 0.1, 1.5, orange, [x, y, 0.04]); }
    for (const x of [-1.06, 1.06]) for (const z of [-0.68, 0.76]) p.box(0.13, 1.28, 0.13, navy, [x, 1.1, z]);
    return p.g;
  },
  nitrogen() {
    const p = piece(); p.pallet();
    const ice = '#f6dfe9', shade = '#dcb7cd', roll = dice(7);
    // A box with thick walls, and blocks of ice that is far too cold to be wet.
    p.box(2.14, 0.86, 1.54, '#dfe6ee', [0, 0.8, 0], undefined, { r: 0.1 });
    p.box(2.24, 0.14, 1.64, '#6d8fb5', [0, 1.2, 0], undefined, { r: 0.05 }); p.box(1.84, 0.1, 1.24, '#b58ba4', [0, 1.25, 0]);
    for (const [x, y, z, s, a] of [[-0.56, 1.44, 0.18, 0.66, 0.2], [0.2, 1.48, 0.24, 0.74, -0.16], [0.68, 1.4, -0.26, 0.56, 0.4], [-0.14, 1.46, -0.36, 0.7, 0.1], [-0.74, 1.4, -0.36, 0.5, -0.3], [-0.16, 2.0, -0.02, 0.62, 0.34]]) {
      p.box(s, s * 0.84, s * 0.9, roll() < 0.35 ? shade : ice, [x, y, z], [0.05, a, 0.06], { r: 0.07, lit: 0.12 });
    }
    streak(p, 0.06, 0.34, 0.14, [-0.34, 1.84, 0.33], [0, 0.34, 0]); streak(p, 0.05, 0.4, 0.12, [0.02, 1.32, 0.62], [0, -0.16, 0]);
    // Frost that runs over the edge.
    for (const x of [-0.5, -0.34, 0.06, 0.24, 0.36]) p.box(0.17, 0.16 + roll() * 0.2, 0.07, '#fff5fa', [x, 1.16, 0.83], undefined, { r: 0.06 });
    for (const x of [-0.72, 0.72]) { p.box(0.16, 0.66, 0.06, navy, [x, 0.8, 0.79]); p.box(0.26, 0.2, 0.1, gold, [x, 0.94, 0.82]); }
    p.box(0.5, 0.26, 0.05, '#7ee0ff', [0, 0.76, 0.79], undefined, { glow: true }); p.box(0.3, 0.05, 0.03, navy, [-0.04, 0.76, 0.82]);
    return p.g;
  },
  tholin() {
    const p = piece(); p.pallet();
    const rust = '#c2492a', deep = '#7c2417', roll = dice(23);
    for (const [x, z, h, open] of [[-0.56, -0.14, 1.06, true], [0.56, -0.28, 1.06, false], [0.18, 0.5, 0.72, true]]) {
      const r = h > 0.9 ? 0.5 : 0.42, y = 0.37;
      p.tube(r, h, '#e9b23a', [x, y + h / 2, z]);
      for (const k of [0.05, 0.5, 0.95]) hoop(p, r + 0.01, 0.04, navy, [x, y + h * k, z]);
      if (open) {
        // The stuff itself: red-brown, sticky, in a heap.
        p.add(lump(r * 0.92, 5 + h * 10, 0.5), rust, [x, y + h + 0.02, z]);
        for (let i = 0; i < 6; i++) { const a = roll() * 6.3, q = r * (0.3 + roll() * 0.5); p.add(lump(0.13 + roll() * 0.07, 30 + i), i % 2 ? deep : '#dd6a3a', [x + Math.cos(a) * q, y + h + 0.2 + roll() * 0.08, z + Math.sin(a) * q]); }
        p.box(0.2, 0.34, 0.05, rust, [x + r * 0.5, y + h - 0.12, z + r * 0.88], [0, 0.5, 0], { r: 0.05 });
      } else {
        p.tube(r * 1.04, 0.1, '#f4cf6a', [x, y + h + 0.04, z]); p.tube(0.12, 0.08, navy, [x + 0.18, y + h + 0.12, z + 0.1]);
      }
    }
    // A scoop stands in the near one.
    p.tube(0.04, 0.9, steel, [0.32, 1.66, 0.5], [0.12, 0, -0.5]); p.tube(0.07, 0.24, orange, [0.52, 2.03, 0.55], [0.12, 0, -0.5]);
    for (const x of [-0.9, 0.95]) p.box(0.12, 0.34, 0.12, navy, [x, 0.52, 0.64]);
    return p.g;
  },
  'comet-ice'() {
    const p = piece(); p.pallet(2.1, 1.6);
    const roll = dice(41);
    p.box(1.8, 0.34, 1.36, navy, [0, 0.54, 0], undefined, { r: 0.06 }); p.box(1.62, 0.08, 1.18, '#4a5d7c', [0, 0.74, 0]);
    // One black lump, older than the Sun, held in three claws under glass.
    p.add(lump(0.52, 11, 0.9), '#3d4763', [0, 1.34, 0]);
    for (let i = 0; i < 15; i++) { const a = roll() * 6.3, u = roll() * 1.5 - 0.5, q = Math.sqrt(Math.max(0.1, 1 - u * u)); p.add(lump(0.07 + roll() * 0.09, 60 + i), i % 3 ? '#e9fbff' : '#8fd8ff', [Math.cos(a) * q * 0.5, 1.34 + u * 0.44, Math.sin(a) * q * 0.5], [0, 0, 0], { lit: 0.25 }); }
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; p.tube(0.05, 0.42, gold, [Math.cos(a) * 0.42, 0.92, Math.sin(a) * 0.42], [Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3]); }
    // The case is only its edges, and two streaks of light on the glass.
    for (const x of [-0.74, 0.74]) for (const z of [-0.52, 0.52]) p.box(0.09, 1.34, 0.09, gold, [x, 1.44, z]);
    for (const y of [0.82, 2.1]) { for (const z of [-0.52, 0.52]) p.box(1.57, 0.1, 0.1, gold, [0, y, z]); for (const x of [-0.74, 0.74]) p.box(0.1, 0.1, 1.13, gold, [x, y, 0]); }
    p.box(1.2, 0.1, 0.8, navy, [0, 2.2, 0], undefined, { r: 0.04 }); p.box(0.5, 0.1, 0.14, steel, [0, 2.32, 0], undefined, { r: 0.05 });
    streak(p, 0.09, 1.0, 0.2, [-0.58, 0.96, 0.53], undefined, '#dff8ff'); streak(p, 0.04, 1.0, 0.2, [-0.42, 0.96, 0.53], undefined, '#dff8ff');
    p.box(0.34, 0.12, 0.05, '#7ee0ff', [0.42, 0.55, 0.7], undefined, { glow: true });
    return p.g;
  },
  // From the ground of moons. Ilmenite is black sand that shines like metal, with slabs of it on top.
  ilmenite() {
    const p = piece(); p.pallet();
    const sand = '#3d404d', slab = '#585d70', shine = '#9aa3bd', roll = dice(97);
    for (const z of [-0.66, 0.66]) p.box(2.06, 0.74, 0.12, orange, [0, 0.76, z], undefined, { r: 0.04 });
    for (const x of [-0.98, 0.98]) p.box(0.12, 0.74, 1.22, orange, [x, 0.76, 0], undefined, { r: 0.04 });
    for (const x of [-0.66, 0, 0.66]) p.box(0.12, 0.78, 0.08, '#c4560c', [x, 0.76, 0.74]);
    p.box(1.9, 0.5, 1.2, sand, [0, 0.72, 0]); p.add(lump(0.86, 17, 0.52), sand, [0.02, 0.98, 0]);
    for (const [x, z, s] of [[-0.56, 0.1, 0.5], [0.58, -0.1, 0.5]]) p.add(lump(s, 30 + s * 10 + x, 0.55), sand, [x, 0.98, z]);
    // It breaks in flat plates with six sides.
    for (const [x, y, z, r, a, b] of [[-0.22, 1.62, 0.16, 0.46, 0.5, 0.3], [0.42, 1.42, 0.3, 0.36, -0.4, 0.5], [0.16, 1.78, -0.26, 0.4, 0.9, -0.5], [-0.7, 1.32, 0.3, 0.28, 0.6, 0.7], [0.74, 1.3, -0.16, 0.28, 0.2, -0.6]]) {
      p.tube(r, 0.15, slab, [x, y, z], [a, roll() * 3, b], { n: 6 }); p.tube(r * 0.72, 0.17, shine, [x, y, z], [a, roll() * 3, b], { n: 6 });
    }
    for (let i = 0; i < 9; i++) p.add(lump(0.07 + roll() * 0.06, 70 + i), i % 3 ? slab : shine, [roll() * 1.5 - 0.75, 1.3 + roll() * 0.1, 0.3 + roll() * 0.22]);
    for (const x of [-0.98, 0.98]) for (const z of [-0.66, 0.66]) p.box(0.17, 0.86, 0.17, navy, [x, 0.78, z]);
    return p.g;
  },
  // Sulfur: lumps as yellow as a warning, in a tub, and two poured blocks beside it.
  sulfur() {
    const p = piece(); p.pallet();
    const pale = '#fff08a', yellow = '#ffdb1f', deep = '#eda90c', roll = dice(53);
    p.tube(0.72, 0.84, navy, [-0.36, 0.8, -0.06], undefined, { r2: 0.82, n: 8 }); for (const y of [0.56, 1.1]) hoop(p, y < 1 ? 0.76 : 0.82, 0.05, steel, [-0.36, y, -0.06]);
    p.add(lump(0.74, 19, 0.6), deep, [-0.36, 1.22, -0.06]);
    for (let i = 0; i < 15; i++) { const a = roll() * 6.3, q = roll() * 0.56; p.add(lump(0.15 + roll() * 0.15, 20 + i), [yellow, pale, deep, yellow][i % 4], [-0.36 + Math.cos(a) * q, 1.5 + (0.56 - q) * 0.66, -0.06 + Math.sin(a) * q], [0, 0, 0], { lit: 0.08 }); }
    for (const [x, y, z, a] of [[0.72, 0.56, 0.2, 0.1], [0.74, 0.92, 0.16, -0.12]]) { p.box(0.68, 0.34, 0.86, yellow, [x, y, z], [0, a, 0], { r: 0.06, lit: 0.06 }); p.box(0.7, 0.08, 0.3, navy, [x, y, z], [0, a, 0]); }
    p.add(lump(0.24, 8), pale, [0.74, 1.26, 0.12], [0, 0, 0], { lit: 0.1 });
    for (const [x, z, r] of [[0.16, 0.64, 0.14], [0.4, 0.7, 0.09], [-0.9, 0.66, 0.11]]) p.add(lump(r, 40 + r * 100), yellow, [x, 0.44, z]);
    streak(p, 0.06, 0.4, 0.06, [-0.72, 0.62, 0.58], [0, -0.44, 0]);
    return p.g;
  },
  // Methane, as cold as Titan: a round tank in a cradle, with frost on the lower half.
  methane() {
    const p = piece(); p.pallet();
    const skin = '#eef3f7', cold = '#9fd4f4', band = '#2f9ad0';
    for (const x of [-0.8, 0.8]) { p.box(0.16, 0.66, 1.3, navy, [x, 0.68, 0]); p.box(0.12, 0.5, 0.12, navy, [x * 0.9, 1.02, 0.5], [0, 0, x < 0 ? -0.5 : 0.5]); p.box(0.12, 0.5, 0.12, navy, [x * 0.9, 1.02, -0.5], [0, 0, x < 0 ? -0.5 : 0.5]); }
    p.ball(0.88, skin, [0, 1.32, 0]);
    p.add(new T.SphereGeometry(0.895, 36, 14, 0, 2 * Math.PI, Math.PI * 0.64, Math.PI * 0.36), cold, [0, 1.32, 0], [0, 0, 0], { lit: 0.2 });
    hoop(p, 0.885, 0.06, band, [0, 1.32, 0]); hoop(p, 0.885, 0.045, steel, [0, 1.32, 0], [0, Math.PI / 4, 0]);
    // A flame on the plate: this is the one that burns.
    const at = [0.34, 1.02, 0.84], face = [0.24, 0.38, 0]; p.box(0.46, 0.46, 0.06, gold, [0.34, 1.0, 0.8], [0.24, 0.38, Math.PI / 4], { r: 0.04 });
    p.add(new T.ConeGeometry(0.11, 0.3, 12), '#e5383b', [at[0] + 0.01, at[1] + 0.03, at[2] + 0.01], face, { flat: true }); p.ball(0.1, '#e5383b', [at[0] + 0.015, at[1] - 0.09, at[2] + 0.0], { flat: true });
    p.tube(0.2, 0.16, navy, [0, 2.22, 0]); p.tube(0.08, 0.3, steel, [0, 2.4, 0]); p.tube(0.045, 0.56, '#e5383b', [0, 2.5, 0], [0, 0, H]); hoop(p, 0.17, 0.035, '#e5383b', [0, 2.58, 0]);
    hoop(p, 0.46, 0.05, orange, [0.42, 1.98, -0.1], [0, 0, -0.5], { arc: 2.4 });
    for (const [x, z, h] of [[-0.5, 0.62, 0.22], [-0.2, 0.74, 0.3], [0.08, 0.76, 0.18]]) p.add(new T.ConeGeometry(0.06, h, 8), '#dff5ff', [x, 0.72 - h * 0.1, z * 0.7], [Math.PI, 0, 0], { lit: 0.3 });
    streak(p, 0.09, 0.4, 0.1, [-0.5, 1.6, 0.66], [-0.3, -0.5, 0.1]);
    return p.g;
  },
};

export const farDetails = {
  // A block of Callisto on its sledge, with the saw still in it.
  callisto() {
    const p = piece();
    for (const z of [-0.5, 0.5]) { p.box(2.3, 0.1, 0.14, orange, [0, 0.07, z]); hoop(p, 0.26, 0.055, orange, [-1.14, 0.32, z], [0, 0, Math.PI], { arc: H }); for (const x of [-0.7, 0, 0.7]) p.box(0.1, 0.24, 0.1, navy, [x, 0.22, z]); }
    p.box(2.0, 0.12, 1.24, '#8a5f3c', [0, 0.38, 0]);
    p.box(1.66, 1.16, 1.0, '#a8e2f6', [0.06, 1.02, 0], undefined, { r: 0.07, lit: 0.1 });
    p.box(0.6, 0.5, 1.02, '#d4f4fd', [0.6, 1.36, 0], undefined, { r: 0.06, lit: 0.1 });
    for (const [x, y] of [[-0.5, 0.7], [-0.1, 0.9], [0.2, 0.62]]) streak(p, 0.06, 0.42, 0.2, [x, y, 0.505]);
    // The blade goes in from the top.
    p.box(0.07, 0.86, 1.86, steel, [-0.24, 1.66, 0], undefined, { r: 0.01 }); for (let i = 0; i < 11; i++) p.add(new T.ConeGeometry(0.07, 0.14, 4), steel, [-0.24, 1.2, -0.84 + i * 0.168], [Math.PI, 0, 0]);
    for (const z of [-0.98, 0.98]) { p.box(0.12, 0.5, 0.1, navy, [-0.24, 1.9, z]); p.tube(0.07, 0.44, '#e5383b', [-0.24, 2.18, z]); }
    for (const x of [-0.62, 0.86]) p.box(0.1, 0.06, 1.08, navy, [x, x < 0 ? 1.62 : 1.64, 0]);
    return p.g;
  },
  // The bell they ring for a ship.
  titan() {
    const p = piece();
    const brass = '#f2b632';
    p.box(2.0, 0.18, 1.0, navy, [0, 0.1, 0]);
    for (const x of [-0.86, 0.86]) { p.box(0.17, 2.2, 0.2, navy, [x, 1.26, 0]); p.box(0.12, 0.9, 0.12, navy, [x, 0.5, 0.26], [-0.5, 0, 0]); p.ball(0.13, gold, [x, 2.46, 0]); }
    p.box(2.06, 0.2, 0.24, navy, [0, 2.24, 0]); p.box(0.3, 0.3, 0.3, orange, [0, 2.14, 0]);
    const line = [[0.0, 1.0], [0.16, 0.99], [0.3, 0.9], [0.36, 0.72], [0.4, 0.4], [0.5, 0.16], [0.64, 0.02], [0.66, -0.06], [0.58, -0.08]].map(([x, y]) => new T.Vector2(x, y)).reverse();
    p.add(new T.LatheGeometry(line, 48), brass, [0, 0.98, 0]);
    hoop(p, 0.42, 0.035, '#c98716', [0, 1.36, 0]); hoop(p, 0.63, 0.05, '#c98716', [0, 0.96, 0]);
    p.ball(0.14, dark, [0, 0.82, 0]); p.tube(0.03, 0.62, '#e8dcc0', [0, 0.52, 0]); p.ball(0.07, '#e5383b', [0, 0.26, 0]);
    streak(p, 0.06, 0.42, 0.02, [-0.24, 1.24, 0.35], [0, -0.5, 0]);
    return p.g;
  },
  // A valve of the line, with its wheel.
  titania() {
    const p = piece();
    const teal = '#35b8ae';
    for (const x of [-0.72, 0.72]) { p.box(0.3, 0.5, 0.9, navy, [x, 0.28, 0]); }
    p.tube(0.42, 2.2, steel, [0, 0.86, 0], [0, 0, H]); for (const x of [-1.02, -0.5, 0.5, 1.02]) p.tube(0.54, 0.13, teal, [x, 0.86, 0], [0, 0, H]);
    for (const x of [-0.93, 0.59]) for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; p.rivet([x, 0.86 + Math.sin(a) * 0.47, Math.cos(a) * 0.47], 'x', gold, 0.045); }
    p.ball(0.56, white, [0, 0.88, 0]); p.tube(0.24, 0.5, white, [0, 1.46, 0]); p.tube(0.32, 0.1, teal, [0, 1.68, 0]); p.tube(0.07, 0.5, steel, [0, 1.94, 0]);
    hoop(p, 0.56, 0.075, '#e5484d', [0, 2.12, 0], [H - 0.2, 0, 0]); for (let i = 0; i < 3; i++) p.tube(0.045, 1.08, '#e5484d', [0, 2.12, 0], [0, i * 1.047, H]);
    p.ball(0.12, gold, [0, 2.14, 0]);
    // The gauge. It stands well in the green.
    p.tube(0.27, 0.12, navy, [0.0, 0.98, 0.6], [H, 0, 0]); p.tube(0.22, 0.13, white, [0, 0.98, 0.61], [H, 0, 0]); hoop(p, 0.15, 0.025, '#39c46e', [0, 0.98, 0.68], [0, 0, 0.3], { arc: 2.2 }); p.box(0.03, 0.17, 0.03, '#e5484d', [0.05, 1.03, 0.69], [0, 0, -0.5], { r: 0 });
    return p.g;
  },
  // A bollard, and the cable of a ship that has been here for some time.
  triton() {
    const p = piece();
    p.tube(1.04, 0.16, navy, [0, 0.09, 0], undefined, { n: 8 }); for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI + 0.39; p.rivet([Math.cos(a) * 0.86, 0.19, Math.sin(a) * 0.86], 'y', gold, 0.06); }
    p.tube(0.52, 1.5, '#5d74c9', [0, 0.9, 0], undefined, { r2: 0.44 }); p.tube(0.7, 0.2, '#5d74c9', [0, 1.72, 0], undefined, { r2: 0.62 }); p.add(new T.SphereGeometry(0.62, 32, 12, 0, 2 * Math.PI, 0, H), '#8fb0ff', [0, 1.81, 0]).scale.set(1.16, 0.34, 1.16);
    p.tube(0.1, 1.9, '#46589c', [0, 1.36, 0], [0, 0, H]); for (const x of [-0.95, 0.95]) p.ball(0.15, '#46589c', [x, 1.36, 0]);
    [0.34, 0.53, 0.72, 0.91, 1.1].forEach((y, i) => hoop(p, 0.6 + (i % 2) * 0.03, 0.105, i % 2 ? '#d8b98a' : '#c9a26c', [0, y, 0], [H + 0.05 * (i % 2 ? 1 : -1), 0, 0]));
    hoop(p, 0.5, 0.1, '#c9a26c', [0.62, 0.28, 0.56]); hoop(p, 0.34, 0.1, '#d8b98a', [0.62, 0.3, 0.56]); hoop(p, 0.44, 0.1, '#c9a26c', [0.64, 0.46, 0.56]);
    streak(p, 0.07, 0.3, 0, [-0.3, 1.24, 0.39], [0, -0.6, 0]);
    return p.g;
  },
  // The kettle, on its stove, with the lamp beside it.
  pluto() {
    const p = piece();
    const red = '#d94b3d';
    p.box(1.5, 0.7, 1.1, dark, [-0.24, 0.47, 0], undefined, { r: 0.07 }); p.box(1.6, 0.1, 1.2, navy, [-0.24, 0.86, 0]); for (const x of [-0.86, 0.38]) for (const z of [-0.42, 0.42]) p.tube(0.07, 0.16, navy, [x, 0.08, z]);
    p.box(0.72, 0.36, 0.06, navy, [-0.4, 0.5, 0.56]); for (const x of [-0.62, -0.48, -0.34, -0.2]) p.box(0.07, 0.26, 0.05, '#ffae45', [x, 0.5, 0.585], undefined, { glow: true });
    for (const y of [0.62, 0.4]) p.tube(0.07, 0.08, gold, [0.28, y, 0.57], [H, 0, 0]);
    // Round, red, with a dent that everybody here knows.
    p.add(new T.SphereGeometry(0.52, 40, 24), red, [-0.28, 1.34, 0]).scale.set(1, 0.84, 1); p.tube(0.46, 0.1, '#b53a30', [-0.28, 0.97, 0]); p.tube(0.28, 0.08, '#b53a30', [-0.28, 1.76, 0]); p.ball(0.09, gold, [-0.28, 1.85, 0]);
    p.tube(0.12, 0.56, red, [-0.8, 1.52, 0], [0, 0, 0.76], { r2: 0.07 }); hoop(p, 0.42, 0.055, navy, [-0.28, 1.8, 0], [0, 0, 0], { arc: Math.PI }); p.tube(0.085, 0.34, '#8a5f3c', [-0.28, 2.22, 0], [0, 0, H]);
    streak(p, 0.07, 0.26, 0.02, [-0.52, 1.32, 0.46], [0, -0.4, 0]);
    for (const [x, y, r] of [[-1.06, 1.86, 0.08], [-1.16, 2.04, 0.11], [-1.08, 2.26, 0.14]]) p.ball(r, '#ffffff', [x, y, 0], { lit: 0.3 });
    // The lamp.
    p.tube(0.3, 0.14, navy, [0.94, 0.09, 0.1]); p.tube(0.06, 1.2, navy, [0.94, 0.72, 0.1]); p.tube(0.25, 0.1, gold, [0.94, 1.34, 0.1]); p.tube(0.19, 0.42, '#ffe2a0', [0.94, 1.6, 0.1], undefined, { glow: true }); for (let i = 0; i < 4; i++) { const a = i * H + 0.5; p.tube(0.025, 0.44, navy, [0.94 + Math.cos(a) * 0.21, 1.6, 0.1 + Math.sin(a) * 0.21]); } p.add(new T.ConeGeometry(0.3, 0.24, 24), gold, [0.94, 1.93, 0.1]); hoop(p, 0.09, 0.025, navy, [0.94, 2.12, 0.1], [0, 0, 0]);
    return p.g;
  },
};
