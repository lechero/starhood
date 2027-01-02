import * as T from 'three';
import { farDetails, farFreight } from './uncharted-far-pieces.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Nine pieces of freight, each on a pallet, in the light, the ink and the three
// tones of the painted ones. `uncharted-freight.ts` opens this page and keeps
// what it draws. A new good is one more entry in `pieces`, or in
// `uncharted-far-pieces.js` for what comes from beyond the belt.
const navy = '#26374f', steel = '#aeb6c4', white = '#eceae6', gold = '#ffc21f', orange = '#f07a1c', blue = '#3f7fdc';
let id = 0;
const tones = new T.DataTexture(new Uint8Array([105, 105, 168, 168, 222, 222, 255, 255]), 8, 1, T.RedFormat); tones.minFilter = tones.magFilter = T.NearestFilter; tones.needsUpdate = true;
export function piece() {
  const g = new T.Group();
  const add = (geo, color, at = [0, 0, 0], turn = [0, 0, 0], o = {}) => {
    const m = new T.Mesh(geo, o.glow ? new T.MeshBasicMaterial({ color }) : new T.MeshToonMaterial({ color, gradientMap: tones, side: o.both ? T.DoubleSide : T.FrontSide, emissive: o.lit ? color : '#000', emissiveIntensity: o.lit ?? 0 }));
    m.position.set(...at); m.rotation.set(...turn); m.castShadow = !o.flat; m.receiveShadow = !o.glow && !o.flat;
    m.userData.id = o.flat ? (o.of ?? id) : ++id; m.userData.flat = !!o.flat; (o.to ?? g).add(m); return m;
  };
  const box = (w, h, d, color, at, turn, o = {}) => add(o.r === 0 ? new T.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(o.r ?? 0.025, w / 2.2, h / 2.2, d / 2.2)), color, at, turn, o);
  const tube = (r, l, color, at, turn, o = {}) => add(new T.CylinderGeometry(o.r2 ?? r, r, l, o.n ?? 40, 1, !!o.open), color, at, turn, o);
  const ball = (r, color, at, o = {}) => add(new T.SphereGeometry(r, 28, 20), color, at, [0, 0, 0], o);
  const rivet = (at, axis = 'z', color = steel, r = 0.032) => tube(r, 0.04, color, at, axis === 'z' ? [Math.PI / 2, 0, 0] : axis === 'x' ? [0, 0, Math.PI / 2] : [0, 0, 0], { n: 14 });
  const pallet = (w = 2.3, d = 1.7, color = blue) => {
    box(w, 0.13, d, color, [0, 0.3, 0], undefined, { r: 0.03 });
    for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) box(0.42, 0.2, 0.34, color, [x * (w / 2 - 0.21), 0.15, z * (d / 2 - 0.17)], undefined, { r: 0.03 });
    for (const z of [-1, 1]) box(w, 0.075, 0.34, color, [0, 0.04, z * (d / 2 - 0.17)], undefined, { r: 0.02 });
    for (const x of [-1, 1]) box(0.42, 0.075, d, color, [x * (w / 2 - 0.21), 0.04, 0], undefined, { r: 0.02 });
  };
  return { g, add, box, tube, ball, rivet, pallet };
}
/** A flat figure pressed out of the plane. */
const pressed = (points, deep) => { const s = new T.Shape(points.map(([x, y]) => new T.Vector2(x, y))); return new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false }); };
export const streak = (p, w, h, lean, at, turn, color = '#ffffff') => p.add(pressed([[0, 0], [w, 0], [w + lean, h], [lean, h]], 0.004), color, at, turn, { flat: true, glow: true });

export const pieces = {
  helium3() {
    // A round flask in a cage: cold inside, and a great deal of wall for very little gas.
    const p = piece(); p.pallet();
    const violet = '#c48bff', middle = 1.3;
    p.ball(0.78, white, [0, middle, 0]);
    for (const [turn, r] of [[[Math.PI / 2, 0, 0], 0.795], [[0, 0, 0], 0.795]]) p.add(new T.TorusGeometry(r, 0.045, 10, 56), steel, [0, middle, 0], turn);
    // The window in its belly, lit by what is in it.
    p.tube(0.34, 0.16, navy, [0, middle, 0.72], [Math.PI / 2, 0, 0]);
    p.tube(0.25, 0.04, violet, [0, middle, 0.82], [Math.PI / 2, 0, 0], { lit: 0.7 });
    streak(p, 0.07, 0.26, 0.14, [-0.13, middle - 0.13, 0.845], [0, 0, 0], '#f4e6ff');
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI; p.rivet([Math.cos(a) * 0.295, middle + Math.sin(a) * 0.295, 0.81], 'z', gold, 0.028); }
    for (const x of [-0.98, 0.98]) for (const z of [-0.68, 0.68]) {
      p.box(0.14, 1.92, 0.14, navy, [x, 1.32, z]);
      p.box(0.2, 0.18, 0.2, gold, [x, 2.3, z]);
      p.box(0.2, 0.2, 0.2, orange, [x, 0.48, z]);
    }
    for (const z of [-0.68, 0.68]) p.box(1.96, 0.12, 0.12, navy, [0, 2.24, z]);
    for (const x of [-0.98, 0.98]) { p.box(0.12, 0.12, 1.36, navy, [x, 2.24, 0]); p.tube(0.07, 0.34, steel, [x * 0.86, middle, 0], [0, 0, Math.PI / 2]); }
    // The neck with its two valves.
    p.tube(0.2, 0.3, steel, [0, 2.16, 0]);
    p.tube(0.3, 0.08, violet, [0, 2.34, 0], undefined, { lit: 0.5 });
    p.add(new T.TorusGeometry(0.17, 0.035, 8, 28), orange, [0, 2.5, 0], [Math.PI / 2, 0, 0]); p.tube(0.035, 0.16, steel, [0, 2.44, 0]);
    return p.g;
  },
  glass() {
    const p = piece(); p.pallet();
    // Three panes in a rack, the nearest lower, so that one looks through to the next.
    const pane = (w, h, z, color) => {
      const m = p.box(w, h, 0.07, color, [0, 0.47 + h / 2, z], undefined, { r: 0.02, lit: 0.32 });
      streak(p, 0.2, h * 0.72, 0.42, [-w * 0.36, 0.47 + h * 0.13, z + 0.037], [0, 0, 0], '#eafffb');
      streak(p, 0.07, h * 0.72, 0.42, [-w * 0.36 + 0.3, 0.47 + h * 0.13, z + 0.037], [0, 0, 0], '#eafffb');
      return m;
    };
    pane(1.86, 1.78, -0.52, '#5fb8b0'); pane(1.86, 1.5, -0.06, '#79d3c8'); pane(1.86, 1.18, 0.42, '#9be8dc');
    for (const x of [-1.02, 1.02]) {
      for (const z of [-0.7, 0.66]) p.box(0.13, z < 0 ? 1.9 : 1.0, 0.13, navy, [x, 0.38 + (z < 0 ? 0.95 : 0.5), z]);
      p.box(0.11, 0.13, 1.4, navy, [x, 0.72, 0]);
      const top = p.box(0.1, 0.12, 1.66, navy, [x, 1.8, -0.02], [0.585, 0, 0]);
      for (const z of [-0.7, 0.66]) p.box(0.18, 0.16, 0.18, gold, [x, z < 0 ? 2.3 : 1.36, z]);
      void top;
    }
    p.box(2.1, 0.12, 0.1, navy, [0, 0.6, 0.72]);
    for (const x of [-0.55, 0, 0.55]) p.box(0.2, 0.2, 0.06, gold, [x, 0.62, 0.79]);
    // Two sucker handles, as glaziers have them.
    for (const x of [0.3, 0.68]) { p.tube(0.14, 0.07, '#2c2f38', [x, 1.28, 0.49], [Math.PI / 2, 0, 0]); p.tube(0.06, 0.1, gold, [x, 1.28, 0.55], [Math.PI / 2, 0, 0]); }
    p.box(0.44, 0.075, 0.075, gold, [0.49, 1.28, 0.62]);
    return p.g;
  },
  plastics() {
    const p = piece(); p.pallet();
    const pink = '#ef5f93', deep = '#d63f79', pale = '#ff9cbd';
    for (const [y, c] of [[0.66, pink], [1.14, deep]]) {
      p.box(1.92, 0.46, 1.36, c, [0, y, 0], undefined, { r: 0.07 });
      p.box(2.02, 0.1, 1.46, c, [0, y + 0.2, 0], undefined, { r: 0.04 });
      for (const x of [-0.72, -0.36, 0, 0.36, 0.72]) p.box(0.09, 0.3, 0.06, c, [x, y - 0.04, 0.7]);
      for (const z of [-0.45, 0, 0.45]) p.box(0.06, 0.3, 0.09, c, [0.98, y - 0.04, z]);
    }
    // An open tub of beads on top.
    p.box(1.7, 0.3, 1.16, white, [0, 1.5, 0], undefined, { r: 0.05 });
    p.box(1.8, 0.1, 1.26, steel, [0, 1.63, 0], undefined, { r: 0.04 });
    let n = 0;
    for (let ring = 0; ring < 5; ring++) for (let i = 0; i < [18, 15, 11, 7, 2][ring]; i++) {
      const r = 1 - ring * 0.215, a = (i / [18, 15, 11, 7, 2][ring]) * 2 * Math.PI + ring * 0.4;
      p.ball(0.135, [pink, pale, pink, deep][n++ % 4], [Math.cos(a) * r * 0.74, 1.7 + ring * 0.105, Math.sin(a) * r * 0.5]);
    }
    for (const x of [-0.55, 0.55]) { p.box(0.12, 1.32, 0.05, navy, [x, 0.98, 0.75]); p.box(0.2, 0.16, 0.08, gold, [x, 0.9, 0.78]); }
    return p.g;
  },
  alloy() {
    const p = piece(); p.pallet();
    const violet = '#7d6fb3', hex = new T.CylinderGeometry(0.255, 0.255, 1.56, 6);
    const r = 0.255, dx = r * Math.sqrt(3), rows = [4, 5, 4, 3];
    rows.forEach((n, row) => { for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * dx, y = 0.64 + row * r * 1.5;
      p.add(hex, violet, [x, y, 0.02 + ((i * 7 + row * 3) % 3) * 0.03], [Math.PI / 2, 0, 0]);
      p.tube(0.1, 0.03, '#a99be0', [x, y, 0.82 + ((i * 7 + row * 3) % 3) * 0.03], [Math.PI / 2, 0, 0], { n: 6 });
    } });
    for (const z of [0.38, -0.42]) {
      // A band round the bundle.
      const at = [[-1.1, 0.42], [-1.16, 0.98], [-1.14, 1.12], [-0.72, 1.84], [0.72, 1.84], [1.14, 1.12], [1.16, 0.98], [1.1, 0.42]];
      for (let i = 1; i < at.length; i++) { const [a, b] = [at[i - 1], at[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); p.box(l + 0.05, 0.07, 0.2, '#2b3040', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])]); }
      p.box(0.34, 0.13, 0.28, gold, [0.3, 1.88, z]);
      p.box(0.14, 0.34, 0.28, gold, [1.18, 1.0, z]);
    }
    for (const x of [-1.05, 1.05]) for (const z of [-0.7, 0.72]) p.box(0.12, 0.5, 0.12, orange, [x, 0.6, z]);
    return p.g;
  },
  sheet() {
    const p = piece(); p.pallet();
    const cell = '#2c49b0', line = '#ffd24a';
    // The roll, behind, and what is rolled off it in front.
    p.tube(0.58, 1.9, cell, [0, 1.3, -0.3], [0, 0, Math.PI / 2], { n: 56 });
    for (const x of [-0.72, -0.24, 0.24, 0.72]) p.add(new T.TorusGeometry(0.582, 0.016, 8, 56), line, [x, 1.3, -0.3], [0, Math.PI / 2, 0], { glow: true });
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 2 * Math.PI; p.box(1.9, 0.02, 0.03, line, [0, 1.3 + Math.cos(a) * 0.578, -0.3 + Math.sin(a) * 0.578], [a, 0, 0], { glow: true, r: 0 }); }
    for (const x of [-1, 1]) {
      p.tube(0.7, 0.09, white, [x * 1.0, 1.3, -0.3], [0, 0, Math.PI / 2], { n: 56 });
      p.tube(0.3, 0.06, orange, [x * 1.06, 1.3, -0.3], [0, 0, Math.PI / 2]);
      p.tube(0.13, 0.08, navy, [x * 1.1, 1.3, -0.3], [0, 0, Math.PI / 2]);
      p.box(0.14, 0.5, 0.9, orange, [x * 1.0, 0.6, -0.3]);
    }
    const lean = -0.34, face = new T.Group(); face.position.set(0, 0.4, 0.76); face.rotation.x = lean; p.g.add(face);
    p.box(1.78, 1.02, 0.07, white, [0, 0.5, 0], undefined, { to: face, r: 0.02 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
      p.box(0.385, 0.42, 0.03, cell, [(i - 1.5) * 0.425, 0.275 + j * 0.455, 0.04], undefined, { to: face, r: 0.015, lit: 0.12 });
      for (const y of [-0.1, 0.1]) p.box(0.385, 0.018, 0.006, line, [(i - 1.5) * 0.425, 0.275 + j * 0.455 + y, 0.06], undefined, { to: face, glow: true, r: 0, flat: true });
      p.add(pressed([[0, 0], [0.09, 0], [0.24, 0.42], [0.15, 0.42]], 0.004), '#7fa0ff', [(i - 1.5) * 0.425 - 0.17, 0.065 + j * 0.455, 0.056], undefined, { to: face, flat: true, glow: true });
    }
    return p.g;
  },
  bits() {
    const p = piece(); p.pallet();
    const yellow = '#f7c51e';
    p.tube(0.86, 0.2, navy, [0, 0.47, 0], undefined, { n: 8 });
    p.tube(0.66, 0.24, steel, [0, 0.66, 0]);
    for (let i = 0; i < 8; i++) { const a = (i / 8) * 2 * Math.PI + 0.2; p.rivet([Math.cos(a) * 0.76, 0.59, Math.sin(a) * 0.76], 'y', gold, 0.05); }
    const tiers = [[0.86, 0.74, 0.34], [0.7, 0.56, 0.32], [0.53, 0.39, 0.3], [0.36, 0.21, 0.28]];
    let y = 0.78;
    tiers.forEach(([low, high, tall], row) => {
      p.tube(low, tall, row % 2 ? '#e0a512' : yellow, [0, y + tall / 2, 0], undefined, { r2: high, n: 48 });
      const teeth = [9, 8, 6, 5][row];
      for (let i = 0; i < teeth; i++) {
        const a = (i / teeth) * 2 * Math.PI + row * 0.42, r = (low + high) / 2 + 0.03, hold = new T.Group();
        hold.position.set(Math.cos(a) * r, y + tall * 0.52, Math.sin(a) * r); hold.rotation.set(0, -a, 0); p.g.add(hold);
        p.add(new T.ConeGeometry(0.135, 0.34, 5), '#dfe5ee', [0.06, 0.05, 0], [0, 0, -0.8], { to: hold });
      }
      y += tall;
    });
    p.add(new T.ConeGeometry(0.24, 0.36, 7), '#dfe5ee', [0, y + 0.16, 0]);
    for (const [x, z] of [[-0.98, 0.64], [0.98, 0.64], [0.98, -0.64], [-0.98, -0.64]]) p.box(0.2, 0.42, 0.2, orange, [x, 0.56, z]);
    for (const x of [-0.98, 0.98]) p.box(0.1, 0.1, 1.28, orange, [x, 0.66, 0]);
    p.box(1.96, 0.1, 0.1, orange, [0, 0.66, 0.64]);
    return p.g;
  },
  medicine() {
    const p = piece(); p.pallet(2.2, 1.6);
    const red = '#e5383b';
    p.box(1.86, 1.16, 1.3, white, [0, 0.96, 0], undefined, { r: 0.09 });
    p.box(1.94, 0.34, 1.38, red, [0, 1.66, 0], undefined, { r: 0.09 });
    p.box(1.94, 0.16, 1.38, red, [0, 0.46, 0], undefined, { r: 0.05 });
    // A window with four vials behind it.
    p.box(1.34, 0.78, 0.06, navy, [-0.14, 1.0, 0.66], undefined, { r: 0.05 });
    for (let i = 0; i < 4; i++) {
      const x = -0.62 + i * 0.32;
      p.tube(0.1, 0.42, '#ff6f86', [x, 0.9, 0.72], undefined, { lit: 0.35, n: 24 });
      p.tube(0.1, 0.14, '#ffe3e6', [x, 1.18, 0.72], undefined, { lit: 0.4, n: 24 });
      p.tube(0.085, 0.09, steel, [x, 1.3, 0.72], undefined, { n: 24 });
      streak(p, 0.025, 0.34, 0, [x - 0.06, 0.74, 0.825], undefined, '#ffffff');
    }
    for (const y of [1.26, 1.06, 0.86]) p.box(0.14, 0.09, 0.05, y > 1.2 ? '#69f5b0' : '#ffd24a', [0.74, y, 0.66], undefined, { glow: true });
    // A capsule on the side: half of it red.
    p.add(new T.CapsuleGeometry(0.15, 0.42, 8, 20), red, [0.94, 1.0, 0], [0.75, 0, 0]);
    p.add(new T.CylinderGeometry(0.158, 0.158, 0.05, 24), navy, [0.94, 1.0, 0], [0.75, 0, 0]);
    for (const x of [-0.6, 0.6]) p.box(0.2, 0.3, 0.1, gold, [x, 1.5, 0.7]);
    for (const x of [-0.36, 0.36]) p.box(0.1, 0.24, 0.12, navy, [x, 1.92, 0]);
    p.box(0.92, 0.13, 0.17, navy, [0, 2.06, 0], undefined, { r: 0.06 });
    for (const x of [-0.84, 0.88]) for (const y of [0.6, 1.42]) p.rivet([x, y, 0.66], 'z', steel, 0.035);
    return p.g;
  },
  sections() {
    const p = piece(); p.pallet(2.4, 1.7);
    const hull = '#f2762e', inner = '#b9bfcb';
    const arc = (r1, r2, deep, from = 0, to = Math.PI) => { const s = new T.Shape(); s.absarc(0, 0, r2, from, to, false); s.absarc(0, 0, r1, to, from, true); return new T.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 40 }); };
    const y = 0.56;
    p.add(arc(0.98, 1.14, 1.16), hull, [0, y, -0.66]);
    // Frames inside, and the ribs that stand out at both ends.
    for (const z of [-0.72, -0.08, 0.5]) p.add(arc(0.8, 1.2, 0.1), z > 0.4 ? white : inner, [0, y, z]);
    for (const a of [0.42, 0.95, 1.57, 2.19, 2.72]) { p.tube(0.055, 0.05, navy, [Math.cos(a) * 1.0, y + Math.sin(a) * 1.0, 0.61], [Math.PI / 2, 0, 0], { n: 18 }); }
    // Ports in the skin.
    for (const a of [0.5, 1.1]) for (const z of [0.2, -0.4]) {
      const hold = new T.Group(); hold.position.set(Math.cos(a) * 1.13, y + Math.sin(a) * 1.13, z); hold.rotation.set(0, 0, a - Math.PI / 2); p.g.add(hold);
      p.tube(0.17, 0.07, navy, [0, 0.02, 0], undefined, { to: hold }); p.tube(0.11, 0.08, '#63e6ff', [0, 0.03, 0], undefined, { to: hold, glow: true });
    }
    // Two smaller pieces stand in it.
    p.box(1.5, 0.12, 0.9, '#3a4356', [0, 0.46, -0.05]);
    for (const [x, w, h, c] of [[-0.42, 0.5, 0.74, '#d95f1d'], [0.14, 0.44, 0.9, '#ff9a55'], [0.56, 0.24, 0.6, '#d95f1d']]) { p.box(w, h, 0.5, c, [x, 0.52 + h / 2, 0.02], undefined, { r: 0.03 }); p.box(w * 0.6, 0.06, 0.03, white, [x, 0.52 + h * 0.7, 0.28]); }
    for (const x of [-1, 1]) { p.box(0.5, 0.24, 1.34, navy, [x * 0.98, 0.48, -0.04]); p.box(0.16, 0.3, 0.2, gold, [x * 1.0, 0.64, 0.66]); }
    return p.g;
  },
  drones() {
    const p = piece(); p.pallet();
    const lime = '#a9da24', dark = '#333c4c';
    p.box(1.3, 0.14, 0.9, navy, [0, 0.44, 0]);
    for (const x of [-0.5, 0.5]) p.box(0.14, 0.34, 0.6, orange, [x, 0.6, 0]);
    // The body, and its eye.
    p.box(1.16, 0.86, 1.0, lime, [0, 1.2, 0], undefined, { r: 0.24 });
    p.box(0.94, 0.16, 0.8, white, [0, 1.66, 0], undefined, { r: 0.07 });
    p.tube(0.34, 0.14, dark, [0, 1.24, 0.53], [Math.PI / 2, 0, 0]);
    p.tube(0.24, 0.16, '#39dcf2', [0, 1.24, 0.55], [Math.PI / 2, 0, 0], { glow: true });
    p.ball(0.06, '#eaffff', [-0.08, 1.32, 0.63], { glow: true, flat: true });
    // Four thrusters on arms.
    for (const [x, z] of [[-0.95, 0.46], [0.95, 0.46], [0.95, -0.52], [-0.95, -0.52]]) {
      p.box(0.5, 0.13, 0.16, dark, [x * 0.72, 1.5, z * 0.8], [0, Math.sign(x * z) * -0.3, 0]);
      p.tube(0.27, 0.32, white, [x, 1.56, z]); p.tube(0.29, 0.09, lime, [x, 1.68, z]); p.tube(0.19, 0.05, dark, [x, 1.735, z]);
      p.tube(0.17, 0.1, dark, [x, 1.36, z], undefined, { r2: 0.22 }); p.tube(0.11, 0.05, '#ffb347', [x, 1.3, z], undefined, { glow: true });
    }
    // Two hands.
    for (const x of [-0.42, 0.42]) {
      p.tube(0.07, 0.4, steel, [x, 0.86, 0.62], [0.9, 0, 0]); p.ball(0.11, dark, [x, 0.98, 0.48]); p.ball(0.1, dark, [x, 0.74, 0.79]);
      for (const s of [-1, 1]) p.box(0.06, 0.3, 0.1, gold, [x + s * 0.09, 0.62, 0.88], [0.5, 0, s * 0.3]);
    }
    p.tube(0.025, 0.42, steel, [0.3, 1.92, -0.2]); p.ball(0.075, '#ff5a3c', [0.3, 2.15, -0.2], { glow: true });
    return p.g;
  },
};

const N = 1536;
export function draw(name) {
  id = 0;
  const scene = new T.Scene(), root = pieces[name]();
  scene.add(root, new T.HemisphereLight('#ffffff', '#6f7fb8', 1.15));
  const sun = new T.DirectionalLight('#fff6e6', 2.5); sun.position.set(-2.6, 5.2, 3.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 0.1, far: 14 }); scene.add(sun);
  const yaw = 0.56, up = 0.43, cam = new T.PerspectiveCamera(15, 1, 1, 40), far = 12;
  cam.position.set(Math.sin(yaw) * Math.cos(up) * far, Math.sin(up) * far + 1.1, Math.cos(yaw) * Math.cos(up) * far); cam.lookAt(0, 1.1, 0);
  // Fill the canvas to a margin: shift and size the view to what is there.
  root.updateMatrixWorld(true); cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
  const seen = new T.Box2(), v = new T.Vector3();
  root.traverse((m) => { if (!m.isMesh) return; const at = m.geometry.attributes.position; for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld).project(cam); seen.expandByPoint(v); } });
  const size = seen.getSize(new T.Vector2()), mid = seen.getCenter(new T.Vector2()), span = Math.max(size.x / 1.8, size.y / 1.72);
  // The same foot line for all of them.
  const low = seen.min.y, cy = low + span * 0.885;
  cam.setViewOffset(N, N, ((mid.x - span) / 2) * N + N / 2, N / 2 - ((cy + span) / 2) * N, span * N, span * N);

  const gl = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true }); gl.setSize(N, N, false); gl.setPixelRatio(1); gl.setClearColor(0, 0); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFShadowMap; gl.toneMapping = T.NoToneMapping;
  const paint = new T.WebGLRenderTarget(N, N, { samples: 4, type: T.HalfFloatType }), data = new T.WebGLRenderTarget(N, N, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  gl.setRenderTarget(paint); gl.render(scene, cam);
  const kept = new Map();
  root.traverse((m) => { if (!m.isMesh) return; kept.set(m, m.material); if (m.userData.flat) { m.visible = false; return; }
    m.material = new T.ShaderMaterial({ uniforms: { id: { value: m.userData.id } }, side: T.DoubleSide, vertexShader: 'varying vec3 n; varying float d; void main(){ n = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); d = -p.z; gl_Position = projectionMatrix * p; }', fragmentShader: 'uniform float id; varying vec3 n; varying float d; void main(){ vec3 k = normalize(n); gl_FragColor = vec4(k.xy, d, id); }' }); });
  gl.setRenderTarget(data); gl.render(scene, cam);
  const post = new T.ShaderMaterial({
    uniforms: { paint: { value: paint.texture }, data: { value: data.texture }, px: { value: 1 / N } },
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform sampler2D paint, data; uniform float px; varying vec2 u;
      vec3 srgb(vec3 c){ return mix(1.055 * pow(max(c, 0.), vec3(1./2.4)) - .055, c * 12.92, step(c, vec3(.0031308))); }
      void main(){
        vec4 here = texture2D(data, u); float edge = 0., rim = 0.;
        for (int r = 1; r <= 4; r++) for (int i = 0; i < 24; i++) { float a = float(i) * .2617994; vec2 o = vec2(cos(a), sin(a)) * px;
          vec4 far = texture2D(data, u + o * float(r) * 3.4); if ((far.a > .5) != (here.a > .5)) rim = 1.;
          if (r <= 2) { vec4 near = texture2D(data, u + o * float(r) * 2.6);
            if (near.a > .5 && here.a > .5 && near.a != here.a) edge = max(edge, 1.);
            if (near.a == here.a && here.a > .5 && distance(near.xy, here.xy) > .42 && r == 1) edge = max(edge, .8); } }
        vec4 c = texture2D(paint, u); vec3 k = c.a > .01 ? srgb(c.rgb / c.a) : vec3(0.);
        k = mix(vec3(dot(k, vec3(.3, .59, .11))), k, 1.1);
        vec3 ink = vec3(.035, .05, .12);
        float a = here.a > .5 ? 1. : rim; k = mix(k, ink, max(edge, here.a > .5 ? rim : 1.)); gl_FragColor = vec4(k * a, a); }`,
  });
  const flat = new T.Scene(); flat.add(new T.Mesh(new T.PlaneGeometry(2, 2), post)); gl.setRenderTarget(null); gl.outputColorSpace = T.LinearSRGBColorSpace; gl.render(flat, new T.Camera());
  const url = gl.domElement.toDataURL('image/png'); gl.dispose(); gl.forceContextLoss(); return url;
}

const asked = new URLSearchParams(location.hash.slice(1)), only = (asked.get('only') ?? '').split(',').filter(Boolean);
/** With `details`, the things on the quays instead of the freight. */
if (asked.has('details')) { for (const name of Object.keys(pieces)) delete pieces[name]; Object.assign(pieces, farDetails); } else Object.assign(pieces, farFreight);
for (const name of Object.keys(pieces)) if (!only.length || only.includes(name)) { const pre = document.createElement('pre'); pre.id = name; try { pre.textContent = draw(name); } catch (e) { pre.textContent = 'ERR ' + e.stack; } document.body.append(pre); }
document.title = 'done';
