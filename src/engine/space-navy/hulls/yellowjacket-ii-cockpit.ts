import type { Vec3 } from '../../../lib/astro/kepler';
import { ease } from '../../classes/kit';
import { at, paint, sides, type Ctx } from '../kit';
import { canopyHalf, gray } from './yellowjacket-ii-body';
import { top } from './yellowjacket-ii-form';
import { both, lathe, lid, pipe, rounded, sheet } from './yellowjacket-ii-tools';

// Two seats under one long canopy. The crown of the glass is gilded against the sun.
// The sides are so clear that only their frame is drawn.

const gold = 0xa8741f,
  suit = 0x66735a,
  seatTone = 0x2b3036,
  screen = [0x58e0a0, 0x62c8ff, 0xffb347];

const AFT = 145.4,
  FORE = 198.4;
const crown = (s: number) =>
  ease(
    [
      [AFT, 20.2],
      [151, 22],
      [159, 22.5],
      [171, 21],
      [182, 17.4],
      [190, 13.4],
      [195.6, 9.8],
      [FORE, 7.6],
    ],
    Math.max(AFT, Math.min(FORE, s)),
  )[1];
const sill = (s: number) => top(s, canopyHalf(s));
/** A spot on the glass: round from the port sill at 0, over the crown, to the other at 1. */
function glass(s: number, t: number, lift = 0): Vec3 {
  const round = (v: number) => Math.sign(v) * Math.abs(v) ** (2 / 2.25),
    a = Math.PI * t,
    z0 = sill(s);
  return [
    at(s),
    (canopyHalf(s) + lift) * round(Math.cos(a)),
    z0 + (Math.max(0.3, crown(s) - z0) + lift) * round(Math.sin(a)),
  ];
}
const along = (s0: number, s1: number, n: number) => Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n);

export function cockpit(c: Ctx) {
  const pane = (s0: number, s1: number, t0: number, t1: number, n: number, hex: number, glow: number, lift = 0) => {
    const rows = along(s0, s1, n).map((s) => along(t0, t1, c.fine ? 14 : 5).map((t) => glass(s, t, lift)));
    sheet(c, rows, [0, 0, 1], hex, glow);
  };
  // The bulkhead that ends the canopy, seen from astern.
  lid(
    c,
    along(0, 1, c.fine ? 12 : 6).map((t) => glass(AFT + 0.3, t)),
    [-1, 0, 0],
    gray.top,
  );
  if (!c.fine) {
    pane(AFT, FORE, 0, 1, 7, gold, 0.2);
    for (const s of [AFT + 1, 168, 186])
      sheet(
        c,
        [s - 0.8, s + 0.8].map((v) => along(0, 1, 6).map((t) => glass(v, t, 0.3))),
        [0, 0, 1],
        paint.shaded,
      );
    return;
  }
  const [EDGE, HIGH] = [0.25, 0.75];
  pane(147, 167.4, EDGE, HIGH, 7, gold, 0.14);
  pane(168.8, 185.6, EDGE, HIGH, 7, gold, 0.14);
  // The gilding from inside, which one sees through the clear side across from it.
  for (const [s0, s1] of [
    [147, 167.4],
    [168.8, 185.6],
  ])
    sheet(
      c,
      along(s0, s1, 4).map((s) => along(EDGE, HIGH, 8).map((t) => glass(s, t, -0.2))),
      [0, 0, -1],
      0x6b4c1c,
      0.05,
    );
  // The frame: both sills, a bar on each side along the gilded part, and hoops.
  const bar = (s0: number, s1: number, t: number, r: number, n = 9) =>
    pipe(
      c,
      along(s0, s1, n).map((s) => glass(s, t, 0.1)),
      r,
      paint.shaded,
      8,
    );
  for (const t of [0, 1]) bar(AFT, FORE, t, 0.62, 14);
  for (const t of [EDGE, HIGH]) bar(147, 186, t, 0.34);
  for (const t of [EDGE + 0.06, HIGH - 0.06])
    pipe(
      c,
      along(186, 197.6, 6).map((s) => glass(s, t, 0.1)),
      0.34,
      paint.shaded,
      8,
    );
  for (const [s, lean, r] of [
    [AFT + 0.8, 0, 0.9],
    [168.1, 0, 0.6],
    [186, 2.4, 0.68],
  ])
    pipe(
      c,
      along(0, 1, 18).map((t) => glass(s + lean * Math.sin(Math.PI * t) * -1 + lean * 0.5, t, 0.12)),
      r,
      paint.shaded,
      8,
    );

  // The tub.
  const floor = (s: number) => (s < 167 ? 3.6 : 1.8),
    walls = along(AFT + 0.6, 197, 16);
  both(c, (c) => {
    sheet(
      c,
      walls.map(
        (s) =>
          [
            [at(s), canopyHalf(s) - 0.5, sill(s) + 0.1],
            [at(s), Math.max(0.2, canopyHalf(s) - 1), sill(s) - 1.6],
            [at(s), Math.max(0.2, canopyHalf(s) - 1.5), Math.min(sill(s) - 1.6, floor(s))],
          ] as Vec3[],
      ),
      [0, -1, 0],
      0x565f66,
      0.03,
    );
    // A shelf with switches along each side.
    for (const [s0, s1, z] of [
      [149, 166, 8.2],
      [170, 186, 6.2],
    ]) {
      const w = canopyHalf((s0 + s1) / 2) - 1;
      rounded(c, at((s0 + s1) / 2), w - 1, z - 1.8, s1 - s0, 2.2, 3.6, 0x3a4148, { n: 10 });
      for (let i = 0; i < 6; i++)
        c.b.box(
          at(s0 + 3 + i * 2.1),
          w - 1 + 0.5 * ((i % 3) - 1),
          z + 0.12,
          0.7,
          0.4,
          0.3,
          [paint.white, screen[0], paint.alarm, screen[2]][i % 4],
          i % 2 ? 0.9 : 0.2,
        );
    }
  });
  const across = (s: number, z: number, w: number): Vec3[] => [
    [at(s), -w, z],
    [at(s), w, z],
  ];
  sheet(c, [across(AFT + 0.6, 3.6, 5.6), across(167, 3.6, 5.8)], [0, 0, 1], seatTone);
  sheet(c, [across(167, 1.8, 5.8), across(197, 1.8, 1)], [0, 0, 1], seatTone);
  // Behind the second seat: a wall with two bottles of air and a coil of hose.
  lid(
    c,
    along(0, 1, 12).map((t) => glass(AFT + 0.7, t)),
    [1, 0, 0],
    0x4a5259,
  );
  sheet(c, [across(AFT + 0.7, 3, 6.2), across(AFT + 0.7, sill(AFT + 0.7) + 0.2, 6.2)], [1, 0, 0], 0x4a5259);
  for (const k of sides)
    pipe(
      c,
      [
        [at(AFT + 2), k * 3.6, 9],
        [at(AFT + 2), k * 3.6, 14.4],
      ],
      1.15,
      k > 0 ? 0xe9eef0 : 0x6fa86a,
      12,
    );

  for (const [s, z, rear] of [
    [158, 6.4, 1],
    [178, 4.4, 0],
  ]) {
    seat(c, s, z);
    pilot(c, s, z, rear ? 0.16 : 0);
    panel(c, s + (rear ? 10.6 : 10.2), z, rear === 1);
  }
}

/** A seat that leaves with the whole front of her, so it needs no rocket: only a good back. */
function seat(c: Ctx, s: number, z: number) {
  const x = at(s);
  rounded(c, x + 1, 0, z - 0.8, 6.4, 5.6, 1.7, seatTone, { n: 14 });
  // The back leans, and ends in a rest for the head.
  const slab = (t0: number, t1: number, w: number, hex: number, thick = 0.9) => {
    const lean = (t: number, d: number): [number, number] => [x - 2.6 - 0.24 * t - d, z + t];
    const ring = (t: number): Vec3[] => {
      const [f, h] = lean(t, 0),
        [a] = lean(t, thick);
      return [
        [a, -w * 0.84, h],
        [f, -w, h],
        [f, w, h],
        [a, w * 0.84, h],
      ];
    };
    c.b.shell([ring(t0), ring(t1)], hex);
    sheet(
      c,
      [
        [ring(t1)[0], ring(t1)[1]],
        [ring(t1)[3], ring(t1)[2]],
      ],
      [0, 0, 1],
      hex,
    );
  };
  slab(-1, 6.6, 2.9, seatTone, 1.3);
  slab(6.2, 9.8, 1.9, 0x40474e, 1.7);
  // The loop that one pulls.
  for (const k of sides)
    pipe(
      c,
      [
        [x - 3.6, k * 0.9, z + 9.6],
        [x - 3.7, k * 0.9, z + 10.8],
        [x - 3.7, 0, z + 11.2],
      ],
      0.26,
      (i) => (i ? paint.tar : paint.yellow),
      6,
    );
  for (const k of sides)
    sheet(
      c,
      [
        [
          [x - 2.9, k * 0.8 - 0.25, z + 1],
          [x - 2.9, k * 0.8 + 0.25, z + 1],
        ],
        [
          [x - 4, k * 0.8 - 0.25, z + 6],
          [x - 4, k * 0.8 + 0.25, z + 6],
        ],
      ],
      [1, 0, 0],
      0x8b9299,
    );
}
function pilot(c: Ctx, s: number, z: number, look: number) {
  const x = at(s),
    n = 14;
  // Hips to neck, flat as a person is, and leaning back into the seat.
  lathe(
    c,
    [x - 0.9, 0, z],
    [-0.16, 0, 1],
    [
      [1.5, -0.1],
      [2, 0.5],
      [1.9, 1.8],
      [2.15, 3.6],
      [2.3, 4.9],
      [1.7, 5.9],
      [0.9, 6.3],
    ],
    (k) => (k === 2 || k === 3 ? 0x4d5846 : suit),
    { n, squash: 1.18 },
  );
  const h: Vec3 = [x - 1.5, 0, z + 7.9];
  lathe(
    c,
    [h[0], 0, h[2] - 1.9],
    [0, 0, 1],
    [
      [1.15, 0],
      [1.25, 0.5],
      [1.25, 0.9],
    ],
    0xb8c0c4,
    { n },
  );
  // The helmet, white with a yellow stripe, and a gilded visor that is down.
  const ball = Array.from({ length: 9 }, (_, i) => [
    1.72 * Math.sin((Math.PI * i) / 8),
    -1.76 * Math.cos((Math.PI * i) / 8),
  ]);
  lathe(c, h, [0, 0, 1], ball, (_, i) => (i === 3 || i === 10 ? paint.yellow : paint.white), { n: 16 });
  const visor = along(-0.5, 0.62, 5).map((e) =>
    along(-1.15, 1.15, 8).map((a): Vec3 => [
      h[0] + 1.84 * Math.cos(e) * Math.cos(a + look),
      1.84 * Math.cos(e) * Math.sin(a + look),
      h[2] + 1.84 * Math.sin(e),
    ]),
  );
  sheet(c, visor, [1, 0, 0], 0x3a2a10, 0.05);
  both(c, (c) => {
    pipe(
      c,
      [
        [x - 1.6, 2.3, z + 5],
        [x - 1, 3.4, z + 4.2],
        [x + 0.6, 3.7, z + 1.8],
        [x + 3.6, 2.9, z + 1.5],
        [x + 4.4, 2.5, z + 1.7],
      ],
      [0.85, 0.9, 0.78, 0.6, 0.6],
      (k) => (k > 2 ? paint.tar : suit),
      8,
    );
    pipe(
      c,
      [
        [x - 0.4, 1.1, z + 0.7],
        [x + 2.6, 1.5, z + 1],
        [x + 5.2, 1.7, z + 0.4],
        [x + 7.2, 1.6, z - 1.6],
      ],
      [1.1, 1, 0.8, 0.6],
      (k) => (k > 1 ? paint.tar : suit),
      8,
    );
  });
  // A hose from the chest to the shelf, and the two sticks.
  pipe(
    c,
    [
      [x + 1, 0.6, z + 3.6],
      [x + 2.2, 1.6, z + 2.6],
      [x + 1.6, 3.6, z + 2.2],
      [x + 0.4, 5, z + 1.6],
    ],
    0.3,
    0x8b9299,
    6,
  );
  for (const k of sides)
    pipe(
      c,
      [
        [x + 4.5, k * 2.5, z - 1],
        [x + 4.6, k * 2.5, z + 2.4],
      ],
      0.3,
      paint.tar,
      6,
    );
}
/** What they look at: screens under a hood, and for the pilot a glass that writes over the view ahead. */
function panel(c: Ctx, s: number, z: number, rear: boolean) {
  const x = at(s),
    w = rear ? 4.6 : 4.2,
    lo = z - 1.4,
    hi = z + (rear ? 5 : 4);
  const face = (y: number, t: number, off = 0): Vec3 => [x - 0.5 + 1.2 * t - off, y, lo + (hi - lo) * t];
  for (const way of [-1, 1])
    sheet(
      c,
      [
        [face(-w, 0), face(w, 0)],
        [face(-w * 0.9, 1), face(w * 0.9, 1)],
      ],
      [way, 0, 0],
      0x23282d,
    );
  const shows = (y0: number, y1: number, t0: number, t1: number, hex: number, glow = 0.85) => {
    sheet(
      c,
      [
        [face(y0 - 0.14, t0 - 0.03, 0.05), face(y1 + 0.14, t0 - 0.03, 0.05)],
        [face(y0 - 0.14, t1 + 0.03, 0.05), face(y1 + 0.14, t1 + 0.03, 0.05)],
      ],
      [-1, 0, 0],
      0x0c0f12,
    );
    sheet(
      c,
      [
        [face(y0, t0, 0.1), face(y1, t0, 0.1)],
        [face(y0, t1, 0.1), face(y1, t1, 0.1)],
      ],
      [-1, 0, 0],
      0x12333a,
      0.35,
    );
    // A few lines of what is on it.
    const line = (a: number, b: number, t: number, thick = 0.035) =>
      sheet(
        c,
        [
          [face(a, t, 0.16), face(b, t, 0.16)],
          [face(a, t + thick, 0.16), face(b, t + thick, 0.16)],
        ],
        [-1, 0, 0],
        hex,
        glow,
      );
    const h = t1 - t0,
      wide = y1 - y0;
    for (const [a, b, v] of [
      [0.1, 0.55, 0.84],
      [0.1, 0.8, 0.68],
      [0.1, 0.4, 0.52],
      [0.5, 0.9, 0.3],
      [0.1, 0.9, 0.12],
    ])
      line(y0 + wide * a, y0 + wide * b, t0 + h * v);
  };
  shows(1.3, w - 0.7, 0.4, 0.9, screen[0]);
  shows(-w + 0.7, -1.3, 0.4, 0.9, screen[1]);
  shows(-1, 1, 0.24, 0.84, screen[2]);
  for (let i = 0; i < 5; i++)
    sheet(
      c,
      [
        [face(-2.6 + i * 1.2, 0.1, 0.08), face(-2 + i * 1.2, 0.1, 0.08)],
        [face(-2.6 + i * 1.2, 0.17, 0.08), face(-2 + i * 1.2, 0.17, 0.08)],
      ],
      [-1, 0, 0],
      i === 2 ? paint.alarm : paint.warm,
      1,
    );
  // The hood over them.
  const hood = [
    [-1.4, 0.15],
    [0.6, 0.55],
    [3.4, 0.1],
  ].map(([d, up]) =>
    along(-1, 1, 8).map((t): Vec3 => [x + 0.8 + d, t * (w + 0.2 - Math.max(0, d) * 0.3), hi + up - 1.1 * t * t]),
  );
  sheet(c, hood, [0, 0, 1], gray.glare);
  if (rear) return;
  const g = (y: number, u: number): Vec3 => [x + 2.4 - 0.55 * u, y, hi + 0.5 + u];
  pipe(c, [g(-1.5, 0), g(-1.5, 3), g(1.5, 3), g(1.5, 0)], 0.14, paint.tar, 5);
  for (const [a, b, u] of [
    [-1, -0.35, 1.5],
    [0.35, 1, 1.5],
    [-0.2, 0.2, 1.5],
    [-0.7, 0.7, 0.7],
    [-0.5, 0.5, 2.3],
  ])
    sheet(
      c,
      [
        [g(a, u), g(b, u)],
        [g(a, u + 0.12), g(b, u + 0.12)],
      ],
      [-1, 0, 0],
      screen[0],
      1.3,
    );
}
