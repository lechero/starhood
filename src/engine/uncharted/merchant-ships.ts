import type { Vec3 } from '../../lib/astro/kepler';
import { amber, carbon, glass, ice, lamp, navy, pearl, pit, sides, silver, slate, steel, white } from '../classes/kit';
import { yard, type Yard } from './merchant-kit';
import type { MerchantId } from './merchant-plans';
import { tenders } from './merchant-tenders';

// Phobos. Banks of grow lights under two vaulted roofs. The dark starboard
// leaves feed their pumps and fold back against the beds for a yard visit.
function verdancy({ b, hull, box, rod, rail, bridge, fine, paint, trim }: Yard) {
  hull(pearl, [-148, 25, 14], [-90, 54, 23, -6], [105, 56, 19, -7], [160, 28, 15], [200, 5, 4, 9]);
  hull(paint, [-126, 12, 17], [-93, 14, 32], [85, 12, 24], [172, 16, 13, 5], [200, 4, 3, 11]);
  bridge(135, 0, 15);
  for (const s of sides) {
    const y = s * 39;
    hull(paint, [-118, 12, 12, 0, y], [-84, 31, 20, 0, y], [92, 31, 19, 0, y], [119, 11, 11, 0, y]);
    const arch = (x: number, r: number) =>
      Array.from({ length: fine ? 13 : 5 }, (_, i): Vec3 => {
        const a = (i * Math.PI) / (fine ? 12 : 4);
        return [x, y + r * Math.cos(a), 15 + r * Math.sin(a)];
      });
    const pane = (x: number) => [...arch(x, 27), [x, y - 27, 10] as Vec3, [x, y + 27, 10] as Vec3];
    b.shell([pane(-88), pane(90)], (_, i) => (i % 3 === 0 ? 0x4aac86 : 0x186c63), { glow: 0.17 });
    for (const x of [-88, 90]) rod([x - 3, y, 15], [x + 3, y, 15], 27, pearl, 27, 0, 16);
    hull(navy, [-117, 31, 2, 1, s * 86], [-76, 34, 2, 0, s * 92], [64, 14, 2, -2, s * 79]);
    if (!fine) continue;
    for (let i = 0; i < 8; i++) {
      const x = -86 + i * 25;
      b.shell([arch(x - 1.6, 28), arch(x + 1.6, 28)], i % 3 === 0 ? trim : white, { open: true });
      if (i === 7) continue;
      for (let j = 1; j < 12; j++) {
        const a = (j * Math.PI) / 12;
        const beam = (v: number): Vec3 => [v, y + 27 * Math.cos(a), 15 + 27 * Math.sin(a)];
        rod(beam(x + 2), beam(x + 23), j === 6 ? 1.8 : 0.85, j % 3 === 0 ? silver : trim, 1, j % 3 === 0 ? 0 : 0.58, 4);
      }
    }
    for (let i = 0; i < 9; i++) {
      const x = -109 + i * 19;
      rod([x, s * 68, 3], [x, s * (i < 2 ? 115 : 124 - (i - 2) * 4.6), 2 - i * 0.23], 1.3, silver);
    }
    rail(-83, 86, s * 69, 6, 14, 12);
    rod([-96, s * 11, 24], [97, s * 11, 19], 3, trim);
    for (let x = -70; x < 105; x += 25) box(x, s * 6, 27 - x * 0.045, 16, 7, 3, slate);
  }
}

// Occator. A braced fan of ice teeth feeds the throat between the cold lockers.
function brinicle({ hull, box, rod, rail, bridge, fine, paint, trim }: Yard) {
  hull(steel, [-147, 55, 18], [-94, 72, 25], [44, 56, 17], [116, 33, 12, -10]);
  hull(white, [-139, 44, 17, 11], [-100, 38, 26, 12], [-37, 18, 16, 14], [80, 9, 6, 15]);
  bridge(-92, 0, 37, 29);
  for (const s of sides) {
    hull(
      paint,
      [25, 19, 16, 2, s * 42],
      [90, 16, 20, 0, s * 65],
      [163, 10, 9, -10, s * 102],
      [193, 6, 5, -11, s * 110],
    );
    rod([0, s * 46, 21], [150, s * 96, 1], 4, pearl);
    for (let i = 0; i < 4; i++) {
      const x = -101 + i * 34;
      box(x, s * 51, 11, 31, 44, 54, i % 2 ? pearl : paint);
      if (fine) {
        box(x, s * 51, 39, 24, 35, 3, slate);
        for (let j = -1; j < 2; j++) box(x + j * 7, s * 51, 41, 4, 29, 2, silver);
        box(x, s * 73, 12, 19, 3, 23, navy);
        box(x, s * 75, 15, 12, 2, 4, trim, 0.7);
      }
    }
    rail(-120, 33, s * 72, -13, 15, 10);
    if (fine)
      for (let i = 0; i < 6; i++)
        rod([35 + 19 * i, s * (48 + 7 * i), 15 - i * 1.6], [45 + 19 * i, s * (63 + i * 7), -15], 2.6, amber);
  }
  box(132, 0, -13, 24, 177, 20, paint);
  for (let i = -5; i <= 5; i++) {
    const y = i * 19;
    hull(
      i % 2 ? pearl : silver,
      [87, 6, 7, -9, y * 0.56],
      [141, 7, 6, -13, y * 0.88],
      [200 - Math.abs(i) * 2, 3, 2, -3, y * 1.08],
    );
    if (fine) {
      box(144, y * 0.88, -10, 8, 11, 6, trim, 0.65);
      rod(
        [98, y * 0.64, -10],
        [111 - i * 2, y * 0.64 + 4, 10 + Math.abs(i % 3) * 8],
        10,
        i % 2 ? ice : 0x569bdc,
        2,
        0.19,
        5,
      );
    }
  }
  if (fine) for (let i = 0; i < 3; i++) box(150 + i * 9, 0, -14, 3, 176 + i * 4, 4, steel);
}

// Ishtar. Broad swept fins carry paired air intakes, with sample flasks below.
function aureole({ hull, rod, ring, rail, bridge, fine, paint, trim }: Yard) {
  hull(pearl, [-155, 39, 16], [-68, 51, 17], [93, 28, 18], [166, 15, 8], [200, 2, 2, 1]);
  hull(paint, [-141, 19, 7, 14], [-29, 30, 18, 10], [83, 21, 15, 12], [197, 1, 1, 3]);
  bridge(79, 0, 23, 17);
  for (const s of sides) {
    hull(paint, [-173, 5, 5, 28, s * 130], [-107, 44, 8, 9, s * 87], [-23, 42, 12, 2, s * 56], [120, 6, 3, 0, s * 28]);
    hull(white, [-166, 3, 18, 37, s * 129], [-140, 5, 15, 30, s * 122], [-82, 9, 4, 10, s * 111]);
    const y = s * 52;
    rod([-101, y, 0], [79, y, 0], 14, white, 30, 0, 20);
    ring(80, y, 0, 31, 5, 9, paint);
    rod([80, y, 0], [83, y, 0], 27, pit, 27);
    if (!fine) continue;
    ring(84, y, 0, 26, 2, 2, trim, 'x', 0.9);
    ring(84, y, 0, 18, 2, 2, steel);
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      rod([86, y, 0], [84, y + 24 * Math.cos(a), 24 * Math.sin(a)], 1.2, silver);
    }
    rod([84, y, 0], [98, y, 0], 9, paint, 1);
    for (const x of [-69, -30, 30, 64]) ring(x, y, 0, 24 + x * 0.09, 3, 7, x === 64 ? trim : slate);
    for (const dy of [13, 33]) {
      rod([-82, s * dy, -17], [53, s * dy, -22], 10, steel, 10);
      rod([52, s * dy, -22], [61, s * dy, -22], 9, trim, 5);
    }
    rail(-98, 48, s * 19, 21, 10, 10);
    rod([-161, s * 131, 54], [-132, s * 122, 42], 2, trim, 2, 0.48);
    rod([-134, s * 121, 22], [-47, s * 78, 12], 3, pearl);
  }
}

// Mercury. A bowl of individually edged mirror petals feeds a ceramic hearth.
function annealer({ b, hull, box, rod, ring, rail, bridge, fine, paint, trim }: Yard) {
  hull(carbon, [-155, 41, 14], [-63, 32, 17], [98, 23, 12], [200, 5, 5]);
  hull(paint, [-145, 29, 9, 9], [-91, 39, 21, 5], [36, 19, 16], [142, 11, 12], [194, 6, 5]);
  bridge(-87, 0, 24);
  for (const s of sides) {
    hull(pearl, [-141, 18, 9, 0, s * 43], [-90, 16, 12, 0, s * 43], [-9, 9, 7, -4, s * 32], [112, 6, 5, 0, s * 13]);
    rail(-125, -48, s * 59, 0, 17, 7);
    if (fine) for (let i = 0; i < 9; i++) box(-134 + i * 10, s * 40, -9, 4, 44, 20, steel);
  }
  rod([54, 0, -16], [54, 0, 27], 24, slate, 36, 0, 24);
  ring(54, 0, 32, 37, 10, 14, pearl, 'z');
  rod([54, 0, 29], [54, 0, 35], 26, 0xff6821, 26, 0.95, 24);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const edge = (r: number, z: number, side: number): Vec3 => [
      54 + r * Math.cos(a + side * 0.238),
      r * Math.sin(a + side * 0.238),
      z,
    ];
    const section = (r: number, z: number) => [edge(r, z, -1), edge(r, z, 1), edge(r, z + 5, 1), edge(r, z + 5, -1)];
    b.loft([section(29, 9), section(72, 19), section(111, 42)], i % 2 ? 0xffc364 : 0xe98e36, paint);
    if (!fine) continue;
    for (const s of sides) {
      rod(edge(32, 14, s), edge(72, 24, s), 1.6, pearl);
      rod(edge(72, 24, s), edge(111, 47, s), 1.6, pearl);
    }
    for (const r of [55, 73, 91, 110]) {
      const z = 24 + (r - 72) * (r < 72 ? 0.25 : 0.59);
      rod(edge(r, z, -1), edge(r, z, 1), 1.3, r === 110 ? paint : lamp);
    }
    rod(edge(20, -5, 0), edge(96, 34, 0), 3, steel);
    if (i % 3 === 0) rod(edge(33, 34, 0), edge(6, 72, 0), 2.6, white);
  }
  if (fine) {
    ring(54, 0, 38, 25, 4, 8, trim, 'z', 1);
    rod([54, 0, 62], [54, 0, 76], 4, trim, 10, 0.88);
    rod([54, 0, 76], [54, 0, 82], 12, navy, 7);
    rod([54, 0, 82], [54, 0, 102], 2, white, 0.7);
  }
}

// Rheasilvia. Dressed blocks in the hold, undressed basalt in the milling jaw.
function talus({ hull, box, rod, rail, bridge, fine, paint, trim }: Yard) {
  hull(slate, [-154, 64, 15], [-112, 81, 27, -4], [105, 78, 25, -5], [180, 61, 17, -6], [200, 54, 8, -11]);
  hull(paint, [-133, 67, 13, 12], [-107, 73, 24, 14], [-82, 65, 21, 8]);
  bridge(-111, 0, 38, 35);
  for (const s of sides) {
    hull(paint, [-114, 14, 17, 4, s * 73], [136, 14, 22, 3, s * 73], [195, 9, 8, -3, s * 59]);
    rail(-103, 136, s * 86, 4, 28, 15);
    box(105, s * 52, 27, 86, 14, 41, pearl);
    rod([66, s * 51, 49], [152, s * 51, 49], 4, paint);
    for (const x of [83, 126]) {
      const y = s * 60;
      rod([x, y, 25], [x, y + 9 * s, 25], 17, slate, 16);
      if (fine) rod([x, y + 8 * s, 25], [x, y + 12 * s, 25], 10, trim, 10);
    }
    if (fine) for (let i = 0; i < 7; i++) box(-80 + i * 20, s * 67, 23, 12, 24, 13, carbon);
  }
  for (let i = 0; i < 4; i++)
    for (let j = -1; j <= 1; j++) {
      const x = -65 + i * 36,
        y = j * 38;
      box(x, y, 29, 33, 35, 31, (i + j) % 2 ? 0x908596 : 0x675e75);
      if (fine) {
        box(x + 3, y, 45, 5, 35, 2, silver);
        box(x - 8, y, 45, 7, 35, 2, trim);
      }
    }
  if (!fine) return;
  for (const x of [83, 126]) {
    rod([x, -50, 25], [x, 50, 25], 18, carbon);
    for (let i = -4; i <= 4; i++) rod([x, i * 10 - 3, 25], [x, i * 10 + 3, 25], 23, steel, 23, 0, 6);
  }
  for (let i = -2; i <= 2; i++) rod([105, i * 16, 33], [109, i * 16 - 3, 49 + (i % 2) * 6], 12, 0x645878, 6, 0, 5);
  for (let i = -4; i <= 4; i++) box(171, i * 12, 12, 36, 7, 7, i % 2 ? paint : navy);
}

// Psyche. A suspended conveyor through three superconducting split coils.
function lodestone({ hull, box, rod, ring, rail, bridge, fine, paint, trim }: Yard) {
  hull(navy, [-154, 39, 12], [-107, 58, 25], [-71, 28, 11], [138, 24, 12], [200, 11, 9]);
  hull(pearl, [-139, 38, 12, 10], [-109, 49, 22, 11], [-62, 30, 9, 7]);
  bridge(-109, 0, 30, 27);
  for (const x of [-42, 26, 94]) {
    ring(x, 0, 2, 77, 22, 31, paint);
    for (const s of sides) {
      box(x, s * 48, 0, 25, 50, 14, steel);
      if (!fine) continue;
      ring(x + s * 16, 0, 2, 76, 15, 3, pearl);
      ring(x + s * 17, 0, 2, 61, 5, 4, trim, 'x', 0.95);
    }
    if (fine)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8,
          y = 67 * Math.cos(a),
          z = 2 + 67 * Math.sin(a);
        rod([x - 20, y, z], [x + 20, y, z], i % 4 ? 5 : 10, i % 4 ? slate : white);
      }
  }
  for (const s of sides) {
    rod([-108, s * 45, 0], [107, s * 68, 0], 6, silver);
    hull(paint, [111, 12, 16, 0, s * 38], [165, 15, 22, 0, s * 26], [198, 9, 11, 0, s * 14]);
    rail(121, 175, s * 37, 0, 14, 5);
    if (fine) rod([-78, s * 19, 13], [156, s * 19, 15], 3, trim, 3, 0.77);
  }
  if (fine) for (let i = 0; i < 18; i++) box(-65 + i * 12, 0, 12, 9, 32, 6, i % 4 ? steel : trim);
}

// Pallas. An offset cockpit looks past the lens lockbox at a shear and saw.
function jackdaw({ hull, rod, ring, rail, bridge, fine, paint, trim }: Yard) {
  hull(paint, [-162, 32, 15], [-103, 54, 28], [-32, 57, 24], [46, 24, 13, 0, 17]);
  hull(pearl, [-123, 21, 13, 15, 27], [-53, 29, 22, 23, 30], [54, 19, 13, 10, 42], [80, 11, 6, 8, 43]);
  bridge(-12, 33, 29);
  rail(-108, 0, -51, 3, 20, 9);
  rod([-68, -30, 1], [29, -73, 6], 18, slate, 14);
  rod([24, -72, 6], [147, -36, 6], 13, pearl, 9);
  rod([-10, 42, 4], [131, 66, 8], 14, paint, 9);
  for (const s of sides) {
    hull(s === 1 ? pearl : paint, [96, 7, 8, 8, 63], [155, 10, 10, 7, 55 + s * 26], [200, 4, 4, 4, 49 + s * 9]);
  }
  rod([147, -36, 0], [147, -36, 8], 40, silver, 40, 0, 24);
  ring(147, -36, 8, 33, 13, 4, carbon, 'z');
  rod([147, -36, 8], [147, -36, 17], 17, paint, 11);
  if (!fine) return;
  for (let i = 0; i < 18; i++) {
    const a = (i * Math.PI) / 9;
    rod(
      [147 + 37 * Math.cos(a), -36 + 37 * Math.sin(a), 4],
      [147 + 47 * Math.cos(a + 0.13), -36 + 47 * Math.sin(a + 0.13), 4],
      6,
      white,
      1,
      0,
      4,
    );
  }
  ring(147, -36, 11, 22, 4, 3, trim, 'z', 0.72);
  for (const x of [-98, -62, -26]) {
    rod([x, -25, 17], [x, -25, 39], 18, steel, 15);
    ring(x, -25, 40, 15, 4, 5, pearl, 'z');
    rod([x, -25, 40], [x, -25, 45], 11, glass, 6, 0.68);
    ring(x, -25, 43, 10, 2, 2, trim, 'z', 0.8);
  }
  for (const [x, y] of [
    [24, -72],
    [105, 61],
  ]) {
    rod([x, y, -12], [x, y, 24], 17, paint);
    rod([x, y, 24], [x, y, 29], 10, trim, 8);
  }
  rod([25, -72, 20], [128, -42, 13], 3, trim);
  rod([38, 44, 17], [109, 61, 23], 4, amber);
}

const builders = { verdancy, brinicle, aureole, annealer, talus, lodestone, jackdaw, ...tenders } satisfies Record<
  MerchantId,
  (yard: Yard) => void
>;

export function merchantGeometry(id: MerchantId, symbol = false) {
  const kit = yard(id, symbol);
  builders[id](kit);
  return kit.b.geometry();
}
