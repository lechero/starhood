import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge } from '../docking';
import type { ShipModel } from '../model';
import { HullBuilder, both, ease, turned, tube, type P2, type P3 } from '../parts';
import {
  body,
  bristles,
  dew,
  dock,
  dusk,
  eyes,
  gangway,
  glow,
  grown,
  iris,
  lid,
  limb,
  needle,
  onBody,
  onLimb,
  onto,
  orchid,
  pewter,
  pores,
  sap,
  scales,
  scute,
  sheen,
  sickle,
  silver,
  spur,
  strand,
  umbra,
  violet,
} from '../kit-rindhalu';

// The Rindhalu cruiser: a spider folded up. A small bright body hangs inside
// four long limbs that rise from one root at the stern, bend at two joints and
// close to a single point ahead of it. She docks by a pod that hangs under her
// between the two lower limbs, as a spider carries her eggs. Our own design.
const metres = 520;

// Head, waist and abdomen: station, half width, crown and keel.
const trunk = [
  [196, 0.4, 1, -1],
  [240, 4, 6, -4],
  [300, 13, 16, -11],
  [344, 18, 21, -16],
  [388, 11, 14, -10],
  [414, 8, 10, -8],
  [462, 19, 22, -18],
  [516, 23, 26, -21],
  [564, 11, 13, -11],
  [588, 7, 9, -7],
  [610, 14, 17, -14],
  [650, 31, 36, -32],
  [720, 45, 51, -46],
  [780, 46, 52, -47],
  [850, 33, 38, -34],
  [910, 15, 17, -15],
  [938, 10, 11, -11],
];
const belly = scales(trunk, 604, 924, 9);
const skin = onBody(belly);

// The pod with the collar: station, half width, top and the flat sole.
const sole = -100;
const pod = [
  [466, 0.5, -85, -87],
  [474, 13, -78, -93],
  [494, 27, -71, sole + 1.5],
  [525, 33, -68, sole + 0.6],
  [556, 27, -71, sole + 1.5],
  [576, 13, -78, -93],
  [584, 0.5, -85, -87],
];

// A limb as [station, distance from the keel line, angle, width, depth]. Each
// length of it is fullest just past its joint. The angle wanders along the
// way, so no two views of her match.
const leg = (upper: boolean) =>
  [
    [966, 8, 40, 5, 7],
    [936, 34, 46, 8, 12],
    [872, 92, 54, 7.6, 13],
    [806, 137, 58, 5.4, 9],
    [780, 146, 58, 7.8, 11],
    [748, 145, 58, 6.6, 11],
    [640, 134, 54, 6.6, 12],
    [520, 121, 47, 5, 9],
    [414, 113, 42, 4.2, 7],
    [392, 110, 41, 6.2, 8.6],
    [364, 102, 40, 5, 8.4],
    [262, 64, 38, 4.2, 8],
    [150, 28, 37, 3, 5.6],
    [70, 9, 40, 1.8, 3.4],
    [0.02, 2.4, 60, 0.2, 0.3],
  ].map(([s, r, a, w, h]) => ({ s, r: r * (upper ? 1 : 0.88), a: ((upper ? a : -a + 9) * Math.PI) / 180, w, h }));
const place = ({ s, r, a }: { s: number; r: number; a: number }, side: number, out = 0): P3 => [
  s,
  side * (r + out) * Math.cos(a),
  (r + out) * Math.sin(a),
];

// What stands on the body, at true size. She is 520 m long, so a deck is seven
// of these units high and a missile door eight across.
function fittings(b: HullBuilder) {
  // A shield on the back of each ring of the abdomen, and one door for a
  // missile above and one below the line of light on every flank.
  for (let i = 0; i < 9; i++) {
    const s0 = 604 + (320 * i) / 9,
      l = 320 / 9;
    scute(b, skin, [s0 + 3, s0 + l * 1.12], [Math.PI / 2 - 0.42, Math.PI / 2 + 0.42], 2.2, silver, { rim: pewter, nu: 6, nv: 6 });
    if (i > 0 && i < 8)
      both((side) => {
        for (const a of [0.62, -0.5]) iris(b, skin, s0 + l * 0.56, side > 0 ? a : Math.PI - a, i < 7 ? 4 : 3, { lit: (i + (a > 0 ? 0 : 1)) % 3 === 0 });
      });
  }
  both((side) => {
    const flank = (a: number) => (side > 0 ? a : Math.PI - a);
    // The boats leave through a lid on each side of the thorax.
    lid(b, skin, [474, 540], flank(0.06), side * 0.24, 1.6);
    // Decks with somebody awake on them.
    for (const [a, from, to, n] of [
      [0.62, 462, 548, 20],
      [0.86, 470, 540, 16],
      [-0.5, 466, 544, 18],
      [0.34, 312, 382, 18],
      [0.02, 330, 398, 16],
      [0.24, 566, 600, 8],
    ] as const)
      pores(b, skin, [from, to], flank(a), n, [2.2, 1.3]);
    // Overlapping plates over the thorax and the head.
    for (const [s0, s1, a, w] of [
      [438, 478, 1.1, 0.34],
      [466, 516, 1.12, 0.38],
      [504, 558, 1.1, 0.38],
      [336, 392, 1.06, 0.4],
    ])
      scute(b, skin, [s0, s1], [flank(a - w), flank(a + w)], 1.3, orchid, { nu: 5, nv: 5 });
    // Two feelers, folded under the head.
    limb(
      b,
      [
        [340, side * 9, -9, 3, 3.6],
        [318, side * 21, -20, 2.6, 3.4],
        [276, side * 24, -28, 2, 2.8],
        [222, side * 15, -24, 1.5, 2],
        [186, side * 5, -13, 0.1, 0.2],
      ],
      { up: [0, side * 0.6, -0.8], steps: 5, flank: orchid },
    );
  });
  // Hairs stand up along the crown of the head, and thin out down the back.
  const places = Array.from({ length: 66 }, (_, i): P2 => [262 + i * 4.6, Math.PI / 2 + ((i % 5) - 2) * 0.2]);
  bristles(b, skin, places, 13, 0.42, 0.75);
}

// The pod, the ringed gangway up to the thorax, and what holds it still.
function carrySac(b: HullBuilder) {
  const shell = onBody(pod);
  body(b, pod, (_, down) => (down > 0.72 ? umbra : down > 0.5 ? dusk : violet), { step: 5, n: 32 });
  dock(b, 525, sole, gauge(metres), -1, { wide: 2 });
  gangway(b, [512, 0, -14], [525, 0, -70], 8.4, 5);
  both((side) => {
    // Four arms reach for the lower limbs, and silk crosses between them.
    const under = leg(false);
    for (const [k, s] of [[8, 496], [7, 556]] as const) {
      const [hs, hy, hz] = place(under[k], side, 1);
      limb(
        b,
        [
          [s, side * 24, -80, 3, 5],
          [s + (hs - s) * 0.3, side * 50, -87, 2.8, 5.4],
          [s + (hs - s) * 0.7, side * 76, hz - 13, 2.2, 4.4],
          [hs, hy, hz, 1.4, 2.4],
        ],
        { up: [0, 0, -1], steps: 5, flank: orchid },
      );
      strand(b, [s, side * 26, -72], [s + (s - 525) * 1.6, side * 12, -16], 0.5, [0, side * 4, 0]);
    }
    // Ribs run over the pod from end to end, and a row of pores between them.
    for (const a of [0.55, 1.05])
      tube(b, Array.from({ length: 13 }, (_, i) => onto(shell(480 + (90 * i) / 12, side > 0 ? a : Math.PI - a))), [0.3, 1.6, 2, 1.6, 0.3], silver, { n: 5 });
    pores(b, shell, [486, 564], side > 0 ? 0.24 : Math.PI - 0.24, 18, [2, 1.3]);
  });
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];

  // The body: silver down the back, violet flanks and a dark belly. The
  // abdomen is ringed with scales that tuck under each other.
  body(b, belly, (s, down) => (down < (s > 604 ? 0.13 : 0.2) ? silver : down > 0.7 ? dusk : violet), {
    step: 9,
    n: 34,
  });
  // Light shows in the tucks between the scales along each flank.
  both((side) => {
    for (let i = 2; i < 8; i++) {
      const [s, half, top, bottom] = ease(trunk, 604 + (320 * i) / 9 - 1);
      tube(
        b,
        [-0.75, -0.4, 0, 0.4, 0.75].map((a): P3 => [
          s,
          side * half * 0.955 * Math.cos(a),
          (top + bottom) / 2 + ((top - bottom) / 2) * 0.955 * Math.sin(a),
        ]),
        [0.2, 1, 1.3, 1, 0.2],
        sap,
        { n: 5, glow: 1.5 },
      );
    }
  });
  eyes(b, [
    [290, 5.4, 12, 5.4],
    [306, 11, 9, 4.4],
    [326, 15.4, 5, 3.4],
    [322, 7, 17, 3.2],
    [344, 11, 17, 2.4],
  ]);

  // The four limbs, with a gun at every joint.
  both((side) => {
    for (const upper of [true, false]) {
      const line = leg(upper);
      const grain = onLimb(
        limb(
          b,
          line.map((k) => [...place(k, side), k.w, k.h]),
          { up: [0, side * Math.cos(line[0].a), Math.sin(line[0].a)], lit: 0.24, steps: 4 },
        ),
      );
      // Plates grip the crest behind each joint, and a line of pores runs home.
      for (const [t, l] of [[0.12, 0.09], [0.2, 0.07], [0.4, 0.085], [0.48, 0.08], [0.56, 0.07], [0.7, 0.07]])
        scute(b, grain, [t, t + l], [-0.4, 0.4], 1.1, orchid, { nu: 5, nv: 5 });
      for (const v of [-0.62, 0.62]) pores(b, grain, [0.36, 0.62], v, 34, [1.9, 0.9], { du: 0.004 });
      const rear = line[4],
        fore = line[9];
      spur(b, ...place(rear, side), 8);
      spur(b, ...place(fore, side), 6);
      muzzles.push(needle(b, rear.s - 8, ...(place(rear, side, 9.6).slice(1) as [number, number]), 2.7, 60));
      muzzles.push(needle(b, fore.s - 4, ...(place(fore, side, 7.4).slice(1) as [number, number]), 2.2, 48));
      // Inner limbs reach from the body and hold it in place.
      const hold = place(line[7], side, -8),
        [, hy, hz] = hold;
      limb(
        b,
        [
          [496, side * 14, upper ? 12 : -10, 3.4, 5],
          [552, side * 34, upper ? 44 : -34, 2.4, 3.6],
          [566, hy * 0.7, hz * 0.82, 2, 3],
          [520, hy, hz, 0.8, 1.2],
        ],
        { up: [0.7, side * 0.5, upper ? 0.5 : -0.5], steps: 5 },
      );
      // Silk from the abdomen to the limb, and across to its neighbour.
      for (const [i, s, r] of [
        [3, 780, 46],
        [5, 710, 46],
        [6, 674, 36],
      ]) {
        const k = line[i];
        strand(b, [s, side * r * 0.45, (upper ? 1 : -1) * r * 0.9], place(k, side, -9), 0.55, [6, 0, 0]);
      }
    }
    const [over, under] = [leg(true), leg(false)];
    for (const i of [2, 3, 5, 6, 7]) strand(b, place(over[i], side), place(under[i], side), 0.6, [10, -side * 14, 0], pewter);
  });

  // One root holds the limbs. The light behind the body leaks out round it.
  turned(b, 0, 0, [[900, 3], [918, 13], [944, 17], [968, 13], [978, 9]], umbra, { n: 20 });
  turned(b, 0, 0, [[972, 3], [977, 10], [986, 9], [995, 4], [1000, 0.4]], sap, { n: 18, glow: 1.4 });
  turned(b, 0, 0, [[976, 2], [982, 5.6], [992, 3.4], [999, 0.3]], dew, { n: 12, glow: 1.6 });
  // Eight spinnerets close over it like fingers.
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      c = Math.cos(a),
      d = Math.sin(a);
    limb(
      b,
      [
        [930, 14 * c, 14 * d, 4, 4],
        [958, 23 * c, 23 * d, 3.6, 4],
        [982, 19 * c, 19 * d, 2.2, 2.6],
        [999, 9 * c, 9 * d, 0.2, 0.3],
      ],
      { up: [0, c, d], steps: 4, crest: pewter },
    );
  }

  // A sickle rises from the back. Below there are two, spread to the sides so
  // that nothing hangs lower than the pod.
  sickle(
    b,
    [
      [756, 0, 44, 4, 6],
      [800, 0, 92, 3, 6.4],
      [788, 0, 148, 2.4, 6.4],
      [710, 0, 192, 2, 5.6],
      [600, 0, 206, 1.4, 4],
      [492, 0, 184, 0.2, 0.4],
    ],
    [640, 0, 120],
    { up: [-1, 0, 0], steps: 7, teeth: 26, tooth: 17 },
  );
  both((side) =>
    sickle(
      b,
      [
        [760, side * 34, -22, 4, 6],
        [806, side * 78, -44, 3, 6.4],
        [800, side * 132, -68, 2.4, 6.4],
        [728, side * 176, -86, 2, 5.6],
        [622, side * 194, -90, 1.4, 4],
        [516, side * 180, -80, 0.2, 0.4],
      ],
      [660, side * 110, -56],
      { up: [-1, 0, 0], steps: 7, teeth: 26, tooth: 15 },
    ),
  );

  fittings(b);
  carrySac(b);
  return grown(b, muzzles, (s) => (420 - s) / 460);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.08, plates: [9, 4], gloss: 1.7, sheen, film: 0.72 },
  glow,
  drives: [[0, 0, 16, -194]],
  close: [
    { label: 'Body', pose: [34, 0, 0, 0.8, 1.2, 140] },
    { label: 'Stern', pose: [-165, 0, 0, -1.05, 1.15, 140] },
  ],
  guns: { name: 'Particle cannons', bolt: 'plasma', color: 0x9dffc4 },
};
