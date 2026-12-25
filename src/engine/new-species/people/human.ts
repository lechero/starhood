import { person, standing } from '../../life/anatomy';
import type { Body, Rgb } from '../../life/body';
import { add, Clay, flip, sub, times, unit, type Look, type Solid, type V3 } from '../../life/clay';
import { folds, noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';

// A human of the United Systems Navy. Stated: 1.87 m and 84 kg on average (ch
// 4, 29:56); two legs, two arms, five fingers, a flat face, hair mostly on the
// head, and skin and hair of many colors (ch 28, 5:44:42); a soft and lively
// face (ch 41, 9:13:29). Ours: this one person, their face and short dark
// hair, and the uniform, which belongs to no navy on Earth.
const H = 1.87;
const p = person({ height: H, shoulders: 0.0925, shoulderAt: 0.803, bulk: 0.84, carved: 0.7, waist: 0.95, neck: 0.95 });

/** 1 at a place and 0 at `r` from it. */
export const spot = (q: V3, at: V3, r: number) =>
  step(r, 0, Math.hypot(Math.abs(q[0]) - at[0], q[1] - at[1], q[2] - at[2]));
/** Meters inside the edge of a flat shape, less than 0 outside it. */
export const within = (shape: readonly (readonly [number, number])[], x: number, y: number) => {
  let far = Infinity,
    inside = false;
  for (let i = 0, j = shape.length - 1; i < shape.length; j = i++) {
    const [ax, ay] = shape[j],
      [bx, by] = shape[i];
    const ex = bx - ax,
      ey = by - ay,
      t = Math.min(1, Math.max(0, ((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey)));
    far = Math.min(far, Math.hypot(x - ax - ex * t, y - ay - ey * t));
    if (ay > y !== by > y && x < ax + (ex * (y - ay)) / ey) inside = !inside;
  }
  return inside ? far : -far;
};

/**
 * One smooth tube through some points, without the knots that a chain of limbs
 * leaves where its parts meet. It is the same on both sides if `both` is set.
 */
export function tube(points: readonly V3[], radii: readonly number[], both = true, parts = 4): Solid {
  const last = points.length - 1,
    at: number[] = [];
  const bend = (a: number, b: number, c: number, d: number, t: number) =>
    b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  for (let i = 0; i < last; i++)
    for (let n = i ? 1 : 0; n <= parts; n++) {
      const t = n / parts,
        four = [Math.max(0, i - 1), i, i + 1, Math.min(last, i + 2)];
      for (const k of [0, 1, 2])
        at.push(bend(...(four.map((j) => points[j][k]) as [number, number, number, number]), t));
      at.push(radii[i] + (radii[i + 1] - radii[i]) * t);
    }
  const middle = [0, 1, 2].map((k) => points.reduce((sum, q) => sum + q[k], 0) / points.length);
  let reach = 0;
  for (let i = 0; i < at.length; i += 4)
    reach = Math.max(reach, Math.hypot(at[i] - middle[0], at[i + 1] - middle[1], at[i + 2] - middle[2]) + at[i + 3]);
  return (px, y, z) => {
    const x = both ? Math.abs(px) : px;
    const far = Math.hypot(x - middle[0], y - middle[1], z - middle[2]) - reach;
    if (far > 0.06) return far;
    let least = Infinity;
    for (let i = 0; i + 4 < at.length; i += 4) {
      const ex = at[i + 4] - at[i],
        ey = at[i + 5] - at[i + 1],
        ez = at[i + 6] - at[i + 2],
        qx = x - at[i],
        qy = y - at[i + 1],
        qz = z - at[i + 2];
      const t = Math.min(1, Math.max(0, (qx * ex + qy * ey + qz * ez) / (ex * ex + ey * ey + ez * ez)));
      const d =
        Math.sqrt((qx - ex * t) ** 2 + (qy - ey * t) ** 2 + (qz - ez * t) ** 2) -
        at[i + 3] -
        (at[i + 7] - at[i + 3]) * t;
      if (d < least) least = d;
    }
    return least;
  };
}
/** The same path on the other side and back, for a line that crosses the middle. */
export const across = (points: readonly V3[]): V3[] => [...points.slice(1).reverse().map(flip), ...points];
export const echo = (radii: readonly number[]) => [...radii.slice(1).reverse(), ...radii];

/** The part of a body that lies near a region. A collar need not know about the feet, and this saves half the time. */
export function part(whole: Clay, region: Solid, room = 0.03): Clay {
  const some = Object.create(whole) as Clay;
  some.at = (x, y, z) => {
    const far = region(x, y, z);
    return far > room ? far : whole.at(x, y, z);
  };
  some.near = (x, y, z, r) => (region(x, y, z) > room + 1.3 * r ? undefined : whole.near(x, y, z, r));
  return some;
}

/**
 * How far down the arms a place is, and how far it stands out from under them.
 * Both are smooth everywhere: a region that jumps tears holes in the net.
 */
export function arms(at: { shoulder: V3; elbow: V3 }) {
  const [sx, sy] = at.shoulder,
    size = Math.hypot(at.elbow[0] - sx, at.elbow[1] - sy),
    dx = (at.elbow[0] - sx) / size,
    dy = (at.elbow[1] - sy) / size;
  const down = (x: number, y: number) => (Math.abs(x) - sx) * dx + (y - sy) * dy,
    beside = (x: number, y: number) => (y - sy) * dx - (Math.abs(x) - sx) * dy + 0.083;
  return {
    down,
    /** Less than 0 on everything but the arms beyond `long`. */
    above: (x: number, y: number, long: number) => Math.min(down(x, y) - long, beside(x, y)),
    /** Less than 0 on the arms beyond `long`. */
    beyond: (x: number, y: number, long: number) => Math.max(long - down(x, y), -beside(x, y)),
  };
}
/** Lays folds over a finished form, up to 14 mm high. The kit reads creases close to the surface only, so half of the height is grown. */
export const dress = (c: Clay, form: Clay, fold: Solid) =>
  c.over(form, 0.0062, { crease: (x, y, z) => Math.min(0.0142, fold(x, y, z)) - 0.0062 });

/**
 * For a trim: sharp creases that lie across a sleeve or a leg, finer than the
 * net can hold. They run along `way` and fade out at `reach`.
 */
export const creaseAt = (at: V3, way: V3, reach: number, seed: number) => `{
  vec3 q=vec3(abs(p.x),p.yz)-${vec(at)}; float far=1.-smoothstep(.25,1.,length(q)/${reach.toFixed(3)});
  if(far>0.){ vec3 w=${vec(unit(way))}; vec3 s=(q-.86*dot(q,w)*w)*34.+${seed.toFixed(1)}+step(0.,p.x)*5.;
    s+=.8*soft(s*.55); float t=1.-abs(2.*soft(s)-1.); t=t*t*t; raised+=.0042*far*t; c*=1.+.14*far*(t-.3); }
}`;

/** The gap between the lids: two arcs that meet at the corners, open to the front and closed behind the eye. */
export function gap(eye: V3, r: number, o: { half: number; above: number; below: number; tilt: number }): Solid {
  const arc = (rise: number) => (o.half * o.half + rise * rise) / (2 * rise);
  const up = arc(o.above),
    down = arc(o.below),
    [sin, cos] = [Math.sin(o.tilt), Math.cos(o.tilt)];
  return (x, y, z) => {
    const a = Math.abs(x) - eye[0],
      b = y - eye[1],
      c = z - eye[2];
    const u = a * cos + b * sin,
      v = b * cos - a * sin;
    return Math.max(
      Math.hypot(u + 0.0012, v - o.above + up) - up,
      Math.hypot(u - 0.0012, v + o.below - down) - down,
      r - 0.0022 - Math.hypot(a, b, c),
      0.002 - c,
    );
  };
}

/** An ear with a rim, an inner fold, a hollow, the flap before it and a lobe. */
export function ear(c: Clay, at: V3, size: number, look: Look, out = 0.42, back = 0.2) {
  // Forward, up and away from the head, for an ear that leans back and stands off.
  const [sb, cb, so, co] = [Math.sin(back), Math.cos(back), Math.sin(out), Math.cos(out)];
  const place = (f: number, u: number, w: number): V3 => {
    const z = f * cb - u * sb,
      y = u * cb + f * sb;
    return add(at, times([w * co - z * so, y, z * co + w * so], size));
  };
  const on = (k: number): Look => ({ ...look, k: k * size, both: true, flow: [0, 0, -1] });
  const path = (points: readonly V3[], radii: readonly number[], k: number) =>
    c.solid(
      tube(
        points.map(([f, u, w]) => place(f, u, w)),
        radii.map((r) => r * size),
      ),
      { ...look, k: k * size },
    );
  // The shell itself, thin and slightly hollow.
  c.ball(place(-0.002, 0.004, 0.0015), times([0.0056, 0.0302, 0.0185], size), { ...on(0.005), turn: [back, -out, 0] });
  c.ball(place(0.002, 0.004, 0.0072), times([0.0042, 0.0215, 0.0105], size), {
    ...on(0.003),
    turn: [back, -out, 0],
    cut: true,
  });
  // The rim, from the hollow up, over and down to the lobe.
  path(
    [
      [0.0085, 0.002, 0.0015],
      [0.0125, 0.0105, 0.0025],
      [0.0115, 0.0215, 0.0032],
      [0.005, 0.029, 0.004],
      [-0.004, 0.0305, 0.005],
      [-0.012, 0.025, 0.006],
      [-0.0165, 0.014, 0.0062],
      [-0.0165, 0.002, 0.0055],
      [-0.0125, -0.01, 0.004],
      [-0.0065, -0.0185, 0.003],
    ],
    [0.0018, 0.0024, 0.0027, 0.0029, 0.003, 0.003, 0.0028, 0.0025, 0.0024, 0.003],
    0.0018,
  );
  // The fold inside it.
  path(
    [
      [0.0015, 0.0195, 0.0025],
      [-0.0055, 0.013, 0.0036],
      [-0.009, 0.003, 0.0042],
      [-0.0065, -0.0075, 0.0042],
      [0.0, -0.0115, 0.0042],
    ],
    [0.0018, 0.0024, 0.0027, 0.0026, 0.0026],
    0.0025,
  );
  // The hollow, deep toward the front, and the flap that covers it.
  c.ball(place(0.0015, -0.0005, 0.0032), times([0.0055, 0.0098, 0.007], size), {
    ...on(0.0022),
    turn: [back, -out, 0],
    cut: true,
  });
  c.ball(place(0.0082, -0.0025, 0.003), times([0.0026, 0.0052, 0.0036], size), {
    ...on(0.003),
    turn: [back, -out - 0.3, 0],
  });
  c.ball(place(-0.0005, -0.0215, 0.002), times([0.0034, 0.0078, 0.0068], size), {
    ...on(0.004),
    turn: [back, -out, 0],
  });
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const vec = (v: V3) => `vec3(${v.map((n) => n.toFixed(5)).join()})`;

/**
 * A pair of hands at rest, a little curled: a palm with its two cushions, four
 * fingers that taper and bend at three joints, and a thumb that stands across.
 * Lengths are those of a hand 19 cm long, times `size`. `joint` is the left one.
 */
export function hands(arm: { elbow: V3; wrist: V3 }, joint: string, size = 1, curl = 1) {
  const along = unit(add(unit(sub(arm.wrist, arm.elbow)), [0, 0, 0.04])),
    inward = unit([along[1], -along[0], 0.1]),
    palm = unit(sub(inward, times(along, inward[0] * along[0] + inward[1] * along[1] + inward[2] * along[2]))),
    side = cross(along, palm),
    thumbward = side[2] < 0 ? times(side, -1) : side;
  const place = (d: number, t: number, q: number): V3 =>
    add(arm.wrist, times(add(add(times(along, d), times(thumbward, t)), times(palm, q)), size));
  const turned = (way: V3, angle: number): V3 => {
    const flat = unit(cross(thumbward, way)),
      to = flat[0] * palm[0] + flat[1] * palm[1] + flat[2] * palm[2] < 0 ? times(flat, -1) : flat;
    return add(times(way, Math.cos(angle)), times(to, Math.sin(angle)));
  };
  // From the first finger to the little one: knuckle, lengths of the bones, width and bend.
  const fingers = [
    { knuckle: [0.096, 0.032, -0.001], bones: [0.044, 0.026, 0.019], wide: 1, bend: 0.2, splay: 0.09 },
    { knuckle: [0.1, 0.0105, -0.004], bones: [0.049, 0.031, 0.02], wide: 1.02, bend: 0.27, splay: 0.01 },
    { knuckle: [0.095, -0.0112, -0.003], bones: [0.045, 0.029, 0.02], wide: 0.96, bend: 0.33, splay: -0.07 },
    { knuckle: [0.086, -0.031, 0.002], bones: [0.035, 0.021, 0.018], wide: 0.84, bend: 0.38, splay: -0.16 },
  ].map(({ knuckle, bones, wide, bend, splay }) => {
    const points = [place(...(knuckle as [number, number, number]))],
      radii: number[] = [];
    let way = unit(add(along, times(thumbward, splay))),
      from = points[0];
    bones.forEach((bone, i) => {
      way = turned(way, bend * curl * [1, 1.35, 0.8][i]);
      const to = add(from, times(way, bone * size));
      points.push(add(from, times(way, bone * size * 0.5)), to);
      from = to;
    });
    for (const w of [0.0104, 0.0098, 0.0099, 0.0089, 0.0088, 0.0083, 0.0074]) radii.push(w * wide * size);
    return { points, radii, way, wide };
  });
  const thumb = [
    place(0.012, 0.016, 0.006),
    place(0.05, 0.043, 0.017),
    place(0.08, 0.057, 0.023),
    place(0.104, 0.064, 0.0275),
  ];
  const nails = [
    ...fingers.map(({ points, way, wide }) => ({ at: points[6], way, wide: 0.0062 * wide, back: times(palm, -1) })),
    {
      at: thumb[3],
      way: unit(sub(thumb[3], thumb[2])),
      wide: 0.0076,
      back: unit(add(times(palm, -0.55), times(thumbward, 0.6))),
    },
  ].map(({ at, way, wide, back }) => {
    const top = unit(sub(back, times(way, back[0] * way[0] + back[1] * way[1] + back[2] * way[2])));
    return { at, way, wide: wide * size, top, across: cross(way, top) };
  });
  const all = [...fingers.flatMap((f) => f.points), ...thumb, arm.wrist];
  const edge = (pick: (...n: number[]) => number, room: number) =>
    [0, 1, 2].map((a) => pick(...all.map((q) => q[a])) + room) as unknown as V3;
  const lo = edge(Math.min, -0.024),
    hi = edge(Math.max, 0.024);
  return {
    lo,
    hi,
    /** Small cells round both hands. */
    boxes: (cell: number) => [
      { lo, hi, cell },
      { lo: [-hi[0], lo[1], lo[2]] as V3, hi: [-lo[0], hi[1], hi[2]] as V3, cell },
    ],
    sculpt(c: Clay, look: Look = {}) {
      const right = joint.replace(/l$/, 'r');
      const strand = (points: V3[], radii: number[], k: number) => {
        c.solid(tube(points, radii, false, 3), { ...look, joint, k: k * size });
        c.solid(tube(points.map(flip), radii, false, 3), { ...look, joint: right, k: k * size });
      };
      const pad = (at: [number, number, number], r: number, to: [number, number, number], q: number, k: number) =>
        strand([place(...at), place(...to)], [r * size, q * size], k);
      // Bones of the palm, then the cushions of thumb and little finger.
      pad([-0.012, 0.007, 0], 0.0205, [0.03, 0.013, 0], 0.0165, 0.02);
      pad([-0.012, -0.007, 0], 0.0205, [0.03, -0.012, 0], 0.016, 0.02);
      fingers.forEach(({ points }, i) =>
        strand([place(0.022, 0.012 - 0.0085 * i, 0), points[0]], [0.0145 * size, 0.0112 * size], 0.014),
      );
      pad([0.03, 0.021, 0.012], 0.0145, [0.062, 0.031, 0.012], 0.0105, 0.012);
      pad([0.026, -0.021, 0.01], 0.0125, [0.07, -0.026, 0.008], 0.0105, 0.012);
      for (const { points, radii } of fingers) {
        strand(points.slice(0, 2), [radii[0], radii[1]], 0.0085);
        strand(points, radii, 0.0012);
      }
      strand(thumb.slice(0, 2), [0.0145 * size, 0.0122 * size], 0.013);
      strand(
        thumb,
        [0.0135, 0.0118, 0.0107, 0.0086].map((v) => v * size),
        0.003,
      );
    },
    /** The nails, for a trim: crisp plates with a pale edge. */
    nails: (tone: string) => `{
      vec3 q=vec3(abs(p.x),p.yz);
      if(all(greaterThan(q,${vec(lo)}))&&all(lessThan(q,${vec(hi)}))){ ${nails
        .map(
          ({ at, way, wide, top, across: a }) => `{
        vec3 d=q-${vec(add(at, times(way, -wide * 0.1)))}; float u=dot(d,${vec(a)})/${wide.toFixed(5)},v=dot(d,${vec(way)})/${(wide * 1.12).toFixed(5)};
        float e=pow(pow(abs(u),3.)+pow(abs(v),3.),.3333),on=step(0.,dot(d,${vec(top)}))*(1.-smoothstep(.9,1.02,e));
        c=mix(c,mix(${tone},vec3(.62,.5,.4),.55*smoothstep(.62,.8,v)+.25*smoothstep(-.45,-.8,v)),on*.8);
        c*=1.-.35*line(e-1.,.1)*step(0.,dot(d,${vec(top)})); raised+=.0007*on; shine+=.55*on; }`,
        )
        .join('')} }
    }`,
  };
}

/** How far to the front the surface of a body is at this x and y. */
export function frontOf(clay: Clay, x: number, y: number, from = 0.3) {
  let z = from;
  for (let i = 0; i < 80; i++) z -= 0.7 * clay.at(x, y, z);
  return z;
}
/** A flat plate on whatever is there: `at` gives x and y, and it finds the front (or the back) and leans with it. */
export function plate(
  c: Clay,
  on: Clay,
  at: readonly [x: number, y: number],
  half: V3,
  look: Look & { from?: V3; spin?: number; round?: number; out?: number } = {},
) {
  const way = unit(look.from ?? [0, 0, 1]);
  let q: V3 = look.from ? add([at[0], at[1], 0], times(way, 0.5)) : [at[0], at[1], 0.5];
  for (let i = 0; i < 90; i++) q = add(q, times(way, -0.7 * on.at(...q)));
  const e = 0.004,
    slope = (a: V3) => on.at(...add(q, a)) - on.at(...sub(q, a));
  const out = unit([slope([e, 0, 0]), slope([0, e, 0]), slope([0, 0, e])]);
  const spin = look.spin ?? 0,
    level = unit([out[2], 0, -out[0]]),
    rise: V3 = [
      out[1] * level[2] - out[2] * level[1],
      out[2] * level[0] - out[0] * level[2],
      out[0] * level[1] - out[1] * level[0],
    ];
  const right = add(times(level, Math.cos(spin)), times(rise, Math.sin(spin))),
    up = add(times(rise, Math.cos(spin)), times(level, -Math.sin(spin)));
  const o = add(q, times(out, look.out ?? 0)),
    round = look.round ?? 0.002;
  const reach = Math.hypot(...half);
  c.solid((x, y, z) => {
    const v = [x - o[0], y - o[1], z - o[2]],
      far = Math.hypot(...v) - reach;
    if (far > 0.03) return far;
    const [a, b, d] = [right, up, out].map(
      (n, i) => Math.abs(v[0] * n[0] + v[1] * n[1] + v[2] * n[2]) - half[i] + Math.min(round, half[i]),
    );
    return (
      Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(d, 0)) +
      Math.min(0, Math.max(a, b, d)) -
      Math.min(round, ...half)
    );
  }, look);
}

const SKIN = 0x9c6748,
  WET = 0xb5655a;
const skinTone: Rgb = [0.335, 0.139, 0.068],
  flush: Rgb = [0.36, 0.105, 0.058],
  shade: Rgb = [0.17, 0.062, 0.03],
  lip: Rgb = [0.27, 0.078, 0.057],
  hairTone: Rgb = [0.012, 0.009, 0.008];
const EYE: V3 = [0.0325, 1.7395, 0.0755],
  BALL = 0.0135;
const lids = gap(EYE, BALL, { half: 0.0138, above: 0.0048, below: 0.0049, tilt: 0.06 });

// Where the hair ends, seen from the side: ahead, then up.
const hairline = [
  [0.14, 1.818],
  [0.064, 1.821],
  [0.05, 1.806],
  [0.041, 1.784],
  [0.036, 1.764],
  [0.031, 1.755],
  [0.027, 1.731],
  [0.0085, 1.729],
  [0.006, 1.75],
  [0.001, 1.762],
  [-0.014, 1.763],
  [-0.026, 1.753],
  [-0.033, 1.735],
  [-0.037, 1.712],
  [-0.048, 1.696],
  [-0.066, 1.684],
  [-0.2, 1.68],
  [-0.2, 1.95],
  [0.14, 1.95],
] as const;
const hairy = (x: number, y: number, z: number) =>
  within(hairline, z + 0.14 * Math.max(0, Math.abs(x) - 0.03) * step(1.79, 1.81, y), y) +
  0.004 * (noise(x * 170, y * 170, z * 170) - 0.5);

/** Skull: long from front to back, widest behind the ears, with a full forehead. */
function skull(c: Clay) {
  const on = { joint: 'head' };
  c.ball([0, 1.776, -0.012], [0.0745, 0.0805, 0.092], { ...on, k: 0.03 });
  c.ball([0, 1.782, 0.03], [0.064, 0.06, 0.066], { ...on, k: 0.03 });
  c.ball([0, 1.737, -0.03], [0.062, 0.056, 0.064], { ...on, k: 0.03 });
  c.ball([0, 1.705, 0.036], [0.0585, 0.076, 0.058], { ...on, k: 0.022 });
  c.ball([0.052, 1.757, 0.038], [0.0155, 0.026, 0.028], { ...on, both: true, k: 0.02 });
}
function head(c: Clay) {
  const on = { joint: 'head', flow: [0, -1, 0] as V3 },
    both = { ...on, both: true };
  const line = (points: V3[], radii: number[], k: number, cut = false) =>
    c.solid(tube(points, radii), { ...on, k, cut });
  /** Over the middle, from one side to the other. */
  const over = (points: V3[], radii: number[], k: number, cut = false) =>
    c.solid(tube(across(points), echo(radii), false), { ...on, k, cut });
  skull(c);
  // Jaw: down from the ear, round the corner and forward to the chin, all of it soft.
  line(
    [
      [0.0565, 1.712, -0.002],
      [0.0475, 1.671, 0.011],
      [0.0315, 1.6435, 0.05],
      [0.0115, 1.631, 0.079],
    ],
    [0.0095, 0.0098, 0.0098, 0.0105],
    0.026,
  );
  c.ball([0.0455, 1.691, 0.024], [0.0128, 0.033, 0.031], { ...both, k: 0.026 });
  c.ball([0, 1.633, 0.0835], [0.0165, 0.0132, 0.014], { ...on, k: 0.02 });
  // The floor of the mouth fills the way from the chin to the throat.
  c.ball([0, 1.6455, 0.036], [0.034, 0.0185, 0.042], { ...on, k: 0.026, turn: [0.12, 0, 0] });
  // Cheekbones, the arch back to the ear and the flesh below.
  c.ball([0.0445, 1.7165, 0.0605], [0.0195, 0.0145, 0.018], { ...both, k: 0.024, turn: [0, 0.7, 0.14] });
  line(
    [
      [0.052, 1.7195, 0.046],
      [0.0635, 1.7235, 0.01],
    ],
    [0.0068, 0.006],
    0.032,
  );
  c.ball([0.0325, 1.6985, 0.0625], [0.0185, 0.021, 0.0195], { ...both, k: 0.024 });
  c.ball([0.034, 1.6775, 0.046], [0.0145, 0.0225, 0.0235], { ...both, k: 0.028 });
  // The round of the teeth under the lips.
  c.ball([0, 1.6725, 0.0715], [0.0285, 0.0265, 0.0305], { ...on, k: 0.022 });
  // Brow ridge and the root of the nose.
  line(
    [
      [0.007, 1.7575, 0.0935],
      [0.03, 1.763, 0.0885],
      [0.0505, 1.7555, 0.068],
    ],
    [0.0066, 0.007, 0.0062],
    0.016,
  );
  // Sockets, then the lids as a thin shell round each eye.
  c.ball([0.0325, 1.7395, 0.0945], [0.0185, 0.0115, 0.0115], { ...both, k: 0.013, cut: true, turn: [0, 0.32, 0.04] });
  c.ball([0.0168, 1.7405, 0.0995], [0.0062, 0.0095, 0.0075], { ...both, k: 0.01, cut: true });
  c.ball(EYE, [BALL + 0.0021, BALL + 0.0019, BALL + 0.0021], { ...both, k: 0.0065 });
  // The soft skin that rests above the lid.
  line(
    [
      [0.0205, 1.7487, 0.0882],
      [0.0305, 1.7528, 0.0888],
      [0.0415, 1.7512, 0.083],
      [0.0492, 1.746, 0.0725],
    ],
    [0.0022, 0.0035, 0.0036, 0.0024],
    0.005,
  );
  // Nose: a broad root, the bridge, the tip, the wings and the bar between the nostrils.
  const middle = (points: V3[], radii: number[], k: number, cut = false) =>
    c.solid(tube(points, radii, false), { ...on, k, cut });
  middle(
    [
      [0, 1.7455, 0.0865],
      [0, 1.7245, 0.0915],
      [0, 1.7045, 0.0965],
    ],
    [0.0066, 0.0078, 0.0092],
    0.011,
  );
  middle(
    [
      [0, 1.7505, 0.0925],
      [0, 1.7315, 0.0995],
      [0, 1.714, 0.1065],
      [0, 1.7045, 0.1118],
    ],
    [0.0076, 0.0072, 0.0078, 0.0092],
    0.012,
  );
  c.ball([0, 1.7025, 0.1125], [0.0102, 0.0082, 0.0088], { ...on, k: 0.009 });
  c.ball([0.0112, 1.6985, 0.1025], [0.0064, 0.0074, 0.0112], { ...both, k: 0.0095, turn: [0.12, 0.34, 0] });
  middle(
    [
      [0, 1.6965, 0.1125],
      [0, 1.6935, 0.1045],
    ],
    [0.0036, 0.0044],
    0.005,
  );
  c.ball([0.0072, 1.6892, 0.1052], [0.0033, 0.005, 0.0058], {
    ...both,
    k: 0.0018,
    cut: true,
    turn: [-0.2, 0.4, -0.3],
  });
  // From here on the small forms are laid on the face as it is: how far across, how high, and how far out.
  const lay = (points: readonly V3[]) => points.map(([x, y, out]): V3 => [x, y, frontOf(c, x, y, 0.2) + out]);
  // The groove behind each wing, and a faint fold from there to the mouth.
  line(
    [
      [0.0155, 1.706, 0.1015],
      [0.0188, 1.6985, 0.0975],
      [0.0172, 1.6905, 0.0975],
    ],
    [0.0006, 0.001, 0.0006],
    0.0055,
    true,
  );
  line(
    lay([
      [0.0205, 1.6955, 0.0022],
      [0.0262, 1.6855, 0.0016],
      [0.0305, 1.6745, 0.0026],
    ]),
    [0.0006, 0.001, 0.0006],
    0.0105,
    true,
  );
  // Lips: two peaks and a hollow above, one full curve below, and the line where they meet.
  const upper = lay([
      [0, 1.6727, -0.0022],
      [0.0055, 1.6734, -0.002],
      [0.0135, 1.672, -0.0026],
      [0.0234, 1.6709, -0.0022],
    ]),
    lower = lay([
      [0, 1.6622, -0.0026],
      [0.011, 1.6628, -0.0028],
      [0.0225, 1.6682, -0.0026],
    ]);
  over(upper, [0.0044, 0.0048, 0.004, 0.0014], 0.0065);
  over(lower, [0.006, 0.0054, 0.0016], 0.0065);
  over(
    lay([
      [0, 1.6677, -0.0012],
      [0.0065, 1.6684, -0.0012],
      [0.015, 1.668, -0.001],
      [0.0208, 1.6688, 0.0002],
      [0.0247, 1.67, 0.0018],
    ]),
    [0.001, 0.001, 0.0009, 0.0007, 0.0003],
    0.0036,
    true,
  );
  middle(
    lay([
      [0, 1.6885, 0.0016],
      [0, 1.6795, 0.001],
    ]),
    [0.0014, 0.0018],
    0.0055,
    true,
  );
  c.ball([0, 1.6505, frontOf(c, 0, 1.6505, 0.2) + 0.0042], [0.0165, 0.0036, 0.0052], { ...on, k: 0.012, cut: true });
  // Two tendons from behind the ears to the notch, and the throat between them.
  c.solid(
    tube(
      [
        [0.0535, 1.692, -0.022],
        [0.0425, 1.595, 0.012],
        [0.0115, 1.507, 0.0405],
      ],
      [0.0105, 0.0095, 0.0062],
    ),
    { joint: 'neck', k: 0.016 },
  );
  c.limb(
    [
      [0, 1.55, -0.013],
      [0, 1.69, -0.016],
    ],
    [0.0555, 0.0485],
    { joint: 'neck', k: 0.03 },
  );
  c.ball([0, 1.583, 0.0435], [0.012, 0.018, 0.0115], { joint: 'neck', k: 0.014 });
  c.ball([0, 1.499, 0.052], [0.0125, 0.0115, 0.0115], { joint: 'neck', k: 0.012, cut: true });
  ear(c, [0.0725, 1.7285, -0.0065], 1.06, on);
  // The wet corner of the eye, then the gap between the lids.
  c.ball([0.0202, 1.7388, 0.0852], [0.0024, 0.0022, 0.0026], { ...both, k: 0.002, paint: WET });
  c.solid(lids, { ...on, k: 0.0007, cut: true });
}

const { shoulder, elbow, hip, knee, ankle } = p.at;
const fists = hands(p.at, 'hand.l', 1.02),
  sleeve = arms(p.at);
const HEM = 0.905,
  BELT = 1.082;
/** Where a collar sits: low at the throat, higher on the slope of the shoulders and behind. */
const neckline = (x: number, z: number) => 1.504 + 0.091 * step(0.1, 1.55, Math.atan2(Math.abs(x), z + 0.014));
const throat = (x: number, z: number) => Math.hypot(x, z + 0.014);
/** 1 where the cloth lies close round the neck. */
const close = (x: number, y: number, z: number) =>
  step(0.112, 0.084, throat(x, z)) * step(1.46, 1.5, y) * step(0.055, 0.02, z);
// Clothes fit over a plain body, without the head and the hands, which is much quicker to measure than the skin.
const plain = new Clay({ coat: 0 });
p.torso(plain);
p.arms(plain);
p.legs(plain);
plain.limb(
  [
    [0, 1.55, -0.013],
    [0, 1.69, -0.016],
  ],
  [0.0565, 0.051],
  { joint: 'neck', k: 0.03 },
);
const jacket: Solid = (x, y, z) =>
  Math.max(
    HEM - y,
    sleeve.above(x, y, 0.592),
    // It ends inside the collar, and it is open in front.
    Math.min(0.0745 - throat(x, z), (y - neckline(x, z)) * 0.8),
    y - 1.635,
    Math.min((y - 1.445) * 0.52 - Math.abs(x), z),
  );
const trousers: Solid = (x, y) => Math.max(y - 0.965, 0.262 - y, Math.abs(x) - 0.235);
const draped = folds(
  0.0128,
  0.064,
  [
    { at: elbow, reach: 0.15, run: [0.8, 0.6, 0.35] },
    { at: [elbow[0] + 0.05, elbow[1] - 0.07, 0.02], reach: 0.13, run: [0.8, 0.6, 0], deep: 0.7 },
    { at: [shoulder[0] * 0.78, shoulder[1] - 0.1, 0.04], reach: 0.15, run: [0.8, 0.75, 0], deep: 0.9 },
    { at: [shoulder[0] * 0.8, shoulder[1] - 0.12, -0.06], reach: 0.15, run: [0.7, 0.8, 0], deep: 0.8 },
    { at: [0.07, BELT + 0.05, 0.07], reach: 0.13, run: [0.5, 1, 0], deep: 0.9 },
    { at: [0.08, BELT + 0.04, -0.07], reach: 0.15, run: [0.3, 1, 0] },
    { at: [0.09, BELT - 0.07, 0.03], reach: 0.12, run: [0.15, 1, 0], deep: 0.8 },
    { at: [0.525, 1.04, 0.05], reach: 0.1, run: [0.8, -0.58, 0.2], deep: 0.7 },
  ],
  0.24,
);
const creased = folds(
  0.0135,
  0.062,
  [
    { at: [knee[0], knee[1] - 0.01, -0.045], reach: 0.15, run: [1, 0.2, 0] },
    { at: [knee[0], knee[1] - 0.03, 0.05], reach: 0.11, run: [1, -0.3, 0], deep: 0.7 },
    { at: [ankle[0], 0.31, 0], reach: 0.13, run: [1, 0.2, 0], deep: 1.1 },
    { at: [hip[0] * 0.5, hip[1] - 0.06, 0.07], reach: 0.14, run: [1, 0.55, 0], deep: 0.9 },
    { at: [hip[0], hip[1] - 0.1, -0.07], reach: 0.13, run: [1, -0.3, 0], deep: 0.7 },
  ],
  0.22,
);
const wrinkled = folds(
  0.006,
  0.03,
  [
    { at: [ankle[0], ankle[1] + 0.035, 0.03], reach: 0.09, run: [1, 0.1, 0] },
    { at: [ankle[0], ankle[1] + 0.05, -0.04], reach: 0.08, run: [1, 0, 0], deep: 0.8 },
  ],
  0.05,
);

/** Eyebrows hair by hair, lashes at the edge of the upper lid, and the dark between the lips. */
const FACE_LINES = `
  vec3 q=vec3(abs(p.x),p.yz);
  if(p.y>1.64&&p.z>.045&&p.y<1.79){
    float t=(q.x-.0125)/.0415;
    float mid=1.7597+.0062*sin(clamp(t,0.,1.)*2.15)-.0035*t,wide=.0046*smoothstep(-.1,.22,t)*(1.-.68*smoothstep(.4,1.05,t));
    float d=(p.y-mid)/max(wide,1e-4);
    vec2 way=normalize(mix(vec2(.35,1.),vec2(1.,-.1-.35*d),smoothstep(-.05,.45,t)));
    vec2 g=vec2(dot(vec2(q.x,p.y),way),dot(vec2(q.x,p.y),vec2(-way.y,way.x)));
    float hairs=soft(vec3(g.x*190.,g.y*1700.,7.+step(0.,p.x)*9.))*.65+soft(vec3(g.x*300.,g.y*2900.,2.))*.5;
    float brow=smoothstep(-.08,.06,t)*smoothstep(1.06,.9,t)*smoothstep(1.25,.45,abs(d)+.9*(hairs-.5));
    c=mix(c,vec3(.018,.012,.009),.94*brow); raised+=.00025*brow*hairs; shine-=.5*brow;
    vec2 e=q.xy-${vec(EYE)}.xy; e=vec2(e.x*.9982+e.y*.06,e.y*.9982-e.x*.06);
    float up=.0048,ru=(.0138*.0138+up*up)/(2.*up),lash=length(vec2(e.x+.0012,e.y-up+ru))-ru;
    float near_=step(abs(e.x),.0155)*step(-.0012,e.y);
    c=mix(c,vec3(.02,.012,.01),.9*near_*smoothstep(.0013,.0004,abs(lash-.0002)));
    float m=q.x/.0245,part=1.6677+.0007*sin(clamp(m*2.1,0.,1.)*3.14)+.0021*m*m*m;
    c*=1.-.8*smoothstep(1.06,.8,m)*step(.075,p.z)*smoothstep(.0011,.0002,abs(p.y-part));
    // The shadow of a beard, shaved this morning, and a few freckles over the nose and the cheeks.
    float low=smoothstep(1.706,1.676,p.y+.35*q.x-.0105*smoothstep(.03,.0,q.x)); float lips=smoothstep(.0,.004,max(abs(p.y-1.6668)-.0095,q.x-.0245));
    vec3 g2=cells(p*620.); c*=1.-low*lips*(.12+.13*smoothstep(.4,.1,g2.x))*smoothstep(1.641,1.662,p.y)*smoothstep(.046,.074,p.z);
    vec3 fr=cells(p*210.); float spots=smoothstep(.3,.14,fr.x)*step(.62,soft(p*150.))*smoothstep(.05,.02,length(q.xy-vec2(.018,1.712))*.8); c*=1.-.15*spots;
  }`;

export const human: Body = {
  height: H,
  box: { lo: [-0.7, 0, -0.2], hi: [0.7, H + 0.01, 0.24] },
  joints: p.joints,
  layers: [
    {
      name: 'skin',
      surface: 'skin',
      // A seam between two nets closes only if the wide one is no more than 2.5 times the fine one.
      cell: 0.0055,
      gloss: 0.42,
      under: ['shirt', 'jacket', 'trousers', 'boots'],
      fine: [{ lo: [-0.1, 1.61, -0.052], hi: [0.1, 1.785, 0.13], cell: 0.0024 }, ...fists.boxes(0.004)],
      sculpt(c) {
        c.with({ paint: SKIN, coat: 0 });
        p.torso(c);
        p.arms(c);
        p.legs(c);
        fists.sculpt(c);
        p.feet(c, {}, 0);
        head(c);
      },
      tint(q, n) {
        const [x, y, z] = q,
          ax = Math.abs(x);
        let to: Rgb = mixed(skinTone, [0.4, 0.18, 0.095], 0.35 * noise(x * 26, y * 26, z * 26) - 0.1);
        if (y > 1.45) {
          // Blood near the skin on cheeks, nose, ears and lids. Darker round the eyes and under the jaw.
          to = mixed(to, flush, 0.3 * spot(q, [0.04, 1.704, 0.078], 0.046) + 0.24 * spot(q, [0, 1.703, 0.118], 0.03));
          to = mixed(
            to,
            [0.2, 0.086, 0.05],
            0.3 * step(1.688, 1.668, y + 0.3 * ax) * step(1.6, 1.625, y) * step(0.0, 0.03, z),
          );
          to = mixed(to, flush, 0.5 * step(0.074, 0.084, ax) * step(1.66, 1.7, y));
          to = mixed(
            to,
            shade,
            0.34 * step(0.019, 0.009, Math.hypot(ax - EYE[0], (y - 1.741) * 1.15)) * step(0.06, 0.07, z),
          );
          to = mixed(to, shade, 0.3 * step(-0.3, -0.9, n[1]));
          to = mixed(
            to,
            [0.42, 0.2, 0.108],
            0.4 * spot(q, [0, 1.795, 0.095], 0.05) + 0.25 * spot(q, [0.048, 1.72, 0.075], 0.02),
          );
        }
        if (z > 0.08 && y > 1.65 && y < 1.683) {
          // The red of the lips, with two peaks above.
          const top = 1.6764 + 0.0014 * step(0.0015, 0.0055, ax) - 0.0085 * step(0.0055, 0.0245, ax),
            foot = 1.6562 + 0.0112 * step(0.006, 0.0245, ax);
          to = mixed(
            to,
            lip,
            0.85 *
              step(top + 0.0007, top - 0.0007, y) *
              step(foot - 0.001, foot + 0.0012, y) *
              step(0.0255, 0.0225, ax),
          );
        }
        // The scalp under the hair.
        const hair = step(-0.004, 0.006, hairy(x, y, z)) * step(0.082, 0.078, ax);
        if (y > 1.6) to = mixed(to, hairTone, 0.85 * hair);
        return { color: to, shine: 0 };
      },
      trim: FACE_LINES + fists.nails('vec3(.42,.2,.125)'),
    },
    {
      name: 'shirt',
      surface: 'cloth',
      cell: 0.0056,
      gloss: 0.2,
      thin: true,
      under: ['jacket'],
      sculpt(c, [skin]) {
        c.with({ paint: 0x8b97a1, coat: 0 });
        const low: Solid = (x, y, z) => Math.max(y + 0.42 * z - 1.522, 1.42 - y, Math.abs(x) - 0.08, -z);
        c.over(part(skin, low), 0.0045);
        c.keep(low, 0.004);
      },
      trim: `float rib=line(p.y+.42*p.z-1.513,.0016); c*=1.-.35*rib; raised+=.0009*smoothstep(1.5125,1.5145,p.y+.42*p.z);`,
    },
    {
      name: 'trousers',
      surface: 'cloth',
      cell: 0.0088,
      gloss: 0.22,
      sculpt(c) {
        c.with({ paint: 0x2b333c, coat: 0 });
        // Straight legs that blouse over the tops of the boots. The folds come last, over all of it.
        const form = new Clay();
        form.over(part(plain, trousers), 0.009);
        form.limb(
          [
            [hip[0] * 1.02, 0.84, -0.004],
            [knee[0], knee[1], 0.002],
            [ankle[0], 0.33, -0.012],
          ],
          [0.083, 0.066, 0.062],
          {
            k: 0.035,
            joints: ['thigh.l', 'shin.l'],
            both: true,
          },
        );
        dress(c, form, (x, y, z) => creased(x, y, z) * step(0.95, 0.88, y));
        c.keep(trousers, 0.012);
      },
      trim: `
        ${creaseAt([knee[0], knee[1] - 0.02, 0.0], [1, 0.12, 0.1], 0.15, 2)}
        ${creaseAt([ankle[0], 0.31, 0], [1, 0.2, 0], 0.13, 5)}
        vec2 q=vec2(abs(p.x),p.z); float side=(p.z-.002)*step(.1,q.x);
        float seam=step(.1,q.x)*line(p.z-.002,.0018); c*=1.-.5*seam; raised-=.001*seam;
        // A flat pocket on each thigh.
        vec2 b=abs(vec2(p.z-.012,p.y-.735))-vec2(.05,.075); float d=max(b.x,b.y);
        if(q.x>.1){ raised+=.0022*smoothstep(.0015,-.0015,d); c*=1.-.45*line(d,.0016)-.4*line(d+.007,.001)*step(.45,fract((p.y+p.z)*150.));
          float flap=p.y-.772; c*=1.-.5*step(d,0.)*line(flap,.002); raised+=.0014*step(d,0.)*smoothstep(-.001,.001,flap); }`,
    },
    {
      name: 'boots',
      surface: 'hide',
      cell: 0.0062,
      gloss: 0.62,
      under: ['trousers'],
      sculpt(c, [skin]) {
        c.with({ paint: 0x15161a, coat: 0 });
        const low = part(skin, (_, y) => y - 0.3);
        c.over(low, 0.0165, { paint: 0x0b0c0e });
        c.keep((_, y) => y - 0.026, 0.003);
        c.over(low, 0.0095, { crease: wrinkled, k: 0.003 });
        c.ball([hip[0] * 1.38, 0.032, 0.118], [0.05, 0.036, 0.062], { both: true, joint: 'foot.l', k: 0.02 });
        c.limb(
          [
            [ankle[0], 0.12, -0.014],
            [ankle[0] * 0.99, 0.3, -0.016],
          ],
          [0.045, 0.058],
          { both: true, joint: 'shin.l', k: 0.03 },
        );
        c.keep((_, y) => Math.max(y - 0.292, -y), 0.003);
        c.box([ankle[0] * 1.1, 0, 0.026], [0.09, 0.0065, 0.024], 0.004, {
          both: true,
          cut: true,
          joint: 'foot.l',
          k: 0.003,
        });
      },
      trim: `
        float welt=line(p.y-.027,.0022); c*=1.-.5*welt; raised-=.0008*welt;
        float cap=line(p.z-.125-.12*(p.y-.05),.0018)*step(.03,p.y); c*=1.-.55*cap; raised-=.0009*cap;
        // Laces over the instep.
        float x=abs(p.x)-.112-.1*max(0.,p.z); 
        if(p.z>.012&&p.y>.062&&p.z<.12){ float tongue=smoothstep(.0225,.0205,abs(x)); float rung=fract(p.y*52.+p.z*-20.);
          float lace=tongue*smoothstep(.16,.1,abs(rung-.5)); c=mix(c,vec3(.05,.052,.058),lace); raised+=.0014*lace; c*=1.-.5*line(abs(x)-.0215,.0016); }`,
    },
    {
      name: 'jacket',
      surface: 'cloth',
      cell: 0.0092,
      gloss: 0.3,
      fine: [{ lo: [-0.095, 1.42, -0.17], hi: [0.095, 1.65, 0.15], cell: 0.0046 }],
      sculpt(c, [skin]) {
        c.with({ paint: 0x2a333d, coat: 0 });
        // Below the belt it stands off far enough to go over the trousers. It hangs
        // from chest and shoulder blades, and the belt gathers it.
        const form = new Clay();
        form.over(part(plain, jacket), 0.0083, { crease: (x, y, z) => -0.0025 * close(x, y, z) });
        const skirt = new Clay({ joint: 'hips' }),
          low: Solid = (_x, y) => y - 1.06;
        skirt.over(
          part(plain, (x, y, z) => Math.max(low(x, y, z), jacket(x, y, z))),
          0.0168,
        );
        skirt.keep(low, 0.03);
        form.over(skirt, 0, { k: 0.03 });
        form.ball([0, 1.33, -0.004], [0.148, 0.2, 0.109], { joint: 'chest', k: 0.05 });
        form.ball([0, 0.955, -0.004], [0.156, 0.18, 0.122], { joint: 'hips', k: 0.045 });
        form.limb([shoulder, elbow, [0.53, 1.03, 0.05]], [0.055, 0.049, 0.04], {
          joints: ['upper.l', 'fore.l'],
          both: true,
          k: 0.02,
        });
        dress(c, form, (x, y, z) => {
          const near = close(x, y, z);
          return (
            draped(x, y, z) * (0.15 + 0.85 * step(0.02, 0.07, Math.abs(y - BELT))) * (1 - 0.9 * near) + 0.0065 * near
          );
        });
        c.keep(jacket, 0.006);
        // Hollow in front and at the cuffs, so that skin and shirt go on under the cloth.
        const open: Solid = (x, y, z) =>
          Math.min(sleeve.beyond(x, y, 0.57), Math.max(Math.abs(x) - 0.078, 1.43 - y, y - 1.61, -z));
        c.over(part(skin, open), 0.0058, {
          cut: true,
          k: 0.002,
          crease: (x, y, z) => -0.012 * step(0, 0.01, open(x, y, z)),
        });
      },
      trim: `${p.glsl}
        ${creaseAt(elbow, [0.75, 0.55, 0.4], 0.13, 1)}
        ${creaseAt([shoulder[0] * 0.86, shoulder[1] - 0.11, 0.05], [0.75, 0.75, 0], 0.13, 4)}
        ${creaseAt([0.07, BELT + 0.07, 0.09], [0.45, 1, 0], 0.13, 7)}
        ${creaseAt([0.08, BELT + 0.07, -0.09], [0.3, 1, 0], 0.13, 9)}
        // A lighter panel over each shoulder, from the collar down to a point on the sleeve, with a bright cord.
        float ax=abs(p.x),edge=min(.235-arm_-1.1*abs(p.z+.012),ax-.066-.62*(1.6-p.y)-.25*abs(p.z+.012));
        float panel=smoothstep(-.0008,.0008,edge);
        c=mix(c,vec3(.062,.088,.112),panel); raised+=.0014*panel;
        float cord=line(edge,.0038); c=mix(c,vec3(.56,.2,.045),cord); raised+=.001*cord;
        c*=1.-.35*line(edge-.0085,.0013);
        if(onArm){
          // Cuffs, and a seam along the arm.
          float cuff=smoothstep(.0008,-.0008,.552-arm_); c=mix(c,vec3(.062,.088,.112),cuff); raised+=.0014*cuff;
          c=mix(c,vec3(.56,.2,.045),line(arm_-.552,.0034)); c*=1.-.45*line(arm_-.561,.0012)*step(.45,fract(p.z*150.));
        }else if(p.z>0.&&ax<.2){
          // The hidden closing down the front, and a pocket on either side.
          float lap=p.x+.026-.5*max(0.,p.y-1.42); raised+=.0018*smoothstep(-.0008,.0008,lap);
          c*=1.-.6*line(lap,.0018)-.4*line(lap-.0075,.0011)*step(.45,fract(p.y*150.));
          vec2 b=abs(vec2(ax-.09,p.y-1.325))-vec2(.036,.044); float d=max(b.x,b.y),flap=p.y-1.347+.14*abs(ax-.09);
          raised+=.0018*smoothstep(.0012,-.0012,d)+.0016*step(d,0.)*smoothstep(-.001,.001,flap);
          c*=1.-.5*line(d,.0016)-.5*step(d,0.)*line(flap,.002);
        }
        // Side seams and a stitched hem.
        if(!onArm){ float s=step(.11,ax)*step(p.y,1.42)*line(p.z+.01,.0018); c*=1.-.45*s; raised-=.001*s;
          c*=1.-.4*line(p.y-.918,.0013)*step(.44,fract((p.x+p.z)*150.)); }`,
    },
    {
      name: 'collar',
      surface: 'cloth',
      cell: 0.012,
      fine: [{ lo: [-0.1, 1.42, -0.12], hi: [0.1, 1.67, 0.15], cell: 0.0036 }],
      gloss: 0.3,
      thin: true,
      sculpt(c, under) {
        c.with({ paint: 0x222a33, coat: 0 });
        // A stand collar, open in front.
        c.solid(
          (x, y, z) => {
            const rise = y - neckline(x, z),
              off = Math.abs(throat(x, z) - 0.0738 + 0.1 * Math.max(0, rise)),
              past = Math.max(0, Math.abs(rise - 0.009) - 0.034) * 0.75;
            return Math.max(Math.hypot(off, past) - 0.0056, Math.min((y - 1.445) * 0.52 + 0.001 - Math.abs(x), z));
          },
          { joint: 'neck' },
        );
        // A cord along the open front.
        const edge = [0, 0.012, 0.03, 0.05, 0.07, 0.085, 0.098].map((rise): V3 => {
          const x = 0.0015 + rise * 0.52,
            y = 1.4465 + rise;
          return [x, y, frontOf(under[4], x + 0.0035, y - 0.0015) - 0.0008];
        });
        c.solid(tube(edge, [0.003, 0.003, 0.003, 0.003, 0.003, 0.003, 0.003]), {
          joint: 'chest',
          k: 0.001,
          paint: 0xc4733a,
        });
      },
      trim: `float rim=line(p.y-1.504-.091*smoothstep(.1,1.55,atan(abs(p.x),p.z+.014))-.04,.0036); c=mix(c,vec3(.56,.2,.045),rim); raised+=.0006*rim;`,
    },
    {
      name: 'belt',
      surface: 'hide',
      cell: 0.0056,
      thin: true,
      gloss: 0.6,
      sculpt(c, under) {
        const jacketClay = under[4];
        c.with({ paint: 0x1d1a19, coat: 0 });
        const band: Solid = (x, y) => Math.max(Math.abs(y - BELT) - 0.0205, Math.abs(x) - 0.24);
        c.over(part(jacketClay, band), 0.0045);
        c.keep(band, 0.003);
        plate(c, jacketClay, [0.115, BELT - 0.012], [0.024, 0.036, 0.017], {
          joint: 'hips',
          k: 0.004,
          round: 0.007,
          out: 0.014,
          from: [0.9, 0, 0.45],
        });
        plate(c, jacketClay, [-0.12, BELT - 0.006], [0.017, 0.03, 0.012], {
          joint: 'hips',
          k: 0.004,
          round: 0.006,
          out: 0.012,
          from: [-0.92, 0, 0.35],
        });
      },
      trim: `float e=abs(abs(p.y-${BELT.toFixed(3)})-.0165); c*=1.-.4*line(e,.0012)*step(.4,fract((p.x+p.z)*170.));`,
    },
    {
      name: 'metal',
      surface: 'metal',
      cell: 0.012,
      fine: [{ lo: [-0.06, 1.04, 0.03], hi: [0.14, 1.45, 0.17], cell: 0.0028 }],
      thin: true,
      gloss: 0.6,
      sculpt(c, under) {
        const jacketClay = under[4],
          belt = under[6];
        c.with({ paint: 0x9aa3ab, coat: 0, k: 0.001 });
        plate(c, belt, [-0.012, BELT], [0.026, 0.0165, 0.0028], { joint: 'hips', out: 0.001 });
        plate(c, belt, [-0.012, BELT], [0.006, 0.0115, 0.0045], { joint: 'hips', out: 0.002, paint: 0x5c646c });
        // The rank: a tab of enamel with two bars.
        plate(c, jacketClay, [0.092, 1.405], [0.0205, 0.0085, 0.0018], {
          joint: 'chest',
          out: 0.0024,
          paint: 0x1b2128,
        });
        for (const x of [0.0835, 0.0965])
          plate(c, jacketClay, [x, 1.405], [0.0042, 0.0056, 0.0018], {
            joint: 'chest',
            out: 0.0042,
            paint: 0xd9a441,
            round: 0.001,
          });
      },
    },
    {
      name: 'hair',
      surface: 'fur',
      cell: 0.005,
      coat: 0.026,
      lie: 0.86,
      sag: 0.02,
      gloss: 0.55,
      thin: true,
      sculpt(c) {
        // It grows out of the scalp and thins to nothing at its edge.
        const scalp = new Clay();
        skull(scalp);
        scalp.limb(
          [
            [0.052, 1.7195, 0.046],
            [0.0635, 1.7235, 0.01],
          ],
          [0.0068, 0.006],
          { both: true, k: 0.032 },
        );
        c.with({ paint: 0x17120f, coat: 1 });
        const grown = (share: (x: number, y: number, z: number) => number): Solid => {
          return (x, y, z) => 0.0085 * Math.min(1, 2 * share(x, y, z)) * step(-0.004, 0.016, hairy(x, y, z));
        };
        const side = (x: number, y: number) => step(1.835, 1.8, y + 0.25 * (0.07 - Math.abs(x)));
        const parted = (x: number) => step(-0.05, -0.02, x);
        const over = (flow: V3, share: (x: number, y: number) => number) =>
          c.over(scalp, -0.005, { joint: 'head', k: 0.005, flow, crease: grown(share) });
        over([0, -1, -0.35], side);
        over([0.8, 0.35, -0.75], (x, y) => (1 - side(x, y)) * parted(x));
        over([-0.7, -0.3, -0.8], (x, y) => (1 - side(x, y)) * (1 - parted(x)));
        c.keep((x, y, z) => -hairy(x, y, z) - 0.006, 0.002);
      },
      tint([x, y, z], _, color) {
        const inside = hairy(x, y, z);
        // Short at the sides and the nape, longer on top.
        const top = step(1.77, 1.832, y);
        return { color, coat: step(-0.001, 0.013, inside) * (0.15 + 0.85 * top) };
      },
    },
  ],
  eyes: [1, -1].map((side) => ({
    at: [EYE[0] * side, EYE[1], EYE[2]] as V3,
    r: BALL,
    look: [0.03 * side, -0.01, 1] as V3,
    joint: 'head',
    iris: 0x5a3216,
    white: 0xb9aea5,
    pupil: 'round' as const,
    size: 0.3,
    lid: 0x8a5a3e,
    open: [0.62, 0.32] as const,
  })),
  stance: p.stance({
    'upper.l': [0.04, 0, 0],
    'fore.l': [-0.2, 0, 0],
    'upper.r': [-0.05, 0, 0],
    'fore.r': [-0.32, 0.08, 0],
    head: [0.02, 0.06, 0],
  }),
  idle: [
    ...standing(4.6),
    // Now and then a short nod, as if somebody spoke on the channel.
    { joint: 'head', turn: [0.05, 0, 0], every: 13, from: 0.35, sudden: true },
    { joint: 'hand.r', turn: [0.05, 0, 0.03], every: 6.2 },
  ],
  views: [
    { label: 'Face', pose: [0, 1.72, 0.03, 0.5, 1.46, 0.72] },
    { label: 'Hands', pose: [0.25, 0.85, 0.05, 0.8, 1.35, 0.72] },
  ],
};
