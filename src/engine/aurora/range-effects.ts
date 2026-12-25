import {
  AdditiveBlending,
  DataTexture,
  DoubleSide,
  LinearFilter,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type Material,
  type Texture,
} from 'three';
import { TAU } from '../../lib/astro/constants';
import type { Bolt } from '../fleet-arsenal';
import { HullBuilder, bronze, gold, ice, navy, red, silver, slate, white } from './mesh';
import { ramp } from './sortie';

// Smooth falloff for close-up plasma and impact blooms. Keep RGB white
// even in the faint outer halo to avoid amplified premultiplication noise.
export function combatGlow() {
  const size = 128;
  const pixels = new Uint8Array(size * size * 4).fill(255);
  for (let i = 0; i < size * size; i++) {
    const u = (((i % size) + 0.5) * 2) / size - 1,
      v = ((Math.floor(i / size) + 0.5) * 2) / size - 1;
    const r2 = u * u + v * v;
    pixels[i * 4 + 3] = Math.round(
      255 * (0.55 * Math.exp(-32 * r2) + 0.45 * Math.exp(-5 * r2)) * (1 - ramp(r2, 0.64, 1)),
    );
  }
  const dot = new DataTexture(pixels, size, size);
  dot.magFilter = dot.minFilter = LinearFilter;
  dot.needsUpdate = true;
  return dot;
}

// All components use +Y as their local firing axis. Geometry is shared
// across the range and lives under its parent for disposal.
function boltShape(plasma: boolean) {
  const b = new HullBuilder();
  // Bright core, tapered wake and a wider head on the plasma round.
  const rows = plasma
    ? [
        [0, 0],
        [0.055, 0.33],
        [0.09, 0.75],
        [0.155, 0.91],
        [0.104, 0.98],
        [0, 1],
      ]
    : [
        [0, 0],
        [0.024, 0.45],
        [0.038, 0.89],
        [0.032, 0.98],
        [0, 1],
      ];
  b.patch(
    rows.map(([r, y]) =>
      Array.from({ length: 11 }, (_, i): [number, number, number] => [
        r * Math.cos((TAU * i) / 10),
        y,
        r * Math.sin((TAU * i) / 10),
      ]),
    ),
    white,
  );
  return b.geometry();
}
export function rangeDrone() {
  const b = new HullBuilder();
  b.lathe(
    0,
    0,
    0,
    [
      [0.25, -0.36],
      [0.48, -0.17],
      [0.48, 0.21],
      [0.26, 0.36],
      [0, 0.36],
    ],
    slate,
    0,
    'z',
    8,
  );
  b.box(0, 0, 0, 0.68, 1, 0.46, navy);
  for (const side of [-1, 1]) {
    b.box(0, side * 0.5, 0, 0.52, 0.06, 0.37, red, 1.52);
    b.box(0, side * 0.54, 0, 0.27, 0.04, 0.16, gold, 1.93);
    for (const dir of [-1, 1]) {
      b.box(side * 0.51, 0, dir * 0.41, 0.32, 0.38, 0.45, silver);
      b.box(side * 0.79, 0, dir * 0.54, 0.32, 0.29, 0.12, bronze);
      b.box(side * 0.98, 0, dir * 0.48, 0.18, 0.39, 0.61, navy);
      b.box(side * 0.98, 0, dir * 0.48, 0.19, 0.41, 0.26, red, 1.68);
      b.box(side * 0.62, dir * 0.22, 0, 0.07, 0.07, 0.62, ice, 1.24);
    }
  }
  return b.geometry();
}

// Thin streaks thrown out from a point in every direction, unit radius.
export function fragments() {
  const b = new HullBuilder();
  const axis = new Vector3(),
    tip = new Vector3(),
    perp = new Vector3();
  for (let i = 0; i < 38; i++) {
    const z = 1 - (2 * i + 1) / 38,
      a = i * 2.39996,
      r = Math.sqrt(1 - z * z);
    axis.set(r * Math.cos(a), r * Math.sin(a), z);
    tip.copy(axis).multiplyScalar(0.68 + 0.31 * Math.cos(i * 17));
    perp.set(-Math.sin(a), Math.cos(a), 0).multiplyScalar(0.006 + 0.006 * (i % 3));
    const tail = tip.clone().multiplyScalar(0.52 + 0.28 * Math.sin(i * 81));
    b.quad(
      tail.clone().add(perp).toArray(),
      tail.clone().sub(perp).toArray(),
      tip.clone().sub(perp).toArray(),
      tip.clone().add(perp).toArray(),
      i % 3 ? gold : white,
    );
  }
  return b.geometry();
}
const additive = { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide };
export function rangeEffects(dot: Texture, material: Material) {
  const halo = (color: number) =>
    new SpriteMaterial({ map: dot, color, blending: AdditiveBlending, depthWrite: false });
  const flame = halo(0xff8234),
    whiteHot = halo(0xfff4ce);
  const drone = rangeDrone(),
    field = new IcosahedronGeometry(1, 1);
  const mesh = new MeshBasicMaterial({ ...additive, wireframe: true, color: 0xff784c, opacity: 0.26 });
  const shard = fragments(),
    spall = new MeshBasicMaterial({ ...additive, vertexColors: true });
  const wave = new RingGeometry(0.973, 1, 56);
  const shapes = { rail: boltShape(false), plasma: boltShape(true) };
  const tints = new Map<number, { aura: SpriteMaterial; edge: MeshBasicMaterial }>();
  const hot = new MeshBasicMaterial({ ...additive, color: 0xfff8d8 });
  function shot(parent: Group, color: number, kind: Bolt) {
    if (!tints.has(color))
      tints.set(color, { aura: halo(color), edge: new MeshBasicMaterial({ ...additive, color, opacity: 0.68 }) });
    const { aura, edge } = tints.get(color)!;
    const geometry = shapes[kind === 'plasma' ? 'plasma' : 'rail'];
    const core = new Mesh(geometry, hot),
      sheath = new Mesh(geometry, edge);
    const flash = new Sprite(aura),
      head = new Sprite(aura);
    const ray = new Group();
    ray.add(core, sheath, head);
    parent.add(flash, ray);
    return (age: number, travel: number, reach: number, size: number) => {
      flash.visible = age >= -0.16 && age < 0.2;
      if (flash.visible)
        flash.scale.setScalar(size * (age < 0 ? 5 * ramp(age, -0.16, 0) : 18 * (1 - ramp(age, 0.016, 0.2))));
      ray.visible = age >= 0 && age < travel;
      if (!ray.visible) return;
      const front = (reach * age) / travel;
      const length = Math.min(front, (kind === 'plasma' ? 15 : kind === 'pulse' ? 29 : 47) * size);
      ray.position.y = front - length;
      const width = (kind === 'plasma' ? 0.74 : 2.08) * size;
      core.scale.set(10 * width, length, 10 * width);
      sheath.scale.set(25 * width, length, 25 * width);
      head.position.y = kind === 'plasma' ? 0.89 * length : length;
      head.scale.setScalar((kind === 'plasma' ? 29 : 19) * size);
    };
  }
  function target(parent: Group, radius: number) {
    const root = new Group(),
      craft = new Mesh(drone, material),
      shield = new Mesh(field, mesh);
    const flare = new Sprite(flame),
      core = new Sprite(whiteHot);
    const shock = new Mesh(wave, new MeshBasicMaterial({ ...additive, color: 0xffb46a }));
    const splinters = new Mesh(shard, spall);
    root.add(craft, shield, flare, core, shock, splinters);
    parent.add(root);
    root.scale.setScalar(radius);
    root.visible = false;
    const update = (sinceHit: number, lead: number, decay = 0.52) => {
      if (sinceHit > 0) sinceHit *= 0.52 / decay;
      root.visible = sinceHit >= -lead && sinceHit < 0.52;
      if (!root.visible) return;
      const incoming = sinceHit < 0;
      craft.visible = shield.visible = incoming;
      flare.visible = core.visible = shock.visible = splinters.visible = !incoming;
      if (incoming) {
        const approach = ramp(sinceHit, -lead, -lead * 0.6);
        craft.rotation.y = sinceHit * 1.7;
        craft.scale.setScalar(approach);
        shield.rotation.y = -sinceHit * 0.57;
        shield.scale.setScalar(approach * (1.38 + 0.12 * Math.cos(23 * sinceHit)));
        return;
      }
      const spread = 1 - Math.exp(-7 * sinceHit),
        fade = 1 - ramp(sinceHit, 0.095, 0.52);
      const flash = 0.45 + 0.55 * ramp(sinceHit, 0, 0.047);
      flare.scale.setScalar(10 * flash * fade);
      core.scale.setScalar(4.4 * flash * (1 - ramp(sinceHit, 0.02, 0.28)));
      shock.scale.setScalar(0.78 + spread * 2.81);
      shock.rotation.x = 1.38 + sinceHit * 0.4;
      shock.material.opacity = 0.86 * fade;
      splinters.scale.setScalar((0.2 + spread * 4.8) * Math.sqrt(fade));
      splinters.rotation.y = sinceHit * 0.4;
    };
    return { root, update };
  }
  return { shot, target };
}
