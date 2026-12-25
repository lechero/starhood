import { person, type Tip } from '../../life/anatomy';
import type { Body } from '../../life/body';
import { add, mix, times, unit, type Clay, type Look, type Solid, type V3 } from '../../life/clay';
import { step } from '../../life/paint';

// What the two bird peoples have in common, because the story calls them
// almost the same (ch 13, 2:00:55). The story gives beaks, feathers and
// talons. That they stand on a raised heel, and have a short tail, is ours.

export const H = 1.7;
export const p = person({
  height: H,
  shoulders: 0.098,
  hips: 0.05,
  shoulderAt: 0.798,
  bulk: 0.62,
  carved: 0.1,
  waist: 0.94,
  neck: 0.9,
  arm: 1.02,
  hand: 1.06,
  fingers: 3,
});
const { shoulder, elbow, wrist, hip } = p.at;
export const leg = {
  hip,
  knee: [0.105, 0.575, 0.078] as V3,
  hock: [0.108, 0.262, -0.052] as V3,
  ball: [0.114, 0.031, 0.026] as V3,
};
export const joints: Body['joints'] = {
  ...p.joints,
  neck: { at: [0, 1.4, -0.03], parent: 'chest' },
  head: { at: [0, 1.555, -0.012], parent: 'neck' },
  throat: { at: [0, 1.55, 0.0], parent: 'neck' },
  crest: { at: [0, 1.676, -0.004], parent: 'head' },
  tail: { at: [0, 0.945, -0.1], parent: 'hips' },
  ...Object.fromEntries(
    [1, -1].flatMap((side) => {
      const s = side > 0 ? '.l' : '.r',
        at = ([x, y, z]: V3): V3 => [x * side, y, z];
      return [
        ['shin' + s, { at: at(leg.knee), parent: 'thigh' + s }],
        ['foot' + s, { at: at(leg.hock), parent: 'shin' + s }],
      ];
    }),
  ),
};

/** One cut through a beak: where along +Z, half its width, its top, its widest line and its bottom. */
export type Cut = readonly [z: number, wide: number, top: number, line: number, low: number];
/** A solid drawn through some cuts. `edge` under 2 gives it a ridge, over 2 makes it boxy. */
export function loft(cuts: readonly Cut[], edge = 2): Solid {
  const first = cuts[0][0],
    last = cuts[cuts.length - 1][0];
  const at = (z: number, a: number) => {
    let i = 0;
    while (i + 2 < cuts.length && z > cuts[i + 1][0]) i++;
    const b = cuts[i],
      c = cuts[i + 1],
      before = cuts[Math.max(0, i - 1)],
      after = cuts[Math.min(cuts.length - 1, i + 2)];
    const t = (z - b[0]) / (c[0] - b[0]),
      wide = c[0] - b[0];
    const m = ((c[a] - before[a]) / (c[0] - before[0])) * wide,
      n = ((after[a] - b[a]) / (after[0] - b[0])) * wide;
    const t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * b[a] + (t3 - 2 * t2 + t) * m + (3 * t2 - 2 * t3) * c[a] + (t3 - t2) * n;
  };
  return (x, y, z) => {
    const s = Math.min(last, Math.max(first, z)),
      off = z - s;
    const wide = Math.max(0.0008, at(s, 1)),
      line = at(s, 3),
      tall = Math.max(0.0008, y > line ? at(s, 2) - line : line - at(s, 4));
    const u = Math.abs(x) / wide,
      v = Math.abs(y - line) / tall;
    const r = (u ** edge + v ** edge) ** (1 / edge);
    let d = -Math.min(wide, tall);
    if (r > 1e-3) {
      const gu = (u / r) ** (edge - 1) / wide,
        gv = (v / r) ** (edge - 1) / tall;
      d = Math.max(d, (r - 1) / Math.hypot(gu, gv));
    }
    d *= 0.88;
    return off ? Math.hypot(off, Math.max(0, d)) : d;
  };
}

/** The opening for an arm: a smooth hole round the upper arm, larger by `more`. */
export function armhole(more = 0): Solid {
  const way = unit([elbow[0] - shoulder[0], elbow[1] - shoulder[1], elbow[2] - shoulder[2]]),
    from = add(shoulder, times(way, 0.072));
  return (x, y, z) => {
    const u = Math.abs(x) - from[0],
      v = y - from[1],
      w = z - from[2];
    const t = Math.max(0, u * way[0] + v * way[1] + w * way[2]);
    // Nothing of a vest belongs beyond the arm's own line.
    return Math.max(
      0.08 + more - Math.hypot(u - way[0] * t, v - way[1] * t, (w - way[2] * t) * 0.8),
      Math.abs(x) - 0.215,
    );
  };
}
/** Bare skin about an eye that looks along `look`: how far a place is from the middle, seen from ahead. */
export const about = (eye: V3, look: V3) => {
  const ahead = unit(look);
  return (x: number, y: number, z: number) => {
    const u = Math.abs(x) - eye[0],
      v = y - eye[1],
      w = z - eye[2];
    const t = u * ahead[0] + v * ahead[1] + w * ahead[2];
    return Math.hypot(u - t * ahead[0], v - t * ahead[1], w - t * ahead[2]);
  };
};
/** A solid with its edges rounded and all of it grown by `r`. */
export const round =
  (d: Solid, r: number): Solid =>
  (x, y, z) =>
    d(x, y, z) - r;

/** Body, neck and arms under the feathers. The arms end at the wrists and the legs above the heels. */
export function plumed(c: Clay, look: { body: number; arm: number; leg: number }) {
  p.torso(c, { coat: 0.62, paint: look.body });
  // A bird has a deep breast, and a mantle that slopes from the neck to the arms.
  c.ball([0, 1.2, 0.05], [0.108, 0.155, 0.08], { joint: 'chest', k: 0.06, coat: 0.62, paint: look.body });
  c.limb(
    [
      [0.012, 1.425, -0.034],
      [0.07, 1.372, -0.036],
      [0.135, 1.342, -0.026],
    ],
    [0.04, 0.046, 0.04],
    { joint: 'chest', k: 0.05, both: true, coat: 0.7, paint: look.arm, flow: [0.3, -1, 0] },
  );
  c.limb(
    [
      [0, 1.33, -0.02],
      [0, 1.43, -0.036],
      [0, 1.565, -0.014],
    ],
    [0.076, 0.054, 0.052],
    { joints: ['chest', 'neck'], k: 0.05, flow: [0, -1, 0], coat: 0.42, paint: look.body },
  );
  p.arms(c, { coat: 0.7, paint: look.arm });
  const on = (joint: string, k: number): Look => ({ joint, k, both: true, coat: 0.5, paint: look.leg });
  const { knee, hock } = leg;
  c.limb([hip, knee], [0.08, 0.05], on('thigh.l', 0.05));
  c.ball(add(mix(hip, knee, 0.42), [0.004, 0, -0.01]), [0.062, 0.16, 0.07], {
    ...on('thigh.l', 0.05),
    turn: [-0.22, 0, 0],
    flow: [0, -1, 0],
  });
  // The feathers of the shin end in a point above the heel.
  c.limb([knee, mix(knee, hock, 0.3), mix(knee, hock, 0.84)], [0.049, 0.044, 0.025], on('shin.l', 0.05));
  c.ball(add(mix(knee, hock, 0.27), [0.002, 0, -0.012]), [0.039, 0.115, 0.042], {
    ...on('shin.l', 0.05),
    turn: [0.36, 0, 0],
    flow: [0, -1, -0.35],
  });
  // The root of the tail.
  c.limb(
    [
      [0, 0.955, -0.06],
      [0, 0.922, -0.146],
    ],
    [0.05, 0.034],
    { joint: 'tail', k: 0.04, coat: 0.7, paint: look.arm, flow: [0, -0.7, -0.7] },
  );
}

export const EYE: V3 = [0.0445, 1.63, 0.047],
  LOOK: V3 = [0.84, 0.03, 0.54];
/** The head under its feathers: a deep skull, cheeks, a throat and sockets for eyes that look to the sides. */
export function head(c: Clay, paint: number, throat: V3) {
  const on = { joint: 'head', flow: [0, -0.12, -1] as V3, coat: 0.18, paint };
  c.ball([0, 1.621, 0.002], [0.063, 0.074, 0.084], { ...on, k: 0.035 });
  c.ball([0, 1.612, 0.048], [0.043, 0.046, 0.04], { ...on, k: 0.02 });
  c.ball([0.034, 1.587, 0.02], [0.034, 0.036, 0.05], { ...on, k: 0.02, both: true, flow: [0, -0.5, -1] });
  c.ball([0, 1.545, 0.032], throat, { ...on, k: 0.03, flow: [0, -1, -0.25], joint: 'throat' });
  c.ball([0, 1.575, -0.045], [0.05, 0.062, 0.046], { ...on, k: 0.04, flow: [0, -1, -0.5] });
  // Feathers run forward under the lower half of the beak.
  c.ball([0, 1.568, 0.062], [0.022, 0.014, 0.04], { ...on, k: 0.014, flow: [0, -0.4, -1] });
  c.ball(EYE, [0.024, 0.023, 0.024], { ...on, k: 0.008, cut: true, both: true });
}
/** Bare skin round the eyes, with a rim where the lids close. */
export function eyeSkin(c: Clay, feathers: Clay, wide = 0.0285) {
  const off = about(EYE, LOOK);
  c.over(feathers, 0.0022, { joint: 'head' });
  c.keep((x, y, z) => off(x, y, z) - wide - 0.0035 * step(0.02, -0.02, z - 0.04), 0.002);
  c.ring([EYE[0] + 0.0085, EYE[1], EYE[2] + 0.0055], LOOK, 0.0215, 0.0032, { both: true, k: 0.004 });
}
const vec = (v: V3) => `vec3(${v.map((n) => n.toFixed(4)).join()})`;
/** For the trim of that skin: fine rings about the eye. */
export const rings = `
  vec3 e=vec3(abs(p.x),p.yz)-${vec(EYE)},l=normalize(${vec(LOOK)});
  float far=length(e-l*dot(e,l))+.0012*soft(p*170.);
  float ring=(.5+.5*cos(far*2600.))*smoothstep(.0215,.0235,far)*step(p.z,.078);
  c*=1.-.35*ring; raised-=.0004*ring;
  c*=mix(1.,.55,smoothstep(.0235,.021,far)*step(far,.03));`;

/** Hands from the wrists and legs from the heels down, without a feather. */
export function scaled(c: Clay, look: Look = {}): { fingers: Tip[]; toes: Tip[] } {
  const side: Look = { ...look, both: true, coat: 0 };
  c.limb([mix(elbow, wrist, 0.7), wrist], [0.018, 0.0228], { ...side, joint: 'fore.l', k: 0.01 });
  const fingers = p.hands(c, { ...look, coat: 0 });
  const { knee, hock, ball } = leg;
  const on = (k: number): Look => ({ ...side, joint: 'foot.l', k });
  c.limb([mix(knee, hock, 0.62), hock], [0.017, 0.0215], { ...side, joint: 'shin.l', k: 0.01 });
  c.ball(add(hock, [0, 0.002, -0.006]), [0.0235, 0.029, 0.026], on(0.012));
  c.limb([hock, mix(hock, ball, 0.5), ball], [0.0195, 0.0165, 0.02], on(0.012));
  // The tendon behind stands clear of the bone.
  c.limb([add(hock, [0, 0.01, -0.02]), add(mix(hock, ball, 0.8), [0, 0.012, -0.014])], [0.009, 0.0085], on(0.012));
  const toes: Tip[] = [];
  for (const [angle, long, thick] of [
    [-0.36, 0.098, 0.0138],
    [0.1, 0.122, 0.0148],
    [0.56, 0.1, 0.0138],
    [Math.PI + 0.2, 0.062, 0.0132],
  ]) {
    const way: V3 = [Math.sin(angle), 0, Math.cos(angle)];
    const place = (t: number, y: number): V3 => {
      const q = add(ball, times(way, t * long + 0.008));
      return [q[0], y, q[2]];
    };
    const points = [place(0, 0.028), place(0.34, 0.0225), place(0.68, 0.0165), place(1, 0.0125)];
    c.limb(points, [thick * 1.15, thick, thick * 0.9, thick * 0.78], on(0.008));
    // A pad under every bone, and a knuckle over it.
    for (const i of [1, 2]) {
      c.ball(add(points[i], [0, 0.002, 0]), [thick * 1.16, thick * 1.12, thick * 1.16], on(0.006));
      c.ball(mix(points[i], points[i + 1], 0.55), [thick * 1.02, 0.009, thick * 1.1], {
        ...on(0.006),
      });
    }
    toes.push({ at: points[3], along: unit([way[0], -0.12, way[2]]), r: thick * 0.78, joint: 'foot.l' });
  }
  c.solid((_, y) => y, { cut: true, k: 0.004, joint: 'root' });
  return { fingers, toes };
}

/** The way the back of the arm faces as it is sculpted. */
const OUTWARD = unit([0.81, 0.58, 0]);
const facing = (n: V3, way: V3) => n[0] * way[0] + n[1] * way[1] + n[2] * way[2];
/**
 * The long feathers: a row along the hind edge of each forearm with shorter
 * ones over it, and a short tail. They grow only from the side that faces out.
 */
export function quills(c: Clay, look: { long: number; short: number; tail: number }) {
  const row = (back: V3, out: V3, coats: readonly number[], paint: number, flow: V3) =>
    coats.forEach((coat, i) => {
      // Close to the bone at the wrist, where the arm is thin.
      const at = (t: number) =>
        add(
          mix(elbow, wrist, 0.9 * t + 0.04),
          add([0, 0, -back[0] - (back[1] - back[0]) * t], times(OUTWARD, out[0] + (out[1] - out[0]) * t)),
        );
      c.limb([at(i / coats.length), at((i + 1) / coats.length)], [0.0056, 0.0056], {
        joint: 'fore.l',
        both: true,
        k: 0.004,
        coat,
        paint,
        flow,
      });
    });
  row(
    [0.036, 0.0255, 0],
    [-0.003, -0.002, 0],
    [0.6, 0.72, 0.8, 0.86, 0.86, 0.78, 0.66],
    look.long,
    [0.46, -0.76, -0.4],
  );
  row(
    [0.023, 0.015, 0],
    [0.016, 0.0125, 0],
    [0.36, 0.41, 0.44, 0.45, 0.43, 0.4, 0.34],
    look.short,
    [0.48, -0.78, -0.34],
  );
  // The tail: two rows across its root, each feather a little further out.
  for (const [y, z, coat, paint] of [
    [0.9, -0.1725, 1, look.tail],
    [0.926, -0.1735, 0.46, look.short],
  ])
    for (let i = -5; i < 5; i++) {
      const at = (n: number): V3 => [0.0074 * n, y - 0.0004 * n * n, z + 0.0008 * n * n];
      c.limb([at(i), at(i + 1)], [0.0072, 0.0072], {
        joint: 'tail',
        k: 0.004,
        coat: coat * (1 - 0.01 * (i + 0.5) ** 2),
        paint,
        flow: [0.06 * (i + 0.5), -0.88, -0.47],
      });
    }
}
/** Whether a place on those lumps may grow a feather: only on the face that looks out, and not on a round end. */
export const grows = (q: V3, n: V3) => {
  if (Math.abs(q[0]) < 0.1) return Math.abs(q[0]) < 0.036 && facing(n, [0, 0.47, -0.88]) > 0.62;
  const fore = add(wrist, times(elbow, -1)),
    t = facing(add([Math.abs(q[0]), q[1], q[2]], times(elbow, -1)), fore) / facing(fore, fore);
  return t > 0.05 && t < 0.93 && facing([Math.abs(n[0]), n[1], n[2]], OUTWARD) > 0.84;
};
/** The nearest place that lies `deep` under a surface. */
export function seat(c: Clay, at: V3, deep: number): V3 {
  let [x, y, z] = at;
  for (let i = 0; i < 4; i++) {
    const e = 0.004,
      d = c.at(x, y, z) + deep,
      n = unit([
        c.at(x + e, y, z) - c.at(x - e, y, z),
        c.at(x, y + e, z) - c.at(x, y - e, z),
        c.at(x, y, z + e) - c.at(x, y, z - e),
      ]);
    [x, y, z] = [x - n[0] * d * 0.9, y - n[1] * d * 0.9, z - n[2] * d * 0.9];
  }
  return [x, y, z];
}
/** The place on a body `y` meters up, seen from its middle at an angle from the front toward its left. */
export function face(c: Clay, y: number, angle: number, out = 0): V3 {
  let r = 0.3;
  for (let i = 0; i < 40; i++) {
    const d = c.at(r * Math.sin(angle), y, r * Math.cos(angle));
    if (d < 0.0004) break;
    r -= d * 0.8;
  }
  return [(r + out) * Math.sin(angle), y, (r + out) * Math.cos(angle)];
}

/**
 * For the trim of the bare limbs: small scales all over, and broad plates
 * across the front of the lower legs, along the toes and over the backs of
 * the hands. They fade before they can shimmer.
 */
export const plates = `
  float wide=fwidth(p.x)+fwidth(p.y)+fwidth(p.z),close=1.-smoothstep(.0012,.0032,wide);
  vec3 s=cells(p/.0046); float rim=smoothstep(.02,.32,s.y-s.x);
  c*=mix(.86,(.6+.4*rim)*(.88+.24*s.z),close); raised+=.0006*rim*close;
  vec3 q=vec3(abs(p.x),p.yz); float row=0.,on=0.;
  if(q.y<.3){
    vec2 toe=q.xz-vec2(${leg.ball[0].toFixed(4)},${leg.ball[2].toFixed(4)});
    float axis=mix(${leg.ball[2].toFixed(4)},${leg.hock[2].toFixed(4)},clamp((q.y-.03)/.23,0.,1.));
    float shank=step(.05,q.y);
    row=mix(length(toe)*105.,q.y*80.,shank);
    on=mix(smoothstep(.012,.022,length(toe))*smoothstep(.006,.014,q.y),smoothstep(-.002,.007,q.z-axis),shank);
  }else{
    vec3 hand=q-vec3(${wrist.map((v) => v.toFixed(4)).join()});
    row=length(hand)*112.; on=smoothstep(-.004,.006,dot(hand,vec3(.81,.58,0.))+.05*length(hand))*smoothstep(.045,.07,length(hand));
  }
  float edge=abs(fract(row)-.5)*2.,seam=smoothstep(.7,.97,edge)*close;
  c*=mix(1.,(1.2-.75*seam)*(.94+.14*fract(floor(row)*.618)),on); raised+=on*.0012*(1.-seam); shine+=.5*on*(1.-seam);`;

/** Turns for a leg so that its foot moves by `ahead` along the floor and stays flat. */
export function stride(side: 'l' | 'r', ahead: number): Record<string, V3> {
  const { knee, hock } = leg;
  const a = Math.hypot(knee[1] - hip[1], knee[2] - hip[2]),
    b = Math.hypot(hock[1] - knee[1], hock[2] - knee[2]);
  const angle = (y: number, z: number) => Math.atan2(z, -y);
  const to = [hock[1] - hip[1], hock[2] + ahead - hip[2]],
    far = Math.min(a + b - 1e-4, Math.hypot(to[0], to[1]));
  const lift = Math.acos((a * a + far * far - b * b) / (2 * a * far)),
    thigh = angle(to[0], to[1]) + lift;
  const kneeAt = [hip[1] - a * Math.cos(thigh), hip[2] + a * Math.sin(thigh)];
  const shin = angle(hip[1] + to[0] - kneeAt[0], hip[2] + to[1] - kneeAt[1]);
  // A turn about +X swings a hanging limb back, so forward is negative.
  const one = -(thigh - angle(knee[1] - hip[1], knee[2] - hip[2])),
    both = -(shin - angle(hock[1] - knee[1], hock[2] - knee[2]));
  return { ['thigh.' + side]: [one, 0, 0], ['shin.' + side]: [both - one, 0, 0], ['foot.' + side]: [-both, 0, 0] };
}
export { shoulder, elbow, wrist, hip };
