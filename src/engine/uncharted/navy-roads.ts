import { Float32BufferAttribute, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { spaceNavy, spaceNavyIds, type SpaceNavyId } from '../../lib/world/space-navy';
import { taken } from '../shelf';
import { collarsOf, spaceNavyGeometry } from '../space-navy/hulls';
import { StationKit, type P } from '../station-kit';
import { blink, coat, heading, lamp, steady } from './navy-ships';
import { glazing, lettering, radar, tower } from './navy-yard';

// The Roads, where the second flight of the Navy lies: one level down from the old
// piers, towards the Earth. There is no quay here. Three booms grow south out of the
// keel of the band, and arms ride along them and take hold of a ship by her collars.
// From the berths each new ship is seen right beside the old one of her class.
//
// Metres, in the frame of the harbor: x along the band, y north, z up. What moves
// about here is in `navy-roads-work.ts`, and why it is here in docs/navy/norfolk.md.

const haze = 0x929ca3,
  pale = 0xb4bdc2,
  shaded = 0x6b757d,
  iron = 0x4a525a,
  deck = 0x3f464d,
  tar = 0x1c2126,
  white = 0xf2f5f6,
  yellow = 0xf0b72f,
  orange = 0xd9692a,
  amber = 0xffb04a,
  red = 0xff3b22,
  green = 0x35e08a,
  flood = 0xfff0cf;

/** The side of the band that the booms grow out of. */
export const KEEL = -78;
/** Nothing of the Roads is higher than this, so that the boats and the old ships have their own room. */
export const CEILING = -110;
/** Half of a boom, across and up. */
const WIDE = 26,
  TALL = 20;
/** Where the wheels of a car run, over the middle of its boom. */
export const TRACK = TALL + 3.4;

/** The booms: where each stands along the band, how high, and how far south it ends. */
export const booms = [
  { letter: 'A', x: -1690, z: -330, end: -1330 },
  { letter: 'B', x: -505, z: -240, end: -1100 },
  { letter: 'C', x: 515, z: -200, end: -1030 },
] as const;
type Boom = (typeof booms)[number];

/** Where a ship of the second flight lies: at which boom, to the west (-1) or to the east (1) of it, and whether her bow
 * is to the north, as that of the ship beside her at the piers. */
export interface Hold {
  ship: SpaceNavyId;
  number: string;
  boom: number;
  side: 1 | -1;
  at: P;
  inward: boolean;
}
const own = (ship: SpaceNavyId) => spaceNavy[ship].number;
export const holds: Hold[] = [
  // Beside the Yorktown.
  { ship: 'yorktown-ii', number: own('yorktown-ii'), boom: 0, side: 1, at: [-1450, -890, -330], inward: true },
  { ship: 'decatur-ii', number: '97', boom: 0, side: -1, at: [-1815, -760, -330], inward: true },
  // Beside the Decatur and the Tarawa.
  { ship: 'decatur-ii', number: own('decatur-ii'), boom: 1, side: -1, at: [-700, -770, -205], inward: true },
  { ship: 'tarawa-ii', number: own('tarawa-ii'), boom: 1, side: 1, at: [-255, -760, -270], inward: true },
  // Beside the 61, and beside the Barracuda.
  { ship: 'decatur-ii', number: '94', boom: 2, side: -1, at: [305, -660, -205], inward: false },
  { ship: 'barracuda-ii', number: own('barracuda-ii'), boom: 2, side: 1, at: [715, -540, -190], inward: false },
  { ship: 'barracuda-ii', number: '34', boom: 2, side: 1, at: [715, -850, -190], inward: true },
];
/** From her own frame, bow to +x and port to +y, to that of the harbor. */
export const placed = (
  { at, inward }: Pick<Hold, 'at' | 'inward'>,
  [x, y, z]: readonly [number, number, number],
): P => {
  const m = inward ? 1 : -1;
  return [at[0] - m * y, at[1] + m * x, at[2] + z];
};
/** The collars of hers that look to her boom. They are read from her hull, wherever it has them. */
export const collarsAt = (hold: Hold) =>
  collarsOf(hold.ship)
    .filter(({ out }) => (out === 'port' ? 1 : out === 'starboard' ? -1 : 0) === hold.side * (hold.inward ? 1 : -1))
    .map(({ at }) => placed(hold, at));

/** Where the Mudskippers come down on the quay, between the tower and the last shed. */
export const SKID: P = [985, -158, 1.6];

// ---- Shapes ----------------------------------------------------------------

/** An octagon across the y axis, with its corners cut. */
const octagon = (x: number, y: number, z: number, w: number, h: number, cut: number): P[] => {
  const [a, b] = [w / 2, h / 2];
  return (
    [
      [cut - a, -b],
      [a - cut, -b],
      [a, cut - b],
      [a, b - cut],
      [a - cut, b],
      [cut - a, b],
      [-a, b - cut],
      [-a, cut - b],
    ] as const
  ).map(([u, v]) => [x + u, y, z + v]);
};
/** Flat plates between rings of as many corners, as the Navy builds. */
function plated(k: StationKit, rings: P[][], tone: (ring: number, face: number) => number) {
  for (let j = 0; j + 1 < rings.length; j++)
    for (let i = 0; i < rings[j].length; i++) {
      const n = (i + 1) % rings[j].length;
      k.quad(rings[j][i], rings[j][n], rings[j + 1][n], rings[j + 1][i], tone(j, i));
    }
}
const mix = (a: P, b: P, t: number): P => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
const PANE = { u: 7, v: 8 };

/** A boom: a round gangway inside a cage of frames, a track on top of it, and a house where it leaves the band. */
function boom(k: StationKit, { x, z, end, letter }: Boom) {
  // The house on the keel, in steps down to the gangway.
  const house: [y: number, w: number, h: number, cut: number, tone: number][] = [
    [KEEL + 6, 196, 176, 50, shaded],
    [KEEL - 12, 196, 176, 50, haze],
    [KEEL - 20, 180, 160, 46, haze],
    [KEEL - 24, 144, 128, 38, haze],
    [KEEL - 80, 144, 128, 38, yellow],
    [KEEL - 84, 144, 128, 38, pale],
    [KEEL - 88, 144, 128, 38, pale],
    [KEEL - 96, 124, 108, 34, haze],
    [KEEL - 124, 84, 70, 24, iron],
    [KEEL - 130, 62, 50, 16, tar],
  ];
  plated(
    k,
    house.map(([y, w, h, cut]) => octagon(x, y, z, w, h, cut)),
    (j) => house[j][4],
  );
  k.fan(octagon(x, KEEL - 130, z, 62, 50, 16), tar);
  // A gate for the cars.
  k.box(x, KEEL - 127.5, z + TRACK + 5.4, 17, 9, 13, pale);
  k.plate([x, KEEL - 132.2, z + TRACK + 4.6], [6.4, 0, 0], [0, 0, 5], tar, coat(1));
  // Lit decks all round it.
  for (const s of [-1, 1]) {
    k.plate([x + s * 72.6, KEEL - 55, z], [0, 24, 0], [0, 0, 20], shaded, 1.1, PANE);
    k.plate([x, KEEL - 55, z + s * 64.6], [30, 0, 0], [0, 24, 0], shaded, 1.1, PANE);
    for (const t of [-1, 1]) {
      k.tube([x + s * 50, KEEL - 76, z + t * 34], [x + s * 104, KEEL - 4, z + t * 80], 5, pale, { sides: 8 });
      k.lathe(
        [x + s * 104, KEEL + 1, z + t * 80],
        [0, -1, 0],
        [
          [15, 0, shaded],
          [15, 4],
          [10, 7],
          [7, 15],
        ],
        shaded,
        { steps: 12 },
      );
    }
  }
  // Tanks at its foot: round, white and cold.
  for (const s of [-1, 1])
    for (const i of [0, 1]) {
      const at: P = [x + s * 54, KEEL - 166 - i * 54, z];
      k.lathe(
        at,
        'y',
        Array.from({ length: 8 }, (_, j) => [21 * Math.sin((j * Math.PI) / 7), -21 * Math.cos((j * Math.PI) / 7)]),
        i ? pale : white,
        { steps: 14, crease: 4 },
      );
      k.lathe(
        at,
        'y',
        [
          [20.6, -2.6],
          [22, -1.4],
          [22, 1.4],
          [20.6, 2.6],
        ],
        i ? orange : iron,
        { steps: 14, crease: 4 },
      );
      k.tube([x + s * (WIDE - 2), at[1], z], [x + s * 36, at[1], z], 5, iron, { sides: 8 });
    }

  const start = KEEL - 124,
    long = start - end,
    bays = Math.round(long / 46),
    bay = long / bays;
  // The gangway, in lengths of two bays: one is lit, one is plain, and a joint follows.
  const walk: number[][] = [];
  for (let i = 0; i < bays; i += 2) {
    const y = start - i * bay,
      last = Math.min(2, bays - i) * bay;
    walk.push([9.4, y - 5, pale, -1], [9.4, y - bay + 5, i % 4 ? pale : haze, 0]);
    walk.push([9.4, y - last + 8, iron, 0], [11.6, y - last + 6], [11.6, y - last + 1], [9.4, y - last, pale, 0]);
  }
  k.lathe([x, 0, z], 'y', [[9.4, start, pale, 0], ...walk], pale, { steps: 11, cells: { u: 6, v: 7 } });
  // The cage: four rails that the arms ride on, four lighter ones, and frames.
  const mid = (start + end) / 2;
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      k.box(x + s * WIDE, mid, z + t * 8, 4, long, 4, pale);
      k.box(x + s * 11, mid, z + t * TALL, 3.2, long, 3.2, haze);
    }
  for (let i = 0; i <= bays; i++) {
    const y = start - i * bay;
    k.rail(octagon(x, y, z, 2 * WIDE, 2 * TALL, 12), [0, 1, 0], 4.2, i % 4 ? 4 : 8, i % 4 ? haze : pale, {
      closed: true,
    });
    if (i === bays) break;
    for (const t of [-1, 1]) {
      const s = i % 2 ? t : -t;
      k.tube([x - s * 11, y, z + t * TALL], [x + s * 11, y - bay, z + t * TALL], 1.1, haze, { sides: 4 });
      for (const side of [-1, 1])
        k.tube([x + side * WIDE, y, z - s * 8], [x + side * 11, y - bay, z + t * TALL], 1, shaded, { sides: 4 });
    }
  }
  // The track of the cars, and the pipes under it: what burns, what one breathes, and water.
  k.box(x, mid, z + TALL + 2.6, 13, long, 1.6, deck);
  for (const s of [-1, 1]) k.box(x + s * 5.6, mid, z + TALL + 3.9, 1.4, long, 1.2, yellow);
  for (const [dx, r, tone] of [
    [-8, 2.4, orange],
    [-1.5, 2, white],
    [4.5, 2.4, pale],
  ])
    k.tube([x + dx, start, z - TALL - 3], [x + dx, end + 10, z - TALL - 3], r, tone, { sides: 8 });
  // Lamps down both sides, which flash one after the other towards the band.
  for (let i = 1; i < bays; i += 2)
    for (const s of [-1, 1])
      k.patch(lamp(x + s * (WIDE + 1), start - i * bay, z + 13, 1.3), amber, blink(0.045 * i), true);

  // Her end: a cap with the letter of the boom, seen from above and from below, and two outriggers with lamps.
  plated(
    k,
    (
      [
        [end + 2, 62, 50, 16],
        [end - 6, 66, 54, 17],
        [end - 24, 66, 54, 17],
        [end - 32, 50, 40, 13],
      ] as const
    ).map(([y, w, h, cut]) => octagon(x, y, z, w, h, cut)),
    (j) => (j === 1 ? haze : iron),
  );
  k.fan(octagon(x, end - 32, z, 50, 40, 13), shaded);
  for (const s of [-1, 1]) {
    k.tube([x + s * 30, end - 15, z], [x + s * 74, end - 15, z], 3, pale, { sides: 8, r2: 1.8 });
    k.tube([x + s * 30, end + 2, z], [x + s * 66, end - 13, z], 1.6, pale, { sides: 6 });
    k.patch(lamp(x + s * 76, end - 15, z, 3), s > 0 ? green : red, steady, true);
  }
  const disc = (r: number, lift: number, up: number): P[] =>
    Array.from({ length: 28 }, (_, i) => [
      x + r * Math.cos((i * Math.PI) / 14),
      end + 32 + up * r * Math.sin((i * Math.PI) / 14),
      z + up * lift,
    ]);
  for (const up of [-1, 1]) {
    const lift = TALL + 9;
    k.patch([disc(33, lift - 4, up), disc(33, lift, up)], pale, 0, true);
    k.fan(disc(33, lift - 4, up), shaded);
    k.fan(disc(33, lift, up), white, coat(1));
    k.fan(disc(30, lift, up), tar, coat(2));
  }
  lettering(k, letter, x, end + 32, z + TALL + 9, 38, 1);
  for (const s of [-1, 1]) k.patch(lamp(x + s * 33, end + 32, z + TALL + 10, 1.8), flood, steady, true);
}

/** A floodlight on its foot, which looks out along x and a little down. */
function floodlight(k: StationKit, [x, y, z]: P, side: number) {
  k.box(x, y, z - 3.4, 2, 2, 4, iron);
  k.box(x, y, z, 4.4, 10, 6.4, iron);
  k.plate([x + side * 2.5, y, z], [0, 4.2, 0], [0, 0, 2.5], flood, 1.9);
}

/**
 * An arm on its carriage: a gangway that slides out in three lengths, two stays and
 * hoses, and a ring with four claws. Without a ship it is drawn in, its claws are
 * open and its lamp is red.
 */
function arm(k: StationKit, { x, z }: Boom, side: number, y: number, grip?: { at: P; r: number }) {
  const r = grip?.r ?? 6.5,
    root: P = [x + side * (WIDE + 14), y, z],
    tip: P = grip ? grip.at : [x + side * (WIDE + 62), y, z];
  const long = Math.hypot(tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]),
    way = mix([0, 0, 0], [tip[0] - root[0], tip[1] - root[1], tip[2] - root[2]], 1 / long);
  const up: P = [-way[2] * side, 0, way[0] * side];
  /** So far along the arm, and so far to the north and up from it. */
  const on = (d: number, north = 0, high = 0): P => [
    root[0] + way[0] * d + up[0] * high,
    y + north,
    root[2] + way[2] * d + up[2] * high,
  ];

  // The carriage, which holds on to both rails.
  plated(
    k,
    [-27, -21, 21, 27].map((dy, i) =>
      octagon(x + side * (WIDE + 3), y + dy, z, i % 3 ? 24 : 17, i % 3 ? 36 : 28, i % 3 ? 6 : 5),
    ),
    (j) => (j === 1 ? haze : yellow),
  );
  for (const dy of [-27, 27]) k.fan(octagon(x + side * (WIDE + 3), y + dy, z, 17, 28, 5), iron);
  k.lathe(
    on(-2),
    way,
    [
      [13, 0, pale, 0],
      [13, 5],
      [11.5, 6.5, iron, 0],
      [8, 7],
    ],
    pale,
    { steps: 14 },
  );
  // The gangway.
  const reach = long - 1.35 * r,
    a = 6 + (reach - 6) * 0.4,
    b = 6 + (reach - 6) * 0.72;
  const tube: number[][] = [
    [7, 2, white, 0],
    [7, 9, white, grip ? -1 : 0],
    [7, a - 5, yellow, 0],
    [7.9, a - 4],
    [7.9, a, pale, 0],
    [5.8, a],
    [5.8, b - 4, iron, 0],
    [6.6, b - 3],
    [6.6, b, pale, 0],
    [4.8, b],
    [4.8, reach - 8, tar, 0],
  ];
  for (let i = 0; i < 3; i++) tube.push([5.9, reach - 7 + 2.6 * i], [4.6, reach - 5.7 + 2.6 * i]);
  k.lathe(root, way, tube, white, { steps: 12, cells: { u: 5, v: 6 } });
  // The ring, and what it takes hold with.
  k.lathe(
    root,
    way,
    [
      [r * 0.7, reach],
      [r * 1.05, reach - 1],
      [r * 1.3, reach + 0.25 * r],
      [r * 1.3, reach + 0.8 * r],
      [r * 1.05, reach + 0.95 * r],
      [r * 0.8, reach + 0.95 * r],
    ],
    yellow,
    { steps: 16 },
  );
  for (let i = 0; i < 4; i++) {
    const q = ((i + 0.5) * Math.PI) / 2,
      [c, s] = [Math.cos(q), Math.sin(q)],
      out = (d: number, far: number) => on(reach + d * r, c * far * r, s * far * r);
    k.rail(
      grip ? [out(0.2, 1.2), out(0.55, 1.75), out(1.3, 1.5)] : [out(0.2, 1.2), out(0.7, 1.95), out(1.5, 2.3)],
      [0, -s * 1, c * 1],
      0.34 * r,
      0.42 * r,
      iron,
    );
  }
  // Two stays that keep it straight, with braces between them.
  const wide = (d: number) => 20 + (1.25 * r - 20) * (d / reach),
    steps = Math.max(2, Math.round(reach / 24));
  for (const s of [-1, 1]) k.tube(on(0, s * 20), on(reach + 0.4 * r, s * 1.25 * r), 2.8, haze, { sides: 8, r2: 2 });
  for (let i = 0; i < steps; i++) {
    const [d0, d1] = [(i / steps) * reach, ((i + 1) / steps) * reach];
    for (const s of [-1, 1]) k.tube(on(d0, s * wide(d0)), on(d1, s * 8), 1, pale, { sides: 4 });
    k.tube(on(d1, wide(d1)), on(d1, -wide(d1)), 1.2, pale, { sides: 4 });
  }
  // Hoses. Nothing pulls them down here, so they stand out in a bow.
  if (grip)
    for (const [north, high, thick, tone] of [
      [11, 5, 1.3, orange],
      [-11, 4, 1.1, white],
      [6, -6, 1.5, tar],
    ])
      k.pipe(
        Array.from({ length: 8 }, (_, i) => {
          const t = i / 7,
            bow = Math.sin(Math.PI * t);
          return on(
            4 + t * (reach + 0.3 * r - 4),
            north * (1 - t) + Math.sign(north) * (0.7 * r * t + 2 * bow),
            Math.sign(high) * (8 * (1 - t) + 0.9 * r * t) + high * bow,
          );
        }),
        thick,
        tone,
        { sides: 5 },
      );
  // A lamp on the ring says whether it holds, and another lights the way to her.
  for (const s of [-1, 1])
    k.patch(
      lamp(...on(reach + 0.5 * r, 0, s * 1.5 * r), 1.5),
      grip ? green : red,
      grip ? steady : blink(0.5 + y / 700),
      true,
    );
  for (const dy of [-14, 14]) floodlight(k, [x + side * (WIDE + 9), y + dy, z + 20], side);
}

/** Who says which ship comes and goes: a tower that stands both ways, because there is no ground. */
function control(k: StationKit, { x, z, end }: Boom) {
  const y = end - 62;
  plated(k, [octagon(x, end - 30, z, 40, 32, 10), octagon(x, end - 46, z, 40, 32, 10)], () => iron);
  const up = tower(
    k,
    x,
    y,
    [
      [z - 20, 62, 62, 18],
      [z + 20, 62, 62, 18],
      [z + 23, 42, 42, 12],
      [z + 52, 36, 36, 10],
      [z + 55, 66, 66, 19],
      [z + 70, 62, 62, 18],
      [z + 88, 34, 34, 10],
    ],
    haze,
  );
  const down = tower(
    k,
    x,
    y,
    [
      [z - 20, 62, 62, 18],
      [z - 23, 40, 40, 11],
      [z - 44, 36, 36, 10],
      [z - 47, 54, 54, 16],
      [z - 59, 50, 50, 15],
      [z - 74, 26, 26, 8],
    ],
    haze,
  );
  const round = [0, 1, 2, 3, 4, 5, 6, 7];
  glazing(k, up, 4, round, 0.16, 0.84, 0x9fdcf0, 1.1);
  glazing(k, down, 3, round, 0.16, 0.84, 0x9fdcf0, 1);
  glazing(k, up, 0, [0, 2, 6], 0.28, 0.46, amber, 1);
  glazing(k, up, 0, [0, 2, 6], 0.58, 0.76, amber, 1);
  for (const i of [1, 3, 5, 7]) radar(k, up, 2, i, 0.86, 0.66);
  k.tube([x, y, z + 86], [x, y, z + 122], 2.6, pale, { r2: 1.2, sides: 8 });
  k.tube([x, y, z - 72], [x, y, z - 104], 2, pale, { r2: 1, sides: 8 });
  k.patch(lamp(x, y, z + 125, 2.6), red, blink(0.2), true);
  k.patch(lamp(x, y, z - 107, 2.6), red, blink(0.7), true);
  k.ball(x - 17, y + 10, z + 95, 7.5, white);
}

/** The name, on a board over the boom in the middle. */
function board(k: StationKit, { x, z }: Boom) {
  const y = -372,
    high = z + TALL + 25,
    [w, h] = [156, 42];
  k.box(x, y, high - 2, 2 * w, 2 * h, 3, tar);
  const rim = (dz: number): P[] => [
    [x - w, y - h, high + dz],
    [x + w, y - h, high + dz],
    [x + w, y + h, high + dz],
    [x - w, y + h, high + dz],
  ];
  k.rail(rim(-2), [0, 0, 1], 4, 7, pale, { closed: true });
  lettering(k, 'ROADS', x, y, high - 0.4, 62);
  // Ribs under it, and the legs that it stands on.
  for (const d of [-0.66, -0.22, 0.22, 0.66]) k.box(x + d * w, y, high - 5.5, 3, 2 * h - 4, 4, shaded);
  for (const s of [-1, 1]) {
    k.box(x, y + s * 20, high - 5.5, 2 * w - 4, 3, 4, shaded);
    for (const t of [-1, 1])
      k.tube([x + s * 11, y + t * 20, z + TALL], [x + s * 103, y + t * 20, high - 6], 2.2, haze, { sides: 6 });
    for (let i = 0; i < 5; i++) {
      const at = x - 120 + i * 60;
      k.box(at, y + s * (h + 4), high + 3, 3, 3, 7, iron);
      k.box(at, y + s * (h + 4), high + 7, 18, 4, 3, iron);
      k.plate([at, y + s * (h + 1.9), high + 7], [8, 0, 0], [0, 0, 1.2], flood, 1.8);
    }
  }
}

/** Where the landers come down on the quay: a ring and four corners in white, a cross of lamps, and the way off it. */
function pad(k: StationKit, [x, y, z]: P) {
  const ring = (r: number, lift: number): P[] =>
    Array.from({ length: 32 }, (_, i) => [
      x + r * Math.cos((i * Math.PI) / 16),
      y + r * Math.sin((i * Math.PI) / 16),
      z + lift,
    ]);
  const bar = (dx: number, dy: number, w: number, h: number, tone: number, n: number) =>
    k.quad(
      [x + dx - w, y + dy - h, z + 0.2 * n],
      [x + dx + w, y + dy - h, z + 0.2 * n],
      [x + dx + w, y + dy + h, z + 0.2 * n],
      [x + dx - w, y + dy + h, z + 0.2 * n],
      tone,
      coat(n),
    );
  bar(0, 0, 36, 36, deck, 1);
  k.fan(ring(27, 0.4), white, coat(2));
  k.fan(ring(24, 0.6), tar, coat(3));
  for (const s of [-1, 1]) {
    bar(s * 7, 0, 1.8, 11, white, 4);
    for (const t of [-1, 1]) {
      bar(s * 31, t * 34, 5, 1.2, yellow, 2);
      bar(s * 34.8, t * 29, 1.2, 6, yellow, 2);
      k.patch(lamp(x + s * 35, y + t * 35, z + 2, 1.5), green, blink(0.25 * (1 + s) + 0.12 * t), true);
    }
  }
  bar(0, 0, 5.4, 1.8, white, 4);
}

/** The booms and their arms: those of a ship that lies here hold her, and the others are drawn in. */
export function roadsFrame(ships: readonly SpaceNavyId[] = spaceNavyIds) {
  const k = new StationKit(1);
  for (const one of booms) boom(k, one);
  control(k, booms[1]);
  board(k, booms[1]);
  pad(k, SKID);
  for (const hold of holds) {
    const { ship, side, at } = hold,
      { metres } = spaceNavy[ship];
    if (ships.includes(ship))
      for (const collar of collarsAt(hold))
        arm(k, booms[hold.boom], side, collar[1], { at: collar, r: Math.max(5, Math.min(12, 0.0125 * metres)) });
    else for (const d of metres > 300 ? [-0.16, 0.16] : [0]) arm(k, booms[hold.boom], side, at[1] + d * metres);
  }
  return k.geometry();
}

// ---- All of it -------------------------------------------------------------

type Hull = Pick<Hold, 'ship' | 'number'>;
const nameOf = ({ ship, number }: Hull) => `Navy/${ship} ${number}`;
const shape = ({ ship, number }: Hull) => spaceNavyGeometry(ship, 'flight', number);
const lying = (ships: readonly SpaceNavyId[]) => holds.filter(({ ship }) => ships.includes(ship));

/** The Roads with the ships that lie there, as one shape. */
export function navyRoads(ships: readonly SpaceNavyId[] = spaceNavyIds): BufferGeometry {
  const pieces = [roadsFrame(ships)],
    lamps = new StationKit();
  const up = new Vector3(0, 0, 1),
    size = new Vector3(1, 1, 1),
    place = new Matrix4(),
    turned = new Quaternion();
  for (const hold of lying(ships)) {
    const hull = taken(nameOf(hold), () => shape(hold));
    turned.copy(heading(new Vector3(0, hold.inward ? 1 : -1, 0), up));
    hull.applyMatrix4(place.compose(new Vector3(...hold.at), turned, size));
    hull.setAttribute('cell', new Float32BufferAttribute(new Float32Array(hull.attributes.position.count * 2), 2));
    pieces.push(hull);
    // A lamp at the head of her mast, and one under her keel.
    const spots = hull.attributes.position;
    let [top, foot] = [0, 0];
    for (let i = 0; i < spots.count; i++) {
      if (spots.getZ(i) > spots.getZ(top)) top = i;
      if (spots.getZ(i) < spots.getZ(foot)) foot = i;
    }
    for (const [i, d] of [
      [top, 2],
      [foot, -2],
    ])
      lamps.patch(
        lamp(spots.getX(i), spots.getY(i), spots.getZ(i) + d, 1.5),
        red,
        blink(pieces.length * 0.29 + d),
        true,
      );
  }
  pieces.push(lamps.geometry());
  const whole = mergeGeometries(pieces)!;
  for (const piece of pieces) piece.dispose();
  return whole;
}
/** What it is made of, so that it can be made ahead, one shape at a time. */
export const roadShapes = (
  ships: readonly SpaceNavyId[] = spaceNavyIds,
): [name: string, build: () => BufferGeometry][] => [
  ...lying(ships).map((hold): [string, () => BufferGeometry] => [nameOf(hold), () => shape(hold)]),
  ['Navy/roads', () => navyRoads(ships)],
];
