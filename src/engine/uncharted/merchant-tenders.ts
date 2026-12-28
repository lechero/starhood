import { amber, carbon, green, ice, lamp, navy, pearl, red, sides, silver, slate, steel, white } from '../classes/kit';
import type { Yard } from './merchant-kit';

// Mars. An armoured crosshead takes the force of the two opposed clamp jaws.
function riveter({ hull, box, rod, rail, bridge, fine, paint, trim }: Yard) {
  hull(paint, [-160, 49, 14], [-111, 77, 32], [-7, 67, 26], [46, 27, 17]);
  hull(pearl, [-140, 24, 16, 15], [-38, 29, 25, 22], [22, 20, 19, 12]);
  bridge(-54, 0, 45, 25);
  box(17, 0, 4, 43, 173, 39, steel);
  for (const s of sides) {
    const y = s * 68;
    hull(
      paint,
      [-103, 11, 15, 0, y],
      [-18, 23, 26, 0, y],
      [76, 15, 21, 0, y],
      [162, 18, 24, 0, y],
      [196, 12, 16, 0, s * 51],
    );
    hull(trim, [139, 8, 18, 0, s * 55], [166, 16, 26, 0, s * 43], [200, 14, 20, 0, s * 35]);
    rod([38, y, -27], [38, y, 28], 19, navy);
    rod([43, s * 46, 7], [155, s * 51, 7], 8, pearl);
    rail(-96, 12, s * 85, 7, 23, 7);
    if (!fine) continue;
    rod([38, y, 27], [38, y, 32], 16, trim, 12);
    rod([38, y, 32], [38, y, 35], 7, steel);
    rod([47, y, 18], [160, y, 23], 5, slate);
    rod([54, s * 82, 10], [160, s * 84, 14], 4, silver);
    rod([46, s * 46, 7], [103, s * 48, 7], 11, carbon);
    // Hazard stripes follow the sloping top face of each jaw.
    for (let i = 0; i < 5; i++) {
      const x = 165 + i * 6;
      hull(carbon, [x - 3, 2, 0.8, 27 - i, s * (48 - i)], [x + 3, 2, 0.8, 26 - i, s * (34 - i)]);
      box(166 + i * 7, s * (27 - i * 2), 0, 4, 7, 29, slate);
      box(166 + i * 7, s * (23 - i * 2), 8, 3, 2, 6, amber, 1);
    }
    for (let j = 0; j < 4; j++) {
      const x = -95 + 23 * j;
      box(x, s * 43, 30, 17, 26, 9, pearl);
      box(x, s * 43, 35, 11, 18, 2, slate);
      for (const dy of [-5, 0, 5]) box(x, s * 43 + dy, 36, 10, 2, 1, silver);
    }
    rod([-123, s * 26, 24], [13, s * 35, 27], 3, trim);
  }
}

// Ceres. Insulated headers feed three pairs of spherical cryostats.
function thawline({ hull, box, rod, ring, capsule, rail, bridge, fine, paint, trim }: Yard) {
  hull(steel, [-145, 44, 12], [-103, 23, 21], [128, 23, 21], [191, 34, 11], [200, 21, 8]);
  hull(paint, [-139, 21, 16, 8], [-95, 14, 16, 19], [122, 14, 15, 19], [189, 26, 11, 8]);
  bridge(148, 0, 22, 25);
  for (const s of sides) {
    const y = s * 46;
    rod([-103, y, -16], [126, y, -16], 10, slate);
    for (const x of [-76, 0, 76]) {
      capsule(x, y, 7, 36, 36, white);
      ring(x, y, 7, 38, 5, 13, paint);
      if (!fine) continue;
      for (const dir of sides) ring(x + dir * 16, y, 7, 34, 4, 3, silver);
      rod([x, y, 41], [x, y, 48], 10, navy, 8);
      rod([x, y, 47], [x, y, 50], 7, ice, 7, 0.85);
      rod([x, y, 46], [x, s * 14, 40], 3, trim);
      box(x, s * 84, 6, 9, 4, 21, navy);
      box(x, s * 86, 9, 5, 2, 11, ice, 0.87);
    }
    rail(121, 179, s * 30, 0, 16, 5);
    if (!fine) continue;
    rod([-131, s * 14, 15], [-103, s * 14, 40], 4, trim);
    rod([-103, s * 14, 40], [134, s * 14, 40], 4, trim);
    for (let i = 0; i < 13; i++) box(-102 + i * 18, 0, 35, 11, 18, 6, i % 4 ? pearl : slate);
    rod([85, y, -24], [153, s * 25, 0], 5, paint);
  }
}

// Venus. Two ribbed pressure envelopes, a hanging work deck and test gondola.
function leeShore({ hull, box, rod, ring, capsule, rail, bridge, fine, paint, trim }: Yard) {
  hull(paint, [-157, 43, 15, -9], [-75, 33, 18, -22], [137, 31, 17, -22], [200, 10, 9, -11]);
  hull(pearl, [-116, 18, 13, -21], [-40, 26, 12, -39], [85, 26, 12, -39], [171, 17, 17, -18]);
  bridge(154, 0, -8, 17);
  for (const s of sides) {
    const y = s * 47;
    capsule(-6, y, 41, 151, 43, trim);
    hull(paint, [-165, 4, 16, 61, s * 79], [-114, 14, 24, 56, s * 64], [-61, 7, 11, 46, s * 59]);
    rod([-94, y, 11], [-64, s * 20, -28], 5, slate);
    rod([79, y, 11], [62, s * 20, -28], 5, slate);
    rail(-75, 112, s * 33, -22, 19, 13);
    if (!fine) continue;
    for (let i = -4; i <= 4; i++) {
      const x = i * 31 - 6,
        r = 43 * Math.sqrt(1 - ((i * 31) / 151) ** 2);
      ring(x, y, 41, r + 1.5, 4, i % 2 ? 4 : 8, i % 2 ? white : paint);
      rod([x, y + s * r * 0.82, 41 - r * 0.54], [x * 0.81, s * 25, -26], 1.2, silver);
    }
    for (const dir of sides) {
      const x = -6 + 145 * dir;
      rod([x, y, 41], [x + 12 * dir, y, 41], 15, white, 9);
      rod([x + 12 * dir, y, 41], [x + 16 * dir, y, 41], 7, paint, 7);
    }
    rod([-98, y, 75], [88, y, 75], 2, pearl);
    for (const x of [-98, -6, 86]) rod([x, 0, 23], [x, y, 27], 5, steel);
    for (let i = 0; i < 5; i++) box(-65 + i * 32, s * 25, -42, 27, 9, 20, i % 2 ? trim : paint);
  }
}

// Mercury. A pleated heat shield, gold seam by gold seam, over the shaded shop.
function penumbra({ b, hull, box, rod, rail, bridge, fine, paint, trim }: Yard) {
  hull(slate, [-158, 51, 13], [-105, 52, 22], [62, 21, 11, -11], [174, 22, 11, -8], [200, 7, 6, -3]);
  hull(paint, [-131, 51, 9, 9], [-85, 42, 18, 15], [-27, 18, 15, 8]);
  bridge(-104, 0, 30, 26);
  for (const s of sides) {
    hull(pearl, [-97, 14, 16, 0, s * 47], [123, 12, 13, -12, s * 50], [188, 6, 7, -4, s * 32]);
    rail(-73, 129, s * 61, -7, 15, 13);
    for (const x of [-29, 67, 150]) rod([x, s * 42, -7], [x, s * 18, 49], 5, paint);
    for (let i = 0; i < 5; i++) {
      const y = s * i * 25,
        next = y + s * 25;
      const a = -54 + 9 * i,
        d = 186 - 14 * i,
        z = 58 - 5 * i;
      const panel = (x: number, offset: number) =>
        [
          [x, y, z + offset],
          [x, next, z - 5 + offset],
          [x, next, z - 10 + offset],
          [x, y, z - 5 + offset],
        ] as [number, number, number][];
      b.loft([panel(a, 0), panel((a + d) / 2, i % 2 ? 8 : -5), panel(d, 0)], i % 2 ? paint : 0x343959, trim);
      if (!fine) continue;
      for (let j = 0; j <= 8; j++) {
        const f = j / 8,
          x = a + f * (d - a),
          h = z + (1 - Math.abs(2 * f - 1)) * (i % 2 ? 8 : -5);
        rod([x, y, h], [x, next, h - 5], j % 4 ? 1 : 2.5, j % 4 ? steel : trim);
      }
      rod([a, next, z - 5], [(a + d) / 2, next, z + (i % 2 ? 3 : -10)], 2, trim);
      rod([(a + d) / 2, next, z + (i % 2 ? 3 : -10)], [d, next, z - 5], 2, trim);
      rod([64, 0, 41], [(a + d) / 2, next, z - 10], 3, silver);
    }
    if (fine) for (let j = 0; j < 7; j++) box(-44 + j * 28, s * 35, -16, 24, 25, 21, j % 2 ? paint : steel);
  }
}

// Vesta. Exposed drums lead two tow lines through the fairleads on an A-frame.
function capstan({ hull, box, rod, ring, rail, bridge, fine, paint, trim }: Yard) {
  hull(paint, [-168, 45, 17], [-107, 66, 34], [-59, 57, 23], [17, 18, 12], [167, 14, 15], [200, 9, 8]);
  bridge(-107, 0, 31, 24);
  for (const s of sides) {
    const y = s * 49;
    hull(steel, [-94, 23, 18, -12, y], [57, 22, 13, -23, y], [139, 11, 11, -9, s * 27], [189, 11, 11, 4, s * 17]);
    rod([0, y, -24], [0, y, 35], 31, navy);
    for (const z of [-16, 36]) ring(0, y, z, 44, 31, 7, paint, 'z');
    rod([-86, y, 17], [84, s * 34, 66], 7, trim);
    rod([84, s * 34, 66], [167, s * 22, 0], 8, pearl);
    rail(-147, -79, s * 59, 0, 23, 5);
    if (!fine) continue;
    for (let j = 0; j < 10; j++) ring(0, y, -9 + j * 4.3, 36, 6, 3.8, j % 2 ? slate : silver, 'z');
    ring(0, y, 40, 39, 3, 2, trim, 'z');
    rod([0, y, 32], [0, y, 47], 16, steel, 11);
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      rod([0, y, 40], [34 * Math.cos(a), y + 34 * Math.sin(a), 40], 2.7, pearl);
    }
    rod([0, s * 84, 17], [84, s * 35, 65], 2, carbon);
    rod([84, s * 35, 65], [185, s * 20, 13], 2, carbon);
    rod([84, s * 19, 65], [84, s * 47, 65], 14, paint);
    rod([84, s * 47, 65], [84, s * 52, 65], 9, slate);
    box(181, s * 19, 11, 18, 17, 15, trim);
    box(191, s * 19, 11, 3, 9, 9, carbon);
  }
  rod([84, -34, 65], [84, 34, 65], 7, steel);
}

// Psyche. A rescue mast stands above the lifeboats and banks of spare cells.
function lamplighter({ hull, box, rod, ring, capsule, rail, bridge, fine, paint, trim }: Yard) {
  hull(white, [-153, 52, 13], [-110, 61, 23], [-36, 51, 26], [102, 32, 19], [168, 28, 15], [200, 12, 6, 6]);
  hull(paint, [-117, 23, 16, 17], [-29, 36, 28, 19], [60, 26, 21, 12], [182, 9, 8, 6]);
  bridge(89, 0, 21);
  rod([-31, 0, 29], [-31, 0, 81], 26, pearl, 10);
  rod([-31, 0, 78], [-31, 0, 99], 15, amber, 15, 1, 16);
  rod([-31, 0, 98], [-31, 0, 106], 21, trim, 8);
  for (const s of sides) {
    hull(trim, [-112, 12, 19, 2, s * 48], [-72, 14, 22, 1, s * 48], [-51, 13, 20, 1, s * 48]);
    for (const x of [3, 65, 127]) capsule(x, s * (51 - 0.13 * x), 1, 30, 13, paint);
    rail(-128, 99, s * 33, -13, 15, 16);
    if (!fine) continue;
    box(-83, s * 62, 2, 27, 4, 8, white, 0.4);
    box(-83, s * 62, 2, 8, 4.2, 29, white, 0.4);
    for (const x of [3, 65, 127]) {
      const y = s * (51 - 0.13 * x);
      ring(x, y, 1, 14, 2, 6, white);
      rod([x, y, 0], [x, 0, 0], 7, steel);
      box(x + 12, y, 12, 9, 11, 5, navy);
    }
    rod([-29, 0, 54], [-21, s * 59, 47], 4, steel);
    rod([-26, s * 58, 47], [-9, s * 58, 47], 7, slate, 15);
    rod([-9, s * 58, 47], [-7, s * 58, 47], 13, lamp, 13, 1);
    box(-94, s * 18, 27, 84, 21, 16, navy);
    for (let i = 0; i < 5; i++) {
      box(-127 + i * 18, s * 18, 36, 13, 18, 6, steel);
      box(-127 + i * 18, s * 18, 39, 3, 13, 2, ice, 0.85);
    }
  }
  if (!fine) return;
  for (const z of [55, 73, 99]) ring(-31, 0, z, z === 55 ? 21 : 22, 12, 6, trim, 'z');
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    box(-31 + 16 * Math.cos(a), 16 * Math.sin(a), 88, 2, 2, 24, carbon);
  }
  rod([-31, 0, 106], [-31, 0, 125], 2, silver, 1);
  box(-31, 0, 125, 4, 4, 4, red, 1);
  box(144, 0, 23, 25, 8, 6, trim);
  box(144, 0, 23, 8, 24, 6.2, trim);
}

// Pallas. An open-ended service slip, complete with overhead travelling cranes.
function spareHand({ hull, box, rod, rail, bridge, fine, paint, trim }: Yard) {
  hull(paint, [-162, 68, 16], [-121, 86, 28], [-49, 84, 26], [-18, 66, 15]);
  bridge(-85, -18, 27, 27);
  for (const s of sides) {
    const y = s * 70;
    hull(pearl, [-86, 23, 28, 0, y], [107, 19, 17, -6, y], [181, 16, 18, -2, y], [200, 9, 13, 2, y]);
    hull(paint, [-46, 19, 9, -21, y], [161, 19, 11, -17, y], [197, 10, 7, -8, y]);
    rail(-116, 174, s * 89, -1, 22, 17);
    for (const x of [12, 133]) {
      rod([x, y, -3], [x, s * 57, 62], 9, trim);
      rod([x + 38, y, -4], [x, s * 57, 62], 5, steel);
      if (!fine) continue;
      box(x, s * 58, 61, 21, 19, 18, trim);
      box(x, s * 69, 63, 12, 9, 6, ice, 0.86);
      rod([x - 11, s * 61, 2], [x - 11, s * 49, 46], 2, carbon);
    }
    if (!fine) continue;
    box(-1, y, 12, 189, 33, 12, slate);
    for (let j = 0; j < 6; j++) {
      const x = -75 + j * 32;
      if (j === 3) continue;
      box(x, y, 27, 29, 32, 25, j % 2 ? paint : slate);
      for (let k = 0; k < 4; k++) box(x - 10 + 7 * k, y, 40, 4, 28, 2, silver);
    }
    rod([-31, s * 43, -14], [188, s * 53, -13], 3, green, 3, 0.6);
    for (let i = 0; i < 6; i++) box(i * 34, s * 51, -8, 16, 13, 20, navy);
  }
  for (const x of [12, 133]) {
    const y = x === 12 ? 23 : -18;
    box(x, 0, 62, 18, 115, 13, trim);
    if (!fine) continue;
    box(x, 0, 68, 9, 113, 5, steel);
    box(x, y, 53, 24, 30, 13, paint);
    for (const s of sides) {
      rod([x, y + 8 * s, 48], [x, y + 5 * s, 18], 1.4, slate);
      rod([x, y + 5 * s, 18], [x, y + 13 * s, 6], 3, trim);
    }
  }
}

export const tenders = {
  riveter,
  thawline,
  'lee-shore': leeShore,
  penumbra,
  capstan,
  lamplighter,
  'spare-hand': spareHand,
};
