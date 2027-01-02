import type { Vec3 } from '../../../lib/astro/kepler';
import { black, gold, ice, navy, red, silver, slate, steel, white, type HullBuilder } from '../../aurora/mesh';
import { sides } from '../../aurora/shell';
import { block, spin } from '../../aurora/surfaces';
import { facing, near, onSheet, pipe, stationsOf, type Flat, type Sheet } from './eagle-kit';

const smoke = 0x23415c,
  sky = 0x53cafa,
  suit = 0xb9c4cf;

export type Cockpit = {
  sheet: Sheet;
  /** The level of the glass over a point. */
  crown: (s: number, y: number) => number;
  /** The edge of the glass to port, from the middle line in front to the middle line behind. */
  sill: Flat[];
  /** Each seat from the front, and how much higher than the first it stands. */
  seats: { s: number; up: number }[];
  /** Each hoop: where it stands on the sill, and where it crosses the crown. */
  hoops: [foot: number, head: number][];
  /** Where the shelf behind the last seat starts. */
  shelf: number;
};
/** The whole edge of the glass, both sides. */
export const rimOf = (sill: Flat[]): Flat[] => [
  ...sill,
  ...sill
    .slice(1, -1)
    .reverse()
    .map(([s, y]): Flat => [s, -y]),
];

// A seat, a pilot and lit panels under clear glass. The glass itself is only
// its frame and what shines on it: nothing else of it would be seen.
export function cockpit(b: HullBuilder, { sheet, crown, sill, seats, hoops, shelf: back }: Cockpit) {
  const at = onSheet(sheet),
    front = sill[0][0] + 1.5,
    rear = sill.at(-1)![0] - 2,
    marks = [front, ...sill.slice(2, -2).map((p) => p[0]), rear];
  const over = (s: number, y: number, lift = 0) => at(s, y, crown(s, y) + lift);
  const across = (s: number) => {
    const i = Math.max(
      1,
      sill.findIndex((p) => p[0] >= s),
    );
    const [a, c] = [sill[i - 1], sill[i]];
    return a[1] + ((c[1] - a[1]) * (s - a[0])) / (c[0] - a[0]);
  };
  const r = sheet.unit;
  pipe(
    b,
    rimOf(sill).map(([s, y]) => over(s, y, 0.3)),
    1.5 * r,
    navy,
    { n: 6, closed: true },
  );
  // The hoop leans forward from the sill to the crown, as on the sheet.
  const hoop = (foot: number, head: number, size: number, paint: number, lift = 0) => {
    const half = across(foot);
    pipe(
      b,
      Array.from({ length: 13 }, (_, i) => {
        const a = (Math.PI * i) / 12,
          y = half * Math.cos(a);
        return over(foot + (head - foot) * Math.sin(a), y, lift);
      }),
      size * r,
      paint,
      { n: 6 },
    );
  };
  for (const [foot, head] of hoops) hoop(foot, head, 1.6, navy, 0.2);
  if (!near()) {
    // From afar the glass is a dark shell with the sky in it.
    const rows = stationsOf(marks, 60);
    b.shell(
      rows.map((s) =>
        Array.from({ length: 9 }, (_, i) => {
          const y = across(s) * Math.sin((Math.PI * (i - 4)) / 8);
          return over(s, y, 0.8);
        }),
      ),
      (_, i) => (i === 4 ? sky : smoke),
      { open: true },
    );
    return;
  }
  // The tub.
  const inside = (s: number, z: number, y: number): Vec3 => at(s, y, z);
  const face = (rows: Vec3[][], out: Vec3, paint: number, glow = 0) => b.patch(facing(rows, out), paint, glow);
  const wallRows = stationsOf(marks, 30);
  // The floor climbs with the seats.
  const floor = (x: number) => Math.max(0, Math.min(1, (x - seats[0].s - 20) / 30)) * seats.at(-1)!.up;
  for (const s of sides)
    b.shell(
      (s < 0 ? wallRows : wallRows.slice().reverse()).map((x) => {
        const w = across(x),
          d = Math.min(1, (x - front + 4) / 46),
          up = floor(x);
        return [
          over(x, s * w, -0.6),
          inside(x, -12 - 6 * d + up, s * w * 0.9),
          inside(x, -12 - 38 * d + up, s * w * 0.66),
          inside(x, -12 - 40 * d + up, 0),
        ];
      }),
      (_, i) => (i === 0 ? slate : i === 1 ? navy : black),
      { open: true },
    );
  // Rear bulkhead, parcel shelf and the gear behind the last seat.
  const wide = across(back) - 2,
    high = crown(back, across(back)) - 5;
  face(
    [
      [inside(back + 4, -50, -wide * 0.7), inside(back + 4, -50, wide * 0.7)],
      [inside(back, high, -wide), inside(back, high, wide)],
    ],
    [1, 0, 0],
    slate,
  );
  b.shell(
    stationsOf([back, (back + rear) / 2, rear], 16).map((x) =>
      [-1, -0.5, 0, 0.5, 1].map((k) =>
        inside(x, high + (x - back) * ((crown(rear, 0) - high - 6) / (rear - back)), k * Math.max(2, across(x) - 1.5)),
      ),
    ),
    navy,
    { open: true },
  );
  block(b, ...inside(back + 16, high + 9, 0), 20 * r, 30 * r, 9 * r, slate, { n: 10 });
  for (const s of sides) block(b, ...inside(back + 10, high + 15, 9 * s), 8 * r, 7 * r, 5 * r, steel, { n: 8 });
  for (const [i, { s, up }] of seats.entries()) place(s, up, i === 0);

  // One seat with who sits in it, and the panel in front of them.
  function place(seat: number, up: number, first: boolean) {
    const inside = (s: number, z: number, y: number): Vec3 => at(s, y, z + up);
    // Ejection seat on its rails.
    block(b, ...inside(seat - 4, -34, 0), 32 * r, 27 * r, 9 * r, navy, { n: 10, round: 5 });
    face(
      [
        [inside(seat + 8, -32, -13), inside(seat + 8, -32, 13)],
        [inside(seat + 20, 0, -13), inside(seat + 20, 0, 13)],
        [inside(seat + 23, 15, -8), inside(seat + 23, 15, 8)],
        [inside(seat + 27, 15, -8), inside(seat + 27, 15, 8)],
        [inside(seat + 25, -32, -13), inside(seat + 25, -32, 13)],
      ],
      [1, 0, 1],
      slate,
    );
    block(b, ...inside(seat + 19, 11, 0), 7 * r, 17 * r, 11 * r, steel, { n: 10 });
    for (const s of sides) {
      pipe(b, [inside(seat + 20, -40, s * 12), inside(seat + 26, 13, s * 7)], 1.2 * r, silver, { n: 5 });
      pipe(b, [inside(seat + 21, 17, s * 5), inside(seat + 15, 17.6, s * 3)], 0.9 * r, gold, { n: 5 });
    }
    // The pilot: boots, legs, torso with a harness, arms to the stick and throttle, and a helmet.
    for (const s of sides) {
      pipe(
        b,
        [inside(seat + 4, -25, s * 6), inside(seat - 22, -19, s * 8), inside(seat - 46, -38, s * 8)],
        (k) => [6, 5.4, 4][k] * r,
        suit,
        { n: 8 },
      );
      block(b, ...inside(seat - 51, -38, s * 8), 11 * r, 7 * r, 7 * r, navy, { n: 8 });
      pipe(
        b,
        [inside(seat + 11, -1, s * 15), inside(seat - 2, -17, s * 20), inside(seat - 20, -17, s * (s > 0 ? 22 : 13))],
        (k) => [4.6, 4, 3][k] * r,
        suit,
        { n: 8 },
      );
      pipe(b, [inside(seat + 9, 1, s * 6), inside(seat - 1, -12, s * 4), inside(seat - 1, -25, s * 3)], 1.1 * r, gold, {
        n: 5,
      });
    }
    pipe(
      b,
      [inside(seat + 6, -28, 0), inside(seat + 10, -12, 0), inside(seat + 13, 1, 0)],
      (k) => [10, 12, 9][k] * r,
      suit,
      { n: 10 },
    );
    const head = inside(seat + 11, 11.5, 0);
    spin(
      b,
      [head[0], head[1], head[2] - 8 * r],
      [
        [3.4, -2],
        [6.6, 1.6],
        [8.5, 6],
        [8.8, 9],
        [7.6, 13],
        [4.4, 16],
        [0, 17],
      ].map(([u, v]) => [u * r, v * r]),
      (k, i) => (k > 0 && k < 4 && (i < 4 || i > 11) ? (k === 3 ? white : 0x103a58) : white),
      { axis: 'z', n: 16 },
    );
    // Instrument panel under its hood, side consoles, stick and throttle.
    const board = seat - 65;
    face(
      [
        [inside(board, -26, -19), inside(board, -26, 19)],
        [inside(board - 7, -5, -22), inside(board - 7, -5, 22)],
      ],
      [-1, 0, 1],
      navy,
    );
    block(b, ...inside(board - 9, -1, 0), 20 * r, 42 * r, 6 * r, black, { n: 10 });
    const lit = (y: number, z: number, w: number, h: number, paint: number, glow: number) => {
      const x = (v: number) => board + 0.7 - ((v + 26) / 21) * 7;
      face(
        [
          [inside(x(z - h), z - h, y - w), inside(x(z - h), z - h, y + w)],
          [inside(x(z + h), z + h, y - w), inside(x(z + h), z + h, y + w)],
        ],
        [-1, 0, 1],
        paint,
        glow,
      );
    };
    lit(0, -13.5, 6.4, 5.6, 0x2fd3c4, 0.9);
    for (const s of sides) {
      lit(s * 14, -12.5, 5, 4.4, s > 0 ? 0x4db6ff : 0x37c98a, 0.8);
      for (let i = 0; i < 3; i++) lit(s * (10 + i * 4), -21.5, 1.1, 1, [gold, red, ice][i], 1);
      block(b, ...inside(seat - 18, -19, s * 25), 74 * r, 9 * r, 7 * r, slate, { n: 8 });
      for (let i = 0; i < 4; i++)
        block(b, ...inside(seat - 38 + i * 12, -15, s * 25), 4 * r, 4 * r, 1.4 * r, [ice, gold, ice, 0x37c98a][i], {
          n: 6,
          glow: 0.8,
        });
    }
    pipe(b, [inside(seat - 20, -44, -10), inside(seat - 21, -15, -12)], 1.1 * r, steel, { n: 5 });
    if (!first) return;
    // A dark shelf runs from the top of the panel to the foot of the windscreen.
    face(
      stationsOf([front, front + 9, board - 17, board - 5], 9).map((x) =>
        [-1, -0.5, 0, 0.5, 1].map((k) =>
          inside(x, crown(x, across(x)) - 1.2 + 1.6 * (1 - k * k), k * (across(x) - 0.8)),
        ),
      ),
      [0, 0, 1],
      navy,
    );
    // A head-up display.
    face(
      [
        [inside(board - 14, 2.5, -6), inside(board - 14, 2.5, 6)],
        [inside(board - 8, 10, -5), inside(board - 8, 10, 5)],
      ],
      [-1, 0, 1],
      0x2c8f86,
      0.25,
    );
  }

  // The edge of each pane is dark with its frame behind it, and shines like the rest.
  const feet = hoops.map(([foot]) => foot),
    panes = [front - 2, ...feet].map((from, i) => [from + 3, (feet[i] ?? rear + 2) - 2]);
  for (const s of sides)
    for (const [from, to] of panes)
      face(
        stationsOf([from, (from + to) / 2, to], 9).map((x) =>
          [1, 0.96, 0.91, 0.86].map((k) => over(x, s * k * across(x), 0.35)),
        ),
        [0, 0, 1],
        smoke,
      );
  // What the glass throws back: a long streak on either side and one on the crown.
  const glint = (from: number, to: number, y0: number, y1: number, paint: number, glow: number) => {
    const n = 10;
    face(
      Array.from({ length: n + 1 }, (_, i) => {
        const t = i / n,
          x = from + (to - from) * t,
          slim = Math.sin(Math.PI * t) ** 0.6,
          m = (y0 + y1) / 2,
          h = ((y1 - y0) / 2) * slim;
        const w = across(x);
        return [over(x, (m - h) * w, 0.5), over(x, (m + h) * w, 0.5)];
      }),
      [0, 0, 1],
      paint,
      glow,
    );
  };
  for (const [i, [from, to]] of panes.entries()) {
    const one = from + (i ? 4 : 12),
      other = to - (i === panes.length - 1 ? 8 : 20);
    for (const s of sides) {
      glint(one, other, s * 0.66, s * 0.74, 0xbfe9ff, 0.35);
      if (!i) glint(one + 16, other - 4, s * 0.8, s * 0.83, sky, 0.3);
    }
    glint(one, other, -0.06, 0.05, sky, 0.3);
  }
}
