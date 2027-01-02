import { Matrix4, Quaternion, Vector3, type BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import {
  bronze,
  graphite,
  gunmetal,
  HullBuilder,
  ice,
  iron,
  navy,
  pearl,
  silver,
  steel,
  white,
  zinc,
  blue,
  gold,
  red,
} from '../aurora/mesh';
import { block, coarse, level, spin, wing, type P2 } from '../aurora/surfaces';
import { ease, stops } from '../hull-kit';
import * as ship from './ship';

// The outside of the Simurgh, drawn in the meters of ship.ts. She is ours: see
// docs/craft/carrier.md. One open lane runs down her back from stern to bow.
// Her wings are thirty launch tubes laid side by side like feathers, under a
// smooth mantle that grows out of the two walls of the lane.

const sides = [-1, 1] as const;
const warm = 0xffd7a1;
const smooth = (t: number) => {
  const u = Math.min(1, Math.max(0, t));
  return u * u * (3 - 2 * u);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const bend = (v: number, power: number) => (Math.abs(v) < 1e-9 ? 0 : Math.sign(v) * Math.abs(v) ** (2 / power));
/** A height or a width along one axis, eased through its knots. */
const line = (...knots: [number, number][]) => {
  const first = knots[0][0],
    last = knots.at(-1)![0];
  return (at: number) => ease(knots, Math.min(last, Math.max(first, at)))[1];
};

// ── The long body ───────────────────────────────────────────────────────

const top = ship.deck - 1;
/** Station, half beam, keel, height of the widest point, and how square the bilge is. */
const spine: number[][] = [
  [-868, 92, -50, -9, 3.2],
  [-800, 106, -66, -9, 3],
  [-600, 118, -86, -10, 2.8],
  [0, 122, -92, -12, 2.7],
  [400, 122, -80, -12, 2.6],
  [560, 122, -71, -12, 2.6],
  [689, 116, -61, -12, 2.7],
  [825, 79, -52, -13, 3],
  [925, 61, -47, -13, 3.6],
  [960, 60, -46, -13, 3.8],
];
const head = 925;
// Points in a quarter of a section: from the keel to the widest point, and on
// to the edge of the deck.
const quarter = () => Math.max(5, Math.round(10 * level()));
function section(
  half: number,
  high: number,
  keel: number,
  waist: number,
  belly: number,
  edge: number,
  crown: number,
): P2[] {
  const n = quarter();
  const port: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const a = -Math.PI / 2 + (Math.PI / 2) * ((i + (i ? 0 : 0.35)) / n);
    port.push([half * bend(Math.cos(a), belly), waist + (waist - keel) * bend(Math.sin(a), belly)]);
  }
  for (let i = 1; i <= n; i++) {
    const a = ((Math.PI / 2) * i) / n;
    port.push([edge + (half - edge) * bend(Math.cos(a), crown), waist + (high - waist) * bend(Math.sin(a), crown)]);
  }
  return [...port, ...port.map(([y, z]): P2 => [-y, z]).reverse()];
}
const outline = (x: number) => {
  const [, half, keel, waist, belly] = ease(spine, Math.min(960, Math.max(-868, x)));
  return section(half, top, keel, waist, belly, Math.min(54.5, half - 5), 3.2);
};
/** Where her side stands at a height, and the way it faces. The lower half with `low`. */
export function flank(x: number, z: number): { y: number; out: [y: number, z: number] } {
  const ring = outline(x);
  for (let i = 0; i < ring.length / 2 - 1; i++) {
    const [y0, z0] = ring[i],
      [y1, z1] = ring[i + 1];
    if (z < z0 || z > z1 || z1 === z0) continue;
    const t = (z - z0) / (z1 - z0),
      d = Math.hypot(y1 - y0, z1 - z0);
    return { y: mix(y0, y1, t), out: [(z1 - z0) / d, -(y1 - y0) / d] };
  }
  return { y: ring[0][0], out: [0, -1] };
}
/** How high her back is off the keel line, outboard of the lane, or how low her belly is. */
export function skinAt(x: number, y: number, below = false): number {
  const ring = outline(x),
    n = ring.length / 2,
    m = (n - 1) / 2;
  const run = below ? ring.slice(0, m + 1) : ring.slice(m, n);
  for (let i = 0; i + 1 < run.length; i++) {
    const [y0, z0] = run[i],
      [y1, z1] = run[i + 1];
    if ((Math.abs(y) - y0) * (Math.abs(y) - y1) <= 0 && y0 !== y1) return mix(z0, z1, (Math.abs(y) - y0) / (y1 - y0));
  }
  return below ? run[0][1] : run.at(-1)![1];
}

// The lips of the mouth: how far from the outside to the inside of the head,
// and how far behind the tip. The same surface turns in and runs on as the throat.
const lips: [inward: number, back: number][] = [
  [0, 22],
  [0.02, 13],
  [0.09, 6.5],
  [0.24, 2],
  [0.45, 0],
  [0.66, 1.4],
  [0.86, 6],
  [0.97, 14],
  [1, 24],
  [1, 60],
  [1, 100],
  [1, 136],
];
const rake = 0.56;
const raked = (x: number, z: number, lead = 0) => x + lead - smooth((x - 800) / 120) * rake * (top - z);

function longBody(b: HullBuilder) {
  const rings: Vec3[][] = [];
  const xs: number[] = [];
  const add = (x: number, ring: P2[], lead = 0) => {
    xs.push(x);
    rings.push(ring.map(([y, z]) => [raked(x, z, lead), y, z]));
  };
  for (const x of [...stops(spine, 26 / level(), -868, head), 833, 838, 848, 852].sort((a, b) => a - b))
    add(x, outline(x));
  const outer = outline(head),
    { width, height } = ship.throat;
  const inner = section(width / 2, ship.floor + height, ship.floor, -13, 7, 12, 7);
  const tip = outer.map(([y, z], i): P2 => [mix(y, inner[i][0], 0.45), mix(z, inner[i][1], 0.45)]);
  // The tip of the upper lip is her very bow.
  const lead = rake * (top - Math.max(...tip.map((p) => p[1])));
  lips.forEach(([t, back], i) => {
    const x = ship.bow - back;
    add(
      x,
      outer.map(([y, z], k): P2 => [mix(y, inner[k][0], t), mix(z, inner[k][1], t)]),
      i < 7 ? lead : lead * (1 - (i - 6) / 5),
    );
  });
  const n = rings[0].length,
    nose = rings.length - lips.length;
  b.shell(rings, (j, i) => {
    const x = xs[j],
      k = Math.min(i, n - 1 - i) / (n / 2);
    if (j > nose + 6) return graphite;
    if (j > nose + 2) return j < nose + 5 ? bronze : graphite;
    if (j > nose - 1 || (x >= 848 && x < 925)) return k > 0.3 ? navy : iron;
    if (x >= 833 && x < 848) return bronze;
    return k < 0.3 ? gunmetal : k < 0.42 ? zinc : k < 0.56 ? silver : pearl;
  });
  // Her stern, flat under the lane.
  const ring = rings[0];
  for (let i = 1; i < ring.length - 1; i += 2)
    b.quad(ring[0], ring[i], ring[i + 1], ring[(i + 2) % ring.length], graphite);
}

/** A plate laid on the body, with a rim that drops back to it. Cells of the section are counted from the keel. */
function armor(
  b: HullBuilder,
  from: number,
  to: number,
  [lo, hi]: [number, number],
  paint: number,
  lift = 1.5,
  cut = 0,
) {
  for (const side of sides) {
    const rows = stops([[from], [to]], 24 / level(), from, to).map((x, j, all) => {
      const ring = outline(x),
        n = ring.length / 2,
        a = Math.round(lo * (n - 1)),
        z = Math.round(hi * (n - 1));
      return Array.from({ length: z - a + 1 }, (_, k) => {
        const i = a + k,
          p = ring[i],
          q = ring[Math.max(0, i - 1)],
          r = ring[Math.min(n - 1, i + 1)],
          d = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1;
        // Raked ends, like the head.
        const at = x + (j === 0 || j === all.length - 1 ? cut * (k / (z - a) - 0.5) : 0);
        const foot: Vec3 = [at, side * p[0], p[1]];
        const over: Vec3 = [at, side * (p[0] + ((r[1] - q[1]) / d) * lift), p[1] - ((r[0] - q[0]) / d) * lift];
        return { foot, over };
      });
    });
    b.patch(
      rows.map((r) => r.map((p) => p.over)),
      paint,
    );
    const rim = (edge: (typeof rows)[number]) => b.patch([edge.map((p) => p.over), edge.map((p) => p.foot)], paint);
    rim(rows[0]);
    rim(rows.at(-1)!);
    rim(rows.map((r) => r[0]));
    rim(rows.map((r) => r.at(-1)!));
  }
}

/** One lit pane or a lamp, given its middle and the two ways it lies. */
const pane = (b: HullBuilder, p: Vec3, along: Vec3, up: Vec3, w: number, h: number, paint: number, glow: number) => {
  const at = (u: number, v: number) => p.map((c, i) => c + along[i] * u * w * 0.5 + up[i] * v * h * 0.5) as Vec3;
  b.quad(at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), paint, glow);
};
/** A row of windows along her side, with some of them dark. */
function windows(
  b: HullBuilder,
  from: number,
  to: number,
  z: number,
  pitch: number,
  [w, h]: [number, number],
  skip = 5,
) {
  const n = Math.max(1, Math.floor((to - from) / pitch));
  for (const side of sides)
    for (let i = 0; i < n; i++) {
      if ((i * 7 + Math.round(z)) % skip === 0) continue;
      const x = from + ((i + 0.5) * (to - from)) / n,
        { y, out } = flank(x, z),
        slope = (flank(x + 4, z).y - flank(x - 4, z).y) / 8,
        l = Math.hypot(1, slope);
      pane(
        b,
        [raked(x, z), side * (y + out[0] * 0.5), z + out[1] * 0.5],
        [1 / l, (side * slope) / l, 0],
        [0, -side * out[1], out[0]],
        w,
        h,
        i % 9 === 4 ? ice : i % 4 ? warm : white,
        1.35,
      );
    }
}

// ── The mantle and the quills ───────────────────────────────────────────

const quill = (y: number) => (y - 116) / ship.tubes.pitch;
const reach = ship.muzzle(14)[1] + 12;
const inner = 57;
/** The front edge of the mantle. It laps each tube with a tongue of its own. */
const fore = (y: number) => {
  const k = quill(y);
  const over = k < -0.5 ? line([inner, 176], [84, 148], [106, 124])(y) : ship.muzzle(Math.min(14.5, k))[0] - 206;
  return over + 9 * Math.cos(2 * Math.PI * k) * smooth((k + 1) / 0.8) * smooth((15 - k) / 0.7);
};
/** Her trailing edge: square behind the drives, then drawn forward to the tip. */
const rear = line([inner, -888], [290, -888], [318, -838], [350, -716], [384, -590], [reach, -500]);
const lidded = (y: number) => (quill(y) < -0.5 ? 0 : ship.muzzle(Math.min(14, Math.max(0, quill(y))))[2]);
const crest = line([inner, 64], [96, 62], [150, 53], [220, 50], [300, 54], [380, 62], [reach, 65]);
const hull = line([inner, -46], [112, -42], [160, -31], [220, -14], [300, 9], [380, 33], [reach, 42]);
const wake = line([inner, 21], [112, 27], [152, 34], [212, 37], [266, 38], [310, 40], [350, 47], [reach, 57]);
const under = line([inner, -30], [112, -26], [152, -22], [212, -14], [266, -4], [310, 20], [350, 39], [reach, 54]);
const lidTop = (y: number) => {
  const k = quill(y);
  if (k < -0.5) return Math.max(21.5, skinAt(fore(y), y) + 2);
  return lidded(y) + 10.2;
};
const swell = (v: number) =>
  v < 0.3 ? (1 - (1 - v / 0.3) ** 2.3) ** (1 / 1.7) : v < 0.56 ? 1 : 1 - smooth((v - 0.56) / 0.44);
/** The upper or the lower side of a wing, at a share of its chord from the front. */
function mantle(y: number, v: number, upper: boolean): Vec3 {
  const x = mix(fore(y), rear(y), v);
  const front = upper ? lidTop(y) : lidded(y) - 9.6,
    back = upper ? wake(y) : under(y),
    mid = upper ? crest(y) : hull(y);
  const chord = mix(front, back, smooth(v));
  const z = chord + (mid - chord) * swell(v);
  // The two sides meet round the tip.
  const middle = mix(mix(lidded(y), (wake(y) + under(y)) / 2, smooth(v)), (crest(y) + hull(y)) / 2, swell(v)),
    close = y > reach - 14 ? Math.sqrt(Math.max(0, 1 - ((y - reach + 14) / 14) ** 2)) : 1;
  return [x, y, mix(middle, z, close)];
}
/** How high the mantle stands over a point, for what is set on it. */
export const back = (x: number, y: number) => mantle(y, (fore(y) - x) / (fore(y) - rear(y)), true)[2];

function wings(b: HullBuilder) {
  const fine = Math.max(2, Math.round(4 * level()));
  const ys: number[] = [inner, 62, 70, 80, 90, 98];
  for (let k = -0.5; k <= 14.5 + 1e-6; k += 1 / fine) ys.push(116 + k * ship.tubes.pitch);
  ys.push(reach - 1.6, reach - 0.5, reach);
  const rows = Math.round(30 * level()),
    vs = Array.from({ length: rows + 1 }, (_, i) => {
      const t = i / rows;
      return t < 0.34 ? 0.34 * (t / 0.34) ** 1.9 : t;
    })
      .concat(0.93, 0.945)
      .sort((a, b) => a - b);
  for (const side of sides) {
    const flip = ([x, y, z]: Vec3): Vec3 => [x, side * y, z];
    for (const upper of [true, false]) {
      const cols = upper ? ys : ys.filter((y) => y >= 98);
      const rings = vs.map((v) => cols.map((y) => flip(mantle(y, v, upper))));
      b.shell(
        rings,
        (j, i) => {
          const v = (vs[j] + vs[j + 1]) / 2,
            y = (cols[i] + cols[i + 1]) / 2;
          if (!upper) return v < 0.02 ? bronze : y < 300 && v > 0.9 ? iron : graphite;
          if (v < 0.012) return bronze;
          if (v > 0.945) return navy;
          if (v > 0.93) return bronze;
          return y > reach - 22 ? navy : steel;
        },
        { open: true },
      );
      // The front edge has a thickness, and drops to the tubes.
      const edge = rings[0];
      b.patch([edge, edge.map(([x, y, z]): Vec3 => [x - 3, y, z + (upper ? -5 : 5)])], upper ? navy : iron);
    }
    // Behind the drives the wing ends square.
    const after = ys.filter((y) => y >= 98);
    b.patch([after.map((y) => flip(mantle(y, 1, true))), after.map((y) => flip(mantle(y, 1, false)))], iron);
  }
}

/** One feather of armor on a wing: where its middle lies, how wide it is, and how far back it runs. */
type Plume = { y: number; half: number; from: number; to: number; lift: number; paint: number; upper?: boolean };
function plume(b: HullBuilder, side: number, { y, half, from, to, lift, paint, upper = true }: Plume) {
  const rows = Math.max(5, Math.round(11 * level())),
    cols = Math.max(2, Math.round(5 * level()));
  const grid = Array.from({ length: rows + 1 }, (_, j) => {
    const t = j / rows,
      u = 1 - (1 - t) ** 1.5;
    // Blunt ahead and round behind.
    const wide =
      half * (u > 0.8 ? Math.sqrt(Math.max(0.02, 1 - ((u - 0.8) / 0.2) ** 2)) : u < 0.04 ? 0.86 + 3.5 * u : 1);
    return Array.from({ length: cols + 1 }, (_, i) => {
      const at = Math.min(reach - 15, Math.max(inner + 1, y + wide * ((2 * i) / cols - 1)));
      const foot = mantle(at, mix(from, to, u), upper);
      const v: Vec3 = [foot[0], side * foot[1], foot[2]];
      return { foot: v, over: [v[0], v[1], v[2] + (upper ? lift : -lift)] as Vec3 };
    });
  });
  b.patch(
    grid.map((r) => r.map((p) => p.over)),
    paint,
  );
  const rim = [grid[0], grid.at(-1)!, grid.map((r) => r[0]), grid.map((r) => r.at(-1)!)];
  for (const edge of rim) b.patch([edge.map((p) => p.over), edge.map((p) => p.foot)], paint);
}
/** Three rows of them, each lapping the next, as on a bird. */
function plumage(b: HullBuilder) {
  for (const side of sides) {
    // The long ones aft.
    for (let i = 0; i < 9; i++)
      plume(b, side, {
        y: 82 + i * 36,
        half: 16.4,
        from: 0.4,
        to: 0.895 - (i % 2) * 0.03,
        lift: 1.5,
        paint: i % 2 ? silver : 0xa4b6ca,
      });
    // The coverts, one to two tubes.
    for (let i = 0; i < 8; i++)
      plume(b, side, {
        y: 109 + i * 40,
        half: 18.8,
        from: 0.035,
        to: 0.56 - 0.012 * i + (i % 2) * 0.05,
        lift: 2.9,
        paint: pearl,
      });
    // The shoulder, along the wall of the lane.
    plume(b, side, { y: 77, half: 17, from: 0.05, to: 0.74, lift: 4.6, paint: pearl });
    plume(b, side, { y: 130, half: 32, from: 0.06, to: 0.43, lift: 4.6, paint: pearl });
    for (let i = 0; i < 7; i++)
      plume(b, side, {
        y: 132 + i * 40,
        half: 18.6,
        from: 0.05,
        to: 0.8 - 0.02 * i,
        lift: 2,
        paint: i % 2 ? gunmetal : zinc,
        upper: false,
      });
  }
}

/** One tube: a long rounded feather with a lit bore. */
function feather(b: HullBuilder, k: number, side: number) {
  const [x, y, z] = ship.muzzle(k),
    { width, height } = ship.tubes;
  const n = Math.max(3, Math.round(5 * level()));
  const ring = (at: number, w: number, lo: number, hi: number, lean = 0, power = 4.2): Vec3[] =>
    Array.from({ length: 4 * n }, (_, i) => {
      const a = (2 * Math.PI * (i + 0.5)) / (4 * n),
        v = bend(Math.sin(a), power),
        up = v > 0 ? v * hi : -v * lo;
      // The upper lip stands ahead of the lower, like the mouth of the ship.
      return [at - lean * (0.5 - v / 2), side * (y + w * bend(Math.cos(a), power)), z + up];
    });
  const deep = 62;
  const rings = [
    ring(x - 236, 9.9, -9, 9.6),
    ring(x - 120, 9.9, -8.6, 9.2),
    ring(x - 46, 9.8, -7.4, 8),
    ring(x - 41.5, 9.8, -7.4, 7.95),
    ring(x - 22, 9.75, -6.9, 7.4, 2),
    ring(x - 5, 9.65, -6.2, 6.7, 7),
    ring(x - 1, 9.45, -5.7, 6.2, 8.4),
    ring(x, 9.2, -5.2, 5.7, 8.8),
    ring(x - 1, width / 2, -height / 2, height / 2, 8.6, 7),
    ring(x - 6, width / 2, -height / 2, height / 2, 6, 7),
    ring(x - 24, width / 2, -height / 2, height / 2, 0, 7),
    ring(x - deep, width / 2, -height / 2, height / 2, 0, 7),
  ];
  const m = rings[0].length;
  const wall = (i: number) => {
    const a = (2 * Math.PI * (i + 1)) / m;
    return Math.abs(Math.sin(a));
  };
  b.shell(
    rings,
    (j, i) => {
      if (j >= 8) return wall(i) < 0.3 ? ice : graphite;
      if (j === 7) return ice;
      if (j >= 3) return j === 6 ? bronze : navy;
      if (j === 2) return bronze;
      return k % 2 ? zinc : gunmetal;
    },
    { glow: (j, i) => (j >= 9 && wall(i) < 0.3 ? 1.15 : j === 7 ? 0.5 : 0) },
  );
  const end = rings.at(-1)!;
  for (let i = 1; i < end.length - 1; i += 2) b.quad(end[0], end[i], end[i + 1], end[(i + 2) % end.length], warm, 0.8);
}

// ── The lane ────────────────────────────────────────────────────────────

/** Painted lines across a deck: from aft to fore, and the half width they fill. */
function lane(b: HullBuilder, open: boolean) {
  const half = ship.lane.width / 2,
    z = ship.deck;
  const fine = level() > 0.6;
  // The round-down at the stern, then the deck, then a short fall over the upper lip.
  const xs = [-954, -951, -945, -936];
  for (let x = -930; x < 936; x += fine ? 10 : 30) xs.push(x);
  xs.push(936, 944, 950);
  const high = (x: number) =>
    z - (x < -930 ? 9 * ((-930 - x) / 24) ** 2 : 0) - (x > 936 ? 3.4 * ((x - 936) / 14) ** 2 : 0);
  const ys = [-half, -49.4, -48.2, -31, -30, -19, -1.1, 1.1, 19, 30, 31, 48.2, 49.4, half];
  const { x: liftX, length } = ship.lift;
  b.shell(
    xs.map((x) => ys.map((y): Vec3 => [x, y, high(x)])),
    (j, i) => {
      const x = (xs[j] + xs[j + 1]) / 2,
        y = Math.abs((ys[i] + ys[i + 1]) / 2);
      if (x < -930 || x > 936) return Math.floor((y + 200) / 9) % 2 ? gold : iron;
      if (y > 48.2 && y < 49.4) return white;
      if (y < 1.2) return Math.floor((x + 1000) / 20) % 2 ? white : iron;
      // Where she should touch down, and the last stretch before the lift.
      if (x > -70 && x < 10 && y < 30 && y > 19) return Math.floor((x + 1000) / 10) % 2 ? white : iron;
      if (Math.abs(x - liftX) > length / 2 + 8 && Math.abs(x - liftX) < length / 2 + 20 && y < 31) return gold;
      if (y > 30 && y < 31) return x > 420 ? gold : steel;
      return y > 49.4 ? graphite : iron;
    },
    {
      open: true,
      glow: (j, i) => (i === 6 && Math.floor((xs[j] + 1000) / 20) % 2 && xs[j] > -930 && xs[j] < 936 ? 0.25 : 0),
    },
  );
  for (const side of sides) {
    // The coaming, with a lamp every twenty meters, as far as the walls leave it bare.
    for (const [from, to] of [
      [-946, -860],
      [150, 944],
    ]) {
      b.box((from + to) / 2, side * 53.4, z + 0.2, to - from, 2.4, 3, zinc);
      for (let x = from + 10; x < to; x += 20)
        pane(b, [x, side * 52.9, z + 1.75], [1, 0, 0], [0, 1, 0], 5, 0.9, x > 600 ? gold : ice, 1.6);
    }
    // Lamps for the approach: a ladder of light on each side of the stern.
    for (let i = 0; i < 5; i++)
      b.box(-938 - i * 2, side * (60 + i * 5), 12 - i, 4, 3, 1.6, i === 2 ? white : i < 2 ? gold : red, 1.8);
  }
  if (!open) {
    // The lift, closed: a platform a little under the deck, in a lit frame.
    const { width } = ship.lift;
    for (const side of sides) {
      b.box(liftX, side * (width / 2 + 1), z + 0.15, length + 4, 2, 0.5, gold, 0.5);
      b.box(liftX + side * (length / 2 + 1), 0, z + 0.15, 2, width + 4, 0.5, gold, 0.5);
    }
  }
}

/** The walls of the lane, where the fighters turn off to their tubes. */
function walls(b: HullBuilder) {
  const from = fore(inner),
    to = rear(inner);
  const xs = stops([[to], [from]], 24 / level(), to, from);
  const doors = [70, -90, -250, -410, -570];
  for (const side of sides) {
    const foot = 53.5,
      z = ship.deck - 1;
    const rows = xs.map((x) => {
      const high = back(x, inner);
      return [0, 0.16, 0.9, 0.97, 1].map((t, i): Vec3 => [
        x,
        side * mix(foot, inner, [0, 0.3, 0.62, 0.8, 1][i]),
        mix(z, high, t),
      ]);
    });
    b.shell(rows, (_, i) => (i === 0 ? graphite : i < 2 ? steel : i === 2 ? bronze : pearl), { open: true });
    for (const x of doors) {
      const w = 34,
        h = 13,
        y = foot + 0.9;
      // A lit doorway in a thick frame, and its number in lamps over it.
      b.box(x, side * (y + 0.6), z + h / 2 + 0.6, w + 7, 2.4, h + 5, graphite);
      b.box(x, side * (y - 0.5), z + h / 2 + 0.4, w, 1, h, warm, 0.95);
      for (const u of [-1, 0, 1]) b.box(x + (u * w) / 3.1, side * (y - 1.1), z + h / 2, 1, 0.6, h, graphite);
      b.box(x, side * (y - 1.2), z + h + 3.4, w * 0.7, 0.8, 0.9, ice, 1.5);
      pane(b, [x, side * 46, ship.deck + 0.12], [1, 0, 0], [0, 1, 0], w * 0.8, 1, gold, 0.5);
    }
    // Two rows of windows: the ready rooms look out on the lane.
    for (let i = 0; i < 86; i++) {
      const x = -700 + i * 9.6,
        high = back(x, inner);
      if (i % 6 === 2) continue;
      for (const t of [0.66, 0.8]) {
        if (high < 46 || (i * 5 + t * 100) % 7 < 1.4) continue;
        pane(
          b,
          [x, side * (mix(foot, inner, mix(0.3, 0.62, (t - 0.16) / 0.74)) - 0.35), mix(z, high, t)],
          [1, 0, 0],
          [0, 0, 1],
          5,
          1.8,
          i % 5 ? warm : white,
          1.3,
        );
      }
    }
  }
}

// ── What stands on her ──────────────────────────────────────────────────

/** A part drawn about its own origin with +Z up, then set on the hull. */
function seat(b: HullBuilder, at: Vec3, up: Vec3, draw: (part: HullBuilder) => void, turn = 0) {
  const part = new HullBuilder();
  draw(part);
  const lean = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(...up).normalize());
  const spun = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), turn);
  // A mount that hangs under the keel still looks to the bow.
  if (up[2] < -0.99) lean.setFromAxisAngle(new Vector3(1, 0, 0), Math.PI);
  b.graft(part, new Matrix4().compose(new Vector3(...at), lean.multiply(spun), new Vector3(1, 1, 1)));
}
const turret = (b: HullBuilder) => {
  spin(
    b,
    [0, 0, 0],
    [
      [13, -6],
      [13, 0.6],
      [12, 1.8],
      [9.6, 2.2],
    ],
    graphite,
    { axis: 'z', n: 28 },
  );
  const rings: Vec3[][] = (
    [
      [-10.5, 6, 2, 6.5],
      [-9, 7.6, 2, 8],
      [-2, 8.6, 2, 9.4],
      [5, 7.8, 2, 8.4],
      [10.5, 5.6, 2, 5.4],
      [12, 4.6, 2.4, 4.2],
    ] as const
  ).map(([x, half, lo, hi]) =>
    Array.from({ length: 16 }, (_, i): Vec3 => {
      const a = (2 * Math.PI * (i + 0.5)) / 16;
      return [x, half * bend(Math.cos(a), 3.6), (lo + hi) / 2 + ((hi - lo) / 2) * bend(Math.sin(a), 3.6)];
    }),
  );
  b.skin(rings, silver, steel);
  for (const side of sides) {
    const y = (side * ship.batterySpacing) / 2;
    spin(
      b,
      [0, y, 4.4],
      [
        [1.9, 8],
        [1.9, 14],
        [1.3, 15],
        [1.15, 29],
        [1.45, 29.3],
        [1.45, ship.batteryReach],
        [0.7, ship.batteryReach],
        [0.7, 27],
      ],
      steel,
      { n: 12 },
    );
  }
  block(b, -3, 0, 9.8, 7, 4, 1.6, graphite);
  pane(b, [-3, 2.1, 9.9], [1, 0, 0], [0, 0, 1], 4, 0.6, ice, 1.5);
};
const guard = (b: HullBuilder) => {
  spin(
    b,
    [0, 0, 0],
    [
      [5, -4],
      [5, 0.4],
      [4.3, 1],
      [4, 2.4],
      [3, 4.2],
      [1.4, 5.1],
      [0, 5.3],
    ],
    zinc,
    { axis: 'z', n: 18 },
  );
  for (const side of sides)
    spin(
      b,
      [0, side * 1.1, 2.9],
      [
        [0.55, 3],
        [0.55, 9],
        [0.3, 9],
        [0.3, 8],
      ],
      graphite,
      { n: 8 },
    );
  spin(
    b,
    [-1.4, 0, 5],
    [
      [0.7, 0],
      [0.7, 0.8],
      [0, 1.2],
    ],
    ice,
    { axis: 'z', n: 8, glow: 1.4 },
  );
};

/** Her one tower, over the starboard wall of the lane. It leans back like a crest. */
function tower(b: HullBuilder) {
  const y = -82,
    base = back(-20, 82) - 6;
  // Height over its foot, front, back and half width.
  const knots: number[][] = [
    [0, 62, -112, 21],
    [10, 54, -110, 17.5],
    [26, 40, -108, 14.5],
    [34, 38, -106, 14.5],
    [44, 46, -98, 19],
    [47, 46, -97, 19.4],
    [55, 42, -96, 18.2],
    [58, 38, -96, 16.5],
    [70, 4, -104, 9],
    [84, -38, -118, 4.6],
    [98, -84, -134, 2.2],
    [104, -108, -138, 1],
  ];
  const n = 4 * Math.max(4, Math.round(8 * level()));
  const hs = stops(knots, 4 / level());
  const rings = hs.map((h) => {
    const [, front, rear, half] = ease(knots, h);
    return Array.from({ length: n }, (_, i): Vec3 => {
      const a = (2 * Math.PI * i) / n,
        c = bend(Math.cos(a), 2.3),
        s = bend(Math.sin(a), 2.3);
      // Round ahead and drawn out fine behind.
      const wide = c > 0 ? 1 : 1 - 0.62 * c * c;
      const long = mix(rear, front, 0.62);
      return [c > 0 ? long + (front - long) * c : long + (long - rear) * c, y + half * s * wide, base + h];
    });
  });
  const glass = (h: number) => h > 47.5 && h < 54.5;
  b.shell(
    rings,
    (j, i) => {
      const h = (hs[j] + hs[j + 1]) / 2,
        a = (2 * Math.PI * (i + 0.5)) / n,
        ahead = Math.cos(a) > -0.55;
      if (glass(h) && ahead) return i % 2 ? warm : white;
      if (h > 44 && h < 58) return navy;
      if (h > 84) return navy;
      if (h > 58 && h < 62) return bronze;
      return h < 12 ? silver : pearl;
    },
    { glow: (j, i) => (glass((hs[j] + hs[j + 1]) / 2) && Math.cos((2 * Math.PI * (i + 0.5)) / n) > -0.55 ? 1.05 : 0) },
  );
  // Flight control hangs out over the lane, under the bridge.
  const room = new HullBuilder();
  block(room, 0, 0, 0, 62, 24, 13, silver, { n: 20 });
  for (let i = 0; i < 9; i++) pane(room, [-24 + i * 6, 12.15, 1.2], [1, 0, 0], [0, 0, 1], 5, 6.4, warm, 1.2);
  block(room, 0, 2, 7.4, 50, 16, 2.4, navy);
  b.graft(room, new Matrix4().makeTranslation(-12, -66, base + 24));
  // Windows down the shaft, and the masts.
  for (const h of [14, 19, 24, 29])
    for (let i = 0; i < 9; i++) {
      if ((i + h) % 4 === 0) continue;
      for (const side of sides) {
        const [, , , half] = ease(knots, h);
        pane(
          b,
          [20 - i * 8, y + side * (half + 0.25), base + h],
          [1, 0, 0],
          [0, 0, 1],
          4,
          1.5,
          i % 3 ? warm : ice,
          1.3,
        );
      }
    }
  for (const [x, h, t] of [
    [-52, 92, 0.9],
    [-66, 84, 0.6],
  ]) {
    spin(
      b,
      [x, y, base + 56],
      [
        [t * 2, 0],
        [t, 8],
        [t * 0.7, h - 56],
        [0, h - 54],
      ],
      steel,
      { axis: 'z', n: 8 },
    );
    spin(
      b,
      [x, y, base + h + 1],
      [
        [0, -1],
        [1.1, 0],
        [0, 1.2],
      ],
      red,
      { axis: 'z', n: 8, glow: 1.9 },
    );
  }
  const dish = new HullBuilder();
  spin(
    dish,
    [0, 0, 0],
    [
      [0, 0],
      [5, 0.8],
      [9, 3],
      [9.3, 3.1],
      [5, 0],
      [0, -1.2],
    ],
    white,
    { axis: 'z', n: 24 },
  );
  spin(
    dish,
    [0, 0, 0],
    [
      [0.5, 0],
      [0.5, 5],
      [0, 5.4],
    ],
    bronze,
    { axis: 'z', n: 8 },
  );
  b.graft(
    dish,
    new Matrix4().compose(
      new Vector3(-30, y, base + 76),
      new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(0.75, -0.3, 0.6).normalize()),
      new Vector3(1, 1, 1),
    ),
  );
}

function fins(b: HullBuilder) {
  for (const side of sides) {
    const rib = (front: number, back: number, y: number, z: number, t: number) => ({
      le: [front, side * y, z] as Vec3,
      te: [back, side * y, z] as Vec3,
      t,
    });
    wing(
      b,
      [
        rib(-318, -560, 392, 50, 17),
        rib(-348, -560, 400, 68, 13),
        rib(-414, -580, 418, 116, 9.5),
        rib(-486, -606, 436, 158, 6),
      ],
      (s, c) => (c < 0.07 ? bronze : s > 0.72 ? (s < 0.76 ? bronze : navy) : c > 0.84 ? steel : pearl),
      { up: [0, side * 0.93, -0.37], m: 10, cut: 14, tip: 7 },
    );
    spin(
      b,
      [-600, side * 440, 166],
      [
        [0, -3],
        [1.6, 0],
        [1.6, 8],
        [0, 12],
      ],
      side > 0 ? red : 0x54ffa0,
      { n: 10, glow: 2 },
    );
  }
}

function engines(b: HullBuilder) {
  for (const side of sides)
    for (const [y, z, r] of ship.drives) {
      const at: Vec3 = [0, side * y, z],
        lip = ship.lips;
      spin(
        b,
        at,
        [
          [r * 0.86, lip + 96],
          [r * 1.02, lip + 40],
          [r * 1.06, lip + 12],
          [r, lip + 1],
          [r * 0.96, lip],
          [r * 0.9, lip + 2],
          [r * 0.8, lip + 16],
          [r * 0.62, lip + 38],
        ],
        (k) => (k < 2 ? zinc : k === 2 ? navy : k === 3 ? bronze : graphite),
        { n: 40 },
      );
      // Cooling ribs round the bell, and the fire in it.
      for (let i = 0; i < Math.round(20 * level()); i++) {
        const a = (2 * Math.PI * i) / Math.round(20 * level());
        b.box(lip + 24, side * y + r * 1.06 * Math.cos(a), z + r * 1.06 * Math.sin(a), 20, 1.3, 1.3, steel);
      }
      spin(
        b,
        at,
        [
          [r * 0.72, lip + 27],
          [r * 0.5, lip + 25],
          [r * 0.5, lip + 24.9],
        ],
        blue,
        { n: 40, glow: 1.5 },
      );
      spin(
        b,
        at,
        [
          [r * 0.5, lip + 24.8],
          [r * 0.2, lip + 21],
          [0, lip + 19],
        ],
        white,
        { n: 40, glow: 2.3 },
      );
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * i) / 3,
          v = new HullBuilder();
        v.box(0, 0, r * 0.45, 7, 1.1, r * 0.72, graphite);
        b.graft(v, new Matrix4().makeRotationX(a).setPosition(lip + 17, side * y, z));
      }
    }
}

/** The radiators: a fan of long feathers under the overhang of the lane. */
function tail(b: HullBuilder) {
  const n = 5;
  for (let j = -n; j <= n; j++) {
    const out = Math.abs(j) / n,
      part = new HullBuilder();
    const long = 190 - 46 * out * out,
      half = 11;
    const rows = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12,
        wide = Math.max(0.01, half * (t > 0.7 ? Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.3) ** 2)) : 0.8 + 0.28 * t));
      return Array.from({ length: 12 }, (_, k): Vec3 => {
        const a = (2 * Math.PI * k) / 12;
        return [-long * t, wide * Math.cos(a), 1.7 * Math.min(1, wide / 6) * Math.sin(a)];
      });
    });
    part.shell(rows, (i) => (i > 9 ? navy : i === 9 ? bronze : steel));
    // They run hot down the middle.
    for (const u of [-0.45, 0, 0.45])
      for (const face of [-1, 1]) part.box(-long * 0.46, u * half, face * 1.6, long * 0.5, 1.1, 0.5, 0xff7a3a, 0.7);
    b.graft(
      part,
      new Matrix4()
        .makeRotationY(-0.05)
        .premultiply(new Matrix4().makeRotationZ(-j * 0.11))
        .setPosition(-ship.bow + 190 * Math.cos(0.05), j * 13, -22 - 2.2 * Math.abs(j)),
    );
  }
  // The gate of the workshops, aft under the lane.
  const x = spine[0][0];
  b.box(x - 0.5, 0, 3, 2, 104, 21, graphite);
  b.box(x - 1.8, 0, 3, 1, 96, 15, warm, 0.8);
  for (let i = -3; i <= 3; i++) b.box(x - 2.6, i * 14, 3, 1, 1.6, 15, iron);
  // The overhang of the lane, and the beams that carry it.
  b.box(-905, 0, 14.5, 82, 104, 8, gunmetal);
  for (const side of sides) block(b, -900, side * 46, 7, 84, 7, 12, zinc);
}

function fittings(b: HullBuilder) {
  // Armor in long strakes, and the keel under all of it.
  armor(b, 420, 800, [0.34, 0.47], silver, 1.6, 20);
  armor(b, 250, 405, [0.34, 0.47], silver, 1.6, 20);
  armor(b, 500, 812, [0.55, 0.76], pearl, 1.8, -24);
  armor(b, 196, 486, [0.55, 0.76], pearl, 1.8, -24);
  armor(b, 430, 838, [0, 0.2], graphite, 2);
  armor(b, 30, 410, [0, 0.22], graphite, 2.6);
  armor(b, -380, 14, [0, 0.22], graphite, 2.6);
  armor(b, -800, -396, [0, 0.22], graphite, 2.6);
  // Rows of windows: the long gallery, then the decks over and under the hangar.
  windows(b, 560, 812, -24, 10.5, [6, 2], 6);
  windows(b, 350, 560, -30, 9, [5.5, 2], 5);
  windows(b, 350, 690, -44, 11, [5, 1.7], 4);
  windows(b, -660, 320, -48, 10.5, [5.5, 1.9], 4);
  windows(b, -560, 300, -57, 12, [5, 1.7], 3);
  for (const at of ship.battery) seat(b, at, [0, 0, at[2] > 0 ? 1 : -1], turret);
  for (const { at, up } of ship.guards) seat(b, at, up, guard);
  // Work lamps along the tips of the head.
  for (const side of sides) {
    const { y } = flank(880, -4);
    spin(
      b,
      [raked(880, -4), side * (y + 0.6), -4],
      [
        [0, -4],
        [1.4, -2],
        [1.4, 2],
        [0, 4],
      ],
      side > 0 ? red : 0x54ffa0,
      { n: 10, glow: 2 },
    );
  }
}

/** The bore behind the mouth: light ribs, and the rail of the catapult. */
function throat(b: HullBuilder, open: boolean) {
  const { width, height } = ship.throat,
    { aft } = ship.parts.throat,
    z = ship.floor;
  for (let x = aft + 8; x < 930; x += 20) {
    for (const side of sides) {
      b.box(x, side * (width / 2 - 0.9), z + height * 0.52, 2.2, 1.6, height * 0.72, steel);
      pane(b, [x + 10, side * (width / 2 - 0.5), z + height * 0.62], [1, 0, 0], [0, 0, 1], 12, 2, ice, 1.25);
      pane(b, [x + 10, side * 21, z + height - 0.5], [1, 0, 0], [0, 1, 0], 13, 2.6, white, 1.35);
    }
    b.box(x, 0, z + height - 0.8, 2.2, width * 0.84, 1.4, steel);
  }
  b.box((aft + 938) / 2, 0, z + 0.25, 938 - aft, 2.2, 0.5, ice, 1.1);
  for (const side of sides) b.box((aft + 936) / 2, side * 27, z + 0.2, 936 - aft, 0.9, 0.4, gold, 0.8);
  if (open) return;
  // Shut, the bore ends in the lit hall behind the lift.
  const back = aft - 30;
  b.box(back, 0, z + height / 2, 1, 120, height + 4, graphite);
  for (let i = -3; i <= 3; i++)
    b.box(back + 1, i * 11, z + height * 0.55, 1, 7, height * 0.5, i % 2 ? warm : white, 0.8);
  b.box(back + 15, 0, z - 0.3, 32, width, 0.6, iron);
  b.box(back + 15, 0, z + height, 32, width, 0.6, graphite);
  for (const side of sides) b.box(back + 15, (side * width) / 2, z + height / 2, 32, 0.6, height, graphite);
}

/** Windows through which a visitor outside sees the gallery, and the lift well. */
export const lights = { from: 300, to: 672, pitch: 31, z: -9, width: 22, height: 13 };

function openings(b: HullBuilder) {
  const { x, length, width } = ship.lift;
  b.cutWell(
    [
      [x - length / 2, -width / 2],
      [x + length / 2, -width / 2],
      [x + length / 2, width / 2],
      [x - length / 2, width / 2],
    ],
    0,
  );
  for (const side of sides)
    for (let at = lights.from; at <= lights.to; at += lights.pitch) {
      const { y } = flank(at, lights.z);
      b.cutRoom([at, side * y, lights.z], [1, 0, 0], [0, 0, 1], [0, side, 0], lights.width, lights.height, 30);
    }
}

export type HullOptions = {
  /** Cut the lift well and the gallery's windows, for the page with a real hall inside. */
  open?: boolean;
  detail?: number;
};
/** The carrier, 400 units long like every capital ship. */
export function simurghGeometry({ open = false, detail = 1 }: HullOptions = {}): BufferGeometry {
  return coarse(detail, () => {
    const b = new HullBuilder();
    longBody(b);
    lane(b, open);
    if (open) openings(b);
    walls(b);
    wings(b);
    plumage(b);
    for (const side of sides) for (let k = 0; k < ship.tubes.side; k++) feather(b, k, side);
    fittings(b);
    throat(b, open);
    tower(b);
    fins(b);
    engines(b);
    tail(b);
    const unit = 400 / ship.metres;
    return b.geometry().scale(unit, unit, unit);
  });
}
