import { AdditiveBlending, Group, Mesh, Sprite, SpriteMaterial, type Texture, type ShaderMaterial } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { blue, gold, HullBuilder, ice, navy, pearl, red, silver, slate, white } from './mesh';
import { launchTubes, sides } from './shell';

export function eagleGeometry() {
  const b = new HullBuilder();
  const body = (x: number, y: number, z: number, r: number, h: number): Vec3[] => [
    [x, y - r * 0.56, z + h],
    [x, y + r * 0.56, z + h],
    [x, y + r, z],
    [x, y + 0.8 * r, z - h],
    [x, y - 0.8 * r, z - h],
    [x, y - r, z],
  ];
  b.loft(
    [body(-5, 0, 0, 1.3, 0.7), body(0, 0, 0, 1.8, 1.1), body(4, 0, 0, 0.92, 0.6), body(8, 0, 0, 0.1, 0.12)],
    pearl,
    slate,
  );
  b.loft(
    [
      body(-1, 0, 1, 1, 0.23),
      body(1.7, 0, 1, 1.12, 0.96),
      body(3.4, 0, 0.87, 0.79, 0.64),
      body(4.9, 0, 0.51, 0.38, 0.16),
    ],
    navy,
  );
  b.loft([body(0.1, 0, 1.59, 0.66, 0.1), body(1.7, 0, 1.88, 0.75, 0.16), body(3.4, 0, 1.39, 0.51, 0.19)], ice);
  for (const s of sides) {
    const y = s * 1.72;
    b.loft([body(-5.84, y, 0, 0.82, 0.83), body(-3, y, 0, 1.18, 1.04), body(2, y, 0, 0.61, 0.52)], silver, navy);
    b.box(-3, y, 1, 2.4, 0.86, 0.21, gold);
    b.lathe(
      -5.91,
      y,
      0,
      [
        [0.75, 0],
        [0.58, -0.34],
        [0, -0.34],
      ],
      blue,
      1,
      'x',
      10,
    );
    b.lathe(
      -6.3,
      y,
      0,
      [
        [0.51, 0],
        [0, -0.1],
      ],
      ice,
      2,
      'x',
      10,
    );
    // Swept delta, leading edge paint, and outward-canted stabilizer.
    const rib = (span: number, a: number, c: number, z: number, h: number): Vec3[] => [
      [a, s * span, z - h],
      [c, s * span, z - h],
      [c, s * span, z + h],
      [a, s * span, z + h],
    ];
    b.loft([rib(1, -4, 3.8, 0, 0.39), rib(4, -4.75, 0.7, 0.04, 0.22), rib(6.6, -5.7, -3.3, 0.22, 0.11)], white, slate);
    b.loft([rib(4.6, -5, -0.05, 0.08, 0.28), rib(5.56, -5.35, -1.47, 0.16, 0.24)], gold);
    b.loft([rib(1.89, -5, -1, 0.6, 0.23), rib(2.81, -5.64, -3.77, 2.74, 0.07)], slate);
    b.box(-4.42, s * 2.7, 2.57, 1.72, 0.24, 0.31, gold);
    b.box(-3.5, s * 6.6, 0.24, 4.24, 0.42, 0.49, navy);
    b.box(-1.35, s * 6.6, 0.24, 0.44, 0.42, 0.5, s > 0 ? red : ice, 2);
  }
  return b.geometry();
}

const ease = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

// Recovery and deployment share endpoints so a recall can smoothly
// interrupt a launch, even during the stagger between fighter pairs.
export function eaglePose(side: number, lead: boolean, progress: number, launch = false) {
  const berth = lead ? 51.85 : 42;
  const formation = { x: lead ? 85 : 46, y: lead ? 58 : 80, z: (side > 0 ? 32 : 1) + (lead ? 0 : 6) };
  if (launch) {
    // The lift descends into the transfer lock before the catapult fires.
    const tube = launchTubes[lead ? 0 : 1];
    const elevator = ease(progress / 0.16);
    const transit = ease((progress - 0.16) / 0.1);
    const out = ease((progress - 0.26) / 0.34);
    const turn = ease((progress - 0.45) / 0.55);
    const bank = Math.sin(Math.PI * turn);
    const spread = ease((progress - 0.42) / 0.26);
    return {
      x: berth + (tube.x - 6 - berth) * transit + 30 * out + (formation.x - tube.x - 24) * turn,
      y: side * (15.4 + (tube.y - 15.4) * transit + (formation.y - tube.y) * turn),
      z:
        7.6 -
        4 * elevator +
        (tube.z - 3.6) * transit +
        6 * out +
        (formation.z - tube.z - 6) * turn +
        bank * (lead ? 12 : 28),
      yaw: side * bank * 1.14,
      bank: side * (bank + 0.18 * turn),
      pitch: 0.23 * Math.sin(Math.PI * out),
      length: 0.56 - 0.1 * elevator + 0.62 * spread,
      span: 0.46 - 0.14 * elevator + 0.76 * spread,
      internal: progress >= 0.16 && progress < 0.26,
    };
  }
  // Recover through the open maintenance wells, folding the wings
  // before the final vertical descent onto the landing pads.
  const up = ease(progress * 2.6);
  const fly = ease((progress - 0.23) / 0.77);
  const spread = ease((progress - 0.28) * 3);
  const roll = Math.sin(Math.PI * fly);
  return {
    x: berth + (formation.x - berth) * fly + roll * 11,
    y: side * (15.4 + (formation.y - 15.4) * fly),
    z: 7.6 + 17 * up + roll * 12 + fly * (formation.z - 24.6),
    yaw: side * roll * 0.67,
    bank: side * (roll * 0.85 + 0.18 * fly),
    pitch: roll * 0.22,
    // At inspection scale the deployed wing is exaggerated for readability.
    length: 0.56 + 0.52 * spread,
    span: 0.46 + 0.62 * spread,
  };
}

export function makeEagles(material: ShaderMaterial, dot: Texture) {
  const wing = new Group();
  const model = eagleGeometry();
  const glow = new SpriteMaterial({ map: dot, color: 0x42caff, blending: AdditiveBlending, depthWrite: false });
  const fighters = sides.flatMap((side) =>
    [false, true].map((lead) => {
      const escort = new Mesh(model, material);
      const spare = new Mesh(model, material);
      spare.scale.set(0.56, 0.46, 0.56);
      spare.position.set(lead ? 71.55 : 61.7, side * 15.4, 7.6);
      wing.add(escort, spare);
      const jets = sides.map((s) => {
        const jet = new Sprite(glow);
        jet.position.set(-6.65, s * 1.72, 0);
        escort.add(jet);
        return jet;
      });
      return { escort, side, lead, jets };
    }),
  );
  let progress = 1,
    launch = false;
  return {
    wing,
    dispose() {
      glow.dispose();
    },
    update(deployed: boolean, dt: number, reduced: boolean, visibility: number) {
      const target = deployed ? 1 : 0;
      if (progress === 0 || progress === 1) launch = deployed;
      const step = dt / (launch ? 4.2 : 3.2);
      progress = reduced ? target : Math.max(progress - step, Math.min(progress + step, target));
      const delay = launch ? 0.23 : 0.18;
      for (const { escort, side, lead, jets } of fighters) {
        const t = Math.max(0, Math.min(1, (progress - (lead ? 0 : delay)) / (1 - delay)));
        const p = eaglePose(side, lead, t, launch);
        escort.position.set(p.x, p.y, p.z);
        escort.rotation.set(p.bank, -p.pitch, p.yaw, 'ZYX');
        const fade = 1 - (1 - visibility) * t;
        escort.scale.set(p.length * fade, p.span * fade, p.length * fade);
        escort.visible = fade > 0 && !p.internal;
        for (const jet of jets) jet.scale.setScalar(launch && t < 0.32 ? 0 : 6 * t + 10 * Math.sin(t * Math.PI));
      }
      return target !== progress;
    },
  };
}
