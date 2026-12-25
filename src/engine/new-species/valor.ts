import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';
import { armored, fillet, mirror, pillar, sides, sweep } from '../hull-kit';
import {
  bark,
  bayBed,
  block,
  cutMouth,
  cutTrench,
  dockMouth,
  gunTrench,
  hatch,
  hullNumber,
  knotted,
  lug,
  mainDrive,
  moored,
  on,
  paint,
  place,
  shift,
  skinOf,
  thruster,
  turretPad,
  wall,
  windowRow,
  type Livery,
  type Mouth,
  type Place,
  type Trench,
} from './us-kit';

// USSS Valor, a gun hull of the United Systems. Two long cannons lie in open
// trenches either side of a blunt stem, and the rest of her is bark: plates
// over a body that swells, narrows and swells again. USSS Armstrong is the
// same hull in the scout role, so the builder takes options. Everything is
// in thousandths of the length from the bow, and one metre is 6.25.
const LENGTH = 160;
const KEEL: Vec3 = [0, 0, -1];

// Station, half beam, deck and keel, then the corners of the section: half
// width of the keel, height of the chine and of the belt, half width of the
// deck, and the radius of every corner. Forward the sides stand upright
// beside the trenches. Aft the shoulders slope at 45 degrees for the bays.
const hull = [
  [55, 97, 54, -52, 46, -26, 34, 94, 7],
  [64, 103, 57, -62, 50, -30, 36, 98, 9],
  [96, 107, 58, -71, 53, -34, 36, 99, 12],
  [184, 112, 58, -77, 57, -36, 34, 100, 15],
  [310, 103, 58, -76, 54, -36, 34, 97, 12],
  [376, 107, 58, -76, 54, -40, 36, 103, 10],
  [450, 112, 58, -76, 54, -46, 36, 104, 12],
  [520, 110, 58, -76, 54, -50, 28, 100, 12],
  [594, 112, 60, -77, 56, -56, 2, 56, 10],
  [622, 113, 60, -77, 56, -56, -24, 29, 7],
  [818, 113, 60, -77, 56, -56, -24, 29, 7],
  [866, 83, 56, -63, 46, -38, -6, 42, 11],
  [900, 80, 52, -60, 44, -36, 0, 40, 14],
];
const section = knotted(4);
export const skin = skinOf(hull, section);

// The stem between the muzzles: station, half width, top and bottom.
const stem = [
  [3, 12, 45, -32],
  [7, 15, 51, -41],
  [26, 17, 58, -54],
  [84, 17, 60, -66],
];
const prow = ([, half, top, bottom]: number[]) => armored(half, top, bottom, 0.7, 0.6, 0.16, 0.2, 5, 3);

// The drive section: station, half beam, top and bottom. The scout has a larger one.
const engine = [
  [862, 74, 50, -58],
  [884, 98, 58, -70],
  [906, 105, 61, -73],
  [946, 105, 60, -72],
  [964, 96, 52, -64],
];
const largeEngine = [
  [836, 80, 52, -60],
  [862, 106, 60, -73],
  [890, 114, 64, -77],
  [944, 114, 63, -76],
  [962, 104, 54, -68],
];
const engineSection = ([, half, top, bottom]: number[]) =>
  fillet(
    mirror([
      [half * 0.6, bottom],
      [half, bottom * 0.42],
      [half, top * 0.36],
      [half * 0.62, top],
    ]),
    15,
    4,
  );

// The bridge, a low hump behind the forward barbette: station, half width and roof.
const bridge = [
  [636, 20, 60],
  [646, 27, 74],
  [664, 31, 87],
  [690, 32, 92],
  [738, 31, 92],
  [766, 27, 84],
  [788, 20, 64],
];
const dome = ([, half, top]: number[]) =>
  fillet(
    mirror([
      [half, 50],
      [half, top - 12],
      [half - 9, top],
    ]),
    6,
    3,
  );

// The cannons lie at y 55. The trench is wide round the breech and narrow
// along the barrel, and it is open at the bow.
const trench: Trench = {
  y: 55,
  floor: 26,
  top: 60,
  run: [
    [50, 33],
    [376, 42.5],
    [514, 42.5],
  ],
};
// The middle of a sloping shoulder: missile cells here, or cooling fins.
const shoulder = (side: number) => place(720, side * 72.5, 19.5, [0, side, 1]);
// The small shuttle bay: a door in each side, 13 m by 7.5 m, for a drop
// shuttle 11 m wide and 7 m high. The bulkhead on the keel line folds away
// when one of 24 m lies across the ship.
const shuttle = (side: number, through = false): Mouth => ({
  p: wall(570, side * 113, -26, [0, side, 0]),
  w: 82,
  h: 47,
  depth: through ? 113 : 111,
  proud: 6,
  decks: through ? 0 : 2,
  through,
});

// What stands on her sides, as station and height: chain guns fore, midships
// and aft, a free rack behind them and the airlock under the bow.
const seats = [
  [176, 2],
  [446, -4],
  [726, -40],
  [796, -40],
];
const airlock = [192, -60];
const pods = [216, 246, 276, 306, 336, 366, 396];
// Where no plate may lie: the shoulders, the shuttle door, the hull number
// and two rows of windows, from station to station and from height to height.
const boards = [
  [618, 822, -24, 80],
  [518, 622, -57, 6],
  [626, 670, -55, -26],
  [224, 302, 7, 17],
  [328, 392, 7, 17],
  [180, 204, -72, -48],
];
const near = (s: number, z: number, r: number) => Math.hypot(s, z) < r;

export type Fit = {
  /** Painted near the bridge. */
  number: string;
  livery?: Livery;
  /** Sensors, fins and escape pods in place of guns and most of the missiles. */
  scout?: boolean;
  /** The bulkhead between her shuttle bays is folded away, so one hall runs through her. */
  through?: boolean;
};
export function frigate({ number, livery = paint, scout = false, through = false }: Fit) {
  const b = new HullBuilder();
  const coat = { livery };

  // The body and her bark, then the trenches and the shuttle doors cut out
  // of both.
  sweep(b, hull, section, livery.deep, { step: 13 });
  bark(b, hull, section, {
    seed: 'valor',
    from: 58,
    to: 888,
    clear: (s, y, z) => {
      const within = ([s0, s1, z0, z1]: number[]) => s > s0 && s < s1 && z > z0 && z < z1;
      // The bed of cells under the scout's bow.
      if (z < -70) return scout && s > 160 && s < 364;
      if (y < 60) return y > 29 && within(boards[0]);
      return (
        boards.some(within) ||
        seats.some(([d, e]) => near(s - d, z - e, 17)) ||
        (scout && pods.some((d) => near(s - d, z + 14, 10)))
      );
    },
    ...coat,
  });
  cutTrench(b, trench);
  for (const side of sides) cutMouth(b, shuttle(side, through));
  gunTrench(b, trench, coat);
  for (const side of sides) dockMouth(b, { ...shuttle(side, through), ...coat });

  // The stem, banded like the hull, and the nose either side of it with the
  // doors of a cargo bay: 8.5 m by 8 m.
  sweep(b, stem, prow, livery.deep, { step: 6 });
  bark(b, stem, prow, { seed: 'stem', from: 6, width: 20, length: 44, lift: [1.4, 3], over: 0.2, ...coat });
  block(b, wall(4, 0, 6, [1, 0, 0]), [-9, 9], [-34, 34], [-2, 3], livery.plate, { round: 5, bevel: 2 });
  for (const z of [-16, 28])
    block(b, wall(1, 0, z, [1, 0, 0]), [-1.6, 1.6], [-4.5, 4.5], [-0.5, 1], paint.dock, {
      round: 0.8,
      bevel: 0.2,
      glow: 1.6,
    });
  for (const side of sides) {
    const nose = wall(55, side * 50, -14, [1, 0, 0]);
    block(b, nose, [-34, 43], [-35, 38], [-3, 4], livery.plate, { round: 9, bevel: 2.5, cap: livery.deep });
    dockMouth(b, { p: shift(nose, 0, 0, 4), w: 53, h: 50, depth: 3, proud: 4, shut: true, ...coat });
  }

  // Thrusters above, below and at both ends, so she can slide, pitch and
  // flip without her main drives.
  thruster(b, place(114, 0, 56), 58, 27, 9, coat);
  thruster(b, place(114, 0, -75, KEEL), 62, 82, 13, { jets: 2, rows: 2, flank: [-1, 1], ...coat });
  thruster(b, place(918, 0, -75, KEEL), 58, 96, 13, { jets: 2, rows: 3, flank: [-1, 1], ...coat });
  for (const side of sides) {
    thruster(b, skin.flank(108, 0, 2, side), 46, 24, 6, coat);
    thruster(b, place(920, side * 62, scout ? 62 : 59), 54, 40, 15, { flank: [side], ...coat });
  }

  // The drive section and her two main drives, with a small one above and
  // below for the harbor.
  const stern = scout ? largeEngine : engine;
  sweep(b, stern, engineSection, livery.deep, { step: 6 });
  bark(b, stern, engineSection, {
    seed: 'drives',
    length: 90,
    clear: (s, y, z) => y > 60 && near(s - 930, z + 6, 17),
    ...coat,
  });
  for (const side of sides) {
    if (scout) mainDrive(b, 1000, side * 57, -5, 104, 104, 56, coat);
    else mainDrive(b, 1000, side * 53, -5, 94, 94, 50, coat);
  }
  for (const z of [36, -47]) mainDrive(b, 984, 0, z, 26, 26, 24, { petals: 0, ...coat });

  // Seats for the turrets on deck: two lasers between the barrels and the
  // after gun on the quarterdeck.
  const small = (at: Place) => turretPad(b, at, 'S', LENGTH, { drop: 9, ...coat });
  const large = (at: Place, drop = 14) => turretPad(b, at, 'M', LENGTH, { drop, flare: 1.4, ...coat });
  for (const s of [200, 300]) small(place(s, 0, 69));
  large(place(844, 0, 73), 38);
  // A cable trunk along the spine feeds the cannons.
  for (const [s0, s1] of [
    [150, 180],
    [220, 280],
    [320, 508],
  ])
    block(b, place((s0 + s1) / 2, 0, 57), [(s0 - s1) / 2, (s1 - s0) / 2], [-4, 4], [0, 9], livery.deep, {
      round: 1.5,
      cap: livery.weathered,
    });
  // Along each side: chain guns, a free rack, windows and the hull number.
  for (const side of sides) {
    for (const [s, z] of seats) small(skin.flank(s, z, 7, side));
    small(wall(930, side * (scout ? 118 : 111), -6, [0, side, 0]));
    const board = skin.flank(648, -40, 5, side);
    block(b, board, [-18, 18], [-11, 11], [-8, 0], livery.deep, { round: 3, bevel: 1 });
    hullNumber(b, board, number, 15);
  }
  windowRow(b, skin, 226, 300, 12, 9, { proud: 7, skip: 5 });
  windowRow(b, skin, 330, 390, 12, 7, { proud: 7, skip: 4 });

  // The keel: an airlock low on each side under the cargo bays, lasers, the
  // after gun and three pairs of lugs for the clamps of a carrier.
  for (const side of sides) {
    hatch(b, skin.flank(airlock[0], airlock[1], 2, side), 9, coat);
    small(place(376, side * 34, -84, KEEL));
    for (const s of [416, 566, 806]) lug(b, place(s, side * 43, -79, KEEL), 28, 17, 10, livery);
  }
  large(place(690, 0, -84, KEEL));

  // The bridge, with a visor of windows under a brow.
  sweep(b, bridge, dome, livery.deep, { step: 8 });
  bark(b, bridge, dome, { seed: 'bridge', low: 0.22, width: 17, length: 60, lift: [1, 2.6], over: 0.2, ...coat });
  pillar(
    b,
    [
      { z: 72, s0: 641, s1: 700, y: 0, w: 64 },
      { z: 82, s0: 647, s1: 700, y: 0, w: 70 },
      { z: 85, s0: 646, s1: 701, y: 0, w: 71 },
      { z: 87, s0: 649, s1: 699, y: 0, w: 67 },
    ],
    livery.deep,
    { round: 11, cap: livery.pale },
  );
  const visor = place(643.6, 0, 77.4, [0.86, 0, -0.51], [0, 1, 0]);
  for (let i = 0; i < 5; i++)
    block(b, shift(visor, (i - 2) * 9, 0), [-3.4, 3.4], [-2.6, 2.6], [-1, 0.6], paint.window, {
      round: 0.6,
      glow: 1.4,
    });
  for (const side of sides)
    for (let i = 0; i < 4; i++)
      block(
        b,
        wall(666 + i * 9, side * 33.6, 77.4, [0, side, -0.3]),
        [-3.2, 3.2],
        [-2.4, 2.4],
        [-1, 0.8],
        paint.window,
        {
          round: 0.6,
          glow: 1.4,
        },
      );

  if (scout) refit(b, livery);
  else {
    // The forward guns: a tall barbette above the breeches, and one under
    // the bow. Lasers on the bridge roof, a free bed on the keel, and the
    // missile cells on the sloping shoulders.
    large(place(570, 0, 73), 28);
    large(place(272, 0, -84, KEEL));
    large(place(488, 0, -84, KEEL));
    for (const s of [696, 734]) small(place(s, 0, 95));
    for (const side of sides) bayBed(b, shoulder(side), 190, 121, { rim: 3, drop: 8, ...coat });
  }
  return b.geometry();
}

// The drive's own blue, turned down: the coolant between the fins.
const COOLANT = 0x34546e;
// What the scout carries instead: a sensor mast between two low fairings, one
// bed of cells under the bow, cooling fins on the shoulders for a drive that
// jumps far and often, and a row of escape pods along each side.
function refit(b: HullBuilder, livery: Livery) {
  const coat = { livery };
  for (const side of sides) {
    block(b, place(577, side * 41, 66), [-62, 60], [-24, 24], [-22, 0], livery.plate, {
      round: 16,
      bevel: 5,
      cap: livery.deep,
    });
    const p = shoulder(side);
    bayBed(b, p, 190, 121, { rim: 3, drop: 8, ...coat });
    for (let i = 0; i < 9; i++) {
      const l = (i - 4) * 13,
        h = 21 - Math.abs(i - 4) * 1.6;
      fin(b, shift(p, 0, l), 88, h, i % 4 ? livery.plate : livery.weathered, livery.pale);
      if (i < 8) block(b, shift(p, 0, l + 6.5), [-78, 78], [-1, 1], [0, 1], COOLANT, { round: 0.6, glow: 0.5 });
    }
    for (const s of pods) hatch(b, skin.flank(s, -14, 2, side), 7.5, coat);
  }
  bayBed(b, place(262, 0, -80, KEEL), 190, 121, { rim: 3, drop: 12, ...coat });

  // The mast stands on the watch room, two tiers high.
  pillar(
    b,
    [
      { z: 50, s0: 536, s1: 616, y: 0, w: 46 },
      { z: 67, s0: 545, s1: 608, y: 0, w: 34 },
    ],
    livery.plate,
    { cap: livery.pale },
  );
  pillar(
    b,
    [
      { z: 66, s0: 551, s1: 604, y: 0, w: 27 },
      { z: 84, s0: 561, s1: 600, y: 0, w: 21 },
    ],
    livery.weathered,
    { cap: livery.pale },
  );
  const watch = place(555.4, 0, 75.5, [0.87, 0, 0.48], [0, 1, 0]);
  block(b, watch, [-10, 10], [-3.6, 3.6], [-3, 0.6], livery.deep, { round: 1 });
  for (const f of [-6, 0, 6])
    block(b, shift(watch, f, 0), [-2.2, 2.2], [-2, 2], [0, 1.2], paint.window, { round: 0.4, glow: 1.4 });
  pillar(
    b,
    [
      { z: 83, s0: 572, s1: 592, y: 0, w: 10 },
      { z: 102, s0: 577, s1: 587, y: 0, w: 5 },
    ],
    livery.pale,
  );
  // Two yards with a lamp at each tip.
  for (const [z, w] of [
    [89, 46],
    [97, 30],
  ]) {
    pillar(
      b,
      [z - 1.5, z + 1.5].map((level) => ({ z: level, s0: 578, s1: 587, y: 0, w })),
      livery.pale,
      { round: 1.5 },
    );
    for (const side of sides)
      block(b, place(582, side * (w / 2 - 2), z + 1.5), [-1.6, 1.6], [-1, 1], [-0.4, 1], paint.dock, {
        round: 0,
        glow: 1.6,
      });
  }
}
// A cooling fin with raked ends, half as long as given on either side of its place.
function fin(b: HullBuilder, p: Place, half: number, h: number, tint: number, edge: number) {
  const outline = [
    [-half, 0],
    [half, 0],
    [half - h, h],
    [h * 0.7 - half, h],
  ];
  const [port, starboard] = [1.4, -1.4].map((l) => outline.map(([f, u]) => on(p, f, l, u)));
  for (const [a, c, d, e] of [port, starboard]) b.quad(a, c, d, e, tint);
  for (const i of [1, 2, 3]) {
    const n = (i + 1) % 4;
    b.quad(port[i], port[n], starboard[n], starboard[i], edge);
  }
}

/** A far copy of her for the dock of a carrier. The place is her middle, her
 * bow looks along it, and `k` is the size of one of her thousandths there. */
export function berthed(b: HullBuilder, p: Place, k: number) {
  const { plate, weathered, deep, recess } = paint;
  const span = ([from, to]: number[]): [number, number] => [(500 - to) * k, (500 - from) * k];
  moored(b, p, k, hull, section, plate, { cap: deep });
  moored(b, p, k, stem, prow, weathered);
  moored(b, p, k, engine, engineSection, deep, { step: 40 });
  moored(b, p, k, bridge, dome, paint.pale);
  // Her two cannons in their trenches, and the doors of her cargo bay.
  for (const side of sides) {
    const across = (y: number, w: number): [number, number] => [(side * y - w) * k, (side * y + w) * k];
    block(b, p, span([50, 520]), across(55, 30), [40 * k, 62 * k], recess, { round: 0 });
    block(b, p, span([4, 510]), across(55, 13), [42 * k, 68 * k], paint.pale, { round: 0, cap: weathered });
    block(b, p, span([44, 60]), across(50, 30), [-44 * k, 24 * k], weathered, { round: 0 });
  }
}

export const geometry = (through = false) => frigate({ number: '07', through });
