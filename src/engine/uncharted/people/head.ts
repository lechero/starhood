import { Clay, type Solid, type V3 } from '../../life/clay';
import { noise } from '../../life/cloth';
import { step } from '../../life/paint';
import { plainFace, type Face, type Look } from './look';

// The head of a bust, in its own space: meters, the middle of the head at 0,
// the face toward +Z and +X its own left. Everything here is lumps of the
// clay kit in `src/engine/life`, placed by the numbers of a look. It is a
// figure, not a likeness: clean forms, a simple nose and mouth, and eyes that
// sit in the head.

/** The numbers of one head, after age has had its say. */
export type Shape = ReturnType<typeof shapeOf>;
export function shapeOf(look: Look) {
  const f: Face = { ...plainFace, ...look.face },
    /** 0 at forty and 1 at seventy. */
    old = step(40, 72, look.age);
  const half = 0.0765 * f.wide,
    ball = 0.0128,
    eye: V3 = [0.0315 * f.apart * (0.45 + 0.55 * f.wide), 0.004, 0.0738],
    mouthY = -0.0665 * f.long,
    mouthHalf = 0.0255 * f.mouth,
    noseY = -0.031 - 0.012 * (f.nose - 1) - 0.002 * old,
    noseZ = 0.1105 + 0.012 * (f.noseOut - 1) + 0.0015 * old;
  // The gap between the lids: two arcs that meet at the corners.
  const wide = 0.0152 * f.eyes,
    above = 0.0056 * f.lids * f.eyes * (1 - 0.18 * old),
    below = 0.0039 * f.lids * f.eyes,
    arc = (rise: number) => (wide * wide + rise * rise) / (2 * rise),
    [up, down] = [arc(above), arc(below)],
    [sin, cos] = [Math.sin(f.tilt), Math.cos(f.tilt)];
  /** Across and up from the middle of an eye, along its own tilt. */
  const inEye = (x: number, y: number): [number, number] => {
    const a = Math.abs(x) - eye[0],
      b = y - eye[1];
    return [a * cos + b * sin, b * cos - a * sin];
  };
  const gap: Solid = (x, y, z) => {
    const [u, v] = inEye(x, y);
    return Math.max(Math.hypot(u, v - above + up) - up, Math.hypot(u, v + below - down) - down, eye[2] - 0.003 - z);
  };
  /** A place on the edge of the upper lid, from -1 at the inner corner to 1 at the outer one, on the figure's left. */
  const lidEdge = (t: number, out = 0): V3 => {
    const u = t * wide,
      v = above - up + Math.sqrt(up * up - u * u),
      a = u * cos - v * sin,
      b = u * sin + v * cos,
      r = ball + 0.0042 + out;
    return [eye[0] + a, eye[1] + b, eye[2] + Math.sqrt(Math.max(1e-6, r * r - a * a - b * b))];
  };
  return { f, old, half, ball, eye, mouthY, mouthHalf, noseY, noseZ, gap, lidEdge, eyeWide: wide, lidAbove: above };
}

/** The bone of the head: what hair, caps and wraps lie on. */
export function skull(c: Clay, s: Shape) {
  c.ball([0, 0.022, -0.01], [s.half, 0.09, 0.096], { k: 0.03 });
  c.ball([0, 0.03, 0.03], [s.half * 0.88, 0.062, 0.06], { k: 0.03 });
  c.ball([0, -0.012, -0.04], [s.half * 0.86, 0.06, 0.062], { k: 0.03 });
}

/** The face below the eyes: what a beard lies on. */
export function lowerFace(c: Clay, s: Shape) {
  const { f, old } = s,
    L = f.long;
  c.ball([0, -0.03, 0.03], [0.063 * f.wide * (0.6 + 0.4 * f.jaw), 0.069 * L, 0.0635], { k: 0.03 });
  // The jaw: from under the ear, round the corner and forward to the chin.
  c.limb(
    [
      [s.half * 0.8, -0.026, -0.014],
      [0.043 * f.jaw * f.wide, -0.072 * L, 0],
      [0.025 * f.jaw, -0.098 * L, 0.046],
      [0.01, -0.106 * L, 0.066],
    ],
    [0.011, 0.012, 0.012, 0.0125],
    { both: true, k: 0.028 },
  );
  c.ball([0, -0.099 * L, 0.073], [0.0205 * f.chin, 0.0165, 0.0165 * Math.sqrt(f.chin)], { k: 0.02 });
  // The floor of the mouth, from the chin to the throat.
  c.ball([0, -0.084 * L, 0.03], [0.035 * f.jaw, 0.02, 0.04], { k: 0.026 });
  c.ball([0.0465 * f.wide, -0.012, 0.055], [0.019, 0.014 * f.bones, 0.019 * f.bones], { both: true, k: 0.024 });
  c.ball([0.039 * f.wide, -0.047 * L, 0.049], [0.0225 * f.cheeks, 0.031, 0.0245 * f.cheeks], { both: true, k: 0.03 });
  // The round of the teeth under the lips.
  c.ball([0, -0.0635 * L, 0.062], [0.034, 0.027, 0.03], { k: 0.026 });
  if (old > 0.15 || f.cheeks > 1.15) {
    const sag = 0.7 + 0.35 * old + 0.5 * Math.max(0, f.cheeks - 1.15);
    c.ball([0.036 * f.jaw, -0.088 * L, 0.04], [0.016 * sag, 0.014 * sag, 0.02 * sag], { both: true, k: 0.022 });
  }
}

function nose(c: Clay, s: Shape) {
  const { f, noseY: y, noseZ: z } = s,
    w = f.noseWide;
  c.limb(
    [
      [0, 0.012, 0.0885],
      [0, -0.01, 0.097 + 0.006 * (f.noseOut - 1)],
      [0, y + 0.004, z - 0.004],
    ],
    [0.0068, 0.0072 * (0.5 + 0.5 * w), 0.0092 * (0.4 + 0.6 * w)],
    { k: 0.012 },
  );
  c.ball([0, y, z - 0.006], [0.0098 * w, 0.0085, 0.0095], { k: 0.008 });
  c.ball([0.0118 * w, y - 0.003, z - 0.0165], [0.0078, 0.0066, 0.0085], { both: true, k: 0.007 });
  c.ball([0.0062 * w, y - 0.0088, z - 0.013], [0.0036, 0.003, 0.005], { both: true, cut: true, k: 0.003 });
}

function eyes(c: Clay, s: Shape) {
  const { f, old, ball: r } = s,
    [x, y, z] = s.eye;
  c.limb(
    [
      [0.007, y + 0.017, 0.0895],
      [x, y + 0.022, 0.0855],
      [x + 0.021, y + 0.013, 0.066],
    ],
    [0.0068 * f.brow, 0.0073 * f.brow, 0.006 * f.brow],
    { both: true, k: 0.016 },
  );
  // The lids are a round over the ball, with a gap cut into it.
  c.ball([x, y, z], [r + 0.0042, r + 0.0042, r + 0.0042], { both: true, k: 0.009 });
  if (old > 0.3) c.ball([x + 0.001, y - 0.0125, z + 0.0085], [0.0105, 0.004, 0.006], { both: true, k: 0.007 });
  if (f.fold > 0.05) {
    // A fold over the upper lid, a little above its edge.
    const at = (t: number): V3 => {
      const [a, b, d] = s.lidEdge(t, 0.002);
      return [a, b + 0.0042 - 0.001 * t * t, d - 0.0012 * t * t];
    };
    c.limb([at(-0.8), at(-0.3), at(0.3), at(0.9)], [0.0006, 0.0011 * f.fold, 0.0011 * f.fold, 0.0006], {
      both: true,
      cut: true,
      k: 0.003,
    });
  }
  c.solid(s.gap, { cut: true, k: 0.0022 });
  c.ball([x, y, z], [r + 0.0004, r + 0.0004, r + 0.0004], { both: true, cut: true, k: 0.0012 });
}

function mouth(c: Clay, s: Shape, lip: number, skin: number) {
  const { f, old, mouthY: y, mouthHalf: w } = s,
    full = f.lips * (1 - 0.3 * old),
    z = 0.093,
    up = 0.0045 * f.smile;
  c.with({ paint: lip });
  c.limb(
    [
      [0, y + 0.0034 * full, z - 0.001],
      [w * 0.55, y + 0.003 * full + up * 0.3, z - 0.004],
      [w * 0.94, y + 0.0004 + up, z - 0.0135],
    ],
    [0.0031 * full, 0.0029 * full, 0.0016],
    { both: true, k: 0.006 },
  );
  c.limb(
    [
      [0, y - 0.0041 * full, z - 0.002],
      [w * 0.5, y - 0.0036 * full + up * 0.3, z - 0.0055],
      [w * 0.9, y - 0.0006 + up, z - 0.0135],
    ],
    [0.0039 * full, 0.0035 * full, 0.0016],
    { both: true, k: 0.006 },
  );
  c.with({ paint: skin });
  // The line between the lips.
  c.limb(
    [
      [0, y, z + 0.004],
      [w * 0.6, y + 0.0003 + up * 0.4, z - 0.002],
      [w * 0.97, y + up, z - 0.012],
    ],
    [0.0012, 0.0012, 0.0009],
    { both: true, cut: true, k: 0.0025 },
  );
  // The dip under the lower lip.
  c.ball([0, y - 0.0165 * f.long, z + 0.003], [0.012, 0.0035, 0.004], { cut: true, k: 0.01 });
  // The fold from the nose past the corner of the mouth: it comes with the years and with a broad smile.
  const deep = 0.9 * old + 0.3 * Math.max(0, f.smile - 0.5);
  if (deep < 0.3) return;
  // A soft groove of one width: only how far it sinks into the face changes.
  const r = 0.0032,
    sunk = 0.0005 + 0.0011 * deep,
    on = (x: number, yy: number): V3 => {
      let d = 0.14;
      while (d > 0.04 && c.at(x, yy, d) > 0) d -= 0.0004;
      return [x, yy, d + r - sunk];
    };
  c.limb([on(0.0175 * f.noseWide, s.noseY - 0.003), on(w * 0.98, (s.noseY + y) / 2), on(w * 1.26, y + 0.004), on(w * 1.26, y - 0.007)], [r, r, r, r], {
    both: true,
    cut: true,
    k: 0.004,
  });
}

function ears(c: Clay, s: Shape) {
  const e = s.f.ears * (1 + 0.1 * s.old),
    x = s.half;
  c.ball([x + 0.003, -0.012, -0.014], [0.0065, 0.03 * e, 0.0175 * e], { both: true, k: 0.008, turn: [0, 0.5, 0.1] });
  c.ball([x + 0.0015, -0.012 - 0.027 * e, -0.008], [0.005, 0.0085, 0.007], { both: true, k: 0.006 });
  c.ball([x + 0.0095, -0.008, -0.0085], [0.005, 0.018 * e, 0.0085 * e], {
    both: true,
    cut: true,
    k: 0.005,
    turn: [0, 0.5, 0.1],
  });
}

/** The whole head in skin. The lips have a paint of their own. */
export function head(c: Clay, s: Shape, skin: number, lip: number) {
  c.with({ paint: skin, coat: 0 });
  skull(c, s);
  lowerFace(c, s);
  nose(c, s);
  eyes(c, s);
  mouth(c, s, lip, skin);
  ears(c, s);
}

/** A value along a line of knots, with soft corners. */
export const along = (knots: readonly (readonly [number, number])[]) => (t: number) => {
  if (t <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++)
    if (t <= knots[i][0]) {
      const [a, va] = knots[i - 1],
        [b, vb] = knots[i],
        u = (t - a) / (b - a);
      return va + (vb - va) * u * u * (3 - 2 * u);
    }
  return knots[knots.length - 1][1];
};

/** Hair in strands: ridges that run along `way`, about `gap` apart. 0 to 1. */
export const strands = (way: V3, gap = 0.006, seed = 0): Solid => {
  const s = 1 / gap;
  return (x, y, z) => {
    const run = x * way[0] + y * way[1] + z * way[2],
      p = (x - 0.92 * run * way[0]) * s,
      q = (y - 0.92 * run * way[1]) * s,
      r = (z - 0.92 * run * way[2]) * s;
    const t = 1 - Math.abs(2 * noise(p + seed, q + 0.6 * noise(p * 0.5, q * 0.5, r * 0.5), r) - 1);
    return t * t * (3 - 2 * t);
  };
};
/** Curls: bumps about `gap` apart. 0 to 1. */
export const curls = (gap = 0.011, seed = 0): Solid => {
  const s = 1 / gap;
  return (x, y, z) => {
    const n = noise(x * s + seed, y * s, z * s),
      m = noise(x * s * 2.1, y * s * 2.1 + seed, z * s * 2.1);
    return Math.min(1, Math.max(0, 1.5 * n + 0.5 * m - 0.5));
  };
};
