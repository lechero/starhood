import { AdditiveBlending, DoubleSide, Group, Mesh, MeshBasicMaterial } from 'three';
import { TAU } from '../../lib/astro/constants';
import { flak } from './exercise';
import { gold, HullBuilder, white } from './mesh';
import type { rangeEffects } from './range-effects';

// A set of tapered streaks expanding along the muzzle axis. Share one
// template across all four barrels of every mount in this exercise.
function streaks() {
  const b = new HullBuilder();
  for (let i = 0; i < 19; i++) {
    const a = (TAU * i) / 19,
      r = 1.27 + (i % 5) * 0.84;
    const x = r * Math.cos(a),
      z = r * Math.sin(a),
      w = 0.076;
    b.quad([x * 0.49, 0.49, z * 0.49], [x + w, 1, z - w], [x, 1, z], [x - w, 1, z + w], i % 3 ? gold : white);
  }
  b.box(0, 0.8, 0, 0.24, 0.4, 0.24, white);
  return new Mesh(
    b.geometry(),
    new MeshBasicMaterial({
      vertexColors: true,
      side: DoubleSide,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    }),
  );
}
export function flakTemplate() {
  let sample: ReturnType<typeof streaks> | undefined;
  return () => {
    sample ??= streaks();
    return sample.clone();
  };
}
export function canister(
  muzzle: Group,
  effects: ReturnType<typeof rangeEffects>,
  dx: number,
  dz: number,
  create: ReturnType<typeof flakTemplate>,
) {
  const root = new Group();
  root.name = 'Canister spread';
  muzzle.add(root);
  const round = effects.shot(root, 0xff7840, 'pulse');
  const split = effects.target(root, 1.51);
  split.root.position.y = flak.reach;
  const drone = effects.target(root, 2.1);
  const spray = create();
  spray.position.y = flak.reach;
  root.add(spray);
  const x = Math.sign(dx) * 5,
    z = Math.sign(dz) * 7;
  return (age: number) => {
    root.visible = age >= -0.36 && age < flak.travel + 0.35;
    if (!root.visible) return;
    const t = age - flak.split,
      until = flak.travel - flak.split;
    round(age, flak.split, flak.reach, 0.6);
    split.update(t, 0, 0.21);
    drone.root.position.set(x, flak.reach + flak.fan + Math.max(0, flak.travel - age) * 24, z);
    drone.update(age - flak.travel, 0.9, 0.35);
    spray.visible = t > 0 && t < until;
    if (spray.visible) {
      const f = t / until;
      spray.scale.set(f, f * flak.fan, f);
      spray.position.set(f * x, flak.reach, f * z);
      spray.rotation.y = f * 1.6;
    }
  };
}
