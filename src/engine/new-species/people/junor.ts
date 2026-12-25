import type { Body, Idle, Rgb } from '../../life/body';
import { softMax, add, mix, sub, times, unit, type Clay, type Solid, type V3 } from '../../life/clay';
import { noise } from '../../life/cloth';
import { mixed, step } from '../../life/paint';
import {
  close,
  cord,
  cross,
  curve,
  disc,
  elbow,
  husk,
  joined,
  plate,
  put,
  spokes,
  sway,
  wear,
  type Rib,
} from './arthropod';

// The Junor. The story says that they get about on mechanical limbs (ch 13,
// 1:58:56), eat mulch and love to talk about music, though they do not listen
// to it in company (ch 13, 1:59:04), speak in one level tone (ch 28, 5:42:06),
// and once tried to change their genes to escape the limits of their bodies
// (ch 26, 5:17:45). It never says what those bodies look like.
//
// Ours: all of the shape. A soft body with no bones and two stubs for arms sits
// in a cradle like half a shell, which stays level while four legs carry it.
// Broad eardrums, a crest that feels sound, and a pleated lip that rakes in mulch.
// The machine has two arms, and one of its fingers keeps a slow beat.
const H = 1.7;
const TEAL = 0x1f7a72,
  STEEL = 0x98a2a8,
  BRASS = 0xd2a550,
  RUBBER = 0x2b2523,
  LILAC = 0xa58fc0;
const DEG = Math.PI / 180;
const UP: V3 = [0, 1, 0];

// ── The cradle ──────────────────────────────────────────────────────────

/** The shell is part of a tall egg. */
const EGG = { y: 1.2, z: -0.01, r: 0.25, h: 0.62 };
const FLOOR = 0.79;
const egg: Solid = (x, y, z) => {
  const p = x / EGG.r,
    q = (y - EGG.y) / EGG.h,
    s = (z - EGG.z) / EGG.r;
  const a = Math.sqrt(p * p + q * q + s * s) || 1e-6,
    b = Math.sqrt((p / EGG.r) ** 2 + (q / EGG.h) ** 2 + (s / EGG.r) ** 2) || 1e-6;
  return (a * (a - 1)) / b;
};
const girth = (y: number) => EGG.r * Math.sqrt(Math.max(0.01, 1 - ((y - EGG.y) / EGG.h) ** 2));
/** A place on the outside of the shell. */
const onEgg = (deg: number, y: number, out = 0): V3 => [
  Math.sin(deg * DEG) * (girth(y) + out),
  y,
  EGG.z + Math.cos(deg * DEG) * (girth(y) + out),
];
/** Ten panels, low in front and high behind. Every second one is
 * thicker and closes over its neighbors. */
const TOPS = [0.985, 1.025, 1.175, 1.44, 1.625, 1.695];
const HALF = 21.5 * DEG,
  LIFT = 0.0095,
  THICK = 0.008,
  ROUND = 0.082;
function pane(n: number): Solid {
  const top = TOPS[Math.min(n, 10 - n)],
    lift = n % 2 ? LIFT / 2 : 0,
    [i, j] = [Math.sin(n * 36 * DEG), Math.cos(n * 36 * DEG)];
  return (x, y, z) => {
    const shell = egg(x, y, z) - lift;
    if (Math.abs(shell) > 0.07) return (Math.abs(shell) - 0.03) * 0.9;
    const pz = z - EGG.z,
      r = Math.hypot(x, pz),
      wide = HALF * r,
      round = Math.min(wide, ROUND);
    const beside = Math.atan2(Math.abs(x * j - pz * i), x * i + pz * j) * r;
    const u = beside - wide + round,
      v = y - top + round;
    const flat = Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - round;
    // Soft flutes, like those of a scallop.
    const flute = 0.0016 * Math.cos(beside * 105) * step(-0.01, -0.035, flat);
    const s = Math.abs(shell - flute) - THICK - lift;
    return softMax(softMax(s, flat, 0.008), FLOOR - y, 0.004) * 0.85;
  };
}
/** The same in the shader: `edge` is how far inside its panel a place is, and `beside` how far from the middle. */
const paneTrim = `
  vec2 w=vec2(p.x,p.z-(${EGG.z}));
  vec3 size=vec3(${EGG.r},${EGG.h},${EGG.r}),q=vec3(w.x,p.y-${EGG.y},w.y)/size;
  float egg=(length(q)-1.)*length(q)/length(q/size),r=length(w);
  float shell=step(abs(egg-.006),.03)*step(${FLOOR},p.y+.002);
  float a=atan(w.x,w.y),turn=${(72 * DEG).toFixed(5)},edge,beside;
  // The thick panels are seen wherever they are, and the others between them.
  for(int k=0;k<2;k++){
    float off=k==0?turn*.5:0.,n=floor((a-off)/turn+.5),mid=n*turn+off,which=abs(mod(mid/turn*2.+5.,10.)-5.);
    float top=${TOPS.map((t, i) => (i < 5 ? `which<${i}.5?${t}:` : `${t}`)).join('')};
    float wide=${HALF.toFixed(5)}*r,round_=min(wide,${ROUND});
    beside=(a-mid)*r;
    vec2 o=vec2(abs(beside)-wide+round_,p.y-top+round_);
    edge=round_-length(max(o,0.))-min(max(o.x,o.y),0.);
    if(edge>0.)break;
  }`;

// ── The legs ────────────────────────────────────────────────────────────

const HIP = 0.715,
  ANKLE = 0.088;
const legs = (
  [
    [42, 0.345, 0.385],
    [-42, -0.375, 0.325],
    [138, 0.375, -0.345],
    [-138, -0.34, -0.395],
  ] as const
).map(([deg, x, z], i) => {
  const out: V3 = [Math.sin(deg * DEG), 0, Math.cos(deg * DEG)];
  const hip = add(times(out, 0.19), [0, HIP, 0]),
    ankle: V3 = [x, ANKLE, z],
    knee = elbow(hip, ankle, 0.245, 0.735, add(times(out, 0.6), UP));
  const thigh = unit(sub(knee, hip)),
    shank = unit(sub(ankle, knee)),
    pin = unit(cross(thigh, shank));
  return {
    names: [`hip${i}`, `knee${i}`, `ankle${i}`] as const,
    out,
    hip,
    knee,
    ankle,
    pin,
    /** Away from the bend, across the thigh and across the shank. */
    over: cross(pin, times(thigh, -1)),
    ahead: cross(pin, times(shank, -1)),
  };
});

// ── The arms ────────────────────────────────────────────────────────────

const arms = [
  {
    side: 'l',
    shoulder: [0.284, 1.075, 0.005] as V3,
    elbow: [0.395, 0.875, 0.075] as V3,
    wrist: [0.3, 0.915, 0.335] as V3,
    way: unit([-0.42, 0.1, 0.9]),
    palm: unit([-0.35, 0.92, -0.2]),
    curl: 0.5,
  },
  {
    side: 'r',
    shoulder: [-0.284, 1.075, 0.005] as V3,
    elbow: [-0.405, 0.885, 0.06] as V3,
    wrist: [-0.31, 1.0, 0.31] as V3,
    way: unit([0.36, 0.3, 0.88]),
    palm: unit([0.75, -0.6, -0.1]),
    curl: 0.32,
  },
].map((arm) => {
  const upper = unit(sub(arm.elbow, arm.shoulder)),
    fore = unit(sub(arm.wrist, arm.elbow)),
    pin = unit(cross(upper, fore)),
    across = unit(cross(arm.way, arm.palm)),
    palm = cross(across, arm.way);
  // Two fingers above and a thumb below, each with two lengths.
  const fingers = (
    [
      [0.019, 1, 0],
      [-0.019, 1, 1],
      [0, -1, 2],
    ] as const
  ).map(([beside, up, n]) => {
    const lean = (by: number) => add(times(arm.way, Math.cos(by)), times(palm, -up * Math.sin(by)));
    const base = add(add(add(arm.wrist, times(arm.way, 0.062)), times(across, beside)), times(palm, -up * 0.017)),
      knuckle = add(base, times(lean(arm.curl * (n === 2 ? 1.1 : 0.75)), 0.05)),
      tip = add(knuckle, times(lean(-arm.curl * 0.7), 0.045));
    return { joint: `finger${n}.${arm.side}`, base, knuckle, tip };
  });
  return {
    ...arm,
    palm,
    pin,
    across,
    fingers,
    outer: cross(pin, times(upper, -1)),
    top: cross(pin, times(fore, -1)),
  };
});

const joints: Body['joints'] = {
  root: { at: [0, 0, 0] },
  hub: { at: [0, HIP, 0], parent: 'root' },
  cradle: { at: [0, 0.78, 0], parent: 'hub' },
  body: { at: [0, 1.0, 0], parent: 'cradle' },
  neck: { at: [0, 1.29, 0.01], parent: 'body' },
  head: { at: [0, 1.36, 0.03], parent: 'neck' },
  throat: { at: [0, 1.335, 0.07], parent: 'head' },
  lip: { at: [0, 1.372, 0.15], parent: 'head' },
  'stub.l': { at: [0.115, 1.19, 0.06], parent: 'body' },
  'stub.r': { at: [-0.115, 1.19, 0.06], parent: 'body' },
};
for (const { names, hip, knee, ankle } of legs) {
  joints[names[0]] = { at: hip, parent: 'hub' };
  joints[names[1]] = { at: knee, parent: names[0] };
  joints[names[2]] = { at: ankle, parent: names[1] };
}
for (const arm of arms) {
  joints[`shoulder.${arm.side}`] = { at: arm.shoulder, parent: 'cradle' };
  joints[`elbow.${arm.side}`] = { at: arm.elbow, parent: `shoulder.${arm.side}` };
  joints[`wrist.${arm.side}`] = { at: arm.wrist, parent: `elbow.${arm.side}` };
  for (const { joint, base } of arm.fingers) joints[joint] = { at: base, parent: `wrist.${arm.side}` };
}

// ── The one who sits in it ──────────────────────────────────────────────

/** The crest: five soft fronds on each side, from the brow back. */
const crest = [0, 1, 2, 3, 4].map((i) => {
  const t = i / 4,
    root: V3 = [0.022 + 0.04 * Math.sin(t * 2.2), 1.502 - 0.045 * t * t, 0.06 - 0.115 * t],
    long = 0.085 + 0.03 * Math.sin(Math.PI * (0.2 + 0.7 * t));
  const way = unit([0.3 + 0.35 * t, 1 - 0.42 * t, -0.28 - 0.5 * t]);
  const points = curve(
    [
      root,
      add(root, times(way, long * 0.45)),
      add(add(root, times(way, long * 0.85)), [0.008, 0, -0.014]),
      add(add(root, times(way, long)), [0.021, -0.008, -0.034]),
    ],
    3,
  );
  return { joint: `frond${i}.l`, root, points };
});
for (const { joint, root } of crest)
  for (const side of ['l', 'r'])
    joints[joint.replace(/.$/, side)] = {
      at: side === 'l' ? root : [-root[0], root[1], root[2]],
      parent: 'head',
    };
const EYE: V3 = [0.0655, 1.432, 0.1115],
  DRUM: V3 = [0.097, 1.408, 0.004],
  drumWay = unit([0.96, 0.08, -0.06]);

function flesh(c: Clay) {
  c.with({ joint: 'body', paint: LILAC, k: 0.05 });
  // The mantle hangs in pleats like a cloak, wider and wider to the hem.
  const bell: Solid = (x, y, z) => {
    const pz = z + 0.004,
      r = Math.hypot(x, pz),
      a = Math.atan2(x, pz);
    const t = Math.min(1, Math.max(0, (1.31 - y) / 0.3)),
      pleat = Math.cos(a * 10 + 0.9 * Math.sin(a * 2 + 0.7) + 1.1 * t);
    return softMax(r - 0.05 - 0.158 * Math.pow(t, 0.72) - 0.0085 * t * pleat, y - 1.3, 0.03) * 0.68;
  };
  c.solid(bell);
  c.limb(
    [
      [0, 1.2, -0.005],
      [0, 1.31, 0.01],
      [0, 1.385, 0.028],
    ],
    [0.09, 0.076, 0.078],
    { joints: ['body', 'neck'], k: 0.03 },
  );
  // Rolls of soft skin below the head.
  for (const [y, r, wide] of [
    [1.302, 0.072, 0.012],
    [1.272, 0.079, 0.012],
  ])
    c.ring([0, y, 0.01], [0, 1, 0.16], r, wide, { joint: 'neck', k: 0.01, squash: 0.9 });
  // Two short stubs, all that they have for arms.
  c.limb(
    [
      [0.085, 1.175, 0.05],
      [0.138, 1.118, 0.155],
      [0.152, 1.062, 0.222],
    ],
    [0.046, 0.034, 0.0215],
    { joint: 'stub.l', both: true, k: 0.035 },
  );
  // The mantle hangs over the rim of the cradle in front.
  const hem: Solid = (x, y, z) => {
    const pz = z - EGG.z,
      r = Math.hypot(x, pz),
      a = Math.atan2(x, pz),
      far = Math.abs(a);
    const wave = Math.sin(a * 11 + 0.6 * Math.sin(a * 3)),
      thick = 0.019 * step(1.5, 1.1, far) + 0.002 * wave - 0.012 * step(1.35, 1.6, far);
    const rise = 1.02 + 0.01 * wave + 0.16 * step(0.6, 1.5, far);
    return (Math.hypot(r - 0.219 - 0.008 * wave, (y - rise) * 0.8) - thick) * 0.62;
  };
  c.solid(hem, { k: 0.028 });
  // The head is broad and low, with no hard edge.
  c.with({ joint: 'head', k: 0.03 });
  c.ball([0, 1.425, 0.04], [0.106, 0.084, 0.098]);
  c.ball([0, 1.465, 0.005], [0.083, 0.055, 0.088]);
  c.ball([0, 1.384, 0.108], [0.064, 0.038, 0.05]);
  c.ball([0.068, 1.392, 0.08], [0.037, 0.034, 0.04], { both: true, k: 0.02 });
  c.ball([0, 1.334, 0.066], [0.063, 0.043, 0.058], { joint: 'throat', k: 0.03 });
  // Soft brows that rise toward the middle, and one fold under each eye.
  c.limb(
    [
      [0.03, 1.4715, 0.126],
      [0.066, 1.4655, 0.115],
      [0.098, 1.445, 0.072],
      [0.107, 1.422, 0.036],
    ],
    [0.0085, 0.0125, 0.0115, 0.007],
    { both: true, k: 0.016 },
  );
  c.ball(EYE, [0.0245, 0.021, 0.024], { cut: true, both: true, k: 0.012 });
  c.limb(
    [
      [0.037, EYE[1] - 0.026, 0.136],
      [0.068, EYE[1] - 0.0325, 0.127],
      [0.095, EYE[1] - 0.023, 0.094],
    ],
    [0.004, 0.0068, 0.0035],
    { both: true, k: 0.01 },
  );
  // Eardrums, wide and flat, each with a low rim.
  c.with({ k: 0.006 });
  put(c, (at) => disc(at(DRUM), at(drumWay), 0.0335, 0.0085, 0.006), { joint: 'head', both: true });
  put(c, (at) => disc(at(add(DRUM, times(drumWay, 0.0125))), at(drumWay), 0.0275, 0.0085, 0.005), {
    joint: 'head',
    both: true,
    cut: true,
    k: 0.003,
  });
  c.ball(add(DRUM, times(drumWay, 0.001)), [0.0065, 0.0075, 0.0075], { both: true, k: 0.01 });
  // Mouth and nostrils.
  c.limb(
    [
      [-0.05, 1.3655, 0.128],
      [-0.024, 1.3605, 0.1525],
      [0, 1.3625, 0.159],
      [0.024, 1.3605, 0.1525],
      [0.05, 1.3655, 0.128],
    ],
    [0.0025, 0.0042, 0.004, 0.0042, 0.0025],
    { cut: true, k: 0.006 },
  );
  c.limb(
    [
      [0.0125, 1.4, 0.158],
      [0.0185, 1.4045, 0.153],
    ],
    [0.0028, 0.0024],
    { cut: true, both: true, k: 0.004 },
  );
  // Nothing below the rim is ever seen.
  c.solid((_, y) => y - 0.96, { cut: true, k: 0.002, joint: 'body' });
}

// ── The machine ─────────────────────────────────────────────────────────

const rod = (a: V3, b: V3, r: number, q = r) => cord([a, mix(a, b, 0.5), b], [r, (r + q) / 2, q]);
/** Both ends of a pin through a joint. */
const caps = (at: V3, pin: V3, r: number, half: number, out: number) =>
  joined(
    at,
    out + r + half,
    disc(add(at, times(pin, out)), pin, r, half, 0.002),
    disc(add(at, times(pin, -out)), pin, r, half, 0.002),
  );

function steel(c: Clay) {
  c.with({ paint: STEEL, k: 0.0015, joint: 'hub' });
  // The hub: a drum, a waist and the housing of the gyros below.
  c.solid(
    joined(
      [0, 0.67, 0],
      0.2,
      disc([0, 0.722, 0], UP, 0.15, 0.03, 0.012),
      disc([0, 0.668, 0], UP, 0.128, 0.03, 0.01),
      disc([0, 0.62, 0], UP, 0.1, 0.034, 0.012),
      disc([0, 0.576, 0], UP, 0.072, 0.024, 0.016),
      disc([0, 0.785, 0], UP, 0.182, 0.0125, 0.005),
    ),
  );
  for (const { names, hip, knee, ankle, pin, over, ahead, out } of legs) {
    const [a, b, foot] = names;
    // An arm of the hub that ends in the drum of the hip.
    plate(
      c,
      [out[0] * 0.09, HIP, out[2] * 0.09],
      add(hip, times(out, -0.02)),
      UP,
      [
        [0, 0.055, 0.034],
        [1, 0.036, 0.026],
      ],
      { joint: 'hub', square: 0.014, edge: 0.007 },
    );
    c.solid(disc(hip, UP, 0.0445, 0.047, 0.006), { joint: a });
    // The thigh is two beams with room for the ram between them.
    const beam: Rib[] = [
      [0, 0.0085, 0.024],
      [0.5, 0.0085, 0.0175],
      [1, 0.0085, 0.026],
    ];
    const along = unit(sub(knee, hip));
    c.solid(
      joined(
        mix(hip, knee, 0.5),
        0.2,
        ...[1, -1].map((s) =>
          husk(
            add(hip, times(pin, 0.034 * s)),
            add(add(knee, times(pin, 0.034 * s)), times(along, 0.024)),
            over,
            beam,
            { square: 0.009, edge: 0.007 },
          ),
        ),
        rod(add(mix(hip, knee, 0.45), times(pin, 0.034)), add(mix(hip, knee, 0.45), times(pin, -0.034)), 0.007),
      ),
      { joint: a, flow: along },
    );
    c.solid(disc(knee, pin, 0.04, 0.0245, 0.005), { joint: b });
    // The shank carries the weight straight down.
    plate(
      c,
      add(knee, times(ahead, 0.002)),
      add(ankle, [0, 0.01, 0]),
      ahead,
      [
        [0, 0.0225, 0.032],
        [0.12, 0.023, 0.037, 0.036],
        [0.35, 0.021, 0.03, 0.028],
        [0.9, 0.0145, 0.0165],
        [1, 0.018, 0.019],
      ],
      { joint: b, square: 0.013, edge: 0.007 },
    );
    // The ram: its barrel hangs in the thigh, and its rod drives the shank.
    const top = add(mix(hip, knee, 0.2), times(over, -0.016)),
      end = add(mix(knee, ankle, 0.27), times(ahead, -0.034));
    c.solid(joined(mix(top, end, 0.3), 0.14, rod(top, mix(top, end, 0.56), 0.0135)), { joint: a, flow: sub(end, top) });
    c.solid(joined(end, 0.05, disc(end, pin, 0.0125, 0.012, 0.003), rod(end, add(end, times(ahead, 0.03)), 0.009)), {
      joint: b,
    });
    // A dished foot on a ball.
    const ground: V3 = [ankle[0], 0, ankle[2]];
    c.solid(
      joined(
        add(ground, [0, 0.03, 0]),
        0.1,
        disc(add(ground, [0, 0.028, 0]), UP, 0.063, 0.009, 0.007),
        disc(add(ground, [0, 0.043, 0]), UP, 0.04, 0.0095, 0.007),
        rod(add(ground, [0, 0.04, 0]), add(ground, [0, 0.07, 0]), 0.022, 0.017),
      ),
      { joint: foot },
    );
  }
  // Two jars of mulch on the back.
  for (const x of [0.052, -0.052]) c.solid(disc([x, 0.93, -0.292], UP, 0.0415, 0.085, 0.012), { joint: 'cradle' });
}
function armor(c: Clay) {
  c.with({ paint: STEEL, k: 0.0015 });
  for (const { side, shoulder, elbow: bend, wrist, pin, outer, top, way, palm, fingers } of arms) {
    const [a, b, hand] = ['shoulder', 'elbow', 'wrist'].map((n) => `${n}.${side}`),
      s = Math.sign(shoulder[0]);
    // A bracket on the shell carries the shoulder.
    c.solid(disc(add(shoulder, [-0.032 * s, 0, 0]), [1, 0, 0], 0.056, 0.013, 0.004), { joint: 'cradle' });
    c.solid(disc(shoulder, [1, 0, 0], 0.04, 0.026, 0.005), { joint: a });
    const along = unit(sub(bend, shoulder)),
      from = add(shoulder, [0.01 * s, 0, 0]);
    c.solid(
      joined(
        mix(from, bend, 0.5),
        0.17,
        ...[1, -1].map((n) =>
          husk(
            add(from, times(pin, 0.021 * n)),
            add(add(bend, times(pin, 0.021 * n)), times(along, 0.017)),
            outer,
            [
              [0, 0.0065, 0.022],
              [0.5, 0.0065, 0.0135],
              [1, 0.0065, 0.0185],
            ],
            { square: 0.0065, edge: 0.005 },
          ),
        ),
        rod(add(mix(from, bend, 0.3), times(outer, -0.012)), mix(from, bend, 0.92), 0.0095),
      ),
      { joint: a, flow: along },
    );
    c.solid(disc(bend, pin, 0.0245, 0.0135, 0.003), { joint: b });
    plate(
      c,
      bend,
      wrist,
      top,
      [
        [0, 0.0125, 0.0165],
        [0.2, 0.017, 0.021],
        [0.55, 0.0155, 0.0175],
        [0.9, 0.01, 0.0105],
        [1, 0.0135, 0.0135],
      ],
      { joint: b, square: 0.0095, edge: 0.005 },
    );
    // The hand: a palm with two fingers and a thumb.
    plate(
      c,
      add(wrist, times(way, 0.008)),
      add(wrist, times(way, 0.066)),
      palm,
      [
        [0, 0.0135, 0.0125],
        [0.5, 0.027, 0.0155],
        [1, 0.0275, 0.0165],
      ],
      { joint: hand, square: 0.0095, edge: 0.006 },
    );
    for (const { joint, base, knuckle, tip } of fingers)
      c.solid(
        joined(knuckle, 0.09, rod(base, knuckle, 0.0092, 0.0078), rod(knuckle, mix(knuckle, tip, 0.8), 0.0082, 0.007)),
        { joint, flow: sub(tip, base) },
      );
  }
}

function brass(c: Clay) {
  c.with({ paint: BRASS, k: 0.001, joint: 'cradle' });
  c.ring([0, FLOOR + 0.002, EGG.z], UP, girth(FLOOR) + 0.011, 0.0095, { squash: 1.3 });
  const bolts = (n: number, r: number, y: number, size: number) =>
    spokes(
      Array.from({ length: n }, (_, i) => ((i + 0.5) / n) * 2 * Math.PI),
      disc([0, y, r], [0, 0, 1], size, 0.007, 0.003),
    );
  c.solid(bolts(12, 0.128, 0.668, 0.0075), { joint: 'hub' });
  c.ring([0, 0.697, 0], UP, 0.137, 0.0065, { joint: 'hub' });
  c.ring([0, 0.6, 0], UP, 0.092, 0.006, { joint: 'hub' });
  // The bezel of the lamp.
  c.solid(disc([0, 0.722, 0.152], [0, 0, 1], 0.036, 0.011, 0.004, 0.022), { joint: 'hub' });
  for (const { names, hip, knee, ankle, pin, over, ahead } of legs) {
    const [a, b] = names;
    c.solid(
      joined(
        hip,
        0.08,
        disc(add(hip, [0, 0.05, 0]), UP, 0.0335, 0.007, 0.003),
        disc(add(hip, [0, 0.059, 0]), UP, 0.012, 0.006, 0.002),
        disc(add(hip, [0, -0.05, 0]), UP, 0.0335, 0.007, 0.003),
        disc(hip, UP, 0.0475, 0.0055, 0.002),
      ),
      { joint: a },
    );
    c.solid(caps(knee, pin, 0.0315, 0.0055, 0.046), { joint: a });
    c.solid(caps(knee, pin, 0.0125, 0.006, 0.053), { joint: a });
    c.solid(caps(mix(hip, knee, 0.45), pin, 0.0085, 0.0035, 0.044), { joint: a });
    const top = add(mix(hip, knee, 0.2), times(over, -0.016)),
      end = add(mix(knee, ankle, 0.27), times(ahead, -0.034));
    // The bright rod of the ram, and the gland that it slides in.
    c.solid(joined(mix(top, end, 0.75), 0.12, rod(mix(top, end, 0.5), end, 0.0062)), { joint: b, flow: sub(end, top) });
    c.solid(disc(mix(top, end, 0.565), sub(end, top), 0.0165, 0.007, 0.002), { joint: a });
    c.solid(disc(mix(knee, ankle, 0.9), sub(ankle, knee), 0.0185, 0.006, 0.002), { joint: b });
    c.ball(ankle, [0.0205, 0.0205, 0.0205], { joint: b });
  }
  for (const { side, shoulder, elbow: bend, wrist, pin, way, fingers, across } of arms) {
    const [a, b, hand] = ['shoulder', 'elbow', 'wrist'].map((n) => `${n}.${side}`),
      s = Math.sign(shoulder[0]);
    c.solid(
      joined(
        shoulder,
        0.08,
        disc(add(shoulder, [0.028 * s, 0, 0]), [1, 0, 0], 0.03, 0.006, 0.003),
        disc(add(shoulder, [0.036 * s, 0, 0]), [1, 0, 0], 0.0105, 0.006, 0.002),
        disc(add(shoulder, [-0.017 * s, 0, 0]), [1, 0, 0], 0.046, 0.0045, 0.002),
      ),
      { joint: a },
    );
    c.solid(caps(bend, pin, 0.0185, 0.004, 0.029), { joint: a });
    c.solid(caps(bend, pin, 0.0075, 0.004, 0.034), { joint: a });
    c.solid(disc(mix(bend, wrist, 0.92), sub(wrist, bend), 0.0155, 0.005, 0.002), { joint: b });
    c.ball(wrist, [0.0155, 0.0155, 0.0155], { joint: hand });
    for (const { joint, base, knuckle } of fingers) {
      c.solid(disc(base, across, 0.0105, 0.0115, 0.003), { joint: hand });
      c.solid(disc(knuckle, across, 0.0092, 0.01, 0.003), { joint });
    }
    c.solid(disc(add(wrist, times(way, 0.018)), way, 0.0165, 0.004, 0.002), { joint: hand });
  }
  // Cups that the stubs rest in. They read what the soft arms want.
  put(
    c,
    (at) =>
      husk(
        at([0.152, 1.03, 0.243]),
        at([0.152, 1.092, 0.2115]),
        [0, 0, 1],
        [
          [0, 0.022, 0.022],
          [0.25, 0.0315, 0.0315],
          [1, 0.0365, 0.0365],
        ],
        { cup: [0, 0.045], wall: 0.0115, edge: 0.005 },
      ),
    { joint: 'cradle', both: true },
  );
  // Lids and straps of the jars.
  for (const x of [0.052, -0.052]) {
    c.solid(disc([x, 1.018, -0.292], UP, 0.0435, 0.0075, 0.003));
    c.solid(disc([x, 1.03, -0.292], UP, 0.014, 0.008, 0.003));
    c.ring([x, 0.89, -0.292], UP, 0.0415, 0.0045, { squash: 1.6 });
    c.ring([x, 0.965, -0.292], UP, 0.0415, 0.0045, { squash: 1.6 });
  }
}

/** Enamel covers on legs and arms. Each lies over the one below it. */
function covers(c: Clay) {
  c.with({ paint: TEAL, k: 0.0008, joint: 'cradle' });
  for (let n = 0; n < 10; n++) c.solid(pane(n));
  // Below the rim the cup is full, since nobody can look in.
  c.solid((x, y, z) => softMax(egg(x, y, z) + 0.002, softMax(y - 0.945, FLOOR - y, 0.004), 0.004) * 0.85);
  for (const { names, hip, knee, ankle, over, ahead } of legs) {
    const lay = (joint: string, a: V3, b: V3, up: V3, from: number, to: number, rise: number, wide: number) =>
      plate(
        c,
        add(mix(a, b, from), times(up, rise)),
        add(mix(a, b, to), times(up, rise * 0.92)),
        up,
        [
          [0, wide * 0.8, 0.0085],
          [0.4, wide, 0.0095],
          [1, wide * 0.8, 0.0085],
        ],
        { joint, edge: 0.008, square: 0.009, bend: 0.004 },
      );
    lay(names[0], hip, knee, over, 0.5, 0.92, 0.0275, 0.042);
    lay(names[0], hip, knee, over, 0.22, 0.6, 0.0345, 0.043);
    lay(names[1], knee, ankle, ahead, 0.45, 0.76, 0.0225, 0.0265);
    lay(names[1], knee, ankle, ahead, 0.24, 0.53, 0.0315, 0.0325);
    lay(names[1], knee, ankle, ahead, 0.035, 0.31, 0.0405, 0.0375);
  }
  for (const { side, shoulder, elbow: bend, wrist, outer, top } of arms) {
    const lay = (joint: string, a: V3, b: V3, up: V3, rise: number, wide: number) =>
      plate(
        c,
        add(a, times(up, rise)),
        add(b, times(up, rise * 0.8)),
        up,
        [
          [0, wide * 0.82, 0.0068],
          [0.4, wide, 0.0078],
          [1, wide * 0.76, 0.0068],
        ],
        { joint, edge: 0.005, square: 0.0062, bend: 0.003 },
      );
    lay(`shoulder.${side}`, mix(shoulder, bend, 0.22), mix(shoulder, bend, 0.84), outer, 0.0225, 0.0285);
    lay(`elbow.${side}`, mix(bend, wrist, 0.42), mix(bend, wrist, 0.86), top, 0.0165, 0.0175);
    lay(`elbow.${side}`, mix(bend, wrist, 0.08), mix(bend, wrist, 0.52), top, 0.0245, 0.022);
  }
}

function rubber(c: Clay) {
  c.with({ paint: RUBBER, k: 0.001 });
  for (const { names, hip, knee, ankle, pin, over, ahead } of legs) {
    c.solid(disc([ankle[0], 0.0105, ankle[2]], UP, 0.07, 0.0115, 0.006), { joint: names[2] });
    // A cable from the hub over the hip and down into the shank.
    {
      const w = times(pin, 0.0475 * Math.sign(ankle[0] * ankle[2]));
      c.solid(
        cord(
          curve(
            [
              [hip[0] * 0.72 + w[0] * 0.5, HIP + 0.036, hip[2] * 0.72 + w[2] * 0.5],
              add(add(mix(hip, knee, 0.12), w), times(over, 0.034)),
              add(add(mix(hip, knee, 0.5), w), times(over, 0.004)),
              add(add(mix(hip, knee, 0.8), w), times(over, -0.034)),
              add(add(mix(knee, ankle, 0.1), times(w, 0.72)), times(ahead, -0.03)),
              add(add(mix(knee, ankle, 0.2), times(w, 0.3)), times(ahead, -0.014)),
            ],
            4,
          ),
          [0.0072, 0.0072],
        ),
        { joint: names[0] },
      );
    }
  }
  for (const { side, shoulder, elbow: bend, wrist, outer, top, pin, fingers } of arms) {
    c.solid(
      cord(
        curve(
          [
            add(shoulder, [0, -0.045, 0.02]),
            add(add(mix(shoulder, bend, 0.45), times(outer, -0.036)), times(pin, 0.012)),
            add(add(bend, times(outer, -0.04)), times(top, -0.012)),
            add(mix(bend, wrist, 0.35), times(top, -0.03)),
            add(mix(bend, wrist, 0.6), times(top, -0.01)),
          ],
          4,
        ),
        [0.0068, 0.0068],
      ),
      { joint: `shoulder.${side}` },
    );
    for (const { joint, knuckle, tip } of fingers)
      c.solid(rod(mix(knuckle, tip, 0.55), tip, 0.0088, 0.0082), { joint });
  }
  // Leads run from the cups down to the hub.
  for (const s of [1, -1])
    c.solid(
      cord(
        curve(
          [
            [0.152 * s, 1.036, 0.241],
            [0.155 * s, 0.99, 0.262],
            [...onEgg(38 * s, 0.9, 0.027)] as unknown as V3,
            [...onEgg(35 * s, 0.82, 0.03)] as unknown as V3,
            [0.09 * s, 0.745, 0.155],
            [0.075 * s, 0.725, 0.11],
          ],
          4,
        ),
        [0.0075, 0.0075],
      ),
      { joint: 'cradle' },
    );
}

// ── Color ───────────────────────────────────────────────────────────────

const spots = (x: number, y: number, z: number, wide: number) =>
  0.6 * noise(x / wide, y / wide, z / wide) + 0.4 * noise((x * 2.7) / wide, (y * 2.7) / wide, (z * 2.7) / wide);
const lilac: Rgb = [0.27, 0.2, 0.43],
  pale: Rgb = [0.55, 0.46, 0.62],
  violet: Rgb = [0.075, 0.035, 0.17],
  rose: Rgb = [0.55, 0.14, 0.2];
let soft: Clay[] = [],
  frame: Clay[] = [],
  shells: Clay[] = [],
  limbs: Clay[] = [],
  bright: Clay[] = [];
const onFlesh = wear(() => soft, 0.007),
  onSteel = wear(() => frame, 0.0055),
  onArms = wear(() => limbs, 0.0045),
  onShells = wear(() => shells, 0.0045),
  onBrass = wear(() => bright, 0.004);

function fleshTint(p: V3, n: V3) {
  const [x, y, z] = p,
    look = onFlesh(p, n),
    s = spots(x, y, z, 0.03),
    small = spots(x + 5, y, z, 0.009);
  const crown = step(1.42, 1.52, y + 0.25 * -z + 0.02),
    front = step(0.02, 0.12, z) * step(1.46, 1.36, y) * step(1.24, 1.3, y);
  let to = mixed(lilac, pale, 0.7 * front + 0.4 * step(0.2, -0.7, n[1]));
  to = mixed(to, violet, 0.8 * step(0.5 - 0.22 * crown, 0.66 - 0.18 * crown, s) * (1 - 0.75 * front));
  // Pale rings on the breast, like those of a cuttlefish.
  to = mixed(to, pale, 0.6 * step(0.6, 0.68, small) * (1 - front) * (1 - 0.5 * crown));
  // The drums and the hems of the mantle are thin, so the blood shows.
  const drum = Math.hypot(Math.abs(x) - DRUM[0], y - DRUM[1], z - DRUM[2]);
  to = mixed(to, rose, 0.85 * step(0.03, 0.022, drum) * (0.7 + 0.3 * Math.sin(drum * 900)));
  const low = Math.hypot(x, z);
  to = mixed(to, rose, 0.6 * step(0.21, 0.24, low) * step(1.07, 1.03, y));
  const mouth = Math.hypot((y - 1.362) * 1.6, z - 0.152, Math.max(0, Math.abs(x) - 0.045));
  to = mixed(to, rose, 0.5 * step(0.016, 0.003, mouth));
  to = mixed(to, violet, 0.55 * step(0.036, 0.024, Math.hypot(Math.abs(x) - EYE[0], y - EYE[1], z - EYE[2])));
  to = mixed(to, [0.06, 0.02, 0.08], 0.6 * look.deep);
  return { color: to, shine: 0.25 - 0.3 * look.deep };
}

function steelTint(p: V3, color: Rgb, look: { edge: number; deep: number }) {
  let to = mixed(color, times(color, 0.7) as Rgb, 0.7 * step(0.4, 0.75, spots(...p, 0.09)));
  to = mixed(to, [0.7, 0.72, 0.72], 0.4 * look.edge);
  to = mixed(to, [0.035, 0.027, 0.02], 0.75 * look.deep);
  return { color: to, shine: 0.15 * look.edge - 0.6 * look.deep };
}
/** Fine scratches, and dust that comes up from the floor. */
const steelTrim = `
  float scratch=smoothstep(.62,.8,soft(p*vec3(520.,38.,520.)))*soft(p*40.);
  c*=1.+.35*scratch; shine-=.2*soft(p*24.);
  float dust=smoothstep(.42,.03,p.y)*soft(p*55.);
  c=mix(c,vec3(.2,.17,.13),.5*dust); shine-=.5*dust;`;

const chain = legs.map(({ names, ankle }) => ({ chain: names, foot: [ankle[0], 0, ankle[2]] as V3 }));
const BEAT = 1.7;
const idle: Idle[] = [
  // The legs shift their weight, and the cradle evens it out.
  ...sway(joints, 'hub', { move: [0.007, 0, 0.004], turn: [0.004, 0.006, 0.009], every: 9.2 }, chain),
  ...sway(joints, 'hub', { move: [0, 0.005, 0], turn: [0.005, 0, 0], every: 5.1, from: 0.4 }, chain),
  { joint: 'cradle', turn: [-0.003, 0, -0.012], every: 9.2, from: 0.96 },
  { joint: 'body', swell: [0.014, 0.008, 0.018], every: 4.4 },
  { joint: 'throat', swell: [0.05, 0.05, 0.08], every: 4.4, from: 0.18 },
  { joint: 'neck', turn: [0.02, 0.05, 0.015], every: 11.3 },
  { joint: 'head', turn: [0.025, 0.09, 0.02], every: 11.3, from: 0.08 },
  { joint: 'head', turn: [0.02, 0, 0], every: 4.4, from: 0.1 },
  { joint: 'lip', turn: [0.12, 0, 0], every: 3.3 },
  { joint: 'stub.l', turn: [0.03, 0.02, 0], every: 5.7 },
  { joint: 'stub.r', turn: [0.03, -0.02, 0], every: 5.7, from: 0.3 },
  // The crest feels for sound, one frond after the other.
  ...crest.flatMap(({ joint }, i): Idle[] =>
    ['l', 'r'].map((side) => ({
      joint: joint.replace(/.$/, side),
      turn: [0.07, 0, side === 'l' ? -0.09 : 0.09],
      every: BEAT * 4,
      from: -0.09 * i,
    })),
  ),
  // Its habit: a steel finger keeps the beat of a piece that nobody else hears.
  { joint: 'finger0.r', turn: times(arms[1].across, 0.17) as V3, every: BEAT },
  { joint: 'finger1.r', turn: times(arms[1].across, 0.06) as V3, every: BEAT * 2, from: 0.1 },
  { joint: 'wrist.r', turn: times(arms[1].across, 0.05) as V3, every: BEAT * 2 },
  { joint: 'elbow.r', turn: [0.02, 0.012, 0], every: BEAT * 4 },
  { joint: 'shoulder.l', turn: [0.015, 0, 0.012], every: 7.9 },
  { joint: 'elbow.l', turn: [0.03, 0.02, 0], every: 7.9, from: 0.1 },
  { joint: 'wrist.l', turn: [0.03, 0, 0.06], every: 6.1 },
  ...[0, 1, 2].map((n): Idle => ({
    joint: `finger${n}.l`,
    turn: times(arms[0].across, n === 2 ? -0.07 : 0.07) as V3,
    every: 6.1,
    from: 0.1 * n,
  })),
];

export const junor: Body = {
  height: H,
  box: { lo: [-0.5, 0, -0.52], hi: [0.5, H + 0.01, 0.5] },
  joints,
  layers: [
    {
      name: 'flesh',
      surface: 'skin',
      cell: 0.0105,
      fine: [{ lo: [-0.14, 1.31, -0.05], hi: [0.14, 1.52, 0.2], cell: 0.0049 }],
      gloss: 0.85,
      sculpt(c) {
        flesh(c);
        soft = [c];
      },
      tint: fleshTint,
      trim: `
        // Veins under wet skin, and small pale grains on it.
        float vein=abs(soft(p*34.+soft(p*80.)*.9)-.5);
        c=mix(c,c*vec3(.72,.55,.86),.45*smoothstep(.05,.0,vein));
        vec3 g=cells(p*260.); float grain=smoothstep(.32,.12,g.x)*step(.45,g.z);
        c=mix(c,c*1.35+.02,.45*grain); raised+=.00022*grain; shine+=.12*soft(p*50.);`,
    },
    {
      name: 'fronds',
      surface: 'skin',
      ...close(0.005, [
        [-0.17, 1.33, -0.17],
        [0.17, 1.66, 0.19],
      ]),
      gloss: 0.85,
      thin: true,
      sculpt(c) {
        c.with({ paint: LILAC, k: 0.004, joint: 'head' });
        for (const { joint, points } of crest) {
          put(c, (at) => cord(points.map(at), [0.0095, 0.0078, 0.0062, 0.0052]), { joint, both: true });
          // Small leaves along both sides of each frond.
          for (let i = 2; i < points.length; i++) {
            const way = unit(sub(points[i], points[i - 1])),
              side = unit(cross(way, [0.5, 0.2, 0.8])),
              long = 0.0165 * Math.sin((Math.PI * (i + 1.2)) / (points.length + 1.6));
            for (const s of [1, -1])
              c.limb(
                [points[i], add(add(points[i], times(side, long * s)), times(way, long * 0.75))],
                [0.0042, 0.0034],
                {
                  joint,
                  both: true,
                  k: 0.003,
                },
              );
          }
        }
        // A pleated lip hangs over the mouth from cheek to cheek, as in a clam. It rakes in mulch.
        c.solid(
          (x, y, z) => {
            const px = x / 0.93,
              pz = (z - 0.066) / 1.02,
              r = Math.hypot(px, pz),
              a = Math.atan2(px, pz),
              side = Math.abs(a);
            const t = Math.min(1, Math.max(0, (1.382 - y) / 0.05));
            const out = 0.0815 + 0.006 * Math.sin(Math.PI * Math.min(1, t * 1.2)) + 0.007 * t * t;
            const s = Math.abs(r - out - 0.0021 * t * Math.cos(a * 27)) - 0.0048,
              low = 1.336 - 0.007 * step(0.1, 0.8, side) + 0.0026 * Math.cos(a * 13.5) + 0.03 * step(0.85, 1.25, side);
            return softMax(softMax(s, low - y, 0.006), Math.max(y - 1.383, (side - 1.2) * r), 0.008) * 0.72;
          },
          { joint: 'lip', k: 0.003 },
        );
      },
      tint(p) {
        const crown = p[1] > 1.42,
          far = crown ? step(1.52, 1.61, p[1] - 0.35 * p[2]) : 0.8 * step(1.368, 1.334, p[1]);
        return {
          color: mixed(mixed(lilac, pale, crown ? 0.25 : 0.45), crown ? [0.6, 0.12, 0.17] : violet, far),
          shine: 0.2,
        };
      },
    },
    {
      name: 'steel',
      surface: 'metal',
      cell: 0.0088,
      gloss: 0.6,
      sculpt(c) {
        steel(c);
        frame = [c];
      },
      tint: (p, n, color) => steelTint(p, color, onSteel(p, n)),
      trim: steelTrim,
    },
    {
      name: 'arms',
      surface: 'metal',
      cell: 0.0064,
      gloss: 0.6,
      thin: true,
      sculpt(c) {
        armor(c);
        limbs = [c];
      },
      tint: (p, n, color) => steelTint(p, color, onArms(p, n)),
      trim: steelTrim,
    },
    {
      name: 'enamel',
      surface: 'glass',
      cell: 0.0094,
      gloss: 0.42,
      sculpt(c) {
        covers(c);
        shells = [c];
      },
      tint(p, n, color) {
        const look = onShells(p, n),
          r = Math.hypot(p[0], p[2] - EGG.z);
        const inside =
          p[1] > FLOOR && Math.abs(egg(...p)) < 0.03 && (n[0] * p[0] + n[2] * (p[2] - EGG.z)) / (r || 1) < 0.12;
        // Teal outside, and like the inside of a sea shell within.
        const s = spots(...p, 0.12);
        let to = inside
          ? mixed([0.66, 0.55, 0.47], [0.5, 0.52, 0.55], step(0.35, 0.65, s))
          : mixed(color, times(color, 0.55) as Rgb, step(0.35, 0.7, s));
        // The enamel lies on brass, which shows where it has worn off.
        to = mixed(
          to,
          [0.62, 0.35, 0.1],
          (inside ? 0.15 : 0.85) * step(0.3, 0.7, look.edge + 0.5 * (spots(...p, 0.012) - 0.5)),
        );
        to = mixed(to, [0.012, 0.018, 0.018], 0.7 * look.deep);
        return { color: to, shine: -0.5 * look.deep };
      },
      trim: `
        ${paneTrim}
        // A gilded edge, a hairline inside it, and three rivets at the foot.
        float gilt=max(smoothstep(.0085,.0072,edge),line(edge-.0165,.0016)*step(${(FLOOR + 0.07).toFixed(3)},p.y))*shell;
        vec2 rivet=vec2(mod(beside+.0225,.045)-.0225,p.y-.832);
        float far=length(rivet),on=step(abs(beside),.06)*shell*step(.012,edge)*step(.004,egg);
        float stud=smoothstep(.0076,.0064,far)*on;
        c*=1.-.6*on*smoothstep(.0125,.0076,far);
        // An old break in one panel, closed with brass.
        float path=a+2.52-.5*(p.y-1.2)-.07*(soft(vec3(p.y*38.,1.,2.))-.5)-.03*(soft(vec3(p.y*190.,4.,2.))-.5);
        float seam=line(path*r,.0028)*step(abs(path),.4)*shell*step(0.,edge);
        gilt=max(gilt,max(stud,seam));
        c=mix(c,vec3(.72,.4,.1)*(.75+.5*soft(p*90.))*(1.+stud*(rivet.y*70.)),gilt); shine+=.1*gilt;
        // Fine crackle in the glaze, and dust low down.
        vec3 k=cells(p*85.); float crack=smoothstep(.045,.0,k.y-k.x);
        c*=1.-.16*crack*(1.-gilt); shine-=.25*soft(p*30.)+.4*smoothstep(.45,.05,p.y);
        c=mix(c,vec3(.2,.17,.13),.35*smoothstep(.4,.08,p.y)*soft(p*60.));`,
    },
    {
      name: 'brass',
      surface: 'metal',
      cell: 0.0063,
      gloss: 0.72,
      thin: true,
      sculpt(c) {
        brass(c);
        bright = [c];
      },
      tint(p, n, color) {
        const look = onBrass(p, n),
          s = spots(...p, 0.03);
        let to = mixed(color, [0.3, 0.16, 0.06], 0.7 * step(0.4, 0.7, s));
        to = mixed(to, [0.95, 0.72, 0.36], 0.6 * look.edge);
        to = mixed(to, [0.03, 0.02, 0.01], 0.8 * look.deep);
        return { color: to, shine: -0.5 * look.deep };
      },
    },
    {
      name: 'rubber',
      surface: 'hide',
      cell: 0.0078,
      gloss: 0.4,
      thin: true,
      sculpt: rubber,
    },
    {
      name: 'lamp',
      surface: 'glass',
      ...close(0.004, [
        [-0.04, 0.68, 0.12],
        [0.04, 0.76, 0.18],
      ]),
      thin: true,
      sculpt(c) {
        c.ball([0, 0.722, 0.151], [0.025, 0.025, 0.012], { joint: 'hub', paint: 0xb8fff0, k: 0 });
      },
    },
  ],
  eyes: [1, -1].map((s) => ({
    at: [EYE[0] * s, EYE[1], EYE[2]] as V3,
    r: 0.0245,
    look: unit([0.4 * s, -0.02, 1]),
    joint: 'head',
    iris: 0xb8742c,
    white: 0x24141f,
    pupil: 'bar' as const,
    size: 0.86,
    lid: 0x6c5a9a,
    open: [0.8, 0.82] as const,
  })),
  idle,
  views: [
    { label: 'Face', pose: [0, 1.435, 0.05, 0.42, 1.45, 0.92] },
    { label: 'Cradle', pose: [0, 1.17, 0.02, 0.75, 1.2, 1.75] },
    { label: 'Hand', pose: [-0.27, 1.0, 0.34, -0.25, 1.25, 0.75] },
    { label: 'Leg', pose: [0.22, 0.5, 0.22, 0.95, 1.35, 2] },
  ],
};
