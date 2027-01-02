import { Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { foil } from '../../aurora/surfaces';
import { at, ease, stops } from '../../classes/kit';
import type { Ctx, Place } from '../kit';

// The form of the Yellowjacket Block II: where her skin is, for everything that is
// laid on it. Her body is one smooth shell, an upper and a lower height over one plan,
// so that a spine, an engine or a strake is a line of arithmetic and has no seam.

/** A number that runs smooth from stern to bow through a few knots. */
export const curve =
  (...knots: [s: number, v: number][]) =>
  (s: number) =>
    ease(knots, Math.max(knots[0][0], Math.min(knots[knots.length - 1][0], s)))[1];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** The higher of two levels, with a fillet of about k where they meet. */
const over = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + (h * h * k) / 4;
};
const under = (a: number, b: number, k: number) => -over(-a, -b, k);
/** A rounded back of unit height: 1 on its crest, and 0 from its half width on. */
const crest = (q: number, square = 2.2, lean = 0.56) => (Math.abs(q) >= 1 ? 0 : (1 - Math.abs(q) ** square) ** lean);

/** The stations between which she is one shell: the sockets of her engines and the tip of her nose. */
export const AFT = 52,
  TIP = 239.6;
/** Where an engine lies: so far out, and so high. */
export const ENGINE = { y: 19.6, z: -0.4, pivot: 47 };

/** Half of her plan: nose, strakes, and the flat of her back between the wings. */
export const half = curve(
  [AFT, 33.4],
  [110, 33.6],
  [128, 32.4],
  [138, 27.6],
  [148, 20.6],
  [160, 16],
  [174, 13.8],
  [192, 12],
  [208, 10],
  [221, 7.4],
  [231, 4.6],
  [237, 2.3],
  [TIP, 0.3],
);
/** The level of her edge, where the upper and the lower side meet. */
export const edge = curve([AFT, 0.8], [110, 1.8], [140, 2.8], [170, 2.8], [200, 1.4], [TIP, -0.9]);
/** How square she is at that edge: a sharp strake ahead, and a flank behind. */
const square = curve([AFT, 9], [112, 9], [132, 4], [146, 2.3], [180, 2], [TIP, 2]);
const lean = curve([AFT, 0.5], [120, 0.5], [140, 0.72], [176, 0.74], [206, 0.62], [TIP, 0.5]);

const back = curve(
  [AFT, 6.2],
  [90, 7.4],
  [120, 6.6],
  [140, 4.6],
  [156, 5.4],
  [174, 7.2],
  [192, 6.8],
  [208, 5.6],
  [221, 4.1],
  [231, 2.6],
  [237, 1.35],
  [TIP, 0.2],
);
const spine = {
  top: curve(
    [AFT, 10.6],
    [76, 12.4],
    [100, 15.4],
    [122, 18.4],
    [136, 19.9],
    [146, 20],
    [154, 12],
    [172, 10.2],
    [196, 7],
    [TIP, -2],
  ),
  half: curve([AFT, 7], [90, 8.4], [140, 7.8], [160, 10], [200, 9], [TIP, 2]),
};
/** The backs of her engines, which stand out of the flat of her back and die away towards the strakes. */
const hump = curve([AFT, 12.9], [96, 12.6], [122, 10.4], [140, 6], [152, 2]);
const belly = curve(
  [AFT, 4.4],
  [118, 4.6],
  [136, 4.2],
  [150, 5],
  [166, 8],
  [184, 8.4],
  [202, 7.2],
  [218, 5.5],
  [231, 3.2],
  [237, 1.6],
  [TIP, 0.2],
);
const chin = {
  low: curve([AFT, 3], [104, 3], [112, -1.6], [122, -6.6], [136, -9.4], [164, -9.6], [186, -8.5], [TIP, 2]),
  half: curve([AFT, 7.2], [120, 7], [140, 9], [170, 11.4], [TIP, 8]),
};

const shut = (s: number, y: number) => (1 - Math.min(1, Math.abs(y) / half(s)) ** square(s)) ** lean(s);
/** Her upper side. */
export function top(s: number, y: number) {
  const e = edge(s),
    q = Math.abs(y);
  let z = e + back(s);
  z = over(z, hump(s) * crest((q - ENGINE.y) / 13.6), 5);
  const t = spine.top(s) - e;
  if (t > 0) z = over(z, e + t * crest(y / spine.half(s), 2.1, 0.6), 4.5);
  return e + (z - e) * shut(s, y);
}
/** Her lower side: the body ahead, and behind it the flat that her engines hang from. */
export function bottom(s: number, y: number) {
  const e = edge(s);
  let z = e - belly(s);
  const c = chin.low(s);
  if (c < z + 4) z = under(z, e - (e - c) * crest(y / chin.half(s), 2.3, 0.6), 4);
  return e + (z - e) * shut(s, y);
}

/** What paints a spot of her skin. */
export type Coat = (s: number, y: number, upper: boolean) => number;
/** Where the cells of her skin divide from the middle out to the edge, closest at the edge, where she bends most. */
export const lanes = (c: Ctx) => {
  const n = c.fine ? 18 : 7;
  return Array.from({ length: n + 1 }, (_, i) => Math.sin((Math.PI * i) / (2 * n)) ** 0.96);
};
/** The shell from her engines to the tip of her nose. */
export function shell(c: Ctx, paint: Coat, marks: number[] = []) {
  const cut = lanes(c),
    n = cut.length - 1,
    knots = [AFT, 96, 112, 122, 132, 140, 148, 160, 174, 192, 208, 221, 231, 235, 237.4, 238.8, 239.3, TIP];
  const stations = stops(
    (c.fine ? [...new Set([...knots, ...marks])] : [AFT, 96, 122, 138, 150, 174, 192, 208, 222, 233, 238, TIP])
      .sort((a, b) => a - b)
      .map((s) => [s]),
    c.fine ? 5 : 18,
  );
  const rings = stations.map((s) => {
    const h = half(s),
      port = [
        ...cut.map((t): Vec3 => [at(s), h * t, bottom(s, h * t)]),
        ...cut
          .slice(0, -1)
          .reverse()
          .map((t): Vec3 => [at(s), h * t, top(s, h * t)]),
      ];
    return [
      ...port,
      ...port
        .slice(1, -1)
        .reverse()
        .map(([x, y, z]): Vec3 => [x, -y, z]),
    ];
  });
  const count = rings[0].length;
  c.b.shell(rings, (j, i) => {
    const k = i < 2 * n ? i : count - 1 - i,
      p = rings[j][i],
      q = rings[j + 1][(i + 1) % count];
    return paint((stations[j] + stations[j + 1]) / 2, (p[1] + q[1]) / 2, k >= n);
  });
}

// ---- Places on her skin --------------------------------------------------

/** A spot of a surface that is given as a point for an across and an up, with its way out worked out. */
function laid(point: (a: number, u: number) => Vec3, out: Vec3): Place {
  const e = 0.25,
    v = (p: Vec3) => new Vector3(...p);
  return (a, u, lift) => {
    const n = v(point(a + e, u))
      .sub(v(point(a - e, u)))
      .cross(v(point(a, u + e)).sub(v(point(a, u - e))))
      .normalize();
    if (n.dot(v(out)) < 0) n.negate();
    return v(point(a, u)).addScaledVector(n, lift).toArray() as Vec3;
  };
}
/** On her back, read from astern. */
export const onBack = (s: number, y = 0): Place => laid((a, u) => [at(s + u), y - a, top(s + u, y - a)], [0, 0, 1]);
/** Under her, read from astern and from below. */
export const onBelly = (s: number, y = 0): Place =>
  laid((a, u) => [at(s + u), y + a, bottom(s + u, y + a)], [0, 0, -1]);
/** On her side, read from abreast: so far along the skin up from her edge, or down from it. */
export function onFlank(s0: number, along: number, side: number): Place {
  const walk = (s: number, l: number): Vec3 => {
    const h = half(s),
      z = l >= 0 ? top : bottom,
      n = 90;
    let y = h,
      w = edge(s),
      left = Math.abs(l);
    for (let i = 1; i <= n; i++) {
      const y1 = h * Math.cos((Math.PI * i) / (2 * n)),
        w1 = z(s, y1),
        d = Math.hypot(y1 - y, w1 - w);
      if (d >= left) return [at(s), side * mix(y, y1, left / d), mix(w, w1, left / d)];
      left -= d;
      [y, w] = [y1, w1];
    }
    return [at(s), 0, w];
  };
  return laid((a, u) => walk(s0 - side * a, along + u), [0, side, 0]);
}

// ---- What holds an engine ------------------------------------------------

/** The housing of an engine, hung under the flat: half as wide, its top and its bottom, and how square. Its front is shut. */
export const nacelle: number[][] = [
  [AFT, 12.9, 10, -13.2, 2.5],
  [70, 13.1, 9, -13.6, 2.9],
  [100, 13.1, 6, -13.6, 3.1],
  [126, 12.4, 2.4, -12.6, 2.9],
  [140, 11.2, 0.6, -11.2, 2.7],
  [147, 9.9, -0.2, -9.9, 2.6],
];
/** How far from its middle a housing reaches at a distance from the other axis: down for an across, or out for a height. */
const reach = (s: number, v: number, down: boolean) => {
  const [, w, hi, lo, p] = ease(nacelle, s),
    mid = (hi + lo) / 2,
    h = (hi - lo) / 2;
  return down
    ? mid - h * (1 - Math.min(1, Math.abs(v / w)) ** p) ** (1 / p)
    : w * (1 - Math.min(1, Math.abs((v - mid) / h)) ** p) ** (1 / p);
};
/** Under one of them, read from astern and from below, so far to port of its middle. */
export const onNacelle = (s: number, v: number, side: number): Place =>
  laid((a, u) => [at(s + u), side * ENGINE.y + v + a, reach(s + u, v + a, true)], [0, 0, -1]);
/** On its outer side, read from abreast. */
export const onPodSide = (s: number, z: number, side: number): Place =>
  laid((a, u) => [at(s - side * a), side * (ENGINE.y + reach(s - side * a, z + u, false)), z + u], [0, side, 0]);

/** A band round her whole skin between two stations, but for the back of her neck, where the canopy is. */
export function belt(c: Ctx, s0: number, s1: number, lift: number, hex: number, neck = 0) {
  const n = c.fine ? 26 : 8;
  const row = (s: number) => {
    const h = half(s);
    const along = (l: number): [number, number] => {
      // From the neck to port, round by the keel, and up again to starboard.
      const k = Math.abs(l),
        side = l < 0 ? 1 : -1;
      if (k > 0.5) {
        const y = mix(neck, h, Math.sin(Math.PI * (1 - k)));
        return [side * y, top(s, y)];
      }
      const y = h * Math.sin(Math.PI * k);
      return [side * y, bottom(s, y)];
    };
    return Array.from({ length: 4 * n + 1 }, (_, i): Vec3 => {
      const l = i / (2 * n) - 1,
        [y, z] = along(l),
        [y0, z0] = along(Math.max(-1, l - 0.004)),
        [y1, z1] = along(Math.min(1, l + 0.004)),
        d = Math.hypot(y1 - y0, z1 - z0) || 1;
      return [at(s), y - ((z1 - z0) / d) * lift, z + ((y1 - y0) / d) * lift];
    });
  };
  c.b.patch([row(s1), row(s0)], hex);
}

// ---- Her wings -----------------------------------------------------------

/** A wing, a fin or a panel between ribs, each so far out along it: where its edges are, and how thick it is. */
export type Plan = { out: number; lead: number; trail: number; y: number; z: number; thick: number }[];
/** From the flank to the fold, and from the fold to the pod at the tip. */
export const FOLD = 53,
  POD = { y: 81.5, z: -4.2, r: 4.2 };
export const wingPlan: Plan = [
  { out: 28, lead: 137.4, trail: 60, y: 28, z: 1.2, thick: 12 },
  { out: FOLD, lead: 117, trail: 62.4, y: FOLD, z: -0.8, thick: 9.4 },
  { out: 80, lead: 95, trail: 65, y: 80, z: -4, thick: 6.8 },
];
/** The rib of a plan at a distance out. */
export function ribAt(plan: Plan, out: number) {
  let i = 1;
  while (i < plan.length - 1 && plan[i].out < out) i++;
  const [a, b] = [plan[i - 1], plan[i]],
    t = (out - a.out) / (b.out - a.out);
  return Object.fromEntries(Object.keys(a).map((k) => [k, mix(a[k as 'y'], b[k as 'y'], t)])) as Plan[number];
}
/** On a wing: its upper or its lower side, read from astern. */
export const onWing = (s: number, y: number, upper = true): Place => {
  const k = upper ? 1 : -1;
  return laid(
    (a, u) => {
      const w = y - k * a,
        r = ribAt(wingPlan, Math.abs(w)),
        t = Math.max(0, Math.min(1, (r.lead - s - u) / (r.lead - r.trail)));
      return [at(s + u), w, r.z + k * r.thick * foil(t)];
    },
    [0, 0, k],
  );
};
/** A spot of a wing by how far out it is, how far back along the chord, and on which side. */
export function wingAt(plan: Plan, out: number, chord: number, upper: boolean, lift = 0): Vec3 {
  const r = ribAt(plan, out),
    k = upper ? 1 : -1;
  return [at(mix(r.lead, r.trail, chord)), r.y, r.z + k * (r.thick * foil(Math.max(0, Math.min(1, chord))) + lift)];
}

// ---- Her tails -----------------------------------------------------------

/** A fin from its boom to its tip, leaning out. `out` is the way along it. */
export const FIN = { y: 35.8, z: 4.4, lean: 0.36, tall: 44.5 };
export const finPlan = { lead: [70, 35], trail: [22, 14], thick: [5, 2.4] } as const;
const finRib = (up: number) => {
  const t = up / FIN.tall;
  return {
    lead: mix(finPlan.lead[0], finPlan.lead[1], t),
    trail: mix(finPlan.trail[0], finPlan.trail[1], t),
    thick: mix(finPlan.thick[0], finPlan.thick[1], t),
    y: FIN.y + Math.sin(FIN.lean) * up,
    z: FIN.z + Math.cos(FIN.lean) * up,
  };
};
export const finAt = (up: number) => finRib(up);
/** On the outer side of a fin, or on its inner side, read from abreast. */
export const onFin = (s: number, up: number, side: number, outer = true): Place => {
  const k = outer ? 1 : -1;
  return laid(
    (a, u) => {
      const r = finRib(up + u),
        x = s - side * k * a,
        t = Math.max(0, Math.min(1, (r.lead - x) / (r.lead - r.trail))),
        d = k * r.thick * foil(t);
      return [at(x), side * (r.y + Math.cos(FIN.lean) * d), r.z - Math.sin(FIN.lean) * d];
    },
    [0, side * k, 0],
  );
};
