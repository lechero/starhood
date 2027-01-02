import { spaceHulls } from '../../space-navy/hulls';
import { glazing, tower } from '../navy-yard';
import {
  aboard,
  add,
  arm,
  around,
  board,
  causeway,
  collars,
  crane,
  dice,
  disc,
  drum,
  floor,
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
  tank,
  tone,
  TURN,
  type BaseModel,
  type Berthed,
  type P,
  type StationKit,
} from './kit';

// Ulithi, where a whole fleet can lie behind the Earth: a ring of small islands with
// the carrier Wasp in its lagoon. The Navy painted the islands the color of sand. One
// of them, Mog Mog, has palm trees under glass, and no officer has ever set foot on it.

/** Half of the ring, across and away from the visitor, and how many islands it has. */
const WIDE = 930,
  DEEP = 690,
  ISLES = 18;
/** The glow of what has no plates, and is not ice. */
const SMOOTH = 0.011;
const sand = 0xd9c594,
  wet = 0xb59f70,
  palm = 0x3f9455,
  sea = 0x49c6c9;
/** The way in is at the front, between two islands with towers. */
const GAP = [13, 14];
const isle = (i: number): P => {
  const a = (i / ISLES) * 2 * Math.PI + 0.06;
  return [WIDE * Math.cos(a), DEEP * Math.sin(a), 16 * Math.sin(3 * a)];
};
type Use = 'tanks' | 'shed' | 'garden' | 'pad' | 'dome' | 'crates' | 'tower';
const uses: Use[] = [
  'crates',
  'tanks',
  'shed',
  'pad',
  'dome',
  'tanks',
  'shed',
  'crates',
  'tanks',
  'pad',
  'garden',
  'shed',
  'tower',
  'tower',
  'tower',
  'tanks',
  'shed',
  'dome',
];

const wasp: Berthed = { ship: 'yorktown-ii', number: '18', at: [70, 60, 30], yaw: 0.14 };
const porter: Berthed = { ship: 'decatur-ii', number: '104', at: [-420, -290, 0], yaw: 0.3 };
const lawrence: Berthed = { ship: 'decatur-ii', number: '106', at: [1160, -170, 10], yaw: Math.PI / 2 - 0.12 };

/** An island: a slab with a beach round it and whatever it is for. */
function island(k: StationKit, i: number) {
  const at = isle(i),
    big = uses[i] === 'garden' ? 1.5 : 1,
    shore = (r: number, up: number) =>
      Array.from({ length: 11 }, (_, j) =>
        around(at, r * big * (1 + 0.16 * (dice(i * 17 + j) - 0.5)), (j / 11) * 2 * Math.PI, up),
      );
  slab(k, shore(92, 0), 20, wet, tone.haze, SMOOTH);
  slab(k, shore(78, 5), 6, sand, sand, SMOOTH);
  k.lathe(
    add(at, [0, 0, -20]),
    'z',
    [
      [0, -46, tone.iron, 0],
      [26, -40],
      [40, -16, tone.shaded, 0],
      [70 * big, 0],
    ],
    tone.shaded,
    { steps: 12 },
  );
  for (let j = 0; j < 4; j++)
    light(
      k,
      around(at, 88 * big, j * 1.57 + 0.4, 3),
      1.6,
      j % 2 ? tone.flood : tone.amber,
      j % 2 ? undefined : dice(i * 5 + j),
    );
  const on = (x: number, y: number, z = 6): P => add(at, [x, y, z]);
  switch (uses[i]) {
    case 'tanks':
      for (const [x, y] of [
        [-34, -18],
        [30, -26],
        [0, 32],
      ])
        tank(k, on(x, y, 32), 27, (i + x) % 2 ? tone.pale : tone.white);
      k.pipe([on(-34, -18, 8), on(0, 0, 8), on(30, -26, 8)], 4, tone.orange, { sides: 5 });
      break;
    case 'shed':
      shed(k, on(0, 18), 104, 42, 28, 4);
      shed(k, on(-8, -34), 74, 30, 20, 3, tone.pale);
      crane(k, on(52, -24), 74, 88, i * 1.3);
      break;
    case 'crates':
      for (let j = 0; j < 22; j++)
        k.box(
          ...on(-48 + (j % 6) * 19, -34 + Math.floor(j / 6) * 22, 7 + 12 * (dice(i * 9 + j) < 0.4 ? 1 : 0)),
          16,
          18,
          24,
          [tone.orange, tone.pale, tone.rust, tone.blue, palm][Math.floor(dice(j * 3 + i) * 5)],
        );
      break;
    case 'pad':
      pad(k, on(0, 0, 14), 62, String(i % 10), { deep: 8 });
      break;
    case 'dome':
      radome(k, on(-6, 10, 50), 46);
      radome(k, on(48, -36, 26), 20);
      break;
    case 'tower': {
      const up = tower(
        k,
        at[0],
        at[1],
        [
          [at[2] + 4, 60, 60, 17],
          [at[2] + 86, 44, 44, 13],
          [at[2] + 90, 62, 62, 18],
          [at[2] + 108, 56, 56, 16],
        ],
        tone.haze,
      );
      glazing(k, up, 2, [0, 1, 2, 3, 4, 5, 6, 7], 0.2, 0.84, tone.glass, 1.1);
      light(k, on(0, 0, 118), 5, i === GAP[0] ? tone.red : i === GAP[1] ? tone.green : tone.amber, i === 12 ? 0.3 : 0);
      break;
    }
    case 'garden': {
      // Mog Mog: a beach, a pool, a bar, and glass over all of it.
      const ground = floor(on(0, 0, 1));
      disc(k, ground, 0, 0, 104, 0xead9a8, 1, 24);
      disc(k, ground, 26, -18, 44, tone.white, 2, 20);
      k.fan(
        Array.from({ length: 20 }, (_, j) =>
          ground(26 + 40 * Math.cos((j * Math.PI) / 10), -18 + 32 * Math.sin((j * Math.PI) / 10), 1),
        ),
        sea,
        0.5,
      );
      for (let j = 0; j < 15; j++) {
        const a = j * 2.4,
          foot = on(88 * Math.sqrt(dice(j + 3)) * Math.cos(a) - 12, 88 * Math.sqrt(dice(j + 3)) * Math.sin(a) + 14, 2);
        if (Math.hypot(foot[0] - at[0] - 26, foot[1] - at[1] + 18) < 46) continue;
        const top = add(foot, [5 * Math.cos(a), 5 * Math.sin(a), 20 + 9 * dice(j)]);
        k.tube(foot, top, 1.5, 0x8a6a45, { sides: 4, r2: 1 });
        ring(
          6,
          (q) =>
            k.quad(
              top,
              add(top, [6 * Math.cos(q - 0.4), 6 * Math.sin(q - 0.4), 3]),
              add(top, [14 * Math.cos(q), 14 * Math.sin(q), -3]),
              add(top, [6 * Math.cos(q + 0.4), 6 * Math.sin(q + 0.4), 3]),
              j % 3 ? palm : 0x56ab62,
            ),
          j,
        );
      }
      k.box(...on(-52, -50, 9), 42, 16, 14, 0xb5653a);
      k.box(...on(-52, -50, 18), 52, 26, 3, tone.yellow);
      k.box(...on(-52, -58.5, 10), 34, 1, 7, tone.amber, 0, 1.6);
      // The glass is not there to be seen, so only its ribs are.
      for (let j = 0; j < 8; j++) {
        const a = (j * Math.PI) / 8;
        k.pipe(
          Array.from({ length: 11 }, (_, q) =>
            around(on(0, 0, 0), 112 * Math.cos((q * Math.PI) / 10), a, 2 + 70 * Math.sin((q * Math.PI) / 10)),
          ),
          1.2,
          tone.white,
          { sides: 4 },
        );
      }
      for (const [r, z] of [
        [112, 2],
        [97, 36],
        [56, 62],
      ] as const)
        k.pipe(
          Array.from({ length: 24 }, (_, q) => around(on(0, 0, 0), r, (q * Math.PI) / 12, z)),
          1.3,
          tone.white,
          { sides: 4, closed: true },
        );
      break;
    }
  }
}

export const ulithi: BaseModel = {
  at: [3270, 1990, -2840],
  turn: TURN,
  ships: [wasp, porter, lawrence],
  build(k) {
    for (let i = 0; i < ISLES; i++) {
      island(k, i);
      if (i === GAP[0]) continue;
      const [a, b] = [isle(i), isle((i + 1) % ISLES)],
        way = mix(a, b, 0.5),
        cut = 62 / Math.hypot(b[0] - a[0], b[1] - a[1]);
      causeway(k, add(mix(a, b, cut), [0, 0, -14]), add(mix(a, b, 1 - cut), [0, 0, -14]), 32, { lit: i % 2 === 0 });
      if (i % 3 === 0) k.ball(...add(way, [0, 0, 8]), 7, tone.orange);
    }
    // Two piers from the far side reach out to the carrier and hold her.
    const held = collars(wasp, 'port');
    held.forEach(({ tip, out }, n) => {
      const root = add(tip, out, n ? 130 : 105),
        from = isle(n ? 3 : 6);
      arm(k, root, tip, 12);
      const head = add(root, out, 24);
      k.lathe(
        add(head, [0, 0, -30]),
        'z',
        [
          [0, 0, tone.iron, 0],
          [40, 6],
          [44, 18, tone.haze, 0],
          [44, 46, tone.yellow, 0],
          [42, 50, tone.deck, 0],
          [0, 50],
        ],
        tone.haze,
        { steps: 14 },
      );
      causeway(k, add(head, out, 30), add(from, [0, -70, -12]), 48);
      crane(k, add(head, [10, 12, 20]), 100, 130, -1.5);
      drum(k, add(mix(head, from, 0.5), [0, 0, 44]), 'x', 20, 70);
    });
    // The destroyers: one in the lagoon, one outside it that is about to go.
    moor(k, porter, 'starboard', 74).forEach((root, n) =>
      causeway(k, root, add(isle(11 + n), [0, 60, -10]), 32, { lit: false }),
    );
    const roots = moor(k, lawrence, 'port', 66);
    causeway(k, add(roots[0], [0, -40, 0]), add(roots[1], [0, 40, 0]), 36);
    // An eight-sided raft in the middle of the far side, with the admiral's house.
    const house: P = [-120, DEEP + 150, 40];
    slab(k, octagon(house, 300, 150, 40), 22, tone.deck, tone.haze);
    const up = tower(
      k,
      house[0],
      house[1],
      [
        [42, 120, 80, 22],
        [110, 104, 68, 20],
        [114, 130, 92, 26],
        [134, 122, 86, 24],
        [138, 60, 50, 14],
        [190, 50, 40, 12],
      ],
      tone.haze,
    );
    glazing(k, up, 2, [0, 1, 2, 3, 4, 5, 6, 7], 0.2, 0.84, tone.glass, 1.1);
    for (const u of [0.2, 0.5]) glazing(k, up, 0, [0, 1, 7], u, u + 0.16, tone.amber, 1);
    radome(k, [house[0] + 104, house[1], 72], 26);
    radome(k, [house[0] - 108, house[1], 66], 20);
    causeway(k, add(house, [0, -76, -14]), add(isle(5), [20, 70, -12]), 40);
    board(k, 'ULITHI', [-560, -780, -40], 96, { rim: sand });
    for (const s of [-1, 1])
      k.tube([-560 + s * 130, -760, -60], add(isle(s < 0 ? 11 : 12), [0, -40, -30]), 5, tone.haze, { sides: 5 });
    // Buoys mark the way in, red on one side and green on the other.
    for (let i = 0; i < 5; i++)
      for (const s of [-1, 1]) {
        const at: P = [40 + s * 120, -640 - i * 120, -i * 24];
        k.lathe(
          at,
          'z',
          [
            [0, -14, tone.iron, 0],
            [7, -8, s > 0 ? tone.green : tone.red, 0],
            [7, 2],
            [3, 12],
            [0, 13],
          ],
          tone.iron,
          { steps: 8 },
        );
        light(k, add(at, [0, 0, 17]), 2.2, s > 0 ? tone.green : tone.red, 1 - i / 5);
      }
  },
  pieces: () =>
    [3, 9].map((i) =>
      still(posed(spaceHulls.mudskipper.far!(), add(isle(i), [0, 0, 22]), [Math.cos(i), Math.sin(i), 0])),
    ),
  squads: [
    {
      // From the deck of the Wasp to the beach. Everybody gets two cans and has to be back by eight.
      name: 'Liberty boats',
      shape: 'lander',
      plan: {
        speed: 42,
        stops: [
          { at: aboard(wasp, [150, 20, 92]), nose: wasp.yaw, wait: 20, burn: 0.1 },
          { at: aboard(wasp, [150, 20, 250]), nose: wasp.yaw, turn: 50, speed: 12, burn: 1 },
          { at: add(isle(9), [150, 0, 210]), nose: Math.PI, turn: 60, speed: 20 },
          { at: add(isle(10), [0, 0, 150]), nose: 1, turn: 30, speed: 10, burn: 0.8 },
          { at: add(isle(10), [0, -190, 60]), nose: 1, turn: 20, speed: 10 },
          { at: add(isle(10), [120, -170, 16]), nose: 1, wait: 24, burn: 0.2 },
          { at: add(isle(10), [120, -170, 260]), nose: 0, turn: 60, speed: 14, burn: 1 },
          { at: aboard(wasp, [150, 20, 300]), nose: wasp.yaw, turn: 60, speed: 12, burn: 0.7 },
        ],
      },
      flyers: spread(2, 170),
    },
    {
      name: 'The watch',
      shape: 'fighter',
      plan: {
        speed: 185,
        bank: 1,
        stops: [
          { at: [-1700, -900, 360], turn: 480 },
          { at: [1900, -1000, 360], turn: 480 },
          { at: [2000, 1500, 520], turn: 480 },
          { at: [-1700, 1500, 520], turn: 480 },
        ],
      },
      flyers: [
        [0, 0, 0],
        [0.2, 32, -5],
        [0.2, -32, 5],
        [0.4, -64, 9],
      ],
    },
    {
      name: 'Harbor boats',
      shape: 'boat',
      plan: {
        speed: 12,
        // Low under the destroyer and the carrier, and up again where there is room.
        stops: [
          { at: [-650, 110, -10], turn: 50 },
          { at: [-560, -170, -170], turn: 60 },
          { at: [-180, -430, -170], turn: 60 },
          { at: [320, -470, -20], turn: 80 },
          { at: [650, -260, 0], turn: 60 },
          { at: [730, 230, 0], turn: 50 },
          { at: [590, 260, 0], turn: 40, speed: 7 },
          { at: [560, -190, 0], turn: 60 },
          { at: [180, -330, -170], turn: 60 },
          { at: [-470, -90, -170], turn: 60 },
        ],
      },
      flyers: spread(4, 260),
    },
  ],
};
