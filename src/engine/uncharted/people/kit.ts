import type { Layer, Rgb } from '../../life/body';
import { linear } from '../../life/bake';
import { Clay, type Solid, type V3 } from '../../life/clay';
import { noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import type { Finish, Frame } from './bust';
import { buildOf, facing, frontOf, meet, topOf } from './dress';
import { along, type Shape } from './head';
import type { Look } from './look';

// The one thing somebody wears or carries. Soft things are clay like the
// clothes. Thin and hard things (a wire, a rim, a pen) are plain shapes that
// the stage builds, because the net of the clay cannot hold them.

export type PropFinish = 'plastic' | 'metal' | 'rubber' | 'cloth' | 'glass' | 'glow';
type Base = {
  /** Whether it moves with the head or with the body. */
  on: 'head' | 'body';
  paint: number;
  finish: PropFinish;
  /** How much shows through, 0 to 1. */
  clear?: number;
};
export type Prop = Base &
  (
    | { kind: 'tube'; path: V3[]; r: number; closed?: boolean }
    | { kind: 'rod'; from: V3; to: V3; r: number; r2?: number }
    | { kind: 'ball'; at: V3; radii: V3; turn?: V3 }
    | { kind: 'box'; at: V3; half: V3; turn?: V3; round?: number }
    | { kind: 'ring'; at: V3; axis: V3; R: number; r: number; squash?: number }
    | { kind: 'disc'; at: V3; axis: V3; r: number; squash?: number }
    | { kind: 'visor'; at: V3; r0: number; r1: number; arc: number; tilt: number; wide: number }
  );

export type KitRoom = {
  frame: Frame;
  bone: Clay;
  jaw: Clay;
  torso: Clay;
  /** The outside of the clothes, in the space of the body. */
  cloth: Solid;
  /** The outside of the head, in its own space. */
  face: Solid;
};

/** A shape that has not been told yet what it moves with. */
type Without<T> = T extends unknown ? Omit<T, 'on'> : never;
type Loose = Without<Prop>;
/** A part of something soft, in the space of the head or of the body. */
type Soft = { clay: Clay; paint: number; on: 'head' | 'body'; k?: number };

const DARK = 0x23262c,
  STEEL = 0xb9bec6,
  GOLD = 0xd2aa55;
/** Where a band lies round the head: low at the nape and high on the forehead. */
export const bandLine = (z: number) => 0.064 + 0.42 * (z - 0.085);

export function kitOf(look: Look, s: Shape, room: KitRoom) {
  const { frame, bone, jaw, cloth } = room,
    props: Prop[] = [],
    hat: Soft[] = [],
    wear: Soft[] = [],
    has = (kit: (typeof look.kit)[number]) => look.kit.includes(kit),
    own = look.kitPaint,
    b = buildOf(look),
    half = s.half,
    [ex, ey] = s.eye,
    /** The side of the head, and of the body, that is turned to whoever looks: 1 is its own left. */
    near = (look.turn ?? 0) + (look.head?.[0] ?? 0) > 0 ? -1 : 1,
    shoulder = (look.turn ?? 0) > 0 ? -1 : 1,
    skull: Solid = (x, y, z) => bone.at(x, y, z);
  let hatFinish: Finish = 'cloth',
    hatTint: Layer['tint'],
    wearTint: Layer['tint'];
  const head = (p: Loose) => props.push({ ...p, on: 'head' } as Prop);
  const body = (p: Loose) => props.push({ ...p, on: 'body' } as Prop);
  /** On the front of the clothes. */
  const on = (x: number, y: number, out = 0) => frontOf(cloth, x, y, out);
  /** How a flat thing must be turned to lie on the clothes there. */
  const flat = (x: number, y: number): V3 => {
    const n = facing(cloth, on(x, y));
    return [-Math.asin(Math.max(-1, Math.min(1, n[1]))), Math.asin(Math.max(-1, Math.min(1, n[0]))), 0];
  };
  /** A line round the head at a height that may lean, `out` meters off the skull. */
  const girth = (level: (z: number) => number, out: number, n = 30): V3[] => {
    const path: V3[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 2 * Math.PI,
        [dx, dz] = [Math.sin(a), Math.cos(a)];
      let p: V3 = [dx * 0.09, 0, dz * 0.09];
      for (let pass = 0; pass < 3; pass++) p = meet(skull, [dx * 0.25, level(p[2]), dz * 0.25 - 0.008], [-dx, 0, -dz]);
      path.push([p[0] + dx * out, p[1], p[2] + dz * out]);
    }
    return path;
  };
  /** A cap: the skull grown, and kept above an edge. */
  const shell = (grow: number, edge: (x: number, y: number, z: number) => number, paint: number, crease?: Solid, top?: (x: number, y: number, z: number) => number) => {
    const c = new Clay({ paint, coat: 0 });
    c.over(bone, grow, { crease });
    c.keep((x, y, z) => Math.max(edge(x, y, z) - y, top ? y - top(x, y, z) : -1), 0.005);
    return c;
  };
  const round = (x: number, z: number) => Math.atan2(Math.abs(x), z);
  const ribs: Solid = (x, _y, z) => {
    const a = Math.atan2(x, z + 0.008) * 9;
    return 0.0013 * (1 - Math.abs(2 * (a - Math.floor(a)) - 1));
  };

  // ── On the head ──────────────────────────────────────────────────────
  if (has('headset')) {
    const R = half + 0.0175,
      path: V3[] = [];
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI;
      path.push([Math.cos(a) * R, -0.008 + Math.sin(a) * 0.137, -0.014]);
    }
    head({ kind: 'tube', path, r: 0.0042, paint: DARK, finish: 'plastic' });
    for (const side of [1, -1]) head({ kind: 'ball', at: [side * (R - 0.003), -0.012, -0.014], radii: [0.0115, 0.026, 0.023], paint: DARK, finish: 'plastic' });
    head({ kind: 'ball', at: [near * (R + 0.007), -0.012, -0.014], radii: [0.004, 0.015, 0.013], paint: GOLD, finish: 'metal' });
    head({
      kind: 'tube',
      path: [
        [near * R, -0.03, -0.004],
        [near * 0.076, -0.056, 0.05],
        [near * 0.05, -0.071, 0.088],
        [near * 0.028, -0.0745, 0.104],
      ],
      r: 0.0021,
      paint: DARK,
      finish: 'plastic',
    });
    head({ kind: 'ball', at: [near * 0.025, -0.075, 0.1055], radii: [0.0075, 0.0056, 0.0056], paint: 0x15171b, finish: 'rubber' });
  }
  const specs = (R: number, squash: number, down: number, out: number, rim: number, glass: number, clear: number) => {
    const y = ey - down,
      z = s.eye[2] + s.ball + 0.0042 + 0.0115 + out;
    for (const side of [1, -1]) {
      head({ kind: 'ring', at: [side * ex * 1.03, y, z], axis: [0, 0, 1], R, r: 0.0014, squash, paint: rim, finish: 'metal' });
      head({ kind: 'disc', at: [side * ex * 1.03, y, z], axis: [0, 0, 1], r: R, squash, paint: glass, finish: 'glass', clear });
      head({ kind: 'rod', from: [side * (ex * 1.03 + R * 0.97), y + 0.002, z], to: [side * (half + 0.003), y + 0.006 + down, -0.012], r: 0.0011, paint: rim, finish: 'metal' });
    }
    head({
      kind: 'tube',
      path: [
        [-(ex * 1.03 - R * 0.95), y + 0.003 * squash, z],
        [0, y + 0.0065 * squash, z + 0.003],
        [ex * 1.03 - R * 0.95, y + 0.003 * squash, z],
      ],
      r: 0.0013,
      paint: rim,
      finish: 'metal',
    });
  };
  if (has('glasses')) specs(0.0195, 0.76, 0.001, 0, 0x2a2a30, 0xd6ecff, 0.84);
  if (has('round-glasses')) specs(0.0188, 1, 0.0015, 0, 0x9c7a3c, 0xd6ecff, 0.84);
  if (has('half-glasses')) {
    specs(0.0158, 0.6, 0.0125, 0.007, GOLD, 0xd6ecff, 0.8);
    // A cord from the ends of the temples, round the back of the neck.
    for (const side of [1, -1])
      head({
        kind: 'tube',
        path: [
          [side * (half + 0.003), ey - 0.002, -0.012],
          [side * (half + 0.006), -0.05, -0.03],
          [side * 0.05, -0.105, -0.07],
        ],
        r: 0.0011,
        paint: 0x2a2420,
        finish: 'rubber',
      });
  }
  if (has('shades-up')) {
    // Pushed up: they lie on the hair over the forehead.
    const axis: V3 = [0, 0.64, 0.77],
      lie = meet(skull, [0.031, 0.64 * 0.3 + 0.01, 0.77 * 0.3], [0, -0.64, -0.77]),
      y = lie[1] + 0.64 * 0.0165,
      z = lie[2] + 0.77 * 0.0165;
    for (const side of [1, -1]) {
      head({ kind: 'ring', at: [side * 0.031, y, z], axis, R: 0.02, r: 0.0019, squash: 0.8, paint: DARK, finish: 'plastic' });
      head({ kind: 'disc', at: [side * 0.031, y, z], axis, r: 0.02, squash: 0.8, paint: 0x2b2118, finish: 'glass', clear: 0.12 });
      head({ kind: 'rod', from: [side * 0.051, y - 0.002, z - 0.004], to: [side * (half + 0.004), 0.03, -0.028], r: 0.0015, paint: DARK, finish: 'plastic' });
    }
    head({ kind: 'rod', from: [-0.013, y + 0.002, z + 0.002], to: [0.013, y + 0.002, z + 0.002], r: 0.0017, paint: DARK, finish: 'plastic' });
  }
  if (has('eyeshade')) {
    head({ kind: 'tube', path: girth((z) => 0.05 + 0.12 * (z - 0.085), 0.0115), r: 0.0042, closed: true, paint: DARK, finish: 'plastic' });
    head({ kind: 'visor', at: [0, 0.047, -0.008], r0: 0.1, r1: 0.142, arc: 2.1, tilt: 0.5, wide: (half + 0.011) / 0.1, paint: 0x2f9a62, finish: 'glass', clear: 0.3 });
  }
  if (has('goggles-up')) {
    const z = frontOf(skull, 0.031, 0.068)[2] + 0.009;
    head({ kind: 'tube', path: girth((at) => 0.068 + 0.3 * (at - 0.085), 0.0125), r: 0.0052, closed: true, paint: own ?? 0x3a3f4a, finish: 'rubber' });
    for (const side of [1, -1]) {
      head({ kind: 'rod', from: [side * 0.031, 0.066, z - 0.004], to: [side * 0.031, 0.071, z + 0.013], r: 0.0205, r2: 0.019, paint: DARK, finish: 'rubber' });
      head({ kind: 'disc', at: [side * 0.031, 0.0712, z + 0.0134], axis: [0, 0.28, 0.96], r: 0.0165, paint: 0xffb44a, finish: 'glass', clear: 0.3 });
    }
    head({ kind: 'box', at: [0, 0.068, z + 0.004], half: [0.012, 0.006, 0.005], paint: DARK, finish: 'rubber' });
  }
  if (has('headlamp')) {
    const z = frontOf(skull, 0, 0.074)[2];
    head({ kind: 'tube', path: girth((at) => 0.074 + 0.24 * (at - 0.085), 0.0115), r: 0.005, closed: true, paint: own ?? 0xd9482b, finish: 'cloth' });
    head({ kind: 'box', at: [0, 0.074, z + 0.019], half: [0.018, 0.0135, 0.0105], round: 0.004, turn: [-0.3, 0, 0], paint: DARK, finish: 'plastic' });
    head({ kind: 'disc', at: [0, 0.0772, z + 0.0298], axis: [0, 0.3, 0.95], r: 0.0098, paint: 0xfff1b8, finish: 'glow' });
  }
  const knitted = has('watch-cap') || has('knit-cap');
  if (knitted) {
    const paint = own ?? 0x262a33,
      edge = (_x: number, _y: number, z: number) => 0.014 + 0.46 * z,
      crown = shell(0.0118, edge, paint, ribs);
    if (has('knit-cap')) crown.ball([0, 0.112, -0.026], [0.058, 0.034, 0.062], { k: 0.024 });
    hat.push({ clay: crown, paint, on: 'head' });
    hat.push({ clay: shell(0.0168, edge, paint, ribs, (x, y, z) => edge(x, y, z) + 0.03), paint, on: 'head', k: 0.006 });
    hatFinish = 'knit';
  }
  if (has('peaked-cap')) {
    const paint = own ?? 0x1d2430,
      edge = (_x: number, _y: number, z: number) => 0.031 + 0.21 * z,
      crown = shell(0.012, edge, paint);
    crown.ball([0, 0.11, -0.006], [half + 0.012, 0.025, 0.094], { k: 0.014 });
    hat.push({ clay: crown, paint, on: 'head' });
    hat.push({ clay: shell(0.0138, edge, look.outfit.trim ?? GOLD, undefined, (x, y, z) => edge(x, y, z) + 0.022), paint: look.outfit.trim ?? GOLD, on: 'head', k: 0.003 });
    const bill = new Clay({ paint: 0x14161a, coat: 0 });
    bill.ball([0, 0.046, 0.097], [0.063, 0.0068, 0.043], { turn: [0.24, 0, 0] });
    hat.push({ clay: bill, paint: 0x14161a, on: 'head', k: 0.003 });
    head({ kind: 'ball', at: frontOf(skull, 0, 0.078, 0.0135), radii: [0.0085, 0.0095, 0.003], paint: GOLD, finish: 'metal' });
  }
  if (has('flat-cap')) {
    const paint = own ?? 0x5a5648,
      edge = (_x: number, _y: number, z: number) => 0.038 + 0.3 * z,
      crown = shell(0.0115, edge, paint);
    crown.ball([0, 0.094, 0.014], [half + 0.015, 0.033, 0.104], { k: 0.012 });
    crown.ball([0, 0.057, 0.1], [0.058, 0.0075, 0.03], { turn: [0.3, 0, 0], k: 0.008 });
    crown.keep((x, y, z) => edge(x, y, z) - 0.004 - y, 0.004);
    hat.push({ clay: crown, paint, on: 'head' });
  }
  if (has('cook-cap')) {
    const paint = own ?? 0xf2efe8,
      edge = (_x: number, _y: number, z: number) => 0.05 + 0.13 * z,
      crown = shell(0.0112, edge, paint);
    crown.ball([0, 0.106, -0.01], [half + 0.002, 0.021, 0.086], { k: 0.012 });
    hat.push({ clay: crown, paint, on: 'head' });
    hat.push({ clay: shell(0.013, edge, paint, undefined, (x, y, z) => edge(x, y, z) + 0.02), paint, on: 'head', k: 0.003 });
  }
  if (has('flight-cap')) {
    const paint = 0x6b4a30,
      line = along([
        [0, 0.058],
        [0.7, 0.05],
        [1.12, 0.012],
        [1.38, -0.05],
        [3.2, -0.058],
      ]),
      crown = shell(0.0112, (x, _y, z) => line(round(x, z)), paint);
    // A seam over the crown, and a strap that hangs from each flap.
    crown.limb(
      [
        [0, 0.068, 0.092],
        [0, 0.123, 0.02],
        [0, 0.118, -0.06],
        [0, 0.05, -0.115],
      ],
      [0.004, 0.004, 0.004, 0.004],
      { k: 0.003 },
    );
    hat.push({ clay: crown, paint, on: 'head' });
    for (const side of [1, -1])
      head({
        kind: 'tube',
        path: [
          [side * (half + 0.008), -0.046, 0.004],
          [side * (half + 0.006), -0.075, 0.012],
          [side * (half - 0.004), -0.105, 0.02],
        ],
        r: 0.0032,
        paint,
        finish: 'rubber',
      });
    hatFinish = 'leather';
  }
  if (has('bandana')) {
    const paint = own ?? 0xb4302a,
      c = shell(0.0128, (_x, _y, z) => bandLine(z) - 0.0135, paint, undefined, (_x, _y, z) => bandLine(z) + 0.0135);
    // The knot, behind the ear, with two ends.
    c.ball([near * 0.058, bandLine(-0.085), -0.092], [0.015, 0.013, 0.015], { k: 0.006 });
    c.limb(
      [
        [near * 0.06, bandLine(-0.085) - 0.004, -0.098],
        [near * 0.074, bandLine(-0.085) - 0.04, -0.104],
      ],
      [0.009, 0.004],
      { k: 0.005 },
    );
    c.limb(
      [
        [near * 0.056, bandLine(-0.085) - 0.004, -0.1],
        [near * 0.05, bandLine(-0.085) - 0.046, -0.112],
      ],
      [0.009, 0.004],
      { k: 0.005 },
    );
    hat.push({ clay: c, paint, on: 'head' });
  }
  if (has('head-wrap')) {
    const paint = own ?? 0xd9772b,
      folds: Solid = (x, y, z) => {
        const a = (y * 1.2 + x * 0.6 + z * 0.3) * 42 + noise(x * 30, y * 30, z * 30);
        return 0.0022 * (1 - Math.abs(2 * (a - Math.floor(a)) - 1));
      },
      c = shell(0.0125, (_x, _y, z) => bandLine(z) - 0.015, paint, folds);
    c.ball([0, 0.098, -0.022], [half + 0.006, 0.05, 0.088], { k: 0.022 });
    c.ball([-near * 0.012, 0.118, 0.04], [0.036, 0.026, 0.028], { k: 0.012, turn: [0, 0, 0.4 * near] });
    c.keep((_x, y, z) => bandLine(z) - 0.019 - y, 0.005);
    hat.push({ clay: c, paint, on: 'head' });
    const other = linear(blend(paint, 0x3a1f4a, 0.75));
    hatTint = ([x, y, z], _n, color) => {
      const a = (y * 0.9 - x * 0.7 + z * 0.4) * 30;
      return { color: mixed(color, other, step(0.36, 0.42, Math.abs(a - Math.floor(a) - 0.5))) as Rgb };
    };
  }
  if (has('headscarf')) {
    const paint = own ?? 0xbfe3df,
      c = new Clay({ paint, coat: 0 });
    c.over(bone, 0.0145, {});
    c.over(jaw, 0.0095, { k: 0.014 });
    c.ball([0, -0.118, 0.012], [0.054, 0.036, 0.058], { k: 0.02 });
    c.ball([0, 0.07, -0.05], [half + 0.006, 0.066, 0.075], { k: 0.03 });
    // Open at the face: an oval from the brow to under the chin.
    c.keep((x, y, z) => Math.min((1 - Math.hypot(x / (0.066 * s.f.wide), (y + 0.027) / 0.094)) * 0.066, z - 0.018), 0.006);
    wear.push({ clay: c, paint, on: 'head', k: 0.008 });
    // It lies on the shoulders and is tucked into the collar at the front.
    const drape = new Clay({ paint, coat: 0 });
    drape.over(room.torso, 0.0135, {});
    drape.keep((x, y, z) => Math.max(-0.245 + 0.25 * Math.abs(x) + 0.02 * step(0, 0.08, z) - y, Math.hypot(x, z + 0.04) - 0.118 + 0.3 * (y + 0.2)), 0.008);
    // The end that was wound last lies across the throat to the far shoulder.
    drape.limb([[shoulder * 0.062, -0.14, 0.03], [0, -0.196, 0.062], [-shoulder * 0.07, -0.215, 0.03], [-shoulder * 0.085, -0.2, -0.03]], [0.014, 0.017, 0.016, 0.012], { k: 0.01 });
    wear.push({ clay: drape, paint, on: 'body', k: 0.012 });
  }

  // ── Round the neck and on the shoulders ──────────────────────────────
  const neckRing = (R: number, up: number) => (a: number): V3 => [Math.sin(a) * R, -0.196 + up + 0.04 * (1 - Math.cos(a)) * 0.5, -0.04 + Math.cos(a) * R];
  if (has('ear-defenders')) {
    const at = neckRing(0.07 * b.n + 0.013, 0.012),
      path: V3[] = [],
      paint = own ?? 0xe9a21f;
    for (let a = 0.85; a <= 2 * Math.PI - 0.84; a += 0.2) path.push(at(a));
    body({ kind: 'tube', path, r: 0.0055, paint: DARK, finish: 'plastic' });
    for (const side of [1, -1]) {
      const p = on(side * 0.074, -0.228, 0.014);
      body({ kind: 'ball', at: p, radii: [0.024, 0.041, 0.03], turn: [0.25, side * 0.7, side * -0.25], paint, finish: 'plastic' });
      body({ kind: 'ball', at: [p[0] - side * 0.011, p[1], p[2] - 0.006], radii: [0.022, 0.044, 0.033], turn: [0.25, side * 0.7, side * -0.25], paint: DARK, finish: 'rubber' });
    }
  }
  if (has('respirator')) {
    const paint = own ?? 0xd9d4c6,
      p = on(0, -0.262, 0.02);
    body({ kind: 'ball', at: p, radii: [0.04, 0.034, 0.027], paint: 0x3a3d44, finish: 'rubber' });
    body({ kind: 'ball', at: [p[0], p[1] - 0.004, p[2] + 0.02], radii: [0.016, 0.014, 0.01], paint: DARK, finish: 'plastic' });
    for (const side of [1, -1]) {
      body({ kind: 'rod', from: [side * 0.036, p[1] - 0.004, p[2] + 0.002], to: [side * 0.05, p[1] - 0.006, p[2] + 0.02], r: 0.0225, paint, finish: 'plastic' });
      body({ kind: 'disc', at: [side * 0.0504, p[1] - 0.006, p[2] + 0.0206], axis: [side * 0.6, -0.08, 0.8], r: 0.015, paint: 0x8a8f98, finish: 'plastic' });
      body({
        kind: 'tube',
        path: [[side * 0.028, p[1] + 0.022, p[2] + 0.004], on(side * 0.047, -0.214, 0.003), topOf(cloth, side * 0.066, -0.036, 0.003), [side * 0.05, -0.168, -0.094], [0, -0.16, -0.108 * b.n]],
        r: 0.0034,
        paint: DARK,
        finish: 'rubber',
      });
    }
  }
  if (has('neck-ring')) {
    const axis: V3 = [0, 1, 0.34];
    body({ kind: 'ring', at: [0, -0.186, -0.037], axis, R: 0.071 * b.n + 0.008, r: 0.0118, paint: STEEL, finish: 'metal' });
    body({ kind: 'ring', at: [0, -0.172, -0.038], axis, R: 0.064 * b.n + 0.004, r: 0.0085, paint: DARK, finish: 'rubber' });
    for (const side of [1, -1]) body({ kind: 'box', at: [side * 0.05, -0.207, 0.022], half: [0.008, 0.006, 0.007], turn: [0.3, side * 0.6, 0], paint: 0xd0782a, finish: 'plastic' });
  }
  if (has('scarf')) {
    const paint = own ?? 0x8b2f2a,
      c = new Clay({ paint, coat: 0 });
    c.ring([0, -0.172, -0.038], [0, 1, 0.3], 0.06 * b.n + 0.014, 0.0195, { squash: 1.25 });
    c.ring([0, -0.142, -0.034], [0, 1, 0.24], 0.056 * b.n + 0.01, 0.0165, { squash: 1.2, k: 0.01 });
    c.ball([shoulder * 0.02, -0.203, 0.034], [0.027, 0.02, 0.02], { k: 0.012 });
    c.box(on(shoulder * 0.034, -0.262, 0.004), [0.027, 0.04, 0.008], 0.007, { k: 0.01, turn: [0.12, 0, shoulder * 0.16] });
    wear.push({ clay: c, paint, on: 'body' });
  }
  if (has('neckerchief')) {
    const paint = own ?? 0xc0392b,
      c = new Clay({ paint, coat: 0 }),
      knot = on(0, -0.207, 0.006);
    c.ring([0, -0.176, -0.038], [0, 1, 0.32], 0.058 * b.n + 0.007, 0.0105, { squash: 1.5 });
    c.ball(knot, [0.012, 0.01, 0.009], { k: 0.006 });
    c.box(on(0, -0.229, 0.004), [0.012, 0.015, 0.005], 0.004, { k: 0.006 });
    wear.push({ clay: c, paint, on: 'body' });
  }
  if (has('towel')) {
    const paint = own ?? 0xf3efe6,
      c = new Clay({ paint, coat: 0 }),
      whole = new Clay();
    whole.solid(cloth, {});
    c.over(whole, 0.0095, {});
    c.keep((x, y, z) => Math.max(Math.abs(x - shoulder * 0.104) - 0.039, (z > -0.03 ? -0.365 : -0.3) - y), 0.006);
    wear.push({ clay: c, paint, on: 'body' });
    const stripe = linear(look.over?.paint ?? 0x27467c);
    wearTint = (p, _n, color) => {
      const [, y, z] = frame.toBody(p[0], p[1], p[2]);
      return { color: mixed(color, stripe, z > -0.03 ? Math.max(step(0.004, 0.0025, Math.abs(y + 0.338)), step(0.0025, 0.0015, Math.abs(y + 0.325))) : 0) as Rgb };
    };
  }
  /** A cord from the back of the neck down to the chest, and where it ends. */
  const cord = (to: number, r: number, paint: number, finish: PropFinish, spread = 0) => {
    // Many places close together, so that it lies on the cloth all the way down.
    const side = (x: number): V3[] => {
      const path: V3[] = [[x * 0.02, -0.158, -0.105 * b.n], [x * 0.05, -0.165, -0.085], topOf(cloth, x * 0.068, -0.03, r + 0.0006)];
      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        path.push(on(x * (0.058 + (spread - 0.058) * u ** 0.8), -0.208 + (to + 0.208) * u, r + 0.0006));
      }
      return path;
    };
    if (spread) for (const x of [1, -1]) body({ kind: 'tube', path: side(x), r, paint, finish });
    else body({ kind: 'tube', path: [...side(1), ...side(-1).reverse().slice(1)], r, paint, finish });
    return on(0, to, 0);
  };
  if (has('lanyard')) {
    const end = cord(-0.352, 0.0026, own ?? 0x2f6fb5, 'cloth'),
      turn = flat(0, -0.385);
    body({ kind: 'box', at: [0, end[1] - 0.031, on(0, -0.383, 0.0035)[2]], half: [0.021, 0.0285, 0.0022], round: 0.002, turn, paint: 0xf1f1ec, finish: 'plastic' });
    body({ kind: 'box', at: [0, end[1] - 0.012, on(0, -0.364, 0.0042)[2]], half: [0.021, 0.0065, 0.0024], round: 0.002, turn, paint: own ?? 0x2f6fb5, finish: 'plastic' });
    body({ kind: 'box', at: [-0.007, end[1] - 0.036, on(0, -0.388, 0.0044)[2]], half: [0.009, 0.011, 0.0022], round: 0.001, turn, paint: 0x6c7a89, finish: 'plastic' });
  }
  if (has('key')) {
    const end = cord(-0.3, 0.0018, 0x2a2420, 'rubber'),
      z = on(0, -0.325, 0.003)[2];
    body({ kind: 'ring', at: [0, end[1] - 0.009, z], axis: [0, 0, 1], R: 0.0085, r: 0.002, paint: GOLD, finish: 'metal' });
    body({ kind: 'box', at: [0, end[1] - 0.034, z], half: [0.0024, 0.017, 0.0016], paint: GOLD, finish: 'metal' });
    body({ kind: 'box', at: [0.0045, end[1] - 0.044, z], half: [0.0035, 0.0045, 0.0014], round: 0.0005, paint: GOLD, finish: 'metal' });
  }
  if (has('counter')) {
    const end = cord(-0.305, 0.0018, 0x2a2420, 'rubber'),
      z = on(0, -0.33, 0.009)[2];
    body({ kind: 'box', at: [0, end[1] - 0.024, z], half: [0.016, 0.018, 0.009], round: 0.006, paint: STEEL, finish: 'metal' });
    body({ kind: 'box', at: [0, end[1] - 0.02, z + 0.0085], half: [0.011, 0.0045, 0.001], round: 0.0005, paint: 0x101214, finish: 'plastic' });
    body({ kind: 'rod', from: [0.012, end[1] - 0.006, z], to: [0.016, end[1] + 0.003, z], r: 0.0042, paint: DARK, finish: 'plastic' });
  }
  if (has('chronometer')) {
    const end = cord(-0.318, 0.0015, GOLD, 'metal'),
      z = on(0, -0.342, 0.002)[2];
    body({ kind: 'rod', from: [0, end[1] - 0.024, z], to: [0, end[1] - 0.024, z + 0.008], r: 0.0195, paint: GOLD, finish: 'metal' });
    body({ kind: 'disc', at: [0, end[1] - 0.024, z + 0.0084], axis: [0, 0, 1], r: 0.016, paint: 0xf4f1e6, finish: 'plastic' });
    body({ kind: 'box', at: [0, end[1] - 0.019, z + 0.0088], half: [0.0008, 0.0058, 0.0004], paint: 0x15171b, finish: 'plastic' });
    body({ kind: 'box', at: [0.004, end[1] - 0.0235, z + 0.0088], half: [0.0045, 0.0008, 0.0004], paint: 0x15171b, finish: 'plastic' });
    body({ kind: 'ring', at: [0, end[1] - 0.002, z + 0.004], axis: [0, 0, 1], R: 0.0042, r: 0.0012, paint: GOLD, finish: 'metal' });
  }
  if (has('seal')) {
    const end = cord(-0.315, 0.0036, 0x9c2230, 'cloth'),
      z = on(0, -0.338, 0.002)[2];
    body({ kind: 'rod', from: [0, end[1] - 0.02, z], to: [0, end[1] - 0.02, z + 0.011], r: 0.0165, paint: GOLD, finish: 'metal' });
    body({ kind: 'disc', at: [0, end[1] - 0.02, z + 0.0114], axis: [0, 0, 1], r: 0.0115, paint: 0x9c2230, finish: 'plastic' });
  }
  if (has('tags')) {
    const end = cord(-0.3, 0.0012, STEEL, 'metal'),
      z = on(0, -0.32, 0.0025)[2];
    body({ kind: 'box', at: [-0.003, end[1] - 0.017, z], half: [0.0095, 0.015, 0.0012], round: 0.001, turn: [0, 0, 0.14], paint: STEEL, finish: 'metal' });
    body({ kind: 'box', at: [0.004, end[1] - 0.02, z + 0.0026], half: [0.0095, 0.015, 0.0012], round: 0.001, turn: [0, 0, -0.2], paint: 0xa9aeb6, finish: 'metal' });
  }
  if (has('loupe')) {
    const end = cord(-0.31, 0.0016, 0x2a2420, 'rubber'),
      z = on(0, -0.33, 0.002)[2];
    body({ kind: 'rod', from: [0, end[1] - 0.018, z], to: [0, end[1] - 0.018, z + 0.018], r: 0.0135, r2: 0.0115, paint: DARK, finish: 'plastic' });
    body({ kind: 'disc', at: [0, end[1] - 0.018, z + 0.0184], axis: [0, 0, 1], r: 0.0095, paint: 0xbfe6ff, finish: 'glass', clear: 0.35 });
  }
  if (has('plugs')) {
    const paint = own ?? 0xff7a1a;
    cord(-0.262, 0.0019, paint, 'rubber', 0.03);
    for (const side of [1, -1]) body({ kind: 'ball', at: on(side * 0.03, -0.27, 0.005), radii: [0.0052, 0.0085, 0.0052], paint, finish: 'rubber' });
  }

  // ── Behind the ear and in the pocket ─────────────────────────────────
  if (has('pencil') || has('stylus')) {
    const from: V3 = [near * (half + 0.0068), 0.014, -0.04],
      to: V3 = [near * (half * 0.965 + 0.0058), 0.035, 0.05],
      tip: V3 = [near * (half * 0.955 + 0.005), 0.0372, 0.059];
    head({ kind: 'rod', from, to, r: 0.003, paint: has('pencil') ? 0xe9b72c : 0xdfe3e8, finish: has('pencil') ? 'plastic' : 'metal' });
    head({ kind: 'rod', from: to, to: tip, r: 0.003, r2: 0.0006, paint: has('pencil') ? 0xd9b98a : DARK, finish: 'plastic' });
  }
  if (has('pens'))
    for (const [i, paint] of [0x2f6fb5, 0xc0392b, STEEL].entries()) {
      const x = 0.072 + i * 0.0115;
      body({ kind: 'rod', from: on(x, -0.338, 0.0034), to: on(x, -0.296, 0.0042), r: 0.0031, paint, finish: i === 2 ? 'metal' : 'plastic' });
      body({ kind: 'box', at: on(x, -0.308, 0.0072), half: [0.0011, 0.01, 0.0008], paint: STEEL, finish: 'metal' });
    }
  if (has('spoon')) {
    body({ kind: 'rod', from: on(0.084, -0.338, 0.0034), to: on(0.091, -0.286, 0.005), r: 0.0027, paint: STEEL, finish: 'metal' });
    body({ kind: 'ball', at: on(0.0925, -0.271, 0.006), radii: [0.0105, 0.0155, 0.0036], turn: flat(0.0925, -0.271), paint: STEEL, finish: 'metal' });
  }
  if (has('ladle')) {
    const top = on(0.094, -0.226, 0.016);
    body({ kind: 'rod', from: on(0.07, -0.292, -0.003), to: top, r: 0.0034, paint: STEEL, finish: 'metal' });
    body({ kind: 'ball', at: [top[0] + 0.006, top[1] + 0.016, top[2] + 0.002], radii: [0.023, 0.019, 0.012], paint: STEEL, finish: 'metal' });
  }
  if (has('wrench')) {
    const x = 0.084,
      turn = flat(x, -0.3);
    body({ kind: 'box', at: on(x + 0.004, -0.3, 0.0032), half: [0.0046, 0.036, 0.0022], round: 0.001, turn: [turn[0], turn[1], -0.12], paint: STEEL, finish: 'metal' });
    body({ kind: 'ring', at: on(x + 0.0088, -0.257, 0.0042), axis: facing(cloth, on(x, -0.257)), R: 0.0098, r: 0.0036, paint: STEEL, finish: 'metal' });
  }
  if (has('book')) {
    const x = 0.086,
      turn = flat(x, -0.32);
    body({ kind: 'box', at: on(x, -0.314, 0.003), half: [0.027, 0.026, 0.007], round: 0.0015, turn, paint: own ?? 0x7a1f24, finish: 'plastic' });
    body({ kind: 'box', at: on(x, -0.3115, 0.003), half: [0.0255, 0.0265, 0.0055], round: 0.0005, turn, paint: 0xefe9d8, finish: 'cloth' });
    body({ kind: 'box', at: on(x, -0.347, 0.0045), half: [0.0315, 0.022, 0.0085], round: 0.003, turn, paint: look.over?.paint ?? look.outfit.paint, finish: 'cloth' });
  }
  if (has('ribbons'))
    for (const [i, paint] of [0xb5352c, GOLD, 0x2f5fa8, 0xe8e4d8].entries()) {
      const x = -0.104 + i * 0.0122;
      body({ kind: 'box', at: on(x, -0.312, 0.0016), half: [0.0057, 0.0062, 0.0015], round: 0.0005, turn: flat(x, -0.312), paint, finish: 'plastic' });
    }
  if (has('pin')) body({ kind: 'ball', at: on(-0.064, -0.262, 0.002), radii: [0.0072, 0.0072, 0.003], turn: flat(-0.064, -0.262), paint: GOLD, finish: 'metal' });
  if (has('earrings'))
    for (const side of [1, -1])
      head({ kind: 'ring', at: [side * (half + 0.0035), -0.012 - 0.03 * s.f.ears - 0.015, -0.008], axis: [1, 0, 0.25 * side], R: 0.0105, r: 0.0013, paint: GOLD, finish: 'metal' });
  if (has('chart-tube')) {
    const from: V3 = [-shoulder * 0.21, -0.47, -0.105],
      to: V3 = [-shoulder * 0.04, -0.075, -0.135],
      paint = 0x8a6a3a;
    body({ kind: 'rod', from, to, r: 0.0265, paint, finish: 'plastic' });
    body({ kind: 'rod', from: to, to: [to[0] + shoulder * 0.0075, to[1] + 0.0175, to[2] - 0.0014], r: 0.0285, paint: DARK, finish: 'plastic' });
  }

  const layerOf = (name: string, parts: Soft[], tint: Layer['tint']): Layer => ({
    name,
    surface: 'cloth',
    cell: 0.0036,
    sculpt(c) {
      for (const part of parts)
        c.solid(part.on === 'body' ? frame.under(part.clay) : (x, y, z) => part.clay.at(x, y, z), { paint: part.paint, k: part.k ?? 0.004, coat: 0 });
    },
    tint,
  });
  const layers: Layer[] = [];
  if (hat.length) layers.push(layerOf('hat', hat, hatTint));
  if (wear.length) layers.push(layerOf('wear', wear, wearTint));
  return { layers, props, finish: { hat: hatFinish, wear: 'cloth' } as Record<string, Finish> };
}

function blend(a: number, b: number, t: number) {
  const part = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift;
  return part(16) | part(8) | part(0);
}
