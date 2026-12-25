import { sides } from '../hull-kit';
import { edge, ember, feathers, frame, hood, lay, lozenge, marks, mast, night, plate, pointOf, rim, seats, shells, slate, slot, spine, spot, tier, tiles, turbine, vane, violet, yard, type Form, type Yard } from './black-kit'; // prettier-ignore
import { spec } from './mauler.data';

// Mauler, the battlecruiser that wants to be seen: a square mouth in a stepped
// nose, collars around a long body, tiles of reactive armor all over her and
// three round drives. That is her class sheet. Book three saw her from close
// by, and what it adds is here too: raised levels along both sides, a swelling
// amidships that they cut into steps, two great fins like those of a sea
// animal, and only a few spikes. Metres from the bow, and one hull unit is 9.9
// of them.
const METRES = 3960;

/** How far the two great fins stand out from the hull, in metres. Her class
 * sheet prints a beam of 1,000 m and draws one of 2,260 m. The book measures 1
 * km at her widest, so the printed number is right, and the fins lie close.
 * The four small ones of the sheet stand steep and make
 * her 500 m high. */
const FINS = 244,
  SMALL = 150;

/** Station, half the keel and its height, half the beam, the groove, half the deck and its height. */
const body = shells(34, [
  [470, 128, -118, 188, 0, 140, 118],
  [700, 144, -126, 208, 0, 156, 126],
  [1200, 156, -136, 224, 0, 170, 136],
  [1800, 172, -146, 244, 0, 186, 146],
  [2400, 186, -154, 262, 0, 200, 154],
  [3000, 184, -152, 262, 0, 198, 152],
  [3420, 168, -138, 244, 0, 182, 138],
  [3560, 160, -126, 232, 0, 172, 126],
]);
/** The raised levels along her sides: each one is shorter than the last and stands farther out. */
const level = (rows: [s: number, half: number][], high: number) =>
  shells(
    10,
    rows.map(([s, half]) => [s, half - 7, -high, half, 0, half - 7, high]),
  );
const levels = [
  level([[980, 205], [1160, 244], [2100, 286], [2820, 288], [3160, 240]], 46), // prettier-ignore
  level([[1330, 236], [1470, 274], [2100, 312], [2560, 312], [2800, 270]], 34), // prettier-ignore
  level([[1640, 272], [1760, 306], [2080, 332], [2330, 332], [2520, 292]], 20), // prettier-ignore
];
/** The nose, between the mouth and the first collar. */
const nose = shells(26, [
  [210, 104, -96, 158, 0, 112, 96],
  [330, 112, -104, 168, 0, 122, 104],
  [500, 116, -106, 172, 0, 126, 106],
]);
/** The frame of the three drives. */
const stern = shells(26, [
  [3440, 170, -112, 236, 0, 180, 112],
  [3540, 226, -128, 296, 0, 236, 128],
  [3790, 232, -128, 300, 0, 242, 128],
  [3826, 220, -118, 286, 0, 230, 118],
]);
/** A collar: the section of a form, grown by so many metres over a short length. */
const collar = (form: Form, from: number, to: number, grow: number): Form => {
  const ring = (s: number, k: number) => {
    const count = (form.knots[0].length - 1) / 2,
      // The middle of the crown is the end of the last face.
      at = Array.from({ length: count }, (_, i) => pointOf(form, s, i, 0)),
      wide = Math.max(...at.map(([y]) => y)),
      high = at.at(-1)![1];
    return [s, ...at.flatMap(([y, z]) => [y * (1 + (k * grow) / wide), z * (1 + (k * grow) / high)])];
  };
  return { knots: [ring(from, -0.2), ring(from + grow * 0.9, 1), ring(to - grow * 0.5, 1), ring(to, -0.2)] };
};
const collars = [
  collar(body, 474, 580, 16),
  collar(body, 1130, 1230, 14),
  collar(body, 2120, 2220, 14),
  collar(body, 3300, 3420, 24),
];
/** The long house on her back, in three steps, and its tower. */
const house = [
  tier([
    [1180, 58, 40, 130, 150],
    [1260, 78, 66, 130, 184],
    [2300, 84, 70, 140, 190],
    [2440, 66, 44, 146, 162],
  ]),
  tier([
    [1420, 44, 34, 180, 196],
    [1480, 60, 50, 180, 214],
    [2160, 62, 52, 184, 218],
    [2240, 46, 34, 184, 196],
  ]),
  tier([
    [1780, 34, 26, 208, 222],
    [1820, 46, 34, 208, 244],
    [1990, 46, 32, 210, 246],
    [2050, 34, 22, 210, 226],
  ]),
];

/** One of the four small fins, swept back in one direction. Its rows are shares of its reach. */
const swept = (y: number, z: number, angle: number, from: number, thick: number) => {
  const [dy, dz] = [Math.cos(angle) * SMALL, Math.sin(angle) * SMALL],
    row = (s: number, inner: number, outer: number, k: number) =>
      [s, y + dy * inner, z + dz * inner, y + dy * outer, z + dz * outer, thick * k]; // prettier-ignore
  const long = METRES - 60 - from;
  return vane([
    row(from, 0, 0.05, 0.3),
    row(from + long * 0.2, 0, 0.3, 0.8),
    row(from + long * 0.44, 0, 0.62, 1),
    row(from + long * 0.66, 0, 0.9, 1),
    row(from + long * 0.78, 0.04, 1, 0.9),
    row(from + long * 0.9, 0.5, 1, 0.6),
    row(from + long, 0.94, 0.985, 0.16),
  ]);
};
/** A great fin: round in front, hollow behind, and bent down toward its tip like the fluke of a whale. */
const fluke = () => {
  const root = 252,
    row = (s: number, inner: number, outer: number, thick: number) =>
      [s, root + FINS * inner, -58 * inner ** 2, root + FINS * outer, -58 * outer ** 2, thick]; // prettier-ignore
  return vane([
    row(2700, 0, 0.1, 20),
    row(2790, 0, 0.34, 48),
    row(2920, 0, 0.56, 70),
    row(3100, 0, 0.76, 78),
    row(3320, 0, 0.91, 74),
    row(3520, 0, 0.98, 60),
    row(3680, 0.14, 1, 46),
    row(3810, 0.44, 1, 32),
    row(3900, 0.7, 0.99, 20),
    row(METRES, 0.93, 0.965, 6),
  ]);
};
/** One pair out, one up and one down. */
const fins = [fluke(), swept(168, 118, 0.95, 3080, 40), swept(160, -118, -0.98, 3100, 40)];

/** The square mouth and what lies in it. */
function mouth(h: Yard) {
  frame(h, [
    [150, 74, 40, night],
    [150, 90, 52, night],
    [84, 90, 52, slate],
    [84, 106, 64, night],
    [30, 106, 64, slate],
    [30, 118, 74, night],
    [0, 118, 74, rim],
    [0, 132, 86, slate],
    [14, 150, 100, slate],
    [160, 152, 100, night],
    [186, 132, 84, night],
    [250, 132, 84, night],
  ]);
  // Heavy lips of armor on all four sides of it.
  for (const up of [1, -1])
    for (const [y, half] of [[0, 34], [76, 32], [-76, 32]])
      plate(h, spot(h, 88, y, up * 100, [0, 0, up]), [[66, half - 6], [54, half], [-58, half], [-58, -half], [54, -half], [66, 6 - half]], [-6, 6], y ? night : slate, { cut: 2 }); // prettier-ignore
  for (const side of sides)
    for (const z of [-30, 30]) plate(h, spot(h, 88, side * 151.5, z, [0, side, 0]), [[62, 22], [52, 27], [-58, 27], [-58, -27], [52, -27], [62, -22]], [-6, 6], night, { cut: 2 }); // prettier-ignore
  // Bars across the throat, with a faint light behind them.
  for (const y of [-52, -26, 0, 26, 52]) plate(h, spot(h, 118, y, 0), [[16, 5], [-16, 5], [-16, -5], [16, -5]], [-51, 51], slate); // prettier-ignore
  plate(h, spot(h, 146, 0, 0, [1, 0, 0], [0, 0, 1]), [[7, 66], [-7, 66], [-7, -66], [7, -66]], [-6, 2], violet.glow, { glow: 0.4 }); // prettier-ignore
}

export function geometry() {
  const h = yard(METRES);
  const paint = (face: number) => (face === 6 || face === 0 ? slate : night);
  mouth(h);
  lay(h, nose, { step: 100, tint: paint });
  lay(h, body, { step: 80, tint: paint });
  lay(h, stern, { step: 80, tint: paint });
  for (const ring of collars) lay(h, ring, { step: 200, tint: slate });
  for (const step of house) lay(h, step, { step: 120 });
  for (const [i, step] of levels.entries()) {
    lay(h, step, { step: 60, tint: (face) => (face === 1 || face === 5 ? slate : night) });
    // The rim of every level catches the light, so that one can count them.
    for (const corner of [2, 5]) edge(h, step, corner, [step.knots[0][0], step.knots.at(-1)![0]], 7 - i, 60);
  }
  // A few spikes, far apart. Noir Navio is covered with them.
  spine(h, [[3060, 210, 100], [3300, 262, 176], [3520, 290, 206]], 24); // prettier-ignore
  spine(h, [[3180, 214, -100], [3400, 262, -160], [3600, 286, -184]], 20); // prettier-ignore
  for (const form of fins) lay(h, form, { step: 60, tint: (face) => (face === 1 || face === 2 ? slate : night) });

  // Tiles of reactive armor, wide enough to count from far away.
  const housed = (s: number, y: number, z: number) => z > 100 && s > 1170 && s < 2450 && y < 78;
  tiles(h, nose, [0, 1, 5, 6], { seed: 'mauler-nose', from: 226, to: 470, long: 61, wide: 46, lift: 5 });
  for (const [i, [from, to]] of [
    [584, 1126],
    [1236, 2114],
    [2226, 3296],
  ].entries())
    tiles(h, body, [0, 1, 5, 6], { seed: `mauler-body-${i}`, from, to, long: 84, wide: 54, lift: 6, skip: housed });
  tiles(h, stern, [0, 1, 5, 6], { seed: 'mauler-stern', from: 3548, to: 3786, long: 60, wide: 60, lift: 5 });
  for (const [i, form] of fins.entries()) {
    const [from, to] = [form.knots[2][0] - (i ? 120 : 20), form.knots.at(-1)![0]];
    tiles(h, form, [0, 1, 2, 3], { seed: `mauler-fin-${i}`, from, to: to - 120, long: 78, wide: 52, lift: 5 });
    edge(h, form, 2, [form.knots[0][0] + 30, to - 4], i ? 8 : 12, 60);
    edge(h, form, 5, [form.knots[i ? 4 : 6][0], to - 4], i ? 7 : 10, 60);
  }
  for (const [i, step] of house.entries())
    feathers(h, step, [0], { seed: `mauler-house-${i}`, from: step.knots[1][0], to: step.knots[2][0], long: 130, wide: 40, lift: 4 }); // prettier-ignore

  // Doors and vents, in the size they have on every ship.
  marks(h, body, [0, 1, 5, 6], { seed: 'mauler-marks', from: 600, to: 3280, count: 90, over: 8.4, size: 1.5, mounts: spec.mounts, skip: housed }); // prettier-ignore
  marks(h, house[0], [0, 1], { seed: 'mauler-marks-house', from: 1290, to: 2280, count: 26, over: 4.6, size: 1.2, mounts: spec.mounts, skip: (s, y, z) => z > 180 && y < 62 }); // prettier-ignore

  for (const [form, from, to] of [
    [nose, 216, 480],
    [body, 580, 3300],
    [stern, 3450, 3820],
  ] as const)
    for (const [corner, wide] of [
      [2, 9],
      [5, 10],
      [6, 8],
      [1, 8],
    ])
      edge(h, form, corner, [from, to], wide, 120);
  for (const ring of collars) edge(h, ring, 6, [ring.knots[0][0], ring.knots[3][0]], 7, 200);
  for (const step of house) edge(h, step, 1, [step.knots[0][0], step.knots[3][0]], 6, 200);

  // Five plasma cannons a side, each under a cover of its own.
  for (const side of sides)
    for (const s of [2560, 2670, 2780, 2890, 3000]) {
      plate(
        h,
        spot(h, s, side * 150, 154),
        [
          [44, -50],
          [44, 44],
          [-44, 44],
          [-44, -50],
        ],
        [-8, 6.4],
        slate,
        { cut: 2 },
      );
      hood(h, spot(h, s, side * 134, 160, [0, 0, 1], [0, -side, 0]), 74, 84, 30, 8);
    }

  // Heat leaves her through slots behind the house and beside the drives.
  for (const side of sides) {
    for (const s of [2480, 3080, 3170]) slot(h, spot(h, s, side * 62, 157), 60, 9, ember, 0.5);
    for (const s of [3600, 3680]) slot(h, spot(h, s, side * 168, 130), 52, 9, ember, 0.5);
  }

  // The bridge stands in the open, and still without a window.
  const crown = spot(h, 1896, 0, 246);
  plate(h, crown, [[62, 14], [40, 30], [-44, 30], [-70, 0], [-44, -30], [40, -30], [62, -14]], [-6, 12], slate, { cut: 3 }); // prettier-ignore
  // Masts, which no other black ship of the pack would dare to carry.
  mast(h, 1960, 0, 250, 26, 4.4, 2);
  mast(h, 2020, 18, 226, 48, 3.6);
  mast(h, 2130, 30, 214, 58, 4, 2);
  mast(h, 2380, 26, 172, 84, 4.4, 2);
  mast(h, 1330, 34, 184, 48, 3.6, 2);

  // Three round drives in a row, between two shelves.
  for (const y of [0, 190]) turbine(h, 3914, y, 0, 84, violet);
  for (const up of [1, -1])
    plate(h, spot(h, 3800, 0, up * 119, [0, 0, up]), [[50, 226], [-46, 236], [-84, 176], [-58, 96], [-84, 0], [-58, -96], [-84, -176], [-46, -236], [50, -226]], [-24, 5], slate, { cut: 3 }); // prettier-ignore
  for (const side of sides) plate(h, spot(h, 3840, side * 95, 0), lozenge(70, 16, 24), [-108, 108], night, { cut: 2 });

  seats(h, spec.mounts, { plain: true });
  return h.b.geometry();
}
