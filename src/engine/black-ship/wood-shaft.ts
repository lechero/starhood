import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Vec3 } from '../../lib/astro/kepler';
import { pick, random } from '../../lib/world/random';
import { ball, rod, spread, type Span } from '../fitting/shapes';
import { sides } from '../hull-kit';
import { yard, type Yard } from '../new-species/craft-kit';
import { geometry as corvette } from './cayston-corvette';
import { paint as civil } from './civil-kit';
import { geometry as shell } from './drazzan-destroyer';
import { geometry as freighter } from './freighter';
import { geometry as lightDestroyer } from './light-destroyer';
import { geometry as cruiser } from './navy-cruiser';
import { geometry as destroyer } from './navy-destroyer';
import { foot, navy, paint, type Coat } from './navy-kit';
import { arm, begin, claws, drum, look, on, panes, place, shift, slab, spot, truss, type Spot } from './station-kit';
import { pinion, paint as ykanti } from './ykanti-kit';

// Wood Shaft, 8,000 m, our own design: a thousand years of wrecks round an old
// watch post. The post is still there, a clean drum of 900 m in the middle.
// Everything else was towed in: the lists below say which hull lies where and
// how it is turned, and what people built between them. The dead ships are our
// own finished hulls, cut, thinned and rusted. There is no plan and no upper
// end: up is +Z, and +X is where the long arm for Noir Navio reaches out.
// Everything is in metres from the middle of the old drum.

// ── The dead ships ──────────────────────────────────────────────────────

type Wreck = {
  hull: () => BufferGeometry;
  metres: number;
  /** Where the middle of the ship lies, then how far her bow turns to port, how far up, and how far she rolls. */
  at: Vec3;
  turn: Vec3;
  /** What is left of her, in metres from her bow. */
  keep?: Span;
  /** Leave out every face smaller than this, in square metres. */
  least?: number;
  /** Or draw a hull that was grown in one skin with corners so far apart. */
  coarse?: number;
  /** From 0 to 1, how much of her paint is gone. */
  rust: number;
  /** How much still shines of what shone on her. */
  shine?: number;
  /** Windows that somebody cut into her. */
  lights: number;
};
export const wrecks: Wreck[] = [
  // The deck with the bridge of an old cruiser: the office of the master.
  { hull: cruiser, metres: 2500, at: [-420, -1270, 300], turn: [18, 2, -7], keep: [430, 2130], least: 156, rust: 0.34, lights: 260 }, // prettier-ignore
  // A destroyer that stands upright where her engines were. Nobody remembers who set her up.
  {
    hull: destroyer,
    metres: 1800,
    at: [-1000, 760, 1098],
    turn: [35, 86, 0],
    keep: [0, 1640],
    least: 150,
    rust: 0.4,
    lights: 240,
  },
  { hull: shell, metres: 2000, at: [330, 330, -1075], turn: [40, -64, 0], coarse: 38, rust: 0.2, shine: 0.7, lights: 40 }, // prettier-ignore
  { hull: corvette, metres: 800, at: [830, 640, 190], turn: [68, 5, 12], least: 90, rust: 0.3, lights: 90 },
  { hull: lightDestroyer, metres: 1000, at: [-1430, -330, 330], turn: [-28, 6, 24], keep: [0, 660], least: 78, rust: 0.45, lights: 80 }, // prettier-ignore
  {
    hull: freighter,
    metres: 320,
    at: [640, -720, 215],
    turn: [38, 0, 0],
    keep: [14, 320],
    least: 42,
    rust: 0.25,
    lights: 30,
  },
  {
    hull: freighter,
    metres: 320,
    at: [1640, -160, -172],
    turn: [0, 0, 0],
    keep: [14, 320],
    least: 42,
    rust: 0.35,
    lights: 30,
  },
  // Broken halves that fill the gaps round the drum.
  { hull: destroyer, metres: 1800, at: [200, -820, -440], turn: [-68, -14, 30], keep: [0, 900], least: 147, rust: 0.55, lights: 90 }, // prettier-ignore
  { hull: lightDestroyer, metres: 1000, at: [-30, 1010, -330], turn: [205, 18, -35], keep: [330, 860], least: 102, rust: 0.6, lights: 50 }, // prettier-ignore
  { hull: corvette, metres: 800, at: [-760, 260, 330], turn: [-78, 14, -10], keep: [0, 470], least: 120, rust: 0.6, lights: 50 }, // prettier-ignore
  { hull: cruiser, metres: 2500, at: [-1525, 233, -475], turn: [168, 24, 160], keep: [1500, 2400], least: 288, rust: 0.6, lights: 120 }, // prettier-ignore
];

const RUST = new Color(0x6e442c),
  SOOT = new Color(0x2a221d);
/** Bring one of the finished hulls in: cut her, leave out what is too small to
 * see from here, rust her, and set her down. */
function salvage(y: Yard, w: Wreck, from: BufferGeometry, seed: string): BufferGeometry {
  const roll = random(seed),
    size = w.metres / 400;
  const [yaw, pitch, bank] = w.turn.map((v) => (v * Math.PI) / 180);
  const turn = new Matrix4().makeRotationFromEuler(new Euler(bank, -pitch, yaw, 'ZYX')),
    set = turn.clone().setPosition(...w.at);
  const p = Float32Array.from(from.attributes.position.array, (v) => v * size),
    count = p.length / 3;
  if (w.coarse) {
    // All the corners in one cell of a grid move to the middle of them.
    const cells = new Map<string, number[]>();
    for (let i = 0; i < count; i++) {
      const id = [0, 1, 2].map((k) => Math.round(p[i * 3 + k] / w.coarse!)).join();
      const all = cells.get(id);
      if (all) all.push(i);
      else cells.set(id, [i]);
    }
    for (const all of cells.values())
      for (let k = 0; k < 3; k++) {
        const middle = all.reduce((sum, i) => sum + p[i * 3 + k], 0) / all.length;
        for (const i of all) p[i * 3 + k] = middle;
      }
  }
  const { normal, color, glow } = from.attributes,
    index = from.index!.array,
    [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const kept: number[] = [],
    [s0, s1] = w.keep ?? [-Infinity, Infinity];
  for (let t = 0; t < index.length; t += 3) {
    const corners = [index[t], index[t + 1], index[t + 2]];
    [a, b, c].forEach((v, k) => v.fromArray(p, corners[k] * 3));
    n.crossVectors(b.clone().sub(a), c.clone().sub(a));
    if (n.length() / 2 < (w.least ?? 0.01)) continue;
    // A cut runs from plate to plate, so its edge comes out torn.
    const s = w.metres / 2 - (a.x + b.x + c.x) / 3;
    if (s < s0 || s > s1) continue;
    kept.push(...corners);
  }
  const names = new Map<number, number>();
  for (const i of kept) if (!names.has(i)) names.set(i, names.size);
  const out = { position: [] as number[], normal: [] as number[], color: [] as number[], glow: [] as number[] },
    tint = new Color();
  for (const i of names.keys()) {
    a.fromArray(p, i * 3);
    const blot = 0.5 + 0.5 * Math.sin(a.x / 71 + a.y / 43) * Math.sin(a.z / 37 - a.x / 113 + a.y / 90),
      lit = glow.array[i] > 0 ? glow.array[i] * (w.shine ?? 0) : 0;
    tint.fromArray(color.array, i * 3);
    if (!lit) tint.lerp(glow.array[i] > 0 ? SOOT : RUST, glow.array[i] > 0 ? 0.85 : w.rust * (0.3 + 0.7 * blot));
    out.position.push(...a.applyMatrix4(set).multiplyScalar(y.k).toArray());
    out.normal.push(...n.fromArray(normal.array, i * 3).applyMatrix4(turn).normalize().toArray()); // prettier-ignore
    out.color.push(tint.r, tint.g, tint.b);
    out.glow.push(lit);
  }
  for (let i = 0; i < w.lights; i++) {
    const t = Math.floor((roll() * kept.length) / 3) * 3;
    [a, b, c].forEach((v, k) => v.fromArray(p, kept[t + k] * 3).applyMatrix4(set));
    n.crossVectors(b.clone().sub(a), c.clone().sub(a)).normalize();
    // A short row of windows, level with her own decks.
    const middle = a.add(b).add(c).divideScalar(3),
      along = new Vector3(1, 0, 0).applyMatrix4(turn);
    along.addScaledVector(n, -along.dot(n));
    if (along.length() < 0.3) continue;
    const p0 = spot(middle.toArray() as Vec3, n.toArray() as Vec3, along.normalize().toArray() as Vec3);
    for (const side of sides) panes(y, { ...p0, u: p0.u.map((v) => v * side) as Vec3 }, [1, 0], [2, 19], [7, 12], warm);
  }
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new BufferAttribute(new Float32Array(out.position), 3));
  mesh.setAttribute('normal', new BufferAttribute(new Float32Array(out.normal), 3));
  mesh.setAttribute('color', new BufferAttribute(new Float32Array(out.color), 3));
  mesh.setAttribute('glow', new BufferAttribute(new Float32Array(out.glow), 1));
  mesh.setIndex(kept.map((i) => names.get(i)!));
  return mesh;
}

// ── What stands between them ────────────────────────────────────────────

const LAMP = 0xffb866;
const scrap = [0x5a4a3e, 0x6b4f3a, 0x4a4643, 0x6d6c66, 0x57463a, 0x5b6673];
const warm = look('wood shaft', { plates: scrap, trim: 0x3d3733, frame: civil.steel, window: LAMP, lit: 0.72 });
const post = look('the old post', { plates: [0x98a1a8, 0x98a1a8, 0x8b959d, 0xa6adb2], trim: 0x5f6a74, frame: paint.blue, window: civil.lamp, lit: 0.8 }); // prettier-ignore
const old: Coat = { ...navy, plates: [0x4a4643, 0x6d6c66], trim: 0x8a7a5c };

/** A place at one point that looks at another one. `f` is as near to up as it can be. */
function toward(a: Vec3, b: Vec3): { p: Spot; long: number } {
  const way = b.map((v, i) => v - a[i]),
    long = Math.hypot(...way),
    u = way.map((v) => v / long) as Vec3;
  const f = [-u[0] * u[2], -u[1] * u[2], 1 - u[2] * u[2]],
    far = Math.hypot(...f);
  return { p: far > 0.01 ? spot(a, u, f.map((v) => v / far) as Vec3) : spot(a, u), long };
}
function beam(y: Yard, a: Vec3, b: Vec3, wide: number, tint: number) {
  const { p, long } = toward(a, b),
    r = wide / 2;
  slab(y, p, [-r, r], [-r, r], [0, long], tint, { cut: wide * 0.2 });
}

/** The arms. Beside the end of each lies a dock for one great ship: from where
 * to where along the arm, on which side, how far out and how far down. */
type Arm = { id: string; from: Vec3; to: Vec3; dock: { span: Span; side: number; out: number; down: number } };
export const arms: Arm[] = [
  {
    id: 'long',
    from: [300, -160, 0],
    to: [4000, -160, 0],
    dock: { span: [1700, 3640], side: -1, out: 610, down: 320 },
  },
  { id: 'starboard', from: [180, -290, -40], to: [760, -3240, 160], dock: { span: [1750, 2960], side: -1, out: 420, down: 260 } }, // prettier-ignore
  {
    id: 'port',
    from: [-180, 290, 0],
    to: [-760, 3235, -160],
    dock: { span: [1750, 2960], side: 1, out: 420, down: 260 },
  },
  {
    id: 'after',
    from: [-380, 160, 60],
    to: [-4000, 160, 60],
    dock: { span: [2200, 3580], side: -1, out: 420, down: 260 },
  },
];
export const THICK = 110;
/** The top of a stud on an arm: over its frames, so that a gun can turn. */
export const STUD = THICK / 2 + 16;
/** A place on the upper face of an arm, or on the lower one, so far along it and
 * so far across. It looks away from the dock, or over it when `across` is below 0. */
export function seatOn({ from, to, dock }: Arm, along: number, { lift = STUD, across = 0, under = false } = {}): Spot {
  const { p } = toward(from, to),
    [up, way] = [under ? -1 : 1, across < 0 ? dock.side : -dock.side];
  return spot(on(p, up * lift, Math.abs(across) * way, along), p.f.map((v) => v * up) as Vec3, p.l.map((v) => v * way) as Vec3); // prettier-ignore
}
/** The bed of the clamps in a dock. */
export function bedOf({ from, to, dock }: Arm): Spot {
  const { p } = toward(from, to);
  return spot(on(p, 40 - dock.down, dock.side * dock.out, (dock.span[0] + dock.span[1]) / 2), p.f, p.u);
}
function reach(y: Yard, a: Arm) {
  const { p, long } = toward(a.from, a.to),
    { span, side, out, down } = a.dock;
  arm(y, p, long, [THICK, THICK], { ...warm, plates: [pick(warm.roll, scrap)] }, 9);
  truss(y, shift(p, -THICK * 0.9, 0, 260), long - 420, [80, 90], 9, 7, 0x4a4643);
  for (const face of sides) {
    const wall = spot(on(p, 8, (face * THICK) / 2, long / 2), p.l.map((v) => v * face) as Vec3, p.f);
    panes(y, wall, [Math.round(long / 46), 46], [2, 26], [15, 8], { ...warm, lit: 0.6 });
  }
  // The dock: a rail beside the arm on struts, with claws that rise from it.
  const rail = shift(p, -down, side * out);
  slab(y, rail, [-30, 30], [-34, 34], span, 0x4d4f50, { cut: 12 });
  const steps = spread(5, span[0] + 110, span[1] - 110);
  for (const c of steps) {
    beam(y, on(p, 0, 0, c), on(p, -down, side * out, c), 40, pick(warm.roll, scrap));
    if (Math.abs(c - (span[0] + span[1]) / 2) < 10) continue;
    const bed = spot(on(rail, 30, 0, c), p.f, p.u);
    slab(y, bed, [-40, 40], [-150, 150], [-8, 14], 0x4a4643, { cut: 14 });
    claws(y, shift(bed, 0, 0, 14), 190, 92, 24, warm);
    for (const e of sides) slab(y, shift(bed, 0, e * 140, 14), [-6, 6], [-6, 6], [0, 14], LAMP, { glow: 1.6 });
  }
  slab(y, bedOf(a), [-215, 215], [-105, 105], [-40, 0], 0x4d4f50, { cut: 16 });
  // Small docks on the other side, no two alike.
  for (let c = 1080, i = 0; c < long - 120; c += 210 + 60 * (i++ % 3)) {
    const far = 90 + 50 * warm.roll(),
      stub = spot(on(p, -20, (-side * THICK) / 2, c), p.l.map((v) => v * -side) as Vec3, p.f);
    slab(y, stub, [-14, 14], [-20, 20], [-6, far], pick(warm.roll, scrap), { cut: 6 });
    slab(y, stub, [-22, 10], [-52, 52], [far - 4, far + 46], pick(warm.roll, scrap), { cut: 9 });
    if (i % 2) claws(y, shift(stub, 0, 0, far + 44), 56, 44, 10, warm);
    panes(y, spot(on(stub, 10, 0, far + 21), stub.f, stub.u), [4, 24], [2, 20], [12, 8], warm);
  }
}

/** Houses made of containers, in rows with lanes of light between them. */
function huts(y: Yard, p: Spot, [long, wide]: Span, [rows, cols]: Span, high: Span, tints: number[], lamps: number) {
  const { roll } = warm,
    [a, b] = [long / rows, wide / cols];
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      if (roll() < 0.1) continue;
      let at = shift(p, (j + 0.5) * a - long / 2 + (roll() - 0.5) * a * 0.2, (i + 0.5) * b - wide / 2 + (roll() - 0.5) * b * 0.2); // prettier-ignore
      let [w, h] = [a * (0.3 + 0.13 * roll()), b * (0.3 + 0.13 * roll())];
      for (let floor = 0; floor < 3; floor++) {
        const up = high[0] + (high[1] - high[0]) * roll() ** 2;
        slab(y, at, [-w, w], [-h, h], [floor ? -1 : -20, up], pick(roll, tints));
        const [wall, half] = roll() < 0.5 ? [p.f, w] : [p.l, h],
          side = roll() < 0.5 ? 1 : -1;
        panes(y, spot(on(at, wall === p.f ? side * half : 0, wall === p.l ? side * half : 0, up * 0.55), wall.map((v) => v * side) as Vec3, p.u), [2, half * 0.8], [1, 0], [half * 0.5, up * 0.3], warm); // prettier-ignore
        if (roll() < 0.62) break;
        at = shift(at, (roll() - 0.5) * w * 0.5, (roll() - 0.5) * h * 0.5, up);
        [w, h] = [w * 0.74, h * 0.74];
      }
    }
  for (let i = 0; i < lamps; i++) {
    const lane = roll() < 0.5,
      [u, v] = [roll(), roll()];
    const at = shift(p, (lane ? Math.round(u * rows) / rows - 0.5 : u - 0.5) * long * 0.97, (lane ? v - 0.5 : Math.round(v * cols) / cols - 0.5) * wide * 0.97); // prettier-ignore
    panes(y, at, [1, 0], [1, 0], lane ? [b * 0.42, a * 0.1] : [b * 0.1, a * 0.42], { ...warm, lit: 1 }, 1.6 + (i % 5) * 1.2); // prettier-ignore
  }
}
/** A deck of old plates on legs. */
function deck(y: Yard, at: Vec3, [long, wide]: Span, legs: Vec3[]): Spot {
  const p = spot(at, [0, 0, 1]);
  slab(y, p, [-long / 2, long / 2], [-wide / 2, wide / 2], [-26, 0], 0x4a4643, { cut: 46 });
  for (const foot of legs) beam(y, [foot[0], foot[1], at[2] - 10], foot, 46, 0x57463a);
  const { roll } = warm;
  for (let i = 0; i < 26; i++) {
    const [a, b] = [(roll() - 0.5) * long * 0.8, (roll() - 0.5) * wide * 0.8];
    slab(y, shift(p, a, b), [-50, 50], [-30, 30], [-4, 1.2 + (i % 6) * 1.1], pick(roll, scrap));
  }
  return p;
}

/** The glass garden: a long vault and a dome, green with what grows inside. */
function garden(y: Yard, p: Spot) {
  const { roll } = warm,
    [half, r, high, bays, n] = [330, 215, 205, 11, 9];
  const at = (e: number, i: number, off = 0) => {
    const a = (i / n) * Math.PI;
    return on(p, e, (r + off) * Math.cos(a), (high + off) * Math.sin(a));
  };
  for (let j = 0; j < bays; j++)
    for (let i = 0; i < n; i++) {
      const [e0, e1] = [j, j + 1].map((v) => (v / bays) * 2 * half - half),
        green = pick(roll, [0x2f9a4e, 0x47b862, 0x1f7a48, 0x2f9a4e, 0x9fd8a8]);
      y.m.quad(at(e0, i), at(e1, i), at(e1, i + 1), at(e0, i + 1), green, 0.3 + 0.35 * roll());
    }
  for (const end of sides)
    y.m.patch([Array.from({ length: n + 1 }, (_, i) => at(end * half, i)), Array.from({ length: n + 1 }, (_, i) => on(p, end * half, r * Math.cos((i / n) * Math.PI), 0))], 0x2f9a4e, 0.35); // prettier-ignore
  for (const e of spread(bays + 1, -half, half))
    for (let i = 0; i < n; i++) rod(y.pen, at(e, i, 2), at(e, i + 1, 2), 5, 0x3a4644, { n: 4, open: true });
  for (const i of [2, 4.5, 7]) rod(y.pen, at(-half, i, 3), at(half, i, 3), 5, 0x3a4644, { n: 4 });
  const dome = on(p, -half - 150, 30, 0);
  ball(y.pen, ...dome, 128, 0x3aa85a, 0.45, 12);
  for (const a of [0, 60, 120]) {
    const ring = Array.from({ length: 13 }, (_, i): Vec3 => {
      const [c, d] = [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)],
        t = (a * Math.PI) / 180;
      return [dome[0] + 131 * c * Math.cos(t), dome[1] + 131 * c * Math.sin(t), dome[2] + 131 * d];
    });
    ring.slice(1).forEach((q, i) => rod(y.pen, ring[i], q, 5, 0x3a4644, { n: 4, open: true }));
  }
}

/** The block under the after arm with the hangars B1 to B12, six on each side. */
export const HANGARS = { x: [-1760, -500], y: [30, 290], z: [-330, 20], level: -165 };
export const heavy = [seatOn(arms[0], 1400, { lift: THICK / 2 + 24 }), seatOn(arms[3], 1920, { lift: THICK / 2 + 24 })];
/** The guns on every arm: where a row starts, how far apart they stand, how
 * many, and how far from the middle of the arm. */
export const rows = {
  gun: { from: 1560, pitch: 105, n: 3, across: 0 },
  away: { from: 2050, pitch: 120, n: 8, across: 30 },
  over: { from: 2110, pitch: 120, n: 7, across: -30 },
};
/** The free beds: four on the starboard arm, four on the port arm and two on the long one. */
export const free = [
  ...[1040, 1130, 1220, 1310].flatMap((along) => [seatOn(arms[1], along), seatOn(arms[2], along)]),
  ...[1880, 1970].map((along) => seatOn(arms[0], along)),
];
export const scanner = seatOn(arms[3], 1400);

export function geometry() {
  begin(warm, post);
  const y = yard(8000);
  // The old post: a clean drum with its blue bands and the observation deck on its end.
  drum(y, [3550, 4450], 330, post, { n: 16, windows: { cols: 5, rows: 17, pane: [11, 8], rise: 46 } });
  for (const s of [3620, 4380]) drum(y, [s - 26, s + 26], 340, { ...post, plates: [paint.blue] }, { n: 16, bevel: 4 });
  drum(y, [3440, 3570], 190, post, { n: 16, windows: { cols: 3, rows: 2, pane: [18, 34], rise: 46 } });
  drum(y, [4430, 4540], 210, post, { n: 16 });

  // Some hulls lie here twice, and each is built only once.
  const whole = new Map([...new Set(wrecks.map((w) => w.hull))].map((hull) => [hull, hull()]));
  const dead = wrecks.map((w, i) => salvage(y, w, whole.get(w.hull)!, `wreck ${i}`));
  // Every wreck hangs on a strut from the drum or from an arm.
  const struts: [Vec3, Vec3, number][] = [
    [[-150, -200, 60], [-420, -1270, 300], 100],
    [[-300, 200, 60], [-1000, 760, 330], 110],
    [[-1000, 160, 60], [-1000, 760, 300], 90],
    [[120, 100, -200], [200, 230, -700], 120],
    [[250, 150, 60], [830, 640, 190], 90],
    [[900, -160, 0], [830, 640, 160], 60],
    [[-1250, 160, 60], [-1430, -330, 330], 90],
    [[-700, -900, 200], [-1430, -330, 300], 60],
    [[640, -160, 0], [640, -720, 190], 60],
    [[430, -900, 0], [640, -720, 190], 50],
    [[250, -700, 0], [200, -850, -450], 90],
    [[-240, 650, 0], [-60, 900, -320], 90],
    [[-900, 160, -200], [-900, 100, -760], 130],
    [[-760, 180, 60], [-760, 260, 320], 70],
  ];
  for (const [a, b, wide] of struts) beam(y, a, b, wide, pick(warm.roll, scrap));
  // One blade of a great ship of the Ykanti, with its root in the port arm.
  pinion(y, [4400, 1480, -30], [4080, 2320, 960], 200, [-0.17, -0.7, 0.68], { step: 130, thick: 40, under: ykanti.dove, tip: [0.93, ykanti.red] }); // prettier-ignore

  arms.forEach((a) => reach(y, a));
  // The market, the homes and the garden, each on a deck of its own.
  const market = deck(y, [1080, -330, 175], [880, 640], [[760, -160, 0], [1350, -160, 0], [1060, -160, 0]]); // prettier-ignore
  huts(y, market, [800, 570], [11, 8], [22, 56], [0x6b4f3a, 0x7a6a3c, 0x3f6a6a, 0x7a3b30, 0x6d6c66, 0x57463a], 330);
  const homes = deck(y, [-760, -520, 150], [620, 560], [[-560, -440, -20], [-940, -330, 200], [-700, -900, 200]]); // prettier-ignore
  beam(y, [-300, -200, 40], [-760, -520, 130], 90, 0x57463a);
  huts(y, homes, [560, 500], [8, 7], [30, 90], scrap, 110);
  const green = deck(y, [-150, 890, 170], [860, 520], [[-260, 700, 0], [-330, 1050, -30], [100, 700, 40]]); // prettier-ignore
  beam(y, [150, 200, 40], [100, 700, 40], 70, 0x57463a);
  garden(y, shift(green, 90, 0));
  // More homes hang under the arms and stand on the after one.
  const under = (a: Arm, along: number) => seatOn(a, along, { lift: THICK / 2, under: true });
  for (const [i, along, long] of [
    [0, 760, 620],
    [1, 720, 520],
  ]) {
    // prettier-ignore
    const p = under(arms[i], along);
    slab(y, p, [-130, 130], [-long / 2 - 10, long / 2 + 10], [-8, 6], 0x4a4643, { cut: 20 });
    huts(y, shift(p, 0, 0, 6), [240, long], [3, 7], [40, 120], scrap, 30);
  }
  huts(y, seatOn(arms[3], 760, { lift: THICK / 2 }), [70, 560], [2, 9], [30, 80], scrap, 30);

  const { x: bx, y: by, z: bz, level } = HANGARS;
  const block = spot([0, 0, 0], [0, 0, 1]);
  slab(y, block, [bx[0], bx[1]], [by[0], by[1]], [bz[0], bz[1]], 0x5b6673, { cut: 24 });
  for (const side of sides) {
    const wall = spot([(bx[0] + bx[1]) / 2, side > 0 ? by[1] : by[0], level], [0, side, 0], [0, 0, 1]);
    panes(y, shift(wall, 118, 0), [40, 29], [2, 26], [14, 9], warm);
    panes(y, shift(wall, -118, 0), [40, 29], [2, 26], [14, 9], { ...warm, lit: 0.35 });
    for (const along of spread(6, -525, 525))
      slab(y, shift(wall, 0, along), [-52, 52], [-88, 88], [-4, 3], along % 2 ? paint.rust : 0x4d4f50, { cut: 10 });
  }
  // The telescope, on its fork beside the homes.
  const fork = on(homes, -190, -180, 0);
  for (const side of sides) beam(y, [fork[0], fork[1] + side * 44, fork[2] - 10], [fork[0], fork[1] + side * 44, fork[2] + 130], 22, 0x6d6c66); // prettier-ignore
  rod(y.pen, [fork[0] + 70, fork[1], fork[2] + 60], [fork[0] - 130, fork[1], fork[2] + 260], 34, 0xa6adb2, { n: 12 });
  rod(y.pen, [fork[0] - 118, fork[1], fork[2] + 248], [fork[0] - 134, fork[1], fork[2] + 264], 40, 0x4f7ba8, { n: 12, glow: 0.4 }); // prettier-ignore

  // A stud under every gun and a bed under every fitting.
  for (const a of arms)
    for (const [name, { from, pitch, n, across }] of Object.entries(rows))
      for (let i = 0; i < n; i++) {
        const p = seatOn(a, from + pitch * i, { across });
        if (name === 'gun') foot(y, place(y, p), 'M', old, 22);
        else slab(y, p, [-4.5, 4.5], [-4.5, 4.5], [-20, 0], old.trim);
      }
  for (const p of heavy) foot(y, place(y, p), 'L', old, 32);
  for (const p of [...free, scanner]) slab(y, p, [-32, 32], [-32, 32], [-24, 0], 0x8a7a5c, { cut: 8 });
  return mergeGeometries([y.done(), ...dead]);
}
