import type { Vec3 } from '../../../lib/astro/kepler';
import { partById } from '../../../lib/fitting/components';
import { random } from '../../../lib/world/random';
import { THIRD, craftModules, flareCells, lanceRings } from '../../fitting/parts/craft-bays';
import { madeFor } from './frame';
import { CLEAR } from './trapeze';

// What every module does when it fires, as plain data in the space of its bay:
// +X is downrange and +Z is away from the skin. Times count from the order to
// fire. Nothing in here knows three.js: effects.ts draws it, and a test can
// follow every round from its seat to the target and see that it meets no hull.
// Sizes and times are for the eye. What a module does is in the catalog.

/** A round that is pushed out of the bay cold, coasts, and then flies under its own power. */
export type Round = {
  /** What is drawn on the curve. A slug or a flare is only light. */
  body: 'own' | 'hostile' | 'none';
  /** The seat it leaves empty on its module. */
  seat?: number;
  lane: number;
  from: Vec3;
  /** How far the piston throws it. */
  push: Vec3;
  /** Two places that bend its way, from where the push ends. */
  bend: [Vec3, Vec3];
  to: Vec3;
  start: number;
  /** Seconds before the motor lights. */
  cold: number;
  flight: number;
  /** Above 1 it gathers speed, and below 1 it loses it. */
  ease: number;
  size: number;
};
/** Light that a round leaves behind. It hangs there and fades. */
export type Trail = {
  round: number;
  linger: number;
  width: number;
  /** How much wider it has grown at the end of its life. */
  grow: number;
  color: number;
  power: number;
  /** White at heart. */
  hot: number;
};
/** glow: a soft light. wave: a ring that spreads. ring: the same, standing across the line of fire. mark: a bracket round a target. */
export type GlowKind = 'glow' | 'wave' | 'ring' | 'mark';
export type Glow = {
  kind: GlowKind;
  at: Vec3;
  /** It rides on this round, at its motor. */
  round?: number;
  drift?: Vec3;
  start: number;
  rise: number;
  hold: number;
  fall: number;
  size: number;
  color: number;
  power: number;
  /** How white its middle is. A cloud of fire has none. */
  heart?: number;
  flicker?: true;
};
export type Beam = {
  from: Vec3;
  to: Vec3;
  start: number;
  rise: number;
  hold: number;
  fall: number;
  width: number;
  color: number;
};
/** A fan of light that turns with the head of a sensor pod. */
export type Sweep = { at: Vec3; radius: number; start: number; end: number; color: number };
export type Target = {
  at: Vec3;
  size: number;
  gone: number;
  /** Dark until this moment. */ found?: number;
  drift?: Vec3;
};
export type Shards = { at: Vec3; start: number; life: number; count: number; speed: number; size: number; way?: Vec3 };
export type Action = {
  rounds: Round[];
  trails: Trail[];
  glows: Glow[];
  beams: Beam[];
  sweeps: Sweep[];
  targets: Target[];
  shards: Shards[];
  /** When the last light is out, in seconds after the order. */
  seconds: number;
  /** The moment that shows it best, for a still. */
  still: number;
  /** When the last thing leaves the module. */
  last: number;
};

/** How high her own hull stands over the skin of the bay at this place. skyline.ts reads it from the hull. */
export type Skyline = (x: number, y: number) => number;
/** Every round stays this far from her own hull. */
const GAP = 0.3;
/** What a round tries when her hull is in its way: to climb over it, and to keep in its lane for longer. */
const ways = [0, 0.8, 1.6, 3, 5, 8, 12, 17, 24, 32]
  .flatMap((climb) => [1, 0.6, 0.25, 0].map((swing) => ({ climb, swing })))
  .sort((a, b) => a.climb + 4 * (1 - a.swing) - (b.climb + 4 * (1 - b.swing)));

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mix = (a: Vec3, b: Vec3, k: number): Vec3 => [
  a[0] + (b[0] - a[0]) * k,
  a[1] + (b[1] - a[1]) * k,
  a[2] + (b[2] - a[2]) * k,
];
const smooth = (t: number, from: number, to: number) => {
  const k = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
/** The push of a piston dies away with this many seconds. */
const COAST = 0.3;

/** When the motor of a round lights, and when it arrives. */
export const lights = (r: Round) => r.start + r.cold;
export const arrives = (r: Round) => r.start + r.cold + r.flight;
/** Where a round is. It waits at its seat before its start and stays at its end. */
export function roundAt(
  { from, push, bend: [b, c], to, start, cold, flight, ease }: Round,
  t: number,
  at: Vec3 = [0, 0, 0],
): Vec3 {
  const age = Math.max(0, t - start),
    k = push[0] || push[1] || push[2] ? 1 - Math.exp(-age / COAST) : 0;
  const f = Math.min(1, Math.max(0, (age - cold) / flight)) ** ease,
    g = 1 - f;
  // The curve runs from the end of the push, so what is left of it dies away under power.
  const p1 = 3 * g * g * f,
    p2 = 3 * g * f * f,
    p3 = f * f * f;
  for (let i = 0; i < 3; i++) at[i] = from[i] + push[i] * k + p1 * b[i] + p2 * c[i] + p3 * (to[i] - from[i] - push[i]);
  return at;
}

/** How far the moving piece of a module has turned, or slid, so long after the order to fire. */
export function moveAt(id: string, fired: number) {
  if (id === 'bay-rotary')
    return THIRD * (smooth(fired, 0.42, 0.82) + smooth(fired, 1.34, 1.74) + smooth(fired, 2.4, 2.9));
  if (id === 'bay-recon')
    return -LOOK * smooth(fired, -0.15, 0.3) + 2 * LOOK * smooth(fired, 0.35, 2.05) - LOOK * smooth(fired, 2.2, 2.9);
  if (id === 'bay-railpod')
    return SHOTS.reduce((sum, at) => {
      const t = fired - at;
      return t > 0 ? sum - 0.3 * Math.exp(-3.4 * t) * (1 - Math.exp(-70 * t)) : sum;
    }, 0);
  return 0;
}
/** Half of the angle that a sensor pod sweeps, and when a rail pod shoots. */
const LOOK = 0.45,
  SHOTS = [0.55, 1.45, 2.35];

const fire = 0xff8a2e,
  smoke = 0xc9c2c8,
  steel = 0xffc46a,
  violet = 0xb45cff,
  ice = 0x56d4ff,
  green = 0x2dffc0,
  red = 0xff3d22;

/**
 * What a module of this kind does. `real` is the meters of the bay that one of its own meters fills. With the `hull`
 * of a craft every round goes round what stands in its way, and a target that her own nose hides stands higher.
 */
export function actionOf(
  id: string,
  size: 'XS' | 'S',
  lanes: readonly number[] = [0],
  real = 1,
  hull: Skyline = () => -Infinity,
): Action {
  const [l] = madeFor[size],
    k = l / madeFor.XS[0],
    far = 8.5 * l,
    high = 0.105 * far;
  const action: Action = {
    rounds: [],
    trails: [],
    glows: [],
    beams: [],
    sweeps: [],
    targets: [],
    shards: [],
    seconds: 0,
    still: 1,
    last: 0,
  };
  const { rounds, trails, glows, beams, sweeps, targets, shards } = action;
  const module = craftModules[id];
  if (!module) return action;
  const long = partById(id)!.length;
  const roll = random(`bay:${id}`),
    near = () => 2 * roll() - 1;

  const glow = (
    at: Vec3,
    start: number,
    rise: number,
    fall: number,
    wide: number,
    color: number,
    more: Partial<Glow> = {},
  ) => glows.push({ kind: 'glow', at, start, rise, hold: 0, fall, size: wide, color, power: 1, ...more });
  const clear = ([x, y, z]: Vec3, gap = GAP) => z > hull(x, y) + gap;
  /** The same round on the nearest way that is clear of her hull. */
  const steer = (round: Round): Round => {
    const { from, push, to } = round,
      // Whatever comes for her is in the lane of the bay early, and whatever leaves stays in it.
      lane = round.body === 'hostile' ? to[1] - from[1] - push[1] : 0;
    for (const { climb, swing } of ways) {
      const bend = round.bend.map(([x, y, z]) => {
        return [x, lane + (y - lane) * swing, z + climb];
      }) as Round['bend'];
      const tried = climb || swing < 1 ? { ...round, bend } : round;
      let k = 0;
      while (k <= 32 && clear(roundAt(tried, round.start + ((arrives(round) - round.start) * k) / 32))) k++;
      if (k > 32) return tried;
    }
    return round;
  };
  /** A place beside or ahead of the bay, moved in and up until it is out of her hull and in sight of the bay. */
  const settle = (at: Vec3, lane: number, from: Vec3 = [0, lane, 1]): Vec3 => {
    for (const { climb, swing } of ways) {
      const tried: Vec3 = [at[0], lane + (at[1] - lane) * swing, at[2] + climb];
      let k = 1;
      while (k <= 64 && clear(mix(from, tried, k / 64))) k++;
      if (k > 64 && clear(tried, 1)) return tried;
    }
    return at;
  };
  const launch = (round_: Round, look: { width: number; linger: number; color?: number; motor?: number }) => {
    const round = steer(round_),
      i = rounds.push(round) - 1,
      lit = lights(round),
      { width, linger, color = fire, motor = 1 } = look;
    // A short flame, and the long gray line that it leaves.
    trails.push({ round: i, linger: 0.09, width: width * 1.5, grow: -0.6, color, power: 1, hot: 1 });
    trails.push({ round: i, linger: linger * 0.3, width: width * 1.1, grow: 0.5, color, power: 0.6, hot: 0.3 });
    trails.push({ round: i, linger, width: width * 0.9, grow: 3.4, color: smoke, power: 0.42, hot: 0 });
    glow(round.from, lit, 0.07, 0.12, width * 9 * motor, color, {
      round: i,
      hold: round.flight - 0.12,
      power: 0.75,
      flicker: true,
    });
    if (round.cold) glow(roundAt(round, lit), lit, 0.07, 0.35, width * 16 * motor, 0xffe2b8, { power: 0.8 });
    return arrives(round);
  };
  /** A warhead: a white heart, a ball of fire, a thin wave and what is left of the target. */
  const burst = (at: Vec3, start: number, wide: number, color = fire, pieces = 14) => {
    glow(at, start, 0.05, 0.34, wide * 0.5, 0xffe2b0);
    glow(at, start, 0.12, 0.95, wide * 1.45, color, { power: 1.4, heart: 0.2 });
    glow(at, start, 0.06, 0.7, wide * 1.5, 0xffd9b0, { kind: 'wave', power: 0.55 });
    if (pieces) shards.push({ at, start, life: 1.5, count: pieces, speed: wide * 0.9, size: 0.5 * k });
  };
  /** Sparks that leave a hole on the far side. */
  const spray = (at: Vec3, start: number, count: number, reach: number, color: number) => {
    for (let i = 0; i < count; i++) {
      const to = add(at, [reach * (0.5 + 0.5 * roll()), reach * 0.34 * near(), reach * 0.34 * near()]);
      const i_ = rounds.push({
        body: 'none',
        lane: 0,
        from: at,
        push: [0, 0, 0],
        bend: [mix([0, 0, 0], add(to, at, -1), 0.4), mix([0, 0, 0], add(to, at, -1), 0.8)],
        to,
        start,
        cold: 0,
        flight: 0.35 + 0.3 * roll(),
        ease: 0.6,
        size: 0,
      });
      trails.push({ round: i_ - 1, linger: 0.16, width: 0.09 * k, grow: -0.5, color, power: 0.9, hot: 0.7 });
    }
  };
  const target = (y: number, more: Partial<Target> = {}, x = 0, z = 0): Target => {
    const at: Vec3 = [far + x * k, y * k, high + z * k],
      t = { at, size: 1.9 * k, gone: Infinity, ...more };
    at[2] = Math.max(at[2], hull(at[0], at[1]) + 3 * k);
    targets.push(t);
    return t;
  };

  lanes.forEach((lane, n) => {
    const late = 0.14 * n,
      aside = (n - (lanes.length - 1) / 2) * 5;
    /** From the space of a module to that of its bay, as it hangs on the open trapeze. */
    const on = ([x, y, z]: Vec3): Vec3 => [x * real, lane + y * real, CLEAR + z * real];
    const muzzles = module.muzzles(long).map(on);

    if (id === 'bay-rack') {
      const seats = module.load!.seats(long).map(on);
      seats.forEach((from, i) => {
        const side = Math.sign(from[1] - lane) || 1,
          mark = target(aside + side * 3.1, {}, side * 2.5, side * 0.5),
          push: Vec3 = [0.1, side * 0.15, 1.75];
        const way = add(mark.at, add(from, push), -1);
        const hit = launch(
          {
            body: 'own',
            seat: i,
            lane: n,
            from,
            push,
            bend: [[0.16 * far, side * 0.6, 0.4], add(way, [-0.3 * far, side * 1.6, 0.8])],
            to: mark.at,
            start: late + 0.1 + 0.55 * i,
            cold: 0.46,
            flight: 1.2,
            ease: 1.9,
            size: real,
          },
          { width: 0.13, linger: 1.5 },
        );
        burst(mark.at, hit, 10);
        mark.gone = hit + 0.05;
      });
      action.still = 1.42;
    } else if (id === 'bay-rotary') {
      const marks = [-5, 0, 5].map((y, i) => target(aside + y, {}, [1, 5, -2][i], [0.7, -0.3, 0.3][i]));
      const [fore, aft] = module.load!.seats(long);
      const axis = module.move!(long).at;
      for (let i = 0; i < 6; i++) {
        const pair = i >> 1,
          mark = marks[[1, 0, 2][pair]],
          // The pair on top of the drum is the one that goes.
          from = on(add(axis, [(i % 2 ? aft : fore)[0], 0, fore[2]])),
          side = i % 2 ? 1 : -1,
          push: Vec3 = [0.2, side * 0.35, 2.7],
          way = add(mark.at, add(from, push), -1);
        const hit = launch(
          {
            body: 'own',
            seat: i,
            lane: n,
            from,
            push,
            bend: [[0.16 * far, side * 1.4, 0.6], add(way, [-0.32 * far, side * 3.4, 1.6])],
            to: add(mark.at, [-0.4, 0.5 * side, 0.3 * side]),
            start: late + 0.08 + 0.92 * pair + 0.2 * (i % 2),
            cold: 0.44,
            flight: 1.15,
            ease: 1.9,
            size: real,
          },
          { width: 0.17, linger: 1.5 },
        );
        burst(mark.at, hit, i % 2 ? 17 : 11, fire, i % 2 ? 16 : 5);
        if (i % 2) mark.gone = hit + 0.05;
      }
      action.still = 2.05;
    } else if (id === 'bay-swarm') {
      const marks = [-3, 3].map((y) => target(aside + y, {}, y, 0.2 * y));
      // From both ends of the pod to its middle, so that no dart crosses another at the mouth.
      const order = muzzles.map((_, i) => i).sort((a, b) => ((a * 7) % 24) - ((b * 7) % 24));
      order.forEach((cell, i) => {
        const wave = i < 12 ? 0 : 1,
          mark = marks[wave],
          from = muzzles[cell],
          turn = Math.PI * (0.06 + (0.88 * ((i * 5) % 12)) / 11),
          // A half circle away from the skin: the darts open like a hand and close on the target.
          wide = (2.6 + 4.6 * roll()) * 1.25,
          fan: Vec3 = [0, -Math.cos(turn) * wide, Math.sin(turn) * wide * 0.8],
          to = add(mark.at, [0.5 * near(), 1.3 * near(), 1.1 * near()]),
          way = add(to, from, -1);
        const hit = launch(
          {
            body: 'own',
            lane: n,
            from,
            push: [0, 0, 0],
            bend: [[0.2 * far, fan[1] * 0.22, 0.3 + fan[2] * 0.3], add(mix([0, 0, 0], way, 0.62), fan, 1.5)],
            to,
            start: late + 0.08 + wave * 1.3 + 0.055 * (i % 12),
            cold: 0,
            flight: 1.3 + 0.14 * roll(),
            ease: 1.35,
            size: real,
          },
          { width: 0.07, linger: 1, color: 0xffb070, motor: 1.1 },
        );
        glow(from, late + 0.08 + wave * 1.3 + 0.055 * (i % 12), 0.05, 0.14, 0.5, steel, { power: 0.6 });
        glow(to, hit, 0.05, 0.28, 3.2 + 1.6 * roll(), i % 3 ? fire : 0xffe0b0, { power: 0.8 });
        shards.push({ at: to, start: hit, life: 0.7, count: 2, speed: 6, size: 0.2 });
        if (i % 12 === 11) mark.gone = hit + 0.22;
      });
      for (const mark of marks) burst(mark.at, mark.gone - 0.04, 8.5);
      action.still = 1.12;
    } else if (id === 'bay-railpod') {
      SHOTS.forEach((at, i) => {
        const mark = target(aside + [-4.6, 4.6, 0][i], {}, [1, -1, 6][i], [0.6, 0.1, -0.5][i]),
          from = muzzles[i % 2],
          start = late + at;
        mark.at = settle(mark.at, lane, from);
        // The rails fill with light from the breech to the muzzle.
        for (let j = 0; j < 7; j++)
          glow(add(from, [(-1.9 + 0.3 * j) * real, 0, 0.06]), start - 0.42 + 0.05 * j, 0.1, 0.16, 0.3, ice, {
            hold: 0.26 - 0.05 * j,
            power: 0.7,
          });
        const way = add(mark.at, from, -1),
          i_ =
            rounds.push({
              body: 'none',
              lane: n,
              from,
              push: [0, 0, 0],
              bend: [mix([0, 0, 0], way, 1 / 3), mix([0, 0, 0], way, 2 / 3)],
              to: mark.at,
              start,
              cold: 0,
              flight: 0.07,
              ease: 1,
              size: 0,
            }) - 1;
        trails.push({ round: i_, linger: 0.24, width: 0.11, grow: 0.6, color: 0xfff0d0, power: 1, hot: 1 });
        trails.push({ round: i_, linger: 1.25, width: 0.055, grow: 2.4, color: fire, power: 0.75, hot: 0.2 });
        glow(from, start, 0.05, 0.2, 1.5, steel, { power: 0.85 });
        glow(add(from, [0.15, 0, 0]), start, 0.05, 0.42, 1.9, ice, { kind: 'ring', drift: [2.2, 0, 0], power: 0.8 });
        const hit = start + 0.07;
        glow(mark.at, hit, 0.05, 0.35, 5.2, steel);
        spray(add(mark.at, [0.9, 0, 0]), hit, 9, 12, 0xffc27a);
        shards.push({ at: mark.at, start: hit + 0.28, life: 1.6, count: 7, speed: 3.4, size: 0.5 });
        glow(mark.at, hit + 0.22, 0.1, 0.5, 5.5, fire, { power: 0.7 });
        mark.gone = hit + 0.3;
      });
      action.still = SHOTS[1] + 0.12;
    } else if (id === 'bay-decoy') {
      const cells = flareCells(long).map(on);
      cells.forEach((from, i) => {
        const side = i % 2 ? 1 : -1,
          start = late + 0.12 + 0.13 * (i >> 1) + 0.05 * (i % 2),
          free: Vec3 = [3.4 + 0.8 * (i >> 1) + near(), side * (1.9 + 0.55 * (i >> 1)), 3.7 + 0.7 * near()],
          rise = add(settle(add(from, free), lane, from), from, -1),
          i_ =
            rounds.push(
              steer({
                body: 'none',
                lane: n,
                from,
                push: [0, 0, 0],
                bend: [mix([0, 0, 0], rise, 0.3), add(mix([0, 0, 0], rise, 0.75), [0, 0, 0.6])],
                to: add(from, rise),
                start,
                cold: 0,
                flight: 3.2,
                ease: 0.5,
                size: 0,
              }),
            ) - 1;
        trails.push({ round: i_, linger: 0.9, width: 0.12, grow: 2.6, color: 0xffc890, power: 0.34, hot: 0 });
        glow(from, start, 0.09, 1.1, 1.25, 0xfff2d8, { round: i_, hold: 1.5 + 0.2 * near(), flicker: true });
        glow(from, start, 0.25, 1.4, 3.6, fire, { round: i_, hold: 1.2, power: 0.45, flicker: true });
      });
      // The jammer shouts ahead. Each ring is one band.
      const nose = on([0.5 * long, 0, 0.2]);
      for (let i = 0; i < 5; i++)
        glow(nose, late + 0.05 + 0.42 * i, 0.12, 1.5, 8.5, green, { kind: 'ring', drift: [12, 0, 1.3], power: 0.3 });
      if (!n)
        for (const i of [0, 1, 2]) {
          // They come for the ship, and turn to the light.
          const from = settle([far * 0.86, (i - 1) * 5, high * (1 + 0.16 * i)], lane),
            lure = settle(add(cells[4 * i], [6.2 + 1.3 * i, (i - 1) * 3.4, 3.4]), lane),
            way = add(lure, from, -1);
          const hit = launch(
            {
              body: 'hostile',
              lane: 0,
              from,
              push: [0, 0, 0],
              bend: [[-0.3 * far, -(i - 1) * 2, -0.25 * high], add(way, [0.16 * far, -(i - 1) * 4, -1.6])],
              to: lure,
              start: 0.1 + 0.16 * i,
              cold: 0,
              flight: 1.95 + 0.14 * i,
              ease: 1.1,
              size: 1,
            },
            { width: 0.11, linger: 1.3, color: red },
          );
          burst(lure, hit, 6.4, red, 8);
        }
      action.still = 1.55;
    } else if (id === 'bay-recon') {
      const head = on(add(module.move!(long).at, [0, 0, 0.07]));
      if (!n) sweeps.push({ at: head, radius: far * 0.95, start: 0.3, end: 2.2, color: green });
      for (let i = 0; i < 3; i++) glow(head, 0.35 + 0.6 * i, 0.1, 0.5, 1.1, green, { power: 0.6 });
      if (!n)
        for (const [i, [turn, way]] of (
          [
            [-0.26, 0.6],
            [-0.1, 0.9],
            [0.07, 0.62],
            [0.2, 0.84],
          ] as const
        ).entries()) {
          const d = far * way,
            at = settle([d * Math.cos(turn), d * Math.sin(turn), head[2] + d * TILT], lane),
            // The moment the head looks at it.
            found = 0.35 + 1.7 * ahead(0.5 + turn / (2 * LOOK));
          targets.push({ at, size: 1.8, gone: Infinity, found });
          glow(at, found, 0.06, 0.5, 5, green, { power: 0.8 });
          glow(at, found + 0.02, 0.12, 0.8, 5.2, green, { kind: 'mark', hold: 2.2 - 0.3 * i, power: 0.9 });
          glow(at, found, 0.08, 0.9, 11, green, { kind: 'wave', power: 0.5 });
        }
      action.still = 1.5;
      action.last = 2.2;
    } else if (id === 'bay-torpedo') {
      // A pair of them goes for one ship.
      const mark = targets[0] ?? target(0, { size: 4.6 * k }),
        from = on(module.load!.seats(long)[0]),
        push: Vec3 = [0.3, 0, 3.7],
        way = add(mark.at, add(from, push), -1);
      const hit = launch(
        {
          body: 'own',
          seat: 0,
          lane: n,
          from,
          push,
          bend: [[0.2 * far, 0, 0.7], add(way, [-0.35 * far, 0, 1.2])],
          to: add(mark.at, [-3.4 * k, aside * 0.5, 0]),
          start: late + 0.15,
          cold: 1.05,
          flight: 1.75,
          ease: 2.1,
          size: real,
        },
        { width: 0.34, linger: 1.9, color: 0x9fd4ff, motor: 1.15 },
      );
      // It bites, and then the whole target goes.
      glow(mark.at, hit, 0.08, 0.6, 26, 0xffe9c4);
      if (!n) {
        glow(mark.at, hit + 0.1, 0.3, 1.5, 50, fire, { power: 1.5, heart: 0.1 });
        glow(mark.at, hit + 0.16, 0.4, 1.9, 38, red, { power: 1.3, heart: 0.1 });
        glow(mark.at, hit + 0.06, 0.1, 1.15, 84, 0xcfe4ff, { kind: 'wave', power: 0.6 });
        glow(mark.at, hit + 0.28, 0.1, 1.3, 44, fire, { kind: 'wave', power: 0.4 });
        shards.push({ at: mark.at, start: hit + 0.06, life: 2.2, count: 30, speed: 15, size: 1.1 });
        spray(mark.at, hit + 0.05, 10, 26, 0xffc890);
        mark.gone = hit + 0.12;
      }
      action.still = 1.95;
    } else if (id === 'bay-lance') {
      const from = muzzles[0],
        mark = target(aside, { size: 2.6 * k });
      mark.at = settle(mark.at, lane, from);
      // The side of it that the beam meets.
      const hot = add(mark.at, [-2.2 * k, 0, 0]),
        lit = late + 1.3,
        out = lit + 1.45;
      lanceRings(long).forEach((x, i, all) => {
        const at = on([x, 0, 0.52]);
        glow(at, late + 0.1 + 0.13 * i, 0.16, 0.9, 1.5, violet, {
          hold: out - late - 0.3 - 0.13 * i,
          power: 0.5,
          flicker: true,
        });
        // A pulse that runs down the throat, three times, each one faster.
        for (const [j, at_] of [0.15, 0.62, 0.95].entries())
          glow(at, late + at_ + (i / all.length) * (0.42 - 0.1 * j), 0.05, 0.14, 1.1, 0xf3deff, { power: 0.9 });
      });
      glow(from, late + 0.5, lit - late - 0.5, 0.3, 2.3, violet, { power: 0.9 });
      glow(from, lit, 0.1, 0.4, 3.4, 0xf3deff, { hold: 1.2, power: 0.9, flicker: true });
      beams.push({ from, to: mark.at, start: lit, rise: 0.12, hold: 1.1, fall: 0.3, width: 0.44, color: violet });
      // The target takes the heat, runs like wax and comes apart.
      glow(hot, lit + 0.05, 1, 0.5, 19, fire, { power: 1, heart: 0.3 });
      glow(hot, lit + 0.08, 0.3, 0.5, 7, 0xe7c4ff, { hold: 0.9, flicker: true });
      for (let i = 0; i < 4; i++) spray(hot, lit + 0.25 + 0.27 * i, 4, 13, i % 2 ? violet : fire);
      burst(mark.at, lit + 1.22, 17, 0xff9a5c, 18);
      mark.gone = lit + 1.25;
      // What is left of the heat in the emitter.
      glow(add(from, [-0.3, 0, 0]), out - 0.1, 0.1, 1.9, 1.5, red, { power: 0.9 });
      glow(add(from, [-0.9, 0, 0]), out - 0.1, 0.1, 1.5, 1.2, red, { power: 0.6 });
      action.still = lit + 0.7;
      action.last = out;
    }
  });
  action.last = Math.max(
    action.last,
    ...rounds.filter((r) => r.lane < lanes.length && r.body !== 'hostile' && r.from[0] < l).map((r) => r.start),
  );
  action.seconds = Math.max(
    0,
    ...glows.map((g) => g.start + g.rise + g.hold + g.fall),
    ...trails.map((t) => arrives(rounds[t.round]) + t.linger),
    ...shards.map((s) => s.start + s.life),
    ...beams.map((b) => b.start + b.rise + b.hold + b.fall),
    ...sweeps.map((s) => s.end),
  );
  return action;
}
/** How far the plane that a sensor pod sweeps rises from the skin. */
export const TILT = 0.085;
/** The inverse of the smooth step, near enough: when the head has gone this share of its way. */
function ahead(share: number) {
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 24; i++) {
    const half = (lo + hi) / 2;
    if (half * half * (3 - 2 * half) < share) lo = half;
    else hi = half;
  }
  return (lo + hi) / 2;
}

/** How bright a glow is at a moment, from 0 to 1. */
export function shine({ start, rise, hold, fall }: Pick<Glow, 'start' | 'rise' | 'hold' | 'fall'>, t: number) {
  const age = t - start;
  if (age <= 0 || age >= rise + hold + fall) return 0;
  if (age < rise) return age / rise;
  return age < rise + hold ? 1 : (1 - (age - rise - hold) / fall) ** 1.5;
}

/** The same action over a real battle: without the targets of the range, what strikes them, and what comes from them. */
export function inBattle(action: Action): Action {
  const { rounds, trails, glows, beams, shards, targets } = action;
  const hostile = (i: number | undefined) => i !== undefined && rounds[i]?.body === 'hostile';
  // Whatever strikes one goes off within a few of its own lengths.
  const there = (at: Vec3) => targets.some((t) => Math.hypot(...add(at, t.at, -1)) < 3 * t.size);
  return {
    ...action,
    rounds: rounds.map((r) => (r.body === 'hostile' ? { ...r, body: 'none', size: 0 } : r)),
    trails: trails.filter((t) => !hostile(t.round)),
    glows: glows.filter((g) => !hostile(g.round) && (g.round !== undefined || (g.kind !== 'mark' && !there(g.at)))),
    beams: beams.filter((b) => !there(b.from)),
    shards: shards.filter((s) => !there(s.at)),
    targets: [],
  };
}
