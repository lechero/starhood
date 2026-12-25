import type { Body, Idle, Rgb } from '../../life/body';
import { add, mix, sub, times, unit, type Clay, type Solid, type V3 } from '../../life/clay';
import { noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import {
  close,
  cord,
  cross,
  curve,
  disc,
  dot,
  elbow,
  husk,
  plate,
  spokes,
  sway,
  vec,
  wander,
  wear,
  type HuskOptions,
  type Rib,
} from './arthropod';

// The Kinran: insect-like, with a thorax, compound eyes and ten limbs that all
// walk and hold (ch 13, 2:00:23). Each limb has four joints that bend like a
// wrist (ch 14, 2:12:07). The eyes go all round the head (book two, ch 12,
// 2:12:46). They have mandibles, and no eyelids or eyebrows, and shock shows
// in a twitch of the limbs (ch 15, 2:25:19). The way they move surprises
// people (ch 15, 2:23:52). They are plant eaters, gentle and polite.
//
// Ours: ten equal limbs in a ring about a raised thorax, which of them stand
// and which are free, the seven eyes and their bands, the crown, the colors
// and the collar of glazed tiles.
const H = 1.9;
const CORAL = 0xb5582c,
  PEACH = 0xe0a878,
  PLUM = 0x3a1626,
  TEAL = 0x0f4a50,
  BRASS = 0xc79a45;

/** The head is laid out at one size and drawn larger, with its crown in place. */
const BIG = 1.16;
const e = (x: number, y: number, z: number): V3 => [x * BIG, H - (H - y) * BIG, 0.012 + (z - 0.012) * BIG];

// ── Ten limbs ───────────────────────────────────────────────────────────

const RING = 0.137,
  SOCKET = 1.08;
/** The three long lengths of every limb. The gripping end comes after the fourth joint. */
const LONG = [0.3, 0.58, 0.62] as const;
const toward = (azimuth: number, up: number): V3 => [
  Math.sin(azimuth) * Math.cos(up),
  Math.sin(up),
  Math.cos(azimuth) * Math.cos(up),
];
const DEG = Math.PI / 180;
type Limb = {
  name: string;
  azimuth: number;
  /** The four joints. */
  at: [V3, V3, V3, V3];
  /** Which way the gripping end points, and how far it is open. */
  way: V3;
  open: readonly [number, number];
  stands: boolean;
};
const ANKLE = 0.156;
/** `foot` is a place on the floor. */
function standing(name: string, deg: number, foot: readonly [x: number, z: number], up: number): Limb {
  const azimuth = deg * DEG,
    a: V3 = add([0, SOCKET, 0], times(toward(azimuth, 0), RING)),
    b = add(a, times(toward(azimuth, up), LONG[0])),
    d: V3 = [foot[0], ANKLE, foot[1]];
  const c = elbow(b, d, LONG[1], LONG[2], add(toward(Math.atan2(foot[0], foot[1]), 0), [0, 0.1, 0]));
  return { name, azimuth, at: [a, b, c, d], way: [0, -1, 0], open: [0.92, 0.76], stands: true };
}
function free(
  name: string,
  deg: number,
  first: V3,
  hand: V3,
  pole: V3,
  way: V3,
  open: readonly [number, number],
): Limb {
  const azimuth = deg * DEG,
    a: V3 = add([0, SOCKET, 0], times(toward(azimuth, 0), RING)),
    b = add(a, times(unit(first), LONG[0]));
  return {
    name,
    azimuth,
    at: [a, b, elbow(b, hand, LONG[1], LONG[2], pole), hand],
    way: unit(way),
    open,
    stands: false,
  };
}
const limbs: Limb[] = [
  free('1l', 18, [0.62, 0.42, 0.62], [0.15, 1.47, 0.51], [0.7, -0.9, 0.35], [-0.12, 0.7, 0.55], [0.95, 0.15]),
  standing('2l', 54, [0.315, 0.27], 46 * DEG),
  free('3l', 90, [0.7, 0.78, 0.1], [0.6, 1.43, 0.17], [0.62, -0.75, 0.05], [0.42, 0.6, 0.5], [0.85, 0.05]),
  standing('4l', 126, [0.34, -0.225], 43 * DEG),
  standing('5l', 162, [0.13, -0.41], 48 * DEG),
  free('1r', -18, [-0.66, 0.34, 0.6], [-0.33, 1.31, 0.6], [-0.75, -0.9, 0.1], [0.25, 0.35, 0.85], [0.8, 0.0]),
  standing('2r', -54, [-0.33, 0.235], 42 * DEG),
  standing('3r', -90, [-0.425, -0.03], 47 * DEG),
  standing('4r', -126, [-0.32, -0.265], 44 * DEG),
  free('5r', -162, [-0.3, 0.72, -0.62], [-0.3, 1.5, -0.4], [-0.35, -0.6, -0.75], [-0.28, 0.75, -0.35], [0.7, -0.1]),
];
const PARTS = ['a', 'b', 'c', 'd'] as const;

const joints: Body['joints'] = {
  root: { at: [0, 0, 0] },
  thorax: { at: [0, SOCKET, 0], parent: 'root' },
  belly: { at: [0, 0.94, 0], parent: 'thorax' },
  belly2: { at: [0, 0.8, -0.02], parent: 'belly' },
  neck: { at: [0, 1.31, 0], parent: 'thorax' },
  neck2: { at: [0, 1.45, -0.024], parent: 'neck' },
  head: { at: [0, 1.61, -0.004], parent: 'neck2' },
  'jaw.l': { at: e(0.0365, 1.6965, 0.0635), parent: 'head' },
  'jaw.r': { at: e(-0.0365, 1.6965, 0.0635), parent: 'head' },
  'palp.l': { at: e(0.02, 1.675, 0.062), parent: 'head' },
  'palp.r': { at: e(-0.02, 1.675, 0.062), parent: 'head' },
};
for (const { name, at } of limbs)
  PARTS.forEach((part, i) => {
    joints[part + name] = { at: at[i], parent: i ? PARTS[i - 1] + name : 'thorax' };
  });

/** Axes across a direction. */
const across = (way: V3): [V3, V3] => {
  const s = unit(cross(Math.abs(way[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], way));
  return [s, cross(way, s)];
};
/** Four digits, the same on every limb. Those that stand are spread flat. */
const grips = limbs.map(({ name, at, way, open }) => {
  const lean = (by: number): V3 => [0, Math.sin(by), Math.cos(by)];
  // One digit, with +Z along the limb and +Y away from the middle.
  const base: V3 = [0, 0.0135, 0.07],
    knuckle = add(base, times(lean(open[0]), 0.066)),
    tip = add(knuckle, times(lean(open[1]), 0.057));
  const [s, t] = across(way),
    [ox, oy, oz] = at[3],
    r = Math.SQRT1_2;
  /** Turns a place on any of the four into the place on that one. */
  const four =
    (one: Solid): Solid =>
    (x, y, z) => {
      const px = x - ox,
        py = y - oy,
        pz = z - oz;
      const u = Math.abs(px * s[0] + py * s[1] + pz * s[2]),
        v = Math.abs(px * t[0] + py * t[1] + pz * t[2]);
      return one((u - v) * r, (u + v) * r, px * way[0] + py * way[1] + pz * way[2]);
    };
  return {
    joint: 'd' + name,
    way,
    at: at[3],
    digit: four(cord(curve([base, mix(base, knuckle, 0.5), knuckle], 2), [0.0145, 0.0112, 0.0118])),
    // Each digit ends in a leaf. It is a toe, or a finger that takes hold.
    leaf: four(
      husk(
        mix(knuckle, tip, -0.12),
        mix(knuckle, tip, 1.12),
        lean(open[1] + Math.PI / 2),
        [
          [0, 0.0095, 0.0085],
          [0.55, 0.0195, 0.0085, 0.0075],
          [1, 0.0075, 0.005],
        ],
        { edge: 0.005, keel: 0.15, bend: 0.003 },
      ),
    ),
  };
});

// ── The head ────────────────────────────────────────────────────────────

const HEAD = e(0, 1.785, 0.02);
type Lens = { at: V3; azimuth: number; size: V3 };
/** Three pairs, smaller toward the back, and one behind. */
const lenses: Lens[] = (
  [
    [38, 0.0445, 0.066, 0.037, 0.0485],
    [94, 0.036, 0.058, 0.032, 0.05],
    [141, 0.028, 0.049, 0.027, 0.0515],
  ] as const
)
  .flatMap(([deg, wide, high, deep, far]) => [1, -1].map((side) => ({ deg: deg * side, wide, high, deep, far })))
  .concat([{ deg: 180, wide: 0.023, high: 0.041, deep: 0.024, far: 0.052 } as never])
  .map(({ deg, wide, high, deep, far }) => ({
    azimuth: deg * DEG,
    at: add(HEAD, times(toward(deg * DEG, 0), far * BIG)),
    size: [wide * BIG, high * BIG, deep * BIG],
  }));

const lensTrim = `
  // The nearest eye, and the place on it.
  float best=9.; vec3 q=vec3(0.,0.,1.),size=vec3(1.); vec2 turn=vec2(0.,1.);
  ${lenses
    .map(
      ({ at, azimuth, size }) => `{
    vec3 d=p-${vec(at)}; vec2 a=vec2(${Math.sin(azimuth).toFixed(4)},${Math.cos(azimuth).toFixed(4)});
    vec3 l=vec3(d.x*a.y-d.z*a.x,d.y,d.x*a.x+d.z*a.y)/${vec(size)};
    float r=length(l); if(r<best){best=r;q=l/r;size=${vec(size)};turn=a;}}`,
    )
    .join('\n')}
  // Six-sided lenses, packed from the middle of the eye.
  vec2 g=q.xy/(1.+max(q.z,-.2))*size.xy/.00155;
  vec2 h=vec2(1.,1.7320508),u=mod(g,h)-.5*h,v=mod(g-.5*h,h)-.5*h;
  vec2 cell=dot(u,u)<dot(v,v)?u:v,middle=(g-cell)*.00155/size.xy;
  vec2 f=abs(cell); float hex=max(f.x,dot(f,vec2(.5,.8660254)));
  float seen=1.-smoothstep(.22,.6,length(fwidth(g))*.5);
  // Three soft bands of violet over green and copper, as on the eyes of a horsefly.
  float wave=q.y*1.75+.3*q.x*q.x+.42;
  float band=smoothstep(.1,.34,abs(fract(wave)-.5));
  float rand=hash3(floor(vec3(g-cell,1.)*7.+.5));
  vec3 low=vec3(.035,.2,.15),high=vec3(.3,.34,.05),wine=vec3(.085,.012,.06);
  c=mix(mix(low,high,smoothstep(-.7,.8,q.y)),wine,1.-band)*(.7+.6*rand*seen);
  // The lenses that look at you are dark, wherever you stand.
  vec3 ax=dFdx(p),ay=dFdy(p),bx=dFdx(-vViewPosition),by=dFdy(-vViewPosition),bn=cross(bx,by),an=cross(ax,ay);
  vec3 eyeward=normalize(vViewPosition);
  float xx=dot(bx,bx),xy=dot(bx,by),yy=dot(by,by),ex=dot(eyeward,bx),ey=dot(eyeward,by),det=max(xx*yy-xy*xy,1e-24);
  vec3 to=ax*(ex*yy-ey*xy)/det+ay*(ey*xx-ex*xy)/det+an*dot(eyeward,bn)/max(dot(bn,bn),1e-24);
  float mm=dot(middle,middle); vec3 axis=vec3(2.*middle,1.-mm)/(1.+mm)/size;
  vec3 smooth_=q/size; axis=normalize(mix(smooth_,axis,seen));
  axis=vec3(axis.x*turn.y+axis.z*turn.x,axis.y,-axis.x*turn.x+axis.z*turn.y);
  float look=dot(axis,normalize(to));
  // Seen aslant, they turn to copper.
  c=mix(c,vec3(.34,.1,.03)*(.7+.6*rand*seen),.7*smoothstep(.75,.2,look));
  c*=1.-.94*smoothstep(.93,.975,look);
  c*=1.-.62*seen*smoothstep(.4,.5,hex);
  raised+=.00042*seen*(1.-3.4*hex*hex); shine+=.2;`;

function skull(c: Clay) {
  const b = (...sizes: number[]) => sizes.map((v) => v * BIG),
    r = (x: number, y: number, z: number): V3 => [x * BIG, y * BIG, z * BIG];
  c.with({ joint: 'head', paint: CORAL, k: 0.02 });
  c.ball(HEAD, r(0.066, 0.094, 0.066));
  c.ball(e(0, 1.849, 0.0195), r(0.0605, 0.034, 0.0605), { k: 0.016 });
  c.ball(e(0, 1.735, 0.012), r(0.056, 0.052, 0.054), { k: 0.02 });
  // The face hangs from between the front eyes.
  c.limb([e(0, 1.725, 0.045), e(0, 1.683, 0.062)], b(0.045, 0.031), { k: 0.025 });
  c.ball(e(0.031, 1.695, 0.05), r(0.02, 0.024, 0.026), { both: true, k: 0.012 });
  // A rib goes up between every two eyes and ends in the crown.
  const spot = (far: number, y: number) => e(0, y, 0.02 + far);
  const rib = cord(
    curve(
      [
        spot(0.026, 1.887),
        spot(0.053, 1.874),
        spot(0.0715, 1.84),
        spot(0.0785, 1.79),
        spot(0.0705, 1.735),
        spot(0.036, 1.698),
      ],
      3,
    ),
    b(0.0065, 0.0082, 0.0085, 0.0077, 0.0072, 0.003),
  );
  const knob = spot(0.031, 1.888),
    big = 0.0088 * BIG;
  c.solid(
    spokes(
      [0, 69, -69, 119.5, -119.5, 162, -162].map((deg) => deg * DEG),
      (x, y, z) => Math.min(rib(x, y, z), Math.hypot(x - knob[0], y - knob[1], z - knob[2]) - big),
      HEAD,
    ),
    { joint: 'head', paint: PEACH, k: 0.009, flow: [0, -1, 0] },
  );
  c.solid(disc(e(0, 1.884, 0.02), [0, 1, 0], 0.03, 0.008, 0.006), { joint: 'head', k: 0.01, paint: CORAL });
  // A broad flat lip in two parts, over the mandibles.
  plate(
    c,
    e(0, 1.715, 0.0865),
    e(0, 1.6865, 0.0945),
    [0, 0.25, 1],
    [
      [0, 0.019, 0.006],
      [0.6, 0.025, 0.0075],
      [1, 0.0225, 0.006],
    ],
    { joint: 'head', edge: 0.005, paint: CORAL, k: 0.006 },
  );
  plate(
    c,
    e(0, 1.6885, 0.0925),
    e(0, 1.6665, 0.0955),
    [0, 0.12, 1],
    [
      [0, 0.0195, 0.0055],
      [0.5, 0.0235, 0.007],
      [1, 0.013, 0.005],
    ],
    { joint: 'head', edge: 0.005, paint: PEACH, k: 0.003 },
  );
}

// ── The body ────────────────────────────────────────────────────────────

/** The thorax is a cup of plates, ten above the sockets and ten below. */
function calyx(c: Clay) {
  c.with({ joint: 'thorax', paint: PLUM, k: 0.02 });
  c.ball([0, 1.085, 0], [0.088, 0.14, 0.088]);
  c.limb(
    [
      [0, 1.13, 0],
      [0, 1.29, 0],
    ],
    [0.094, 0.036],
  );
  const ring = limbs.map((l) => l.azimuth);
  const round = (from: V3, to: V3, up: V3, shape: readonly Rib[], paint: number, o: HuskOptions) =>
    c.solid(spokes(ring, husk(from, to, up, shape, o)), { joint: 'thorax', paint, k: 0.002, flow: [0, -1, 0] });
  // Sockets, then a petal over each of them and one below.
  round(
    [0, SOCKET, 0.05],
    [0, SOCKET, RING + 0.004],
    [0, 1, 0],
    [
      [0, 0.028, 0.034],
      [0.6, 0.029, 0.031],
      [1, 0.0315, 0.0325],
    ],
    CORAL,
    { edge: 0.008 },
  );
  round(
    [0, 1.29, 0.043],
    [0, 1.128, 0.146],
    [0, 0.65, 0.75],
    [
      [0, 0.0085, 0.009],
      [0.45, 0.0215, 0.0165],
      [0.8, 0.0315, 0.018],
      [1, 0.025, 0.013],
    ],
    PEACH,
    { edge: 0.009, keel: 0.3, bend: 0.012 },
  );
  round(
    [0, 0.925, 0.04],
    [0, 1.03, 0.134],
    [0, -0.7, 0.7],
    [
      [0, 0.012, 0.01],
      [0.5, 0.0225, 0.016],
      [0.82, 0.03, 0.016],
      [1, 0.024, 0.012],
    ],
    PEACH,
    { edge: 0.009, keel: 0.3, bend: 0.01 },
  );
  // The belly hangs below, in rings.
  const line: [at: V3, r: number][] = [
    [[0, 0.965, 0], 0.062],
    [[0, 0.9, -0.007], 0.077],
    [[0, 0.83, -0.017], 0.08],
    [[0, 0.76, -0.022], 0.066],
    [[0, 0.7, -0.018], 0.042],
    [[0, 0.655, -0.006], 0.014],
  ];
  c.limb(
    line.map(([at]) => at),
    line.map(([, r]) => r * 0.86),
    { joints: ['belly', 'belly', 'belly2', 'belly2', 'belly2'], k: 0.02 },
  );
  for (let i = 0; i < 5; i++) {
    const [a, r] = line[i],
      [b, q] = line[i + 1],
      way = unit(sub(b, a));
    plate(
      c,
      sub(a, times(way, 0.012)),
      add(b, times(way, i === 4 ? 0.006 : 0.013)),
      [0, 0, 1],
      [
        [0, r * 0.94, r * 0.94],
        [0.6, (r + q) * 0.515, (r + q) * 0.515],
        [1, i === 4 ? 0.006 : q * 1.07 + 0.003, i === 4 ? 0.006 : q * 1.07 + 0.003],
      ],
      { joint: i < 2 ? 'belly' : 'belly2', edge: 0.009, paint: CORAL },
    );
  }
}

/** Shapes of the three long lengths, from one ball to the next. */
const ribs: Rib[][] = [
  [
    [0, 0.027, 0.027],
    [0.13, 0.0235, 0.0235],
    [0.45, 0.033, 0.036, 0.031],
    [0.86, 0.0215, 0.0215],
    [1, 0.0255, 0.0255],
  ],
  [
    [0, 0.0255, 0.0255],
    [0.07, 0.0205, 0.0205],
    [0.34, 0.031, 0.035, 0.028],
    [0.91, 0.0175, 0.0175],
    [1, 0.022, 0.022],
  ],
  [
    [0, 0.022, 0.022],
    [0.06, 0.0175, 0.0175],
    [0.3, 0.0255, 0.029, 0.0235],
    [0.92, 0.014, 0.014],
    [1, 0.018, 0.018],
  ],
];
const BALL = [0.0265, 0.0235, 0.0205, 0.0165];
const lengths = limbs.flatMap(({ name, at, azimuth }) =>
  [0, 1, 2].map((i) => {
    const way = unit(sub(at[i + 1], at[i]));
    // The back of a length is on the outside of the bend.
    const middle = mix(at[0], at[3], 0.5),
      out = add(sub(mix(at[i], at[i + 1], 0.5), middle), times(toward(azimuth, 0.6), 0.2));
    return {
      joint: PARTS[i] + name,
      from: add(at[i], times(way, BALL[i] * 0.42)),
      to: sub(at[i + 1], times(way, BALL[i + 1] * 0.42)),
      back: unit(sub(out, times(way, dot(out, way)))),
      ribs: ribs[i],
      bend: [0.006, 0.014, 0.01][i],
    };
  }),
);

// ── Color ───────────────────────────────────────────────────────────────

const coral: Rgb = [0.4, 0.1, 0.03],
  straw: Rgb = [0.56, 0.47, 0.22],
  peach: Rgb = [0.6, 0.33, 0.155],
  rust: Rgb = [0.17, 0.028, 0.018],
  plum: Rgb = [0.032, 0.007, 0.026];
let shell: Clay[] = [],
  rods: Clay[] = [],
  face: Clay[] = [];
const onShell = wear(() => shell, 0.006),
  onRods = wear(() => rods, 0.005),
  onFace = wear(() => face, 0.0045);
const spots = (x: number, y: number, z: number, wide: number) =>
  0.6 * noise(x / wide, y / wide, z / wide) + 0.4 * noise((x * 2.7) / wide, (y * 2.7) / wide, (z * 2.7) / wide);
/** Which length of a limb a place is on, and how far along it, 0 to 1. */
function along(p: V3): readonly [part: number, far: number] {
  let best = 1,
    at = 0,
    of = 0;
  for (let i = 0; i < lengths.length; i++) {
    const { from, to } = lengths[i];
    const ax = to[0] - from[0],
      ay = to[1] - from[1],
      az = to[2] - from[2],
      bx = p[0] - from[0],
      by = p[1] - from[1],
      bz = p[2] - from[2];
    const t = Math.min(1, Math.max(0, (ax * bx + ay * by + az * bz) / (ax * ax + ay * ay + az * az)));
    const d = (bx - ax * t) ** 2 + (by - ay * t) ** 2 + (bz - az * t) ** 2;
    if (d < best) [best, at, of] = [d, t, i % 3];
  }
  return [of, at];
}
function limbTint(p: V3, n: V3) {
  const look = onRods(p, n),
    [part, t] = along(p),
    s = spots(p[0], p[1], p[2], 0.016),
    pale = mixed(peach, straw, [0, 0.5, 1][part]);
  // Coral at the body and straw at the far end. Each length is pale in the
  // middle, then freckles that close up into a dark band before each joint.
  const end = Math.min(t, 1 - t);
  let to = mixed(coral, pale, [0.25, 0.62, 0.85][part] * step(0.1, 0.42, end) + 0.2 * (s - 0.5) + 0.1 * part);
  to = mixed(to, rust, step(0.0, 0.1, s - 0.3 - 2.6 * Math.max(0, end - 0.05)) * 0.85);
  to = mixed(to, plum, step(0.17, 0.12, end + 0.12 * (s - 0.5)) * step(0.02, 0.045, end));
  to = mixed(to, pale, 0.6 * look.edge);
  to = mixed(to, [0.012, 0.004, 0.006], 0.8 * look.deep);
  return { color: to, shine: -0.3 * look.deep };
}
function shellTint(p: V3, n: V3, color: Rgb, look: { edge: number; deep: number }) {
  const s = spots(p[0], p[1], p[2], 0.014),
    dark = step(0.12, 0.05, color[0]),
    light = step(0.45, 0.62, color[0]);
  let to = mixed(coral, peach, 0.25 + 0.6 * light + 0.3 * (s - 0.5));
  to = mixed(to, rust, 0.75 * step(0.55, 0.68, s) * (1 - 0.5 * light));
  to = mixed(to, plum, dark);
  to = mixed(to, peach, 0.75 * look.edge * (1 - 0.6 * dark));
  to = mixed(to, [0.014, 0.004, 0.007], 0.85 * look.deep);
  return { color: to, shine: -0.3 * look.deep };
}

// ── Life ────────────────────────────────────────────────────────────────

const feet = limbs
  .filter((l) => l.stands)
  .map((l) => ({ chain: PARTS.map((part) => part + l.name), foot: [l.at[3][0], 0, l.at[3][2]] as V3, of: l }));
/** Where a limb stands in the ring, 0 to 1, going round. */
const turnOf = ({ azimuth }: Limb) => (azimuth / (2 * Math.PI) + 1) % 1;
const idle: Idle[] = [
  // The body floats between its limbs.
  ...sway(joints, 'thorax', { move: [0.013, 0, 0.004], turn: [0.004, 0, 0.012], every: 8.4 }, feet),
  ...sway(joints, 'thorax', { move: [0, 0.011, 0], turn: [0.008, 0.012, 0], every: 5.2, from: 0.3 }, feet),
  // A wave runs round the ring from limb to limb.
  ...feet.flatMap(({ chain, foot, of }) => {
    const flat = times(cross([0, 1, 0], toward(of.azimuth, 0)), 1);
    return [
      ...wander(joints, { chain, foot }, [times(flat, 0.042), [0, 0, 0], [0, 0, 0], [0, 0, 0]], 5.2, turnOf(of)),
      // Now and then a quick one, which startles people.
      ...wander(
        joints,
        { chain, foot },
        [times(flat, -0.085), times(flat, 0.03), [0, 0, 0], [0, 0, 0]],
        11.7,
        0.12 - 0.11 * turnOf(of),
        true,
      ),
    ];
  }),
  ...limbs
    .filter((l) => !l.stands)
    .flatMap((l) => {
      const flat = cross([0, 1, 0], toward(l.azimuth, 0)),
        side = toward(l.azimuth, 0);
      return PARTS.flatMap((part, i): Idle[] => [
        // Along a free limb the wave goes from joint to joint, out to the grip.
        { joint: part + l.name, turn: times(flat, 0.035 + 0.02 * i), every: 5.2, from: turnOf(l) - 0.13 * i },
        { joint: part + l.name, turn: times(side, 0.02 + 0.03 * i), every: 7.1, from: turnOf(l) - 0.1 * i },
        {
          joint: part + l.name,
          turn: times(flat, 0.1),
          every: 11.7,
          from: 0.12 - 0.11 * turnOf(l) - 0.012 * i,
          sudden: true,
        },
      ]);
    }),
  { joint: 'belly', swell: [0.03, 0, 0.035], turn: [0.02, 0, 0.012], every: 4.6 },
  { joint: 'belly2', swell: [0.035, 0, 0.035], turn: [0.03, 0, 0.016], every: 4.6, from: 0.88 },
  // With eyes all round it has no need to turn its head, so it tilts it.
  { joint: 'neck', turn: [0.03, 0, 0.035], every: 8.4, from: 0.12 },
  { joint: 'neck2', turn: [-0.045, 0, 0.05], every: 8.4, from: 0.04 },
  { joint: 'head', turn: [0.03, 0.03, -0.075], every: 9.7 },
  { joint: 'jaw.l', turn: [0, 0.09, 0], every: 3.1 },
  { joint: 'jaw.r', turn: [0, -0.09, 0], every: 3.1 },
  { joint: 'palp.l', turn: [0.2, 0, 0.06], every: 1.9 },
  { joint: 'palp.r', turn: [0.2, 0, -0.06], every: 1.9, from: 0.4 },
];

const HEADROOM: readonly [V3, V3] = [e(-0.095, 1.64, -0.08), e(0.095, 1.902, 0.12)],
  COLLAR: readonly [V3, V3] = [
    [-0.11, 1.28, -0.11],
    [0.11, 1.4, 0.11],
  ];
/** Where the third limb wears a brass band. */
const wristlet = [0.4, 0.475].map((t) => mix(limbs[2].at[2], limbs[2].at[3], t));
const BAND: readonly [V3, V3] = [add(wristlet[0], [-0.05, -0.05, -0.05]), add(wristlet[1], [0.05, 0.05, 0.05])];

export const kinran: Body = {
  height: H,
  box: { lo: [-0.84, 0, -0.78], hi: [0.82, H + 0.01, 0.84] },
  joints,
  layers: [
    {
      name: 'limbs',
      surface: 'chitin',
      cell: 0.008,
      gloss: 0.5,
      sculpt(c) {
        for (const { joint, from, to, back, ribs: shape, bend } of lengths)
          plate(c, from, to, back, shape, { joint, bend, edge: 0.0095, keel: 0.2 });
        rods = [c];
      },
      tint: limbTint,
    },
    {
      name: 'wrists',
      surface: 'hide',
      cell: 0.0068,
      gloss: 0.75,
      thin: true,
      sculpt(c) {
        c.with({ paint: PLUM, k: 0.004 });
        for (const { name, at } of limbs)
          PARTS.forEach((part, i) => {
            const r = BALL[i],
              joint = part + name,
              way = unit(sub(i < 3 ? at[i + 1] : add(at[3], [0, -1e-3, 0]), i ? at[i - 1] : [0, SOCKET, 0]));
            c.ball(at[i], [r * 0.92, r * 0.92, r * 0.92], { joint });
            // Folds that open and close as it bends.
            for (const s of [-0.32, 0.32])
              c.ring(add(at[i], times(way, r * s)), way, r * 0.8, r * 0.17, { joint, k: 0.003 });
          });
        // The neck is a row of small rounds.
        const neck = curve(
          [
            [0, 1.3, 0],
            [0, 1.395, -0.021],
            [0, 1.51, -0.026],
            [0, 1.64, 0.006],
          ],
          4,
        );
        neck.forEach((at, i) => {
          const r = 0.047 - 0.0155 * Math.sin((Math.min(1, i / 9) * Math.PI) / 2);
          c.ball(at, [r, 0.021, r], { joint: at[1] < 1.42 ? 'neck' : at[1] < 1.57 ? 'neck2' : 'head', k: 0.011 });
        });
      },
    },
    {
      name: 'grips',
      surface: 'chitin',
      cell: 0.0066,
      gloss: 0.45,
      thin: true,
      sculpt(c) {
        for (const { joint, at, way, digit, leaf } of grips) {
          plate(
            c,
            add(at, times(way, 0.006)),
            add(at, times(way, 0.078)),
            across(way)[1],
            [
              [0, 0.0165, 0.0165],
              [0.25, 0.0155, 0.0155],
              [0.75, 0.0245, 0.0245],
              [1, 0.02, 0.02],
            ],
            { joint, edge: 0.008, paint: PEACH },
          );
          c.solid(digit, { joint, k: 0.004, paint: CORAL, flow: way });
          c.solid(leaf, { joint, k: 0.004, paint: PLUM, flow: way });
        }
        c.solid((_, y) => y, { cut: true, k: 0.003, joint: 'root' });
      },
      tint: (p, n, color) => {
        const s = spots(p[0], p[1], p[2], 0.01),
          dark = step(0.16, 0.06, color[0]);
        const to = mixed(mixed(coral, peach, 0.2 + 0.7 * step(0.42, 0.65, color[0])), rust, 0.7 * step(0.52, 0.7, s));
        return { color: mixed(to, [0.06, 0.018, 0.03], dark), shine: -0.4 * dark };
      },
    },
    {
      name: 'body',
      surface: 'chitin',
      cell: 0.0072,
      gloss: 0.5,
      sculpt(c) {
        calyx(c);
        shell = [c];
      },
      tint: (p, n, color) => shellTint(p, n, color, onShell(p, n)),
    },
    {
      name: 'head',
      surface: 'chitin',
      ...close(0.0046, HEADROOM),
      gloss: 0.5,
      sculpt(c) {
        skull(c);
        face = [c];
      },
      tint: (p, n, color) => shellTint(p, n, color, onFace(p, n)),
    },
    {
      name: 'eyes',
      surface: 'glass',
      ...close(0.004, HEADROOM),
      gloss: 0.3,
      under: ['head'],
      sculpt(c) {
        c.with({ joint: 'head', k: 0, paint: 0x401018 });
        for (const { at, azimuth, size } of lenses) c.ball(at, size, { turn: [0, azimuth, 0] });
      },
      trim: lensTrim,
    },
    {
      name: 'mouth',
      surface: 'horn',
      ...close(0.0038, [e(-0.06, 1.61, 0.03), e(0.06, 1.72, 0.12)]),
      gloss: 0.6,
      thin: true,
      sculpt(c) {
        c.with({ paint: 0x4a2230, k: 0.002 });
        // Broad blunt mandibles that shear leaves, and close like two hands.
        plate(
          c,
          e(0.0365, 1.6965, 0.0635),
          e(0.0015, 1.6535, 0.0905),
          [0.72, -0.12, 0.68],
          [
            [0, 0.0125, 0.0085],
            [0.4, 0.0165, 0.0085],
            [0.8, 0.0135, 0.0065],
            [1, 0.0085, 0.0045],
          ],
          { joint: 'jaw.l', both: true, bend: 0.0075, edge: 0.005, keel: 0.1 },
        );
        c.limb([e(0.02, 1.675, 0.062), e(0.027, 1.649, 0.073), e(0.021, 1.63, 0.082)], [0.0058, 0.0052, 0.0058], {
          joint: 'palp.l',
          both: true,
          paint: PEACH,
        });
      },
    },
    {
      name: 'collar',
      surface: 'glass',
      ...close(0.0048, COLLAR),
      gloss: 0.12,
      thin: true,
      sculpt(c) {
        // Glazed tiles that lap downward, like the planks of a boat.
        c.with({ paint: TEAL, joint: 'neck', k: 0.001 });
        [
          { y: 1.366, r: 0.0555, n: 10 },
          { y: 1.341, r: 0.068, n: 12 },
          { y: 1.311, r: 0.083, n: 14 },
        ].forEach(({ y, r, n }, row) => {
          const wide = ((Math.PI * r) / n) * 1.12;
          const tile = husk(
            [0, y + 0.0165, r - 0.0145],
            [0, y - 0.0195, r + 0.012],
            [0, 0.75, 1],
            [
              [0, wide * 0.86, 0.0045],
              [0.7, wide, 0.005],
              [1, wide * 0.72, 0.0045],
            ],
            { square: 0.004, edge: 0.004 },
          );
          c.solid(
            spokes(
              Array.from({ length: n }, (_, i) => ((i + (row % 2) / 2) / n) * 2 * Math.PI),
              tile,
            ),
            {
              joint: row === 2 ? 'thorax' : 'neck',
            },
          );
        });
      },
      tint(p, n, color) {
        // No two tiles leave the kiln in quite the same tone.
        const v = 0.55 + 0.9 * noise(p[0] * 55 + 3, p[1] * 34, p[2] * 55);
        return { color: [color[0] * v, color[1] * v, color[2] * v] };
      },
    },
    {
      name: 'brass',
      surface: 'metal',
      ...close(0.0042, COLLAR, BAND),
      gloss: 0.7,
      thin: true,
      sculpt(c) {
        c.with({ paint: BRASS, joint: 'neck', k: 0.001 });
        c.ring([0, 1.384, -0.0165], [0, 1, -0.1], 0.046, 0.0046, { squash: 1.6 });
        // A clasp with their three panels, and a band on one free limb.
        c.solid(disc([0, 1.345, 0.0775], [0, 0.75, 1], 0.0165, 0.005, 0.002), { joint: 'neck' });
        const { at, name } = limbs[2],
          way = unit(sub(at[3], at[2]));
        for (const spot of wristlet) c.ring(spot, way, 0.0262, 0.0045, { squash: 1.5, joint: 'c' + name });
      },
    },
  ],
  eyes: [],
  idle,
  views: [
    { label: 'Face', pose: [0, 1.732, 0.03, 0.42, 1.45, 0.86] },
    { label: 'Thorax', pose: [0, 1.12, 0.02, 0.7, 1.15, 1.35] },
    { label: 'Grips', pose: [-0.08, 1.4, 0.5, -0.35, 1.4, 1.05] },
  ],
};
