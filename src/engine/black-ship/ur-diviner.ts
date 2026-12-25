import type { Vec3 } from '../../lib/astro/kepler';
import { random } from '../../lib/world/random';
import { HullBuilder } from '../aurora/mesh';

// The ship of the Ur Diviners: a ball in a cage of thorns, with a sign of
// light on her face. Nobody knows how she works, so nothing here explains it:
// no door, no gun, no seam. She stands upright, 1,000 m from tip to tip and
// 700 m from front to back, and her face looks ahead. She has shapes of her
// own and shares none with a kit. All lengths here are true metres from the
// middle of the ball, x ahead, y to port and z up.
const UNIT = 0.4;
const DEEP = 350,
  HIGH = 500,
  ACROSS = 485,
  BALL = 310;

/** The ball is silver and the thorns are dead stone. */
const silver = 0x83898f,
  stone = 0x3a3d42,
  bark = 0x22252a,
  horn = 0x565b62,
  cold = 0xbfd8ff,
  sign = 0x9a63ff,
  dot = 0xe0ccff,
  lamp = 0x58a6ff;

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; // prettier-ignore
const unit = (v: Vec3): Vec3 => {
  const d = Math.hypot(...v) || 1;
  return [v[0] / d, v[1] / d, v[2] / d];
};
const hull = (p: Vec3): Vec3 => [p[0] * UNIT, p[1] * UNIT, p[2] * UNIT];
/** A point off the middle: an angle back from the face, a turn around the axis, and a distance. */
const polar = (back: number, turn: number, r: number): Vec3 => [r * Math.cos(back), r * Math.sin(back) * Math.cos(turn), r * Math.sin(back) * Math.sin(turn)]; // prettier-ignore

/** A living branch along a line of points. It has a ridge on its back, and it
 * may close on itself. Every branch begins and ends inside another one. */
function branch(b: HullBuilder, line: Vec3[], thick: (t: number) => number, tint: number, n = 6, closed = false) {
  let up: Vec3 = unit(line[0]);
  const rings = line.map((p, i) => {
    const before = line[i ? i - 1 : closed ? line.length - 2 : 0],
      after = line[i < line.length - 1 ? i + 1 : closed ? 1 : i],
      f = unit(add(after, before, -1));
    // On the ball the ridge looks outward, and a thorn keeps the way it had.
    if (closed) up = unit(p);
    const l = unit(cross(up, f)),
      u = cross(f, l),
      r = thick(i / (line.length - 1));
    up = u;
    return Array.from({ length: n }, (_, k) => {
      const a = (k * Math.PI * 2) / n;
      return hull(add(add(p, u, Math.cos(a) * r * (k ? 1 : 1.35)), l, Math.sin(a) * r));
    });
  });
  b.skin(rings, tint, bark);
}
/** A thorn: from a point, out along one way and bent toward another. */
function thorn(b: HullBuilder, from: Vec3, out: Vec3, bend: Vec3, long: number, r: number, tint = horn) {
  const line = Array.from({ length: 5 }, (_, i): Vec3 => {
    const t = i / 4;
    return add(add(from, out, long * t), bend, long * 0.55 * t * t);
  });
  branch(b, line, (t) => r * (1 - t) ** 0.85 + 0.12, tint, 4);
}

/** Our own sign, with the idea of theirs: a ring, a star of six points and a
 * dot. The ring is open where the long points of the star go through it. */
function drawSign(b: HullBuilder) {
  // A place on the face, seen from ahead, just off the ball.
  const on = (r: number, a: number, lift = 1.6): Vec3 => {
    const [y, z] = [r * Math.cos(a), r * Math.sin(a)];
    return hull([Math.sqrt((BALL + lift) ** 2 - y * y - z * z), y, z]);
  };
  const arc = (r0: number, r1: number, a0: number, a1: number, tint: number, glow: number, lift?: number) => {
    const n = Math.ceil((a1 - a0) / 0.13),
      turns = Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n);
    b.patch(turns.map((a) => [on(r0, a, lift), on(r1, a, lift)]), tint, glow); // prettier-ignore
  };
  // A dark bed, so that the light has an edge.
  arc(124, 158, 0, Math.PI * 2, bark, 0, 0.7);
  const third = Math.PI / 3;
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 2 + i * third,
      // Points up and down are longer than the four beside them.
      reach = i % 3 ? 150 : 204;
    arc(135, 147, a + 0.17, a + third - 0.17, sign, 1.1);
    // Each ray is a thin blade with a waist, and does not touch the next one.
    const half = (r: number) => (r < 60 ? 0.05 + (r - 34) * 0.0072 : 0.237 * ((reach - r) / (reach - 60)) ** 1.25);
    const rows = [34, 46, 60, 80, 104, 130, 0.93 * reach, reach].map((r) => [on(r, a - half(r)), on(r, a), on(r, a + half(r))]); // prettier-ignore
    b.patch(rows, sign, 1.1);
  }
  b.patch(
    [0.1, 9, 17].map((r) => Array.from({ length: 15 }, (_, i) => on(r, (i * Math.PI) / 7))),
    dot,
    1.8,
  );
}

/** What turns inside the cage. The sign is on it and turns with it. */
function ball(b: HullBuilder) {
  // The ball, and one cold line of light around it where it turns.
  const back = Array.from({ length: 23 }, (_, i) => (i * Math.PI) / 22);
  b.skin(back.map((a) => Array.from({ length: 44 }, (_, k) => hull(polar(Math.max(0.002, Math.min(Math.PI - 0.002, a)), (k * Math.PI) / 22, BALL)))), silver); // prettier-ignore
  const belt = (from: number, to: number, r: number, tint: number, glow = 0) =>
    b.patch(Array.from({ length: 49 }, (_, k) => [from, to].map((a) => hull(polar(a, (k * Math.PI) / 24, r)))), tint, glow); // prettier-ignore
  belt(1.545, 1.597, BALL + 0.9, bark);
  belt(1.565, 1.577, BALL + 1.6, cold, 0.8);
  drawSign(b);
}
/** The ball by itself, for a picture in which it turns about her keel. */
export function inner() {
  const b = new HullBuilder();
  ball(b);
  return b.geometry();
}

export function geometry() {
  const b = new HullBuilder();
  ball(b);
  grow(b);
  return b.geometry();
}
/** What stands still when the ball turns: her cage and the six lights. */
export function cage() {
  const b = new HullBuilder();
  grow(b);
  return b.geometry();
}
function grow(b: HullBuilder) {
  const roll = random('ur-diviner');

  // Three hoops around the axis hold the cage: around the face, the middle and the back.
  const wave = (k: number, by: number) => Math.sin((k * Math.PI) / 6) * by;
  const hoop = (a: number, r: number, thick: number, sway: number) =>
    branch(b, Array.from({ length: 41 }, (_, k) => polar(a + wave(k * 1.2, sway), (k * Math.PI) / 20, r)), (t) => thick * (1 + 0.16 * Math.sin(t * Math.PI * 24)), stone, 6, true); // prettier-ignore
  hoop(0.8, 321, 13, 0.035);
  hoop(1.44, 325, 17, 0.05);
  hoop(2.36, 321, 13, 0.035);

  // Eight ribs run from the face to the back. They lean a little, like stems
  // that grew, and the four great ones carry the spikes.
  for (let i = 0; i < 8; i++) {
    const great = i % 2 === 0,
      turn = (i * Math.PI) / 4,
      lean = great ? 0.05 : 0.13,
      at = (t: number, r = 324) => polar(0.74 + 1.72 * t, turn + lean * Math.sin(t * Math.PI * 2), r);
    branch(b, Array.from({ length: 16 }, (_, k) => at(k / 15)), (t) => (great ? 18 : 12) * (0.04 + Math.sin(Math.PI * t) ** 0.6), stone); // prettier-ignore
    // Thorns stand on every rib, always at its back and never twice the same.
    const count = great ? 8 : 7;
    for (let k = 0; k < count; k++) {
      const t = 0.06 + (0.88 * (k + 0.3 + 0.4 * roll())) / count;
      if (great && Math.abs(t - 0.5) < 0.09) continue;
      const root = at(t, 326),
        out = unit(root),
        away = unit(add(at(t + 0.03), at(t - 0.03), -1)),
        aside = cross(out, away),
        // Ahead of the middle they lean to the face, and behind it to the back.
        way = unit(add(add(out, away, t < 0.5 ? -0.5 : 0.5), aside, (roll() - 0.5) * 0.9));
      thorn(b, add(root, out, -5), way, unit(add(out, away, t < 0.5 ? -1.2 : 1.2)), 34 + 30 * roll(), 8 + 3 * roll());
    }
  }

  // Claws around the face and around the back. Their tips are her front and her stern.
  for (const end of [1, -1])
    for (let i = 0; i < 8; i++) {
      const turn = ((i + 0.5) * Math.PI) / 4,
        a = end > 0 ? 0.8 : Math.PI - 0.78,
        root = polar(a, turn, 318),
        long = i % 2 ? 1 : 0.72,
        tip: Vec3 = [root[0] + (end * DEEP - root[0]) * long, root[1] * (1.12 - 0.2 * long), root[2] * (1.12 - 0.2 * long)]; // prettier-ignore
      const line = Array.from({ length: 7 }, (_, k): Vec3 => {
        const t = k / 6,
          bulge = Math.sin(Math.PI * t) * 26,
          out = unit([0, root[1], root[2]]);
        return add(add([root[0] + (tip[0] - root[0]) * t, 0, 0], [0, root[1] + (tip[1] - root[1]) * t, root[2] + (tip[2] - root[2]) * t]), out, bulge); // prettier-ignore
      });
      branch(b, line, (t) => 13 * (1 - t) ** 0.8 + 0.05, horn, 5);
    }

  // The four long spikes. Each grows out of a knot where a great rib meets the
  // middle hoop, is wound by two thin stems, and has a crown of thorns.
  for (const [turn, reach] of [
    [0, ACROSS],
    [Math.PI / 2, HIGH],
    [Math.PI, ACROSS],
    [-Math.PI / 2, HIGH],
  ]) {
    const out: Vec3 = [0, Math.cos(turn), Math.sin(turn)],
      side = cross(out, [1, 0, 0]),
      from = 300,
      along = (t: number): Vec3 => add([18 * Math.sin(Math.PI * t) * (1 - t), 0, 0], out, from + (reach - from) * t);
    branch(b, Array.from({ length: 11 }, (_, k) => along(k / 10)), (t) => 34 * (1 - t) ** 1.25 * (1 + 0.1 * Math.sin(t * 40)) + 0.05, stone, 8); // prettier-ignore
    for (const phase of [0, Math.PI]) {
      const stem = Array.from({ length: 12 }, (_, k): Vec3 => {
        const t = (k / 11) * 0.62,
          a = phase + t * 9,
          r = 40 * (1 - t) ** 1.5 + 2;
        return add(add(along(t), [1, 0, 0], Math.cos(a) * r), side, Math.sin(a) * r);
      });
      branch(b, stem, (t) => 6.5 * (1 - t) + 1.4, bark, 4);
    }
    for (let k = 0; k < 10; k++) {
      const t = 0.1 + 0.062 * k,
        a = k * 2.4,
        way = unit(add(add([Math.cos(a), 0, 0], side, Math.sin(a)), out, 0.35));
      thorn(b, along(t), way, out, 58 * (1 - t) + 10, 9 * (1 - t) + 1.5);
    }
  }

  // Six small lights in two rows are all there is on her back.
  for (const y of [-64, 0, 64])
    for (const z of [30, -30]) {
      const x = -Math.sqrt(BALL ** 2 - y * y - z * z);
      const ring = (r: number, off: number) =>
        Array.from({ length: 13 }, (_, i): Vec3 => hull([x - off, y + r * Math.cos((i * Math.PI) / 6), z + r * Math.sin((i * Math.PI) / 6)])); // prettier-ignore
      b.patch([ring(18, -9), ring(16, 5), ring(12, 6)], bark);
      b.patch([ring(12, 5.6), ring(6, 5.6), ring(0.1, 5.6)], lamp, 1.5);
    }
}
