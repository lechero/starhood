import { glazing, tower } from '../navy-yard';
import {
  add,
  around,
  board,
  causeway,
  dice,
  drum,
  light,
  mix,
  moor,
  octagon,
  pad,
  posed,
  radome,
  ring,
  shed,
  slab,
  spread,
  still,
  sub,
  tank,
  tone,
  TURN,
  unit,
  type BaseModel,
  type Berthed,
  type P,
  type StationKit,
} from './kit';
import { spaceHulls } from '../../space-navy/hulls';

// Adak, the listening post at Callisto. Forty-eight masts stand in a ring and hear
// everything that is said between here and Saturn. Most of it is about food. The lamp
// on each mast flashes after the one before it, so that light runs round all day.

const RING: P = [-60, 110, -20],
  /** The outer masts and the inner ones. */
  FAR = 445,
  NEAR = 340,
  MASTS = 48;
const bainbridge: Berthed = { ship: 'decatur-ii', number: '96', at: [700, -40, -40], yaw: Math.PI / 2 + 0.16 };
const grayling: Berthed = { ship: 'barracuda-ii', number: '37', at: [-745, 10, -60], yaw: Math.PI / 2 - 0.3 };
const frost = 0xcfe0e8;

/** A great dish on a yoke, which looks the way it is told. */
function ear(k: StationKit, at: P, r: number, way: P) {
  const out = unit(way),
    back = add(at, out, -r * 0.16);
  k.dish(at, out, r, r * 0.3, tone.white, tone.haze);
  const tip = add(at, out, r * 0.78);
  ring(3, (a) => {
    const side: P = [Math.cos(a), Math.sin(a), 0],
      foot = add(add(at, side, r * 0.72), out, r * 0.18);
    k.tube(foot, tip, r * 0.014, tone.pale, { sides: 4 });
  });
  k.ball(...tip, r * 0.06, tone.iron);
  light(k, add(tip, out, r * 0.09), 2.2, tone.red, dice(r));
  // Ribs on its back, and the house with the gears.
  k.lathe(
    back,
    out,
    [
      [0, -r * 0.3, tone.iron, 0],
      [r * 0.2, -r * 0.28],
      [r * 0.24, -r * 0.05, tone.shaded, 0],
      [r * 0.5, r * 0.18],
    ],
    tone.iron,
    { steps: 14 },
  );
  k.pod(...add(at, [0, 0, -r * 0.72]), r * 0.5, r * 0.4, r * 0.44, tone.haze);
  for (const s of [-1, 1])
    k.tube(add(at, [s * r * 0.22, 0, -r * 0.55]), add(back, [s * r * 0.2, 0, 0]), r * 0.05, tone.pale, { sides: 6 });
}

export const adak: BaseModel = {
  at: [2760, 1430, -2380],
  turn: TURN,
  ships: [bainbridge, grayling],
  build(k) {
    const mid = (up: number): P => [RING[0], RING[1], RING[2] + up];
    // The floor of it is a wheel of girders, so that nothing hums which should not.
    ring(24, (a, i) => {
      k.tube(around(mid(0), 120, a), around(mid(0), FAR + 24, a), i % 2 ? 2.2 : 3.6, i % 2 ? tone.shaded : tone.haze, {
        sides: 4,
      });
      if (i % 2 === 0) k.tube(around(mid(-34), 130, a), around(mid(-4), FAR, a), 2, tone.shaded, { sides: 4 });
    });
    for (const [r, thick, hue] of [
      [FAR, 7, tone.haze],
      [NEAR, 6, tone.haze],
      [230, 4, tone.shaded],
      [FAR + 24, 3, tone.yellow],
    ] as const)
      k.pipe(
        Array.from({ length: 72 }, (_, i) => around(mid(0), r, (i * Math.PI) / 36)),
        thick,
        hue,
        { sides: 5, closed: true },
      );
    // The masts lean out a little, and wires run from one to the next.
    const head = (i: number, t = 1): P => around(mid(118 * t), FAR + 16 * t, (i / MASTS) * 2 * Math.PI),
      low = (i: number, t = 1): P => around(mid(78 * t), NEAR + 10 * t, (i / 24) * 2 * Math.PI);
    for (let i = 0; i < MASTS; i++) {
      k.tube(head(i, 0), head(i), 3, i % 2 ? tone.white : tone.pale, { sides: 5, r2: 1.1 });
      k.tube(head(i, 0.5), around(mid(0), FAR - 34, (i / MASTS) * 2 * Math.PI), 0.8, tone.shaded, { sides: 3 });
      light(k, add(head(i), [0, 0, 3]), 2.4, tone.amber, 1 - i / MASTS);
      for (const t of [0.42, 0.7, 0.97]) k.tube(head(i, t), head(i + 1, t), 0.7, frost, { sides: 3 });
    }
    for (let i = 0; i < 24; i++) {
      k.tube(low(i, 0), low(i), 3.4, tone.haze, { sides: 5, r2: 1.4 });
      for (const t of [0.5, 0.97]) k.tube(low(i, t), low(i + 1, t), 0.8, frost, { sides: 3 });
      if (i % 3 === 0) light(k, add(low(i), [0, 0, 3]), 1.6, tone.red, i / 24);
    }
    // In the middle is a house with no windows but for the watch on top, who look at nothing all night.
    slab(k, octagon(mid(10), 250, 230, 66), 34, tone.deck, tone.haze);
    const up = tower(
      k,
      RING[0],
      RING[1],
      [
        [-10, 150, 130, 38],
        [34, 138, 120, 35],
        [38, 96, 84, 24],
        [66, 88, 76, 22],
        [70, 104, 92, 27],
        [88, 98, 86, 25],
      ],
      tone.haze,
    );
    glazing(k, up, 4, [0, 1, 2, 3, 4, 5, 6, 7], 0.24, 0.8, tone.amber, 1.2);
    for (const [x, y, r] of [
      [-96, -74, 24],
      [98, -66, 28],
      [92, 78, 20],
      [-94, 76, 22],
    ] as const)
      radome(k, add(mid(12 + r * 0.8), [x, y, 0]), r);
    k.tube(mid(108), mid(190), 2.6, tone.pale, { r2: 1, sides: 6 });
    light(k, mid(193), 3, tone.red, 0.2);
    for (const a of [-1.57, 1.57]) causeway(k, around(mid(-6), 118, a), around(mid(-6), FAR + 30, a), 34);

    // Three ears behind it, for what comes from farther off.
    const gallery: [P, P] = [
      [-640, 640, 20],
      [560, 690, 20],
    ];
    causeway(k, ...gallery, 46);
    ear(k, [-500, 660, 210], 150, [-0.25, -0.62, 0.75]);
    ear(k, [-90, 690, 190], 118, [0.1, -0.7, 0.7]);
    ear(k, [320, 700, 220], 150, [0.35, -0.6, 0.72]);
    for (const [x, r] of [
      [-500, 150],
      [-90, 118],
      [320, 150],
    ] as const)
      k.truss([x, 664, 40], [x, 668, 200 - r * 0.9], 30, tone.haze, { bays: 3, rod: 2 });
    causeway(k, around(mid(-6), FAR + 30, 1.57), [-60, 644, 10], 34);
    tank(k, [470, 620, 92], 36, frost, tone.haze);
    tank(k, [552, 640, 88], 36, tone.white);
    // To the east lies the destroyer, and to the west the boat that is not there.
    const [aft, fore] = moor(k, bainbridge, 'port', 84);
    causeway(k, add(aft, sub(aft, fore), 0.5), add(fore, sub(fore, aft), 0.5), 38);
    causeway(k, around(mid(-10), FAR + 26, -0.16), mix(aft, fore, 0.5), 38);
    const [root] = moor(k, grayling, 'starboard', 74);
    causeway(k, add(root, [-18, -60, 0]), add(root, [26, 90, 0]), 34, { lit: false });
    causeway(k, root, around(mid(-10), FAR + 26, 3.3), 34, { lit: false });
    // Where people live: two halls in front, under a meter of ice, with a shed for the bicycles.
    for (const [x, z] of [
      [-330, -150],
      [170, -150],
    ] as const) {
      drum(k, [x, -330, z], 'x', 44, 290, { hue: frost, band: tone.orange });
      k.tube([x, -296, z + 20], around(mid(-10), FAR, x < 0 ? -2.15 : -1.05), 9, tone.pale, { sides: 8 });
    }
    drum(k, [-80, -330, -150], 'x', 24, 190, { hue: tone.pale });
    pad(k, [430, -400, -140], 62, '1');
    k.truss([330, -350, -150], [378, -372, -146], 18, tone.haze, { bays: 2 });
    shed(k, [-80, -400, -168], 90, 36, 24, 3, tone.orange);
    board(k, 'ADAK', [-80, -520, -250], 104, { rim: frost });
    for (const s of [-1, 1])
      k.tube([-80 + s * 120, -490, -230], [-80 + s * 130, -350, -180], 4, tone.haze, { sides: 5 });
  },
  pieces: () => [still(posed(spaceHulls.mudskipper.far!(), [430, -400, -138], [-0.5, -1, 0]))],
  squads: [
    {
      name: 'The watch',
      shape: 'fighter',
      plan: {
        speed: 170,
        bank: 1,
        stops: [
          { at: [-1700, -900, 300], turn: 460 },
          { at: [1700, -1000, 300], turn: 460 },
          { at: [1900, 1400, 420], turn: 460 },
          { at: [-1700, 1400, 420], turn: 460 },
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
        speed: 11,
        stops: [
          { at: [-560, -470, -120], turn: 50 },
          { at: [350, -560, -120], turn: 50 },
          { at: [600, -430, -120], turn: 50 },
          { at: [560, -290, -120], turn: 50, speed: 6 },
          { at: [330, -250, -230], turn: 50 },
          { at: [-520, -250, -230], turn: 50 },
        ],
      },
      flyers: spread(3, 210),
    },
  ],
};
