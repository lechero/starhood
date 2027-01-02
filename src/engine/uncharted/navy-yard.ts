import { Float32BufferAttribute, Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { navy, type NavyId } from '../../lib/world/navy';
import { taken } from '../shelf';
import { StationKit, type P } from '../station-kit';
import { navySlip } from './navy-slip';
import { blink, coat, heading, lamp, navyGeometry, weld } from './navy-ships';

// Norfolk, the harbor of the Earth Navy on the Ring: a grey quay along the side of
// the band, three piers that stand out from it, a dry dock for one ship and a
// tower with the Navy's flat radars. Away from the Earth is up, as on the ground.
//
// Metres, in a frame of its own: x along the band, y north, z up. The quay lies on
// z 0 and the piers run south. `earth-ring.ts` hangs it on the band, and what moves
// about in it is in `navy-work.ts`.

const haze = 0x929ca3,
  pale = 0xb4bdc2,
  shaded = 0x6b757d,
  deck = 0x555d65,
  tar = 0x1c2126,
  white = 0xf2f5f6,
  yellow = 0xf0b72f,
  orange = 0xd9692a,
  amber = 0xffb04a,
  red = 0xff3b22,
  blue = 0x1d3557;

/** How far along the band it reaches from its own middle, how far south, and how wide its quay is. */
export const YARD = { half: 1700, quay: 300, south: 1500 };
export const EDGE = -YARD.quay;
/** The piers: where each stands along the quay, how long and how wide it is. */
export const piers = [
  { x: -1010, long: 1130, wide: 96 },
  { x: -60, long: 800, wide: 84 },
  { x: 640, long: 620, wide: 76 },
];
/** The dry dock. */
export const DOCK = { x0: 1010, x1: 1230, long: 560 };

/** Where a ship lies, and whether she lies with her bow to the quay. Then the number on her deck stands upright for
 * whoever looks up from the berths. */
export type Mooring = { ship: NavyId; number: string; at: P; inward: boolean };
export const moorings: Mooring[] = [
  { ship: 'yorktown', number: navy.yorktown.number, at: [-1240, EDGE - 590, 22], inward: true },
  { ship: 'decatur', number: navy.decatur.number, at: [-920, EDGE - 470, 14], inward: true },
  { ship: 'tarawa', number: navy.tarawa.number, at: [-200, EDGE - 420, 16], inward: true },
  { ship: 'decatur', number: '61', at: [24, EDGE - 330, 14], inward: false },
  { ship: 'barracuda', number: navy.barracuda.number, at: [576, EDGE - 250, 8], inward: false },
  { ship: 'barracuda', number: '24', at: [704, EDGE - 330, 8], inward: true },
  // In the dry dock, on blocks.
  { ship: 'decatur', number: '88', at: [(DOCK.x0 + DOCK.x1) / 2, EDGE - 300, 0], inward: true },
];

/** The spot on the quay where the landers come down. */
export const PAD: P = [640, -150, 1.6];
/** A place on a ship that lies here: so far from her stern and to port of her keel, and so high, each in parts of 240 to her length. */
export function aboard(ship: NavyId, s: number, y: number, z: number): P {
  const { at, inward } = moorings.find((m) => m.ship === ship)!,
    k = (navy[ship].metres / 240) * (inward ? 1 : -1);
  return [at[0] - k * y, at[1] + k * (s - 120), at[2] + Math.abs(k) * z];
}

type Flat = [x: number, y: number];
/** Paint on a floor. */
function line(k: StationKit, a: Flat, b: Flat, wide: number, z: number, tone: number, n = 1) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
    u = (-(b[1] - a[1]) / l) * (wide / 2),
    v = ((b[0] - a[0]) / l) * (wide / 2);
  k.quad(
    [a[0] - u, a[1] - v, z],
    [b[0] - u, b[1] - v, z],
    [b[0] + u, b[1] + v, z],
    [a[0] + u, a[1] + v, z],
    tone,
    coat(n),
  );
}
// Square capitals, five cells tall and mostly four wide.
const capitals: Record<string, string> = {
  N: '10011101101110011001',
  O: '11111001100110011111',
  R: '11101001111010101001',
  F: '11111000111010001000',
  L: '10001000100010001111',
  K: '10011010110010101001',
  P: '11101001111010001000',
  U: '10011001100110011111',
  M: '1000111011101011000110001',
  B: '11101001111010011110',
  I: '11111',
  E: '11111000111010001111',
  A: '01101001111110011001',
  C: '11111000100010001111',
  D: '11101001100110011110',
  S: '11111000111100011111',
};
/** Between two letters, in cells. */
const GAP = 1.1;
/** A word on a floor. What lies under it in coats of paint has to be below `over`. */
export function lettering(k: StationKit, text: string, x: number, y: number, z: number, size: number, over = 0) {
  const cell = size / 5,
    starts = [0];
  for (const letter of text) starts.push(starts[starts.length - 1] + capitals[letter].length / 5 + GAP);
  for (const [dx, dy, n, tone] of [
    [0.3, -0.3, 2, tar],
    [0, 0, 3, white],
  ])
    [...text].forEach((letter, i) => {
      const bits = capitals[letter],
        across = bits.length / 5,
        x0 = x + (starts[i] - starts[text.length] / 2 + GAP / 2 + dx) * cell;
      for (let row = 0; row < 5; row++)
        for (let j = 0; j < across; j++) {
          if (bits[row * across + j] !== '1') continue;
          let end = j;
          while (end < across - 1 && bits[row * across + end + 1] === '1') end++;
          const mid = y + (2 - row + dy) * cell;
          line(k, [x0 + j * cell, mid], [x0 + (end + 1) * cell, mid], cell * 1.01, z + 0.2 * n, tone, n + over);
          j = end;
        }
    });
}
/** The Navy's star in its disc. */
function star(k: StationKit, x: number, y: number, z: number, r: number) {
  const ring = (count: number, radius: number, inner: number, lift: number): P[] =>
    Array.from({ length: count }, (_, i) => {
      const a = Math.PI / 2 + (i * 2 * Math.PI) / count,
        q = i % 2 ? inner : radius;
      return [x + q * Math.cos(a), y + q * Math.sin(a), z + lift];
    });
  k.fan(ring(32, r * 1.08, r * 1.08, 0.3), white, coat(1));
  k.fan(ring(32, r, r, 0.6), blue, coat(2));
  k.fan(ring(10, r * 0.9, r * 0.35, 0.9), white, coat(3));
}
/** A house whose sides lean in and whose corners are cut. `faces` come round from the south. */
export function tower(
  k: StationKit,
  x: number,
  y: number,
  levels: [z: number, w: number, d: number, cut: number][],
  tone: number,
) {
  const rings = levels.map(([z, w, d, cut]): P[] => {
    const a = w / 2,
      b = d / 2;
    return [
      [x - a + cut, y - b, z],
      [x + a - cut, y - b, z],
      [x + a, y - b + cut, z],
      [x + a, y + b - cut, z],
      [x + a - cut, y + b, z],
      [x - a + cut, y + b, z],
      [x - a, y + b - cut, z],
      [x - a, y - b + cut, z],
    ];
  });
  for (let j = 0; j + 1 < rings.length; j++)
    for (let i = 0; i < 8; i++) {
      const n = (i + 1) % 8;
      k.quad(rings[j][i], rings[j][n], rings[j + 1][n], rings[j + 1][i], i % 2 ? pale : tone);
    }
  k.fan(rings.at(-1)!, shaded);
  /** A point of a face, 0 to 1 along it and up it, and how far out. */
  return (j: number, i: number, t: number, u: number, lift = 1): P => {
    const a = rings[j][i],
      b = rings[j][(i + 1) % 8],
      c = rings[j + 1][i],
      e = rings[j + 1][(i + 1) % 8];
    const p = a.map((v, n) => (v + (b[n] - v) * t) * (1 - u) + (c[n] + (e[n] - c[n]) * t) * u);
    const along = b.map((v, n) => v - a[n]),
      up = c.map((v, n) => v - a[n]);
    const n = [
      along[1] * up[2] - along[2] * up[1],
      along[2] * up[0] - along[0] * up[2],
      along[0] * up[1] - along[1] * up[0],
    ];
    const l = Math.hypot(...n) || 1;
    return p.map((v, m) => v + (n[m] / l) * lift) as P;
  };
}
type Face = ReturnType<typeof tower>;
export function radar(k: StationKit, face: Face, storey: number, side: number, wide = 0.74, tall = 0.7, mid = 0.5) {
  for (const [s, n, tone] of [
    [1, 1, shaded],
    [0.86, 2, white],
  ])
    k.fan(
      Array.from({ length: 8 }, (_, i) => {
        const a = ((i + 0.5) * Math.PI) / 4,
          r = (s / Math.cos(Math.PI / 8)) * 0.5;
        return face(storey, side, 0.5 + wide * r * Math.cos(a), mid + tall * r * Math.sin(a), 0.8 * n);
      }),
      tone,
      coat(n),
    );
}
export function glazing(
  k: StationKit,
  face: Face,
  storey: number,
  sides: number[],
  u0: number,
  u1: number,
  tone: number,
  glow: number,
) {
  for (const i of sides)
    k.quad(
      face(storey, i, 0.05, u0),
      face(storey, i, 0.95, u0),
      face(storey, i, 0.95, u1),
      face(storey, i, 0.05, u1),
      tone,
      glow,
    );
}
/** A shed with a row of lit doors towards the piers. */
function shed(k: StationKit, x: number, y: number, w: number, d: number, h: number, doors: number, tone = haze) {
  k.pod(x, y, h / 2, w, d, h, tone, { along: 'x', round: 0.28, bevel: 3 });
  for (let i = 0; i < doors; i++) {
    const at = x + ((i + 0.5) / doors - 0.5) * w * 0.94,
      wide = (w / doors) * 0.32;
    k.quad(
      [at - wide, y - d / 2 - 0.8, 2],
      [at + wide, y - d / 2 - 0.8, 2],
      [at + wide, y - d / 2 - 0.8, h * 0.62],
      [at - wide, y - d / 2 - 0.8, h * 0.62],
      i % 3 === 1 ? amber : tar,
      i % 3 === 1 ? 0.7 : coat(1),
    );
  }
}
/** A crane on rails: two portals, a beam across the dock and a house on the beam. */
function crane(k: StationKit, x0: number, x1: number, y: number, tall: number) {
  for (const x of [x0, x1]) {
    for (const s of [-1, 1]) k.tube([x, y + s * 26, 0], [x, y + s * 8, tall], 5, yellow, { sides: 6 });
    k.tube([x, y - 19, tall * 0.4], [x, y + 19, tall * 0.4], 3, yellow, { sides: 5 });
    k.box(x, y, 4, 14, 66, 8, tar);
  }
  for (const s of [-1, 1]) k.box((x0 + x1) / 2, y + s * 9, tall + 6, x1 - x0 + 90, 6, 14, yellow);
  k.box(x0 + (x1 - x0) * 0.62, y, tall + 2, 26, 26, 16, white);
  k.box(x0 + (x1 - x0) * 0.62, y, tall - 5, 24, 24, 3, amber, 0, 1.3);
  for (const s of [-1, 1])
    k.tube([x0 + (x1 - x0) * 0.62, y + s * 6, tall - 6], [x0 + (x1 - x0) * 0.62, y + s * 6, 66], 0.9, tar, {
      sides: 4,
    });
  for (const x of [x0 - 40, x1 + 40]) k.patch(lamp(x, y, tall + 18, 4), red, blink(0), true);
}
/** One of the two over the dry dock, about the middle of it. They go to and fro. */
export function navyCrane() {
  const k = new StationKit(0.7),
    half = (DOCK.x1 - DOCK.x0) / 2 + 14;
  crane(k, -half, half, 0, 168);
  return k.geometry();
}

/** The harbor without its ships. */
export function navyQuay() {
  const k = new StationKit(0.7);
  const { half, quay } = YARD;
  // The quay: a thick plate with a lip, a dark roadway and the arms that hold it to the band.
  k.pod(0, -quay / 2, -26, 2 * half, quay, 52, haze, { along: 'x', round: 0.5, bevel: 12 });
  k.box(0, -quay / 2, 0.2, 2 * half - 40, quay - 36, 1.4, deck);
  k.quad(
    [-half + 20, -quay - 1, -34],
    [half - 20, -quay - 1, -34],
    [half - 20, -quay - 1, -16],
    [-half + 20, -quay - 1, -16],
    tar,
  );
  for (let i = 0; i < 34; i++) {
    const x = -half + 60 + i * ((2 * half - 120) / 33);
    if (i % 4 !== 2)
      k.quad(
        [x - 30, -quay - 2, -31],
        [x + 24, -quay - 2, -31],
        [x + 24, -quay - 2, -19],
        [x - 30, -quay - 2, -19],
        amber,
        0.85,
      );
  }
  line(k, [-half + 30, -quay + 26], [half - 30, -quay + 26], 5, 1.4, yellow);
  for (let i = 0; i < 30; i++) line(k, [-half + 70 + i * 112, -42], [-half + 124 + i * 112, -42], 4, 1.4, white);
  for (let i = 0; i < 9; i++) {
    const x = -half + 120 + i * ((2 * half - 240) / 8);
    k.tube([x, -60, -50], [x, 60, -130], 16, pale, { sides: 7 });
    k.tube([x, -quay + 40, -50], [x + 40, 60, -150], 11, pale, { sides: 6 });
    k.box(x, 24, -34, 46, 90, 40, pale);
  }
  lettering(k, 'NORFOLK', -430, -140, 1, 118);
  star(k, 110, -140, 1.4, 66);
  // Where the landers come down.
  const disc = (r: number): P[] =>
    Array.from({ length: 28 }, (_, i) => [
      PAD[0] + r * Math.cos((i * Math.PI) / 14),
      PAD[1] + r * Math.sin((i * Math.PI) / 14),
      1.4,
    ]);
  k.fan(disc(42), white, coat(1));
  k.fan(disc(38), tar, coat(2));
  for (const s of [-1, 1]) line(k, [PAD[0] + s * 11, PAD[1] - 18], [PAD[0] + s * 11, PAD[1] + 18], 6, 1.8, white, 3);
  line(k, [PAD[0] - 11, PAD[1]], [PAD[0] + 11, PAD[1]], 6, 1.8, white, 3);
  for (let i = 0; i < 8; i++)
    k.patch(
      lamp(PAD[0] + 45 * Math.cos((i * Math.PI) / 4), PAD[1] + 45 * Math.sin((i * Math.PI) / 4), 3, 1),
      0x35e08a,
      1.8,
      true,
    );

  for (const [n, { x, long, wide }] of piers.entries()) {
    const y = EDGE - long / 2;
    k.pod(x, y, -20, wide, long, 32, haze, { along: 'y', round: 0.5, bevel: 9 });
    k.box(x, y, -3.4, wide - 16, long - 20, 1.2, deck);
    k.truss([x, EDGE, -58], [x, EDGE - long + 40, -58], 38, shaded, { bays: Math.round(long / 90), rod: 3.4 });
    for (const s of [-1, 1]) {
      line(k, [x + s * (wide / 2 - 12), EDGE - 10], [x + s * (wide / 2 - 12), EDGE - long + 14], 3, -2.6, yellow);
      for (let i = 0; i < Math.round(long / 75); i++) {
        const at = EDGE - 40 - i * 75;
        k.box(x + s * (wide / 2 - 5), at, 1, 6, 6, 9, i % 3 ? amber : white, 0, 1.7);
        k.box(x + s * (wide / 2 + 4), at - 36, -18, 9, 24, 20, tar);
      }
    }
    // Its number at the end, a lamp mast, and gangways and pipes to what lies beside it.
    k.box(x, EDGE - long + 24, 8, 30, 20, 22, pale);
    k.tube([x, EDGE - long + 24, 18], [x, EDGE - long + 24, 88], 3, white, { sides: 5, r2: 1.8 });
    k.patch(lamp(x, EDGE - long + 24, 91, 4), n % 2 ? 0x35e08a : red, blink(n / 3), true);
    k.tube([x - 10, EDGE, 2], [x - 10, EDGE - long * 0.9, 2], 4, pale, { sides: 5 });
    k.tube([x + 2, EDGE, 2], [x + 2, EDGE - long * 0.86, 2], 3, orange, { sides: 5 });
    for (let i = 0; i < 3; i++) {
      const at = EDGE - long * (0.2 + 0.27 * i);
      k.pod(x + (i - 1) * 8, at, 8, 24, 60, 22, i === 1 ? white : haze, { round: 0.3 });
    }
  }
  for (const { ship, at, inward } of moorings.filter(({ at }) => at[0] < DOCK.x0)) {
    // A gangway from the nearest pier to her side.
    const pier = piers.reduce((a, b) => (Math.abs(a.x - at[0]) < Math.abs(b.x - at[0]) ? a : b)),
      s = Math.sign(at[0] - pier.x);
    for (const d of [-0.16, 0.2]) {
      const y = at[1] + (inward ? -d : d) * navy[ship].metres,
        x0 = pier.x + s * (pier.wide / 2 - 8),
        x1 = at[0] - s * (ship === 'yorktown' ? 66 : ship === 'tarawa' ? 52 : ship === 'decatur' ? 24 : 13);
      k.tube([x0, y, 6], [x1, y, 14], 5, white, { sides: 6 });
      k.box(x0 + s * 2, y, 8, 16, 18, 20, white);
      k.tube([x0, y + 26, 2], [(x0 + x1) / 2, y + 26, -12], 2, tar, { sides: 4 });
      k.tube([(x0 + x1) / 2, y + 26, -12], [x1, y + 26, 8], 2, tar, { sides: 4 });
    }
  }

  // The dry dock: a trough with lit walls and blocks under the keel. Its two cranes move.
  const { x0, x1, long } = DOCK,
    mid = (x0 + x1) / 2;
  k.box(mid, EDGE - long / 2, -66, x1 - x0 + 60, long, 14, shaded);
  for (const [x, s] of [
    [x0 - 14, 1],
    [x1 + 14, -1],
  ]) {
    k.pod(x, EDGE - long / 2, -28, 44, long, 84, haze, { along: 'y', round: 0.25, bevel: 6 });
    k.box(x, EDGE - long / 2, 14.4, 30, long - 24, 1.6, deck);
    for (let i = 0; i < 9; i++) {
      const y = EDGE - 34 - i * 62;
      k.quad(
        [x + s * 23, y - 20, -24],
        [x + s * 23, y + 20, -24],
        [x + s * 23, y + 20, -8],
        [x + s * 23, y - 20, -8],
        amber,
        1,
      );
      k.box(x - s * 18, y, 20, 5, 5, 10, i % 2 ? amber : red, 0, 1.7);
    }
  }
  for (let i = 0; i < 9; i++) k.box(mid, EDGE - 70 - i * 54, -46, 40, 12, 30, orange);

  // The tower of the harbor master, with the radars of the whole base.
  const base = tower(
    k,
    800,
    -150,
    [
      [0, 210, 150, 34],
      [56, 196, 138, 34],
      [58, 120, 110, 30],
      [150, 92, 84, 26],
      [152, 118, 108, 32],
      [176, 114, 104, 31],
      [224, 60, 54, 17],
    ],
    haze,
  );
  glazing(k, base, 4, [0, 1, 2, 3, 4, 5, 6, 7], 0.2, 0.8, 0x9fdcf0, 0.9);
  for (const i of [1, 3, 5, 7]) radar(k, base, 2, i, 0.9, 0.5, 0.56);
  for (const i of [0, 2, 6]) for (const u of [0.24, 0.5]) glazing(k, base, 0, [i], u, u + 0.12, amber, 1);
  glazing(k, base, 2, [0, 2, 6], 0.16, 0.22, amber, 1);
  k.tube([800, -150, 220], [800, -150, 330], 5, pale, { r2: 2.4, sides: 6 });
  k.patch(lamp(800, -150, 334, 5), red, blink(0.5), true);
  for (const s of [-1, 1])
    k.tube([800 - 22, -150 + s * 2, 270], [800 + 22, -150 + s * 2, 270], 1.8, pale, { sides: 4 });
  k.ball(900, -70, 86, 26, white);
  k.tube([900, -70, 0], [900, -70, 64], 10, pale, { sides: 8 });

  // Stores, workshops and tanks along the back of the quay.
  shed(k, 420, -92, 330, 90, 46, 9);
  shed(k, 420, -206, 250, 74, 34, 7, pale);
  shed(k, -1060, -96, 380, 92, 48, 10);
  shed(k, 1290, -96, 470, 96, 62, 11, pale);
  for (let i = 0; i < 5; i++) k.capsule([-1560 + i * 62, -104, 30], 'z', 24, 60, i % 2 ? white : haze, { steps: 14 });
  for (let i = 0; i < 6; i++)
    k.pod(1180 + i * 44, -212, 9, 34, 58, 18, [orange, haze, white, blue, haze, orange][i], { round: 0.15 });
  // Lamp masts along the quay.
  for (let i = 0; i < 12; i++) {
    const x = -half + 90 + i * ((2 * half - 180) / 11);
    k.tube([x, -quay + 12, 0], [x, -quay + 12, 52], 2.4, pale, { sides: 4 });
    k.box(x, -quay + 12, 54, 20, 7, 5, 0xfff0cf, 0, 2);
  }
  return k.geometry();
}

type Hull = Pick<Mooring, 'ship' | 'number'>;
const nameOf = ({ ship, number }: Hull) => `Navy/${ship} ${number}`;
const shape = ({ ship, number }: Hull) => navyGeometry(ship, 'flight', number);

/** The harbor with the ships that lie in it, as one shape. */
export function navyYard(): BufferGeometry {
  const quay = navyQuay(),
    up = new Vector3(0, 0, 1),
    size = new Vector3(1, 1, 1),
    place = new Matrix4(),
    turned = new Quaternion();
  const pieces = [quay, taken('Navy/slip', () => navySlip(EDGE))],
    lamps = new StationKit();
  // Down both sides of the carrier's landing lane, one after the other towards her bow.
  for (let i = 0; i < 9; i++)
    for (const side of [-10.2, 10.2])
      lamps.patch(
        lamp(...aboard('yorktown', 12 + i * 15 - side * 0.19, -4.4 + i * 2.9 + side, 15.5), 1),
        white,
        blink(-0.08 * i),
        true,
      );
  // And somebody at work on the one in the dock.
  for (const [n, x, y, z] of [
    [1, 1093, -500, 15],
    [2, 1094, -668, 13],
    [3, 1121, -735, 24],
    [4, 1146, -590, 20],
  ])
    lamps.patch(lamp(x, y, z, 1.2), 0xbfe2ff, weld(n), true);
  for (const mooring of moorings) {
    const { at, inward } = mooring,
      hull = taken(nameOf(mooring), () => shape(mooring));
    turned.copy(heading(new Vector3(0, inward ? 1 : -1, 0), up));
    hull.applyMatrix4(place.compose(new Vector3(...at), turned, size));
    hull.setAttribute('cell', new Float32BufferAttribute(new Float32Array(hull.attributes.position.count * 2), 2));
    pieces.push(hull);
    // A lamp at the head of her mast.
    const spots = hull.attributes.position;
    let top = 0;
    for (let i = 0; i < spots.count; i++) if (spots.getZ(i) > spots.getZ(top)) top = i;
    lamps.patch(
      lamp(spots.getX(top), spots.getY(top), spots.getZ(top) + 2, 1.5),
      red,
      blink(pieces.length * 0.37),
      true,
    );
  }
  pieces.push(lamps.geometry());
  const whole = mergeGeometries(pieces)!;
  for (const piece of pieces) piece.dispose();
  return whole;
}
/** What it is made of, so that it can be made ahead, one shape at a time. */
export const navyShapes: [name: string, build: () => BufferGeometry][] = [
  ...moorings.map((m): [string, () => BufferGeometry] => [nameOf(m), () => shape(m)]),
  // The one that is still being built.
  ['Navy/slip', () => navySlip(EDGE)],
  ['Navy/yard', navyYard],
];
