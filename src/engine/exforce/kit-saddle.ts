import { Matrix4 } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { post, wedge, type Metric } from './clamps';
import { standing, type Bay } from './docking';
import { HullBuilder, U, at, strand, tube, type P2, type P3 } from './parts';
import { dice, knob, lerp } from './kit-eco';

// Docking for the Jeraptha star carriers. A leg leaves the hull at the hip,
// bends at the knee and ends in a saddle, a long shell with a clamp in its
// middle. Saddles are drawn in metres about the face of the clamp, X ahead and
// Z towards the guest, so that they keep their true size on any carrier.

// The clamp stands this far above the highest thing on the saddle.
export const clearMetres = 22;

// A bay on a spine that runs along the keel line. `angle` is counted from
// straight up towards port. `floor` is where the room starts, in metres from
// the keel line, and `lean` the half angle to the next bay round the spine.
export function bayAt(
  id: string,
  name: string,
  metres: number,
  s: number,
  angle: number,
  { fore, aft, floor, lean, reach }: { fore: number; aft: number; floor: number; lean: number; reach: number },
): Bay {
  const out: Vec3 = [0, Math.sin(angle), Math.cos(angle)],
    r = ((floor + clearMetres) * 400) / metres;
  return {
    id,
    name,
    kind: 'clamp',
    at: [at(s), r * out[1], r * out[2]],
    out,
    ahead: [1, 0, 0],
    reach,
    room: { fore, aft, half: floor * Math.tan(lean), flare: Math.tan(lean), clear: clearMetres },
  };
}

export type Paints = { shell: number; crest: number; paint: number; metal: number; dark: number; trim: number; lit: number; lamp: number };
export type Saddle = Paints & {
  // Half the length and half the width of the shell, in metres.
  long: number;
  wide: number;
  // The number of the bay, in dots, as on a die.
  pips?: number;
  // To draw the mirror image, for a bay to starboard.
  flip?: boolean;
  // A saddle that has seen better days: lamps out, plates gone.
  worn?: boolean;
  seed?: number;
};

// How far the socket of the clamp reaches below the face, in metres.
export const heelMetres = 74;

export function saddle(b: HullBuilder, bay: Pick<Bay, 'at' | 'out' | 'ahead'>, host: number, o: Saddle) {
  const { long, wide, shell, crest, paint, metal, dark, trim, lit, lamp, worn = false } = o;
  const one = new HullBuilder(),
    m: Metric = (x, y, z) => [x, y, z],
    top = -clearMetres,
    roll = dice(o.seed ?? 1);
  const out = () => worn && roll() < 0.6;
  // The shell: a leaf, broad at the clamp, drooping to its two tips.
  const half = (x: number) => wide * Math.max(0, 1 - Math.abs(x / long) ** 2.4) ** 0.62,
    crown = (x: number, v = 0) => top - 2.6 - 7 * (x / long) ** 2 - 3.4 * v * v;
  const stops = [-0.995, -0.93, -0.8, -0.62, -0.42, -0.2, 0, 0.2, 0.42, 0.62, 0.8, 0.93, 0.995].map((t) => t * long);
  const across = [-1, -0.66, -0.3, 0, 0.3, 0.66, 1];
  one.shell(
    stops.map((x) => across.map((v): Vec3 => [x, v * half(x), crown(x, v)])),
    (j, i) => (i === 2 || i === 3 ? crest : worn && (j * 5 + i) % 7 === 3 ? metal : shell),
    { open: true },
  );
  for (const side of [-1, 1]) {
    const edge = (x: number, q: number, z: number): Vec3 => [x, side * (half(x) + q), crown(x, 1) + z];
    // A bright rim, a gallery of windows under it and the dark belly.
    one.patch(stops.map((x) => [edge(x, 0, 0), edge(x, 0.8, -0.7), edge(x, 0.5, -2.2)]), trim, 0.12);
    one.patch(stops.map((x) => [edge(x, 0.5, -2.2), edge(x, -0.8, -5.4)]), paint);
    one.patch(stops.map((x) => [edge(x, -0.8, -5.4), [x, side * half(x) * 0.6, crown(x) - 13], [x, 0, crown(x) - 15]] as Vec3[]), dark);
    for (let x = -long * 0.86; x < long * 0.86; x += 4.4) {
      if (Math.abs(x) < 19 || out() || roll() < 0.18) continue;
      const pane = (dx: number, z: number) => edge(x + dx, -0.12 + (z + 2.2) * 0.4 + 0.42, z);
      one.quad(pane(-1.1, -4.3), pane(1.1, -4.3), pane(1.1, -2.9), pane(-1.1, -2.9), lamp, 1.5);
    }
    // Lamps along the rim, so that a pilot sees the shape of the saddle.
    for (let k = 0; k <= 8; k++) {
      const x = lerp(-0.9, 0.9, k / 8) * long;
      if (Math.abs(x) < 16 || out()) continue;
      const [, y, z] = edge(x, -1.6, 0);
      post(one, m, [[z - 0.6, 1.1], [z + 1.2, 0]], k % 4 ? lit : trim, { n: 4, x, y, glow: 2 });
    }
    // Hoses on their drums, for water, air and fuel.
    for (const d of [-1, 1]) {
      if (worn && side * d < 0) continue;
      const x = d * (wide + 9),
        y = side * half(x) * 0.6,
        z = crown(x, 0.6);
      const wheel = (dy: number, r: number) => Array.from({ length: 8 }, (_, i): Vec3 => [x + r * Math.cos((i * Math.PI) / 4), y + side * dy, z + 2 + r * 0.55 * Math.sin((i * Math.PI) / 4)]);
      one.shell([wheel(-3.2, 0.1), wheel(-3.2, 4), wheel(-2.4, 2.8), wheel(2.4, 2.8), wheel(3.2, 4), wheel(3.2, 0.1)], (j) => (j === 2 ? trim : metal));
      strand(one, [[x, y, z + 3.4], [x + d * 7, y * 1.02, crown(x + d * 7, 0.6) + 0.9], [x + d * 22, y * 0.9, crown(x + d * 22, 0.55) + 0.7], [x + d * 34, y * 0.6, crown(x + d * 34, 0.4) + 0.7]], 0.75, d > 0 ? trim : paint, { n: 5 });
    }
    // Fenders on two rams at each place where a hull may touch.
    for (const x of [-0.6 * long, 0.6 * long]) {
      const y = side * half(x) * 0.62,
        z = crown(x, 0.62);
      for (const e of [-3, 3]) strand(one, [[x + e, y, z - 1], [x + e, y, top - 3.4]], 0.8, metal, { n: 5 });
      wedge(one, (a, c, h) => [x + a, y + c, h], [[top - 3.6, -6.4, 6.4, 2.3], [top - 2.4, -6.8, 6.8, 2.7], [top - 1.4, -6, 6, 2.1]], dark, metal);
    }
    // Ribs under the shell, from the socket to the rim.
    for (const x of [-0.7, -0.42, 0.42, 0.7].map((t) => t * long))
      strand(one, [[Math.sign(x) * 15, side * 9, top - 34], [x * 0.7, side * half(x) * 0.5, crown(x) - 18], [x, side * half(x) * 0.86, crown(x, 1) - 6]], [2.6, 2, 1.3], paint, { n: 6 });
  }
  // The lane: arrows of light that run to the clamp from both ends.
  for (const d of [-1, 1])
    for (let q = wide + 6; q < long * 0.9; q += 9) {
      if (out()) continue;
      const p = (dx: number, y: number): Vec3 => [d * (q + dx), y, crown(q + dx) + 0.35];
      for (const side of [-1, 1]) one.quad(p(0, 0), p(2.2, 0), p(4.6, side * 3), p(2.4, side * 3), q < wide + 20 ? trim : lit, 1.7);
    }
  // Two hooks at the ends of the leaf, the last joint of a beetle's foot.
  for (const d of [-1, 1])
    for (const side of [-1, 1]) {
      if (worn && d * side > 0) continue;
      strand(one, [[d * long * 0.9, side * 2.4, crown(long * 0.9) - 6], [d * (long + 5), side * 6, top - 15], [d * (long + 13), side * 9.6, top - 12], [d * (long + 15), side * 10.5, top - 4.5]], [3.6, 3, 1.9, 0.4], trim, { n: 6, glow: 0.08 });
    }
  // The socket that swallows the telescope, with a lit collar and a gold lip.
  post(one, m, [[-heelMetres, 8], [-heelMetres + 5, 14], [-52, 17, metal], [-49, 20, paint], [-34, 21, shell], [-29, 23.4, metal], [top - 3, 22.6, dark], [top - 2.6, 19.6]], dark, { n: 18 });
  post(one, m, [[top - 2.6, 19.6, trim], [top - 1.2, 18.8], [top - 1, 16.4, dark], [-60, 15.4]], trim, { n: 18 });
  for (let i = 0; i < 18; i++) {
    if (out()) continue;
    const a = (i * Math.PI) / 9,
      p = (r: number, w: number): Vec3 => [r * Math.cos(a) - w * Math.sin(a), r * Math.sin(a) + w * Math.cos(a), top - 2.45];
    one.quad(p(19.9, -1.7), p(22, -1.9), p(22, 1.9), p(19.9, 1.7), i % 3 ? lit : lamp, 1.8);
  }
  for (let i = 0; i < 6; i++) {
    const a = ((i + 0.5) * Math.PI) / 3,
      [c, s] = [Math.cos(a), Math.sin(a)];
    strand(one, [[23 * c, 23 * s, -30], [21.6 * c, 21.6 * s, -46], [15.6 * c, 15.6 * s, -64]], 1.7, i % 2 ? metal : trim, { n: 5 });
  }
  // The gangway, folded flat beside the clamp: a pleated tunnel, a lit mouth.
  const way = wide + 1;
  for (let i = 0; i < 6; i++) wedge(one, m, [[top - 6, -way - 4 - i * 4.2, -way - 0.6 - i * 4.2, 3.4], [top - 1.2 - (i % 2) * 0.8, -way - 4 - i * 4.2, -way - 0.6 - i * 4.2, 3]], i % 2 ? metal : paint);
  wedge(one, m, [[top - 7, -way - 31, -way - 25.6, 5], [top - 0.8, -way - 30, -way - 25.6, 4.4]], shell);
  one.quad([-way - 31, -2.4, top - 5.8], [-way - 31, 2.4, top - 5.8], [-way - 30.3, 2.4, top - 2], [-way - 30.3, -2.4, top - 2], lamp, 1.7);
  // The dock master sits under the rim, behind a long window.
  const cabin = half(0) * 0.92;
  wedge(one, (x, y, z) => [x, cabin + y, z], [[-46, -9, 9, 4.5], [-41, -13, 13, 7.4], [-33, -14, 14, 8], [-29, -11, 11, 6]], shell);
  one.quad([-12.6, cabin + 7.94, -39.6], [12.6, cabin + 7.94, -39.6], [13, cabin + 8.12, -35.4], [-13, cabin + 8.12, -35.4], lamp, 1.5);
  for (const d of [-1, 1]) one.quad([d * 13.4, cabin - 4, -39.6], [d * 13.4, cabin + 6, -39.6], [d * 13.8, cabin + 6, -35.4], [d * 13.8, cabin - 4, -35.4], lamp, 1.4);
  strand(one, [[5, cabin + 2, -30], [5, cabin + 2, top - 1.5]], 0.5, metal, { n: 4 });
  // Her number, in dots down the middle of the shell.
  const pips = o.pips ?? 0;
  for (let i = 0; i < pips; i++) {
    const x = long * 0.32 + (Math.floor(i / 3) + 1) * 7.4,
      y = ((i % 3) - 1) * 5.6;
    post(one, m, [[crown(x, y / half(x)) - 0.5, 2], [crown(x, y / half(x)) + 0.8, 1.8], [crown(x, y / half(x)) + 0.8, 0]], trim, { n: 6, x, y, glow: 0.6 });
  }
  b.graft(one, standing(bay, host).multiply(new Matrix4().makeScale(1, o.flip ? -1 : 1, 1)));
}

// The leg under a saddle. Points are [y, z] in thousandths, drawn for the port
// side; `heel` is where it meets the socket. `r` is its radius at the hip.
export type Limb = Paints & { hip: P2; knee: P2; heel: P2; r: number; rake?: number; torn?: 'heel' | 'knee' };
export function limb(b: HullBuilder, s: number, side: number, o: Limb) {
  const { r, rake = 0, paint, metal, dark, trim, lit, crest } = o;
  const put = (ds: number, [y, z]: P2): P3 => [s + ds, side * y, z],
    mix = (p: P2, q: P2, t: number): P2 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  const hip = put(-rake, o.hip),
    knee = put(-rake * 0.35, o.knee),
    heel = put(0, o.heel);
  const mid = (p: P3, q: P3, t: number): P3 => [lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)];
  // The hip in its socket, and the thigh with an armoured back.
  knob(b, hip, r * 1.5, metal, 0, 9);
  tube(b, [hip, mid(hip, knee, 0.45), knee], [r * 1.05, r * 1.18, r * 0.82], paint, { n: 8, flat: 1.3, up: [1, 0, 0] });
  tube(b, [mid(hip, knee, 0.2), mid(hip, knee, 0.5), mid(hip, knee, 0.8)], [r * 0.95, r * 1.34, r * 0.95], crest, { n: 8, flat: 1.22, up: [1, 0, 0] });
  // Lit rings where the lifts stop.
  for (const t of [0.17, 0.83]) tube(b, [mid(hip, knee, t - 0.012), mid(hip, knee, t + 0.012)], r * 1.19, lit, { n: 8, flat: 1.28, up: [1, 0, 0], glow: 1.3 });
  if (o.torn === 'knee') {
    // Cut off, with the cables hanging out.
    knob(b, knee, r * 0.85, dark, 0, 7);
    const [ky, kz] = o.knee;
    for (const [d, y, z] of [[-0.6, 1.4, -2.4], [0.2, 2.2, -1.2], [0.9, 1.2, -3.2]])
      tube(b, [knee, put(d * r, [ky + y * r * 0.6, kz + r * 0.5]), put(d * r * 1.8, [ky + y * r, kz + z * r * 0.6]), put(d * r * 2, [ky + y * r * 0.9, kz + z * r])], r * 0.13, d > 0 ? dark : metal, { n: 4 });
    return;
  }
  // The knee: a drum on its axle, with a cap on each end.
  for (const [q, w, hue] of [[1.2, 0.8, metal], [0.96, 1.16, trim], [0.6, 1.32, dark]] as const) tube(b, [[knee[0] - r * w, knee[1], knee[2]], [knee[0] + r * w, knee[1], knee[2]]], r * q, hue, { n: 10, cap: hue });
  // The shin runs into the socket. Two rams and a bundle of lines go with it.
  tube(b, [knee, mid(knee, heel, 0.4), heel], [r * 0.8, r * 0.98, r * 0.72], paint, { n: 8, flat: 1.25, up: [1, 0, 0] });
  tube(b, [mid(knee, heel, 0.24), mid(knee, heel, 0.5), mid(knee, heel, 0.76)], [r * 0.8, r * 1.1, r * 0.8], crest, { n: 8, flat: 1.2, up: [1, 0, 0] });
  for (const d of [-1, 1]) {
    const low = put(d * r * 1.35 - rake * 0.8, mix(o.hip, o.knee, 0.25)),
      high = put(d * r * 1.05, mix(o.knee, o.heel, 0.62));
    tube(b, [low, mid(low, high, 0.55)], r * 0.32, metal, { n: 6 });
    tube(b, [mid(low, high, 0.5), high], r * 0.19, trim, { n: 5 });
  }
  if (o.torn) {
    knob(b, heel, r * 0.8, dark, 0, 7);
    for (const [d, k] of [[-0.6, 1.6], [0.2, 2.3], [0.8, 1.2]]) tube(b, [heel, mid(knee, heel, 1.2).map((v, i) => v + (i ? 0 : d * r)) as P3, [heel[0] + d * r * 2, heel[1] + side * r * k * 0.4, heel[2] - r * k]], r * 0.12, d > 0 ? dark : metal, { n: 4 });
  }
}

// Where the heel of a leg goes for a bay: [y, z] of the foot of the socket.
export const heelOf = (metres: number, angle: number, floor: number): P2 => {
  const r = ((floor + clearMetres - heelMetres + 4) * 400) / metres / U;
  return [r * Math.sin(angle), r * Math.cos(angle)];
};
