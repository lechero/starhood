import type { BufferGeometry } from 'three';
import { Float32BufferAttribute } from 'three';
import { spaceNavyGeometry } from '../../space-navy/hulls';
import {
  board,
  causeway,
  crane,
  dice,
  drum,
  lamp,
  light,
  mix,
  paint,
  posed,
  shed,
  spread,
  StationKit,
  tank,
  tone,
  towards,
  TURN,
  weld,
  face,
  type BaseModel,
  type P,
} from './kit';

// Bremerton, the building yard at O'Neill Yards. In the dock lies the Saratoga, the
// next carrier of the second flight. She is the real hull, as far as she is plated:
// further on there are only her frames, cut from the same shape.

const SHE: P = [20, 40, 20];
/** How far from her middle her plates reach. Her stern is done, and her bow is not. */
const PLATED = -40;
const DOCK = { from: -590, to: 590, near: -215, far: 300, low: -190, high: 420 };
const primer = 0x9c4a33,
  zinc = 0x8f9558,
  spark = 0xbfe2ff;

/** Her hull without the plates that nobody has put on yet, and the frames that wait for them. */
export function unfinished(whole: BufferGeometry, plated: number) {
  const { position, color, glow } = whole.attributes,
    index = whole.index!,
    kept: number[] = [];
  const at = (n: number): P => [position.getX(n), position.getY(n), position.getZ(n)];
  const frames = new StationKit(0.6);
  const ribs: number[] = [];
  for (let x = plated - 20; x < 470; x += 34) ribs.push(x);
  const cuts = ribs.map(() => [] as [P, P][]);
  for (let i = 0; i < index.count; i += 3) {
    const spot = [0, 1, 2].map((j) => index.getX(i + j)),
      [a, b, c] = spot.map(at);
    const [x, y, z] = [0, 1, 2].map((j) => (a[j] + b[j] + c[j]) / 3);
    // Fewer and fewer plates towards the bow, and no straight line anywhere.
    const edge =
      plated +
      120 * (dice(Math.floor(y / 30) * 3.1 + Math.floor(z / 22) * 17.7) - 0.5) +
      50 * Math.sin(y / 37 + z / 23);
    if (x < edge) kept.push(...spot);
    const [lo, hi] = [Math.min(a[0], b[0], c[0]), Math.max(a[0], b[0], c[0])];
    ribs.forEach((rib, n) => {
      if (rib < lo || rib > hi || hi - lo < 1e-3) return;
      const ends = (
        [
          [a, b],
          [b, c],
          [c, a],
        ] as const
      )
        .filter(([p, q]) => (p[0] - rib) * (q[0] - rib) < 0)
        .map(([p, q]) => mix(p, q, (rib - p[0]) / (q[0] - p[0])));
      if (ends.length === 2 && Math.hypot(ends[0][1] - ends[1][1], ends[0][2] - ends[1][2]) > 4.5)
        cuts[n].push([ends[0], ends[1]]);
    });
  }
  // Nobody has switched her on, and her last plates have only their first coat.
  for (let i = 0; i < glow.count; i++) {
    if (Math.abs(glow.getX(i)) > 0.05) glow.setX(i, 0);
    const from =
      position.getX(i) - plated + 150 + 60 * Math.sin(position.getY(i) / 31) + 40 * Math.sin(position.getZ(i) / 19);
    if (from > 0) {
      const raw =
        dice(Math.floor(position.getX(i) / 26) + Math.floor(position.getY(i) / 40) * 5.3) < 0.7
          ? [0.33, 0.07, 0.035]
          : [0.27, 0.31, 0.1];
      color.setXYZ(i, raw[0], raw[1], raw[2]);
    }
  }
  whole.setIndex(kept);
  // The frames, and stringers along them where the hull is widest in each direction.
  let before: (P | undefined)[] = [];
  cuts.forEach((cut, n) => {
    for (const [p, q] of cut) k3(frames, p, q, 2.1, n % 4 === 3 ? zinc : primer);
    const round = Array.from({ length: 14 }, (_, j) => {
      const a = (j / 14) * 2 * Math.PI,
        [dy, dz] = [Math.cos(a), Math.sin(a)];
      let far: P | undefined,
        best = 0;
      for (const [p, q] of cut)
        for (const t of [0, 0.5, 1]) {
          const s = mix(p, q, t),
            d = s[1] * dy + (s[2] - 10) * dz,
            off = Math.abs(s[1] * dz - (s[2] - 10) * dy);
          if (off < 14 && d > best) [best, far] = [d, s];
        }
      return far;
    });
    round.forEach((p, j) => p && before[j] && k3(frames, before[j]!, p, 2.4, primer));
    before = round;
  });
  return [whole, frames.geometry()];
}
/** A bar with three sides, which is enough for a frame. */
const k3 = (k: StationKit, a: P, b: P, r: number, hue: number) => k.tube(a, b, r, hue, { sides: 3 });

function dock(k: StationKit) {
  const { from, to, near, far, low, high } = DOCK,
    n = 10;
  const post = (i: number) => from + ((to - from) * i) / n;
  for (let i = 0; i <= n; i++) {
    const x = post(i),
      hue = i % 5 ? tone.haze : tone.yellow;
    // A frame stands open towards the visitor: there is a sill and a lintel, and only every fifth has a post.
    k.rail(
      [
        [x, near, low],
        [x, far, low],
        [x, far, high],
        [x, near, high],
      ],
      [1, 0, 0],
      17,
      15,
      hue,
      { closed: i % 5 === 0 },
    );
    k.tube([x, far - 60, low], [x, far, low + 90], 4, tone.shaded, { sides: 5 });
    k.tube([x, far - 60, high], [x, far, high - 90], 4, tone.shaded, { sides: 5 });
    if (i === n) break;
    const m = post(i + 1);
    k.tube([x, far, i % 2 ? low : high], [m, far, i % 2 ? high : low], 3.4, tone.shaded, { sides: 5 });
    k.tube([x, i % 2 ? near : far, low], [m, i % 2 ? far : near, low], 3.4, tone.shaded, { sides: 5 });
  }
  for (const [y, z] of [
    [near, low],
    [far, low],
    [far, high],
    [near, high],
  ] as const)
    k.truss([from - 12, y, z], [to + 12, y, z], 26, tone.pale, { bays: 24, rod: 2 });
  // Decks along the far side, with lit shops behind them.
  const wall = face([0, far + 6, 0], [1, 0, 0], [0, 0, 1]);
  for (const [z, glow] of [
    [-110, 1],
    [-10, 0.8],
    [90, 1],
    [190, 0.7],
    [290, 1],
  ] as const) {
    k.box(0, far - 18, z - 26, to - from, 40, 5, tone.iron);
    k.plate(wall(0, z, 0), [(to - from) / 2 - 8, 0, 0], [0, 0, 20], tone.shaded, glow, { u: 8, v: 10 });
  }
  // Floods on both lintels, which all look at her.
  for (let i = 0; i < 12; i++) {
    const x = from + 50 + i * 98;
    for (const y of [near + 18, far - 40]) k.box(x, y, high - 20, 26, 9, 9, tone.flood, 0, 2);
    light(k, [x, near - 8, low + 16], 2, i % 2 ? tone.amber : tone.flood, i % 2 ? i / 12 : undefined);
  }
  // Blocks under her keel.
  for (let i = 0; i < 15; i++) k.box(SHE[0] - 430 + i * 62, SHE[1], low + 20, 20, 90, 34, i % 2 ? primer : tone.tar);
}

/** A portal that rides along the dock on the rails over it, with what hangs from it. */
function goliath() {
  const k = new StationKit(0.6),
    { near, far, high } = DOCK,
    top = high + 66;
  for (const y of [near, far])
    for (const s of [-1, 1]) {
      k.tube([s * 40, y, high + 14], [s * 12, y, top], 6, tone.yellow, { sides: 6 });
      k.box(s * 40, y, high + 16, 22, 30, 12, tone.tar);
    }
  for (const s of [-1, 1])
    k.truss([s * 15, near - 40, top + 12], [s * 15, far + 40, top + 12], 22, tone.yellow, {
      bays: 14,
      rod: 2.4,
      up: [0, 0, 1],
    });
  k.box(0, 20, top + 28, 50, 46, 20, tone.pale);
  k.box(0, -4, top + 28, 34, 2, 9, tone.amber, 0, 1.3);
  for (const s of [-1, 1])
    for (const t of [-1, 1])
      k.tube([s * 9, 20 + t * 9, top + 6], [s * 26, 20 + t * 34, high - 90], 1, tone.tar, { sides: 3 });
  // A plate for her bow, on its way down.
  k.box(0, 20, high - 93, 64, 84, 5, primer);
  for (const s of [-1, 1]) light(k, [0, s > 0 ? far + 44 : near - 44, top + 30], 3.4, tone.red, s > 0 ? 0 : 0.5);
  return k.geometry();
}

export const bremerton: BaseModel = {
  at: [2880, 1610, -2530],
  turn: TURN,
  ships: [],
  build(k) {
    dock(k);
    // The shops at her stern: a tall hall with its doors open, and sheds on its roof.
    k.pod(-850, 80, 20, 330, 380, 300, tone.haze, { along: 'x', round: 0.14, bevel: 8 });
    const front = face([-850, -110.5, 20], [1, 0, 0], [0, 0, 1]);
    for (let i = 0; i < 4; i++) {
      const open = i === 1 || i === 2;
      paint(k, front, -116 + i * 77, -36, 62, 190, open ? 0xffc98a : tone.iron, 1, open ? 0.75 : undefined);
      if (!open) for (let j = 0; j < 4; j++) paint(k, front, -116 + i * 77, -100 + j * 46, 56, 3, tone.tar, 2);
      paint(k, front, -116 + i * 77, 74, 30, 15, tone.yellow, 2);
    }
    shed(k, [-850, 120, 170], 280, 150, 44, 6);
    crane(k, [-760, 20, 170], 150, 210, 0.15);
    for (const y of [-40, 180]) causeway(k, [-690, y, 60], [DOCK.from, y, 60], 46);
    // Plates, frames and four bells wait for her at the other end.
    k.box(810, 60, -70, 330, 470, 20, tone.iron);
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 2 + (i % 3); j++)
        k.box(700 + (i % 4) * 66, 210 - Math.floor(i / 4) * 110, -56 + j * 7, 54, 88, 5, i % 3 ? primer : tone.pale);
    for (let i = 0; i < 4; i++)
      k.lathe(
        [695 + i * 76, -90, -58],
        'z',
        [
          [30, 0, tone.iron, 0],
          [27, 16],
          [20, 38],
          [12, 54],
          [14, 60, tone.orange, 0],
          [14, 70],
          [0, 72],
        ],
        tone.iron,
        { steps: 16 },
      );
    crane(k, [900, 30, -60], 190, 230, 2.9);
    causeway(k, [DOCK.to, 60, -60], [660, 60, -60], 46);
    for (let i = 0; i < 4; i++) tank(k, [-960 + i * 76, 360, 120], 34, i % 2 ? tone.pale : tone.white);
    drum(k, [0, DOCK.far + 110, -20], 'x', 52, 760, { band: tone.orange });
    for (const x of [-300, 0, 300]) k.tube([x, DOCK.far, -20], [x, DOCK.far + 70, -20], 12, tone.pale, { sides: 8 });
    // Those who weld along her edge, and the lamps they have with them.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * 2 * Math.PI,
        at: P = [
          SHE[0] + PLATED + 60 * (dice(i) - 0.3) + (i % 4) * 40,
          SHE[1] + 118 * Math.cos(a),
          SHE[2] + 30 + 74 * Math.sin(a),
        ];
      k.patch(lamp(...at, 2.6), spark, weld(i), true);
    }
    const sign = towards([0, DOCK.near - 60, DOCK.low - 84]);
    board(k, 'BREMERTON', sign(0, 0, 0), 74);
    for (const s of [-1, 1])
      k.tube([s * 230, DOCK.near, DOCK.low], [s * 230, DOCK.near - 56, DOCK.low - 62], 5, tone.iron, { sides: 5 });
  },
  pieces: () => {
    const [plates, frames] = unfinished(spaceNavyGeometry('yorktown-ii', 'flight', '17'), PLATED);
    if (!plates.attributes.cell)
      plates.setAttribute(
        'cell',
        new Float32BufferAttribute(new Float32Array(plates.attributes.position.count * 2), 2),
      );
    return [posed(plates, SHE, [1, 0, 0]), posed(frames, SHE, [1, 0, 0])];
  },
  squads: [
    {
      name: 'The gantries',
      shape: goliath,
      plan: {
        speed: 7,
        stops: [
          { at: [40, 0, 0], nose: 0, wait: 40 },
          { at: [440, 0, 0], nose: 0, wait: 26 },
          { at: [180, 0, 0], nose: 0, wait: 18 },
        ],
      },
      flyers: [[0, 0, 0]],
    },
    {
      name: 'The other gantry',
      shape: goliath,
      plan: {
        speed: 7,
        stops: [
          { at: [-480, 0, 0], nose: 0, wait: 50 },
          { at: [-90, 0, 0], nose: 0, wait: 22 },
        ],
      },
      flyers: [[20, 0, 0]],
    },
    {
      // Plates from the store to her bow, and back for more.
      name: 'Yard boats',
      shape: 'boat',
      plan: {
        speed: 15,
        stops: [
          { at: [780, -260, 30], turn: 40 },
          { at: [360, -270, 60], turn: 40, speed: 8 },
          { at: [330, -300, 160], turn: 30 },
          { at: [800, -330, 130], turn: 40 },
        ],
      },
      flyers: spread(4, 74),
    },
  ],
};
