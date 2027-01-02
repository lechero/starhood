import type { Berth } from '../lib/flight/ship-docking';
import { TAU } from '../lib/astro/constants';
import type { Port } from './ship-ports';
import { hasModule } from './facilities';
import { attachFarModules } from './far-stations';
import { attachLagrangeModules } from './lagrange-modules';
import { attachLagrangeDress } from './lagrange-dress';
import { attachLagrangeWorks } from './lagrange-works';
import { roundRect, type P, type StationKit } from './station-kit';

const alloy = 0xd2ddeb,
  trimBlue = 0x456182,
  steel = 0x647b93,
  dark = 0x1e2c43,
  ice = 0x71edff,
  amber = 0xff9942,
  red = 0xff5448,
  green = 0x6aeda1,
  leaf = 0x229683,
  cells = 0x243f80;
const sides = [-1, 1];
const decks = { u: 1.6, v: 1.2 };

// Cross-sections of a hull on the slip, bow first: station, half beam,
// half depth. The stern keeps its two drive bells.
const frames = [
  [340, 3, 2.5],
  [352, 13, 7],
  [372, 24, 11.5],
  [400, 31, 14.5],
  [440, 35, 16.5],
  [490, 36, 17],
  [540, 34, 16.5],
  [575, 30, 15],
  [592, 26, 13],
];
function section(y: number) {
  const i = Math.max(1, frames.findIndex((f) => f[0] >= y));
  const [a, b] = [frames[i - 1], frames[i]];
  const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])));
  return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

// The first 150 grid units are reserved for the common capture boom. Industrial
// add-ons run away from the visitor along the local +Y service spine.
export function attachModules(port: Port, ring: number, k: StationKit, reserveSlip?: Berth) {
  const accent = port.color;
  const fine = k.detail >= 1;
  attachLagrangeModules(port, k);
  attachLagrangeWorks(port, k);
  attachLagrangeDress(port, k);
  attachFarModules(port, k);
  if (hasModule(port, 'wards')) {
    // Six isolation wards hang from a ring main, each a windowed pressure
    // vessel with its own capsule port and a lifeboat alongside.
    k.hoop(116, 288, 6, steel);
    k.hoop(116, 280.6, 1.2, ice, 1.4, 5);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        x = Math.cos(a),
        z = Math.sin(a);
      k.tube([x * 27, 288, z * 27], [x * 98, 288, z * 98], 6.5, trimBlue, { sides: k.seg(12) });
      k.tube([x * 27, 334, z * 27], [x * 99, 297, z * 99], 1.4, steel, { sides: 5 });
      k.capsule([x * 119, 291, z * 119], 'y', 23, 138, alloy, { head: 0.72, cells: decks });
      for (const y of [236, 262, 316, 346]) k.collar([x * 119, y, z * 119], 'y', 23, 3.6, 1.5, y === 236 ? accent : steel);
      k.lathe(
        [x * 119, 0, z * 119],
        'y',
        [
          [0, 216.4, ice, 1.3],
          [11, 216.4],
          [12, 218, dark, 0],
          [17.5, 220],
          [18.5, 225],
        ],
        dark,
      );
      // White life signs on red, with guide lights facing the landing field.
      k.box(x * 142.4, 291, z * 142.4, 2, 44, 30, accent, a);
      k.box(x * 143.7, 291, z * 143.7, 1.4, 24, 6, alloy, a, 0.65);
      k.box(x * 143.7, 291, z * 143.7, 1.4, 6, 24, alloy, a, 0.65);
      k.ball(x * 119, 361, z * 119, 4, red, 1.9);
      const b = a + Math.PI / 6,
        boat: P = [Math.cos(b) * 116, 273, Math.sin(b) * 116];
      k.tube([boat[0], 282, boat[2]], [boat[0], 277, boat[2]], 2.6, steel, { sides: 8 });
      k.capsule(boat, [Math.cos(b), 0, Math.sin(b)], 4.6, 22, i % 2 ? alloy : accent, { head: 1.3, steps: k.seg(12) });
    }
    k.lathe(
      [0, 0, 0],
      'y',
      [
        [29, 296, steel, 0],
        [29, 306],
        [29, 318, steel, -1],
        [29, 384, steel, 0],
        [29, 388],
        [25.5, 395],
        [17, 400],
        [7, 402.5],
        [5, 404],
      ],
      steel,
      { cells: decks },
    );
    for (const y of [329, 352, 375]) k.collar([0, y, 0], 'y', 29, 3, 2, accent, 1);
    k.tube([0, 403, 0], [0, 428, 0], 3.2, alloy, { sides: 8, r2: 1.6 });
    k.ball(0, 430, 0, 5, red, 2);
  }
  if (hasModule(port, 'gantry')) {
    // Elevated freight spine: a pressurised core inside a lattice, portal
    // cranes on twin rails and lit loading docks.
    k.truss([0, 282, 0], [0, 590, 0], 25, steel, { bays: 12 });
    k.tube([0, 280, 0], [0, 590, 0], 8, alloy, { sides: k.seg(14) });
    k.ball(0, 590, 0, 8, alloy, 0, 0.6);
    for (const y of [330, 478]) k.collar([0, y, 0], 'y', 8, 5, 1.6, accent);
    for (const y of [401, 551]) {
      k.truss([-145, y, 0], [145, y, 0], 17, trimBlue, { bays: 14 });
      k.tube([-145, y, 0], [145, y, 0], 3.4, alloy, { sides: 8 });
      for (const s of sides) {
        k.pod(s * 156, y, 0, 22, 32, 142, alloy, { along: 'z', round: 0.5 });
        for (const z of [-65, 65]) k.pod(s * 156, y, z, 25, 34, 16, dark, { round: 0.4 });
      }
    }
    for (const s of sides)
      for (const z of [-65, 65]) {
        k.box(s * 156, 483, z, 4, 214, 11, accent);
        for (const lip of [-5, 5]) k.box(s * 156, 483, z + lip, 10, 214, 1.6, accent);
        k.box(s * 156, 483, z * 1.105, 4, 213, 1.4, ice, 0, 1.2);
      }
    const palette = [steel, alloy, accent, amber, trimBlue];
    for (const s of sides) {
      const y = 476 + 23 * s;
      k.truss([s * 33, y, 66], [s * 163, y, 66], 11, amber, { bays: 10 });
      k.pod(s * 84, y, 60, 18, 16, 13, steel, { round: 0.5 });
      for (const e of sides) k.tube([s * 84 + e * 5, y, 54], [s * 84 + e * 5, y, 27], 0.5, alloy, { sides: 4 });
      k.pod(s * 84, y, 26, 16, 10, 3, ice, { round: 0.5, glow: 1.2 });
      for (let j = 0; j < 3; j++) {
        // Each block is a stack of standard boxes on a lit pallet.
        const at = y + 26 * (j - 1);
        k.box(s * 85, at, -24.2, 60, 25, 1.6, dark);
        for (let u = 0; u < 4; u++)
          for (let w = 0; w < 3; w++)
            for (const v of sides) {
              if ((u + w + j) % 7 === 5 && w === 2) continue;
              k.box(
                s * (85 + (u - 1.5) * 14.6),
                at + v * 5.9,
                -15.6 + w * 15.4,
                13.6,
                10.8,
                14.4,
                palette[(u * 3 + w + j * 2 + (v + 1) + (s + 1)) % 5],
              );
            }
        k.box(s * 85, at, 24, 43, 3, 1.4, ice, 0, 0.9);
      }
    }
  }
  if (hasModule(port, 'slips')) {
    k.truss([-220, 318, 0], [220, 318, 0], 25, steel, { bays: 16 });
    k.tube([-223, 318, 0], [223, 318, 0], 6.5, amber, { sides: k.seg(12), caps: true });
    for (const s of sides) {
      const x = s * 124;
      // Open construction bays: four lattice longerons, seven ring frames
      // and two travelling cranes over hulls at different stages of assembly.
      for (const edge of sides) {
        k.truss([x + edge * 66, 289, -43], [x + edge * 66, 635, -43], 13, dark, { bays: 14 });
        k.box(x + edge * 66, 462, -35, 4, 346, 2.4, amber);
        k.truss([x + edge * 66, 294, 64], [x + edge * 66, 630, 64], 8, alloy, { bays: 16 });
        k.box(x + edge * 66, 462, 69.2, 2.4, 336, 1.2, ice, 0, 1.3);
      }
      for (let j = 0; j < 7; j++) {
        const y = 315 + j * 52;
        k.rail(roundRect(x, y, 9, 66, 58, 17, k.seg(4, 2)), [0, 1, 0], 7, 9, j % 3 ? trimBlue : steel, { closed: true });
        for (const a of sides) {
          k.pod(x + a * 66, y, 44, 13, 15, 17, amber, { round: 0.5 });
          k.box(x + a * 62.1, y, 4, 1.2, 5, 46, ice, 0, 1.35);
          k.tube([x + a * 63, y, -22], [x + a * 30, y, -47], 2.2, alloy, { sides: 6 });
          k.ball(x + a * 66, y, 70.6, 2.6, red, 1.7);
        }
        if (j === 1 || j === 5) {
          k.truss([x - 75, y, 76], [x + 75, y, 76], 9, amber, { bays: 12 });
          k.pod(x + 21 * s, y, 70, 30, 22, 13, dark, { round: 0.5 });
          for (const e of sides) k.tube([x + 21 * s + e * 4, y, 64], [x + 21 * s + e * 4, y, 43], 0.6, alloy, { sides: 4 });
          k.pod(x + 21 * s, y, 40.4, 16, 9, 5, ice, { round: 0.6, glow: 1.5 });
        }
      }
      if (reserveSlip === (s < 0 ? 'slip-1' : 'slip-2')) continue;
      // A hull on the ways: every frame is set, with the plating closed up
      // from the stern as far as the yard has reached.
      const plated = s < 0 ? 418 : 540;
      const hull = (y: number, grow = 0): P[] => {
        const [w, h] = section(y);
        const n = k.seg(20, 10);
        return Array.from({ length: n }, (_, i): P => {
          const t = (TAU * i) / n;
          const c = Math.cos(t),
            q = Math.sin(t);
          // A flatter keel than deck gives the section a ship's shoulder.
          return [x + (w + grow) * Math.sign(c) * Math.abs(c) ** 0.8, y, 2 + (h + grow) * (q < 0 ? 0.85 : 1) * q];
        });
      };
      k.pod(x, 470, -14.5, 7, 250, 5, dark, { round: 0.6 });
      for (let y = 346; y < plated; y += fine ? 9 : 18) k.pipe(hull(y), 0.9, y % 2 ? steel : accent, { sides: 3, closed: true });
      const skin: P[][] = [];
      for (let y = plated; y <= 592; y += 8.7) skin.push(hull(Math.min(y, 592), 0.5));
      for (let j = 1; j < skin.length; j++)
        k.patch([skin[j - 1], skin[j]], [alloy, trimBlue, alloy, steel][j % 4], 0, true);
      k.fan(skin.at(-1)!, dark);
      for (const [yy, tone] of [
        [plated, accent],
        [560, accent],
      ])
        k.pipe(hull(yy, 1.1), 0.9, tone, { sides: 4, closed: true });
      k.pod(x, 560, 19, 22, 40, 7, steel, { round: 0.6 });
      k.pod(x, 551, 23.4, 14, 16, 3, dark, { round: 0.6 });
      k.box(x, 543.5, 23.4, 11, 0.6, 1.6, ice, 0, 1.6);
      for (const a of sides) {
        k.lathe(
          [x + 12 * a, 0, 2],
          'y',
          [
            [5.5, 588, steel, 0],
            [6.4, 594],
            [9, 603],
            [11.4, 613],
            [10.6, 613, ice, 1.3],
            [7, 600],
            [0, 598],
          ],
          steel,
          { crease: 1.2 },
        );
        for (const y of [380, 460, 540])
          k.tube([x + a * 61, y + 6, 20], [x + a * (section(y)[0] + 1), y, 8], 0.6, amber, { sides: 4 });
      }
    }
  }
  if (hasModule(port, 'cradle')) {
    // An open tubular cradle with induction rings and hydraulic clamps on a
    // keel that also carries the service mains.
    k.pod(0, 424, -92, 52, 466, 20, dark, { round: 0.6, bevel: 4 });
    for (const a of sides) k.tube([a * 16, 196, -80.5], [a * 16, 652, -80.5], 3, a > 0 ? amber : alloy, { sides: 8 });
    k.pod(0, 220, -45, 34, 27, 106, alloy, { along: 'z', round: 0.6 });
    for (let i = 0; i < 5; i++) {
      const y = 302 + i * 80;
      k.lathe(
        [0, y, 0],
        'y',
        [
          [84, -6],
          [86, -8],
          [96, -8],
          [98, -6],
          [98, 6],
          [96, 8],
          [86, 8],
          [84, 6],
        ],
        steel,
        { closed: true },
      );
      k.hoop(82.8, y, 1.2, ice, 1.8, 5);
      for (let j = 0; j < 8; j++) {
        const a = (Math.PI * j) / 4,
          c = Math.cos(a),
          q = Math.sin(a);
        k.pod(93 * c, y, 93 * q, 30, 21, 24, j % 2 ? accent : alloy, { angle: a, round: 0.45 });
        k.tube([79 * c, y, 79 * q], [67 * c, y, 67 * q], 3.2, steel, { sides: 8 });
        k.pod(65.4 * c, y, 65.4 * q, 5, 15, 17, amber, { angle: a, round: 0.5 });
      }
    }
    for (const a of sides) {
      k.pod(a * 104, 469, 0, 18, 395, 28, trimBlue, { round: 0.5, bevel: 3 });
      k.box(a * 114.2, 469, 0, 2.4, 380, 7, amber);
      for (const z of [-62, 62]) k.truss([a * 70, 265, z], [a * 70, 673, z], 9, alloy, { bays: 20 });
      for (let j = 0; j < 7; j++) {
        const y = 302 + j * 53;
        k.tube([a * 112, y, 0], [a * 191, y, 0], 1.2, alloy, { sides: 5 });
        k.box(a * 152, y, 0, 78, 37, 1.2, cells);
        k.box(a * 152, y, 0, 80, 39, 0.5, steel);
        k.box(a * 152, y, 1, 80, 1.6, 0.8, ice, 0, 0.7);
      }
    }
  }
  if (hasModule(port, 'tanks')) {
    // Six cryogenic vessels on manifold arms, strapped and plumbed, with
    // pressurant spheres between them.
    for (const a of sides)
      for (const z of [-57, 0, 57]) {
        const x = a * (z === 0 ? 98 : 67);
        const r = Math.hypot(x, z),
          out: P = [x / r, 0, z / r];
        k.tube([out[0] * 30, 220, out[2] * 30], [x, 220, z], 5.5, trimBlue, { sides: k.seg(10) });
        k.capsule([x, 222, z], 'y', 24, 150, alloy, { head: 0.78 });
        for (const y of [170, 213, 262, 280]) k.collar([x, y, z], 'y', 24, 4.2, 1.3, y === 213 ? accent : steel);
        k.lathe(
          [x, 0, z],
          'y',
          [
            [0, 143.6, accent, 0.53],
            [9, 143.6],
            [10, 145, dark, 0],
            [14, 147],
            [15, 152],
          ],
          dark,
        );
        const px = x + out[0] * 26.4,
          pz = z + out[2] * 26.4;
        k.pipe(
          [
            [x + out[0] * 12, 296.5, z + out[2] * 12],
            [px - out[0] * 3, 290, pz - out[2] * 3],
            [px, 281, pz],
            [px, 172, pz],
            [px - out[0] * 4, 160, pz - out[2] * 4],
          ],
          1.5,
          steel,
          { sides: 6 },
        );
      }
    for (const deg of [20, 160, 200, 340, 90, 270]) {
      const t = (deg * Math.PI) / 180,
        bottle: P = [52 * Math.cos(t), 186, 52 * Math.sin(t)];
      k.ball(bottle[0], bottle[1], bottle[2], 9, deg % 180 === 90 ? accent : alloy);
      k.tube(bottle, [bottle[0] * 0.6, 197, bottle[2] * 0.6], 1.3, steel, { sides: 5 });
    }
  }
  if (hasModule(port, 'containers')) {
    const palette = [steel, alloy, accent, amber, trimBlue];
    for (const s of sides) {
      k.pod(s * 76, 287, 0, 148, 174, 12, dark, { along: 'z', round: 0.12 });
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++)
          for (const a of sides) {
            const x = s * (62 + 32 * j),
              y = 221 + i * 35,
              z = a * 26;
            const pick = (i + j * (a + 2)) % 5;
            if ((i * 3 + j + a + s) % 6 === 0) {
              // A pair of bulk tanks takes this cell of the rack.
              for (const e of sides) {
                k.capsule([x, y + e * 8, z], 'z', 7.4, 35, e > 0 ? alloy : palette[pick], { head: 0.7, steps: k.seg(12) });
                k.collar([x, y + e * 8, z], 'z', 7.4, 2, 0.7, dark);
              }
            } else if (fine) {
              for (const u of sides)
                for (const v of sides)
                  for (const w of sides)
                    k.box(x + u * 7.3, y + v * 8, z + w * 9, 13.6, 15, 17, palette[(pick + (u + v * 2 + w * 3 + 6)) % 5]);
            } else k.box(x, y, z, 29, 32, 36, palette[pick]);
            for (const e of sides) k.tube([x + e * 14.6, y - 16, a * 45], [x + e * 14.6, y + 16, a * 45], 0.7, dark, { sides: 4 });
          }
      // Outboard crane way and the berth frame facing the approach.
      k.truss([s * 180, 168, 0], [s * 180, 432, 0], 12, amber, { bays: 16 });
      k.pod(s * 180, 300, 0, 16, 20, 20, dark, { round: 0.5 });
      for (const a of sides) {
        k.tube([s * 180, 199, 0], [s * 180, 199, a * 92], 2.8, amber, { sides: 8 });
        k.tube([s * 63, 199, a * 90], [s * 189, 199, a * 90], 2.2, alloy, { sides: 8, caps: true });
        k.ball(s * 180, 199, a * 91, 4, amber);
        k.box(s * 125, 196.6, a * 86.4, 41, 3, 1.4, ice, 0, 1.4);
      }
    }
  }
  if (hasModule(port, 'gardens')) {
    // Glazed farm cylinders on a common manifold, five to a side.
    for (const s of sides) {
      const z = ring + 27;
      k.tube([0, 259, s * 32], [0, 259, s * (z - 15)], 8, trimBlue, { sides: k.seg(12) });
      k.tube([-62, 259, s * z], [62, 259, s * z], 4.6, trimBlue, { sides: k.seg(10) });
      for (let j = -2; j <= 2; j++) {
        const x = j * 29;
        k.capsule([x, 257, s * z], 'y', 15.4, 88, steel, { head: 0.85 });
        k.lathe(
          [x, 0, s * z],
          'y',
          [
            [15.6, 227],
            [16.3, 229],
            [16.3, 285],
            [15.6, 287],
          ],
          leaf,
          { glow: 0.36 },
        );
        for (const y of [229, 243, 257, 271, 285]) k.collar([x, y, s * z], 'y', 16.3, 1, 0.7, alloy);
        const n = fine ? 10 : 5;
        for (let m = 0; m < n; m++) {
          const t = (TAU * m) / n;
          k.tube([x + 16.7 * Math.cos(t), 229, s * z + 16.7 * Math.sin(t)], [x + 16.7 * Math.cos(t), 285, s * z + 16.7 * Math.sin(t)], 0.4, alloy, { sides: 3 });
        }
        k.lathe(
          [x, 0, s * z],
          'y',
          [
            [0, 212.6, green, 0.72],
            [8, 212.6],
            [9, 213.6, steel, 0],
            [11, 215.5],
          ],
          steel,
        );
      }
    }
  }
  if (hasModule(port, 'array')) {
    // A one-piece reflector with ringed panels, back ribs and stiffeners,
    // a tripod feed and two auxiliary dishes on the service side.
    const sag = (r: number) => 310 + 0.42 * ((r - 15) / 11) ** 2;
    const face: number[][] = [],
      back: number[][] = [];
    const rings = 11,
      per = fine ? 3 : 2;
    for (let i = 0; i <= rings * per; i++) {
      const r = 12 + (114 * i) / (rings * per);
      const ringed = i % per === 0 ? [Math.floor(i / per) % 3 === 0 ? dark : trimBlue, 0] : [];
      face.push([r, sag(r), ...ringed]);
      back.unshift([r, sag(r) - 3.2]);
    }
    k.lathe([0, 0, 0], 'y', face, trimBlue, { crease: 4 });
    k.lathe([0, 0, 0], 'y', [[126, sag(126)], [128.6, sag(126) + 0.6], [128.6, sag(126) - 3], ...back], alloy, { crease: 1.2 });
    k.hoop(127.4, sag(126) + 1.2, 1.5, accent, 1, 6);
    for (const r of [44, 82, 112]) k.hoop(r, sag(r) - 5.4, 2.2, steel, 0, 6);
    for (let j = 0; j < 16; j++) {
      const a = (TAU * j) / 16,
        c = Math.cos(a),
        q = Math.sin(a);
      k.pipe(
        [20, 46, 72, 98, 124].map((r): P => [r * c, sag(r) - (r > 110 ? 4.4 : 7), r * q]),
        j % 2 ? 1.5 : 2.3,
        alloy,
        { sides: 4 },
      );
    }
    k.lathe(
      [0, 0, 0],
      'y',
      [
        [17, 298, alloy, 0],
        [23, 303],
        [23, 308],
        [15, 311.5],
        [3.4, 313, alloy, 0],
        [3.4, 440],
        [8.4, 443, amber, 0],
        [11.4, 448],
        [11.4, 462],
        [6, 466],
        [0, 466],
      ],
      alloy,
    );
    for (let j = 0; j < 3; j++) {
      const a = (TAU * j) / 3 + 0.5;
      k.tube([96 * Math.cos(a), sag(96), 96 * Math.sin(a)], [9 * Math.cos(a), 452, 9 * Math.sin(a)], 1.5, alloy, { sides: 5 });
    }
    k.dish([0, 474, 0], [0, -1, 0], 15, 3.4, alloy, steel);
    k.ball(0, 469.6, 0, 3.6, ice, 1.8);
    for (const s of sides) {
      const at: P = [s * 62, 296, -34];
      k.tube([s * 20, 306, -11], at, 1.6, steel, { sides: 6 });
      k.dish(at, [s * 0.5, -0.8, -0.33], 17, 4.6, alloy, trimBlue);
      k.ball(at[0] + s * 4.4, 289, at[2] - 3, 1.6, amber, 1.6);
    }
  }
}
