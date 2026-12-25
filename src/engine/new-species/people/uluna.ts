import type { Body, Rgb } from '../../life/body';
import { softMax, add, Clay, length, mix, sub, times, unit, type Look, type Solid, type V3 } from '../../life/clay';
import { noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';

// The Uluna. The story never describes them. It says only that they agreed to
// be helped forward and will join the United Systems when they can travel in
// space (ch 12, 1:51:26). So this is what one of them wears, not what they
// are: a sealed suit from a United Systems yard, lent to a guest, that says
// nothing about who is inside. The suit and its height of 1.75 m are ours. The
// arms belong to the suit, and the marks on it spell nothing.
const H = 1.75;
const SLATE = 0x3a4653,
  PLATE = 0x5e6c7c,
  DARK = 0x3f4b59,
  GRAY = 0x7a8894,
  PALE = 0x8f9ca8,
  WORN = 0x6e685f,
  RUBBER = 0x1a1d21,
  STEEL = 0xc4cbd2,
  MARK = 0xdfe8ef;

/** A soft line through some points: [at, value]. */
const along =
  (...points: readonly (readonly [at: number, value: number])[]) =>
  (at: number) => {
    let i = 0;
    while (i < points.length - 2 && at > points[i + 1][0]) i++;
    const [a, u] = points[i],
      [b, v] = points[i + 1];
    return u + (v - u) * step(0, 1, (at - a) / (b - a));
  };
/** Remembers the last place, since a solid is asked twice when two joints share it. */
const once = (solid: Solid): Solid => {
  let a = NaN,
    b = NaN,
    c = NaN,
    d = 0;
  return (x, y, z) => {
    if (x !== a || y !== b || z !== c) d = solid((a = x), (b = y), (c = z));
    return d;
  };
};
/** Hangs one solid on several joints. Each says how little it holds a place, from 0 to 1, and they share the rest. */
function hang(c: Clay, solid: Solid, holds: Record<string, (x: number, y: number, z: number) => number>, look: Look) {
  const known = once(solid);
  for (const [joint, loose] of Object.entries(holds))
    c.solid((x, y, z) => known(x, y, z) + 0.009 * loose(x, y, z), { k: 0.0075, ...look, joint });
}
/** Small parts sculpted as one, which costs nothing where they are not. */
function cluster(at: V3, reach: number, build: (c: Clay) => void): Solid {
  const parts = new Clay({ k: 0.002 });
  build(parts);
  return (x, y, z) => {
    const far = Math.hypot(x - at[0], y - at[1], z - at[2]) - reach;
    return far > 0.03 ? far : parts.at(x, y, z);
  };
}

// The suit stands like a small tower: a bag of quilted cloth at the foot, a
// waist of rubber, a hard shell, a band of dark glass and a cap.
const DEEP = 0.92;
const bag = along([0.05, 0.285], [0.11, 0.335], [0.24, 0.35], [0.45, 0.312], [0.68, 0.245], [0.82, 0.212]),
  shell = along([0.9, 0.222], [1.0, 0.262], [1.17, 0.27], [1.31, 0.226], [1.4, 0.206]);
/** How far a place is outside a round shape, `r` wide at each height. */
const outside = (r: number, x: number, z: number) => Math.hypot(x, z / DEEP) - r;

/** Pillows between seams, 0 in a seam and 1 in the middle of a pillow. */
const pillow = (u: number, v: number) => {
  const a = Math.abs(Math.sin(Math.PI * u)),
    b = Math.abs(Math.sin(Math.PI * v));
  return Math.pow(a * a + 0.0016, 0.22) * Math.pow(b * b + 0.0025, 0.26);
};
const SEAMS = 11,
  ROW = 0.088;
const quilt: Solid = (x, y, z) => {
  const rough = outside(bag(y), x, z);
  if (rough > 0.062 || y > 0.9) return 0.66 * Math.max(rough - 0.042, y - 0.85);
  if (rough < -0.035 && y > 0.12 && y < 0.78) return 0.66 * rough;
  const a = Math.atan2(x, z),
    u = (a / (2 * Math.PI)) * SEAMS,
    v = (y - 0.02) / ROW + 0.12 * Math.sin(a * 3 + 1);
  // Every pillow is filled a little differently, and pulls small creases from its seams.
  const full = 0.75 + 0.5 * noise(Math.floor(u) * 3.1, Math.floor(v) * 2.3, 1),
    small = noise(a * 26, y * 34, 2) - 0.5,
    pull = noise(a * 9, y * 60, 5) * (1 - pillow(u, 0.5));
  let d = 0.66 * (rough - 0.02 * full * pillow(u, v) - 0.005 * small - 0.007 * pull - 0.004 * Math.sin(a * 2 + y * 5));
  d = softMax(d, y - 0.808, 0.02);
  return softMax(d, 0.075 - y, 0.03);
};
/** The cloth of the chest, in upright channels. */
const vest: Solid = (x, y, z) => {
  const rough = outside(shell(y), x, z);
  if (rough > 0.045 || y < 0.85 || y > 1.4) return 0.66 * Math.max(rough - 0.024, 0.9 - y, y - 1.33);
  if (rough < -0.03 && y > 0.96 && y < 1.26) return 0.66 * rough;
  const a = Math.atan2(x, z);
  let d = 0.68 * (rough - 0.013 * pillow((a / (2 * Math.PI)) * 22, 0.5) - 0.004 * noise(a * 20, y * 30, 7));
  d = softMax(d, y - 1.31, 0.02);
  return softMax(d, 0.915 - y, 0.02);
};

/** Rubber that folds like the bellows of a camera, about an axis from `a` to `b`. */
function bellows(a: V3, b: V3, ra: number, rb: number, rings: number, high: number): Solid {
  const long = length(sub(b, a)),
    way = unit(sub(b, a));
  return (x, y, z) => {
    const p: V3 = [x - a[0], y - a[1], z - a[2]],
      s = p[0] * way[0] + p[1] * way[1] + p[2] * way[2],
      out = Math.sqrt(Math.max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - s * s)),
      t = Math.min(1, Math.max(0, s / long));
    const past = Math.abs(s - long / 2) - long / 2;
    if (out > ra + 0.05 || past > 0.05) return 0.62 * Math.max(out - ra - 0.01, past - 0.004);
    const wave = Math.pow(Math.abs(Math.sin(Math.PI * t * rings)), 0.7);
    return 0.62 * softMax(out - ra - (rb - ra) * t - high * (wave - 0.5), past, 0.004);
  };
}
/** A sleeve of quilted cloth. */
function sleeve(a: V3, b: V3, ra: number, rb: number, rings: number): Solid {
  const long = length(sub(b, a)),
    way = unit(sub(b, a)),
    side = unit([way[1], -way[0], 0]);
  return (x, y, z) => {
    const p: V3 = [x - a[0], y - a[1], z - a[2]],
      s = p[0] * way[0] + p[1] * way[1] + p[2] * way[2],
      out = Math.sqrt(Math.max(0, p[0] ** 2 + p[1] ** 2 + p[2] ** 2 - s * s)),
      t = Math.min(1, Math.max(0, s / long));
    const past = Math.abs(s - long / 2) - long / 2;
    if (out > ra + 0.05 || past > 0.05) return 0.65 * Math.max(out - ra - 0.02, past - 0.012);
    const turn = Math.atan2(p[0] * side[0] + p[1] * side[1], z - a[2] - way[2] * s);
    const puff = pillow((turn / (2 * Math.PI)) * 5, t * rings) - 0.4 + 0.5 * (noise(turn * 5, s * 40, a[0] * 9) - 0.5);
    return 0.65 * softMax(out - ra - (rb - ra) * t - 0.012 * puff, past, 0.012);
  };
}
/** A hose through some points, with rings along it. */
function hose(points: readonly V3[], r: number, ribs = 0, high = 0.003): Solid {
  // A smooth way through the points, in short straight pieces.
  const way: V3[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [p, a, b, q] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    for (let j = 0; j < 7; j++) {
      const t = j / 7,
        at = (n: 0 | 1 | 2) =>
          0.5 *
          (2 * a[n] +
            (b[n] - p[n]) * t +
            (2 * p[n] - 5 * a[n] + 4 * b[n] - q[n]) * t * t +
            (3 * a[n] - p[n] - 3 * b[n] + q[n]) * t ** 3);
      way.push([at(0), at(1), at(2)]);
    }
  }
  way.push(points[points.length - 1]);
  const lo = [0, 1, 2].map((n) => Math.min(...way.map((p) => p[n])) - r),
    hi = [0, 1, 2].map((n) => Math.max(...way.map((p) => p[n])) + r),
    from: number[] = [0];
  way.forEach((p, i) => i && from.push(from[i - 1] + length(sub(p, way[i - 1]))));
  return (x, y, z) => {
    const far = Math.hypot(
      Math.max(lo[0] - x, 0, x - hi[0]),
      Math.max(lo[1] - y, 0, y - hi[1]),
      Math.max(lo[2] - z, 0, z - hi[2]),
    );
    if (far > 0.04) return far;
    let least = 9,
      s = 0;
    for (let i = 0; i + 1 < way.length; i++) {
      const a = way[i],
        b = way[i + 1];
      const [u, v, w] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        l2 = u * u + v * v + w * w;
      const t = Math.min(1, Math.max(0, ((x - a[0]) * u + (y - a[1]) * v + (z - a[2]) * w) / l2)),
        d = (x - a[0] - t * u) ** 2 + (y - a[1] - t * v) ** 2 + (z - a[2] - t * w) ** 2;
      if (d < least) {
        least = d;
        s = from[i] + t * Math.sqrt(l2);
      }
    }
    const ring = ribs ? high * (Math.pow(Math.abs(Math.sin((Math.PI * s) / ribs)), 0.75) - 0.5) : 0;
    return 0.75 * (Math.sqrt(least) - r - ring);
  };
}

// Plates hang over the cloth. They lie like bark: no two edges line up.
type Slat = { at: number; half: number; low: number; high: number; out: number; paint?: number };
const SKIRT: Slat[] = [
    { at: 0.62, half: 0.34, low: 0.31, high: 0.8, out: 0.036, paint: GRAY },
    { at: 1.27, half: 0.4, low: 0.4, high: 0.785, out: 0.052 },
    { at: 1.98, half: 0.42, low: 0.26, high: 0.8, out: 0.036, paint: DARK },
    { at: 2.72, half: 0.4, low: 0.37, high: 0.785, out: 0.052 },
    { at: -2.8, half: 0.42, low: 0.28, high: 0.8, out: 0.036, paint: WORN },
    { at: -2.05, half: 0.42, low: 0.43, high: 0.785, out: 0.052 },
    { at: -1.32, half: 0.4, low: 0.24, high: 0.8, out: 0.036, paint: DARK },
    { at: -0.72, half: 0.31, low: 0.36, high: 0.785, out: 0.052 },
  ],
  CHEST: Slat[] = [
    { at: 1.36, half: 0.46, low: 1.0, high: 1.115, out: 0.024, paint: DARK },
    { at: -1.3, half: 0.5, low: 0.965, high: 1.11, out: 0.024, paint: DARK },
    { at: 0.06, half: 0.62, low: 0.975, high: 1.32, out: 0.031 },
    { at: 3.1, half: 0.95, low: 0.985, high: 1.3, out: 0.026 },
  ];
function plate(under: (y: number) => number, { at, half, low, high, out }: Slat): Solid {
  return (x, y, z) => {
    const rough = outside(under(y), x, z);
    if (rough > 0.11 || y > high + 0.05 || y < low - 0.09)
      return 0.7 * Math.max(rough - 0.075, y - high - 0.01, low - y - 0.01);
    let turn = Math.atan2(x, z) - at;
    if (turn > Math.PI) turn -= 2 * Math.PI;
    if (turn < -Math.PI) turn += 2 * Math.PI;
    const side = (Math.abs(turn) - half) * Math.hypot(x, z);
    // The lower corners are cut, and the plate stands off a little at its end.
    const cut = low - y + Math.max(0, side + 0.045) * 0.8,
      lift = out + 0.014 * step(high, low, y);
    let d = softMax(Math.abs(rough - lift + 0.014) - 0.02, softMax(side, cut, 0.012), 0.016);
    d = softMax(d, y - high, 0.014);
    return 0.72 * d;
  };
}
/** The yoke that carries the glass, the arms and the pack. Its edge steps down in front. */
const yoke: Solid = (x, y, z) => {
  const a = Math.atan2(x, z);
  const low = 1.25 - 0.032 * step(0.62, 0.52, Math.abs(a - 0.12)) - 0.03 * step(2.2, 2.4, Math.abs(a));
  let d = outside(shell(y) + 0.041, x, z);
  d = softMax(d, y - 1.4 + 0.25 * Math.max(0, Math.hypot(x, z) - 0.21), 0.016);
  return 0.72 * softMax(d, low - y, 0.016);
};
const BAND = [1.418, 1.585] as const;
const visor: Solid = (x, y, z) => {
  const t = (y - 1.5) / 0.09;
  let d = outside(0.202 - 0.008 * t * t, x, z);
  d = softMax(d, y - BAND[1] - 0.02, 0.01);
  return 0.8 * softMax(d, BAND[0] - 0.02 - y, 0.01);
};
/** A flat dome that stands out over the glass, most of all in front, with a plate over plate on top. */
const cap: Solid = (x, y, z) => {
  const brim = 0.219 + 0.02 * step(-0.05, 0.2, z),
    rho = Math.hypot(x, z / DEEP);
  const top = (at: number, wide: number, high: number) => at + high * (1 - (rho / wide) ** 2);
  let d = softMax(rho - brim, (y - top(1.632, brim, 0.062)) * 0.85, 0.022);
  // Two plates lie over it, off the middle, and a low boss.
  const over = Math.hypot(x + 0.018, z / DEEP - 0.02);
  d = Math.min(d, softMax(over - 0.158, (y - top(1.645, brim, 0.066)) * 0.85, 0.012));
  d = Math.min(
    d,
    softMax(Math.hypot(x - 0.014, z / DEEP + 0.012) - 0.096, (y - top(1.659, brim, 0.068)) * 0.85, 0.012),
  );
  return 0.8 * softMax(d, BAND[1] - y, 0.012);
};

// Arms. One hangs, and one is held out with an open grip.
type Arm = { side: 1 | -1; shoulder: V3; elbow: V3; wrist: V3; open: number };
const ARMS: Record<'l' | 'r', Arm> = {
  l: { side: 1, shoulder: [0.268, 1.185, 0.0], elbow: [0.408, 0.965, 0.015], wrist: [0.425, 0.735, 0.125], open: 0.75 },
  r: {
    side: -1,
    shoulder: [-0.268, 1.185, 0.0],
    elbow: [-0.41, 0.985, 0.045],
    wrist: [-0.315, 0.93, 0.28],
    open: 1.15,
  },
};
const each = (build: (arm: Arm, s: string) => void) => {
  build(ARMS.l, '.l');
  build(ARMS.r, '.r');
};
const down = ({ wrist, elbow }: Arm) => unit(sub(wrist, elbow));
/** Three fingers of steel about a round palm, each with a pad of rubber. */
function grip(arm: Arm, pads: boolean): Solid {
  const way = down(arm),
    up: V3 = Math.abs(way[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0];
  const u = unit([way[1] * up[2] - way[2] * up[1], way[2] * up[0] - way[0] * up[2], way[0] * up[1] - way[1] * up[0]]),
    v: V3 = [way[1] * u[2] - way[2] * u[1], way[2] * u[0] - way[0] * u[2], way[0] * u[1] - way[1] * u[0]];
  const G = 1.28;
  const place = (d: number, r: number, a: number): V3 =>
    add(arm.wrist, add(times(way, d * G), add(times(u, G * r * Math.cos(a)), times(v, G * r * Math.sin(a)))));
  return cluster(place(0.09, 0, 0), 0.17, (c) => {
    if (!pads) {
      c.limb([place(0.02, 0, 0), place(0.05, 0, 0)], [0.05, 0.05]);
      c.ring(place(0.042, 0, 0), way, 0.051, 0.008);
    }
    for (let i = 0; i < 3; i++) {
      const a = (i * 2 * Math.PI) / 3 + 0.5,
        base = place(0.055, 0.036, a),
        knee = place(0.103, 0.04 + 0.03 * arm.open, a),
        tip = place(0.158, 0.012 + 0.034 * arm.open, a);
      if (pads) {
        const from = mix(knee, tip, 0.42),
          into = times(unit(sub(place(0.158, 0, a), place(0.158, 1, a))), 0.007);
        c.limb([add(from, into), add(tip, into)], [0.0135, 0.0155], { k: 0.003 });
        continue;
      }
      const across = times(unit(sub(place(0.1, 1, a + Math.PI / 2), place(0.1, 0, 0))), 0.0115);
      for (const e of [1, -1]) c.limb([add(base, times(across, e)), add(knee, times(across, e))], [0.0085, 0.0078]);
      c.limb([add(base, times(across, -1.5)), add(base, times(across, 1.5))], [0.0125, 0.0125]);
      c.limb([add(knee, times(across, -1.5)), add(knee, times(across, 1.5))], [0.0118, 0.0118]);
      c.limb([knee, mix(knee, tip, 0.5)], [0.0105, 0.009]);
    }
  });
}

const PACK: V3 = [0, 1.16, -0.29];
const HOSES: Solid[] = [1, -1].flatMap((s) => [
  // Over the shoulders to the collar, and round the waist to the chest unit.
  hose(
    [
      [0.105 * s, 1.36, -0.27],
      [0.18 * s, 1.44, -0.17],
      [0.236 * s, 1.415, -0.03],
      [0.19 * s, 1.345, 0.155],
      [0.125 * s, 1.292, 0.236],
    ],
    0.0168,
    0.0165,
  ),
  hose(
    [
      [0.13 * s, 1.02, -0.27],
      [0.25 * s, 0.965, -0.17],
      [0.294 * s, 0.95, 0.02],
      [0.215 * s, 0.98, 0.215],
      [0.08 * s, 1.044, 0.286],
    ],
    0.0128,
    0.0145,
  ),
]);
const DIAL: V3 = [0.037, 1.132, 0.319],
  LAMP: V3 = [-0.047, 1.142, 0.316];

/** Paint that has been used: stains, dust near the floor and bare metal where it rubs. */
const aged = (p: V3, c: Rgb, n: V3, dust = 0.5): Rgb => {
  const [x, y, z] = p,
    old = 0.6 * noise(x * 7, y * 5, z * 7) + 0.4 * noise(x * 31, y * 22, z * 31);
  let to = c.map((v) => v * (0.72 + 0.56 * old)) as unknown as Rgb;
  to = mixed(to, [0.12, 0.11, 0.095], dust * step(0.3, 0.02, y) * (0.3 + 0.7 * old));
  return mixed(to, [0.006, 0.007, 0.008], 0.8 * step(-0.4, -0.9, n[1]));
};
/** Chips along a line and small scratches, for painted plates. */
const CHIPS = `
  float worn=smoothstep(.5,.72,soft(p*9.+3.));
  float chip=smoothstep(.75,.79,soft(p*vec3(210.,150.,210.)))*worn;
  float scratch=smoothstep(.80,.85,soft(p*vec3(420.,34.,420.)))*smoothstep(.45,.7,soft(p*7.));
  float bare=max(chip,.4*scratch); c=mix(c,vec3(.2,.21,.22),bare*.7); shine+=.4*bare; raised-=.0004*chip;
  shine-=.35*soft(p*24.); c*=.92+.12*soft(p*55.);`;

export const uluna: Body = {
  height: H,
  box: { lo: [-0.52, 0, -0.46], hi: [0.52, H, 0.5] },
  joints: {
    root: { at: [0, 0, 0] },
    waist: { at: [0, 0.86, 0], parent: 'root' },
    cap: { at: [0, 1.39, 0], parent: 'waist' },
    needle: { at: DIAL, parent: 'waist' },
    ...Object.fromEntries(
      (['l', 'r'] as const).flatMap((s) => [
        [`upper.${s}`, { at: ARMS[s].shoulder, parent: 'waist' }],
        [`fore.${s}`, { at: ARMS[s].elbow, parent: `upper.${s}` }],
        [`hand.${s}`, { at: ARMS[s].wrist, parent: `fore.${s}` }],
      ]),
    ),
  },
  layers: [
    {
      name: 'cloth',
      surface: 'cloth',
      cell: 0.0114,
      gloss: 0.45,
      under: ['core', 'rubber'],
      sculpt(c) {
        c.with({ paint: SLATE, coat: 0 });
        c.solid(quilt, { joint: 'root', k: 0.004 });
        c.solid(vest, { joint: 'waist', k: 0.002 });
        each((arm, s) => {
          const { shoulder: a, elbow: b, wrist: w } = arm;
          c.solid(sleeve(mix(a, b, 0.2), mix(a, b, 0.76), 0.088, 0.076, 2), { joint: 'upper' + s, k: 0.003 });
          c.solid(sleeve(mix(b, w, 0.2), mix(b, w, 0.42), 0.068, 0.063, 1), { joint: 'fore' + s, k: 0.003 });
        });
      },
      tint: (p, n, color) => ({ color: aged(p, color, n, 0.7) }),
      trim: `
        // Stitches beside every seam of the bag.
        if(p.y<.83&&p.y>.09&&abs(p.x)<.37){
          float a=atan(p.x,p.z),u=a/6.28319*${SEAMS}.,v=(p.y-.02)/${ROW}+.12*sin(a*3.+1.);
          float r=length(p.xz)*6.28319/${SEAMS}.;
          float s=(abs(fract(u+.5)-.5)*r-.007),t=(abs(fract(v+.5)-.5)*${ROW}-.006);
          float b=line(s,.0013)*step(.45,fract(p.y*140.))*step(0.,t)+line(t,.0013)*step(.45,fract(a*42.))*step(0.,s);
          c=mix(c,vec3(.27,.29,.3),.5*min(1.,b)); raised+=.0006*b;
        }`,
    },
    {
      name: 'rubber',
      surface: 'skin',
      cell: 0.0098,
      gloss: 0.6,
      thin: true,
      under: ['core'],
      sculpt(c) {
        c.with({ paint: RUBBER, coat: 0, k: 0.004 });
        // The foot: a thick seal, and six pads under it.
        c.solid((x, y, z) => 0.8 * (Math.hypot(outside(0.297, x, z), (y - 0.064) * 0.9) - 0.027), { joint: 'root' });
        for (let i = 0; i < 6; i++) {
          const a = ((i + 0.5) * Math.PI) / 3;
          c.box([0.235 * Math.sin(a), 0.02, 0.215 * Math.cos(a)], [0.036, 0.02, 0.05], 0.012, {
            turn: [0, a, 0],
            joint: 'root',
          });
        }
        hang(
          c,
          (x, y, z) => {
            const t = (y - 0.8) / 0.135,
              wave = Math.pow(Math.abs(Math.sin(Math.PI * t * 4)), 0.7);
            const d = outside(0.198 + 0.02 * t + 0.017 * wave, x, z);
            return 0.6 * softMax(d, Math.max(y - 0.94, 0.79 - y), 0.004);
          },
          { root: (_, y) => step(0.8, 0.95, y), waist: (_, y) => step(0.94, 0.79, y) },
          {},
        );
        each((arm, s) => {
          const { shoulder: a, elbow: b, wrist: w } = arm;
          c.solid(bellows(sub(a, times(unit(sub(b, a)), 0.02)), mix(a, b, 0.24), 0.088, 0.082, 3, 0.014), {
            joint: 'upper' + s,
          });
          // The elbow bends like a hose.
          const from = mix(a, b, 0.72),
            to = mix(b, w, 0.24),
            way = unit(sub(w, a));
          const bend = hose([from, mix(from, b, 0.62), mix(b, to, 0.38), to], 0.068, 0.034, 0.014),
            split = (x: number, y: number, z: number) =>
              step(-0.05, 0.05, (x - b[0]) * way[0] + (y - b[1]) * way[1] + (z - b[2]) * way[2]);
          hang(c, bend, { ['upper' + s]: split, ['fore' + s]: (x, y, z) => 1 - split(x, y, z) }, {});
          c.solid(bellows(mix(b, w, 0.84), add(w, times(down(arm), 0.012)), 0.052, 0.047, 2, 0.011), {
            joint: 'fore' + s,
          });
          c.solid(grip(arm, true), { joint: 'hand' + s, k: 0.001 });
        });
      },
      tint: (p, n, color) => ({ color: aged(p, color, n, 0.8) }),
    },
    {
      name: 'hoses',
      surface: 'skin',
      cell: 0.03,
      fine: [{ lo: [-0.36, 0.88, -0.36], hi: [0.36, 1.5, 0.34], cell: 0.0064 }],
      gloss: 0.65,
      thin: true,
      sculpt(c) {
        c.with({ paint: RUBBER, coat: 0, joint: 'waist', k: 0.002 });
        for (const one of HOSES) c.solid(one);
      },
      tint: (p, n, color) => ({ color: aged(p, color, n, 0) }),
    },
    {
      name: 'plates',
      surface: 'glass',
      cell: 0.0118,
      gloss: 0,
      under: ['needle'],
      sculpt(c) {
        c.with({ paint: PLATE, coat: 0, k: 0.009 });
        for (const one of SKIRT) c.solid(plate(bag, one), { joint: 'root', paint: one.paint ?? PLATE });
        for (const one of CHEST) c.solid(plate(shell, one), { joint: 'waist', paint: one.paint ?? PLATE });
        c.solid(yoke, { joint: 'waist' });
        c.solid(cap, { joint: 'cap' });
        // The pack: a frame with a softer cover above and two housings.
        c.box(PACK, [0.15, 0.17, 0.068], 0.03, { joint: 'waist' });
        c.box(add(PACK, [0, 0.15, -0.012]), [0.118, 0.06, 0.07], 0.028, { joint: 'waist', paint: PALE, k: 0.004 });
        c.box(add(PACK, [0, -0.085, -0.055]), [0.09, 0.06, 0.03], 0.016, { joint: 'waist', paint: WORN });
        // The chest unit.
        c.box([0, 1.12, 0.29], [0.092, 0.062, 0.026], 0.014, { joint: 'waist', turn: [0, 0, 0] });
        // Shoulder panels, one of them pale.
        each((arm, s) => {
          const { shoulder: a, elbow: b, side } = arm,
            way = unit(sub(b, a));
          const dome = (at: V3, r: number, low: number): Solid => {
            return (x, y, z) => {
              const p: V3 = [x - at[0], y - at[1], z - at[2]],
                ball = Math.hypot(p[0], p[1], p[2]) - r;
              const cut = p[0] * way[0] + p[1] * way[1] + p[2] * way[2] - low,
                inner = -(p[0] * side * 0.86 + p[1] * 0.5) - 0.012;
              return 0.85 * softMax(softMax(Math.abs(ball + 0.006) - 0.014, cut, 0.015), inner, 0.012);
            };
          };
          c.solid(dome(add(a, times(way, 0.075)), 0.108, 0.055), { joint: 'upper' + s, paint: PLATE });
          c.solid(dome(add(a, times(way, 0.02)), 0.117, 0.042), { joint: 'upper' + s, paint: side > 0 ? PALE : WORN });
          // A hard cuff on the forearm.
          const e = mix(arm.elbow, arm.wrist, 0.4),
            f = mix(arm.elbow, arm.wrist, 0.84);
          c.solid(bellows(e, f, 0.069, 0.061, 1, 0.007), { joint: 'fore' + s, paint: side > 0 ? PLATE : WORN });
        });
      },
      tint: (p, n, color) => ({ color: aged(p, color, n), shine: -0.45 }),
      trim: `${CHIPS}
        float a=atan(p.x,p.z);
        vec3 mark=vec3(.7,.76,.82);
        if(p.y<.83&&length(p.xz)<.43&&abs(p.x)<.38){
          // Marks on the long plates: blocks and strokes that spell nothing.
          float r=length(p.xz); vec2 q=vec2((a-.62)*r,p.y-.62);
          vec2 g=vec2(q.x/.013,q.y/.017); vec2 i=floor(g),f=fract(g);
          float on=step(.42,hash3(vec3(i,3.)))*step(abs(q.x),.045)*step(abs(q.y),.017)*step(.12,f.x)*step(.14,f.y);
          float bar=step(abs(q.x),.045)*(1.-smoothstep(.002,.003,abs(q.y+.034)));
          vec2 w=vec2((a+1.32)*r,p.y-.33); float hatch=step(.5,fract((w.x+w.y)*34.))*step(abs(w.y),.014)*step(abs(w.x),.075);
          float m=max(max(on,bar),hatch)*(1.-.8*bare)*smoothstep(.2,.45,soft(p*40.)); c=mix(c,mark,m*.8); shine-=.2*m;
        }
        else if(p.y>1.2&&p.y<1.41&&length(p.xz)<.33&&p.z>-.2){
          // Lines between the panels of the shell, with bolts beside them.
          float r=length(p.xz);
          float l=min(abs(abs(a)-.92)*r,abs(p.y-1.355));
          float cut=line(l,.0032); c*=1.-.75*cut; raised-=.0014*cut; shine-=.4*cut;
          vec2 b=vec2((fract(a*4.+.5)-.5)/4.*r,p.y-1.337);
          float bolt=1.-smoothstep(.0042,.0052,length(b)); c=mix(c,vec3(.3,.32,.34),bolt*.8); shine+=.6*bolt; raised+=.0012*bolt;
        }
        if(p.y>1.585){
          float cut=line(p.y-1.625,.003); c*=1.-.7*cut; raised-=.0012*cut;
          vec2 b=vec2((fract(a*5.)-.5)/5.*.22,p.y-1.606); float bolt=1.-smoothstep(.0036,.0046,length(b));
          c=mix(c,vec3(.3,.32,.34),bolt); shine+=.6*bolt; raised+=.001*bolt;
        }
        // Three bars on the pale panel of the shoulder.
        if(p.x>.27&&p.y>1.12){ float t=(p.y-1.2)+.35*(p.z);
          float m=step(abs(p.z),.05)*step(.45,fract(t*62.))*step(abs(t),.024); c=mix(c,vec3(.04,.05,.06),m*.85*(1.-bare)); }`,
    },
    {
      // A stub on the cap for a line of sight to a ship. The rest of this layer
      // lies just inside the plates and is never seen: it tells what is under
      // them, so that nothing is cut off at the edge of a plate.
      name: 'core',
      surface: 'metal',
      cell: 0.04,
      fine: [{ lo: [-0.05, 1.68, -0.07], hi: [0.07, 1.78, 0.05], cell: 0.0062 }],
      gloss: 0.6,
      thin: true,
      under: ['plates'],
      sculpt(c, under) {
        c.with({ paint: STEEL, coat: 0, k: 0 });
        c.over(under[3], -0.009);
        c.limb(
          [
            [0.014, 1.72, -0.012],
            [0.014, 1.741, -0.012],
          ],
          [0.022, 0.0125],
          { joint: 'cap' },
        );
      },
    },
    {
      name: 'steel',
      surface: 'metal',
      cell: 0.0084,
      fine: [
        { lo: [-0.42, 0.79, 0.23], hi: [-0.17, 1.03, 0.47], cell: 0.0056 },
        { lo: [-0.12, 1.06, 0.285], hi: [0.12, 1.21, 0.38], cell: 0.0046 },
      ],
      gloss: 0.6,
      thin: true,
      under: ['core'],
      sculpt(c) {
        c.with({ paint: STEEL, coat: 0, k: 0.002 });
        // Rings where the shell meets the rubber, and under the glass.
        c.solid((x, y, z) => 0.8 * (Math.hypot(outside(0.226, x, z), (y - 0.925) * 0.7) - 0.0125), { joint: 'waist' });
        c.solid(
          (x, y, z) => 0.8 * softMax(Math.abs(outside(0.212, x, z)) - 0.011, Math.abs(y - 1.402) - 0.011, 0.005),
          {
            joint: 'cap',
          },
        );
        c.solid(
          (x, y, z) => 0.8 * softMax(Math.abs(outside(0.226, x, z)) - 0.013, Math.abs(y - 0.806) - 0.014, 0.006),
          { joint: 'root' },
        );
        // Posts in front of the glass.
        const posts = Array.from({ length: 5 }, (_, i) => (i - 2) * 0.86 + 0.43).filter((a) => Math.abs(a) < 2.2);
        for (const a of posts)
          c.solid(
            hose(
              [BAND[0] - 0.006, 1.5, BAND[1] + 0.006].map((y): V3 => {
                const r = 0.209 - (y === 1.5 ? 0 : 0.002);
                return [r * Math.sin(a), y, r * DEEP * Math.cos(a)];
              }),
              0.006,
            ),
            { joint: 'cap' },
          );
        each((arm, s) => {
          const { shoulder: a, elbow: b, wrist: w } = arm;
          c.ring(sub(a, times(unit(sub(b, a)), 0.014)), sub(b, a), 0.094, 0.0125, { joint: 'waist' });
          // Where the cloth of the sleeve gives way to rubber.
          c.ring(mix(a, b, 0.75), sub(b, a), 0.079, 0.0105, { joint: 'upper' + s });
          c.ring(mix(b, w, 0.43), sub(w, b), 0.069, 0.0085, { joint: 'fore' + s });
          c.ring(mix(b, w, 0.83), sub(w, b), 0.06, 0.0085, { joint: 'fore' + s });
          c.solid(grip(arm, false), { joint: 'hand' + s });
        });
        // Couplings at the ends of the hoses.
        for (const x of [1, -1]) {
          c.limb(
            [
              [0.115 * x, 1.282, 0.246],
              [0.138 * x, 1.306, 0.222],
            ],
            [0.0225, 0.0205],
            { joint: 'waist' },
          );
          c.limb(
            [
              [0.066 * x, 1.05, 0.296],
              [0.092 * x, 1.037, 0.28],
            ],
            [0.0175, 0.016],
            { joint: 'waist' },
          );
          // Two tanks on the pack.
          c.limb(
            [
              [0.062 * x, 1.05, -0.385],
              [0.062 * x, 1.23, -0.385],
            ],
            [0.042, 0.042],
            { joint: 'waist', paint: WORN },
          );
          c.ring([0.062 * x, 1.09, -0.385], [0, 1, 0], 0.0425, 0.0065, { joint: 'waist', squash: 1.7 });
          c.ring([0.062 * x, 1.19, -0.385], [0, 1, 0], 0.0425, 0.0065, { joint: 'waist' });
          c.limb(
            [
              [0.062 * x, 1.27, -0.385],
              [0.062 * x, 1.295, -0.37],
            ],
            [0.013, 0.012],
            { joint: 'waist' },
          );
        }
        // A strap and a buckle hold every long plate.
        for (const { at, out } of SKIRT) {
          const r = bag(0.755) + out + 0.012;
          c.box([r * Math.sin(at), 0.755, r * DEEP * Math.cos(at)], [0.021, 0.013, 0.006], 0.004, {
            turn: [-0.2, at, 0],
            joint: 'root',
          });
        }
        c.ring(DIAL, [0, 0, 1], 0.0335, 0.0055, { joint: 'waist' });
        c.ring(LAMP, [0, 0, 1], 0.0165, 0.005, { joint: 'waist' });
        for (let i = 0; i < 3; i++)
          c.limb(
            [
              [-0.07 + 0.024 * i, 1.095, 0.313],
              [-0.07 + 0.024 * i, 1.098 + 0.004 * (i % 2), 0.328],
            ],
            [0.0065, 0.0072],
            { joint: 'waist' },
          );
      },
      tint: (p, n, color) => ({ color: aged(p, color, n, 0.3) }),
    },
    {
      name: 'visor',
      surface: 'glass',
      cell: 0.04,
      fine: [{ lo: [-0.27, 1.33, -0.27], hi: [0.27, 1.67, 0.27], cell: 0.0115 }],
      gloss: 0.62,
      thin: true,
      sculpt(c) {
        c.with({ paint: 0x07090c, coat: 0, joint: 'cap' });
        c.solid(visor);
      },
    },
    {
      name: 'dial',
      surface: 'glass',
      cell: 0.03,
      fine: [{ lo: [0, 1.09, 0.28], hi: [0.09, 1.18, 0.36], cell: 0.0045 }],
      gloss: 0.3,
      thin: true,
      sculpt(c) {
        c.with({ paint: 0xe8e2d0, coat: 0, joint: 'waist', k: 0.001 });
        c.solid((x, y, z) =>
          softMax(Math.hypot(x - DIAL[0], y - DIAL[1]) - 0.032, Math.abs(z - DIAL[2] + 0.004) - 0.004, 0.002),
        );
      },
      trim: `
        vec2 q=p.xy-vec2(${DIAL[0]},${DIAL[1]}); float r=length(q),a=atan(q.x,q.y);
        float tick=step(.62,fract(a*4.+.31))*step(.0205,r)*step(r,.026)*step(abs(a),2.3);
        float red=step(1.4,a)*step(a,2.3)*step(.0225,r)*step(r,.026);
        c=mix(c,vec3(.03),tick*.9); c=mix(c,vec3(.6,.06,.02),red); c*=1.6;`,
    },
    {
      name: 'needle',
      surface: 'horn',
      cell: 0.03,
      fine: [{ lo: [0, 1.09, 0.28], hi: [0.09, 1.18, 0.36], cell: 0.0028 }],
      thin: true,
      under: ['cloth'],
      sculpt(c, under) {
        c.with({ paint: 0x8c1d10, coat: 0, joint: 'needle', k: 0.001 });
        // Never seen: what lies well inside the cloth, for the plates over it.
        c.over(under[0], -0.016);
        c.limb([add(DIAL, [0, -0.007, 0.004]), add(DIAL, [0, 0.0215, 0.004])], [0.0022, 0.0013]);
        c.ball(add(DIAL, [0, 0, 0.004]), [0.0045, 0.0045, 0.003]);
      },
    },
    {
      name: 'lamps',
      surface: 'glass',
      cell: 0.03,
      fine: [
        { lo: [-0.1, 1.09, 0.27], hi: [0, 1.2, 0.37], cell: 0.0042 },
        { lo: [-0.06, 1.33, -0.4], hi: [0.06, 1.42, -0.3], cell: 0.0042 },
      ],
      gloss: 0.4,
      thin: true,
      sculpt(c) {
        c.with({ paint: MARK, coat: 0, joint: 'waist', k: 0.001 });
        c.ball(add(LAMP, [0, 0, 0.002]), [0.0145, 0.0145, 0.009]);
        c.ball([0, 1.372, -0.35], [0.03, 0.009, 0.012]);
      },
      tint: (p) => ({ color: p[2] > 0 ? [1.9, 0.72, 0.12] : [1.6, 0.17, 0.06] }),
    },
  ],
  eyes: [],
  idle: [
    // The pump lifts the shell a little with every breath of air.
    { joint: 'waist', move: [0, 0.0055, 0], turn: [0.008, 0, 0], every: 6.2 },
    { joint: 'cap', turn: [0.01, 0.09, 0], every: 17 },
    { joint: 'needle', turn: [0, 0, 0.5], every: 6.2, from: 0.1 },
    { joint: 'needle', turn: [0, 0, 0.3], every: 9.7, sudden: true },
    { joint: 'fore.r', turn: [0.03, 0.05, 0], every: 7.6 },
    { joint: 'hand.r', turn: [0.05, 0, 0.16], every: 10.4 },
    { joint: 'upper.l', turn: [0.015, 0, 0.01], every: 6.2, from: 0.2 },
  ],
  views: [
    { label: 'Suit', pose: [0, 1.3, 0.08, 0.42, 1.4, 1.35] },
    { label: 'Hands', pose: [-0.2, 0.95, 0.25, -0.15, 1.3, 1.0] },
    { label: 'Pack', pose: [0, 1.2, -0.2, 2.75, 1.3, 1.45] },
    { label: 'Cloth', pose: [0.08, 0.36, 0.1, 0.35, 1.35, 1.35] },
  ],
};
