import { sides } from '../hull-kit';
import {
  band,
  blister,
  body,
  bead,
  collar,
  cream,
  crews,
  drive,
  fresh,
  glaze,
  lamps,
  lump,
  old,
  patch,
  pen,
  seats,
  shade,
  smooth,
  vents,
} from './republic-kit';
import { spec } from './scout.data';

// The Republic scout, 50 m: a jar with one big engine in its mouth, a long
// boom that keeps the finest sensors away from it, and two listening vanes
// like the fins of a ray. Her crew is Oan, so her band is ochre, her bow is
// a beak and a ridge runs down her back. Everything is in metres.
const hull = body(
  [
    [9, 1.7, 2, -1.7, 0.1],
    [17, 3.4, 3.1, -3, 0],
    [26, 4.3, 3.6, -3.8, -0.1],
    [35, 4, 3.6, -3.6, 0],
    [42.5, 3.1, 3.3, -2.8, 0.2],
    [49, 3.6, 3.8, -3.4, 0.2],
  ],
  { nose: 6 },
);
const boom = body(
  [
    [1.4, 0.34, 0.44, -0.24, 0.1],
    [8, 0.5, 0.6, -0.4, 0.1],
    [14, 1.15, 1.25, -1.05, 0.1],
  ],
  { square: 2 },
);

export function geometry() {
  const p = pen(50);
  glaze(p, hull, { seed: 'scout', strakes: 10, pitch: 1.05, wear: 0.12, line: 0.036 });
  band(p, hull, 45, 46.4, crews.oan, 0.16);
  drive(p, 50, 0, 0.2, 3.5);

  // The boom: a seeker head at the tip, and collars where it telescopes.
  smooth(p, boom, cream);
  lump(p, [0, 2.7], [0, 1.5], [-0.65, 0.85], fresh, { square: 2 });
  band(p, boom, 2.4, 3, crews.oan, 0.2);
  for (const s of [4.6, 6.8]) band(p, boom, s, s + 0.5, old, 0.14);
  band(p, boom, 8.7, 9.7, fresh, 0.3);

  // The cockpit, and behind the sensors the ridge down her back.
  blister(p, {
    s: [12.4, 20.4],
    z: [1.7, 4.7],
    wide: 4.5,
    seed: 'cockpit',
    panes: 7,
    arc: 1.5,
    fore: 0.42,
    brow: 0.16,
  });
  const ridge = body(
    [
      [37.4, 0.75, 4.4, 2.6, 3],
      [42, 0.7, 5.1, 2.6, 3],
      [48.2, 0.55, 5.3, 2.6, 3],
    ],
    { nose: 3, tail: 1.6, square: 2.6 },
  );
  smooth(p, ridge, shade);

  for (const side of sides) {
    const vane = body([[24, 3.3, 0.45, -0.5, 0], [41.5, 3.3, 0.45, -0.5, 0]], { nose: 11, tail: 6, y: side * 4.7 }); // prettier-ignore
    glaze(p, vane, { seed: `vane ${side}`, strakes: 6, pitch: 1.2, wear: 0.12, dip: 0.4, line: 0.036 });
    bead(p, vane, side, [[25, 0.5], [41, 0.5]], { paint: fresh, width: 0.4, height: 0.12, taper: true }); // prettier-ignore
    collar(p, hull, side, 21.6, 0.52, 1.35);
    lamps(p, hull, side, [28, 31.6], 0.7, 3, { size: [0.7, 0.45] });
    vents(p, hull, side, 38.4, 5, [0.62, 0.78], { pitch: 0.7, width: 0.32 });
  }
  patch(p, hull, 1, [32.6, 36.4], [0.24, 0.4], fresh, { lift: 0.14 });
  patch(p, hull, -1, [26.2, 29], [0.66, 0.8], old, { lift: 0.14 });
  // A skid under the keel, for the cradle of an old carrier.
  lump(p, [30, 45], [0, 1.1], [-4.7, -2], shade, { nose: 5, tail: 3 });
  seats(p, spec.mounts, { sensors: [11.4, 6.2, 1.3] });
  return p.b.geometry();
}
