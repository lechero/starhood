import type { Layer, Rgb } from '../../life/body';
import { linear } from '../../life/bake';
import { Clay, type Solid, type V3 } from '../../life/clay';
import { folds, noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import type { Finish, Frame } from './bust';
import { along } from './head';
import type { Prop } from './kit';
import type { Look, Outfit } from './look';

// Shoulders, chest and what is worn on them, in the space of the body: the
// same meters as the head, with the pit of the throat near y = -0.19. A
// garment is the body grown by a few millimeters and cut off at a neckline,
// with a collar added. Every part has one paint.

/** Where a ray meets a surface. The ray starts outside. */
export function meet(d: Solid, from: V3, way: V3, far = 0.6): V3 {
  let t = 0;
  for (let i = 0; i < 120 && t < far; i++) {
    const v = d(from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t);
    if (v < 0.0002) break;
    t += v * 0.8;
  }
  return [from[0] + way[0] * t, from[1] + way[1] * t, from[2] + way[2] * t];
}
/** The front of a body at this x and y, `out` meters off it. */
export const frontOf = (d: Solid, x: number, y: number, out = 0): V3 => {
  const p = meet(d, [x, y, 0.4], [0, 0, -1]);
  return [x, y, p[2] + out];
};
/** The top of a body at this x and z. */
export const topOf = (d: Solid, x: number, z: number, out = 0): V3 => {
  const p = meet(d, [x, 0.1, z], [0, -1, 0]);
  return [x, p[1] + out, z];
};
/** Which way a surface faces at a place. */
export function facing(d: Solid, [x, y, z]: V3): V3 {
  const e = 0.002,
    g: V3 = [d(x + e, y, z) - d(x - e, y, z), d(x, y + e, z) - d(x, y - e, z), d(x, y, z + e) - d(x, y, z - e)],
    l = Math.hypot(...g) || 1;
  return [g[0] / l, g[1] / l, g[2] / l];
}

export type Build = { S: number; B: number; n: number };
export const buildOf = (look: Look): Build => ({
  S: 0.166 * look.shoulders,
  B: look.build,
  n: 0.8 + 0.2 * look.build + 0.04 * (look.shoulders - 1),
});

/** The neck alone: what a collar stands round. */
function neck(c: Clay, { n }: Build) {
  c.limb(
    [
      [0, -0.045, -0.03],
      [0, -0.205, -0.042],
    ],
    [0.049 * n, 0.057 * n],
    { k: 0.03 },
  );
}
function torso(c: Clay, b: Build, look: Look) {
  const { S, B } = b,
    full = look.chest ?? 0;
  neck(c, b);
  // From the neck out to the point of the shoulder.
  c.limb(
    [
      [0.03, -0.186, -0.05],
      [S * 0.6, -0.214, -0.044],
      [S, -0.23, -0.03],
    ],
    [0.03, 0.033 * B, 0.036 * B],
    { both: true, k: 0.03 },
  );
  c.ball([S, -0.244, -0.026], [0.046 * B, 0.048 * B, 0.05 * B], { both: true, k: 0.022 });
  c.ball([0, -0.42, -0.025], [S * 0.93, 0.18, 0.088 * B], { k: 0.035 });
  c.ball([0, -0.345, 0.022], [S * 0.76, 0.09, 0.056 * B + 0.012 * full], { k: 0.04 });
  if (full > 0)
    c.ball([S * 0.42, -0.375, 0.062 + 0.01 * B], [0.062 * full + 0.02, 0.06 * full + 0.02, 0.05 * full + 0.012], {
      both: true,
      k: 0.05,
    });
  if (B > 1.08) c.ball([0, -0.52, 0.03], [S * 0.92, 0.14, 0.1 * B * B], { k: 0.05 });
  c.limb(
    [
      [S + 0.004, -0.25, -0.026],
      [S + 0.026, -0.56, -0.03],
    ],
    [0.045 * B, 0.042 * B],
    { both: true, k: 0.012 },
  );
  c.keep((_x, y) => -0.64 - y, 0.01);
}

/** Round the neck: 0 at the front and π at the back. */
const round = (x: number, z: number) => Math.atan2(Math.abs(x), z + 0.04);
/** Where a close collar meets the neck. */
const neckline = along([
  [0, -0.199],
  [1.5, -0.172],
  [3.2, -0.156],
]);

/** One part of a garment, in the space of the body. */
type Part = { clay: Clay; paint: number; k?: number };
type Garment = { name: string; parts: Part[]; finish: Finish; cell?: number; tint?: Layer['tint'] };

function garment(o: Outfit, b: Build, body: Clay, look: Look, shirt: boolean) {
  const parts: Part[] = [],
    props: Prop[] = [],
    trim = o.trim ?? o.paint,
    thick = shirt ? 0.0045 : o.cloth === 'padded' ? 0.014 : o.cloth === 'knit' ? 0.011 : o.cloth === 'leather' ? 0.01 : 0.008,
    { S } = b,
    throat = new Clay();
  neck(throat, b);
  // How deep the collar opens at the front, and how wide.
  const open =
    o.collar === 'open' ? { to: -0.262, slope: 0.36 } : o.collar === 'lapel' ? { to: -0.39, slope: 0.3 } : o.collar === 'high' ? { to: -0.25, slope: 0.3 } : undefined;
  const line = (x: number, z: number) => neckline(round(x, z)) - (o.collar === 'wide' ? 0.014 + 0.05 * step(0.3, 1.4, round(x, z)) * step(3, 1.6, round(x, z)) : 0);
  /** Inside the opening at the front: more than 0. */
  const notch = (x: number, y: number, z: number) =>
    open ? Math.min((y - open.to) * open.slope - Math.abs(x) + 0.004, z + 0.01) : -1;
  const crease =
    o.cloth === 'knit'
      ? (x: number, _y: number, z: number) => 0.0011 * Math.sin(Math.atan2(x, z + 0.03) * 44)
      : o.cloth === 'padded'
        ? (_x: number, y: number) => -0.004 * step(0.006, 0, Math.abs(((y * 22 + 100) % 1) - 0.5) / 22)
        : folds(
            o.cloth === 'leather' ? 0.0025 : 0.0042,
            0.034,
            [
              { at: [S - 0.015, -0.34, 0.045], reach: 0.13, run: [1, -0.5, 0.2] },
              { at: [S * 0.55, -0.24, 0.02], reach: 0.1, run: [0.6, 1, 0], deep: 0.6 },
              { at: [0, -0.5, 0.08], reach: 0.16, run: [1, 0.1, 0], deep: 0.5 },
            ],
            0.2,
          );
  const main = new Clay({ paint: o.paint, coat: 0 });
  main.over(body, thick, { crease });
  // Only round the neck is the cloth cut away: the shoulders keep theirs.
  const hole = (x: number, y: number, z: number) =>
    Math.min(y - line(x, z), 0.07 * b.n + (o.collar === 'wide' ? 0.03 : 0) + 0.3 * (y - line(x, z)) - Math.hypot(x, z + 0.04));
  main.keep((x, y, z) => Math.max(hole(x, y, z), notch(x, y, z)), 0.005);
  parts.push({ clay: main, paint: o.paint });
  const surface: Solid = (x, y, z) => main.at(x, y, z);

  // The collar.
  const band = (from: number, to: number, off: number, gap: number, paint: number, lean = 0) => {
    const c = new Clay({ paint, coat: 0 });
    c.over(throat, off, {});
    // Higher at the back, and it leans away from the neck toward the top.
    c.keep((x, y, z) => {
      const a = round(x, z),
        low = line(x, z) + from,
        high = line(x, z) + to + 0.006 * step(1.2, 3, a);
      return Math.max(low - y, y - high, gap > 0 && z > -0.01 ? gap + (y - low) * lean - Math.abs(x) : -1);
    }, 0.004);
    parts.push({ clay: c, paint, k: 0.003 });
    return c;
  };
  const rib = (r: number, paint: number, up = 0) => {
    const c = new Clay({ paint, coat: 0 });
    c.ring([0, -0.1775 + up, -0.04], [0, 1, 0.364], 0.0605 * b.n + (o.collar === 'wide' ? 0.02 : 0), r, { squash: 1.2 });
    parts.push({ clay: c, paint, k: 0.004 });
  };
  /** A leaf of a collar: flat, from the band out and down to a point. */
  const leaf = (c: Clay, at: V3, tip: V3, wide: number) => {
    const a = frontOf(surface, at[0], at[1], 0.002),
      t = frontOf(surface, tip[0], tip[1], 0.003);
    c.limb(
      [
        [a[0], a[1], Math.max(a[2], at[2])],
        [(a[0] + t[0]) / 2 + wide * 0.3, (a[1] + t[1]) / 2, (Math.max(a[2], at[2]) + t[2]) / 2 + 0.002],
        t,
      ],
      [wide, wide * 0.8, 0.0035],
      { both: true, k: 0.006 },
    );
  };
  if (o.collar === 'crew') rib(0.0062, trim);
  else if (o.collar === 'wide') rib(0.0055, trim, -0.014);
  else if (o.collar === 'stand') band(-0.004, 0.034, thick + 0.001, 0.0035, trim);
  else if (o.collar === 'roll') {
    band(-0.006, 0.07, 0.012, 0, trim);
    const c = new Clay({ paint: trim, coat: 0 });
    c.ring([0, -0.112, -0.036], [0, 1, 0.3], 0.052 * b.n + 0.01, 0.0105, { squash: 1.5 });
    parts.push({ clay: c, paint: trim, k: 0.012 });
  } else if (o.collar === 'high') band(-0.004, 0.052, thick + 0.008, 0.012, trim, 0.55);
  else if (o.collar === 'shirt' || o.collar === 'open') {
    const c = band(-0.004, 0.024, thick + 0.001, o.collar === 'open' ? 0.014 : 0.003, trim, o.collar === 'open' ? 0.5 : 0);
    const leaves = new Clay({ paint: trim, coat: 0 });
    leaf(leaves, [0.014, -0.186, 0.024], o.collar === 'open' ? [0.062, -0.238, 0] : [0.05, -0.243, 0], 0.0125);
    leaves.keep((x, y, z) => surface(x, y, z) - 0.0052, 0.002);
    parts.push({ clay: leaves, paint: trim, k: 0.004 });
    void c;
  } else if (o.collar === 'lapel') {
    const c = new Clay({ paint: trim, coat: 0 });
    // The collar lies round the back of the neck, and the lapels run down the edge of the opening.
    leaf(c, [0.05, -0.178, -0.01], [0.074, -0.262, 0], 0.016);
    const edge = (y: number): V3 => frontOf(surface, Math.max(0.01, (y - (open?.to ?? -0.39)) * 0.3 + 0.022), y, 0.003);
    c.limb([edge(-0.25), edge(-0.3), edge(-0.36)], [0.019, 0.015, 0.007], { both: true, k: 0.006 });
    c.keep((x, y, z) => surface(x, y, z) - 0.0052, 0.002);
    parts.push({ clay: c, paint: trim, k: 0.004 });
    const back = new Clay({ paint: trim, coat: 0 });
    back.over(throat, thick + 0.004, {});
    back.keep((x, y, z) => Math.max(line(x, z) - 0.006 - y, y - line(x, z) - 0.03, z - 0.005), 0.006);
    parts.push({ clay: back, paint: trim, k: 0.004 });
  }

  if (o.piping) {
    const path: V3[] = [];
    for (let y = -0.214; y > -0.62; y -= 0.03) path.push(frontOf(surface, 0, y, 0.0006));
    props.push({ on: 'body', kind: 'tube', path, r: 0.0034, paint: trim, finish: 'cloth' });
  }
  if (o.boards !== undefined) {
    const c = new Clay({ paint: o.boards, coat: 0 });
    for (const side of [1, -1]) {
      const at = topOf(surface, side * S * 0.7, -0.036, -0.0005),
        far = topOf(surface, side * S * 0.98, -0.034),
        slope = Math.atan2(far[1] - at[1], far[0] - at[0]);
      c.box([side * S * 0.72, at[1] + (far[1] - at[1]) * 0.08, -0.036], [0.034, 0.0045, 0.021], 0.003, { turn: [0, 0, slope] });
    }
    parts.push({ clay: c, paint: o.boards, k: 0.002 });
  }
  if (o.pocket) {
    const c = new Clay({ paint: o.paint, coat: 0 }),
      at = frontOf(surface, 0.088, -0.335, -0.0025),
      n = facing(surface, frontOf(surface, 0.088, -0.335));
    c.box(at, [0.03, 0.011, 0.005], 0.003, { turn: [-Math.asin(n[1]), Math.asin(n[0]), 0] });
    parts.push({ clay: c, paint: o.paint, k: 0.002 });
  }
  if (o.patch !== undefined) {
    const c = new Clay({ paint: o.patch, coat: 0 }),
      at = frontOf(surface, -0.086, -0.318, -0.003),
      n = facing(surface, frontOf(surface, -0.086, -0.318));
    c.box(at, [0.019, 0.019, 0.005], 0.006, { turn: [-Math.asin(n[1]), Math.asin(n[0]), 0] });
    parts.push({ clay: c, paint: o.patch, k: 0.0015 });
  }
  if (o.buttons) {
    const xs = o.buttons.rows === 2 ? [0.034, -0.034] : [0.006];
    for (const x of xs)
      for (const y of [-0.285, -0.345, -0.405, -0.465]) {
        const at = frontOf(surface, x, y, 0.0005),
          n = facing(surface, at);
        props.push({ on: 'body', kind: 'ball', at, radii: [0.0062, 0.0062, 0.0028], turn: [-Math.asin(n[1]), Math.asin(n[0]), 0], paint: o.buttons.paint, finish: 'plastic' });
      }
  }
  const yoke = o.yoke === undefined ? undefined : linear(o.yoke);
  return { parts, props, surface, yoke, look };
}

export function dress(look: Look, frame: Frame) {
  const b = buildOf(look),
    body = new Clay({ paint: look.skin, coat: 0 });
  torso(body, b, look);
  const o = look.outfit,
    made: Garment[] = [],
    props: Prop[] = [];
  let outer: Solid = (x, y, z) => body.at(x, y, z);
  const wear = (name: string, g: ReturnType<typeof garment>, finish: Finish) => {
    const { yoke } = g;
    made.push({
      name,
      parts: g.parts,
      finish,
      tint: yoke
        ? (p, _n, color) => {
            const [x, y] = frame.toBody(p[0], p[1], p[2]);
            return { color: mixed(color, yoke, step(-0.292, -0.286, y + 0.1 * Math.abs(x))) as Rgb };
          }
        : undefined,
    });
    props.push(...g.props);
    const under = outer;
    outer = (x, y, z) => Math.min(under(x, y, z), ...g.parts.map((part) => part.clay.at(x, y, z)));
  };
  if (o.shirt !== undefined && (o.collar === 'open' || o.collar === 'lapel' || o.collar === 'high'))
    wear('shirt', garment({ collar: o.collar === 'lapel' ? 'shirt' : 'crew', paint: o.shirt }, b, body, look, true), 'cloth');
  wear('cloth', garment(o, b, body, look, false), o.cloth === 'knit' ? 'knit' : o.cloth === 'leather' ? 'leather' : 'cloth');

  const over = look.over;
  if (over) {
    const { S } = b,
      base = outer,
      whole = new Clay();
    whole.solid(base, {});
    const c = new Clay({ paint: over.paint, coat: 0 }),
      parts: Part[] = [{ clay: c, paint: over.paint }];
    if (over.kind === 'apron') {
      c.over(whole, 0.006, {});
      c.keep((x, y, z) => Math.max(Math.abs(x) - 0.1 - 0.06 * step(-0.3, -0.5, y), y + 0.268, -0.005 - z), 0.006);
      // The strap goes up over the shoulders and round the back of the neck.
      const strap = new Clay({ paint: over.strap ?? over.paint, coat: 0 });
      strap.over(whole, 0.0055, {});
      strap.keep((x, y, z) => {
        const ax = Math.abs(x),
          // A line from the corner of the bib to the side of the neck, and on round the back.
          t = Math.min(1, Math.max(0, (y + 0.275) / 0.105)),
          lane = z > -0.04 ? Math.abs(ax - (0.092 - 0.035 * t)) - 0.0085 : Math.abs(Math.hypot(x, z + 0.04) - 0.064 * b.n) - 0.01;
        return Math.max(lane, -0.275 - y);
      }, 0.003);
      parts.push({ clay: strap, paint: over.strap ?? over.paint, k: 0.003 });
    } else if (over.kind === 'vest') {
      const seams = over.padded ? (_x: number, y: number) => -0.0035 * step(0.005, 0, Math.abs(((y * 20 + 100) % 1) - 0.5) / 20) : undefined;
      c.over(whole, over.padded ? 0.013 : 0.0065, { crease: seams });
      c.keep((x, y, z) => {
        const ax = Math.abs(x),
          neckHole = 0.092 - Math.hypot(x, (y + 0.15) * 0.8, z + 0.02),
          vee = Math.min((y + 0.4) * 0.34 - ax + 0.004, z);
        // It ends where the arm begins, and is a strap over the shoulder.
        return Math.max(neckHole, vee, ax - (S - 0.012 - 0.03 * step(-0.32, -0.22, y)));
      }, 0.006);
      if (over.trim !== undefined) {
        // An edge of another colour round the opening.
        for (const side of [1, -1]) {
          const path: V3[] = [];
          for (let y = -0.215; y > -0.41; y -= 0.03) path.push(frontOf((x, yy, z) => c.at(x, yy, z), side * Math.max(0.006, (y + 0.4) * 0.34 + 0.008), y, 0.0008));
          props.push({ on: 'body', kind: 'tube', path, r: 0.0026, paint: over.trim, finish: 'cloth' });
        }
      }
    } else {
      // A strap from the left shoulder down across the chest.
      c.over(whole, 0.006, {});
      c.keep((x, y) => Math.abs((x - 0.105) * 0.827 - (y + 0.2) * 0.563) - 0.024, 0.004);
    }
    const bright = over.kind === 'vest' && over.bright !== undefined ? linear(over.bright) : undefined;
    made.push({
      name: 'over',
      parts,
      finish: 'cloth',
      tint: bright
        ? (p, _n, color) => {
            const [, y] = frame.toBody(p[0], p[1], p[2]);
            return { color: mixed(color, bright, step(0.012, 0.009, Math.abs(y + 0.36))) as Rgb };
          }
        : undefined,
    });
    const under = outer;
    outer = (x, y, z) => Math.min(under(x, y, z), ...parts.map((part) => part.clay.at(x, y, z)));
  }

  const layers: Layer[] = made.map((g) => ({
    name: g.name,
    surface: 'cloth',
    cell: g.cell ?? 0.0042,
    // Fine round the neck, where the collar is.
    fine: [{ lo: [-0.13, -0.3, -0.14], hi: [0.13, -0.09, 0.12], cell: 0.0026 }],
    sculpt(c) {
      for (const part of g.parts) c.solid(frame.under(part.clay), { paint: part.paint, k: part.k ?? 0.004, coat: 0 });
    },
    tint: g.tint,
  }));
  return {
    torso: body,
    outer,
    build: b,
    layers,
    finish: Object.fromEntries(made.map((g) => [g.name, g.finish])) as Record<string, Finish>,
    props,
  };
}
