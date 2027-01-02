import type { Vec3 } from '../../../lib/astro/kepler';
import { at, paint, type Ctx } from '../kit';
import { ENGINE } from './yellowjacket-ii-form';
import { both, lathe, pipe } from './yellowjacket-ii-tools';

// Two engines on ball joints, which swing up to fifteen degrees any way, and a small
// one in each shoulder that burns forwards, to stop her.

const steel = 0x5a636b,
  burnt = 0x3d4146,
  straw = 0x6f6a5e;

/** The lip of a bell lies at station 2, where every drive of the game ends. */
const LIP = 11.6;
export function engines(c: Ctx) {
  both(c, ({ ...c }) => {
    const y = ENGINE.y,
      foot: Vec3 = [at(0), y, ENGINE.z],
      fore: Vec3 = [1, 0, 0],
      n = c.fine ? 36 : 12;
    // The bell in one piece, from the fire out over the lip and forward to the barrel.
    const inside = [
        [0, 15.4],
        [2.4, 15.6],
        [5, 16.6],
        [6, 18.2],
        [6.7, 15],
        [8.4, 10],
        [9.8, 6],
        [10.9, 2.4],
      ],
      outside = [
        [LIP, 2],
        [LIP, 2.6],
        [11.1, 5.4],
        [10.2, 10],
        [9, 15],
        [8, 19.4],
        [7.7, 22],
      ];
    lathe(c, foot, fore, inside, (k) => (k < 2 ? paint.hot : k < 3 ? paint.tar : paint.gap), {
      n,
      glow: (k) => (k < 1 ? 2.4 : k < 2 ? 1.7 : k < 4 ? 0.1 : 0),
    });
    lathe(c, foot, fore, [inside[7], outside[0]], burnt, { n });
    // Petals, every other one in front of its neighbors, and blue and straw from the heat.
    lathe(
      c,
      foot,
      fore,
      outside,
      (k, i) =>
        k === 0
          ? burnt
          : (i >> (c.fine ? 1 : 0)) % 2
            ? [0, burnt, burnt, steel, steel, straw][k]
            : [0, 0x2f3338, 0x2f3338, 0x4b535b, 0x4b535b, 0x5d594f][k],
      { n },
    );
    // The barrel: pumps and chambers under a jacket with two hoops.
    const barrel = [
      [7.7, 21],
      [9.5, 23],
      [9.5, 23],
      [10.1, 24.4],
      [10.1, 24.4],
      [10.1, 27.4],
      [10.1, 27.4],
      [9.6, 28],
      [9.6, 28],
      [9.6, 33.4],
      [9.6, 33.4],
      [10.2, 34],
      [10.2, 34],
      [10.2, 36.6],
      [10.2, 36.6],
      [9.2, 38.4],
      [8.4, 39.6],
    ];
    lathe(
      c,
      foot,
      fore,
      barrel,
      (k) => (k < 2 ? burnt : k < 6 ? paint.shaded : k < 10 ? paint.haze : k < 14 ? paint.shaded : steel),
      { n },
    );
    // The ball, polished, and the socket that it turns in.
    lathe(
      c,
      [at(ENGINE.pivot), y, ENGINE.z],
      fore,
      Array.from({ length: 7 }, (_, i) => {
        const a = Math.PI * (0.2 + (0.42 * i) / 6);
        return [11.2 * Math.sin(a), -11.2 * Math.cos(a)];
      }),
      0x8a949b,
      { n },
    );
    lathe(
      c,
      foot,
      fore,
      [
        [11, 49],
        [11.5, 47.6],
        [12.4, 47],
        [12.4, 47],
        [12.9, 48],
        [12.9, 50.4],
        [12.9, 50.4],
        [12.7, 52.4],
      ],
      (k) => (k < 2 ? paint.gap : paint.shaded),
      { n },
    );
    if (!c.fine) return;
    // Bolts round the socket.
    for (let i = 0; i < 16; i++) {
      const t = (i * Math.PI) / 8,
        [u, v] = [Math.cos(t), Math.sin(t)];
      lathe(
        c,
        [at(49.2), y + 12.8 * u, ENGINE.z + 12.8 * v],
        [0, u, v],
        [
          [0.6, 0],
          [0.5, 0.36],
          [0, 0.4],
        ],
        paint.pale,
        { n: 6 },
      );
    }
    // Four rams across the joint, and the hoses that bend with it.
    for (let i = 0; i < 4; i++) {
      const t = ((i + 0.5) * Math.PI) / 2,
        ray = (s: number, r: number, turn = 0): Vec3 => [
          at(s),
          y + r * Math.cos(t + turn),
          ENGINE.z + r * Math.sin(t + turn),
        ];
      pipe(c, [ray(48.4, 12.2), ray(42.6, 12)], 0.95, paint.pale, 9);
      pipe(c, [ray(43, 12), ray(36, 11.3)], 0.5, 0xc9d2d7, 8);
      lathe(
        c,
        ray(35.4, 10),
        [0, Math.cos(t), Math.sin(t)],
        [
          [1.3, 0],
          [1.2, 1.7],
          [0, 1.8],
        ],
        steel,
        { n: 10 },
      );
      for (const d of [0.3, 0.42])
        pipe(
          c,
          [ray(49, 11.6, d), ray(45.6, 12.1, d), ray(41, 11.6, d), ray(36.6, 10, d)],
          0.3,
          d < 0.4 ? paint.tar : straw,
          5,
        );
      // A pipe along the barrel, down to the throat.
      pipe(c, [ray(33.6, 10, 0.78), ray(28.6, 10.3, 0.78), ray(23.4, 10.2, 0.78), ray(21.4, 8.6, 0.78)], 0.5, steel, 6);
    }
    // Hoops that hold the petals.
    for (const [s, r] of [
      [7.4, 10.75],
      [14, 9.25],
    ])
      lathe(
        c,
        foot,
        fore,
        [
          [r, s - 0.5],
          [r + 0.4, s - 0.3],
          [r + 0.4, s + 0.3],
          [r - 0.2, s + 0.5],
        ],
        steel,
        { n },
      );
  });
}

/** In the fronts of her engine housings. Where a jet takes in air, she puts out fire. */
export function brakes(c: Ctx) {
  both(c, (c) => {
    const foot: Vec3 = [at(149.4), ENGINE.y, -5],
      fore: Vec3 = [1, -0.07, -0.05],
      n = c.fine ? 30 : 8;
    // A dark scorched collar, and a bell in it.
    lathe(
      c,
      foot,
      fore,
      [
        [8.1, -1.4],
        [7.9, 2.2],
        [7.9, 2.2],
        [7.3, 3.3],
        [6.3, 3.3],
        [6.3, 3.3],
        [5.6, 1.6],
      ],
      (k) => (k < 1 ? paint.shaded : k < 4 ? steel : paint.gap),
      { n },
    );
    lathe(
      c,
      foot,
      fore,
      [
        [3.6, 1.6],
        [3.9, 3],
        [4.7, 5],
        [5.5, 7.4],
        [5.9, 9.6],
        [5.9, 9.6],
        [5.4, 9.6],
        [5.4, 9.6],
        [4.9, 7.2],
        [3.7, 4.4],
        [2.6, 3.4],
        [2.6, 3.4],
        [0, 3.1],
      ],
      (k, i) => (k < 4 ? ((i >> 1) % 2 ? steel : 0x4b535b) : k < 6 ? burnt : k < 9 ? paint.tar : paint.ember),
      { n, glow: (k) => (k > 9 ? 0.16 : 0) },
    );
  });
}
