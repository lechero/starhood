import { Vector3, type BufferGeometry } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { HullBuilder } from '../aurora/mesh';

// Skippy the Magnificent, about 12 cm tall, drawn 100 units tall and standing
// up: z from -50 to 50. His body is a plain chrome can. One faint ring of blue
// light round the shoulder is all that shows he is awake.
const chrome = 0xd3d8df,
  rim = 0xb4bbc6,
  shade = 0x7f8794,
  mood = 0x58b8ff;

const round = 48;
const circle = (r: number, z: number): Vec3[] =>
  Array.from({ length: round }, (_, i): Vec3 => {
    const a = (i * 2 * Math.PI) / round;
    return [r * Math.cos(a), r * Math.sin(a), z];
  });
// A profile of [radius, height] turned about the upright axis. The ends close
// to a point, so there is no flat cap to catch the light badly.
const turn = (b: HullBuilder, profile: number[][], paint: number, glow = 0) =>
  b.shell(
    profile.map(([r, z]) => circle(r, z)),
    paint,
    { glow },
  );
const arc = (r: number, z: number, size: number, from: number, to: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / n;
    return [r + size * Math.cos(a), z + size * Math.sin(a)];
  });

function can(b: HullBuilder) {
  const q = Math.PI / 2;
  // Foot: a shallow dome set up inside a rolled rim.
  turn(b, [[0, -45.6], [8, -46], [14, -47], [18.4, -48.6], [19.4, -49.4]], shade);
  turn(b, [...arc(20.6, -48.7, 1.3, -q * 1.9, 0, 4), [23.4, -45.4], [25.6, -42.4], [26.6, -40.4], [27, -38]], rim);
  // The wall and the rounded shoulder.
  turn(b, [[27, -38], [27, 31.4]], chrome);
  turn(b, [[27, 32.8], ...arc(20.4, 34, 6.6, 0.1, q * 0.78, 7), [21.6, 42.8], [21, 45]], chrome);
  // The ring of light lies in a groove between them.
  turn(b, [[27, 31.4], [26.5, 31.6], [26.5, 32.6], [27, 32.8]], shade);
  turn(b, [[26.56, 31.62], [26.74, 31.9], [26.74, 32.3], [26.56, 32.58]], mood, 1.1);
  // The lid: a rolled rim round a slightly domed top.
  turn(b, [[21, 45], [21.4, 46.6], ...arc(20.9, 48.5, 1.5, -0.6, q * 2.1, 6), [18.8, 47.6]], rim);
  turn(b, [[18.8, 47.6], [17.6, 46.8], [16.4, 47], [12, 48.2], [6, 49], [0, 49.3]], chrome);
}

// Chrome is only the room round it, and he has none. So a few soft bands of
// dark and light are laid into the metal, as a photographer's lamps would.
function polish(mesh: BufferGeometry) {
  const { position, normal, color, glow } = mesh.attributes;
  for (let i = 0; i < position.count; i++) {
    if (glow.getX(i) > 0 || position.getZ(i) > 50.05) continue;
    const a = Math.atan2(normal.getY(i), normal.getX(i)),
      flat = Math.abs(normal.getZ(i)) ** 2;
    const band = 0.74 + 0.3 * Math.cos(2 * a - 1.1) + 0.2 * Math.cos(5 * a + 0.4) - 0.16 * Math.cos(3 * a),
      k = Math.max(0.3, band * (1 - flat) + flat * (0.72 + 0.28 * Math.cos(2 * a)));
    color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * Math.min(1.05, k * 1.05));
  }
  return mesh;
}

export function skippyGeometry() {
  const b = new HullBuilder();
  can(b);
  return polish(b.geometry());
}

// ---- The admiral's hat: fore and aft, navy blue, and far too much gold.

const navy = 0x1f3270,
  gold = 0xf2b63c,
  white = 0xeef2fa;

// The outline of the hat from the side, along x, as the lower and the upper
// edge at a share u from the back (-1) to the front (1).
const reach = 31;
const brim = (u: number) => 47.4 + 5.4 * Math.abs(u) ** 2.6,
  crest = (u: number) => 50.5 + 20 * (1 - Math.abs(u) ** 1.7) ** 0.8 + 3.6 * Math.abs(u) ** 6;
const thick = (u: number) => 11.5 * (1 - Math.abs(u) ** 2.4) ** 0.7 + 1;

function hat(b: HullBuilder) {
  const n = 20,
    m = 14;
  const section = (u: number, grow = 0): Vec3[] => {
    const lo = brim(u) - grow * 0.4,
      hi = crest(u) + grow,
      w = thick(u) + grow;
    return Array.from({ length: m }, (_, i): Vec3 => {
      const a = (i * 2 * Math.PI) / m,
        up = 0.5 + 0.5 * Math.sin(a);
      // Full at the brim, and drawn to an edge at the crest.
      return [u * reach, w * Math.cos(a) * (1.12 - 0.5 * up), lo + (hi - lo) * up];
    });
  };
  const steps = Array.from({ length: n + 1 }, (_, i) => -Math.cos((Math.PI * i) / n) * 0.985);
  b.skin(
    steps.map((u) => section(u)),
    navy,
  );
  // Braid runs along the crest, along the brim and up both sides.
  const cord = (path: Vec3[], r: number, paint: number) =>
    b.skin(
      path.map((p, i) => {
        const a = path[Math.max(0, i - 1)],
          c = path[Math.min(path.length - 1, i + 1)];
        const t = new Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(),
          e = new Vector3(0, 1, 0).cross(t).normalize(),
          f = t.clone().cross(e);
        return Array.from({ length: 5 }, (_, k): Vec3 => {
          const turn = (k * 2 * Math.PI) / 5;
          return new Vector3(...p)
            .addScaledVector(e, r * Math.cos(turn))
            .addScaledVector(f, r * Math.sin(turn))
            .toArray();
        });
      }),
      paint,
    );
  const along = (z: (u: number) => number, y: (u: number) => number, twist = 0) =>
    Array.from({ length: 29 }, (_, i): Vec3 => {
      const u = -0.97 + (1.94 * i) / 28;
      return [u * reach, y(u) + twist * Math.sin(i * 1.3), z(u) + twist * Math.cos(i * 1.3)];
    });
  cord(along((u) => crest(u) + 0.3, () => 0, 0.35), 1.15, gold);
  for (const side of [-1, 1]) {
    cord(along((u) => brim(u) + 1.6, (u) => side * (thick(u) * 1.02 + 0.3), 0.25), 0.95, gold);
    // A cockade in the middle: a gold rose on white.
    const rose = (r: number, out: number) =>
      Array.from({ length: 16 }, (_, i): Vec3 => {
        const a = (i * Math.PI) / 8,
          k = i % 2 ? 1 : 0.84;
        return [r * k * Math.cos(a), side * (9.4 + out), 61 + r * k * Math.sin(a)];
      });
    b.skin([rose(4.8, -3), rose(4.8, 0.7), rose(3.4, 1.1)], white);
    b.skin([rose(2.9, 0.6), rose(2.6, 1.7), rose(0.8, 2.1)], gold);
    // Scrambled egg: leaves of gold that spread from it both ways.
    for (const way of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const u = way * (0.24 + i * 0.105),
          z0 = brim(u) + 3.2;
        cord(
          [0, 0.5, 1].map((t): Vec3 => {
            const z = z0 + t * (crest(u) - z0) * 0.56,
              up = (z - brim(u)) / (crest(u) - brim(u));
            return [
              u * reach + way * 3 * t * t,
              side * (thick(u) * Math.sqrt(Math.max(0.05, 1 - (2 * up - 1) ** 2)) * (1.12 - 0.5 * up) + 0.35),
              z,
            ];
          }),
          0.66,
          gold,
        );
      }
  }
  // A tassel hangs at each end.
  for (const end of [-1, 1])
    for (let i = 0; i < 5; i++) {
      const x = end * (reach * 0.97 + 0.2),
        y = (i - 2) * 0.8;
      cord([[x, y * 0.4, crest(0.97) - 1], [x + end * 1.6, y * 0.8, crest(0.97) - 3.4], [x + end * 1.3, y * 1.2, crest(0.97) - 7.4]], 0.5, gold);
    }
}

export function skippyAdmiral() {
  const b = new HullBuilder();
  can(b);
  hat(b);
  return polish(b.geometry());
}
