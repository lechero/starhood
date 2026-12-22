import { Group } from 'three';
import { petrelMetres } from '../aurora/airframes';
import { podRack, podX } from '../aurora/pod-rack';
import { inOrbit, type Site } from './catalog';
import { berth, padSpacing } from './route';
import { Parts, sides, hull, dark, white, cyan, blue, black, red, gold, silver, sun } from './parts';

// Freight uses its own pad. Keep the Swift field and both ferry lanes open.
export function apron(site: Site, twin = false) {
  const p = new Parts(),
    trim = site.color;
  const { x, y, z } = berth(site.id);
  if (inOrbit(site)) {
    // Route the connection underneath the lower rotating concourse.
    for (const s of sides) {
      const x = s * 8;
      p.beam([x, 35, -8], [x, 50, -84], 3.7, hull);
      p.beam([x, 50, -84], [x, 176, -84], 3.7, silver);
      p.beam([x, 174, -84], [x, 176, -74], 4.22, blue);
      for (let i = 0; i < 10; i++) p.beam([x, 50 + i * 12, -84], [-x, 62 + i * 12, -84], 1.3, gold);
      for (const a of sides) {
        p.beam([0, 5, -11], [s * 46, a * 24, -5], 3, silver);
        p.box(s * 42, a * 23, -6, 25, 11, 7, hull);
        p.box(s * 42, a * 23, -10, 12, 4, 1, cyan, 0, true);
      }
    }
  } else {
    p.box(24, 52, -1, 12, 20, 1.52, blue);
    for (const s of sides) p.box(24 + s * 5.6, 52, -0.17, 0.23, 20, 0.17, gold);
  }
  p.box(0, 6, -1.7, 116, 79, 2.54, dark);
  for (let i = -5; i <= 5; i++) {
    p.box(i * 10.4, 6, -0.27, 10.22, 78.5, 0.54, hull);
    for (const s of sides) {
      p.box(i * 10.4, s * 26, 0.07, 10, 0.4, 0.13, white);
      p.box(i * 10.4, s * 27, 0.12, 7, 0.6, 0.21, trim, 0, true);
      p.box(i * 10.4, s * 21, 0.07, 4, 0.32, 0.13, gold);
    }
  }
  p.box(-4.73, 37, 0.9, 31, 13, 1.95, dark);
  for (let i = 0; i < 4; i++) p.box(podX(i), 37, 2, 5.75, 11, 0.58, gold);
  for (const s of sides) {
    p.box(0, s * 7.7, 0.046, 52, 0.37, 0.09, white);
    for (const pylon of [-51, 51]) {
      p.box(pylon, s * 28, 3.8, 2, 2, 8.1, dark);
      p.box(pylon, s * 28, 6.6, 2.18, 2.18, 1.3, white);
      p.box(pylon, s * 28, 8.3, 1.74, 1.74, 1.2, red, 0, true);
      p.box(pylon, s * 28, 1.13, 4, 4, 2.5, gold);
    }
    for (let j = 0; j < 4; j++) p.box(s * 43, s * 12 + j * 1.52, 0.11, 6, 0.86, 0.17, gold, 0.42);
    for (let j = -5; j <= 5; j++) {
      const x = j * 10;
      p.box(x, s * 31, 0.31, 5.7, 2, 0.77, black);
      p.box(x, s * 31, 0.77, 2.8, 0.89, 0.26, j % 3 ? cyan : sun, 0, true);
    }
  }
  for (const s of sides) {
    p.box(s * 41, 38, 4, 23, 11, 8, silver);
    p.box(s * 41, 38, 8.23, 20, 10, 0.61, blue);
    p.box(s * 41, 32.4, 5, 21, 0.3, 2, black);
    for (let i = -3; i <= 3; i++) p.box(s * 41 + i * 2.7, 32.17, 5, 2.26, 0.25, 1.08, sun, 0, true);
    for (let i = -2; i <= 2; i++) p.box(s * 41 + i * 3.4, 38, 8.87, 2.7, 8, 0.78, trim);
  }
  const root = p.build('Freight berth 02');
  root.position.set(x, y, z);
  if (twin) {
    const second = root.clone();
    second.name = 'Freight berth 03';
    second.position.set(0, -padSpacing, 0);
    const link = new Parts();
    for (const s of sides) {
      link.box(s * 24, -39, -1.6, 8, 15, 2.4, blue);
      link.box(s * 24, -39, -0.3, 1, 15, 0.22, cyan, 0, true);
    }
    root.add(second, link.build('Freight crosswalk'));
  }
  return root;
}

export function cargoRig() {
  const { pods, rails } = podRack();
  const hook = new Parts();
  hook.box(0, 0, 2.98, 5.32, 12.67, 1.34, dark);
  hook.box(0, 0, 4.72, 4.16, 6.51, 2.5, white);
  for (const s of sides) {
    hook.box(0, s * 5.81, 1.69, 5.17, 0.7, 3.27, red);
    hook.box(0, s * 6.91, 4, 4.13, 4.75, 2.66, gold);
    for (const x of [-1.34, 1.34]) {
      hook.disc(x, s * 7.25, 2.65, 0.91, 1, hull);
      hook.disc(x, s * 7.25, 2.11, 0.75, 0.22, cyan, true);
      hook.sphere(x, s * 7.25, 0.84, 0.51, 0.51, 1.31, cyan, true);
    }
  }
  const drone = hook.build('Magnetic cargo lifter');
  const root = new Group();
  const shoe = new Parts();
  // Match the footprint of the Petrel's 0.922 by 0.392 landing pads.
  shoe.box(0, 0, 0.1, 1.28, 0.34, 0.23, dark);
  shoe.box(0, 0, 0.26, 1.06, 0.3, 0.13, gold);
  shoe.box(0, 0, 0.34, 0.72, 0.19, 0.037, cyan, 0, true);
  const clamp = shoe.build('Magnetic shoe');
  clamp.scale.setScalar(petrelMetres);
  const clamps = sides.flatMap((side) => [-3.34, 2.45].map((x) => ({ side, x, body: clamp.clone() })));
  root.add(drone, ...pods, ...clamps.map((c) => c.body));
  return { root, drone, pods, rails, clamps };
}
