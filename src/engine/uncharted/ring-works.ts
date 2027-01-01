import { Quaternion, Vector3, type BufferGeometry } from 'three';
import { StationKit, type P } from '../station-kit';
import { follow, route, type Plan, type Sight } from './navy-routes';
import { blink, lamp, steady, weld } from './navy-ships';
import type { Mover } from './navy-work';
import { JOINT, RING_DEEP, RING_TALL } from './ring-place';
import { BESIDE } from './ring-sites';

// What stands where the Ring is still being built: its frames, the cranes that
// straddle it and a small tower that is half done. Metres, in the frame of the
// band: x along it, y towards the Earth, z north.

const pale = 0xcdd5e4,
  steel = 0x8d99af,
  shade = 0x4a556c,
  dark = 0x2b3038,
  primer = 0xa5543a,
  zinc = 0x9a9a5e,
  orange = 0xe0752a,
  yellow = 0xf0b72f,
  amber = 0xffb04a,
  flood = 0xfff0cf,
  spark = 0xbfe2ff,
  red = 0xff3b22;
const H = RING_TALL / 2,
  D = RING_DEEP / 2;
/** An eighth of a joint. */
const BAY = JOINT / 8;
/** The band cut across, a little inside its skin. */
const outline: [y: number, z: number][] = [
  [-D + 52, H - 10],
  [-D + 10, H - 30],
  [-D + 10, 46],
  [-D + 44, 28],
  [-D + 44, -36],
  [-D + 16, -46],
  [-D + 18, -84],
  [-D + 126, -H + 8],
  [D - 126, -H + 8],
  [D - 18, -84],
  [D - 16, -46],
  [D - 44, -36],
  [D - 44, 28],
  [D - 10, 46],
  [D - 10, H - 30],
  [D - 52, H - 10],
];

/** The frames of the band, an eighth of a joint long, with the pipes and floors that are in already. */
export function bones(): BufferGeometry {
  const k = new StationKit(0.5),
    ribs = 9,
    step = BAY / ribs;
  const row = (x: number, inner: number): P[] => outline.map(([y, z]) => [x, y * (1 - inner), z * (1 - inner)]);
  for (let i = 0; i < ribs; i++) {
    const x = (i + 0.5) * step - BAY / 2;
    k.patch([row(x - 5, 0.07), row(x - 5, 0), row(x + 5, 0), row(x + 5, 0.07)], i % 3 ? steel : primer, 0, true, true);
    // Posts and a beam inside.
    k.tube([x, -D + 50, -20], [x, D - 50, -20], 6, steel, { sides: 4 });
    for (const y of [-92, 92]) k.tube([x, y, -H + 10], [x, y, H - 12], 5, i % 3 ? steel : primer, { sides: 4 });
    // A brace to the next one on either wall, and across the roof.
    for (const s of [-1, 1]) {
      k.tube([x, s * (D - 12), i % 2 ? 50 : H - 32], [x + step, s * (D - 12), i % 2 ? H - 32 : 50], 3.4, steel, {
        sides: 3,
      });
      k.tube([x, s * 190, H - 12], [x + step, s * 20, H - 12], 3.4, steel, { sides: 3 });
    }
  }
  for (const [i, [y, z]] of outline.entries())
    if (i % 3 !== 1) k.tube([-BAY / 2, y, z], [BAY / 2, y, z], 6, i % 2 ? zinc : steel, { sides: 4 });
  // The trunk down the middle, and two pipes.
  k.tube([-BAY / 2, 0, -62], [BAY / 2, 0, -62], 34, shade, { sides: 10 });
  for (const s of [-1, 1])
    k.tube([-BAY / 2, s * 64, -74], [BAY / 2, s * 64, -74], 11, s > 0 ? orange : pale, { sides: 6 });
  for (let i = 0; i < 6; i++) k.box(((i + 0.5) / 6 - 0.5) * BAY, 0, -62, 16, 78, 78, i % 2 ? steel : pale);
  // Floors, as far as they are laid.
  for (const [x, y, w, d] of [
    [-430, -140, 380, 120],
    [-90, 130, 260, 130],
    [300, -130, 300, 110],
    [470, 140, 240, 120],
  ])
    k.box(x, y, -14, w, d, 7, dark);
  // Lamps of the people who work here.
  for (const [n, x, y, z] of [
    [0, -520, -D + 8, H - 24],
    [3, -210, -D + 10, 60],
    [5, 120, -60, H - 8],
    [8, 380, -D + 30, -60],
  ])
    k.patch(lamp(x, y, z, 2.4), spark, weld(n), true);
  for (const [x, y, z] of [
    [-590, -D + 30, H + 6],
    [-60, -D + 36, 40],
    [260, 60, H - 2],
    [560, -D + 34, -30],
  ])
    k.patch(lamp(x, y, z, 2.6), flood, steady, true);
  for (const [n, x] of [
    [0.1, -330],
    [0.6, 340],
  ])
    k.patch(lamp(x, -D, H - 6, 2.6), amber, blink(n), true);
  return k.geometry();
}

/** A crane that straddles the band and crawls along it, with a plate on its hook. */
export function straddler(): BufferGeometry {
  const k = new StationKit(0.6);
  const y = D + 74,
    top = H + 150;
  for (const x of [-95, 95]) {
    for (const s of [-1, 1]) {
      k.tube([x, s * y, -H - 70], [x, s * y, top], 15, orange, { sides: 6 });
      k.tube([x, s * y, top - 130], [x * 0.2, s * y, top], 7, yellow, { sides: 4 });
      k.box(x, s * (D + 34), 60, 46, 84, 34, dark);
      k.box(x, s * (D + 34), -62, 46, 84, 30, dark);
    }
    k.tube([x, -y, -H - 62], [x, y, -H - 62], 12, orange, { sides: 6 });
  }
  for (const x of [-95, 95]) k.truss([x, -y - 190, top + 14], [x, y + 60, top + 14], 40, yellow, { bays: 8, rod: 5 });
  for (const s of [-1, 1]) k.box(0, s * y, top + 14, 220, 26, 34, yellow);
  // The trolley, its cables and a plate of the wall that swings over the side the berths are on.
  k.box(0, -y - 70, top + 20, 210, 54, 30, pale);
  k.box(0, -y - 70, top + 4, 60, 44, 20, amber, 0, 1.4);
  for (const x of [-60, 60]) k.tube([x, -y - 70, top], [x, -y - 70, 40], 2.6, dark, { sides: 3 });
  k.box(0, -y - 70, 6, 168, 9, 70, pale);
  k.box(0, -y - 75, 6, 150, 2, 52, primer);
  // The cab, and the lamps.
  k.box(-118, -y, top - 60, 46, 44, 40, pale);
  k.box(-118, -y - 23, top - 56, 40, 2, 20, amber, 0, 1.3);
  for (const s of [-1, 1]) {
    k.patch(lamp(0, s * (y + 56), top + 46, 5), red, blink(s > 0 ? 0.5 : 0), true);
    for (const x of [-95, 95]) k.patch(lamp(x, s * (y - 20), top - 10, 4), flood, steady, true);
  }
  k.patch(lamp(0, -y - 190, top + 42, 5), red, blink(0.25), true);
  for (const [n, z] of [
    [1, 70],
    [6, -50],
  ])
    k.patch(lamp(120, -D - 4, z, 3), spark, weld(n), true);
  return k.geometry();
}

/** A small tower that is half done: its shaft stands, the floors over it are open, and a crane turns over them. */
export function halfJoint(): BufferGeometry {
  const k = new StationKit(0.6);
  k.lathe(
    [0, 0, 0],
    'z',
    [
      [0, -700, pale, 0],
      [34, -520, steel, 0],
      [88, -430],
      [88, -400, steel, 0],
      [172, -306, pale, 0],
      [172, 130],
    ],
    pale,
    { steps: 20 },
  );
  for (const [z, r] of [
    [210, 165],
    [290, 165],
    [370, 300],
    [450, 150],
    [530, 96],
  ])
    k.lathe(
      [0, 0, z],
      'z',
      [
        [r * 0.3, -5, dark, 0],
        [r, -5, primer, 0],
        [r, 5, dark, 0],
        [r * 0.3, 5],
      ],
      dark,
      { steps: 16 },
    );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4,
      c = Math.cos(a),
      s = Math.sin(a);
    k.tube([158 * c, 158 * s, 120], [158 * c, 158 * s, 380], 8, i % 2 ? primer : steel, { sides: 4 });
    k.tube([88 * c, 88 * s, 370], [88 * c, 88 * s, i % 2 ? 540 : 610], 7, steel, { sides: 4 });
    k.tube([168 * c, 168 * s, 290], [292 * c, 292 * s, 370], 6, steel, { sides: 4 });
    k.patch(lamp(292 * c, 292 * s, 384, 3), i % 2 ? amber : flood, i % 2 ? blink(i / 8) : steady, true);
  }
  // The crane.
  k.truss([0, 0, 120], [0, 0, 830], 34, yellow, { bays: 14, rod: 4 });
  k.truss([150, 60, 800], [-440, -176, 800], 26, yellow, { bays: 12, rod: 3.6 });
  k.box(160, 64, 790, 70, 46, 40, dark);
  k.box(0, 0, 818, 40, 40, 30, pale);
  k.tube([-360, -144, 790], [-360, -144, 470], 2.4, dark, { sides: 3 });
  k.box(-360, -144, 462, 90, 60, 10, pale);
  k.patch(lamp(0, 0, 850, 6), red, blink(0.1), true);
  k.patch(lamp(-440, -176, 822, 5), red, blink(0.6), true);
  for (const [n, x, y, z] of [
    [2, -160, -70, 300],
    [7, -120, -110, 216],
    [9, 60, -150, 384],
  ])
    k.patch(lamp(x, y, z, 3), spark, weld(n), true);
  return k.geometry();
}

/** A tug with a plate for the wall in front of it. */
export function plateTug(): BufferGeometry {
  const k = new StationKit(0.5);
  k.pod(-16, 0, 0, 34, 20, 16, orange, { along: 'x', round: 0.4, bevel: 5 });
  k.box(-10, 0, 10, 14, 12, 6, pale);
  k.box(-3, 0, 10, 1, 10, 4, amber, 0, 1.2);
  for (const s of [-1, 1]) k.tube([0, s * 8, 0], [16, s * 14, 0], 2, yellow, { sides: 4 });
  k.box(20, 0, 0, 6, 56, 40, pale);
  k.box(16, 0, 0, 3, 48, 32, primer);
  k.patch(lamp(-10, 0, 15, 1.4), amber, blink(0.4), true);
  k.patch(lamp(-34, 0, 0, 1.4), spark, steady, true);
  return k.geometry();
}

// ---- Where it all stands beside a berth -----------------------------------

/** In joints from the great tower: the frames, the cranes that straddle them, and the towers that are half done. */
const all = (parts: number) =>
  BESIDE.flatMap(([from, to]) => {
    const first = Math.ceil(from * parts);
    return Array.from({ length: Math.floor(to * parts) - first + 1 }, (_, i) => (first + i) / parts);
  });
export const stands = { bones: all(8), cranes: [0.71, 1.22, 2.2, -0.29, -0.7, -1.4], towers: all(1) };
/** Where the plates are kept, in the frame of the band: a raft floats beside each site, on the side of the berths. */
const RAFT = { y: -820, z: -520 };
export const rafts = [8300, -4600];
/** A raft with plates and frames for the band, with its own crane. */
export function depot(): BufferGeometry {
  const k = new StationKit(0.6);
  k.truss([-330, 0, 0], [330, 0, 0], 60, steel, { bays: 11, rod: 5 });
  for (const s of [-1, 1]) {
    k.box(0, s * 84, 0, 640, 96, 10, dark);
    k.box(0, s * 134, 0, 650, 6, 16, yellow);
    for (let i = 0; i < 6; i++) {
      const x = -262 + i * 105,
        high = 2 + ((i * 3 + (s > 0 ? 1 : 0)) % 4);
      for (let h = 0; h < high; h++) k.box(x, s * 84, -12 - h * 9, 82, 64, 6, (i + h) % 3 ? pale : primer);
    }
    for (const x of [-310, 0, 310])
      k.patch(lamp(x, s * 134, -14, 3.4), x ? flood : red, x ? steady : blink(s > 0 ? 0.2 : 0.7), true);
  }
  k.pod(-380, 0, 0, 90, 84, 70, orange, { along: 'x', round: 0.4, bevel: 12 });
  k.box(-380, -43, -8, 60, 3, 16, amber, 0, 1.3);
  k.truss([60, 0, -20], [60, 0, -230], 26, yellow, { bays: 7, rod: 3.4 });
  k.truss([-60, -20, -226], [270, 60, -226], 20, yellow, { bays: 12, rod: 3 });
  k.tube([220, 48, -218], [220, 48, -96], 2, dark, { sides: 3 });
  k.box(220, 48, -92, 82, 60, 6, pale);
  k.patch(lamp(60, 0, -246, 5), red, blink(0.45), true);
  return k.geometry().translate(0, RAFT.y, RAFT.z);
}

// The tugs go to and fro between the raft and the holes in the wall. Their ways are
// told from the raft: x along the band, y north, z up, which is away from the Earth.
const wall = { north: -RAFT.z - H - 34, up: RAFT.y };
const haul = (from: number, to: number, up: number): Plan => ({
  speed: 34,
  stops: [
    { at: [from, -150, 90], wait: 9, nose: Math.PI / 2, pace: 12 },
    { at: [from, -60, 190], nose: Math.PI / 2 },
    { at: [to, wall.north - 150, wall.up + up], nose: Math.PI / 2 },
    { at: [to, wall.north, wall.up + up], wait: 16, nose: Math.PI / 2, pace: 8 },
    { at: [to, wall.north - 170, wall.up + up + 40], nose: Math.PI / 2 },
    { at: [(from + to) / 2, -220, 260], nose: Math.PI / 2 },
  ],
});
/** The ways of the tugs at a raft, side by side so that they never cross, and how many share each. */
export const hauls = [
  { route: route(haul(-230, -560, 60)), craft: 2 },
  { route: route(haul(-20, 120, -40)), craft: 2 },
  { route: route(haul(260, 1180, 90)), craft: 2 },
];
const sight: Sight = { at: new Vector3(), turn: new Quaternion(), size: 1, burn: 1 },
  hung = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2);
export const tugs: Mover[] = rafts.flatMap((raft, r) =>
  hauls.flatMap(({ route, craft }, k) =>
    Array.from({ length: craft }, (_, i): Mover => (seconds, { spot, turn, burn }, n) => {
      const { at, turn: turned } = follow(route, seconds + 31 * k + 17 * r + (i * route.seconds) / craft, sight);
      turned.premultiply(hung);
      spot.setXYZW(n, raft + at.x, RAFT.y - at.z, RAFT.z + at.y, 1);
      turn.setXYZW(n, turned.x, turned.y, turned.z, turned.w);
      burn.setX(n, 1);
    }),
  ),
);
