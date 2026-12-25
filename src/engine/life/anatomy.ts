import type { Body } from './body';
import { add, mix, sub, times, unit, type Clay, type Look, type V3 } from './clay';

// The bones and muscles that upright peoples share, by the proportions of a
// human. Shares are of the height. A people changes the numbers it needs and
// always sculpts a head of its own.

export type Build = {
  height: number;
  /** Half the width across the shoulder joints. */
  shoulders?: number;
  /** Half the width across the hip joints. */
  hips?: number;
  /** Height of the shoulder joints and of the hip joints. */
  shoulderAt?: number;
  hipAt?: number;
  /** Muscle: 1 is a fit human. */
  bulk?: number;
  waist?: number;
  /** How far the muscles of the chest and the belly stand out. */
  carved?: number;
  neck?: number;
  /** Length of the arm and size of the hand against a human's. */
  arm?: number;
  hand?: number;
  /** Fingers without the thumb. */
  fingers?: number;
  foot?: number;
  /** A second pair of arms this far below the first, as a share of the height. */
  lower?: number;
};
/** Arms are sculpted held out, clear of the body, and come down on their joints. */
const OUT = 0.62;
/** The end of a finger or a toe, for a nail or a claw. */
export type Tip = { at: V3; along: V3; r: number; joint: string };

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Turn a direction toward another by an angle, in radians. */
export const lean = (from: V3, to: V3, angle: number): V3 => {
  const side = unit(sub(to, times(from, from[0] * to[0] + from[1] * to[1] + from[2] * to[2])));
  return unit(add(times(from, Math.cos(angle)), times(side, Math.sin(angle))));
};

export function person(build: Build) {
  const {
    height: H,
    shoulders = 0.108,
    hips = 0.05,
    shoulderAt = 0.815,
    hipAt = 0.515,
    bulk = 1,
    waist = 1,
    carved = 1,
    neck = 1,
    arm = 1,
    hand = 1,
    fingers = 4,
    foot = 1,
    lower,
  } = build;
  const h = (x: number, y: number, z: number): V3 => [x * H, y * H, z * H];
  const armAt = (drop: number, back: number) => {
    const s = shoulders - drop * 0.14,
      y = shoulderAt - drop,
      [sin, cos] = [Math.sin(OUT), Math.cos(OUT)];
    const long = 0.186 * arm,
      fore = 0.146 * arm;
    return {
      shoulder: h(s, y, -0.008 + back),
      elbow: h(s + long * sin, y - long * cos, -0.014 + back),
      wrist: h(s + (long + fore) * sin, y - (long + fore) * cos, 0.03 + back),
    };
  };
  const upper = armAt(0, 0),
    second = lower ? armAt(lower, 0.012) : undefined;
  const hip = h(hips, hipAt, 0),
    knee = h(hips * 1.12, hipAt * 0.535, 0.008),
    ankle = h(hips * 1.16, 0.046, -0.014),
    toe = h(hips * 1.42, 0.012, 0.088 * foot);
  const joints: Body['joints'] = {
    root: { at: [0, 0, 0] },
    hips: { at: h(0, hipAt + 0.03, 0), parent: 'root' },
    chest: { at: h(0, 0.66, -0.01), parent: 'hips' },
    neck: { at: h(0, shoulderAt + 0.015, -0.012), parent: 'chest' },
    head: { at: h(0, shoulderAt + 0.065, 0), parent: 'neck' },
  };
  const arms = [{ name: '', ...upper }, ...(second ? [{ name: '2', ...second }] : [])];
  for (const side of [1, -1]) {
    const s = side > 0 ? '.l' : '.r',
      at = ([x, y, z]: V3): V3 => [x * side, y, z];
    for (const a of arms) {
      joints[`upper${a.name}${s}`] = { at: at(a.shoulder), parent: 'chest' };
      joints[`fore${a.name}${s}`] = { at: at(a.elbow), parent: `upper${a.name}${s}` };
      joints[`hand${a.name}${s}`] = { at: at(a.wrist), parent: `fore${a.name}${s}` };
    }
    joints['thigh' + s] = { at: at(hip), parent: 'hips' };
    joints['shin' + s] = { at: at(knee), parent: 'thigh' + s };
    joints['foot' + s] = { at: at(ankle), parent: 'shin' + s };
  }

  /** Chest, belly, hips and neck. */
  function torso(c: Clay, look: Look = {}) {
    const m = 0.62 + 0.38 * bulk,
      wide = shoulders / 0.108;
    const on = (joint: string, k: number): Look => ({ k: k * H, flow: [0, -1, 0], ...look, joint });
    c.ball(h(0, hipAt - 0.002, -0.004), h(0.078 * (hips / 0.05), 0.058, 0.056), on('hips', 0.01));
    c.ball(h(0, hipAt + 0.075, 0.004), h(0.07 * waist, 0.075, 0.052 * waist), on('hips', 0.05));
    c.ball(h(0, 0.7, -0.008), h(0.086 * wide, 0.105, 0.062), on('chest', 0.045));
    c.ball(h(0, 0.765, -0.014), h(0.088 * wide, 0.05, 0.05), on('chest', 0.03));
    // Chest, broad back and the slope from neck to shoulder.
    c.ball(h(0.04 * wide, 0.738, 0.032), h(0.046 * wide, 0.034, 0.012 + 0.012 * m * carved), {
      ...on('chest', 0.02),
      both: true,
      turn: [0.12, 0.28, 0],
    });
    c.ball(h(0.058 * wide, 0.69, -0.036), h(0.036, 0.075, 0.026 * m), { ...on('chest', 0.03), both: true });
    c.limb(
      [h(0.018, shoulderAt + 0.042, -0.02), h(shoulders * 0.86, shoulderAt + 0.006, -0.014)],
      [0.021 * H * m, 0.022 * H * m],
      {
        ...on('chest', 0.026),
        both: true,
      },
    );
    c.limb(
      [h(0.006, shoulderAt - 0.004, 0.026), h(shoulders * 0.82, shoulderAt + 0.004, 0.006)],
      [0.009 * H, 0.01 * H],
      {
        ...on('chest', 0.016),
        both: true,
      },
    );
    // Belly muscles and the backs of the hips.
    c.ball(h(0.022, 0.612, 0.043), h(0.022, 0.06, 0.005 + 0.008 * m * carved), { ...on('hips', 0.018), both: true });
    c.ball(h(0.036, hipAt - 0.022, -0.036), h(0.04, 0.042, 0.036 * m), { ...on('hips', 0.022), both: true });
    c.limb(
      [h(0, shoulderAt - 0.02, -0.012), h(0, shoulderAt + 0.062, 0.002)],
      [0.036 * H * neck, 0.03 * H * neck],
      on('neck', 0.022),
    );
    // The line of the spine.
    c.limb([h(0, 0.78, -0.082), h(0, 0.66, -0.088), h(0, 0.57, -0.066)], [0.006 * H, 0.007 * H, 0.006 * H], {
      ...on('chest', 0.022),
      cut: true,
    });
  }

  function armOf(c: Clay, a: (typeof arms)[number], look: Look) {
    const { shoulder, elbow, wrist, name } = a,
      m = (0.6 + 0.4 * bulk) * (name ? 0.86 : 1),
      on = (joint: string, k: number): Look => ({ k: k * H, ...look, joint: joint + name + '.l', both: true });
    const r = (v: number) => v * H * m;
    c.limb([shoulder, elbow], [r(0.0275), r(0.0215)], on('upper', 0.03));
    c.ball(add(shoulder, h(0.008, -0.01, 0)), [r(0.031), r(0.045), r(0.033)], {
      turn: [0, 0, OUT],
      ...on('upper', 0.026),
      flow: [0, -1, 0],
    });
    c.ball(add(mix(shoulder, elbow, 0.55), h(0, 0, 0.013)), [r(0.0195), r(0.052), r(0.02)], {
      ...on('upper', 0.014),
      turn: [0, 0, OUT],
      flow: [0, -1, 0],
    });
    c.ball(add(mix(shoulder, elbow, 0.5), h(0.003, 0, -0.014)), [r(0.021), r(0.058), r(0.02)], {
      ...on('upper', 0.014),
      turn: [0, 0, OUT],
      flow: [0, -1, 0],
    });
    c.limb([elbow, mix(elbow, wrist, 0.32), wrist], [r(0.0205), r(0.0235), r(0.0145)], on('fore', 0.018));
    c.ball(add(mix(elbow, wrist, 0.26), h(0.008, 0, 0.004)), [r(0.017), r(0.042), r(0.02)], {
      ...on('fore', 0.014),
      turn: [-0.29, 0, OUT],
      flow: sub(wrist, elbow),
    });
  }

  function handOf(c: Clay, a: (typeof arms)[number], look: Look): Tip[] {
    const size = 0.108 * H * hand * (a.name ? 0.92 : 1),
      joint = `hand${a.name}.l`;
    const on = (k: number): Look => ({ k: k * size, ...look, joint, both: true });
    const along = unit(add(unit(sub(a.wrist, a.elbow)), [0, 0, 0.05])),
      palm = unit([-Math.cos(OUT), -Math.sin(OUT), 0.12]),
      thumbward = unit(cross(along, palm)).map((v) => (cross(along, palm)[2] < 0 ? -v : v)) as unknown as V3;
    const place = (d: number, t: number, p: number): V3 =>
      add(a.wrist, add(add(times(along, d * size), times(thumbward, t * size)), times(palm, p * size)));
    const tips: Tip[] = [];
    const spread = 0.42 / Math.max(3, fingers - 0.2);
    c.limb([a.wrist, place(0.3, 0, 0)], [0.13 * size, 0.15 * size], on(0.2));
    for (let i = 0; i < fingers; i++) {
      const t = (i - (fingers - 1) / 2) * -spread,
        middle = 1 - 0.11 * Math.abs(i - (fingers - 1) / 2 + 0.35),
        wide = 0.052 * (4.4 / (fingers + 0.6));
      const knuckle = place(0.5 * (0.93 + 0.07 * middle), t, 0);
      c.limb([place(0.12, t * 0.55, 0), knuckle], [0.075 * size, (wide + 0.016) * size], on(0.12));
      let from = knuckle,
        way = unit(add(along, times(thumbward, t * 0.5)));
      const bend = 0.2 + 0.09 * i;
      [0.23, 0.15, 0.11].forEach((l, s) => {
        way = lean(way, palm, bend * (s ? 1.25 : 1));
        const to = add(from, times(way, l * middle * size));
        c.limb([from, to], [(wide - 0.004 * s) * size, (wide - 0.004 * (s + 1)) * size], on(s ? 0.02 : 0.05));
        c.ball(from, [(wide + 0.005) * size, (wide + 0.005) * size, (wide + 0.005) * size], on(0.03));
        from = to;
      });
      tips.push({ at: from, along: way, r: (wide - 0.01) * size, joint });
    }
    // The thumb starts at the wrist and stands across the palm.
    const root = place(0.12, 0.13, 0.05),
      ball = place(0.33, 0.27, 0.11);
    c.limb([root, ball], [0.085 * size, 0.066 * size], on(0.12));
    const way = unit(add(along, add(times(palm, 0.24), times(thumbward, 0.14)))),
      bent = lean(way, palm, 0.22);
    const middle = add(ball, times(way, 0.17 * size)),
      end = add(middle, times(bent, 0.12 * size));
    c.limb([ball, middle, end], [0.06 * size, 0.056 * size, 0.046 * size], on(0.02));
    tips.push({ at: end, along: bent, r: 0.046 * size, joint });
    return tips;
  }

  function legs(c: Clay, look: Look = {}) {
    const m = 0.62 + 0.38 * bulk,
      r = (v: number) => v * H * m,
      on = (joint: string, k: number): Look => ({
        k: k * H,
        flow: [0, -1, 0],
        ...look,
        joint: joint + '.l',
        both: true,
      });
    c.limb([hip, knee], [r(0.047), r(0.0285)], on('thigh', 0.03));
    c.ball(add(mix(hip, knee, 0.45), h(0.004, 0, 0.018)), [r(0.036), r(0.095), r(0.031)], on('thigh', 0.02));
    c.ball(add(mix(hip, knee, 0.42), h(-0.002, 0, -0.021)), [r(0.033), r(0.088), r(0.028)], on('thigh', 0.02));
    c.ball(add(knee, h(0, 0.004, 0.012)), [r(0.021), r(0.026), r(0.018)], on('shin', 0.014));
    c.limb([knee, ankle], [r(0.0275), r(0.0165)], on('shin', 0.016));
    c.ball(add(mix(knee, ankle, 0.27), h(0.002, 0, -0.018)), [r(0.029), r(0.062), r(0.027)], on('shin', 0.018));
  }

  /** A bare foot with toes, or the last of a boot when `toes` is 0. */
  function feet(c: Clay, look: Look = {}, toes = 5): Tip[] {
    const on = (k: number): Look => ({ k: k * H, flow: [0, 0, 1], ...look, joint: 'foot.l', both: true });
    const heel = add(ankle, h(-0.001, -0.026, -0.018)),
      ball = mix(ankle, toe, 0.74);
    const flat = (v: V3, y: number): V3 => [v[0], y * H, v[2]];
    c.limb([ankle, flat(mix(ankle, toe, 0.36), 0.032)], [0.0175 * H, 0.0215 * H * foot], on(0.016));
    c.limb([flat(heel, 0.019), flat(ball, 0.0165)], [0.0185 * H, 0.0165 * H * foot], on(0.022));
    c.ball(flat(ball, 0.0165), h(0.029 * foot, 0.0155, 0.03 * foot), on(0.018));
    const tips: Tip[] = [];
    const ahead = unit(sub(flat(toe, 0), flat(ankle, 0))),
      across = unit(cross([0, 1, 0], ahead));
    for (let i = 0; i < toes; i++) {
      const t = (i - (toes - 1) / 2) / Math.max(1, toes - 1),
        r = (i ? 0.0078 : 0.0115) * H * foot * (4 / Math.max(3.4, toes));
      // The great toe stands on the inside.
      const from = add(flat(ball, 0.012), add(times(across, t * 0.043 * H * foot), times(ahead, 0.017 * H * foot))),
        to = add(from, times(ahead, (0.028 - 0.0035 * i) * H * foot));
      const end: V3 = [to[0], Math.max(r, 0.007 * H), to[2]];
      c.limb([from, end], [r * 1.15, r], on(0.006));
      tips.push({ at: end, along: ahead, r, joint: 'foot.l' });
    }
    // Everything stands on the floor.
    c.solid((_, y) => y, { ...on(0.004), cut: true, both: false, joint: 'root' });
    return tips;
  }

  /** Arms at the sides, with whatever else is asked on top. Radians about x, y and z. */
  function stance(more: Record<string, V3> = {}, near = 0.1): Record<string, V3> {
    const pose: Record<string, V3> = {};
    for (const { name } of arms)
      for (const [s, side] of [
        ['.l', 1],
        ['.r', -1],
      ] as const)
        pose[`upper${name}${s}`] = [0, 0, -side * (OUT - near - (name ? 0.1 : 0))];
    for (const [joint, turn] of Object.entries(more)) pose[joint] = add(pose[joint] ?? [0, 0, 0], turn);
    return pose;
  }
  const down = unit(sub(upper.elbow, upper.shoulder));
  /** Meters down the upper arms from the shoulder, on either side, or undefined for a place that is not on an arm. */
  function onArm(x: number, y: number): number | undefined {
    const u = Math.abs(x) - upper.shoulder[0],
      v = y - upper.shoulder[1];
    const along = u * down[0] + v * down[1];
    return along > 0 && u * -down[1] + v * down[0] > -0.045 * H ? along : undefined;
  }
  /** For a trim: how far down the arm a place is, in meters from the shoulder, and how far down the leg from the hip. */
  const vec = (v: V3) => `vec3(${v.map((n) => n.toFixed(4)).join()})`;
  const glsl = `
    vec3 q_=vec3(abs(p.x),p.yz);
    float arm_=dot(q_-${vec(upper.shoulder)},${vec(unit(sub(upper.wrist, upper.shoulder)))});
    bool onArm=arm_>.03&&q_.x>${(upper.shoulder[0] + 0.01).toFixed(4)}&&length(q_-${vec(upper.shoulder)}-arm_*${vec(unit(sub(upper.wrist, upper.shoulder)))})<${(0.055 * H).toFixed(4)};`;

  return {
    H,
    h,
    joints,
    stance,
    onArm,
    /** Gives a trim \`arm_\`, the meters from the shoulder, and \`onArm\`. */
    glsl,
    at: { ...upper, second, hip, knee, ankle, toe },
    torso,
    arms: (c: Clay, look: Look = {}) => arms.forEach((a) => armOf(c, a, look)),
    hands: (c: Clay, look: Look = {}) => arms.flatMap((a) => handOf(c, a, look)),
    legs,
    feet,
  };
}

/** Claws or nails on the ends of fingers and toes, on both sides. */
export function claws(c: Clay, tips: readonly Tip[], long: number, down: V3 = [0, -1, 0], look: Look = {}) {
  for (const { at, along, r, joint } of tips) {
    const mid = add(at, times(along, r * 0.5 + long * 0.45)),
      end = add(add(at, times(along, r * 0.4 + long)), times(down, long * 0.42));
    c.limb([add(at, times(down, -r * 0.25)), mid, end], [r * 0.72, r * 0.5, r * 0.08], {
      k: r * 0.4,
      ...look,
      joint,
      both: true,
    });
  }
}

/** Breathing, a slow look about and weight that shifts, for anybody who stands on two legs. */
export const standing = (breath = 4.4): Body['idle'] => [
  { joint: 'chest', swell: [0.012, 0.006, 0.03], turn: [-0.012, 0, 0], every: breath },
  { joint: 'neck', turn: [0.01, 0, 0], every: breath, from: 0.1 },
  { joint: 'head', turn: [0.03, 0.16, 0.015], every: 11.5 },
  { joint: 'hips', turn: [0, 0.018, 0.008], every: 9 },
  { joint: 'upper.l', turn: [0.014, 0, 0.01], every: breath, from: 0.15 },
  { joint: 'upper.r', turn: [0.014, 0, -0.01], every: breath, from: 0.15 },
];
