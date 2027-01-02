import { spaceHulls } from '../../space-navy/hulls';
import { tower } from '../navy-yard';
import {
  add,
  aboard,
  around,
  board,
  causeway,
  dice,
  drum,
  light,
  mix,
  moor,
  pad,
  posed,
  ring,
  spread,
  still,
  tone,
  TURN,
  type BaseModel,
  type Berthed,
  type P,
  type StationKit,
} from './kit';

// Little Creek, where the landing craft of the Moon live. A stem stands in the
// middle with seven pads round it on long stalks, like the leaves of a water lily,
// and the control room on top is the flower. The assault ship Bataan lies beside it.

const STEM: P = [-190, 120, 0];
/** The leaves from the lowest to the highest: which way, how far out, how high and how wide. */
export const leaves = [
  { a: -1.95, out: 330, up: -250, r: 104 },
  { a: -0.62, out: 300, up: -190, r: 92 },
  { a: 2.95, out: 345, up: -120, r: 98 },
  { a: 0.95, out: 330, up: -30, r: 88 },
  { a: 2.05, out: 330, up: 60, r: 88 },
  { a: -2.5, out: 255, up: 90, r: 80 },
  { a: -1.0, out: 215, up: 150, r: 74 },
];
export const spot = (i: number): P => around(STEM, leaves[i].out, leaves[i].a, leaves[i].up);
/** Those that are out, or about to come down here, leave their pad empty. */
const PARKED = [0, 2, 3, 5];
const bataan: Berthed = { ship: 'tarawa-ii', number: '5', at: [560, -40, -70], yaw: Math.PI / 2 + 0.42 };
const leaf = 0x4d8a5c,
  vein = 0x2f6242,
  petal = 0xf4eef2;

function lily(k: StationKit, i: number) {
  const { a, out, up, r } = leaves[i],
    at = spot(i);
  // The stalk leaves the stem lower down and rises under the leaf in a bow.
  const foot = around(STEM, 26, a, up - 150);
  const stalk = Array.from({ length: 9 }, (_, j): P => {
    const t = j / 8;
    return around(STEM, 26 + (out - 26) * t, a, up - 150 + 128 * Math.sin((t * Math.PI) / 2));
  });
  k.pipe(stalk, 9, i % 2 ? tone.pale : tone.haze, { sides: 8 });
  k.pipe(
    stalk.map((p) => add(p, [0, 0, -15])),
    3,
    tone.orange,
    { sides: 5 },
  );
  k.ball(...foot, 16, tone.iron);
  pad(k, at, r, String(i + 1), { rim: leaf, deep: 12, yaw: 0 });
  // The edge of the leaf turns up a little, and has the notch that every lily has.
  const notch = 0.24,
    n = 26,
    rim = (d: number, lift: number): P[] =>
      Array.from({ length: n + 1 }, (_, j) => around(at, r + d, a + notch + ((2 * Math.PI - 2 * notch) * j) / n, lift));
  k.patch([rim(0.5, -3), rim(15, 4), rim(17, 8), rim(1, -0.5)], leaf);
  for (let j = 0; j < 9; j++) {
    const q = a + notch * 2 + ((2 * Math.PI - 4 * notch) * j) / 8;
    k.tube(around(at, r * 0.25, q, -20), around(at, r + 12, q, 0), 2.2, vein, { sides: 4, r2: 1.2 });
  }
}

export const littleCreek: BaseModel = {
  at: [2520, 1440, -2080],
  turn: TURN,
  ships: [bataan],
  build(k) {
    const on = (z: number): P => [STEM[0], STEM[1], z];
    // The stem: lit decks, with a joint under every leaf.
    k.lathe(
      on(0),
      'z',
      [
        [0, -470, tone.iron, 0],
        [18, -462],
        [30, -430, tone.haze, 0],
        [30, -400, tone.haze, -1],
        [30, -300, tone.pale, 0],
        [34, -292],
        [34, -272],
        [27, -262, tone.haze, -1],
        [27, -130, tone.pale, 0],
        [32, -124],
        [32, -104],
        [25, -96, tone.haze, -1],
        [25, 60, tone.pale, 0],
        [30, 66],
        [30, 86],
        [22, 94, tone.haze, -1],
        [22, 210, tone.iron, 0],
        [44, 226],
        [44, 236],
        [0, 240],
      ],
      tone.haze,
      { steps: 16, cells: { u: 7, v: 8 } },
    );
    // The barracks: a wheel round its foot, for people who like to stand on something.
    k.lathe(
      on(-385),
      'z',
      Array.from({ length: 10 }, (_, i) => [
        150 + 21 * Math.cos((i * Math.PI) / 5),
        21 * Math.sin((i * Math.PI) / 5),
        i === 0 || i === 4 ? tone.haze : tone.pale,
        i === 9 || i === 3 ? -1 : 0,
      ]),
      tone.haze,
      { steps: 40, closed: true, crease: 4, cells: { u: 7, v: 7 } },
    );
    ring(6, (a) => k.tube(around(on(-385), 26, a), around(on(-385), 132, a), 6, tone.pale, { sides: 8 }));
    // The flower on top: eight petals round the lit room of the controllers.
    ring(2, (_, row) =>
      ring(
        8,
        (a) => {
          const [low, high] = row ? [34, 120] : [40, 96];
          const p = (r: number, off: number, z: number) => around(on(236), r, a + off, z);
          const [z1, z2] = row ? [24, 46] : [44, 92];
          k.quad(p(30, -0.34, 2), p(30, 0.34, 2), p(low + 32, 0.36, z1), p(low + 32, -0.36, z1), petal, 0.011);
          k.patch(
            [
              [p(low + 32, -0.36, z1), p(low + 32, 0.36, z1)],
              [p(high, -0.06, z2), p(high, 0.06, z2)],
            ],
            row ? 0xe9a9bf : 0xf1cfdb,
            0.011,
          );
        },
        row * (Math.PI / 8),
      ),
    );
    tower(
      k,
      STEM[0],
      STEM[1],
      [
        [238, 56, 56, 16],
        [262, 62, 62, 18],
        [276, 40, 40, 12],
      ],
      tone.iron,
    );
    k.lathe(
      on(0),
      'z',
      [
        [31.6, 246, tone.amber, 1.3],
        [33.4, 258],
      ],
      tone.amber,
      { steps: 8, start: Math.PI / 8 },
    );
    ring(
      10,
      (a, i) =>
        k.tube(around(on(276), 10, a), around(on(276), 19, a, 24), 0.9, tone.yellow, { sides: 3 }) ??
        light(k, around(on(276), 20, a, 26), 1.7, tone.amber, i / 10),
    );
    leaves.forEach((_, i) => lily(k, i));
    // A long gallery to the ship, and two arms that hold her.
    const [aft, fore] = moor(k, bataan, 'port', 120),
      way = mix(aft, fore, -0.12),
      far = mix(aft, fore, 1.12);
    causeway(k, way, far, 48);
    causeway(k, around(STEM, 24, -0.1, -60), mix(aft, fore, 0.5), 44);
    for (const t of [0.2, 0.5, 0.8]) drum(k, add(mix(way, far, t), [0, 0, 52]), 'x', 22, 64, { band: leaf });
    board(k, 'LITTLE CREEK', [-190, -430, -290], 62, { rim: leaf });
    for (const s of [-1, 1])
      k.truss([-190 + s * 140, -390, -282], [STEM[0] + s * 60, STEM[1] - 150, -372], 16, tone.haze, { bays: 9 });
    // Crates wait beside the gallery. Somebody has painted every seventh one green.
    for (let i = 0; i < 26; i++) {
      const at = add(mix(way, far, 0.08 + 0.033 * i), [-46 - 16 * (i % 3), -14, -18 + 15 * (i % 2)]);
      k.box(
        ...at,
        13,
        30,
        13,
        i % 7 ? [tone.orange, tone.pale, tone.rust, tone.blue][Math.floor(dice(i) * 4)] : leaf,
        bataan.yaw - Math.PI / 2,
      );
    }
  },
  pieces: () =>
    PARKED.map((i) =>
      still(
        posed(spaceHulls.mudskipper.far!(), add(spot(i), [0, 0, 2]), [Math.cos(i * 2.3 - 1), Math.sin(i * 2.3 - 1), 0]),
      ),
    ),
  squads: [
    {
      // From the lowest leaf that is free down to the Moon, and back an hour later.
      name: 'Down to the Moon',
      shape: 'lander',
      plan: {
        speed: 90,
        bank: 0.3,
        stops: [
          { at: add(spot(1), [0, 0, 2]), wait: 14, burn: 0.1, nose: 0.6 },
          { at: add(spot(1), [0, 0, 130]), turn: 40, speed: 16, burn: 0.9, nose: 0.6 },
          { at: [330, -560, 60], turn: 260, speed: 46 },
          { at: [1300, 500, 120], turn: 500, speed: 110 },
          { at: [900, 7600, -2600], turn: 1200, speed: 240, burn: 1.3 },
          { at: [-1700, 7200, -2300], turn: 1200, speed: 240 },
          { at: [-1500, 300, 260], turn: 420, speed: 90 },
          { at: [-500, -700, 120], turn: 240, speed: 40, burn: 0.6 },
          { at: add(spot(1), [-60, -40, 150]), turn: 40, speed: 14, burn: 0.8, nose: 0.6 },
          { at: add(spot(1), [0, 0, 70]), turn: 20, speed: 9, burn: 0.9, nose: 0.6 },
        ],
      },
      flyers: spread(4, 196),
    },
    {
      // From the deck of the Bataan to the fifth leaf, all day long.
      name: 'Practice',
      shape: 'lander',
      plan: {
        speed: 34,
        stops: [
          { at: aboard(bataan, [77, 21, 52]), nose: bataan.yaw, wait: 16, burn: 0.1 },
          { at: aboard(bataan, [77, 21, 210]), nose: bataan.yaw, turn: 40, speed: 12, burn: 1 },
          { at: add(spot(4), [0, 0, 160]), nose: Math.PI, turn: 40, speed: 12, burn: 0.8 },
          { at: add(spot(4), [0, 0, 2]), nose: Math.PI, wait: 16, burn: 0.1 },
          { at: add(spot(4), [0, 0, 200]), nose: 0.4, turn: 40, speed: 12, burn: 1 },
          { at: aboard(bataan, [77, 21, 250]), nose: bataan.yaw, turn: 40, speed: 12, burn: 0.8 },
        ],
      },
      flyers: [[0, 0, 0]],
    },
  ],
};
