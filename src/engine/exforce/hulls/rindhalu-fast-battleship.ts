import type { Vec3 } from '../../../lib/astro/kepler';
import { gauge } from '../docking';
import type { ShipModel } from '../model';
import { HullBuilder, both, ease, ring, slab, spot, stops, tube, type P2, type P3 } from '../parts';
import {
  body,
  bristles,
  cuff,
  dew,
  dock,
  dusk,
  eyes,
  glow,
  grown,
  iris,
  lid,
  limb,
  needle,
  onBody,
  onto,
  orchid,
  pewter,
  pores,
  sap,
  scute,
  sheen,
  sickle,
  silver,
  spur,
  umbra,
  violet,
  type Surface,
} from '../kit-rindhalu';

// The Rindhalu fast battleship. The books give her outline: a sleek arrowhead
// with a flat stern, and long sickle antennas above and below. Ours are the
// two fluted shells she is made of, the slit between them that hides the guns,
// the limbs folded under the belly and the keel pod she docks by. The lower pair
// of sickles spreads wide, so that nothing hangs much lower than the pod.
const metres = 790;

// Station, half beam, rise of the back, drop of the belly.
const plan = [
  [0, 0.4, 0.6, 0.5],
  [30, 7, 5, 4],
  [100, 25, 13, 9],
  [240, 58, 24, 16],
  [400, 90, 33, 22],
  [560, 119, 40, 26],
  [720, 145, 42, 27],
  [860, 161, 37, 23],
  [940, 166, 29, 18],
  [984, 163, 21, 13],
  [996, 159, 16, 10],
];
const beam = (s: number) => ease(plan, s)[1];
// The guns stand in the slit along each leading edge. The shells part a little
// round every one of them.
const ports = [250, 372, 494, 616, 738];
const slit = (s: number) => Math.min(1, s / 60) * 1.7;
const part = (s: number) => slit(s) + Math.min(1, s / 60) * 3.4 * Math.max(0, ...ports.map((p) => 1 - ((s - p) / 32) ** 2));

// One shell: across the back from edge to edge, then home along the slit.
// Five long flutes run from the bow to the stern, and the middle one rises
// into a crest.
const over = 41,
  under = 11;
const across = Array.from({ length: over }, (_, i) => -Math.cos((Math.PI * i) / (over - 1)));
const ridge = (x: number) => 0.5 + 0.5 * Math.cos(x * Math.PI * 5);
// The height of a shell at a share x of the half beam.
const height = (s: number, x: number, up: number) => {
  const [, , back, belly] = ease(plan, s),
    aft = Math.min(1, s / 300),
    crest = Math.exp(-((x / 0.09) ** 2)) * 0.3 * aft;
  const lip = slit(s) + (part(s) - slit(s)) * Math.min(1, Math.max(0, (Math.abs(x) - 0.7) / 0.28)) ** 2;
  return (
    lip +
    (up > 0 ? back : belly) *
      (0.86 * (1 - Math.abs(x) ** 1.9) ** 0.9 + 0.2 * ridge(x) * (1 - x * x) * aft + (up > 0 ? crest : crest * 0.4))
  );
};
const shape = (s: number, up: number): P2[] => {
  const half = beam(s),
    g = part(s);
  return [
    ...across.map((x): P2 => [x * half, up * height(s, x, up)]),
    ...Array.from({ length: under }, (_, i): P2 => {
      const x = 1 - (2 * (i + 1)) / (under + 1);
      return [x * half * 0.985, up * (Math.abs(x) > 0.8 ? g * 0.8 : slit(s) * 0.7)];
    }),
  ];
};

function shellOf(b: HullBuilder, up: number) {
  const marks = stops(plan, up > 0 ? 22 : 30);
  b.shell(
    marks.map((s) => ring(s, shape(s, up))),
    (_, i) => {
      if (i >= over - 1) return umbra;
      const x = (across[i] + across[i + 1]) / 2;
      if (Math.abs(x) > 0.965 || Math.abs(x) < 0.04) return silver;
      return ridge(x) < 0.1 || up < 0 ? dusk : violet;
    },
  );
  // The shells end in a clean straight cut.
  const last = shape(996, up);
  b.skin([ring(996, last), ring(996.4, last.map(([y, z]): P2 => [y * 0.995, z * 0.96]))], pewter, umbra);
}

// A shield grows over the middle of each shell, shaped like a leaf. The
// sickles come out from under its rim. Station, then half width.
const leaf = [
  [330, 0.5],
  [380, 17],
  [470, 40],
  [590, 57],
  [700, 61],
  [800, 52],
  [880, 33],
  [930, 12],
  [950, 0.5],
];
const share = (up: number) => (up > 0 ? 1 : 0.84);
// The height of the shield at a share u of its half width.
const crown = (s: number, u: number, up: number) => {
  const wide = ease(leaf, s)[1] * share(up);
  return height(s, (u * wide) / beam(s), up) + 1.4 + 7.4 * Math.min(1, wide / 20) * (1 - Math.abs(u) ** 5) ** 0.8;
};
function shield(b: HullBuilder, up: number) {
  const n = 25,
    size = share(up);
  const rows = stops(leaf, 16).map((s) => {
    const wide = ease(leaf, s)[1] * size,
      half = beam(s);
    const row = Array.from({ length: n }, (_, i): P2 => {
      const u = -Math.cos((Math.PI * i) / (n - 1));
      return [u * wide, up * crown(s, u, up)];
    });
    // The rim turns under and runs back into the shell.
    const hem = [0.94, 0.4, -0.4, -0.94].map((u): P2 => [u * wide, up * (height(s, (u * wide) / half, up) - 2)]);
    return ring(s, [...row, ...hem]);
  });
  b.shell(rows, (_, i) => (i >= n - 1 ? umbra : i < 2 || i > n - 4 ? silver : i > 10 && i < 13 ? silver : up > 0 ? orchid : violet));
}

// A shell as a skin to stand things on. The way round it is the share of the
// half beam, from -1 to 1.
const hide =
  (up: number): Surface =>
  (s, x, lift = 0) =>
    spot([s, x * beam(s), up * (height(s, x, up) + lift)]);

// The same for a shield, by the share of its own half width.
const onShield =
  (up: number): Surface =>
  (s, u, lift = 0) =>
    spot([s, u * ease(leaf, s)[1] * share(up), up * (crown(s, u, up) + lift)]);

// Feathers of armour lie over the shoulders in three rows, each tucked under
// the one ahead, and get longer aft. On the belly there are two rows.
function feathers(b: HullBuilder) {
  for (const up of [1, -1])
    both((side) => {
      for (const [row, [from, to, n, x0, x1]] of (
        [
          [214, 930, 11, 0.74, 0.93],
          [262, 942, 9, 0.55, 0.77],
          [560, 950, 5, 0.42, 0.58],
        ] as const
      )
        .slice(0, up > 0 ? 3 : 2)
        .entries())
        for (let i = 0; i < n; i++) {
          const s = from + (to - from) * (i / n) ** 0.92,
            l = ((to - from) / n) * 1.3;
          scute(b, hide(up), [s, Math.min(972, s + l)], side > 0 ? [x0, x1] : [-x1, -x0], up > 0 ? 2.4 : 1.8, up < 0 ? dusk : [violet, orchid, violet][(i + row) % 3], { nu: 5, nv: 4, rim: up > 0 ? silver : pewter });
        }
    });
}

// What stands on the skin, at true size: she is 790 m long, so a missile door
// is six of these units across, a deck is four high and a window one and a half.
function fittings(b: HullBuilder) {
  const [back, belly] = [hide(1), hide(-1)];
  both((side) => {
    // Missile doors in the valleys of the flutes, ahead of the shield and abaft.
    for (let i = 0; i < 7; i++) iris(b, back, 196 + i * 24, side * (0.4 + i * 0.012), 3.1, { lit: i % 3 === 1 });
    for (let i = 0; i < 6; i++) iris(b, belly, 250 + i * 26, side * 0.4, 3.1, { lit: i % 4 === 2 });
    // Rows of pores along the crest, and abaft the shield.
    for (const [x, from, to, n] of [
      [0.13, 150, 322, 40],
      [0.17, 160, 318, 34],
      [0.14, 946, 988, 10],
      [0.3, 900, 980, 18],
      [0.34, 900, 980, 18],
    ])
      pores(b, back, [from, to], side * x, n, [1.7, 1], { dv: 0.004 });
    for (const x of [0.14, 0.24]) pores(b, belly, [190, 350], side * x, 36, [1.7, 1], { dv: 0.004 });

    // The shields are the oldest part of her. Growth lines run round them, and
    // the boats leave through lids between the lines.
    for (const up of [1, -1]) {
      const plate = onShield(up);
      for (const [q, from, to] of [
        [0.8, 420, 868],
        [0.56, 462, 846],
      ])
        tube(
          b,
          Array.from({ length: 23 }, (_, i): P3 => {
            const t = i / 22,
              s = from + (to - from) * t;
            return onto(plate(s, side * q * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.02)) ** 0.42, 0.1));
          }),
          [0.3, 1, 1, 0.3],
          up > 0 ? silver : pewter,
          { n: 4 },
        );
      lid(b, plate, [576, 640], side * 0.34, 0.09, 1.8);
      if (up > 0) lid(b, plate, [664, 724], side * 0.34, 0.09, 1.8);
      for (const [u, from, to, n] of [
        [0.14, 470, 800, 84],
        [0.18, 480, 790, 70],
        [0.68, 520, 700, 44],
      ])
        pores(b, plate, [from, to], side * u, up > 0 ? n : n >> 1, [1.7, 1], { dv: 0.01 });
      for (let i = 0; i < 6; i++) iris(b, plate, 474 + i * 17, side * 0.42, 3, { lit: i % 4 === 1 });
    }
  });
  // The eyes of the ship, in the crest just behind the bow.
  eyes(b, [
    [128, 4.6, 14.6, 3],
    [140, 8.6, 13.4, 2.5],
    [151, 4.4, 17.6, 2],
    [158, 11.6, 13, 1.7],
  ]);
  bristles(b, back, Array.from({ length: 48 }, (_, i): P2 => [170 + i * 3.2, ((i % 4) - 1.5) * 0.05]), 9, 0.3, 0.8);
}

// The keel pod: a slim seed on a short neck. Its sole is flat for the collar.
const sole = -72;
const pod = [
  [404, 0.4, -46, -47],
  [420, 7, -40, -53],
  [456, 17, -32, sole + 5],
  [488, 23, -26, sole + 0.6],
  [512, 23, -26, sole + 0.6],
  [548, 18, -28, sole + 4],
  [606, 9, -30, -56],
  [650, 0.4, -34, -36],
];
function keelPod(b: HullBuilder) {
  const skin = onBody(pod);
  body(b, pod, (_, down) => (down > 0.74 ? umbra : down > 0.5 ? dusk : violet), { step: 11, n: 30 });
  dock(b, 500, sole, gauge(metres), -1, { wide: 2.1 });
  both((side) => {
    const flank = (a: number) => (side > 0 ? a : Math.PI - a);
    for (let i = 0; i < 5; i++) scute(b, skin, [424 + i * 38, 470 + i * 38], [flank(0.05), flank(0.62)], 1.2, orchid, { nu: 5, nv: 5 });
    pores(b, skin, [436, 596], flank(-0.12), 38, [1.6, 1]);
    pores(b, skin, [450, 580], flank(-0.36), 30, [1.6, 1]);
    // Four stays spread from the pod to the belly.
    for (const [s, l] of [[448, -44], [556, 52]])
      limb(
        b,
        [
          [s, side * 12, -48, 2.6, 5],
          [s + l * 0.4, side * 30, -47, 2.2, 4.4],
          [s + l * 0.9, side * 47, -37, 1.8, 3.8],
          [s + l, side * 52, -12, 1.4, 3],
        ],
        { up: [0, 0, -1], steps: 4, flank: orchid },
      );
  });
}

// The flat stern is ribbed like the underside of a mushroom, above and below
// the line of light, and small jets for close work stand in two rows of the ribs.
function stern(b: HullBuilder) {
  for (const up of [1, -1])
    for (let i = -22; i <= 22; i++) {
      const x = i / 23.4,
        h = height(996, x, up),
        y = x * beam(996);
      if (h < 4.4) continue;
      const jets = i % 4 === 2 || i % 4 === -2;
      const w = i % 4 ? 0.5 : 1.1,
        d = i % 4 ? 998 : 999.2;
      // Where a jet stands, the rib stops short above it.
      const [a, c] = [up * (jets && h > 10 ? (3.4 + h) * 0.5 + 3 : 3.4), up * (h - 1)];
      const q = (s: number, v: number, z: number) => spot([s, y + v, z]);
      b.quad(q(d, -w, a), q(d, w, a), q(d, w, c), q(d, -w, c), i % 4 ? dusk : silver);
      for (const e of [-w, w]) b.quad(q(996, e, a), q(d, e, a), q(d, e, c), q(996, e, c), dusk);
      b.quad(q(996, -w, c), q(996, w, c), q(d, w, c), q(d, -w, c), pewter);
      if (!jets || h < 10) continue;
      const jet = (r: number, s: number) => Array.from({ length: 10 }, (_, k) => spot([s, y + r * Math.cos((k * Math.PI) / 5), up * (3.4 + h) * 0.5 + r * Math.sin((k * Math.PI) / 5)]));
      b.shell([jet(3.1, 996), jet(2.9, 999), jet(2.3, 999), jet(2, 997)], pewter);
      b.shell([jet(2, 997.4), jet(0.01, 997.4)], sap, { glow: 1.5 });
    }
}

function geometry() {
  const b = new HullBuilder();
  const muzzles: Vec3[] = [];
  shellOf(b, 1);
  shellOf(b, -1);
  shield(b, 1);
  shield(b, -1);

  feathers(b);
  fittings(b);
  keelPod(b);
  stern(b);

  // What lies between them: a dark core, and the one thin line of light.
  b.shell(
    stops(plan, 40, 20, 990).map((s) => {
      const h = beam(s) * 0.962,
        g = part(s);
      return ring(s, [
        [-h, 0],
        [-h * 0.5, -g],
        [h * 0.5, -g],
        [h, 0],
        [h * 0.5, g],
        [-h * 0.5, g],
      ]);
    }),
    umbra,
  );
  slab(b, 984, 999, 0, 306, -2.6, 2.6, sap, { round: 2.4, bevel: 3, glow: 1.5 });
  slab(b, 992, 1000, 0, 286, -1.1, 1.1, dew, { round: 1, bevel: 1, glow: 1.7 });

  both((side) => {
    for (const [i, s] of ports.entries()) {
      const r = 2.2 + i * 0.2;
      muzzles.push(needle(b, s - 6, side * (beam(s) - 1), 0, r, 44 + i * 3));
    }
    // Light in the valleys between the flutes, strongest at the stern.
    for (const x of [0.2, 0.6])
      tube(
        b,
        Array.from({ length: 12 }, (_, i): P3 => {
          const s = 740 + (254 * i) / 11;
          return [s, side * x * beam(s), height(s, x, 1) + 0.1];
        }),
        [0.1, 0.7, 1.2],
        sap,
        { n: 5, glow: 1.3 },
      );

    // The sickles, half as long as the ship, above and below.
    const upper = sickle(
      b,
      [
        [744, side * 26, 4, 8, 17],
        [756, side * 46, 44, 7, 15],
        [784, side * 66, 102, 4.6, 11],
        [762, side * 84, 154, 4, 11],
        [676, side * 100, 194, 3.6, 10],
        [540, side * 108, 214, 3, 9],
        [392, side * 104, 208, 2, 6.4],
        [262, side * 92, 180, 0.3, 0.6],
      ],
      [560, side * 88, 110],
      { up: [1, 0, -0.4], steps: 5, teeth: 34, tooth: 24, lit: 0.16 },
    );
    spur(b, 784, side * 57, 76, 6, 4);
    const lower = sickle(
      b,
      [
        [748, side * 30, 2, 8, 17],
        [762, side * 66, -30, 7, 14],
        [790, side * 122, -50, 4.6, 10],
        [768, side * 174, -62, 4, 9],
        [682, side * 210, -69, 3.6, 8],
        [548, side * 226, -71, 3, 7],
        [402, side * 218, -67, 2, 5.4],
        [274, side * 194, -58, 0.3, 0.6],
      ],
      [570, side * 130, -56],
      { up: [1, 0, 0.4], steps: 5, teeth: 34, tooth: 24, lit: 0.16 },
    );
    spur(b, 794, side * 118, -49, 6, 4);
    for (const [line, first] of [[upper, 0.16], [lower, 0.12]] as const)
      for (const t of [first, 0.36, 0.52, 0.68]) cuff(b, line, t, { long: 0.008, wide: 1.18 });

    // Three pairs of limbs lie folded against the belly, tips to the bow.
    for (const [i, root] of [610, 700, 790].entries()) {
      const y = 26 + i * 9,
        z = -22 + i * 1.6;
      const knee = root + 66 - i * 4,
        wide = 62 + i * 24;
      const line = limb(
        b,
        [
          [root + 6, side * (y - 4), z + 14, 6, 8],
          [root + 30, side * (y + 14), z - 14, 5.6, 8],
          [knee, side * wide, z - 15 + i, 4.4, 6.6],
          [knee - 14, side * (wide + 9), z - 12 + i, 4.6, 6.6],
          [knee - 120, side * (wide - 4 - i * 4), z - 12 + i, 4, 6],
          [knee - 236, side * (wide - 16 - i * 9), z - 10 + i * 0.6, 2.8, 4.6],
          [knee - 350, side * (wide - 30 - i * 14), z - 2 + i, 0.3, 0.5],
        ],
        { up: [0, 0, -1], steps: 4, flank: orchid },
      );
      for (const t of [0.13, 0.36, 0.66]) cuff(b, line, t, { long: t < 0.2 ? 0.022 : 0.012 });
      spur(b, knee - 4, side * (wide + 5), z - 13 + i, 4.6, 4);
    }
  });
  return grown(b, muzzles, (s) => (300 - s) / 420);
}

export const model: ShipModel = {
  geometry,
  skin: { seams: 0.06, plates: [7, 3.2], gloss: 1.8, sheen, film: 0.75 },
  glow,
  drives: [
    [0, 0, 20, -200],
    [28, 0, 16, -200],
    [52, 0, 12, -200],
  ],
  close: [
    { label: 'Gun slits', pose: [20, 42, 4, 2.3, 1.2, 120] },
    { label: 'Antennas', pose: [-60, 20, 50, 0.7, 1.15, 220] },
  ],
  guns: { name: 'Particle cannons', bolt: 'plasma', color: 0x9dffc4 },
};
