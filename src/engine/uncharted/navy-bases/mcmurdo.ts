import { spaceHulls } from '../../space-navy/hulls';
import {
  aboard,
  add,
  around,
  berthed,
  board,
  causeway,
  collars,
  arm,
  dice,
  face,
  floor,
  light,
  pad,
  paint,
  posed,
  radome,
  ring,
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

// McMurdo, the ice station at Titan. It is a raft of Saturn's own ice, two hundred
// meters thick, because nothing keeps radiation off as cheaply. Red huts stand on it, a
// chapel, and a strip for the landers. The hospital ship Mercy lies at its edge.

const WIDE = 690,
  DEEP = 400;
const ice = [0xa9cede, 0x93bfd4, 0x7fb0c9, 0xb9d8e4],
  below = [0x6aa3c0, 0x528eb0, 0x447b9d, 0x6199b8],
  snow = 0xb7c9d3,
  hut = 0xb23a2c;
/** The glow of ice, which the paint leaves without plates. */
const ICE = 0.032;
/** The ship that is painted here, and not with the others. */
export const MERCY = '19';
const mercy: Berthed = { ship: 'tarawa-ii', number: MERCY, at: [-60, -590, -30], yaw: Math.PI - 0.1 };
const N = 30;
const rim = (i: number, r = 1, up = 0): P => {
  const a = ((i % N) / N) * 2 * Math.PI,
    s = r * (1 + 0.11 * Math.sin(3 * a + 0.7) + 0.07 * (dice((i % N) * 7) - 0.5));
  // The side where the ship lies was sawn straight.
  const y = DEEP * s * Math.sin(a);
  return [WIDE * s * Math.cos(a), Math.max(y, -330 * r), up];
};
const from = (rows: P[][], hues: number[], k: StationKit) => {
  for (let j = 0; j + 1 < rows.length; j++)
    for (let i = 0; i < N; i++)
      k.quad(
        rows[j][i],
        rows[j][(i + 1) % N],
        rows[j + 1][(i + 1) % N],
        rows[j + 1][i],
        hues[Math.floor(dice(i * 3.3 + j * 19) * hues.length)],
        ICE,
      );
};

/** A hut: a red box on legs with a rounded roof and lit windows on the side of the visitor. */
function cabin(k: StationKit, x: number, y: number, w: number, d: number, h: number, hue = hut, yaw = 0) {
  k.pod(x, y, 4 + h / 2, w, d, h, hue, { along: 'x', angle: yaw, round: 0.45, bevel: 2 });
  k.box(x, y, 4 + h, w * 0.96, d * 0.5, 1.6, snow, yaw);
  const wall = face(
      [x + (Math.sin(yaw) * d) / 2, y - (Math.cos(yaw) * d) / 2, 4],
      [Math.cos(yaw), Math.sin(yaw), 0],
      [0, 0, 1],
    ),
    n = Math.max(2, Math.round(w / 12));
  for (let i = 0; i < n; i++) paint(k, wall, ((i + 0.5) / n - 0.5) * w * 0.9, h * 0.52, 5, 4.6, tone.amber, 2, 1.4);
  for (const s of [-1, 1]) for (const t of [-1, 1]) k.box(x + s * w * 0.4, y + t * d * 0.36, 2, 2, 2, 4, tone.iron);
}
/** A red cross on a white field. */
const cross = (k: StationKit, on: ReturnType<typeof floor>, size: number, field = true) => {
  if (field) paint(k, on, 0, 0, size * 1.35, size * 1.35, tone.white, 4);
  paint(k, on, 0, 0, size, size / 3, 0xd3251c, 5);
  paint(k, on, 0, 0, size / 3, size, 0xd3251c, 5);
};

/** The Mercy is a ship of the Kearsarge's class that nobody wanted to shoot at any more, and she was painted white. */
function white() {
  const hull = berthed(mercy),
    { color, glow } = hull.attributes;
  for (let i = 0; i < color.count; i++) {
    const [r, g, b] = [color.getX(i), color.getY(i), color.getZ(i)],
      most = Math.max(r, g, b),
      least = Math.min(r, g, b);
    if (glow.getX(i) > 0.05 || most - least > 0.16) continue;
    // Every gray goes up towards white, and the darkest stay what they are.
    const v = most < 0.012 ? most : 0.5 + 0.42 * Math.sqrt(most);
    color.setXYZ(i, v, v * 1.005, v * 1.01);
  }
  return hull;
}

export const mcmurdo: BaseModel = {
  at: [2790, 1740, -2430],
  turn: TURN,
  level: 0.5,
  ships: [mercy],
  build(k) {
    // The ice: a flat top, a cliff round it, and what hangs below, which is most of it.
    const row = (r: number, up: number, rough = 0) =>
      Array.from({ length: N }, (_, i) => add(rim(i, r), [0, 0, up + rough * (dice(i * 5 + up) - 0.5)]));
    const top = row(0.985, 0);
    from(
      [row(0.06, -330, 30), row(0.42, -285, 60), row(0.74, -190, 60), row(0.95, -90, 40), row(1, -34, 12)],
      below,
      k,
    );
    from([row(1, -34, 12), row(1.0, -8, 4), top], ice, k);
    // The snow lies in low waves that the wind of the landers has made.
    const wave = (r: number) =>
      top.map((_, i) => {
        const [x, y] = rim(i, r);
        return [x, y, 2.4 * Math.sin(x / 41 + 2 * Math.sin(y / 60)) * Math.sin(y / 29 + x / 90) - 1.6] as P;
      });
    const rings = [0.985, 0.9, 0.8, 0.69, 0.58, 0.46, 0.34, 0.22, 0.1, 0.01].map((r, j) => (j ? wave(r) : top));
    k.patch(
      rings.map((one) => [...one, one[0]]),
      snow,
      ICE,
    );
    // Drifts, and blocks that were sawn for the next time somebody needs a wall.
    for (let i = 0; i < 22; i++) {
      const a = i * 2.1,
        r = 0.5 + 0.42 * dice(i + 40),
        p: P = [WIDE * r * Math.cos(a), DEEP * r * Math.sin(a), 0];
      // Not in the streets, and not on the strip.
      if (p[1] < -40 ? Math.abs(p[0]) < 420 : Math.abs(p[1] - 231) < 84 && p[0] < 420) continue;
      k.lathe(
        p,
        'z',
        [
          [0, 9 + 8 * dice(i), snow, ICE],
          [16, 6],
          [34 + 20 * dice(i * 3), 0],
        ],
        snow,
        { steps: 9, crease: 4 },
      );
    }
    for (let i = 0; i < 9; i++)
      k.box(520 - (i % 5) * 27, 60 + Math.floor(i / 5) * 27, 11, 22, 22, 22, ice[i % 4], 0.04 * i, ICE);

    // The strip for whoever comes up from Titan: black flags along it, because snow is white.
    const strip = floor([-90, 236, 1.4], 0.05);
    paint(k, strip, 0, 0, 800, 74, 0x8ea9b7, 1);
    for (let i = 0; i < 21; i++)
      for (const s of [-1, 1]) {
        k.box(...strip((i - 10) * 40, s * 43, 5), 1, 1, 10, tone.tar);
        k.quad(
          strip((i - 10) * 40, s * 43, 6),
          strip((i - 10) * 40 + 7, s * 43, 6),
          strip((i - 10) * 40 + 7, s * 43, 11),
          strip((i - 10) * 40, s * 43, 11),
          i % 5 ? tone.tar : tone.orange,
        );
        if (i % 2) light(k, strip((i - 10) * 40, s * 47, 2), 1.5, s > 0 ? tone.flood : tone.amber, i / 21);
      }
    for (const [x, y, n] of [
      [-470, 110, '1'],
      [-320, 120, '2'],
      [430, 180, '3'],
    ] as const)
      pad(k, [x, y, 5], 56, n, { rim: tone.orange, deep: 4 });

    // The town: two streets of red huts, a canteen, a green one that somebody painted over the winter, and the domes.
    for (let i = 0; i < 7; i++) {
      cabin(k, -360 + i * 92, -60, 66, 26, 17, i === 4 ? 0x3c7a57 : i % 3 === 2 ? 0xc96a2a : hut);
      if (i !== 3) cabin(k, -326 + i * 92, -136, 58, 24, 15, i % 4 === 1 ? 0xc9a13c : hut);
    }
    cabin(k, -60, 24, 150, 40, 26);
    for (let i = 0; i < 13; i++) k.tube([-370 + i * 48, -98, 6], [-322 + i * 48, -98, 6], 2.6, tone.pale, { sides: 6 });
    // The great dome, flat plates on ribs, with the lab and the only tree for a light hour.
    const dome: P = [235, 40, 0];
    for (let j = 0; j < 5; j++)
      ring(14, (a, i) => {
        const p = (q: number, b: number): P =>
            around(
              dome,
              92 * Math.cos((q * Math.PI) / 10),
              b + (q % 2) * (Math.PI / 14),
              86 * Math.sin((q * Math.PI) / 10),
            ),
          step = (2 * Math.PI) / 14;
        const [lo, hi] = [
          [p(j, a), p(j, a + step)],
          [p(j + 1, a), p(j + 1, a + step)],
        ];
        const lit = j < 4 && dice(i * 3 + j * 11) < 0.34;
        k.quad(lo[0], lo[1], hi[1], hi[0], lit ? 0xffdba0 : (i + j) % 2 ? tone.white : 0xdfe8ec, lit ? 0.85 : 0.011);
      });
    k.lathe(
      dome,
      'z',
      [
        [96, 0, hut, 0],
        [96, 7],
        [90, 9],
      ],
      hut,
      { steps: 28 },
    );
    radome(k, [395, -30, 34], 30);
    radome(k, [455, -74, 24], 21);
    // The chapel. It is the only thing here with a spire, and the one that everybody draws.
    k.pod(-452, -110, 14, 30, 50, 24, snow, { along: 'y', round: 0.2 });
    for (const s of [-1, 1])
      k.quad([-452 + s * 18, -136, 24], [-452 + s * 18, -84, 24], [-452, -84, 42], [-452, -136, 42], 0x50708a);
    k.quad([-467, -135.6, 24], [-437, -135.6, 24], [-452, -135.6, 42], [-452, -135.6, 42], snow);
    k.lathe(
      [-452, -128, 40],
      'z',
      [
        [6, 0, snow, 0],
        [6, 12, 0x50708a, 0],
        [0, 38],
      ],
      snow,
      { steps: 4 },
    );
    paint(k, face([-452, -136, 14], [1, 0, 0], [0, 0, 1]), 0, 2, 7, 15, tone.amber, 2, 1.5);
    // Fuel in a row, a mast with too many guys, and a signpost to everywhere else.
    for (let i = 0; i < 5; i++) {
      k.lathe(
        [-560 + i * 4, 40 - i * 40, 3],
        'z',
        [
          [0, 22, tone.pale, 0],
          [17, 20],
          [17, 0, i % 2 ? 0x4b7a5e : tone.pale, 0],
        ],
        tone.pale,
        { steps: 14 },
      );
    }
    k.truss([90, 150, 0], [90, 150, 190], 9, hut, { bays: 16, rod: 0.9 });
    ring(4, (a) => k.tube([90, 150, 150], around([90, 150, 0], 84, a), 0.6, tone.white, { sides: 3 }), 0.5);
    light(k, [90, 150, 194], 2.8, tone.red, 0);
    k.tube([30, -24, 0], [30, -24, 24], 1, 0x8a6a45, { sides: 4 });
    for (let i = 0; i < 6; i++)
      k.box(30 + (i % 2 ? 6 : -6), -24, 22 - i * 3, 13, 1, 2.2, [tone.yellow, tone.white, tone.orange][i % 3], 0.3 * i);
    tank(k, [560, -60, 32], 28, tone.white, hut);

    // The pier to the Mercy is a tunnel in the ice that comes out of the cliff at two places.
    for (const { tip, out } of collars(mercy, 'starboard')) {
      const root = add(tip, out, 96);
      arm(k, root, tip, 9);
      causeway(k, root, [root[0] + 10, -300, -30], 42);
      k.lathe(
        [root[0] + 10, -322, -30],
        'y',
        [
          [34, 0, hut, 0],
          [34, 10],
          [26, 12],
        ],
        hut,
        { steps: 16 },
      );
    }
    // Her crosses: on the deck, and on boards along her side, where the law says that they have to be lit.
    for (const x of [212, -226]) cross(k, floor(aboard(mercy, [x, 0, 44.5]), mercy.yaw), 46);
    for (const x of [40, -96])
      cross(k, face(aboard(mercy, [x, 96, 2]), [-Math.cos(mercy.yaw), -Math.sin(mercy.yaw), 0], [0, 0, 1]), 34);
    board(k, 'MCMURDO', [90, -770, -190], 66, { back: hut, rim: snow });
    for (const s of [-1, 1]) k.tube([90 + s * 120, -745, -185], [90 + s * 170, -310, -120], 5, tone.haze, { sides: 5 });
    for (let i = 0; i < N; i += 3) light(k, rim(i, 0.97, 4), 2, i % 2 ? tone.red : tone.amber, i / N);
  },
  pieces: () => [
    white(),
    ...[
      [-470, 110, 0.9],
      [430, 180, 2.2],
    ].map(([x, y, a]) => still(posed(spaceHulls.mudskipper.far!(), [x, y, 7], [Math.cos(a), Math.sin(a), 0]))),
  ],
  squads: [
    {
      // Somebody is always ill on Titan, and somebody is always well again.
      name: 'The ambulance',
      shape: 'lander',
      plan: {
        speed: 90,
        bank: 0.35,
        stops: [
          { at: aboard(mercy, [77, 21, 47]), nose: mercy.yaw, wait: 24, burn: 0.1 },
          { at: aboard(mercy, [77, 21, 220]), nose: mercy.yaw, turn: 50, speed: 13, burn: 1 },
          { at: [-1300, -300, 260], turn: 380, speed: 80 },
          { at: [-900, 6800, -1900], turn: 1000, speed: 230, burn: 1.3 },
          { at: [1800, 6500, -1500], turn: 1000, speed: 230 },
          { at: [900, 236, 150], turn: 300, speed: 70, burn: 0.5 },
          { at: [330, 250, 30], turn: 200, speed: 34, burn: 0.4 },
          { at: [-320, 224, 12], turn: 40, speed: 7, burn: 0.3 },
          { at: [-320, 120, 9], nose: -Math.PI / 2, wait: 30, burn: 0.1 },
          { at: [-320, 120, 210], nose: -Math.PI / 2, turn: 60, speed: 13, burn: 1 },
          { at: aboard(mercy, [77, 21, 250]), nose: mercy.yaw, turn: 60, speed: 13, burn: 0.8 },
        ],
      },
      flyers: spread(2, 210),
    },
  ],
};
