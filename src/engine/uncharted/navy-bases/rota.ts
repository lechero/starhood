import { spaceHulls } from '../../space-navy/hulls';
import { glazing, radar, tower } from '../navy-yard';
import {
  add,
  arm,
  board,
  causeway,
  coat,
  collars,
  crane,
  dice,
  face,
  floor,
  light,
  octagon,
  pad,
  paint,
  posed,
  radome,
  shed,
  slab,
  spread,
  still,
  tank,
  tone,
  towards,
  TURN,
  wings,
  word,
  type BaseModel,
  type Berthed,
  type P,
  type StationKit,
} from './kit';

// Rota, the forward base at Mars. It is a guest there, by treaty: a curved mole with
// three destroyers on its outer side. A yellow line runs across it. On this side the
// mole is gray, on that side it is red, and a customs man from Phobos sits in a hut.

const MIDDLE: P = [0, 860, 0],
  R = 1000,
  /** Half as wide as the mole is, and how thick. */
  HALF = 46,
  THICK = 42;
/** A place on the mole: so far round it from the middle, and so far out from its axis. */
const on = (a: number, out = 0, up = 0): P => [
  MIDDLE[0] + (R + out) * Math.sin(a),
  MIDDLE[1] - (R + out) * Math.cos(a),
  up,
];
const FROM = -0.86,
  TO = 0.94,
  LINE = 0.32;
const mars = 0xa04a33,
  ochre = 0xc98a5a;
/** The piers between the ships, and who lies at them: with her stern to the mole. */
const PIERS = [-0.56, -0.28, 0.0];
const OUT = 330;
const lie = (number: string, a: number): Berthed => ({
  ship: 'decatur-ii',
  number,
  at: on(a, 262, 6),
  yaw: a - Math.PI / 2,
});
const ships = [lie('100', -0.69), lie('101', -0.41), lie('103', -0.13)];

function mole(k: StationKit) {
  const n = 30;
  for (let i = 0; i < n; i++) {
    const [a, b] = [FROM + ((TO - FROM) * i) / n, FROM + ((TO - FROM) * (i + 1)) / n],
      theirs = a >= LINE - 0.01,
      [side, top, lit] = theirs ? [mars, 0x6b3a2c, 0.7] : [tone.haze, tone.deck, 1];
    k.quad(on(a, HALF), on(b, HALF), on(b, -HALF), on(a, -HALF), top);
    k.quad(on(a, -HALF, -THICK), on(b, -HALF, -THICK), on(b, HALF, -THICK), on(a, HALF, -THICK), tone.shaded);
    for (const [s, glow] of [
      [1, lit],
      [-1, lit * 0.8],
    ] as const) {
      k.quad(on(a, s * HALF, -12), on(b, s * HALF, -12), on(b, s * HALF), on(a, s * HALF), side);
      // Lit decks below the edge.
      const span = Math.hypot(...[0, 1].map((j) => on(b, s * HALF)[j] - on(a, s * HALF)[j]));
      k.patch(
        [
          [on(a, s * (HALF - 3), -THICK), on(b, s * (HALF - 3), -THICK)],
          [on(a, s * (HALF - 3), -12), on(b, s * (HALF - 3), -12)],
        ],
        tone.shaded,
        -glow,
        false,
        false,
        (j, c) => [(i + c) * Math.round(span / 7), j * 4],
      );
    }
    // A white line along both edges, and bollards.
    for (const s of [-1, 1])
      k.quad(
        on(a, s * (HALF - 6), 0.3),
        on(b, s * (HALF - 6), 0.3),
        on(b, s * (HALF - 8), 0.3),
        on(a, s * (HALF - 8), 0.3),
        theirs ? ochre : tone.white,
        coat(1),
      );
    if (i % 2)
      for (const s of [-1, 1])
        light(k, on(a, s * (HALF - 3), 4), 1.5, theirs ? tone.amber : tone.flood, theirs ? i / 9 : undefined);
  }
  for (const a of [FROM, TO])
    k.quad(on(a, -HALF, -THICK), on(a, HALF, -THICK), on(a, HALF), on(a, -HALF), a < 0 ? tone.haze : mars);
  // The yellow line, as wide as the treaty says: 2.4 meters. And a bar across it, which is up.
  const over = floor(on(LINE, 0, 0.5), LINE);
  paint(k, over, 0, 0, 8, HALF * 2, tone.yellow, 2);
  for (let j = 0; j < 6; j++) paint(k, over, 0, (j - 2.5) * 15, 8, 6, tone.tar, 3);
  k.box(...on(LINE + 0.022, 24, 9), 15, 13, 18, ochre, LINE);
  k.box(...on(LINE + 0.022, 17.4, 11), 9, 0.6, 7, tone.amber, LINE, 1.5);
  k.tube(on(LINE - 0.012, 20, 4), on(LINE - 0.012, 12, 34), 1, tone.white, { sides: 4 });
}

function pier(k: StationKit, a: number, theirs = false) {
  const [root, tip] = [on(a, HALF + 2, -12), on(a, OUT, -12)];
  causeway(k, root, tip, 40, { hue: theirs ? mars : tone.haze });
  slab(k, octagon(add(tip, [0, 0, 4]), 54, 54, 16), 30, tone.deck, theirs ? mars : tone.yellow);
  light(k, add(tip, [0, 0, 11]), 3, theirs ? tone.amber : tone.green, a + 1);
  return (out: number) => on(a, out, -2);
}

export const rota: BaseModel = {
  at: [2870, 1600, -2460],
  turn: TURN,
  level: 0.5,
  ships,
  build(k) {
    mole(k);
    for (const a of PIERS) pier(k, a);
    // Each of the three is held from the pier on her own port side, or from the mole's first crane if she is the first.
    ships.forEach((ship, i) => {
      for (const { tip } of collars(ship, 'port')) {
        const out = Math.hypot(tip[0] - MIDDLE[0], tip[1] - MIDDLE[1]) - R;
        arm(k, on(PIERS[i] - 20 / (R + out), out, -2), tip, 6.5);
      }
    });
    // On their side there is a pier too. It waits for a ship of the Mars Navy, with its arms drawn in.
    pier(k, 0.56, true);
    for (const s of [-1, 1])
      for (const out of [150, 250])
        arm(k, on(0.56 + (s * 18) / R, out, -2), on(0.56 + (s * 74) / R, out, 0), 6.5, false);
    const hall = on(0.74, 0, 0);
    slab(k, octagon([hall[0], hall[1], 52], 120, 84, 24), 52, 0x7d4230, mars);
    const sign = towards(add(hall, [0, -48, 26]), 0.55);
    for (let i = 0; i < 6; i++) paint(k, sign, (i - 2.5) * 17, 0, 9, 13, tone.amber, 2, 1.1);
    k.lathe(
      [hall[0], hall[1], 52],
      'z',
      Array.from({ length: 7 }, (_, i) => [40 * Math.cos((i * Math.PI) / 12), 30 * Math.sin((i * Math.PI) / 12)]),
      ochre,
      { steps: 18, crease: 4, glow: 0.011 },
    );
    light(k, add(hall, [0, 0, 92]), 3, tone.amber, 0.5);
    for (let i = 0; i < 3; i++) tank(k, on(0.88 + (i - 1) * 0.03, -84 - (i % 2) * 40, -8), 26, ochre, mars);

    // On ours: sheds, a crane at each pier, and the office in the middle of it all.
    for (const [a, w] of [
      [-0.77, 120],
      [-0.5, 130],
      [-0.2, 120],
    ] as const) {
      const at = on(a, -16);
      k.pod(at[0], at[1], 15, w, 38, 30, tone.haze, { angle: a, along: 'x', round: 0.3 });
      const front = face(on(a, 4), [Math.cos(a), Math.sin(a), 0], [0, 0, 1]);
      for (let i = 0; i < 5; i++)
        paint(
          k,
          front,
          (i - 2) * w * 0.18,
          11,
          w * 0.12,
          17,
          i % 2 ? tone.amber : tone.tar,
          2,
          i % 2 ? 0.85 : undefined,
        );
    }
    for (const a of [-0.62, -0.34, -0.06]) crane(k, on(a, 14), 92, 118, a - Math.PI / 2 + 0.3);
    const office = on(0.14, -4);
    const up = tower(
      k,
      office[0],
      office[1],
      [
        [0, 96, 78, 22],
        [64, 82, 66, 19],
        [68, 54, 46, 13],
        [128, 44, 40, 12],
        [132, 78, 74, 21],
        [152, 72, 68, 20],
        [176, 36, 34, 10],
      ],
      tone.haze,
    );
    glazing(k, up, 4, [0, 1, 2, 3, 4, 5, 6, 7], 0.18, 0.84, tone.glass, 1.1);
    for (const u of [0.14, 0.42, 0.7]) glazing(k, up, 0, [0, 1, 2, 6, 7], u, u + 0.14, tone.amber, 1);
    for (const i of [1, 3, 5, 7]) radar(k, up, 2, i, 0.8, 0.6);
    k.tube([office[0], office[1], 176], [office[0], office[1], 246], 2.4, tone.pale, { r2: 1, sides: 6 });
    light(k, [office[0], office[1], 249], 2.6, tone.red, 0.2);
    // The light at the end of the mole, in red and white. Ships find this place by radar, but they like it.
    const end = on(FROM + 0.045, 0);
    k.lathe(
      end,
      'z',
      [
        [26, 0, tone.haze, 0],
        [26, 12],
        [17, 14, tone.white, 0],
        [15.6, 48, 0xc8362a, 0],
        [14, 82, tone.white, 0],
        [12.6, 116, 0xc8362a, 0],
        [11, 150, tone.iron, 0],
        [18, 152],
        [18, 157],
        [10, 158, tone.amber, 1.9],
        [10, 174, 0xc8362a, 0],
        [13, 175],
        [0, 192],
      ],
      tone.white,
      { steps: 14 },
    );
    light(k, add(end, [0, 0, 166]), 9, tone.flood, 0.6);
    // Inside the curve it is quiet: tanks, a landing place and the wings that feed it all.
    for (let i = 0; i < 4; i++) {
      tank(k, on(-0.66 + i * 0.075, -116 - (i % 2) * 34, -6), 32, i % 2 ? tone.pale : tone.white);
      k.tube(on(-0.66 + i * 0.075, -HALF, -24), on(-0.66 + i * 0.075, -100, -16), 4, tone.orange, { sides: 5 });
    }
    pad(k, on(-0.28, -150, 0), 70, '1');
    pad(k, on(-0.06, -160, 0), 70, '2');
    for (const a of [-0.28, -0.06]) k.truss(on(a, -HALF, -18), on(a, -88, -14), 20, tone.haze, { bays: 3 });
    for (const s of [-1, 1]) wings(k, [s * 330 - 60, 470, 130], 420, 170);
    k.truss([-60, 430, 90], on(0.0, -60, -20), 22, tone.haze, { bays: 14 });
    k.truss([-420, 462, 126], [300, 462, 126], 12, tone.iron, { bays: 30 });
    radome(k, [-60, 440, 150], 30);
    board(k, 'ROTA', [-120, -560, -190], 104, { rim: tone.orange });
    k.truss([-120, -520, -150], on(-0.13, 30, -40), 20, tone.haze, { bays: 12 });
    // The name again on the deck, for the treaty inspector, who comes by air.
    word(k, floor(on(0.235, 2, 0.5), 0.235), 'EARTH', 20, tone.white, { shadow: false });
    word(k, floor(on(0.415, 2, 0.5), 0.415), 'MARS', 20, ochre, { shadow: false });
    for (let i = 0; i < 9; i++)
      k.box(...on(0.45 + i * 0.016, 26 - 18 * (i % 2), 7), 13, 15, 14, dice(i) < 0.5 ? ochre : mars, 0.5);
    shed(k, add(on(0.02, -24), [0, 0, 0]), 60, 24, 18, 3, tone.pale);
  },
  pieces: () => [still(posed(spaceHulls.mudskipper.far!(), on(-0.28, -150, 2), [0.4, -1, 0]))],
  squads: [
    {
      // The mail goes over to Phobos and the customs man comes back with it.
      name: 'The mail',
      shape: 'lander',
      plan: {
        speed: 80,
        bank: 0.3,
        stops: [
          { at: on(-0.06, -160, 2), nose: 1.2, wait: 26, burn: 0.1 },
          { at: on(-0.06, -160, 190), nose: 1.2, turn: 60, speed: 15, burn: 1 },
          { at: [1500, 300, 260], turn: 420, speed: 70 },
          { at: [4200, 3600, 1400], turn: 900, speed: 200, burn: 1.3 },
          { at: [-1400, 3800, 900], turn: 900, speed: 150 },
          { at: [-700, 500, 240], turn: 200, speed: 40, burn: 0.6 },
          { at: on(-0.06, -160, 150), nose: 1.2, turn: 40, speed: 12, burn: 0.9 },
        ],
      },
      flyers: spread(2, 110),
    },
    {
      name: 'The watch',
      shape: 'fighter',
      plan: {
        speed: 180,
        bank: 1,
        stops: [
          { at: [-1900, -1000, -560], turn: 460 },
          { at: [1500, -1100, -560], turn: 460 },
          { at: [1700, 1100, -420], turn: 460 },
          { at: [-1800, 1200, -420], turn: 460 },
        ],
      },
      flyers: [
        [0, 0, 0],
        [0.24, 34, -5],
      ],
    },
    {
      name: 'Harbor boats',
      shape: 'boat',
      plan: {
        speed: 12,
        stops: [
          { at: on(-0.84, 430, -40), turn: 40 },
          { at: on(-0.41, 560, -40), turn: 120 },
          { at: on(0.1, 470, -40), turn: 60 },
          { at: on(0.18, 380, -40), turn: 40, speed: 6 },
          { at: on(-0.28, 480, -30), turn: 120 },
        ],
      },
      flyers: spread(3, 150),
    },
  ],
};
