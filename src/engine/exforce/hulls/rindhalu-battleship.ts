import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge } from '../docking';
import type { ShipModel } from '../model';
import { HullBuilder, ball, both, ease, turned, tube, type P2, type P3 } from '../parts';
import {
  body,
  bristles,
  comb,
  cuff,
  dew,
  dock,
  dusk,
  eyes,
  flow,
  gangway,
  glow,
  grown,
  iris,
  lid,
  limb,
  needle,
  onBody,
  onLimb,
  orchid,
  pewter,
  pores,
  sap,
  scales,
  scute,
  sheen,
  silver,
  spur,
  strand,
  umbra,
  violet,
  web,
} from '../kit-rindhalu';

// The Rindhalu battleship: a needle carried on eight limbs. Four arch up and
// forward, four down and back, so she looks caught in the middle of a step.
// Webs of silver between the roots hold the devices that cancel a damping
// field. She docks by a pod that hangs on a long gangway between the lower limbs,
// at the height of their knees. The limbs and the webs are our own design.
const metres = 1250;

// Station, half width, crown and keel. A long bare bow, the thorax that
// carries the limbs, a waist, and a ringed tail.
const trunk = [
  [0, 0.2, 0.2, -0.2],
  [40, 2.4, 2.8, -2.4],
  [140, 9, 11, -9],
  [260, 16, 20, -16],
  [340, 22, 28, -22],
  [372, 20, 25, -20],
  [420, 34, 42, -34],
  [500, 43, 52, -44],
  [580, 40, 48, -42],
  [640, 24, 28, -25],
  [672, 18, 21, -19],
  [710, 28, 33, -29],
  [780, 35, 41, -36],
  [860, 29, 34, -30],
  [930, 16, 19, -17],
  [966, 9, 10, -10],
];
const tail: [from: number, to: number, n: number] = [672, 958, 13];
const hull = scales(scales(trunk, 372, 640, 4, 0.1), ...tail, 0.16);
const skin = onBody(hull);

// The limbs of one side: station, y, z, half width, half depth. Each rises
// from the thorax to one high knee and then draws out to a long thin tip.
const upper = [
  [
    [446, 4, 4, 11, 15],
    [478, 46, 58, 11, 18],
    [500, 92, 122, 8, 14],
    [482, 124, 170, 7.4, 12],
    [446, 140, 188, 7.6, 12],
    [352, 156, 200, 5.6, 11],
    [226, 152, 184, 3.8, 8],
    [96, 124, 138, 0.2, 0.4],
  ],
  [
    [546, 4, 6, 11, 15],
    [590, 32, 78, 11, 18],
    [624, 58, 158, 8, 14],
    [616, 76, 218, 7.4, 12],
    [582, 86, 246, 7.6, 12],
    [486, 98, 274, 5.6, 11],
    [350, 98, 272, 3.8, 8],
    [204, 82, 232, 0.2, 0.4],
  ],
];
// The lower limbs reach out more than down, so that the pod can stand clear.
const lower = [
  [
    [480, 4, -4, 11, 15],
    [474, 52, -40, 11, 18],
    [492, 112, -76, 8, 14],
    [532, 152, -98, 7.4, 12],
    [574, 170, -106, 7.6, 12],
    [668, 188, -112, 5.6, 11],
    [786, 180, -104, 3.8, 8],
    [900, 148, -78, 0.2, 0.4],
  ],
  [
    [578, 4, -6, 11, 15],
    [588, 34, -62, 11, 18],
    [614, 70, -112, 8, 14],
    [660, 94, -137, 7.4, 12],
    [700, 104, -145, 7.6, 12],
    [796, 114, -148, 5.6, 11],
    [908, 108, -142, 3.8, 8],
    [999.85, 88, -116, 0.2, 0.4],
  ],
];
const flip = (knots: number[][], side: number) => knots.map(([s, y, ...rest]) => [s, y * side, ...rest]);

// What stands on the body, at true size. She is 1,250 m long: a deck is under
// three of these units high, a window one and a missile door four.
function fittings(b: HullBuilder) {
  const top = Math.PI / 2;
  // Three plates over the back of each ring of the thorax, and one on the tail.
  for (let i = 0; i < 4; i++) {
    const s0 = 372 + 67 * i;
    for (const [a, w, l] of [[0.62, 0.3, 74], [-0.62, 0.3, 74], [0, 0.36, 84]])
      scute(b, skin, [s0 + 3, s0 + l], [top + a - w, top + a + w], 2.4, a ? orchid : silver, { rim: a ? silver : pewter });
    both((side) => {
      for (const a of [-0.62, -0.95]) scute(b, skin, [s0 + 4, s0 + 72], side > 0 ? [a - 0.17, a + 0.17] : [Math.PI - a - 0.17, Math.PI - a + 0.17], 1.6, dusk, { rim: pewter, nv: 5 });
    });
  }
  for (let i = 0; i < tail[2]; i++) {
    const l = (tail[1] - tail[0]) / tail[2],
      s0 = tail[0] + l * i;
    scute(b, skin, [s0 + 1.6, s0 + l * 1.14], [top - 0.4, top + 0.4], 1.6, silver, { rim: pewter, nu: 5, nv: 5 });
    if (i > 1 && i < 12) both((side) => {
        const a = i % 2 ? 0.46 : -0.36;
        iris(b, skin, s0 + l * 0.55, side > 0 ? a : Math.PI - a, 2, { lit: i % 5 === 0 });
      });
  }
  both((side) => {
    const flank = (a: number) => (side > 0 ? a : Math.PI - a);
    // Boats leave through lids in the flank, ahead of the hips and at the waist.
    for (const [s, l, a, h] of [[388, 36, 0.02, 0.17], [600, 34, 0.02, 0.17], [344, 24, -0.1, 0.16]]) lid(b, skin, [s, s + l], flank(a), h, 1.4);
    // Doors for the ship-killers, in fours along the neck.
    for (let i = 0; i < 8; i++) iris(b, skin, 214 + i * 7 + (i > 3 ? 12 : 0), flank(0.42), 2, { lit: i % 3 === 1 });
    for (const [a, from, to, n] of [
      [0.12, 268, 366, 74],
      [-0.06, 262, 340, 62],
      [-0.24, 270, 366, 74],
      [0.3, 292, 366, 50],
      [0.22, 446, 590, 84],
      [0.08, 446, 590, 84],
      [-0.08, 446, 590, 84],
      [-0.22, 450, 590, 78],
      [0.24, 640, 672, 18],
      [-0.2, 636, 672, 20],
    ])
      pores(b, skin, [from, to], flank(a), n, [1.1, 0.7]);
    // The railguns are grown into the bow: a dark channel between two bright lips.
    for (const [d, r, tint] of [[0, 0.9, umbra], [0.1, 0.55, silver], [-0.1, 0.55, silver]] as const)
      tube(
        b,
        Array.from({ length: 13 }, (_, i): P3 => {
          const s = 52 + (196 * i) / 12,
            [, half, crown, keel] = ease(trunk, s),
            a = flank(-0.12 + d * (0.4 + 5 / half));
          return [s, half * Math.cos(a), (crown + keel) / 2 + ((crown - keel) / 2) * Math.sin(a)];
        }),
        [r * 0.5, r, r * 1.3, r],
        tint,
        { n: 5 },
      );
  });
  bristles(b, skin, Array.from({ length: 80 }, (_, i): P2 => [196 + i * 2.2, top + ((i % 5) - 2) * 0.17]), 9, 0.24, 0.72);
}

// The pod she docks by. Its station is a little behind the middle.
const pod = [
  [460, 0.4, -132, -134],
  [472, 9, -124, -142],
  [492, 17, -118, -149],
  [515, 20, -116, -149.6],
  [540, 16, -118, -148.4],
  [568, 8, -124, -142],
  [586, 0.4, -132, -134],
];
function dockingPod(b: HullBuilder) {
  const shell = onBody(pod);
  gangway(b, [512, 0, -36], [515, 0, -120], 8, 9);
  body(b, pod, (_, down) => (down > 0.72 ? umbra : down > 0.5 ? dusk : violet), { step: 7, n: 30 });
  dock(b, 515, -150, gauge(metres));
  for (const run of [[470, 496], [534, 566]] as P2[]) pores(b, shell, run, -Math.PI / 2, 8, [1, 1], { tint: sap, glow: 1.8, full: true });
  both((side) => {
    const flank = (a: number) => (side > 0 ? a : Math.PI - a);
    for (let i = 0; i < 4; i++) scute(b, shell, [474 + i * 24, 506 + i * 24], [flank(0.2), flank(0.8)], 0.9, orchid, { nu: 5, nv: 5 });
    for (const a of [0.05, -0.2]) pores(b, shell, [478, 562], flank(a), 44, [1.1, 0.7]);
    // Two arms on each side hold it off the lower limbs, and silk steadies it.
    for (const [knots, t] of [
      [
        [[494, 12, -132, 3, 5], [474, 44, -140, 2.8, 5], [476, 84, -118, 2.4, 4.4], [492, 112, -78, 2, 3.4]],
        0.16,
      ],
      [
        [[540, 10, -132, 3, 5], [570, 36, -144, 2.8, 5], [612, 66, -143, 2.4, 4.4], [650, 90, -132, 2, 3.4]],
        0.16,
      ],
    ] as const) {
      const line = limb(b, flip(knots as unknown as number[][], side), { up: [0, 0, -1], steps: 5, flank: orchid });
      for (const at of [t, 0.5, 0.84]) cuff(b, line, at, { long: 0.02 });
    }
    for (const [s, z] of [[486, -50], [548, -54], [508, -84]]) strand(b, [515 + (s - 515) * 0.7, side * 9, -120], [s, side * (z > -80 ? 20 : 64), z], 0.45, [0, side * 5, 0]);
  });
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  body(b, hull, (s, down) => (down < (s > 640 ? 0.12 : 0.17) ? silver : down > 0.72 ? dusk : violet), { step: 14, n: 30 });

  // Light rings the tail in every tuck, and fades towards the waist.
  for (let i = 3; i < tail[2]; i++) {
    const [s, half, top, bottom] = ease(trunk, tail[0] + ((tail[1] - tail[0]) * i) / tail[2] - 0.6),
      r = 0.4 + i * 0.1;
    tube(
      b,
      Array.from({ length: 19 }, (_, j): P3 => {
        const a = (j * Math.PI) / 9;
        return [s, half * 0.94 * Math.sin(a), (top + bottom) / 2 + ((top - bottom) / 2) * 0.94 * Math.cos(a)];
      }),
      r,
      sap,
      { n: 3, glow: 0.5 + i * 0.09 },
    );
  }
  eyes(b, [
    [318, 9, 23, 5],
    [334, 17, 17, 4],
    [306, 15.6, 9, 3.4],
    [352, 11, 24, 3],
  ]);

  both((side) => {
    for (const [set, up] of [
      [upper, 1],
      [lower, -1],
    ] as const) {
      for (const [i, knots] of set.entries()) {
        const line = flip(knots, side);
        const grain = limb(b, line, { up: [up > 0 ? -1 : 1, 0, up * 0.4], steps: 4, lit: 0.22 }),
          on = onLimb(grain);
        // A hip swells where it leaves the thorax.
        const hip = flow(line, 5)[i ? 3 : 4];
        ball(b, hip[0], hip[1] * 0.9, hip[2] * 0.9, 15, violet, { n: 12 });
        for (const t of [0.19, 0.48, 0.63, 0.78]) cuff(b, grain, t, { long: t < 0.2 ? 0.014 : 0.008, wide: 1.2 });
        for (const [t, l] of [[0.21, 0.11], [0.3, 0.11], [0.39, 0.1], [0.645, 0.09]]) scute(b, on, [t, t + l], [-0.42, 0.42], 1.7, orchid, { nu: 5, nv: 5 });
        for (const v of [0.6, -0.6, 0.72, -0.72]) pores(b, on, [0.22, 0.47], v, 44, [1.1, 0.7], { du: 0.004 });
        const [s, y, z] = line[4];
        spur(b, s + (up > 0 ? 14 : -8), y, z + up * 4, 9, 4.4);
        const mid = line[5];
        comb(b, line, [mid[0], mid[1] * 0.8, mid[2] * 0.4], 16, 15, 0.6);
        // A sheath in the root of each limb holds the great guns.
        const [gs, gy, gz] = i ? (up > 0 ? [552, 21, 57] : [558, 20, -51]) : up > 0 ? [444, 42, 52] : [444, 42, -48];
        muzzles.push(needle(b, gs, side * gy, gz, 4.4, 92));
        // A short arm carries the sheath, so that the gun can look about.
        limb(b, flip([[gs + 26, gy * 0.6, gz * 0.7, 5, 6], [gs + 14, gy * 0.86, gz * 0.9, 4.4, 5.6], [gs + 2, gy, gz, 3, 4]], side), { up: [0, side * gy, gz], steps: 3 });
        // A web between the first and the second limb.
        if (i) continue;
        const ahead = flow(line, 5),
          behind = flow(flip(set[1], side), 5);
        const pick = (l: number[][], k: number) => [l[k][0], l[k][1], l[k][2]] as P3;
        const edge = [pick(ahead, 7), pick(ahead, 11), pick(ahead, 15), pick(behind, 16), pick(behind, 12), pick(behind, 8), pick(behind, 5)];
        const heart = [0, 1, 2].map((k) => edge.reduce((sum, p) => sum + p[k], 0) / edge.length) as P3;
        web(b, edge, heart, 8, { turns: 4 });
        // Loose silk runs from the knees to the waist and the bow.
        strand(b, pick(ahead, 19), [up > 0 ? 300 : 690, side * 14, up * 12], 0.6, [0, 0, -up * 12]);
        strand(b, pick(behind, 19), [up > 0 ? 690 : 820, side * 10, up * (up > 0 ? 18 : 30)], 0.6, [up * 20, 0, 0]);
      }
    }
  });
  // Webs across the keel line, above the back and below the belly.
  for (const [set, up] of [
    [upper, 1],
    [lower, -1],
  ] as const) {
    const line = flow(set[1], 5);
    const edge = [8, 12, 16].map((k) => [line[k][0], line[k][1], line[k][2]] as P3);
    const ring = [...edge, ...edge.map(([s, y, z]): P3 => [s, -y, z]).reverse()];
    web(b, ring, up > 0 ? [612, 0, 142] : [640, 0, -104], 9.5, { turns: 4 });
  }

  fittings(b);
  dockingPod(b);

  // The tail closes over its light with six long fingers.
  turned(b, 0, 0, [[950, 3], [962, 9], [976, 7.6], [990, 3.6], [999, 0.3]], sap, { n: 16, glow: 1.4 });
  turned(b, 0, 0, [[958, 3], [970, 6], [985, 3], [1000, 0.2]], dew, { n: 12, glow: 1.6 });
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3,
      c = Math.cos(a),
      d = Math.sin(a);
    limb(
      b,
      [
        [930, 11 * c, 11 * d, 5, 5],
        [956, 19 * c, 19 * d, 4.4, 5],
        [980, 14 * c, 14 * d, 2.6, 3],
        [999.85, 4 * c, 4 * d, 0.2, 0.3],
      ],
      { up: [0, c, d], steps: 4, crest: pewter, flank: orchid },
    );
  }
  return grown(b, muzzles, (s, y, z) => Math.max((260 - s) / 300, (Math.hypot(y, z) - 190) / 220));
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.08, plates: [5, 2.4], gloss: 1.7, sheen, film: 0.72 },
  glow,
  drives: [[0, 0, 15, -194]],
  close: [
    { label: 'Webs', pose: [-10, 0, 30, 0.8, 1.05, 200] },
    { label: 'Tail', pose: [-130, 0, -4, -0.8, 1.2, 180] },
  ],
  guns: { name: 'Particle cannons', bolt: 'plasma', color: 0x9dffc4 },
};
