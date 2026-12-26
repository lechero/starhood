import type { Layer, Rgb } from '../../life/body';
import { linear } from '../../life/bake';
import { Clay, type Solid, type V3 } from '../../life/clay';
import { noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import type { Finish, Frame } from './bust';
import { frontOf } from './dress';
import { along, curls, strands, type Shape } from './head';
import { bandLine } from './kit';
import type { Kit, Look } from './look';

// Hair, eyebrows and beards, as sculpted masses and not as strands. A head
// of hair is the skull grown by a centimeter where hair grows and sunk under
// the skin where it does not, so the hairline is where the two cross. A style
// adds its own masses to that: a knot, a curtain, a braid.

/** What covers the top of the head, so that the hair lies flat under it. */
const HATS: readonly Kit[] = ['watch-cap', 'knit-cap', 'peaked-cap', 'flat-cap', 'cook-cap', 'flight-cap', 'bandana', 'head-wrap', 'headscarf'];
/** What hides the hair altogether. */
const WRAPS: readonly Kit[] = ['headscarf', 'head-wrap'];

const SILVER = 0xc6c7cc;
export function blend(a: number, b: number, t: number) {
  const part = (shift: number) => Math.round(((a >> shift) & 255) * (1 - t) + ((b >> shift) & 255) * t) << shift;
  return part(16) | part(8) | part(0);
}

/** A mass with curls on it. */
const curly = (make: (c: Clay) => void, high: number, gap: number, seed = 0): Solid => {
  const clay = new Clay(),
    bumps = curls(gap, seed);
  make(clay);
  return (x, y, z) => (clay.at(x, y, z) - high * bumps(x, y, z)) * 0.8;
};

export function hairOf(look: Look, s: Shape, bone: Clay, jaw: Clay, face: Solid, frame: Frame, outer: Solid) {
  const h = look.hair,
    { f, old } = s,
    hat = look.kit.some((k) => HATS.includes(k)),
    wrapped = look.kit.some((k) => WRAPS.includes(k)),
    grey = h.grey ?? 0.9 * step(36, 68, look.age),
    paint = blend(h.paint, SILVER, grey),
    browPaint = blend(blend(h.paint, 0x1a1512, 0.35), SILVER, grey * 0.6),
    beardGrey = Math.min(1, grey * 1.2 + 0.05 * old),
    beardPaint = blend(h.paint, SILVER, beardGrey),
    back = h.back ?? 0,
    styled = wrapped ? 'bald' : h.style;
  const round = (x: number, z: number) => Math.atan2(Math.abs(x), z);
  // A fringe is the hair itself, grown down to the brows.
  const top = h.bangs ? 0.037 : 0.064 + 0.03 * back;
  const line = along([
    [0, top],
    [0.55, top + 0.004 + 0.012 * back],
    [0.9, 0.04 + 0.034 * back],
    [1.2, 0.012 + 0.01 * back],
    [1.36, -0.006],
    [1.5, 0.022],
    [1.9, 0.022],
    [2.1, -0.02],
    [2.4, -0.058],
    [3.2, -0.066],
  ]);
  /** Meters inside the edge of where hair grows. */
  const scalp = (x: number, y: number, z: number) => {
    const inside = y - line(round(x, z));
    // A bare crown with hair round the sides and the back.
    return styled === 'fringe' ? Math.min(inside, 0.062 - y + 0.5 * Math.min(0, z + 0.02), round(x, z) - 1.05) : inside;
  };

  const long: Record<string, number> = { buzz: 0.0034, crop: 0.008, fade: 0.0045, part: 0.0105, quiff: 0.0095, mop: 0.0115, bob: 0.0115, long: 0.0105, wavy: 0.011, bun: 0.0075, updo: 0.009, topknot: 0.0065, ponytail: 0.008, braid: 0.0085, afro: 0.011, curls: 0.0115, locs: 0.0075, 'locs-back': 0.007, rows: 0.0062, fringe: 0.0075 };
  const t = long[styled] ?? 0;
  const way: V3 = styled === 'bob' || styled === 'long' || styled === 'wavy' ? [0, -1, 0.15] : [0, -0.35, -0.94];
  const lay = strands(way, styled === 'crop' || styled === 'buzz' ? 0.0045 : 0.0065, 3),
    bumps = curls(0.0095, 5);
  /** Rows of plaits that run from the forehead to the nape. */
  const rows = (x: number, y: number) => {
    const a = Math.atan2(x, y + 0.02) * 6.2;
    return 1 - Math.abs(2 * (a - Math.floor(a)) - 1);
  };
  const thick = (x: number, y: number, z: number) => {
    const inside = scalp(x, y, z);
    let high = t;
    if (styled === 'fade') high = 0.0036 + 0.0085 * step(0.025, 0.06, y);
    if (hat && y > 0.02) high = Math.min(high, 0.0055);
    const rough =
      styled === 'afro' || styled === 'curls' || styled === 'fade'
        ? 0.003 * bumps(x, y, z)
        : styled === 'rows' || styled === 'locs-back'
          ? 0.0032 * rows(x, y)
          : styled === 'buzz'
            ? 0
            : 0.0016 * lay(x, y, z);
    return -0.0045 + (high + 0.0045 + rough) * step(0, 0.014, inside) - 0.002;
  };

  const hairClay = (c: Clay) => {
    c.with({ paint, coat: 0, k: 0.012 });
    // What a style adds comes first, so that a band round the head can cut it and leave the hair under it.
    if (!hat) masses(c);
    if (look.kit.includes('bandana')) c.keep((_x, y, z) => bandLine(z) + 0.011 - y, 0.006);
    if (t > 0) c.over(bone, 0.002, { crease: thick, paint, k: 0.012 });
  };
  const masses = (c: Clay) => {
    const clip = (c2: Clay, more = 0) => c2.keep((x, y, z) => -scalp(x, y, z) - more, 0.01);
    if (styled === 'part') {
      c.ball([-0.014, 0.092, 0.012], [0.066, 0.026, 0.074], { turn: [0.1, 0, 0.16] });
      c.limb(
        [
          [0.036, 0.108, -0.05],
          [0.04, 0.1, 0.03],
          [0.036, 0.078, 0.072],
        ],
        [0.0022, 0.0026, 0.0022],
        { cut: true, k: 0.004 },
      );
    } else if (styled === 'quiff') {
      const mass = curly(
        (m) => {
          m.ball([0, 0.094, 0.006], [0.06, 0.024, 0.07], {});
          m.ball([0.006, 0.101, 0.05], [0.044, 0.028, 0.034], { turn: [-0.5, 0, 0.1], k: 0.014 });
        },
        0.0035,
        0.013,
        3,
      );
      c.solid(mass, { k: 0.012 });
    } else if (styled === 'mop') {
      const mass = curly(
        (m) => {
          m.ball([0, 0.085, 0.0], [0.074, 0.04, 0.086], {});
          m.ball([0.03, 0.068, 0.07], [0.04, 0.022, 0.024], { turn: [0.3, 0, -0.2] });
          m.ball([-0.036, 0.074, 0.066], [0.034, 0.02, 0.024], { turn: [0.3, 0, 0.3] });
        },
        0.007,
        0.016,
        2,
      );
      c.solid(mass, { k: 0.012 });
    } else if (styled === 'fade') {
      c.box([0, 0.103, -0.008], [0.058, 0.02, 0.07], 0.016, { k: 0.01 });
      clip(c, 0.012);
    } else if (styled === 'bob' || styled === 'long' || styled === 'wavy') {
      const low = styled === 'bob' ? -0.088 : styled === 'long' ? -0.25 : -0.2,
        wave = styled === 'wavy' ? 0.007 : styled === 'long' ? 0.003 : 0.0016;
      // A curtain that hangs from the widest part of the head, open at the face.
      c.solid(
        (x, y, z) => {
          // Below the jaw it falls back from the face, and it thins toward its ends.
          const down = Math.max(0, -0.07 - y),
            wider = 1 + (styled === 'bob' ? 0.9 : 0.3) * Math.max(0, -0.04 - y),
            thin = styled === 'bob' ? 0 : 0.03 * step(low + 0.11, low, y),
            ring = (Math.hypot(x / ((s.half + 0.017) * wider), (z + 0.012 + (styled === 'bob' ? 0 : 0.42 * down)) / (0.108 * wider)) - 1) * (s.half + 0.017) + thin,
            ripple = wave * (styled === 'wavy' ? Math.sin(y * 95 + 2.5 * noise(x * 40, y * 12, z * 40)) : lay(x, y, z));
          return Math.max(ring - ripple, y - 0.045, low - y, (1.16 + (styled === 'bob' ? 0 : 3.2 * down) - round(x, z)) * 0.05) * 0.8;
        },
        { k: 0.014 },
      );
    } else if (styled === 'bun') c.ball([0, 0.118, -0.046], [0.033, 0.03, 0.033], { k: 0.01 });
    else if (styled === 'updo') {
      c.ball([0, 0.094, -0.03], [0.062, 0.034, 0.066], { k: 0.016 });
      c.ball([0, 0.104, -0.062], [0.04, 0.034, 0.04], { k: 0.014 });
    } else if (styled === 'topknot') {
      c.ball([0, 0.112, -0.02], [0.022, 0.014, 0.022], { k: 0.008 });
      c.ball([0, 0.134, -0.022], [0.027, 0.024, 0.027], { k: 0.006 });
    } else if (styled === 'ponytail') {
      c.ball([0, 0.07, -0.1], [0.024, 0.024, 0.02], { k: 0.01 });
      c.limb(
        [
          [0, 0.07, -0.108],
          [0.012, 0.03, -0.142],
          [0.03, -0.09, -0.128],
          [0.045, -0.19, -0.1],
        ],
        [0.02, 0.021, 0.017, 0.009],
        { k: 0.008 },
      );
    } else if (styled === 'afro') {
      const mass = curly((m) => m.ball([0, 0.04, -0.012], [0.106, 0.1, 0.108], {}), 0.007, 0.012, 4);
      c.solid(mass, { k: 0.01 });
      clip(c, 0.004);
    } else if (styled === 'curls') {
      const mass = curly(
        (m) => {
          m.ball([0, 0.05, -0.008], [0.092, 0.082, 0.098], {});
          m.ball([0.074, -0.02, -0.02], [0.034, 0.05, 0.05], { both: true });
        },
        0.008,
        0.014,
        7,
      );
      c.solid(mass, { k: 0.01 });
      c.keep((x, y, z) => line(round(x, z)) - 0.05 * step(1.15, 1.6, round(x, z)) - y - 0.004, 0.01);
    } else if (styled === 'locs' || styled === 'locs-back') {
      const tied = styled === 'locs-back';
      // Each one hangs from the crown, out over the skull and straight down.
      for (let i = 0; i < (tied ? 5 : 9); i++) {
        const a = tied ? 2.2 + i * 0.22 : 1.12 + i * 0.25,
          [sx, cz] = [Math.sin(a), Math.cos(a)],
          far = s.half + 0.012,
          deep = 0.108,
          end = tied ? -0.16 - 0.02 * (i % 2) : -0.07 - 0.05 * step(1.3, 2.2, a) - 0.018 * (i % 3);
        c.limb(
          [
            [sx * far * 0.55, 0.098, cz * deep * 0.55 - 0.01],
            [sx * far, 0.045, cz * deep - 0.01],
            [sx * (far + 0.004), -0.02, cz * (deep + 0.004) - 0.012],
            [sx * (far + 0.002), end, cz * (deep + 0.006) - 0.014],
          ],
          [0.0078, 0.0082, 0.008, 0.0066],
          { both: true, k: 0.004 },
        );
      }
      if (tied) c.ball([0, 0.06, -0.102], [0.034, 0.03, 0.026], { k: 0.012 });
    }
  };

  // A braid lies on the body, so it is made there.
  const braid = new Clay({ paint, coat: 0 });
  if (styled === 'braid' && !wrapped) {
    const at = (x: number, y: number): V3 => frontOf(outer, x, y, 0.008),
      path: V3[] = [[0.05, -0.06, -0.085], [0.082, -0.13, -0.05], [0.096, -0.19, 0.0], at(0.092, -0.25), at(0.084, -0.31), at(0.078, -0.365)];
    for (let i = 0; i + 1 < path.length; i++)
      for (let n = 0; n < 3; n++) {
        const u = n / 3,
          p = path[i].map((v, a) => v + (path[i + 1][a] - v) * u) as unknown as V3,
          side = (i * 3 + n) % 2 ? 0.0045 : -0.0045;
        braid.ball([p[0] + side, p[1], p[2]], [0.0145, 0.0165, 0.0135], { k: 0.0045, turn: [0, 0, side > 0 ? 0.6 : -0.6] });
      }
    braid.ball(at(0.076, -0.392), [0.008, 0.016, 0.008], { k: 0.004 });
  }

  // The beard grows on the lower face in the same way as hair on the skull.
  const by = s.mouthY,
    bw = s.mouthHalf;
  const cheek = along([
    [0, s.noseY - 0.0075],
    [0.012, s.noseY - 0.0085],
    [0.028, by + 0.012],
    [0.046, -0.042],
    [0.062, -0.022],
    [0.076, -0.004],
  ]);
  const grows = (x: number, y: number, z: number, kind = look.beard) => {
    const ax = Math.abs(x),
      lips = (1 - Math.hypot(ax / (bw + 0.0025), (y - by + 0.001) / (0.0098 * f.lips + 0.001))) * 0.01,
      all = Math.min(cheek(ax) - y, -lips, z + 0.03 + 0.6 * (y + 0.06));
    if (kind === 'goatee') return Math.min(all, 0.029 - ax + 0.3 * Math.max(0, by - y - 0.01), by + 0.016 - y + 2 * Math.max(0, 0.02 - ax));
    if (kind === 'moustache') return Math.min(all, y - by - 0.0035, bw * 1.12 - ax);
    if (kind === 'chops') return Math.min(all, ax - 0.043, y + 0.094);
    return all;
  };
  const beard = look.beard && look.beard !== 'stubble' ? look.beard : undefined,
    beardLong = beard === 'long' ? 0.0125 : beard === 'full' ? 0.0105 : beard === 'chops' ? 0.008 : beard === 'moustache' ? 0.0062 : 0.0052,
    fur = curls(0.005, 9);
  const beardThick = (x: number, y: number, z: number) =>
    -0.0045 + (beardLong + 0.0045 + 0.001 * fur(x, y, z)) * step(0, 0.0035, grows(x, y, z)) - 0.002;

  const at = (x: number, y: number, sink: number): V3 => frontOf(face, x, y, -sink);
  const layer: Layer = {
    name: 'hair',
    surface: 'fur',
    cell: 0.0042,
    fine: [{ lo: [-0.062, -0.13, 0.02], hi: [0.062, 0.05, 0.13], cell: 0.0022 }],
    sculpt(c) {
      hairClay(c);
      if (styled === 'braid' && !wrapped) c.solid(frame.under(braid), { paint, k: 0.008, coat: 0 });
      if (beard) {
        c.over(jaw, 0.002, { crease: beardThick, paint: beardPaint, k: 0.004 });
        if (beard === 'full' || beard === 'long')
          c.ball([0, -0.112 * f.long, 0.058], [0.034, 0.026, 0.028], { paint: beardPaint, k: 0.014 });
        if (beard === 'long')
          c.solid(
            curly(
              (m) =>
                m.limb(
                  [
                    [0, -0.12, 0.058],
                    [0, -0.165, 0.066],
                    [0, -0.205, 0.064],
                  ],
                  [0.04, 0.034, 0.016],
                  {},
                ),
              0.0028,
              0.017,
              11,
            ),
            { paint: beardPaint, k: 0.012 },
          );
        if (beard === 'moustache' || beard === 'goatee' || beard === 'full' || beard === 'long' || beard === 'short')
          c.limb(
            [
              [0.0035, by + 0.0095, 0.0985],
              [bw * 0.62, by + 0.0075, 0.094],
              [bw * 1.12, by + 0.0015, 0.084],
            ],
            beard === 'moustache' ? [0.0056, 0.0056, 0.0034] : [0.0044, 0.0042, 0.003],
            { both: true, paint: beardPaint, k: 0.004 },
          );
      }
      if (f.brows > 0) {
        // Eyebrows, sunk half into the ridge they lie on.
        const [ex, ey] = s.eye,
          r = 0.0016 + 0.0011 * f.brows,
          drop = Math.tan(f.stern) * 0.016,
          points: V3[] = [
            at(ex - 0.0142, ey + 0.0185 - drop, 0.55 * r),
            at(ex + 0.001, ey + 0.0228, 0.5 * r),
            at(ex + 0.0125, ey + 0.021 + drop * 0.3, 0.5 * r),
            at(ex + 0.021, ey + 0.0155 + drop * 0.6, 0.6 * r),
          ];
        c.limb(points, [r * 1.05, r * 1.1, r * 0.9, r * 0.55], { both: true, paint: browPaint, k: 0.002 });
      }
    },
    tint([x, y, z], _n, color) {
      // Lighter and darker strands, and grey that starts at the temples.
      const streak = 0.72 + 0.5 * noise(x * 150 + 3 * noise(x * 20, y * 20, z * 20), y * 26, z * 150);
      let to: Rgb = [color[0] * streak, color[1] * streak, color[2] * streak];
      // A beard that is going grey is dark and light hair by hair.
      if (beard && beardGrey > 0.12 && beardGrey < 0.85 && y < -0.02 && z > -0.02)
        to = mixed(to, linear(SILVER), 0.45 * step(0.35, 0.75, noise(x * 110, y * 45, z * 110))) as Rgb;
      if (grey > 0.08 && grey < 0.75 && y > -0.03)
        to = mixed(to, linear(SILVER), Math.min(0.6, 1.5 * grey) * step(0.04, 0.078, Math.abs(x)) * step(0.085, 0.01, y) * step(-0.06, 0.03, z));
      if (styled === 'buzz' && y > -0.03) to = mixed(to, linear(look.skin), 0.42);
      return { color: to };
    },
  };
  /** How much of a shaven beard shows on the skin here, 0 to 1. */
  const stubble =
    look.beard === 'stubble' || styled === 'buzz' || styled === 'fade'
      ? (x: number, y: number, z: number) =>
          Math.max(
            look.beard === 'stubble' ? step(0, 0.006, grows(x, y, z, 'short')) : 0,
            // Hair cut close to the skin shows as a shade at its edge.
            styled === 'buzz' || styled === 'fade' ? 0.5 * step(-0.012, 0.004, scalp(x, y, z)) * step(0.0, 0.02, y + 0.07) : 0,
          )
      : undefined;
  /** Where a grown beard covers the skin, 0 to 1, and its colour: the skin under it is painted so. */
  const under = beard ? (x: number, y: number, z: number) => step(0.001, 0.004, grows(x, y, z)) : undefined;
  const any = t > 0 || !!beard || f.brows > 0 || styled === 'braid';
  return { layers: any ? [layer] : [], finish: { hair: 'hair' } as Record<string, Finish>, stubble, under, beardPaint, hat, wrapped, paint };
}
