import { Color, Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, U, at, ball, finish, hoop, strand, tube, turned } from '../parts';
import { Smooth, blush, dawn, deep, dice, frost, glow, lilac, look, nacre, pearl, plain, sheen, type Form, type Patch, type Plane, type Silk, type Tint } from '../kit-elder';

// The Elder starship: one long pebble of pearl with no join in it. She has
// three looks. Closed, there is nothing to see but a fold as fine as a hair and
// the silk of the skin, whose lines part round the hollow in her back as wood
// grain parts round a knot. Awake, the fold opens all the way round her and the
// two shells stand apart over a core of light. Dead, she is broken in two and
// dark. Our own design. One unit is four metres.

// Where the fold runs: the angle from the crown at each station. It is high at
// the bow, falls below the waist amidships and climbs again to the stern.
const line = (t: number) => Math.PI / 2 + 0.34 * Math.sin(Math.PI * (2.1 * t - 0.55));
const soft = (x: number, r: number) => Math.sqrt(x * x + r * r) - r;

// The pebble. `inset` draws the same form that many units further in, without
// the fold. `whole` leaves the fold out as well, for the pieces of a wreck.
const pebble =
  (inset = 0): Form =>
  (t, a) => {
    const swell = Math.max(0, Math.sin(Math.PI * t ** 1.16)) ** 1.06,
      x = (200 - inset) * Math.cos(Math.PI * t);
    const c = Math.sin(a),
      d = Math.cos(a),
      e = 2 / 2.25;
    const y = (66 - inset) * swell * Math.sign(c) * Math.abs(c) ** e;
    // A broad shallow hollow runs down the back, as if worn by a hand, and a
    // longer one under the belly.
    const worn = 1 - 0.17 * Math.exp(-(((x - 52) / 84) ** 2) - (y / 24) ** 2),
      cupped = 1 - 0.24 * Math.exp(-(((x + 14) / 118) ** 2) - (y / 30) ** 2);
    const z = d > 0 ? (37 - inset) * worn * d ** e : -(25 - inset) * cupped * (-d) ** e;
    // Two long shoulders rise out of the bow, turn in over the back and are
    // gone before the stern. They are the only edges she has.
    const turn = Math.abs(Math.atan2(c, d)),
      rise = Math.sin(Math.PI * Math.min(1, t * 1.22)) ** 1.4,
      shoulder = 0.062 * rise * Math.exp(-soft(turn - (1.16 - 0.62 * t), 0.05) / 0.2);
    const keel = 0.045 * Math.sin(Math.PI * t) ** 2 * Math.exp(-soft(turn - (2.26 + 0.3 * t), 0.06) / 0.22);
    // The fold: a narrow valley, a few metres deep.
    const fold = inset ? 0 : 1.15 * Math.exp(-(((turn - line(t)) * 46) ** 2) / 5) * Math.sin(Math.PI * t) ** 0.5;
    const k = 1 + shoulder + keel,
      r = Math.hypot(y, z * swell) || 1;
    return [x, y * k * (1 - fold / r), z * swell * k * (1 - fold / r)];
  };
const outer = pebble(),
  inner = pebble(5);

// ---- The silk. Its lines follow the mesh, so each is one row of points wide.

// The lines crowd towards the fold and open out over the back.
const flow = (u: number, t: number) => {
  const v = u - (0.55 / (2 * Math.PI)) * Math.sin(2 * Math.PI * u),
    w = 2 * v - 1;
  // Round the hollow they stand aside.
  const x = 200 * Math.cos(Math.PI * t);
  return 0.5 + 0.5 * (w + 0.3 * Math.exp(-(((x - 52) / 56) ** 2)) * w * (1 - w * w) ** 2);
};
// Every second line is dark. How strongly, and which of the two, swings in
// rings that spread from the middle of the back and of the belly. That is what
// two thin layers do that lie almost, but not quite, on each other.
const silk =
  (cols: number, mid = 52): Silk =>
  (p, t, _a, u) => {
    const i = Math.round(u * cols),
      v = 2 * u - 1,
      far = Math.hypot((p.x - mid) * 0.46, v * 58) + 5 * Math.sin(p.x * 0.031 + v * v * 4),
      ring = Math.cos((2 * Math.PI * far) / 19),
      veil = (0.5 + 0.5 * Math.sin(p.x * 0.021 + 1.9)) * Math.min(1, 0.35 + far / 40);
    return ((i % 2 ? -0.5 : 0.5) * ring + 0.3 * ring) * veil * Math.min(1, Math.sin(Math.PI * t) * 1.5) ** 1.6;
  };
const upper = { rows: 128, cols: 112, edge: (t: number): [number, number] => [-line(t), line(t)], flow },
  lower = { rows: 116, cols: 100, edge: (t: number): [number, number] => [line(t), 2 * Math.PI - line(t)], flow };
const skin = (o: Patch, mid?: number): Tint => nacre(1, { silk: silk(o.cols!, mid), inner: 0.28 });

const closed = () => {
  const m = new Smooth();
  m.sheet(Smooth.sample(outer, skin(upper), upper));
  m.sheet(Smooth.sample(outer, skin(lower, -14), lower));
  return m.geometry();
};

// ---- Awake.

// The upper shell lifts and the lower one falls, both a little more at the bow.
const hinge = (pitch: number, lift: number) =>
  new Matrix4()
    .makeTranslation(-200, 0, lift)
    .multiply(new Matrix4().makeRotationY(-pitch))
    .multiply(new Matrix4().makeTranslation(200, 0, 0));
const raised = hinge(0.044, 10),
  lowered = hinge(-0.026, -9);

const inside = new Color(0x4a3d7c),
  warm = new Color(dawn);
// The lining is dark. The light of the core lies on it and thins out towards
// the ends, and fine threads of it run from bay to bay.
const lining: Tint = (p, _n, _t, _a, u) => {
  const near = Math.exp(-((p.x / 125) ** 2)),
    vein = (0.5 + 0.5 * Math.cos(u * 60 + Math.sin(p.x * 0.09) * 2.4)) ** 8;
  return { color: inside.clone().lerp(warm, 0.16 * near + 0.5 * vein * near), glow: near * (0.1 + 0.42 * vein) };
};

const mix = (p: Vec3, q: Vec3, f: number): Vec3 => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
// The cut edge of a shell, grown in layers like a real pearl, with light
// between two of them. `lean` is how far a layer falls back into the wall.
const layers: [depth: number, lean: number][] = [[0, 0], [0.1, -0.05], [0.24, -0.05], [0.26, 0.55], [0.4, 0.55], [0.42, -0.02], [0.6, -0.02], [0.62, 0.4], [0.7, 0.4], [0.72, 0.05], [1, 0.3]];
const strata = [look(pearl), look(blush), look(deep), look(dawn, 1.25), look(deep), look(lilac), look(deep), look(dawn, 0.7), look(deep), look(frost)];
function rim(m: Smooth, edge: (t: number) => number, back: number, move: Matrix4, steps: number) {
  const lines = layers.map(([depth, lean]) =>
    Array.from({ length: steps + 1 }, (_, i): Vec3 => {
      const t = i / steps,
        a = edge(t) + (back * lean * 3.4) / (12 + 50 * Math.sin(Math.PI * t));
      return mix(outer(t, a), inner(t, a), depth);
    }),
  );
  m.ribbon(lines, strata, move);
}

// A wall across the inside of a shell, with an arch cut out of it. It runs out
// to nothing at the edges of the shell. Towards the bow and the stern the
// arches close in, as in the chambers of a nautilus.
const share = (x: number) => 0.42 + 0.48 * Math.exp(-((x / 118) ** 4));
type Arch = { move?: Matrix4; steps?: number; lit?: number; hues?: [web: number, edge: number, rib: number] };
function arch(m: Smooth, x: number, from: number, to: number, { move, steps = 30, lit = 1, hues: [web, edge, rib] = [0x5a4a92, 0x8a78c8, dawn] }: Arch = {}) {
  const t = Math.acos(x / 195) / Math.PI,
    open = share(x),
    whole = to - from > 6.2;
  const around = (f: number, shift: number, cut = 0) =>
    Array.from({ length: steps + 1 }, (_, i): Vec3 => {
      const a = from + ((to - from) * i) / steps,
        [px, py, pz] = inner(t, a),
        k = 1 - (1 - open) * f * (whole ? 1 : Math.sin((Math.PI * (i + 0.02)) / (steps + 0.04)) ** 0.45) - cut;
      return [px + shift, py * k, pz * k];
    });
  const near = Math.exp(-((x / 130) ** 2));
  m.ribbon(
    [around(0, 0), around(0.6, -1.4), around(0.94, -1.7), around(1, -1.3), around(1, -0.5, 0.008), around(0.94, -0.1), around(0.6, -0.4)],
    [look(web, 0.08 * near * lit), look(edge, 0.12 * near * lit), look(web), look(rib, (0.3 + 0.8 * near) * lit), look(web), look(edge, 0.12 * near * lit)],
    move,
  );
}
const stations = Array.from({ length: 19 }, (_, i) => 172 - i * 19);

// A leaf of the flower round the core: broad, cupped, with a rib of light. The
// leaves of one calyx start at one point on the axis and turn out at the tip.
function leaf(m: Smooth, dir: 1 | -1, turn: number, o: { from: number; long: number; wide: number; arc: number; curl: number }, look2 = nacre(0.95, { inner: 0.3 })) {
  const form =
    (thin: number): Form =>
    (t, a) => {
      const r = 1.6 + (o.wide - thin) * Math.sin(Math.PI * 0.62 * t) ** 0.9 + o.curl * Math.max(0, t - 0.7) ** 1.6,
        w = turn + a * o.arc * Math.sin(Math.PI * (0.06 + 0.94 * t)) ** 0.7,
        cup = 1 + 0.1 * a * a;
      return [dir * (o.from - o.long * t), r * cup * Math.cos(w), r * cup * Math.sin(w)];
    };
  const inner2: Tint = (_p, _n, t, _a, u) => {
    const rib = Math.exp(-(((u - 0.5) * 16) ** 2)) + 0.5 * Math.max(0, Math.cos((Math.abs(u - 0.5) * 9 - t * 3) * 2 * Math.PI)) ** 6;
    return { color: new Color(0x8d79cf).lerp(warm, Math.min(1, rib)), glow: 0.2 + 0.6 * Math.min(1, rib) };
  };
  m.shell(form(0), form(0.5), look2, inner2, plain(dawn, 0.9), { rows: 16, cols: 10, a: [-1, 1], ends: true });
}

function open() {
  const m = new Smooth();
  for (const [o, move, side] of [[{ ...upper, rows: 84, cols: 76 }, raised, 1], [{ ...lower, rows: 80, cols: 68 }, lowered, -1]] as const) {
    m.sheet(Smooth.sample(outer, skin(o, side > 0 ? 52 : -14), o), move);
    m.sheet(
      Smooth.sample(inner, lining, { ...o, rows: 46, cols: 32, flow: undefined }).map((r) => r.map((v) => v.map((x, k) => (k > 2 && k < 6 ? -x : x)))),
      move,
    );
    // Each shell has two cut edges, port and starboard.
    rim(m, line, -side, move, o.rows);
    rim(m, (t) => -line(t), side, move, o.rows);
    for (const x of stations) {
      const t = Math.acos(x / 195) / Math.PI,
        a = line(t) - side * 0.03;
      if (side > 0) arch(m, x, -a, a, { move });
      else arch(m, x, a, 2 * Math.PI - a, { move });
    }
  }

  const b = new HullBuilder();
  // The core: a sun in a cage, on three threads that wind round one axis.
  ball(b, 500, 0, 0, 15, dawn, { n: 20, glow: 1.6 });
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 6,
      ringOf = Array.from({ length: 31 }, (_, k): Vec3 => {
        const c = (k * Math.PI) / 15;
        return [9 * Math.cos(c), 9 * Math.sin(c) * Math.cos(a), 9 * Math.sin(c) * Math.sin(a)];
      });
    strand(b, ringOf, 0.34, i % 2 ? lilac : deep, { n: 5 });
  }
  for (const x of [-5.4, 0, 5.4]) hoop(b, 500 - x * 2.5, 0, 0, Math.sqrt(81 - x * x) * 2.5, 0.9, lilac, { steps: 30, n: 5 });
  tube(b, [[70, 0, 0], [300, 0, 0], [460, 0, 0]], [0.3, 0.9, 1.6], dawn, { n: 6, glow: 1.5 });
  tube(b, [[540, 0, 0], [700, 0, 0], [930, 0, 0]], [1.6, 0.9, 0.3], dawn, { n: 6, glow: 1.5 });
  for (const dir of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const path = Array.from({ length: 61 }, (_, k): Vec3 => {
        const x = 10 + k * 2.7,
          r = 0.4 + 5.2 * Math.exp(-((x - 10) / 74)) * (1 - Math.exp(-(x - 4) / 9)),
          a = (i * 2 * Math.PI) / 3 + x * 0.105;
        return [dir * x, r * Math.cos(a), r * Math.sin(a)];
      });
      strand(b, path, [0.7, 0.45, 0.16], i ? pearl : lilac, { n: 5, glow: i ? 0.1 : 0 });
    }
  // Lenses along the thread. Each is a rim, a bright pupil and thin spokes.
  for (const [s, r] of [[236, 13], [296, 19], [352, 25], [648, 25], [704, 19], [764, 13]]) {
    hoop(b, s, 0, 0, r, 1.1, pearl, { steps: 32, n: 6 });
    hoop(b, s, 0, 0, r * 0.8, 0.45, dawn, { steps: 28, n: 4, glow: 1.2 });
    turned(b, 0, 0, [[s - 3, r * 0.12], [s - 1.2, r * 0.34], [s, r * 0.42], [s + 1.2, r * 0.34], [s + 3, r * 0.12]], frost, { n: 18, glow: 0.4 });
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7;
      tube(b, [[s, r * 0.4 * Math.cos(a), r * 0.4 * Math.sin(a)], [s, r * Math.cos(a + 0.35), r * Math.sin(a + 0.35)]], [0.5, 0.3], lilac, { n: 3 });
    }
  }
  // Harp strings run from the core to both shells and hold them apart. They
  // land on the arches.
  const point = new Vector3();
  for (const x of stations.slice(1, -1))
    for (const side of [-1, 1])
      for (const [move, set] of [[raised, [0.3, 0.75]], [lowered, [Math.PI - 0.3, Math.PI - 0.75]]] as const)
        for (const a of set) {
          const f = share(x),
            [px, py, pz] = inner(Math.acos(x / 195) / Math.PI, side * a),
            end = point.set(px - 1.2, py * f * 0.97, pz * f * 0.97).applyMatrix4(move);
          strand(b, [[x * 0.62 + Math.sign(x) * 4, 0, 0], end.toArray()], [0.13, 0.05], lilac, { n: 3, glow: 0.5 });
        }
  m.add(finish(b));

  // The flower: two calyxes that face each other over the sun.
  for (const dir of [1, -1] as const) {
    for (let i = 0; i < 7; i++) leaf(m, dir, ((i + 0.5) * 2 * Math.PI) / 7, { from: 47, long: 38, wide: 18.5, arc: 0.4, curl: 9 });
    for (let i = 0; i < 7; i++) leaf(m, dir, (i * 2 * Math.PI) / 7, { from: 36, long: 24, wide: 12, arc: 0.36, curl: 7 });
  }
  return m.geometry();
}

// Rings turn about the core. Every one is beaded, so the motion can be seen.
const ringAt =
  (s: number, r: number, thick: number, beads: number, axis: 's' | 'z' = 's') =>
  () => {
    const b = new HullBuilder();
    // A flat band between two rails, with the light on its inner side.
    for (const d of [-1, 1]) {
      const put = (i: number): Vec3 => {
        const a = (i * Math.PI) / 36,
          [c, e] = [r * Math.cos(a), r * Math.sin(a)];
        return axis === 's' ? [at(s) + d * thick * 0.55, c * U, e * U] : [at(s) - c * U, e * U, d * thick * 0.55];
      };
      strand(b, Array.from({ length: 73 }, (_, i) => put(i)), thick * 0.2, pearl, { n: 5 });
    }
    hoop(b, s, 0, 0, r - thick * 0.6, thick * 0.35, dawn, { axis, steps: 60, n: 4, glow: 1.4 });
    for (let i = 0; i < beads; i++) {
      const a = (i * 2 * Math.PI) / beads + (i % 3) * 0.12,
        c = r * Math.cos(a),
        d = r * Math.sin(a);
      ball(b, axis === 's' ? s : s + c, axis === 's' ? c : d, axis === 's' ? d : 0, thick * (i % 3 ? 1.3 : 2), i % 3 ? lilac : dawn, { n: i % 3 ? 6 : 10, glow: i % 3 ? 0 : 1.2 });
    }
    return finish(b);
  };

// ---- Dead.

// The shell in pieces. Each piece is the part of the form nearest to its own
// seed, so the pieces fit; the nearer to the wound, the further they drift.
const wound = new Vector3(34, 26, 22);
function wreck() {
  const m = new Smooth(),
    roll = dice(77);
  const patch: Patch = { rows: 60, cols: 56 };
  const shell = Smooth.sample(outer, nacre(0.6, { silk: silk(56) }), patch),
    back = Smooth.sample(pebble(5), (p) => look(Math.sin(p.x * 0.9) > 0.86 ? 0x5a5078 : 0x3b3450), patch),
    edge = new Color(0x8d80ad);
  const seeds = Array.from({ length: 84 }, () => new Vector3(...outer(Math.acos(1 - 2 * roll()) / Math.PI, roll() * 2 * Math.PI)));
  // The bow has broken away and swings off on its own.
  const bow = new Matrix4()
    .makeTranslation(26, -9, -7)
    .multiply(new Matrix4().makeRotationZ(-0.2))
    .multiply(new Matrix4().makeRotationY(0.13))
    .multiply(new Matrix4().makeRotationX(0.3));
  for (const seed of seeds) {
    const near = seed.distanceTo(wound),
      ahead = seed.x > 58;
    // Pieces at the heart of the wound are gone, and one in four of the rest
    // near it.
    if (near < 27 || (near < 58 && roll() < 0.4)) continue;
    const loose = Math.max(0, 1 - near / 96) ** 1.5,
      gap = 0.1 + loose * 1.1;
    const planes: Plane[] = seeds
      .filter((other) => other !== seed)
      .map((other) => ({ other, far: other.distanceTo(seed) }))
      .sort((a, b) => a.far - b.far)
      .slice(0, 14)
      .map(({ other, far }) => {
        const n = other.clone().sub(seed).divideScalar(far);
        return { n, d: n.dot(other.clone().add(seed).multiplyScalar(0.5)) - gap };
      });
    const away = seed.clone().sub(wound).setX((seed.x - wound.x) * 0.3).normalize();
    const drift = new Matrix4()
      .makeTranslation(...seed.clone().addScaledVector(away, loose * 26).toArray())
      .multiply(new Matrix4().makeRotationAxis(new Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize(), loose * 1.5 * (roll() - 0.3)))
      .multiply(new Matrix4().makeTranslation(-seed.x, -seed.y, -seed.z));
    m.shard(shell, back, planes, edge, ahead ? bow.clone().multiply(drift) : drift);
  }

  // The arches still stand in both halves. Those at the break are torn.
  const cold: Arch = { lit: 0, hues: [0x3a3450, 0x4d4568, 0x8a7fa6], steps: 28 };
  for (const x of stations) {
    const ahead = x > 58,
      torn = Math.max(0, 1 - Math.abs(x - 40) / 46);
    if (torn > 0.86) continue;
    for (const [from, to] of torn ? [[Math.PI * (0.62 + 0.3 * torn), Math.PI * (1.5 - 0.1 * torn)], [Math.PI * 1.62, Math.PI * (1.94 - 0.2 * torn)]] : [[0, 2 * Math.PI]])
      arch(m, x, from, to, { ...cold, move: ahead ? bow : undefined });
  }

  // What is left of the core: a dead thread, dull lenses, broken rings and the
  // leaves of the flower, some of them adrift.
  const b = new HullBuilder();
  const dead = 0x4a4263,
    dull = 0x6f658c;
  for (let i = 0; i < 3; i++)
    strand(
      b,
      Array.from({ length: 50 }, (_, k): Vec3 => {
        const x = 8 - k * (3 - i * 0.24),
          fray = Math.max(0, 1 - k / 9) ** 2 * 11,
          r = 0.4 + 4.6 * Math.exp(x / 80) + fray,
          a = (i * 2 * Math.PI) / 3 - x * 0.105;
        return [x, r * Math.cos(a), r * Math.sin(a)];
      }),
      [0.7, 0.45, 0.16],
      i ? dull : dead,
      { n: 5 },
    );
  for (const [s, r, from] of [[560, 25, 0.6], [648, 25, 0], [704, 19, 0], [764, 13, 0]]) {
    hoop(b, s, 0, 0, r, 1.1, dull, { steps: 28, n: 6, from, to: 2 * Math.PI });
    turned(b, 0, 0, [[s - 3, r * 0.12], [s, r * 0.42], [s + 3, r * 0.12]], dead, { n: 16 });
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7;
      if (roll() < 0.75) tube(b, [[s, r * 0.4 * Math.cos(a), r * 0.4 * Math.sin(a)], [s, r * Math.cos(a + 0.35), r * Math.sin(a + 0.35)]], [0.5, 0.3], dull, { n: 3 });
    }
  }
  for (const [s, r, from, to] of [[452, 36, 0.7, 3.6], [540, 33, 2, 6.6], [630, 31, 3.4, 8.2]]) hoop(b, s, 0, -1, r, 1.6, dull, { steps: 36, n: 6, from, to });
  for (let i = 0; i < 18; i++) {
    const s = 470 + i * 20,
      reach = 48 * Math.sin((Math.PI * s) / 1000);
    for (const side of [-1, 1]) if (roll() < 0.8) tube(b, [[s, 0, 0], [s + 9, side * reach * 0.7, (roll() - 0.8) * 6], [s + 14, side * reach * 1.2, (roll() - 0.6) * reach]], [0.8, 0.5, 0.2], dull, { n: 3 });
  }
  m.add(finish(b));
  const petals = new Smooth();
  for (let i = 0; i < 7; i++) if (i % 3) leaf(petals, -1, (i * 2 * Math.PI) / 7, { from: 47, long: 38, wide: 18.5, arc: 0.4, curl: 9 }, nacre(0.5));
  for (let i = 0; i < 6; i++) {
    const one = new Smooth();
    leaf(one, 1, 0, { from: 47, long: 38, wide: 18.5, arc: 0.4, curl: 9 }, nacre(0.5));
    const mesh = one.geometry();
    dim(mesh.attributes.color.array as Float32Array, mesh.attributes.glow.array as Float32Array);
    petals.add(
      mesh,
      new Matrix4()
        .makeTranslation(14 + 30 * roll(), 4 + 34 * roll(), -4 + 26 * roll())
        .multiply(new Matrix4().makeRotationAxis(new Vector3(roll() - 0.5, roll() - 0.5, roll() - 0.5).normalize(), 3 * roll()))
        .multiply(new Matrix4().makeScale(0.8, 0.8, 0.8))
        .multiply(new Matrix4().makeTranslation(-24, -18, 0)),
    );
  }
  const flower = petals.geometry();
  dim(flower.attributes.color.array as Float32Array, flower.attributes.glow.array as Float32Array);
  m.add(flower);
  return m.geometry();
}
// Put out every light on a piece.
function dim(color: Float32Array, light: Float32Array) {
  light.forEach((v, i) => {
    if (v > 0) for (let k = 0; k < 3; k++) color[i * 3 + k] *= 0.5;
    light[i] = 0;
  });
}

export const model: ShipModel = {
  geometry: closed,
  skin: { seams: 0, gloss: 1.9, sheen, film: 0.5 },
  glow,
  drives: [],
  close: [
    { label: 'Bow', pose: [120, 0, 4, 0.8, 1.1, 190] },
    { label: 'Hollow', pose: [20, 0, 24, 0.5, 0.75, 210] },
  ],
  states: [
    { id: 'closed', label: 'Closed' },
    {
      id: 'open',
      label: 'Awake',
      geometry: open,
      moving: [
        { geometry: ringAt(500, 126, 2.6, 18, 'z'), pivot: [0, 0, 0], axis: [0, 0, 1], rate: 0.11 },
        { geometry: ringAt(500, 100, 2.2, 14, 'z'), pivot: [0, 0, 0], axis: [0.24, 0.1, 0.96], rate: -0.17 },
        { geometry: ringAt(500, 72, 2.4, 11), pivot: [0, 0, 0], axis: [1, 0, 0], rate: 0.23 },
        { geometry: ringAt(322, 50, 2, 9), pivot: [0, 0, 0], axis: [1, 0, 0], rate: -0.16 },
        { geometry: ringAt(676, 50, 2, 9), pivot: [0, 0, 0], axis: [1, 0, 0], rate: 0.14 },
      ],
      shot: { label: 'Core', pose: [4, 0, 2, 1.05, 1.5, 170] },
    },
    { id: 'wreck', label: 'Wreck', geometry: wreck, dark: true, shot: { label: 'Wound', pose: [40, 10, 6, 2.5, 1.05, 220] } },
  ],
};
