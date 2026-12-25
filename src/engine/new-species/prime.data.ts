import type { Vec3 } from '../../lib/astro/kepler';
import type { HullSpec } from './spec';

// 9,700 km across, so one unit is 24 km. The world is laid out on a cube, the
// block of the Omni Union: six faces of 11 by 11 cells, blown up to a sphere.
// Every line of cells is a great circle, which is why it looks a little too
// straight. Five faces carry a gun in each cell. The sixth holds the drives,
// and the fourth ring of cells round them carries the rest:
// 5 x 11 x 11 + 4 x 8 = 637.

export type Face = { name: string; out: Vec3; u: Vec3; v: Vec3 };
export const faces: Face[] = [
  { name: 'Bow', out: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { name: 'Stern', out: [-1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { name: 'Crown', out: [0, 0, 1], u: [0, 1, 0], v: [1, 0, 0] },
  { name: 'Keel', out: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
  { name: 'Port', out: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { name: 'Starboard', out: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
];
/** Cells along a face, and the half width in degrees of the trench between two faces. Asleep only a line is left of it. */
export const across = 11,
  trench = 2.4,
  seal = 0.13;
/** The mean radius of the ground, and the radius where every gun ends. */
export const ground = 198.5,
  tip = 200;

/** The width of a cell in degrees. */
export const pitch = (90 - 2 * trench) / across;
/** The way out of the world at a place on a face, counted in cells from its corner. A narrower trench spreads the cells. */
export function toward({ out, u, v }: Face, i: number, j: number, gap = trench): Vec3 {
  const [a, b] = [i, j].map((n) => Math.tan(((gap - 45 + (n * (90 - 2 * gap)) / across) * Math.PI) / 180));
  const d = Math.hypot(1, a, b);
  return out.map((n, k) => (n + u[k] * a + v[k] * b) / d) as Vec3;
}
/** Rings of cells between a cell and the middle of its face. */
export const ringOf = (i: number, j: number) => Math.max(Math.abs(i - 5), Math.abs(j - 5));
export const armed = (face: Face, i: number, j: number) => face.name !== 'Stern' || ringOf(i, j) === 4;

const guns = faces.flatMap((face) =>
  Array.from({ length: across * across }, (_, n) => ({ face, i: n % across, j: Math.floor(n / across) })).filter((c) =>
    armed(face, c.i, c.j),
  ),
);

export const spec: HullSpec = {
  color: 0xc9ccff,
  plume: 0xc9ccff,
  lips: -200,
  sleeps: true,
  drives: [
    [26.8, 24.74, 83],
    [26.8, -24.74, 83],
  ],
  outline: [
    [2, 2, -2],
    [292, 291, -290],
    [396, 394, -393],
    [455, 454, -453],
    [484, 484, -484],
    [500, 500, -500],
    [487, 483, -482],
    [455, 453, -452],
    [397, 393, -393],
    [294, 290, -294],
    [116, 106, -106],
  ],
  views: [
    { label: 'Where three faces meet', pose: [110, 110, 110, 0.8, 0.95, 190] },
    { label: 'Drives', pose: [-185, 0, 0, 2.8, 1.2, 240] },
  ],
  mounts: guns.map(({ face, i, j }, n) => {
    const out = toward(face, i + 0.5, j + 0.5);
    return {
      id: `mega-mac-${n + 1}`,
      name: `Mega-MAC ${n + 1}`,
      size: 'XL',
      mount: 'turret',
      // The mouth of the barrel, for the hull's own mesh shows the gun.
      at: out.map((v) => v * tip) as Vec3,
      facing: out,
      up: out,
      arc: 60,
      part: 'mac-mega',
      group: `${face.name} mega-MACs`,
      builtIn: true,
    };
  }),
};
