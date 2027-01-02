import type { Vec3 } from '../../lib/astro/kepler';
import { black, blue, gunmetal, HullBuilder, ice, iron, navy, slate, steel, zinc } from '../aurora/mesh';
import { sides } from '../aurora/shell';
import { block, level, spin } from '../aurora/surfaces';
import { gunLength } from '../fleet-arsenal';
import { ease } from '../jung/kit';
import {
  facet,
  footing,
  type Height,
  mix,
  part,
  type Plan,
  plate,
  type Side,
  skinOver,
  stationsThrough,
  turned,
  well,
} from './blended-hull';

// What the Falcon and the Super Falcon share, as craft from one yard: the
// cockpit, the ball turret, the wheels and the way they are marked.

/** True for the craft that stand far off in a hangar: then the fittings are left away. */
export const afar = () => level() < 0.6;

export const mirrored = (line: Plan[], s: number) => line.map(([x, y]): Plan => [x, s * y]);
export const four = (corners: Plan[], s: number) => mirrored(corners, s) as [Plan, Plan, Plan, Plan];

/** A tandem canopy that lies on the spine. Stations run forward, and the hoops are listed from the bow. */
export type Canopy = {
  fore: number;
  aft: number;
  hoops: number[];
  /** The broad hoop, which the glass opens about. */
  main: number;
  /** Station, half the width of the glass, and how high it bows over the spine. */
  glass: number[][];
  top: Height;
  floor: number;
  seats: [x: number, z: number][];
};
const paneAt = ({ glass, top }: Canopy, x: number, t: number): Vec3 => {
  const [, wide, bow] = ease(glass, x),
    a = (t * Math.PI) / 2,
    y = wide * Math.sin(a),
    sill = top(x, wide) - 0.01;
  return [x, y, mix(sill, top(x, 0) + bow, Math.cos(a) ** 0.9)];
};
/** The hole to cut for it, in plan. */
export const tub = ({ glass, fore, aft }: Canopy) => {
  const edge = Array.from({ length: 9 }, (_, i) => mix(aft + 0.25, fore - 0.4, i / 8)).map((x): [number, number] => [
    x,
    ease(glass, x)[1] - 0.03,
  ]);
  return [...edge, ...edge.map(([x, y]): [number, number] => [x, -y]).reverse()];
};
/** The frame of the glass, and behind it two seats in tandem with their crew and screens. */
export function cockpit(b: HullBuilder, canopy: Canopy) {
  const pane = (x: number, t: number) => paneAt(canopy, x, t);
  const xs = stationsThrough([canopy.aft, ...[...canopy.hoops].reverse(), canopy.fore], 0.28);
  const nt = Math.max(4, Math.round(7 * level()));
  const across = Array.from({ length: 2 * nt + 1 }, (_, i) => i / nt - 1);
  const shell = xs.map((x) => across.map((t) => pane(x, t)));
  if (afar()) {
    b.shell([...shell].reverse(), (_, i) => (Math.abs(i - nt + 0.5) > nt - 1 ? black : 0x1672a6), { open: true });
    return;
  }
  // Bars of the frame, each a strap that follows the glass and stands off it.
  const bar = (path: Vec3[], wide: Vec3, paint: number, lift = 0.035) => {
    const raised = path.map(([x, y, z], i): Vec3 => {
      const a = path[Math.max(0, i - 1)],
        c = path[Math.min(path.length - 1, i + 1)];
      const along: Vec3 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const n: Vec3 = [
        wide[1] * along[2] - wide[2] * along[1],
        wide[2] * along[0] - wide[0] * along[2],
        wide[0] * along[1] - wide[1] * along[0],
      ];
      const d = (Math.hypot(...n) || 1) * (n[2] < 0 ? -1 : 1);
      return [x + (n[0] / d) * lift, y + (n[1] / d) * lift, z + (n[2] / d) * lift];
    });
    const shift = (p: Vec3, k: number): Vec3 => [p[0] + wide[0] * k, p[1] + wide[1] * k, p[2] + wide[2] * k];
    // Wound so that it faces up, whichever way its path runs.
    const m = raised.length >> 1,
      along = [0, 1].map((k) => raised[m][k] - raised[m - 1][k]),
      w = wide[0] * along[1] - wide[1] * along[0] > 0 ? 1 : -1;
    b.patch(
      raised.map((p, i) => [shift(path[i], -w), shift(p, -0.8 * w), shift(p, 0.8 * w), shift(path[i], w)]),
      paint,
    );
  };
  const arc = Array.from({ length: 19 }, (_, i) => i / 9 - 1);
  for (const [i, x] of canopy.hoops.entries())
    bar(
      arc.map((t) => pane(x, t)),
      [i === canopy.main ? 0.13 : 0.07, 0, 0],
      i === canopy.main ? zinc : gunmetal,
    );
  bar(
    xs.filter((x) => x <= canopy.hoops[0] + 0.01).map((x) => pane(x, 0)),
    [0, 0.045, 0],
    gunmetal,
  );
  for (const s of sides) {
    // The sill, and a band of glass that is left to catch the light.
    bar(
      xs.map((x) => pane(x, s)),
      [0, 0.06, 0.02],
      black,
    );
    for (const [k, from] of canopy.hoops.entries()) {
      const to = k ? canopy.hoops[k - 1] : canopy.fore - 0.15;
      const run = Array.from({ length: 9 }, (_, i) => mix(from + 0.14, to - 0.12, i / 8));
      b.patch(
        run.map((x) => (s > 0 ? [0.97, 0.84] : [0.84, 0.97]).map((t) => pane(x, s * t))),
        0x0e3e5c,
      );
    }
  }
  // The tub: walls down from the sill, a floor, and two seats in tandem.
  const wall = (s: number) =>
    xs.map((x): Vec3[] => {
      const [, y, z] = pane(x, s);
      return [
        [x, y, z],
        [x, y * 0.92, Math.min(z - 0.05, canopy.floor + 0.07)],
        [x, 0, Math.min(z - 0.06, canopy.floor)],
      ];
    });
  for (const s of sides) b.patch(s > 0 ? wall(s) : wall(s).reverse(), 0x1b222d);
  for (const [x, z] of canopy.seats) {
    // Seat, headrest, the one who sits in it, and a desk of lit screens.
    block(b, x - 0.08, 0, z + 0.06, 0.62, 0.56, 0.2, 0x2a313d, { n: 10 });
    block(b, x - 0.44, 0, z + 0.42, 0.18, 0.54, 0.8, 0x2a313d, { n: 10 });
    block(b, x - 0.46, 0, z + 0.86, 0.16, 0.3, 0.2, black, { n: 8 });
    block(b, x - 0.2, 0, z + 0.36, 0.3, 0.46, 0.5, slate, { n: 10 });
    for (const s of sides) block(b, x + 0.02, s * 0.27, z + 0.34, 0.46, 0.12, 0.12, slate, { n: 8 });
    spin(
      b,
      [x - 0.16, 0, z + 0.78],
      [
        [0, -0.18],
        [0.11, -0.15],
        [0.16, -0.07],
        [0.175, 0.02],
        [0.155, 0.1],
        [0.1, 0.16],
        [0, 0.19],
      ],
      (k, i) => (k > 0 && k < 4 && (i < 4 || i > 11) ? 0x1672a6 : zinc),
      { axis: 'z', n: 16 },
    );
    block(b, x + 0.66, 0, z + 0.2, 0.3, 0.84, 0.34, 0x202733, { n: 10 });
    for (const y of [-0.27, 0, 0.27])
      b.quad(
        [x + 0.5, y - 0.11, z + 0.18],
        [x + 0.5, y + 0.11, z + 0.18],
        [x + 0.56, y + 0.11, z + 0.38],
        [x + 0.56, y - 0.11, z + 0.38],
        y ? blue : ice,
        1.1,
      );
    for (const s of sides) b.box(x + 0.1, s * 0.42, z + 0.16, 0.7, 0.1, 0.08, black);
  }
}

/** A ball in its collar under a hull, and the barrels that stand out of it. */
export function ballMount(b: HullBuilder, [x, , z]: Vec3, r: number, guns: readonly Vec3[]) {
  // A collar, and the ball in it with the slot its barrels move in.
  if (!afar())
    turned(
      b,
      [x, 0, z + 0.02],
      [
        [r + 0.04, 0.1],
        [r + 0.14, 0.02],
        [r + 0.14, -0.06],
        [r + 0.02, -0.1],
      ],
      black,
      { axis: 'z', n: 28 },
    );
  const n = afar() ? 4 : 9;
  spin(
    b,
    [x, 0, z],
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i / n) * (Math.PI / 2 + 0.2) - Math.PI / 2;
      return [r * Math.cos(a), r * Math.sin(a) * 0.96];
    }),
    (k) => (k === n - 1 ? steel : gunmetal),
    { axis: 'z', n: 28 },
  );
  if (!afar()) {
    block(b, x + 0.36, 0, z - 0.16, 0.6, 0.72, 0.46, black, { n: 10 });
    block(b, x + 0.52, 0, z - 0.16, 0.34, 0.6, 0.34, iron, { n: 10 });
  }
  for (const [gx, gy, gz] of guns) {
    const end = gunLength;
    if (afar()) {
      b.box(gx + end / 2, gy, gz, end, 0.17, 0.17, navy);
      b.box(gx + end - 0.2, gy, gz, 0.4, 0.24, 0.24, steel);
      continue;
    }
    spin(
      b,
      [gx, gy, gz],
      [
        [0.13, 0.3],
        [0.13, 0.82],
        [0.13, 0.82],
        [0.085, 0.9],
        [0.085, end - 0.42],
        [0.085, end - 0.42],
        [0.12, end - 0.38],
        [0.12, end - 0.04],
        [0.105, end],
        [0.105, end],
        [0.06, end],
        [0.05, end - 0.2],
        [0, end - 0.2],
      ],
      (k) => (k >= 11 ? ice : k === 6 || k === 7 ? steel : k > 8 ? black : navy),
      { n: 14, glow: (k) => (k >= 11 ? 1.5 : 0) },
    );
    for (let i = 0; i < 4; i++)
      spin(
        b,
        [gx, gy, gz],
        [
          [0.088, 1 + i * 0.16],
          [0.115, 1.03 + i * 0.16],
          [0.115, 1.07 + i * 0.16],
          [0.088, 1.1 + i * 0.16],
        ],
        slate,
        { n: 12 },
      );
  }
}

/** One leg with its wheels down: where it stands, the radius of a wheel, and half the gap between the two. */
export type Leg = { at: Plan; r: number; tread: number };
export function leg(
  b: HullBuilder,
  skin: Side,
  { at: [x, y], r, tread }: Leg,
  s: number,
  ground: number,
  door: number,
) {
  const hip = skin.at(x, y),
    axle = ground + r;
  if (afar()) {
    b.box(x, s * y, (hip + axle) / 2, 0.24, 0.24, hip - axle + 0.3, steel);
    turned(
      b,
      [x, s * y, axle],
      [
        [0, -tread - 0.1],
        [r, -tread],
        [r, tread],
        [0, tread + 0.1],
      ],
      0x14171c,
      { axis: 'y', n: 20 },
    );
    return;
  }
  const place = footing(skin, x, s * y);
  b.graft(
    part((f) => well(f, 2, tread * 2 + 0.1, 0.5, { skin: skinOver(skin, place), floor: 0x10151d })),
    place,
  );
  turned(
    b,
    [x, s * y, hip + 0.4],
    [
      [0.15, 0],
      [0.15, -0.95],
      [0.15, -0.95],
      [0.19, -0.97],
      [0.19, -1.05],
      [0.19, -1.05],
      [0.1, -1.07],
      [0.1, axle - hip - 0.4],
    ],
    (k) => (k > 5 ? 0xb9c4d2 : k > 1 ? black : steel),
    { axis: 'z', n: 14 },
  );
  // A drag brace forward, the axle and a pair of wheels.
  const foot: Vec3 = [x, s * y, axle + 0.34],
    root: Vec3 = [x + 0.85, s * y, hip + 0.2];
  for (const d of [-0.07, 0.07])
    facet(
      b,
      [
        [root[0], root[1] + d, root[2]],
        [root[0] - 0.12, root[1] + d, root[2]],
        [foot[0], foot[1] + d, foot[2]],
        [foot[0] + 0.1, foot[1] + d, foot[2]],
      ],
      [0, d, 0],
      slate,
    );
  turned(
    b,
    [x, s * y, axle],
    [
      [0.07, -tread - 0.16],
      [0.07, tread + 0.16],
    ],
    steel,
    { axis: 'y', n: 10 },
  );
  for (const side of sides)
    turned(
      b,
      [x, s * y + side * tread, axle],
      [
        [0, -0.15],
        [r * 0.52, -0.15],
        [r * 0.52, -0.15],
        [r * 0.6, -0.1],
        [r * 0.62, -0.14],
        [r * 0.9, -0.13],
        [r, -0.06],
        [r, 0.06],
        [r * 0.9, 0.13],
        [r * 0.62, 0.14],
        [r * 0.6, 0.1],
        [r * 0.52, 0.15],
        [r * 0.52, 0.15],
        [0, 0.15],
      ],
      (k) => (k < 3 || k > 9 ? zinc : 0x14171c),
      { axis: 'y', n: 22 },
    );
  // Doors hang open either side of the leg.
  for (const side of sides) b.box(x, s * y + side * (tread + 0.12), hip - 0.36, 1.9, 0.05, 0.72, door);
}
/** The mouth of its well, for HullBuilder.cutRoom. */
export function cutForLeg(b: HullBuilder, skin: Side, { at: [x, y], tread }: Leg, s: number) {
  const e = footing(skin, x, s * y).elements;
  b.cutRoom(
    [e[12], e[13], e[14]],
    [e[0], e[1], e[2]],
    [e[4], e[5], e[6]],
    [e[8], e[9], e[10]],
    2,
    tread * 2 + 0.1,
    0.5,
  );
}
/** The same well shut, in flight. */
export function legDoors(b: HullBuilder, skin: Side, { at: [x, y], tread }: Leg, s: number, door: number) {
  const w = tread + 0.08;
  plate(
    b,
    skin,
    four(
      [
        [x - 1.05, y - w],
        [x + 1.05, y - w],
        [x + 1.05, y + w],
        [x - 1.05, y + w],
      ],
      s,
    ),
    door,
    { rise: 0.02, skirt: black },
  );
}

/** A row of slanted warning stripes along an opening. */
export function stripes(
  b: HullBuilder,
  side: Side,
  [x, y]: Plan,
  heading: number,
  length: number,
  off: number,
  s: number,
) {
  const n = Math.round(length / 0.24),
    c = Math.cos(heading),
    d = Math.sin(heading);
  for (let i = 0; i < n; i++) {
    const t = -length / 2 + (i + 0.25) * (length / n);
    const at = (u: number, v: number): Plan => [x + u * c - v * d, s * (y + u * d + v * c)];
    plate(b, side, [at(t, off), at(t + 0.11, off), at(t + 0.19, off + 0.14), at(t + 0.08, off + 0.14)], 0xb98a2e, {
      rise: 0.022,
    });
  }
}
