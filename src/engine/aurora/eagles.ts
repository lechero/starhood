import { Group, Mesh, type Material } from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { blue, gold, HullBuilder, ice, navy, pearl, red, silver, slate, steel, white } from './mesh';
import { fighterCannons } from './fighter-armament';
import { interceptorGeometry } from './interceptors';
import type { Wing } from '../../lib/flight/aurora/grid';
import { sides } from './shell';
import { block, body, bubble, coarse, spin, wing, type Rib } from './surfaces';

const glass = 0x1672a6,
  sky = 0x53cafa;

// The Eagle: a pearl lifting body between two engine nacelles, a navy spine
// under a bubble canopy, canted fins, and wings that fold at the hinge line
// three units out. The engines, guns and shoes stand where the catapult and
// the tubes expect them. A parked row is built coarser: see surfaces.ts.
export function eagleGeometry(airframeOnly = false, detail = 1) {
  return coarse(detail, () => airframe(airframeOnly));
}
function airframe(airframeOnly: boolean) {
  const b = new HullBuilder();
  // Lifting body: flat belly, round crown, drawn out to a fine radome.
  body(
    b,
    [
      [-5, 1.25, 0.66, -0.66],
      [-3, 1.62, 0.95, -0.92],
      [0, 1.8, 1.1, -1.05],
      [2.5, 1.36, 0.9, -0.82],
      [4, 0.95, 0.62, -0.6],
      [6, 0.5, 0.33, -0.35],
      [7.4, 0.19, 0.12, -0.15],
      [7.9, 0.05, 0.03, -0.045],
    ],
    (x, up) =>
      x > 7.3
        ? slate
        : x > 3.5 && x < 6.6 && up > 0.86
          ? navy
          : x > 4.3 && x < 7.3 && up > 0.56 && up < 0.68
            ? gold
            : up < 0.2
              ? steel
              : up < 0.3
                ? slate
                : pearl,
    { n: 28, crown: 2.3, belly: 3.2, waist: 0.46, step: 0.45, aft: 0.55, fore: 0.1 },
  );
  // Spine and cockpit tub, with the canopy standing on its sill.
  body(
    b,
    [
      [-4.6, 0.3, 0.74, 0.2],
      [-2.5, 0.76, 1.3, 0.2],
      [-0.5, 1, 1.47, 0.2],
      [1.7, 1.05, 1.62, 0.2],
      [3.4, 0.8, 1.3, 0.2],
      [4.9, 0.4, 0.7, 0.1],
    ],
    (x, up) => (x < -0.4 && up > 0.9 ? steel : navy),
    { n: 20, crown: 2.3, step: 0.45, aft: 0.3, fore: 0.45 },
  );
  bubble(
    b,
    [
      [0.1, 0, 0, 1.4],
      [0.85, 0.56, 0.44, 1.46],
      [1.8, 0.67, 0.56, 1.48],
      [2.7, 0.55, 0.42, 1.3],
      [3.45, 0, 0, 1.05],
    ],
    (x, up) => (up < 0.14 ? steel : Math.abs(x - 1.86) < 0.1 ? ice : up > 0.8 ? sky : x > 1.9 ? 0x0e527c : glass),
    { n: 14, step: 0.2, glow: (x) => (Math.abs(x - 1.86) < 0.1 ? 0.66 : 0) },
  );
  for (const s of sides) {
    const y = s * 1.72;
    // Engine nacelle, faired into the breech of its gun.
    body(
      b,
      [
        [-5.3, 0.9, 0.86, -0.86],
        [-4.3, 1.06, 0.98, -0.98],
        [-3, 1.15, 1.04, -1.04],
        [-1, 1, 0.92, -0.9],
        [1, 0.72, 0.62, -0.6],
        [2, 0.5, 0.42, -0.4],
      ],
      (x, up) => (x > -4.2 && x < -1.8 && up > 0.84 ? gold : up < 0.32 ? navy : silver),
      { y, n: 24, crown: 2.2, step: 0.5, fore: 0.3, capAft: navy },
    );
    // Petalled nozzle, then the plasma: a blue throat round a white core.
    spin(
      b,
      [-4.98, y, 0],
      [
        [0.99, -0.3],
        [0.97, -0.62],
        [0.9, -1],
        [0.8, -1.27],
        [0.7, -1.36],
        [0.7, -1.36],
        [0.63, -1.34],
        [0.6, -1.1],
      ],
      (k, i) => (k === 0 ? gold : i % 3 === 0 ? navy : slate),
      { n: 24 },
    );
    spin(
      b,
      [-6.3, y, 0],
      [
        [0.62, 0.2],
        [0.6, 0.04],
        [0.5, 0],
      ],
      blue,
      { n: 24, glow: 1 },
    );
    spin(
      b,
      [-6.3, y, 0],
      [
        [0.5, 0],
        [0.3, -0.055],
        [0, -0.1],
      ],
      ice,
      { n: 24, glow: 2 },
    );
    // Fixed inner wing with its leading edge extension, as far as the hinge.
    const at = (out: number, le: number, te: number, z: number, t: number): Rib => ({
      le: [le, s * out, z],
      te: [te, s * out, z],
      t,
    });
    wing(
      b,
      [at(1, 3.8, -4, 0, 0.5), at(3, 1.72, -4.45, 0, 0.36)],
      (_, chord, upper) => (chord < 0.07 ? slate : !upper ? steel : chord > 0.8 ? silver : white),
      { up: [0, 0, 1], m: 9, cut: 0.5, tip: 0.05 },
    );
    if (!airframeOnly) wingPanel(b, s);
    // Canted fin with a gold cap.
    wing(
      b,
      [
        { le: [-1.2, s * 1.95, 0.75], te: [-5, s * 1.95, 0.75], t: 0.24 },
        { le: [-3.8, s * 2.76, 2.7], te: [-5.6, s * 2.76, 2.7], t: 0.1 },
      ],
      (span, chord) => (span > 0.8 ? gold : chord < 0.1 ? navy : slate),
      { m: 7, cut: 0.4, tip: 0.07 },
    );
    // Hinge fairing, dorsal rail, cooling gills and formation strips.
    block(b, -1.5, s * 2.98, 0.14, 4.3, 0.17, 0.2, navy, { n: 8 });
    block(b, -1.4, s * 0.52, 1.36, 1.7, 0.2, 0.12, steel, { n: 8 });
    for (let i = 0; i < 3; i++) block(b, -4.46 + i * 0.38, y, 0.96, 0.17, 0.6, 0.16, navy, { n: 8 });
    block(b, -2.5, y, 1.05, 0.6, 0.12, 0.06, ice, { n: 8, glow: 1.3 });
    block(b, 0.4, s * 1.5, 0.72, 1.13, 0.1, 0.1, ice, { n: 8, glow: 0.83 });
  }
  fighterCannons(b, 'eagle', gold);
  return b.geometry();
}

// The folding outer panel, with a rail pod and a running light on its tip.
function wingPanel(b: HullBuilder, s: number) {
  const at = (out: number, le: number, te: number, z: number, t: number): Rib => ({
    le: [le, s * out, z],
    te: [te, s * out, z],
    t,
  });
  wing(
    b,
    [at(2.96, 1.7, -4.46, 0, 0.36), at(4, 0.72, -4.75, 0.04, 0.3), at(6.42, -3.28, -5.66, 0.2, 0.16)],
    (span, chord, upper) =>
      chord < 0.07
        ? slate
        : span > 0.9
          ? navy
          : span > 0.42 && span < 0.68 && chord < 0.78
            ? gold
            : !upper
              ? steel
              : chord > 0.8
                ? silver
                : white,
    { up: [0, 0, 1], m: 9, cut: 0.32, tip: 0.1, root: slate },
  );
  // Paired recognition chevrons on the gold band.
  for (const x of [-3.57, -2.91]) {
    const mark = (u: number, v: number): Vec3 => [x + u, s * v, 0.262 + (v - 4.6) * 0.07];
    b.quad(mark(0, 4.65), mark(0.39, 5.08), mark(0.12, 5.08), mark(-0.27, 4.65), white);
    b.quad(mark(0.39, 5.08), mark(0, 5.51), mark(-0.27, 5.51), mark(0.12, 5.08), white);
  }
  body(
    b,
    [
      [-5.3, 0.15, 0.4, 0.06],
      [-4.2, 0.2, 0.45, 0.01],
      [-2.4, 0.2, 0.45, 0.01],
      [-1.75, 0.13, 0.38, 0.08],
    ],
    (x) => (x > -1.95 ? (s > 0 ? red : ice) : navy),
    { y: s * 6.56, n: 12, step: 0.5, aft: 0.3, fore: 0.3, glow: (x) => (x > -1.95 ? 2 : 0) },
  );
}

export function eagleParts(detail = 1) {
  return coarse(detail, () => parts(detail));
}
function parts(detail: number) {
  const wings = sides.map((s) => {
    const b = new HullBuilder();
    wingPanel(b, s);
    return b.geometry().translate(0, -s * 3, 0);
  });
  // Oleo legs on catapult shoes: two under the engines and one under the nose.
  const struts = new HullBuilder();
  for (const [x, y] of [
    [-2.95, -1.74],
    [-2.95, 1.74],
    [3.32, 0],
  ]) {
    spin(
      struts,
      [x, y, -1.42],
      [
        [0.11, 0],
        [0.11, 0.42],
        [0.075, 0.46],
        [0.075, 0.97],
      ],
      silver,
      { axis: 'z', n: 12 },
    );
    block(struts, x, y, -1.5, 0.9, 0.42, 0.15, slate, { n: 10, round: 5, bevel: 0.05 });
  }
  return {
    bodies: {
      eagle: eagleGeometry(true, detail),
      takaran: interceptorGeometry('takaran', detail),
      corinari: interceptorGeometry('corinari', detail),
    },
    wings,
    struts: struts.geometry(),
  };
}

export function makeEagle(parts: ReturnType<typeof eagleParts>, material: Material) {
  const root = new Group();
  const gear = new Mesh(parts.struts, material);
  const frame = new Mesh(parts.bodies.eagle, material);
  root.add(frame, gear);
  const wings = parts.wings.map((geo, i) => {
    const panel = new Mesh(geo, material);
    panel.position.y = sides[i] * 3;
    root.add(panel);
    return panel;
  });
  function rig(extension: number, spread: number) {
    for (const [i, panel] of wings.entries()) panel.rotation.x = sides[i] * (1 - spread) * 1.13;
    gear.position.z = (1 - extension) * 1.1;
    gear.visible = extension > 0.012;
  }
  function equip(type: Wing) {
    frame.geometry = parts.bodies[type];
    for (const panel of wings) panel.visible = type === 'eagle';
  }
  return { root, rig, equip };
}
