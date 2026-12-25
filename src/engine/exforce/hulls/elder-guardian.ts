import { Color, Matrix4, Vector3 } from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import type { ShipModel } from '../model';
import { HullBuilder, ball, curve, finish, hoop, strand, tube, turned } from '../parts';
import { Smooth, blush, dawn, deep, frost, glow, hollow, lilac, look, nacre, pearl, plain, sheen, type Form, type Silk, type Tint } from '../kit-elder';

// The Guardian: a seed of pearl made of three blades that wind round each
// other. To fight, the blades swing out into a claw, and the one dark point it
// hides can see. Nothing of its look is known, so all of this is ours. It has
// no bow. The claw points along x. One unit is fifteen centimetres.

const third = (2 * Math.PI) / 3,
  // Each blade winds this far round the seed, and runs this far under the next.
  wind = 1.5,
  lap = 0.2,
  half = third / 2 + lap / 2;
const soft = (x: number, r: number) => Math.sqrt(x * x + r * r) - r;

// One blade of the seed. The free edge lies a little higher than the edge it
// covers. A crest runs down it from tip to root, nearer to the free edge, and
// the blade is thick under the crest and thin at its edges.
const blade =
  (inside = false, veined = false): Form =>
  (t, a) => {
    const u = a / half,
      inset = inside ? 8.5 - 5.5 * u ** 4 : 0,
      x = (200 - inset * 1.2) * Math.cos(Math.PI * t),
      body = Math.sin(Math.PI * t ** 0.97),
      crest = 5.5 * body ** 2 * Math.exp(-soft(u - 0.24 + 0.3 * (t - 0.5), 0.07) / 0.3);
    // On the inside the veins stand up as ribs.
    const rib = veined ? 2.2 * body * vein(t, u) : 0;
    const r = Math.max(0, (92 - inset) * body ** 1.5 * (1 + 0.045 * u) + crest - rib + 0.05);
    const turn = a + wind * (t - 0.5);
    return [x, r * Math.cos(turn), r * Math.sin(turn)];
  };
// Veins fan out from the root of a blade and bend towards its edges, with one
// strong one down the middle.
const vein = (t: number, u: number) => {
  const side = Math.abs(u - 0.08) * 3.4 - (1 - t) * 3.6,
    main = Math.exp(-(((u - 0.08) * 13) ** 2));
  return Math.min(1, main + 0.62 * (0.5 + 0.5 * Math.cos(2 * Math.PI * side)) ** 3 * Math.min(1, Math.abs(u - 0.08) * 5) * (1 - u ** 6));
};

// The silk of the skin: fine lines from tip to root that beat in slow rings.
const silk =
  (cols: number): Silk =>
  (p, t, a, u) => {
    const ring = Math.cos((2 * Math.PI * Math.hypot(p.x * 0.55 + 20, (a / half) * 74)) / 25);
    return ((Math.round(u * cols) % 2 ? -0.3 : 0.3) * ring + 0.2 * ring) * Math.min(1, Math.sin(Math.PI * t) * 1.5) ** 1.6;
  };
const petal = new Color(0x31274f),
  bright = new Color(lilac);
const lining: Tint = (_p, _n, t, a) => {
  const k = vein(t, a / half) * Math.sin(Math.PI * t);
  return { color: petal.clone().lerp(bright, 0.85 * k), glow: 0.16 * k };
};

// The edge of a blade, in its layers.
const strata = [look(pearl), look(blush), look(deep), look(lilac), look(0x4a3a80), look(frost)];
function rim(m: Smooth, side: 1 | -1, move: Matrix4) {
  const [skin, inner] = [blade(), blade(true)];
  const lines = ([[0, 0], [0.12, -0.012], [0.36, -0.012], [0.4, 0.022], [0.62, 0.022], [0.66, 0], [1, 0.012]] as const).map(([depth, back]) =>
    Array.from({ length: 75 }, (_, j): Vec3 => {
      const t = j / 74,
        a = side * half * (1 - back),
        [p, q] = [skin(t, a), inner(t, a)];
      return [0, 1, 2].map((d) => p[d] + (q[d] - p[d]) * depth) as Vec3;
    }),
  );
  m.ribbon(lines, strata, move);
}

// Turn a blade about its own root at the tail, away from the middle.
const swing = (i: number, open: number) => {
  const root = new Vector3(-172, 0, 0),
    out = i * third - 0.3,
    hinge = new Vector3(0, -Math.sin(out), Math.cos(out));
  return new Matrix4()
    .makeTranslation(root.x, 0, 0)
    .multiply(new Matrix4().makeRotationAxis(hinge, open))
    .multiply(new Matrix4().makeTranslation(-root.x, 0, 0));
};

const seed = (open: number, heart: boolean) => () => {
  const m = new Smooth(),
    cols = 46;
  for (let i = 0; i < 3; i++) {
    // The motion is written for the turned blade, so spin first, then swing.
    const move = swing(i, open).multiply(new Matrix4().makeRotationX(i * third)),
      o = { rows: 74, cols, a: [-half, half] as [number, number] };
    m.sheet(Smooth.sample(blade(), nacre(0.96, { silk: silk(cols), inner: 0.2 }), o), move);
    // Shut, nobody can see the veins, so they are drawn only for the claw.
    m.sheet(
      Smooth.sample(blade(true, heart), heart ? lining : plain(0x31274f), heart ? { ...o, rows: 66, cols: 44 } : { ...o, rows: 20, cols: 8 }).map((r) =>
        r.map((v) => v.map((x, k) => (k > 2 && k < 6 ? -x : x))),
      ),
      move,
    );
    for (const side of [1, -1] as const) rim(m, side, move);
  }
  const b = new HullBuilder();
  if (heart) eye(b);
  else ball(b, 7.5, 0, 0, 7.5, hollow, { n: 16 });
  m.add(finish(b));
  return m.geometry();
};

// The dark point sits on a stem of pearl, held by three fine arms.
function eye(b: HullBuilder) {
  turned(b, 0, 0, Array.from({ length: 19 }, (_, i) => [500 - 74 * Math.cos((i * Math.PI) / 18), 74 * Math.sin((i * Math.PI) / 18)]), hollow, { n: 40 });
  // Fine rings lie in its face, each a little deeper than the last, round a
  // pupil that is darker still.
  const face = (r: number) => 500 - Math.sqrt(74 ** 2 - r ** 2);
  for (const r of [16, 25, 36, 47, 57, 66]) hoop(b, face(r) - 0.3, 0, 0, r, r === 16 ? 1.6 : 0.9, r === 16 ? lilac : 0x3a2f63, { steps: 44, n: 4 });
  turned(b, 0, 0, [[face(14) - 1.6, 14], [face(12) - 2.4, 11], [face(12) - 0.4, 9], [face(12) + 1, 1]], 0x040207, { n: 28 });
  // A cup of pearl behind it, with a scalloped lip of eleven points.
  const cup = [[606, 20], [588, 46], [560, 70], [528, 82], [504, 86]].map(([s, r], j) =>
    Array.from({ length: 88 }, (_, i): Vec3 => {
      const a = (i * 2 * Math.PI) / 88,
        lip = j === 4 ? 14 * (0.5 + 0.5 * Math.cos(a * 11)) : 0;
      return [200 - (s - lip) * 0.4, r * 0.4 * Math.cos(a), r * 0.4 * Math.sin(a)];
    }),
  );
  b.shell(cup, (j, i) => (j === 3 ? pearl : i % 8 < 4 ? lilac : 0x9a86d0));
  hoop(b, 528, 0, 0, 86, 2.6, dawn, { steps: 44, n: 5 });
  // The stem is three cords that wind round each other, tied in three places.
  for (let i = 0; i < 3; i++) {
    const path = Array.from({ length: 40 }, (_, k): Vec3 => {
      const t = k / 39,
        s = 604 + 300 * t,
        r = 13 - 7 * Math.sin(Math.PI * t) + 5 * Math.exp(-(((t - 0.62) / 0.12) ** 2)),
        a = i * third + t * 7;
      return [200 - s * 0.4, r * 0.4 * Math.cos(a), r * 0.4 * Math.sin(a)];
    });
    strand(b, path, [3.4, 2.4, 3.2, 2.6], i ? lilac : pearl, { n: 8 });
  }
  for (const [s, r] of [[676, 17], [790, 23], [858, 17]]) hoop(b, s, 0, 0, r, 4, deep, { steps: 24, n: 6 });
  // Where the three blades meet: a hip as smooth as the rest.
  turned(b, 0, 0, [[874, 22], [882, 46], [902, 62], [930, 66], [958, 56], [978, 36], [986, 6]], pearl, { n: 40 });
  hoop(b, 890, 0, 0, 57, 3, deep, { steps: 40, n: 5 });
  for (let i = 0; i < 3; i++) {
    const a = i * third + 0.6,
      c = Math.cos(a),
      d = Math.sin(a);
    const arm = curve([[790, 20 * c, 20 * d], [742, 62 * c, 62 * d], [664, 104 * c, 104 * d], [580, 110 * c, 110 * d], [528, 88 * c, 88 * d]], 7);
    tube(b, arm, [6.5, 4, 3, 3, 5], lilac, { n: 8 });
    ball(b, 742, 62 * c, 62 * d, 8, pearl, { n: 12 });
    ball(b, 528, 90 * c, 90 * d, 8.5, pearl, { n: 12 });
    // A second, finer cord beside each arm.
    tube(b, arm.map(([s, y, z]) => [s + 5, y * 0.9 - 7 * d, z * 0.9 + 7 * c]), [2, 1.2, 1.2, 2], deep, { n: 5 });
  }
}

// The swarm is two hundred of them, so one is drawn with few triangles.
// The veins would be finer than its mesh, so its lining is plain.
const small = () => {
  const m = new Smooth(),
    o = { rows: 23, cols: 10, a: [-half, half] as [number, number] };
  for (let i = 0; i < 3; i++) m.shell(blade(), blade(true), nacre(0.96, { inner: 0.2 }), plain(0x3d3263), plain(lilac), o, swing(i, 0.5).multiply(new Matrix4().makeRotationX(i * third)));
  const b = new HullBuilder();
  ball(b, 500, 0, 0, 74, hollow, { n: 14 });
  hoop(b, 520, 0, 0, 84, 7, lilac, { steps: 18, n: 4 });
  tube(b, [[940, 0, 0], [800, 0, 0], [560, 0, 0]], [40, 18, 30], lilac, { n: 8 });
  m.add(finish(b));
  return m.geometry();
};

export const model: ShipModel = {
  geometry: seed(0, false),
  skin: { seams: 0, gloss: 1.8, sheen, film: 0.5 },
  glow,
  drives: [],
  close: [
    { label: 'Tip', pose: [140, 0, 0, 0.9, 1.1, 200] },
    { label: 'Blades', pose: [-10, 0, 0, 0.5, 1.2, 230] },
  ],
  states: [
    { id: 'closed', label: 'Closed' },
    { id: 'claw', label: 'Claw', geometry: seed(0.66, true), shot: { label: 'Dark point', pose: [0, 0, 0, 1, 1.2, 260] } },
    { id: 'swarm', label: 'Swarm', geometry: small, swarm: 200 },
  ],
};
