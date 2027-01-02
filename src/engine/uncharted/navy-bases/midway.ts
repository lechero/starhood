import { spaceHulls } from '../../space-navy/hulls';
import { tower, glazing, radar } from '../navy-yard';
import {
  add,
  causeway,
  dice,
  mix as mixed,
  drum,
  face,
  floor,
  light,
  moor,
  paint,
  posed,
  spread,
  still,
  sub,
  tank,
  tone,
  TURN,
  unit,
  wings,
  word,
  type BaseModel,
  type Berthed,
  type Face,
  type P,
  type StationKit,
} from './kit';

// Midway, the fighter station at Halfway. Two combs of six-sided cells stand like
// wings to either side of a tower, and in every cell somebody keeps a Yellowjacket.
// They leave straight out of the comb and come home to the deck in front of it.

const COLUMNS = 9,
  ROWS = 7,
  /** From the middle of a cell to its corners, and how deep it is. */
  CELL = 34,
  DEEP = 46;
const WIDE = CELL * Math.sqrt(3);
/** Each comb: its middle, and how far it is turned in towards the visitor. */
const combs = [
  { at: [-410, 190, 110] as P, yaw: 0.2, letter: 'A' },
  { at: [410, 190, 110] as P, yaw: -0.2, letter: 'B' },
];
const LEAN = 0.95;
/** The face of a comb, which looks at the visitor and a little down. */
const faceOf = ({ at, yaw }: (typeof combs)[number]): Face =>
  face(
    at,
    [Math.cos(yaw), Math.sin(yaw), 0],
    [-Math.sin(yaw) * Math.cos(LEAN), Math.cos(yaw) * Math.cos(LEAN), Math.sin(LEAN)],
  );
const cells = Array.from({ length: COLUMNS * ROWS }, (_, n) => {
  const row = Math.floor(n / COLUMNS),
    column = n % COLUMNS;
  return { n, x: (column - (COLUMNS - 1) / 2 + (row % 2) / 2 - 0.25) * WIDE, y: (row - (ROWS - 1) / 2) * CELL * 1.5 };
});
/** Whether somebody is at home in a cell. The one in the middle of each comb is where they take off. */
const home = (comb: number, n: number) => n !== GATE && dice(n * 7 + comb * 41) < 0.62;
const GATE = 3 * COLUMNS + 4;
const hexagon = (on: Face, x: number, y: number, r: number, l: number): P[] =>
  Array.from({ length: 6 }, (_, i) => {
    const a = Math.PI / 6 + (i * Math.PI) / 3;
    return on(x + r * Math.cos(a), y + r * Math.sin(a), l);
  });

const DECK: P = [0, -290, -150],
  LONG = 1180,
  BROAD = 150;
const gravely: Berthed = { ship: 'decatur-ii', number: '107', at: [820, 20, -120], yaw: 1.25 };

function comb(k: StationKit, which: number) {
  const one = combs[which],
    on = faceOf(one);
  for (const { n, x, y } of cells) {
    const lip = hexagon(on, x, y, CELL * 0.985, 0),
      mouth = hexagon(on, x, y, CELL * 0.84, 2),
      inner = hexagon(on, x, y, CELL * 0.84, -DEEP),
      outer = hexagon(on, x, y, CELL * 0.985, -DEEP * 0.9);
    const taken = home(which, n),
      gate = n === GATE;
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      k.quad(
        lip[i],
        lip[j],
        mouth[j],
        mouth[i],
        gate ? (i % 2 ? tone.yellow : tone.tar) : (n + i) % 11 ? tone.pale : tone.yellow,
      );
      k.quad(mouth[i], mouth[j], inner[j], inner[i], tone.shaded, 0);
      // The outside shows only round the edge of the comb.
      k.quad(outer[i], outer[j], lip[j], lip[i], tone.haze);
    }
    // Where somebody is in, a strip under the roof is lit, warm or cold, and the back wall a little.
    const [warm, wall] = dice(n + which * 9) < 0.78 ? [tone.amber, 0x4d3110] : [tone.glass, 0x1b3d4a];
    k.fan(inner, gate ? tone.flood : taken ? wall : tone.tar, gate ? 1.1 : taken ? 1.5 : 0);
    if (taken) k.quad(mixed(mouth[1], inner[1], 0.5), mixed(mouth[0], inner[0], 0.5), inner[0], inner[1], warm, 1.3);
    if (taken) k.quad(mixed(mouth[2], inner[2], 0.5), mixed(mouth[1], inner[1], 0.5), inner[1], inner[2], warm, 0.9);
    if (n % 3 === 0)
      light(k, on(x, y + CELL * 0.92, 4), 1.3, taken ? tone.green : tone.red, taken ? undefined : dice(n));
  }
  // Ribs behind it, and the pipe that feeds every row.
  for (let row = 0; row < ROWS; row++) {
    const y = (row - (ROWS - 1) / 2) * CELL * 1.5;
    k.tube(
      on(-COLUMNS * WIDE * 0.52, y, -DEEP - 8),
      on(COLUMNS * WIDE * 0.52, y, -DEEP - 8),
      7,
      row % 2 ? tone.orange : tone.pale,
      { sides: 6 },
    );
  }
  for (const s of [-1, 0, 1])
    k.truss(on(s * 230, -160, -DEEP - 24), on(s * 230, 160, -DEEP - 24), 26, tone.iron, { bays: 8, rod: 1.8 });
  const plate = face(on(0, ROWS * CELL * 0.75 + 34, -14), sub(on(1, 0, 0), on(0, 0, 0)), sub(on(0, 1, 0), on(0, 0, 0)));
  k.quad(plate(-52, -24, 0), plate(52, -24, 0), plate(52, 24, 0), plate(-52, 24, 0), tone.tar);
  word(k, plate, one.letter, 34, tone.yellow, { shadow: false });
}

function runway(k: StationKit) {
  const on = floor(DECK),
    [w, h] = [LONG / 2, BROAD / 2];
  const outline = (
    [
      [-w, -h + 30],
      [-w + 60, -h],
      [w - 90, -h],
      [w, -h + 60],
      [w, h],
      [-w + 120, h],
      [-w, h - 30],
    ] as const
  ).map(([x, y]) => on(x, y, 0));
  const low = outline.map((p) => add(p, [0, 0, -26]));
  for (let i = 0; i < outline.length; i++) {
    const j = (i + 1) % outline.length;
    k.quad(low[i], low[j], outline[j], outline[i], tone.haze);
  }
  k.fan(outline, tone.deck);
  k.fan([...low].reverse(), tone.shaded);
  // The lane that they land in, its edges, and the name for whoever is looking for it.
  for (const s of [-1, 1]) paint(k, on, 0, s * 62, LONG - 170, 3, tone.white);
  for (let i = 0; i < 17; i++) paint(k, on, (i - 8) * 60, 44, 32, 2.4, tone.yellow);
  for (let i = 0; i < 8; i++) paint(k, on, w - 130, (i - 3.5) * 13, 60, 6, tone.white);
  word(k, on, 'MIDWAY', 74, tone.white, { x: -20, y: -12 });
  // Wires, lifts and the net at the end.
  for (let i = 0; i < 4; i++) paint(k, on, w - 250 - i * 22, 4, 1.6, 100, tone.yellow, 2);
  for (const x of [-470, -400]) {
    paint(k, on, x, 18, 46, 46, tone.yellow, 1);
    paint(k, on, x, 18, 42, 42, tone.iron, 2);
  }
  for (let i = 0; i < 20; i++)
    for (const s of [-1, 1])
      light(k, on(-w + 40 + i * 57, s * (h - 4), 2), 1.5, i % 4 ? tone.flood : tone.green, 1 - i / 20);
  // It hangs from the tower and the two combs by four struts a side.
  for (const x of [-430, -150, 150, 430])
    k.truss(on(x, h, -14), [x * 0.9, 130, -50], 20, tone.haze, { bays: 6, rod: 1.6 });
  // Halls under it, where the fighters are taken apart.
  for (const x of [-330, 0, 330]) drum(k, [x, DECK[1], DECK[2] - 66], 'x', 38, 250, { band: tone.yellow });
}

export const midway: BaseModel = {
  at: [2520, 1440, -2290],
  turn: TURN,
  ships: [gravely],
  build(k) {
    comb(k, 0);
    comb(k, 1);
    runway(k);
    // The tower in the middle, which sees all of both.
    const up = tower(
      k,
      0,
      170,
      [
        [-90, 110, 110, 30],
        [150, 96, 96, 28],
        [156, 64, 64, 18],
        [236, 56, 56, 16],
        [242, 104, 104, 30],
        [270, 98, 98, 28],
        [300, 52, 52, 15],
      ],
      tone.haze,
    );
    const all = [0, 1, 2, 3, 4, 5, 6, 7];
    glazing(k, up, 4, all, 0.16, 0.86, tone.glass, 1.1);
    for (const u of [0.1, 0.22, 0.34, 0.5, 0.62, 0.74]) glazing(k, up, 0, [0, 2, 6], u, u + 0.05, tone.amber, 1);
    for (const i of [1, 3, 5, 7]) radar(k, up, 2, i, 0.84, 0.62);
    k.tube([0, 170, 298], [0, 170, 380], 3, tone.pale, { r2: 1.2, sides: 6 });
    light(k, [0, 170, 384], 3, tone.red, 0.1);
    // Two roots hold the combs, and the tanks are behind, where nobody lands on them.
    for (const s of [-1, 1]) {
      causeway(k, [s * 50, 200, 90], [s * 250, 260, 90], 46);
      for (let i = 0; i < 3; i++) {
        tank(k, [s * (150 + i * 92), 372, 30 - i * 8], 38, i % 2 ? tone.pale : tone.white);
        k.tube([s * (150 + i * 92), 334, 30 - i * 8], [s * (150 + i * 92), 250, 60], 4, tone.iron, { sides: 6 });
      }
      wings(k, [s * 620, 470, 220], 300, 150, { yaw: -s * 0.15 });
      k.truss([s * 480, 300, 120], [s * 560, 450, 210], 16, tone.iron, { bays: 7 });
    }
    // The destroyer that fetches whoever misses.
    const [aft, fore] = moor(k, gravely, 'port', 92);
    causeway(k, add(aft, [-14, -30, 0]), add(fore, [20, 50, 0]), 40);
    causeway(k, [590, 120, -60], add(aft, [-6, 40, 6]), 40);
  },
  pieces: () =>
    combs
      .flatMap((one, which) => {
        const on = faceOf(one),
          out = unit(sub(on(0, 0, 1), on(0, 0, 0))),
          up = unit(sub(on(0, 1, 0), on(0, 0, 0)));
        return cells
          .filter(({ n }) => home(which, n))
          .map(({ x, y }) => still(posed(spaceHulls['yellowjacket-ii'].far!(), on(x, y - 9, -16), out, up)));
      })
      .concat(
        [-510, -290, -250, 210, 250, 290].map((x, i) =>
          still(
            posed(spaceHulls['yellowjacket-ii'].far!(), add(DECK, [x, i ? 48 : -40, 4]), [i % 2 ? 0.5 : 0.35, -1, 0]),
          ),
        ),
      ),
  squads: [
    {
      // Out of comb A, past the visitor on the low side, round to the right and home to the deck.
      name: 'The morning patrol',
      shape: 'fighter',
      plan: {
        speed: 150,
        bank: 0.9,
        stops: [
          { at: faceOf(combs[0])(cells[GATE].x, cells[GATE].y, -30), wait: 5, burn: 0.05 },
          { at: faceOf(combs[0])(cells[GATE].x, cells[GATE].y, 420), turn: 240, speed: 90, burn: 1.5 },
          { at: [-1250, -900, 420], turn: 420, speed: 150 },
          { at: [-900, 1500, 620], turn: 520 },
          { at: [1700, 1300, 420], turn: 520 },
          { at: [1650, -290, -60], turn: 420, speed: 105, burn: 0.5 },
          { at: [470, -290, -144], speed: 62, burn: 0.3 },
          { at: [-360, -290, -144], speed: 9, burn: 0.1 },
          { at: [-400, -272, -146], wait: 4, burn: 0 },
          { at: [-400, -272, -175], wait: 6, burn: 0, size: 0 },
          { at: faceOf(combs[0])(cells[GATE].x, cells[GATE].y, -60), wait: 1, burn: 0, size: 0 },
        ],
      },
      flyers: spread(7, 133),
    },
    {
      // Two pairs that keep watch far out.
      name: 'The watch',
      shape: 'fighter',
      plan: {
        speed: 190,
        bank: 1.05,
        stops: [
          { at: [-2100, -500, -420], turn: 560 },
          { at: [2100, -700, -420], turn: 560 },
          { at: [2300, 1700, -100], turn: 560 },
          { at: [-2100, 1900, -100], turn: 560 },
        ],
      },
      flyers: [
        [0, 0, 0],
        [0.2, 30, -5],
        [22, 0, 0],
        [22.2, -30, 6],
      ],
    },
  ],
};
