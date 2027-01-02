import { spaceNavyGeometry } from '../../space-navy/hulls';
import { glazing, tower } from '../navy-yard';
import {
  add,
  around,
  board,
  causeway,
  crane,
  dice,
  drum,
  light,
  moor,
  paint,
  face,
  spread,
  tank,
  tone,
  TURN,
  shed,
  type BaseModel,
  type Berthed,
  type P,
  type StationKit,
} from './kit';

// Holy Loch, the boat base behind the Moon. Somebody towed a rock here because a
// rock keeps quiet, and cut four pens into the side of it. Two roofs stand open.
// The lamps in there are red, so that nobody has to wait for their eyes.

/** The pens: where each is, whether its roof is open, and who lies in it. */
const pens = [
  { x: -330, open: false },
  { x: -110, open: true, number: '33' },
  { x: 110, open: true },
  { x: 330, open: false, number: '35' },
];
const QUAY = 60,
  MOUTH = -290,
  R = 84;
const boat = (number: string, x: number, y: number, z = -6, yaw = -Math.PI / 2): Berthed => ({
  ship: 'barracuda-ii',
  number,
  at: [x, y, z],
  yaw,
});
const outside = boat('32', -560, -210, -40, -Math.PI / 2 - 0.16);
const stone = [0x47464a, 0x4c4a4c, 0x52504f, 0x5a5652],
  dim = 0xff2a14;

/** Where something hit it, long before anybody lived here. */
const crater = (a: number, b: number) =>
  (
    [
      [4.05, 0.95, 0.2],
      [5.6, 0.8, 0.24],
      [5.1, 0.62, 0.13],
      [3.3, 1.5, 0.26],
    ] as const
  ).reduce((sum, [u, v, r]) => {
    const d = Math.hypot((a - u) * Math.sin(b), b - v) / r;
    return sum + (d < 1 ? 0.1 * (1 - d * d) : d < 1.5 ? -0.028 * (1.5 - d) * 2 : 0);
  }, 0);
/** The rock: a long hill with a wall cut into its front. */
function rock(k: StationKit) {
  const [n, m] = [72, 32];
  const at = (i: number, j: number): P => {
    const a = (2 * Math.PI * (i % n)) / n,
      b = (Math.PI * j) / m,
      bump =
        1 +
        0.2 * Math.sin(3 * a + 1.3) * Math.sin(2 * b) +
        0.13 * Math.sin(7 * a - 2 * b) * Math.sin(b) +
        0.05 * Math.sin(17 * a + 5 * b) * Math.sin(11 * b - 3 * a) * Math.sin(b) +
        0.03 * (dice((i % n) * 31 + j * 7) - 0.5) * Math.sin(b) -
        crater(a, b);
    const p: P = [
      590 * bump * Math.sin(b) * Math.cos(a),
      330 + 330 * bump * Math.sin(b) * Math.sin(a),
      250 * bump * Math.cos(b) + 30,
    ];
    // The wall with the pens is cut flat, as far as they reach.
    if (p[1] < QUAY && Math.abs(p[0]) < 500 && p[2] < 150) p[1] = QUAY;
    return p;
  };
  for (let j = 0; j < m; j++)
    for (let i = 0; i < n; i++)
      k.quad(
        at(i, j),
        at(i, j + 1),
        at(i + 1, j + 1),
        at(i + 1, j),
        stone[Math.floor(1.6 + 1.5 * Math.sin(i * 0.31 + 1.7 * Math.sin(j * 0.4)) + 0.9 * dice(i * 7 + j * 3))],
        0.011,
      );
}

function pen(k: StationKit, { x, open }: (typeof pens)[number], i: number) {
  const ribs = 7,
    long = QUAY - MOUTH,
    arc = (y: number, r: number, from: number, to: number, n: number): P[] =>
      Array.from({ length: n + 1 }, (_, j) => {
        const a = from + ((to - from) * j) / n;
        return [x + r * Math.cos(a), y, r * Math.sin(a) + 8];
      });
  // Two quays along it, with a red lamp under every rib.
  for (const s of [-1, 1]) {
    k.box(x + s * (R - 6), (QUAY + MOUTH) / 2, -18, 26, long, 50, tone.iron);
    k.box(x + s * (R - 20), (QUAY + MOUTH) / 2, 8.4, 3, long, 1, tone.yellow);
    const wall = face([x + s * (R - 19.4), 0, -18], [0, -s, 0], [0, 0, 1]);
    for (let j = 0; j < 12; j++) paint(k, wall, -s * (MOUTH + 18 + j * 29), 9, 13, 5, dim, 1, 1.6);
  }
  // What lies here is seen from above as a dark shape, because the trough under it is lit.
  k.quad(
    [x - R + 20, MOUTH + 4, -46],
    [x + R - 20, MOUTH + 4, -46],
    [x + R - 20, QUAY, -46],
    [x - R + 20, QUAY, -46],
    0x8c2415,
    open ? 0.42 : 0.2,
  );
  // The back wall, lit red, with a door in it.
  k.quad([x - R, QUAY - 1, -50], [x + R, QUAY - 1, -50], [x + R, QUAY - 1, 90], [x - R, QUAY - 1, 90], 0x6a2018, 0.35);
  k.quad([x - 16, QUAY - 3, 8], [x + 16, QUAY - 3, 8], [x + 16, QUAY - 3, 40], [x - 16, QUAY - 3, 40], tone.amber, 0.9);
  for (let j = 0; j <= ribs; j++) {
    const y = MOUTH + (long * j) / ribs;
    if (open) {
      // The roof is in two halves that stand away to either side.
      for (const s of [-1, 1]) {
        const hinge: P = [x + s * (R + 4), y, 16];
        const half = Array.from({ length: 6 }, (_, q): P => {
          const a = 0.12 + (q / 5) * 1.25;
          return [hinge[0] + s * 74 * Math.sin(a) * 0.35, y, hinge[2] + 88 * Math.sin(a)];
        });
        k.rail(half, [0, 1, 0], 6, 7, tone.shaded);
      }
    } else k.rail(arc(y, R + 2, 0, Math.PI, 9), [0, 1, 0], 7, 8, j === 0 ? tone.yellow : tone.shaded);
    if (j === ribs) break;
    const [y0, y1] = [y + 3, y + long / ribs - 3];
    if (open) {
      for (const s of [-1, 1]) {
        const p = (q: number, yy: number): P => {
          const a = 0.12 + (q / 4) * 1.25;
          return [x + s * (R + 4) + s * 74 * Math.sin(a) * 0.35, yy, 16 + 88 * Math.sin(a)];
        };
        for (let q = 0; q < 4; q++)
          k.quad(p(q, y0), p(q, y1), p(q + 1, y1), p(q + 1, y0), j % 2 ? tone.iron : tone.tar);
      }
    } else {
      // One plate in five is a window, and that is red as well.
      const [a, b] = [arc(y0, R, 0, Math.PI, 8), arc(y1, R, 0, Math.PI, 8)];
      for (let q = 0; q < 8; q++) {
        const lit = (q + j * 3 + i) % 5 === 2;
        k.quad(a[q], a[q + 1], b[q + 1], b[q], lit ? dim : (q + j) % 2 ? tone.iron : tone.tar, lit ? 0.9 : 0);
      }
    }
  }
  // Its number over the mouth, and a lamp to either side of it.
  const sign = face([x, MOUTH - 7, -34], [1, 0, 0], [0, 0.5, 1]);
  k.box(x, MOUTH - 2, -34, 58, 6, 26, tone.tar);
  for (let j = 0; j <= i; j++) paint(k, sign, (j - i / 2) * 9, 0, 4, 17, tone.white, 2);
  for (const s of [-1, 1]) light(k, [x + s * (R + 2), MOUTH - 8, 6], 2.2, s > 0 ? tone.green : tone.red);
}

export const holyLoch: BaseModel = {
  at: [2700, 1420, -2200],
  turn: TURN,
  ships: [boat('33', -110, -150), boat('35', 330, -150), outside],
  build(k) {
    rock(k);
    pens.forEach((one, i) => pen(k, one, i));
    // One boat lies outside, at a pier of her own, for everybody's nerves.
    const [root] = moor(k, outside, 'port', 62);
    causeway(k, add(root, [0, 150, 0]), add(root, [0, -120, 0]), 38, { lit: false });
    causeway(k, add(root, [0, 150, 0]), [-400, 90, -20], 38, { lit: false });
    // On top: a shop, a tower with few windows, and a crane that can lift a reactor.
    k.box(-60, 250, 268, 460, 190, 16, tone.iron);
    shed(k, [-170, 250, 276], 190, 110, 46, 5, tone.shaded, tone.iron);
    shed(k, [60, 300, 276], 150, 70, 34, 4, tone.shaded, tone.iron);
    crane(k, [60, 190, 276], 120, 190, -1.9, tone.haze);
    const up = tower(
      k,
      232,
      250,
      [
        [200, 64, 64, 18],
        [330, 52, 52, 15],
        [335, 70, 70, 20],
        [352, 64, 64, 18],
      ],
      tone.shaded,
    );
    glazing(k, up, 2, [0, 1, 7], 0.2, 0.8, dim, 1.2);
    k.tube([232, 250, 352], [232, 250, 430], 2.4, tone.pale, { r2: 1, sides: 6 });
    light(k, [232, 250, 433], 2.4, tone.red, 0.4);
    for (let i = 0; i < 3; i++) {
      tank(k, [420 + i * 58, 210 + i * 34, 150 - i * 34], 30, tone.shaded, tone.iron);
      k.tube([420 + i * 58, 210 + i * 34, 120 - i * 34], [400 + i * 50, 250 + i * 34, 60 - i * 34], 4, tone.iron, {
        sides: 5,
      });
    }
    drum(k, [-430, 250, 215], [0.9, -0.35, 0.1], 30, 170, { hue: tone.shaded, lit: 0.5 });
    // A wire net with floats in front of it. Nothing has ever come, and it is mended every spring.
    const float = (i: number): P => [-760 + i * 101, -640 + 90 * Math.cos(i * 0.42), -150];
    for (let i = 0; i < 16; i++) {
      k.ball(...float(i), 7, i % 2 ? tone.orange : tone.white);
      if (i < 15 && i !== 8)
        for (const z of [0, -40, -80])
          k.tube(add(float(i), [0, 0, z]), add(float(i + 1), [0, 0, z]), 0.9, tone.iron, { sides: 3 });
      k.tube(float(i), add(float(i), [0, 0, -84]), 0.9, tone.iron, { sides: 3 });
    }
    board(k, 'HOLY LOCH', [330, -200, -270], 46, { back: 0x14171b, ink: 0xc9d1d6, rim: tone.iron });
    for (const s of [-1, 1]) k.tube([330 + s * 90, -190, -262], [330 + s * 70, 90, -60], 4, tone.iron, { sides: 5 });
    for (let i = 0; i < 9; i++)
      light(k, around([0, 330, 40], 560, 3.4 + i * 0.45, 150 - 30 * (i % 3)), 2, tone.red, i / 9);
  },
  squads: [
    {
      // She backs out of sight and comes home again. Nobody says where she was.
      name: 'The Tautog',
      shape: () => spaceNavyGeometry('barracuda-ii', 'flight', '36'),
      plan: {
        speed: 30,
        stops: [
          { at: [110, -150, -6], nose: -Math.PI / 2, wait: 60, burn: 0 },
          { at: [110, -900, -30], nose: -Math.PI / 2, turn: 120, speed: 16 },
          { at: [200, -2300, -700], nose: -Math.PI / 2, turn: 500, speed: 44 },
          { at: [2600, -2500, -900], nose: 0, turn: 900, speed: 60 },
          { at: [2900, 300, -700], nose: Math.PI, turn: 700, speed: 44 },
          { at: [900, -900, -330], nose: Math.PI * 1.2, turn: 260, speed: 22 },
          { at: [110, -700, -6], nose: -Math.PI / 2, turn: 90, speed: 9 },
        ],
      },
      flyers: [[0, 0, 0]],
    },
    {
      name: 'Harbor boats',
      shape: 'boat',
      plan: {
        speed: 13,
        stops: [
          { at: [-480, -420, -60], turn: 40 },
          { at: [520, -420, -60], turn: 40 },
          { at: [540, -330, -60], turn: 30 },
          { at: [-250, -340, -60], turn: 30, speed: 6 },
        ],
      },
      flyers: spread(3, 168),
    },
  ],
};
