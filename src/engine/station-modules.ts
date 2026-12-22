import type { Berth } from '../lib/flight/ship-docking';
import type { Port } from './ship-ports';
import { hasModule } from './facilities';

type Tools = {
  box: (
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    tone: number,
    angle?: number,
    glow?: number,
  ) => void;
  barrel: (x: number, y: number, z: number, r: number, d: number, tone: number, glow?: number) => void;
  hoop: (r: number, y: number, t: number, tone: number, glow?: number) => void;
};

const alloy = 0xd2ddeb,
  trimBlue = 0x456182,
  steel = 0x647b93,
  dark = 0x1e2c43,
  ice = 0x71edff,
  amber = 0xff9942,
  red = 0xff5448,
  green = 0x6aeda1;
const sides = [-1, 1];

// The first 150 grid units are reserved for the common capture boom. Industrial
// add-ons run away from the visitor along the local +Y service spine.
export function attachModules(port: Port, ring: number, { box, barrel, hoop }: Tools, reserveSlip?: Berth) {
  const accent = port.color;
  if (hasModule(port, 'wards')) {
    // Radial isolation wards with a clear approach to each rescue capsule.
    hoop(116, 288, 6, steel);
    hoop(116, 282, 1.8, ice, 1.4);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3,
        x = Math.cos(a),
        z = Math.sin(a);
      box(x * 80, 288, z * 80, 120, 14, 20, trimBlue, a);
      barrel(x * 119, 291, z * 119, 23, 130, alloy);
      for (const y of [236, 262, 316, 346]) barrel(x * 119, y, z * 119, 24, 7, y === 236 ? accent : steel);
      barrel(x * 119, 224, z * 119, 18, 6, dark);
      barrel(x * 119, 219, z * 119, 12, 5, ice, 1.3);
      box(x * 142, 291, z * 142, 3, 44, 32, accent, a);
      // White life signs on red, with guide lights facing the landing field.
      box(x * 144, 291, z * 144, 2, 24, 6, alloy, a, 0.65);
      box(x * 144, 291, z * 144, 2, 6, 24, alloy, a, 0.65);
      barrel(x * 119, 358, z * 119, 8, 7, red, 1.9);
    }
    barrel(0, 346, 0, 29, 100, steel);
    for (const y of [329, 352, 375]) hoop(31, y, 3, accent, 1);
    barrel(0, 410, 0, 5, 35, alloy);
    barrel(0, 430, 0, 6, 8, red, 2);
  }
  if (hasModule(port, 'gantry')) {
    // Elevated freight spine with twin moving-crane rails and lit loading docks.
    box(0, 435, 0, 30, 310, 24, steel);
    for (const y of [401, 551]) {
      box(0, y, 0, 338, 18, 18, trimBlue);
      for (const s of sides) {
        box(s * 156, y, 0, 22, 32, 142, alloy);
        for (const z of [-65, 65]) {
          box(s * 156, 483, z, 11, 214, 11, accent);
          box(s * 156, 483, z * 1.1, 5, 213, 3, ice, 0, 1.2);
          box(s * 156, y, z, 24, 32, 16, dark);
        }
      }
    }
    for (const s of sides) {
      const y = 476 + 23 * s;
      box(s * 98, y, 66, 130, 26, 12, amber);
      box(s * 84, y, 46, 16, 10, 42, steel);
      for (let j = 0; j < 3; j++) {
        box(s * 85, y + 26 * (j - 1), 0, 58, 24, 46, j === 1 ? accent : alloy);
        box(s * 85, y + 26 * (j - 1), 24, 43, 5, 3, dark);
      }
    }
  }
  if (hasModule(port, 'slips')) {
    box(0, 318, 0, 440, 29, 25, steel);
    box(0, 318, 0, 446, 19, 12, amber);
    for (const s of sides) {
      const x = s * 124;
      // Open construction bays with separate bulkheads, overhead cranes and
      // hulls at two different stages of assembly.
      for (const edge of sides) {
        box(x + edge * 66, 462, -43, 12, 346, 15, dark);
        box(x + edge * 66, 462, -33, 6, 348, 6, amber);
        box(x + edge * 66, 462, 64, 7, 336, 9, alloy);
        box(x + edge * 66, 462, 70, 3, 336, 2, ice, 0, 1.3);
      }
      for (let j = 0; j < 7; j++) {
        const y = 315 + j * 52;
        box(x, y, -44, 145, 10, 12, steel);
        for (const a of sides) {
          box(x + a * 66, y, 9, 10, 13, 116, trimBlue);
          box(x + a * 66, y, 51, 13, 16, 19, amber);
          box(x + a * 62, y, 9, 3, 16, 48, ice, 0, 1.35);
          box(x + a * 48, y, -33, 52, 9, 10, alloy, a * -0.43);
          box(x + a * 66, y, 74, 5, 6, 6, red, 0, 1.7);
        }
        if (j === 1 || j === 5) {
          box(x, y, 76, 151, 16, 10, amber);
          box(x + 21 * s, y, 69, 34, 26, 17, dark);
          box(x + 21 * s, y, 52, 4, 4, 25, alloy);
          box(x + 21 * s, y, 40, 16, 9, 5, ice, 0, 1.53);
        }
      }
      if (reserveSlip === (s < 0 ? 'slip-1' : 'slip-2')) continue;
      box(x, 471, 0, 34, 272, 23, dark);
      for (let j = 0; j < (s < 0 ? 8 : 4); j++) {
        const y = 355 + j * 30;
        const w = j === 0 ? 37 : j === 1 ? 52 : 72;
        box(x, y, 0, w, 27, 42, j % 3 === 0 ? trimBlue : alloy);
        box(x, y, 23, w * 0.64, 23, 9, j % 2 === 0 ? steel : accent);
        for (const a of sides) box(x + a * w * 0.49, y, 4, 4, 18, 3, ice, 0, 1.6);
      }
      for (const a of sides) {
        barrel(x + 13 * a, 597, 0, 12, 31, steel);
        barrel(x + 13 * a, 615, 0, 9, 6, ice, 1.3);
      }
    }
  }
  if (hasModule(port, 'cradle')) {
    // A wide open tubular cradle with induction rings and segmented clamps.
    box(0, 424, -90, 57, 466, 26, dark);
    box(0, 220, -45, 37, 29, 106, alloy);
    for (let i = 0; i < 5; i++) {
      const y = 302 + i * 80;
      hoop(91, y, 8, steel);
      hoop(82, y, 2, ice, 1.8);
      for (let j = 0; j < 8; j++) {
        const a = (Math.PI * j) / 4;
        box(91 * Math.cos(a), y, 91 * Math.sin(a), 36, 23, 28, j % 2 ? accent : alloy, a);
        box(69 * Math.cos(a), y, 69 * Math.sin(a), 12, 16, 16, amber, a);
      }
    }
    for (const a of sides) {
      box(a * 104, 469, 0, 18, 395, 28, trimBlue);
      box(a * 115, 469, 0, 7, 396, 9, amber);
      for (const z of [-62, 62]) box(a * 70, 469, z, 9, 408, 9, alloy);
      for (let j = 0; j < 7; j++) {
        const y = 302 + j * 53;
        box(a * 151, y, 0, 81, 39, 6, 0x243f80);
        box(a * 151, y, 4, 82, 2, 2, ice, 0, 0.7);
      }
    }
  }
  if (hasModule(port, 'tanks')) {
    for (const a of sides)
      for (const z of [-57, 0, 57]) {
        const x = a * (z === 0 ? 98 : 67);
        box(x / 2, 220, z / 2, Math.hypot(x, z), 18, 14, trimBlue, Math.atan2(z, x));
        barrel(x, 227, z, 24, 142, alloy);
        for (const y of [162, 213, 268, 292]) barrel(x, y, z, 25, 9, y === 213 ? accent : steel);
        barrel(x, 152, z, 20, 7, dark);
        barrel(x, 147, z, 15, 4, accent, 0.53);
      }
  }
  if (hasModule(port, 'containers')) {
    for (const s of sides) {
      box(s * 76, 287, 0, 148, 174, 16, dark);
      for (let i = 0; i < 5; i++)
        for (let j = 0; j < 4; j++)
          for (const a of sides) {
            const x = s * (62 + 32 * j),
              y = 221 + i * 35;
            box(x, y, a * 26, 29, 32, 36, [steel, alloy, accent, amber, trimBlue][(i + j * (a + 2)) % 5]);
            for (const k of sides) box(x + 10 * k, y, a * 45, 2, 31, 2, dark);
          }
      box(s * 180, 300, 0, 12, 264, 16, amber);
      for (const a of sides) {
        box(s * 180, 199, a * 42, 9, 9, 101, amber);
        box(s * 126, 199, a * 90, 127, 11, 8, alloy);
        box(s * 125, 198, a * 84, 41, 12, 4, ice, 0, 1.4);
      }
    }
  }
  if (hasModule(port, 'gardens')) {
    for (const s of sides) {
      const z = ring + 27;
      box(0, 259, s * z * 0.5, 19, 23, z, trimBlue);
      for (let j = -2; j <= 2; j++) {
        const x = j * 29;
        barrel(x, 257, s * z, 15, 84, steel);
        barrel(x, 255, s * z, 16, 58, 0x229683, 0.36);
        for (const y of [225, 239, 255, 271, 285]) barrel(x, y, s * z, 16.3, 2, alloy);
        barrel(x, 214, s * z, 12, 3, green, 0.72);
      }
    }
  }
  if (hasModule(port, 'array')) {
    // Dished antenna backed by concentric conductive hoops.
    for (let j = 0; j < 11; j++) hoop(15 + j * 11, 310 + j * j * 0.42, 5.9, j % 3 === 0 ? dark : trimBlue);
    hoop(129, 354, 3, accent, 1);
    barrel(0, 392, 0, 5, 132, alloy);
    barrel(0, 455, 0, 12, 28, amber);
    barrel(0, 471, 0, 7, 7, ice, 1.8);
    for (let j = 0; j < 8; j++) {
      const a = (j * Math.PI) / 4;
      for (let k = 0; k < 4; k++) {
        const r = 31 + k * 27;
        box(r * Math.cos(a), 312 + k * k * 4, r * Math.sin(a), 31, 7, 5, alloy, a);
      }
    }
  }
}
