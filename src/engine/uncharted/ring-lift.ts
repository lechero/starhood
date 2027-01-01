import type { BufferGeometry } from 'three';
import { livingSol } from '../../lib/world/system';
import { StationKit, type P } from '../station-kit';
import { blink, coat, lamp, steady } from './navy-ships';
import type { Mover } from './navy-work';
import { lettering } from './navy-yard';
import { JOINT, RING_ASIDE, RING_DEEP, RING_RADIUS } from './ring-place';

// The Plumb Line, the elevator between the Ring and the Earth. The Ring goes round
// in four and a half hours and the ground in twenty-four, so it cannot be tied to
// the ground. It hangs, and ends at the Bob, a station just above the air, where a
// shuttle from below needs a quarter of the speed of an orbit.
//
// The cable and what runs on it are in the frame of the band, in metres: x along
// it, y towards the Earth, z north. The head is built with north and up instead,
// about the cable, and turned at the end.

/** How high over the ground the Bob hangs, in metres. */
export const BOB = 100_000;
const ground = livingSol.bodies.find((body) => body.id === 'earth')!.radiusKm * 1000;
/** Where the cable hangs, past the harbor and on the side of the band that the berths look at, how wide its tape is,
 * how far over the middle of the band it starts, and how far down it goes. */
export const CABLE = {
  x: 5300,
  z: -250,
  tape: 24,
  over: 640,
  long: RING_RADIUS - RING_ASIDE.inward - ground - BOB,
};

const white = 0xe9edf6,
  pale = 0xcdd5e4,
  steel = 0x9aa7bf,
  shade = 0x515e7a,
  dark = 0x2b3038,
  tar = 0x23272d,
  gold = 0xd6a03c,
  orange = 0xe0752a,
  amber = 0xffb04a,
  flood = 0xfff0cf,
  red = 0xff3b22;
const D = RING_DEEP / 2;
const cells = { u: JOINT / 512, v: 17 };
/** The middle of the band, as far north of the cable. */
const MID = -CABLE.z;
/** How far the rails below the hall lead the cars. */
export const GUIDE = 900;

export function liftHead(): BufferGeometry {
  const k = new StationKit(0.7);
  // Two clamps round the band.
  for (const x of [-150, 150]) {
    const clamp: P[] = (
      [
        [-166, 190],
        [-166, -190],
        [-100, -D - 22],
        [100, -D - 22],
        [166, -190],
        [166, 190],
        [100, D + 22],
        [-100, D + 22],
      ] as const
    ).map(([n, u]) => [x, MID + n, u]);
    k.rail(clamp, [1, 0, 0], 30, 60, white, { closed: true });
    k.rail(clamp, [1, 0, 0], 36, 12, gold, { closed: true });
    // And what holds the hall to them.
    for (const u of [-180, 150]) k.tube([x, 92, u], [x * 0.45, 30, u], 15, pale, { sides: 6 });
  }
  for (const u of [-180, 150]) k.box(0, 92, u, 300, 30, 40, steel);
  // The hall about the cable, with a landing for the cars half-way up.
  k.lathe(
    [0, 0, 0],
    'z',
    [
      [58, -310, steel, 0],
      [84, -292, white, 0],
      [84, -262, shade, -1.2],
      [84, -110, white, 0],
      [150, -84],
      [186, -62, white, 0],
      [186, -50, shade, -1.3],
      [180, -18, white, 0],
      [118, 6],
      [90, 20, pale, -1],
      [90, 190, white, 0],
      [112, 202],
      [112, 222, gold, 0],
      [104, 232, steel, 0],
      [50, 236],
    ],
    pale,
    { cells, steps: 36 },
  );
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) * Math.PI) / 4,
      c = Math.cos(a),
      s = Math.sin(a);
    k.tube([92 * c, 92 * s, -290], [92 * c, 92 * s, -96], 9, white, { sides: 5 });
    k.patch(lamp(178 * c, 178 * s, -8, 4), i % 2 ? amber : flood, i % 2 ? blink(i / 8) : steady, true);
  }
  // The headframe, and the wheel that the cable runs over to its winch on the roof of the band.
  const R = 58,
    top = CABLE.over;
  for (const s of [-1, 1]) {
    k.tube([s * 62, -34, 226], [s * 30, R, top], 11, gold, { r2: 8, sides: 6 });
    k.tube([s * 62, MID - 70, D + 20], [s * 30, R, top], 11, gold, { r2: 8, sides: 6 });
    k.tube([s * 50, 2, 378], [s * 50, 138, 420], 6, pale, { sides: 4 });
    k.tube([s * 41, 24, 500], [s * 41, 96, 520], 6, pale, { sides: 4 });
    k.box(s * 30, R, top, 12, 40, 40, white);
  }
  for (const [n, u, w] of [
    [-6, 360, 106],
    [22, 490, 84],
    [128, 430, 104],
  ])
    k.tube([-w / 2, n, u], [w / 2, n, u], 6, pale, { sides: 4 });
  k.lathe(
    [0, R, top],
    'x',
    [
      [R - 12, -15],
      [R + 3, -17],
      [R + 3, -13],
      [R - 1, -12],
      [R - 1, 12],
      [R + 3, 13],
      [R + 3, 17],
      [R - 12, 15],
    ],
    gold,
    { closed: true, steps: 32 },
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    k.tube([0, R, top], [0, R + (R - 8) * Math.cos(a), top + (R - 8) * Math.sin(a)], 4.5, white, { sides: 4 });
  }
  k.tube([-26, R, top], [26, R, top], 12, steel, { sides: 8 });
  const half = CABLE.tape / 2;
  k.quad([-half, 2 * R - 6, top + 22], [half, 2 * R - 6, top + 22], [half, MID, D + 66], [-half, MID, D + 66], pale);
  k.box(0, MID + 10, D + 44, 170, 120, 74, white);
  k.box(0, MID + 10, D + 84, 182, 132, 5, gold);
  k.box(0, MID + 10, D + 89, 166, 116, 8, pale);
  k.box(0, MID - 52, D + 46, 130, 3, 24, amber, 0, 1.1);
  k.patch(lamp(0, R, top + R + 14, 6), red, blink(0), true);
  for (const s of [-1, 1]) k.patch(lamp(s * 62, MID - 70, D + 40, 4), flood, steady, true);
  // The rails that lead the cars out, with a round of lamps that runs down them.
  const hoops = 9;
  for (let i = 0; i < 4; i++) {
    const a = ((i + 0.5) * Math.PI) / 2,
      c = Math.cos(a),
      s = Math.sin(a);
    k.tube([62 * c, 62 * s, -300], [62 * c, 62 * s, -GUIDE], 5, pale, { sides: 4 });
  }
  for (let j = 1; j <= hoops; j++) {
    const u = -300 - ((GUIDE - 300) * j) / hoops,
      last = j === hoops;
    const r = last ? 76 : 66;
    k.lathe(
      [0, 0, u],
      'z',
      [
        [r - 6, -5],
        [r + 5, -5],
        [r + 5, 5],
        [r - 6, 5],
      ],
      last ? gold : j % 3 ? steel : white,
      { closed: true, steps: 20 },
    );
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      k.patch(lamp((r + 8) * Math.cos(a), (r + 8) * Math.sin(a), u, 3), amber, blink(-j * 0.11), true);
    }
  }
  // Freight, on a landing on either side.
  const tones = [gold, pale, orange, steel, white, 0x7b8698];
  for (const s of [-1, 1]) {
    k.box(s * 305, 20, -72, 250, 128, 12, steel);
    k.box(s * 305, -45, -66, 250, 4, 14, gold);
    for (const x of [215, 385]) k.tube([s * x, 78, -78], [s * x, 100, -170], 7, pale, { sides: 4 });
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 3; j++) {
        const n = (i * 5 + j * 3 + (s > 0 ? 2 : 0)) % 7,
          high = n % 4;
        for (let h = 0; h < high; h++)
          k.box(
            s * (206 + i * 33),
            -16 + j * 34,
            -58 + h * 15,
            29,
            26,
            13.5,
            tones[(i + 2 * j + h * 3 + n) % tones.length],
          );
      }
    // A crane over them.
    k.tube([s * 430, 60, -70], [s * 430, 60, 60], 6, gold, { sides: 5 });
    k.truss([s * 452, 66, 56], [s * 250, 8, 56], 12, gold, { bays: 9, rod: 2 });
    k.tube([s * 300, 22, 50], [s * 300, 22, 4], 1.6, dark, { sides: 3 });
    k.box(s * 300, 22, 0, 29, 26, 13, orange);
    k.patch(lamp(s * 430, 60, 68, 3.5), red, blink(s > 0 ? 0.3 : 0.8), true);
    for (const x of [200, 410]) k.patch(lamp(s * x, -42, -52, 3), flood, steady, true);
  }
  // Its name, for whoever looks up from the berths.
  const sign = D + 34;
  k.box(470, MID, sign - 7, 530, 262, 12, tar);
  for (const s of [-1, 1]) {
    k.box(470, MID + s * 133, sign - 4, 540, 7, 18, gold);
    k.box(470 + s * 267, MID, sign - 4, 7, 262, 18, gold);
    for (const x of [-180, 0, 180]) k.box(470 + x, MID + s * 90, D + 8, 16, 16, 34, steel);
    for (const n of [-1, 1]) k.patch(lamp(470 + s * 262, MID + n * 128, sign + 12, 4), amber, steady, true);
  }
  lettering(k, 'PLUMB', 470, MID + 62, sign, 96);
  lettering(k, 'LINE', 470, MID - 62, sign, 96);
  k.patch(
    [
      [
        [232, MID - 1.5, sign + 0.2],
        [232, MID + 1.5, sign + 0.2],
      ],
      [
        [708, MID - 1.5, sign + 0.2],
        [708, MID + 1.5, sign + 0.2],
      ],
    ],
    gold,
    coat(1),
  );
  return k
    .geometry()
    .rotateX(Math.PI / 2)
    .translate(CABLE.x, 0, CABLE.z);
}

/** How far beside the cable the middle of a car is, in metres. */
const ASIDE = 35;
/** A car, a hundred metres long, which holds the cable on its left. Its nose points to the Earth. */
export function liftCar(): BufferGeometry {
  const k = new StationKit(0.6);
  k.lathe(
    [0, 0, 0],
    'y',
    [
      [0, -50, steel, 0],
      [11, -47],
      [18, -35, white, 0],
      [18, -25, amber, 1.9],
      [18, -18, white, 0],
      [18, -10, amber, 1.9],
      [18, -3, white, 0],
      [18, 5, gold, 0],
      [18, 14, white, 0],
      [18, 32],
      [11, 45, steel, 0],
      [0, 50],
    ],
    white,
    { steps: 14 },
  );
  for (const y of [-26, 22]) {
    k.box(-21, y, 0, 10, 12, 20, steel);
    k.box(-26, y, 0, 5, 18, 26, dark);
  }
  // A light at either end that is seen from the berths.
  k.patch(lamp(0, 53, 0, 6.5), flood, steady, true);
  k.patch(lamp(0, -53, 0, 4.5), amber, steady, true);
  return k.geometry();
}

/** Seconds from one car to the next, how long one is in the hall, and how it picks up speed, in metres a second squared. */
const EVERY = 44,
  STAND = 14,
  PULL = 3.2;
/** Cars on the way at once in either direction, as far as they can be told from the lamps of the cable. */
const CARS = 6;
/** A car disappears among those lamps about here, in metres down. */
const LOST = [55_000, 95_000] as const;
/** How far down a car is, and how large it is drawn, so many seconds into its way. */
export function carAt(t: number): [down: number, size: number] {
  const gone = Math.max(0, t - STAND),
    down = 0.5 * PULL * gone * gone;
  const share = Math.max(0, Math.min(1, (down - LOST[0]) / (LOST[1] - LOST[0])));
  return [down, 1 - share * share * (3 - 2 * share)];
}
const wrap = (t: number, whole: number) => ((t % whole) + whole) % whole;
/** Down on the east side of the cable, and up on the west. */
export const cars: Mover[] = [1, -1].flatMap((way) =>
  Array.from({ length: CARS }, (_, i): Mover => (seconds, { spot, turn, burn }, n) => {
    const t = wrap(seconds + 20 + (i + (way > 0 ? 0 : 0.5)) * EVERY, CARS * EVERY),
      [down, size] = carAt(way > 0 ? t : CARS * EVERY - t);
    spot.setXYZW(n, CABLE.x + way * ASIDE, 40 + down, CABLE.z, size);
    turn.setXYZW(n, 0, way > 0 ? 0 : 1, 0, way > 0 ? 1 : 0);
    burn.setX(n, 1);
  }),
);
