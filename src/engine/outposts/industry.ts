import type { Group } from 'three';
import { TAU } from '../../lib/astro/constants';
import {
  Parts,
  dark,
  white,
  hull,
  silver,
  gold,
  cyan,
  blue,
  red,
  black,
  tank,
  solar,
  windows,
  type Shot,
  type XYZ,
} from './parts';
import { type Site, wrap } from './catalog';

function headframe(p: Parts, x: number, y: number, trim: number) {
  p.disc(x, y, 0.76, 9, 1.9, hull);
  p.ring(x, y, 1.91, 7, 0.54, trim);
  p.disc(x, y, 1.9, 5.6, 0.33, black);
  for (let i = 0; i < 4; i++) {
    const a = (TAU * (i + 0.5)) / 4;
    const post = (z: number, da = 0): XYZ => [
      (9 - z * 0.16) * Math.cos(a + da) + x,
      (9 - z * 0.16) * Math.sin(a + da) + y,
      z,
    ];
    p.beam(post(0), post(32), 0.75, gold);
    for (let j = 0; j < 4; j++) {
      p.beam(post(j * 8), post(j * 8, Math.PI / 2), 0.38, silver);
      p.beam(post(j * 8), post(j * 8 + 8, Math.PI / 2), 0.26, hull);
    }
  }
  p.box(x, y, 32, 8, 8, 4, white);
  p.box(x, y, 34.4, 8.4, 8.4, 1.42, dark);
  p.disc(x, y, 36, 0.57, 2, red, true);
  const b = new Parts();
  b.disc(0, 0, 9, 1.43, 29, dark);
  for (let i = 0; i < 7; i++) b.disc(0, 0, i * 3, 1.67, 0.67, silver);
  b.disc(0, 0, 22, 3.8, 4.7, trim);
  b.disc(0, 0, 23.1, 3.91, 0.73, cyan, true);
  return b.build('Bore piston');
}
function conveyor(p: Parts, root: Group, from: XYZ, to: XYZ) {
  const point = (u: number, y = 0, z = 0): XYZ => [
    from[0] + u * (to[0] - from[0]),
    from[1] + u * (to[1] - from[1]) + y,
    from[2] + u * (to[2] - from[2]) + z,
  ];
  for (let j = -2; j <= 2; j++) p.beam(point(0, j), point(1, j), 0.78, j % 2 ? hull : dark);
  for (const j of [-3, 3]) p.beam(point(0, j, 0.77), point(1, j, 0.77), 0.43, gold);
  for (let j = 1; j < 12; j++) {
    const t = j / 12,
      x = point(t)[0],
      z = point(t)[2];
    if (z > 2 && x > 2) p.box(x, point(t)[1], z / 2, 1.06, 5, z, steel);
  }
  const blocks = new Parts();
  for (let i = 0; i < 5; i++) blocks.stone(i * 0.6 - 1.2, Math.sin(i), 0, 1.17, 0x93634a);
  const ore = blocks.build('Basalt load');
  const loads = Array.from({ length: 9 }, (_, i) => {
    const block = i ? ore.clone() : ore;
    root.add(block);
    return block;
  });
  return (t: number) => loads.forEach((g, i) => g.position.set(...point(wrap(t / 9 + i / 9, 1), 0, 1.25)));
}
const steel = 0x5d738a;
export function buildIndustry(p: Parts, root: Group, site: Site, shots: Shot[]) {
  const trim = site.color;
  if (site.world !== 'moon') {
    solar(p, -48, 66, 2.1, 14);
    p.box(6, 47, 0.01, 118, 22, 0.55, hull);
    for (const x of [62, 66]) {
      p.beam([x, 42, 3], [x, 18, 3], 0.93, x === 62 ? trim : white);
      p.beam([x, 18, 3], [78, 10, 3], 0.93, x === 62 ? trim : white);
    }
    for (let i = 0; i < 5; i++) {
      const y = 20 + 4 * i;
      p.box(64, y, 1.26, 6, 0.83, 2.71, blue);
      p.box(64, y, 4.08, 6, 0.83, 0.5, gold);
    }
    for (let i = 0; i < 5; i++) tank(p, 14 + i * 11, 41, 16 + (i % 2) * 5, 4.7, trim);
    p.beam([14, 42, 6], [66, 42, 6], 1.6, silver);
    for (let i = 0; i < 3; i++) {
      const x = -43 + 17 * i;
      p.box(x, 48, 5, 16.3, 18, 10, white);
      p.box(x, 48, 10.4, 14, 16, 0.91, hull);
      p.box(x, 38.5, 2.5, 6, 1, 4.9, blue);
      p.box(x, 38.72, 7.49, 15, 0.55, 1.16, trim);
      for (let k = 0; k < 6; k++) p.box(x - 5.56 + k * 2.23, 48, 11.1, 1.45, 11, 0.75, silver);
      for (let j = 0; j < 5; j++) p.box(x - 5.8 + j * 2.9, 38.91, 6, 2.21, 0.38, 1.3, cyan, 0, true);
    }
  }
  if (site.id === 'quarry') {
    p.disc(-37, -5, -12.52, 20, 1.55, dark);
    p.disc(-37, -5, -10.8, 9.3, 2.2, silver);
    p.disc(-37, -5, -9.6, 7.8, 3.2, gold);
    const boom = new Parts(),
      wheel = new Parts();
    boom.box(-3, 0, 2, 42, 6, 4, hull);
    boom.box(0, 0, 4.36, 37, 5.66, 1.08, gold);
    boom.box(10, 0, 6, 10, 9, 5, white);
    boom.box(10, 0, 7, 10.3, 9.25, 2.18, blue);
    boom.box(10, -4.66, 7, 8, 0.27, 1.4, cyan, 0, true);
    boom.box(5, 0, 14, 3, 3, 24, gold);
    boom.beam([5, 0, 25], [-19, 0, 4], 0.39, white);
    boom.beam([5, 0, 25], [16, 0, 5], 0.49, white);
    for (const z of [-1.6, 1.6]) {
      wheel.ring(0, 0, z, 9.2, 1.1, gold);
      wheel.disc(0, 0, z, 2.44, 2, dark);
      for (let i = 0; i < 12; i++) {
        const a = (TAU * i) / 12;
        wheel.radial(0, 0, z, 5, a, 8, 0.84, 0.67, white);
        if (z < 0) continue;
        wheel.radial(0, 0, 0, 10.5, a, 3, 2.36, 5, hull);
        wheel.radial(0, 0, 0, 11.9, a, 0.6, 2.7, 5.44, trim);
      }
    }
    const arm = boom.build('Excavator jib'),
      drum = wheel.build('Bucket wheel');
    arm.position.set(-37, -5, -8.1);
    drum.position.set(-20, -3.9, 10.33);
    drum.rotation.x = Math.PI / 2;
    arm.add(drum);
    root.add(arm);
    p.box(18, -5, 9.6, 14, 18, 20, hull);
    p.box(18, -5, 18.55, 17, 20, 2.7, gold);
    p.box(18, -5, 20, 10, 16, 0.6, dark);
    for (let i = 0; i < 4; i++) p.box(18, -14.4, 3.8 + i * 3, 13, 0.83, 1.44, white);
    const run = conveyor(p, root, [-28, -5, -2], [18, -5, 21]);
    shots.push(
      { name: 'Buckets', target: [-52, -5, 1.5], az: -0.25, polar: 0.99, range: 60 },
      { name: 'Conveyor', target: [-5, -5, 9], az: 0.86, polar: 1.04, range: 78 },
    );
    return (t: number) => {
      drum.rotation.z = (t * TAU) / 9;
      arm.rotation.z = 0.36 * Math.sin((t * TAU) / 18);
      run(t);
    };
  }
  if (site.id === 'driver') {
    for (let i = 0; i < 15; i++) {
      const x = i * 10 - 70;
      p.box(x, -5, 4, 7.8, 12, 8, dark);
      p.box(x, -5, 7, 7.9, 14, 2, gold);
      p.box(x, -5, 9.2, 4.2, 11, 3.3, silver);
    }
    const coils = new Parts(),
      lamp = new Parts();
    coils.ring(0, 0, 0, 6.6, 1.4, hull);
    coils.ring(0, 0, 0, 5.57, 0.52, trim);
    lamp.ring(0, 0, 0, 6.64, 1.53, cyan, true);
    const gate = coils.build('Accelerator gate'),
      pulse = lamp.build('Pulse');
    // Tilt the exit lane above the local terrain.
    const tilt = 0.16;
    const lights = Array.from({ length: 15 }, (_, i) => {
      const hoop = gate.clone(),
        power = pulse.clone();
      const x = i * 10 - 70,
        z = 15 + tilt * (x + 70);
      hoop.rotation.y = power.rotation.y = Math.PI / 2 - Math.atan(tilt);
      hoop.position.set(x, -5, z);
      power.position.copy(hoop.position);
      p.box(x, -5, (z - 6) / 2, 3.51, 7.48, z - 6, dark);
      root.add(hoop, power);
      return power;
    });
    const capsule = new Parts();
    capsule.beam([-5, 0, 0], [5, 0, 0], 3.71, white, false, true);
    for (const x of [-4, 3]) capsule.beam([x, 0, 0], [x + 1, 0, 0], 3.84, red, false, true);
    const load = capsule.build('Iron canister');
    root.add(load);
    for (const y of [-10, 0]) p.beam([-77, y, 9], [78, y, 9 + tilt * 155], 1.3, silver);
    load.rotation.y = -Math.atan(tilt);
    shots.push(
      { name: 'Coils', target: [-4, -5, 25], az: -1.2, polar: 1.24, range: 95 },
      { name: 'Exit rail', target: [57, -5, 35], az: 0.73, polar: 1.17, range: 67 },
    );
    return (t: number) => {
      const u = wrap(t, 9) / 9,
        x = -81 + u * u * 322;
      load.position.set(x, -5, 15 + tilt * (x + 70));
      load.scale.setScalar(Math.max(0.00001, Math.min(1, u * 7, (1 - u) * 7)));
      lights.forEach((l, i) =>
        l.scale.setScalar(Math.max(0.00001, 1 - Math.max(0, Math.abs(i * 10 - 70 - x) - 12) / 6)),
      );
    };
  }
  if (site.id === 'water') {
    const drums: Group[] = [];
    for (let i = 0; i < 3; i++) {
      const b = new Parts(),
        y = -28 + i * 24;
      b.beam([-28, 0, 0], [28, 0, 0], 8.21, blue, false, true);
      for (let j = -3; j <= 3; j++)
        b.beam([j * 8 - 1, 0, 0], [j * 8 + 1, 0, 0], 8.72, j % 2 === 0 ? silver : trim, false, true);
      for (let j = 0; j < 10; j++) {
        const a = (TAU * j) / 10;
        b.box(0, Math.cos(a) * 8.34, Math.sin(a) * 8.34, 52, 0.78, 0.78, j === 1 ? cyan : dark, 0, j === 1);
      }
      const drum = b.build('Separation mill');
      drum.position.set(-21, y, 13);
      drums.push(drum);
      root.add(drum);
      for (const x of [-50, 8]) {
        p.box(x, y, 7, 5.8, 14, 14, hull);
        p.beam([x - 3, y, 13], [x + 3, y, 13], 5.3, white, false, true);
      }
      p.beam([9, y, 13], [25, y, 13], 2, trim);
    }
    p.beam([25, -28, 13], [25, 41, 13], 2.42, white);
    shots.push(
      { name: 'Drums', target: [-21, -11, 11], az: 0.83, polar: 1.07, range: 95 },
      { name: 'Pipes', target: [23, 21, 11], az: 0.83, polar: 0.74, range: 89 },
    );
    return (t: number) => drums.forEach((d, i) => (d.rotation.x = ((t * TAU) / 12) * (i % 2 ? 1 : -1)));
  }
  const wells: Group[] = [];
  const polar = site.id === 'shackleton';
  const n = polar ? 2 : 4;
  for (let i = 0; i < n; i++) {
    const x = -64 + 23 * i,
      y = polar ? -26 : -18;
    const tip = headframe(p, x, y, trim);
    tip.position.set(x, y, 0);
    wells.push(tip);
    root.add(tip);
    p.beam([x, y, 3], [x, polar ? -11 : 12, 3], 0.93, blue);
    if (!polar) {
      tank(p, x, 17, 23, 7.6, cyan);
      p.ring(x, 17, 22, 8, 0.4, cyan, true);
    }
  }
  if (!polar) {
    p.beam([-65, 12, 3], [20, 12, 3], 1.26, hull);
    p.disc(23, 9, 12, 10, 25, silver);
    windows(p, 23, 9, 23, 10.2, 19);
    for (let j = 1; j <= 4; j++) p.disc(23, 9, 4 * j, 10.16, 1.44, blue);
  }
  shots.push({ name: 'Drills', target: [-46, polar ? -26 : -18, 17], az: -0.67, polar: 1.26, range: 70 });
  return (t: number) => wells.forEach((w, i) => (w.position.z = 3 + 3 * Math.sin((TAU * t) / 6 + i)));
}
