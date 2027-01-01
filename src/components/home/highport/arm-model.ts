import { type BufferGeometry, GLSL3, Group, Matrix4, Mesh, ShaderMaterial, Vector3, Vector4 } from 'three';

import type { Build, Joints } from './arm-motion';
import { Kit, paint, type RGB } from './kit';

// The robot arms of the dock, built from many small plates so that the ink
// line round every plate draws them as the painting draws its cranes.

/** The cap on both ends of a joint: ring, disc, hub and bolts. */
function joint(kit: Kit, r: number, half: number, disc: RGB) {
  kit.drum([0, 0, 0], 'z', r, half * 2, paint.dark);
  kit.drum([0, 0, 0], 'z', r * 0.98, half * 1.2, paint.steel);
  kit.drum([0, 0, 0], 'z', r * 0.82, half * 2 + 3, paint.ivory);
  kit.drum([0, 0, 0], 'z', r * 0.6, half * 2 + 5, disc);
  kit.drum([0, 0, 0], 'z', r * 0.24, half * 2 + 8, paint.pitch);
  kit.drum([0, 0, 0], 'z', r * 0.12, half * 2 + 9, paint.lamp, 1, r * 0.12, 8);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    kit.drum(
      [Math.cos(a) * r * 0.71, Math.sin(a) * r * 0.71, 0],
      'z',
      r * 0.045 + 0.4,
      half * 2 + 5,
      paint.pitch,
      0,
      undefined,
      6,
    );
  }
}

/** A run of lit windows. */
function windows(kit: Kit, x0: number, x1: number, y: number, z: number, step: number, tall: number) {
  for (let x = x0; x <= x1; x += step)
    for (const s of [1, -1]) kit.box([x, y, s * z], [step * 0.62, tall, 1.4], paint.lamp, 1);
}

/** Height of the beam above or below its middle line, `u` along its length. */
const deep = (u: number) => 27 - 12 * u + 9 * Math.sin(Math.min(1, u * 1.15) * Math.PI) ** 2;

function foot() {
  const kit = new Kit(1);
  kit.drum([0, 3, 0], 'y', 41, 6, paint.steel, 0, 39, 28);
  kit.drum([0, 8, 0], 'y', 37, 6, paint.dark, 0, 37, 28);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    kit.in(new Matrix4().makeRotationY(a), () => {
      kit.box([37.4, 8, 0], [1.6, 2.6, 6.5], paint.lamp, 1);
      kit.box([39.6, 3, 7], [3, 7.5, 2.4], paint.dark);
    });
  }
  return kit.build();
}

function turret(height: number, livery: RGB) {
  const kit = new Kit(1);
  kit.drum([0, 14, 0], 'y', 35, 8, paint.ivory, 0, 32, 28);
  kit.drum([0, 19, 0], 'y', 30, 4, paint.steel, 0, 30, 28);
  const top = height;
  for (const s of [1, -1]) {
    const z = s * 25;
    kit.prism(
      [
        [-31, 18],
        [31, 18],
        [27, top - 12],
        [17, top + 14],
        [-17, top + 14],
        [-27, top - 12],
      ],
      z - 4,
      z + 4,
      paint.ivory,
    );
    kit.prism(
      [
        [-24, 22],
        [24, 22],
        [21, 33],
        [-21, 33],
      ],
      z + s * 3.4 - 1.6,
      z + s * 3.4 + 1.6,
      livery,
    );
    for (const x of [-20, -7, 7, 20]) kit.box([x, 27.5, z + s * 5.4], [2, 2, 1.4], paint.pitch);
    kit.box([-24, 38, z], [2.6, 10, 9.6], paint.dark);
    kit.box([24, 38, z], [2.6, 10, 9.6], paint.dark);
  }
  kit.box([0, 30, 0], [44, 18, 40], paint.dark);
  // Slew motors behind the cheeks.
  kit.drum([-37, 27, 9], 'y', 7, 22, paint.steel);
  kit.drum([-37, 39, 9], 'y', 5, 4, livery);
  kit.drum([-37, 27, -9], 'y', 7, 22, paint.steel);
  kit.box([-38, 21, 0], [14, 7, 34], paint.pale);
  windows(kit, -12, 12, 41, 20.5, 6, 3.4);
  return kit.build();
}

function upper(long: number, livery: RGB) {
  const kit = new Kit(long / 240);
  const edge = (x0: number, x1: number, trim: number): [number, number][] => {
    const n = Math.max(2, Math.round((x1 - x0) / 22));
    const xs = Array.from({ length: n + 1 }, (_, i) => x0 + ((x1 - x0) * i) / n);
    return [
      ...xs.map((x): [number, number] => [x, -deep(x / 240) + trim]),
      ...xs.reverse().map((x): [number, number] => [x, deep(x / 240) - trim]),
    ];
  };
  kit.prism(edge(-4, 236, 0), -12, 12, paint.dark);
  for (const s of [1, -1]) {
    const lay = (x0: number, x1: number, trim: number, color: RGB, lift = 0) =>
      kit.prism(edge(x0, x1, trim), Math.min(s * 11, s * (17 + lift)), Math.max(s * 11, s * (17 + lift)), color);
    lay(26, 62, 4, paint.ivory);
    lay(64, 100, 4, paint.ivory);
    lay(102, 132, 2.5, livery, 1.5);
    lay(134, 170, 4, paint.ivory);
    lay(172, 204, 4, paint.pale);
    // Hatches, handles and bolts on the plates.
    kit.box([44, 9, s * 17.6], [17, 10, 1.6], paint.pale);
    kit.box([82, -10, s * 17.6], [20, 8, 1.6], paint.pale);
    kit.box([152, 7, s * 17.6], [16, 7, 1.6], paint.pale);
    kit.box([117, 0, s * 19.4], [12, 20, 1.6], paint.rust);
    for (const [x, y] of [
      [30, 20],
      [30, -20],
      [58, 24],
      [58, -24],
      [68, 25],
      [96, 24],
      [68, -25],
      [96, -24],
      [138, 19],
      [166, 15],
      [138, -19],
      [166, -15],
      [176, 13],
      [200, 10],
      [176, -13],
      [200, -10],
    ])
      kit.box([x, y, s * 17.8], [2.2, 2.2, 1.4], paint.pitch);
    for (let i = 0; i < 4; i++) kit.box([178 + i * 7, 0, s * 17.8], [3.4, 11, 1.4], paint.pitch);
    // The rail along the top.
    for (let x = 34; x <= 200; x += 20.75) kit.box([x, deep(x / 240) + 4, s * 9], [1.7, 9, 1.7], paint.brass);
    for (let x = 34; x < 190; x += 41.5)
      kit.rod([x, deep(x / 240) + 8.5, s * 9], [x + 41.5, deep((x + 41.5) / 240) + 8.5, s * 9], 1, paint.brass, 5);
  }
  windows(kit, 72, 96, 2, 17.8, 5.6, 4);
  windows(kit, 140, 164, -7, 17.8, 5.6, 3.6);
  // The ram that lifts the forearm.
  kit.rod([28, -34, 0], [116, -36, 0], 7.5, paint.steel, 12);
  kit.rod([24, -34, 0], [36, -34, 0], 9, livery, 12);
  kit.rod([110, -36, 0], [120, -36, 0], 9, paint.pale, 12);
  kit.rod([118, -36, 0], [206, -22, 0], 3.6, paint.rod, 10);
  kit.box([206, -19, 0], [14, 12, 18], paint.dark);
  kit.hose(
    [
      [4, 40, 5],
      [40, 39, 5],
      [110, 39, 5],
      [180, 30, 5],
      [222, 30, 5],
      [244, 24, 5],
    ],
    2.4,
    paint.pitch,
  );
  joint(kit, 33, 25, livery);
  return kit.build();
}

function fore(long: number, livery: RGB) {
  const kit = new Kit(long / 230);
  // The weight behind the elbow.
  kit.box([-38, 2, 0], [34, 32, 30], livery);
  kit.box([-38, 2, 0], [22, 20, 33], paint.rust);
  kit.box([-56, 2, 0], [5, 26, 26], paint.dark);
  for (let i = 0; i < 4; i++) kit.box([-44 + i * 5, 2, 0], [2.2, 14, 35], paint.pitch);
  kit.prism(
    [
      [-26, -17],
      [20, -21],
      [118, -14],
      [118, 14],
      [20, 21],
      [-26, 17],
    ],
    -9,
    9,
    paint.dark,
  );
  for (const s of [1, -1]) {
    const plate = (points: [number, number][], color: RGB, lift = 0) =>
      kit.prism(points, Math.min(s * 8, s * (14 + lift)), Math.max(s * 8, s * (14 + lift)), color);
    plate(
      [
        [24, -18],
        [62, -15.4],
        [62, 15.4],
        [24, 18],
      ],
      paint.ivory,
    );
    plate(
      [
        [64, -16],
        [88, -14.4],
        [88, 14.4],
        [64, 16],
      ],
      livery,
      1.2,
    );
    plate(
      [
        [90, -13],
        [116, -11.4],
        [116, 11.4],
        [90, 13],
      ],
      paint.ivory,
    );
    kit.box([42, 4, s * 14.6], [18, 9, 1.4], paint.pale);
    for (const [x, y] of [
      [28, 14],
      [58, 12],
      [28, -14],
      [58, -12],
      [94, 9],
      [112, 8],
      [94, -9],
      [112, -8],
    ])
      kit.box([x, y, s * 14.8], [2, 2, 1.2], paint.pitch);
    // Open lattice out to the wrist.
    kit.rod([112, 11, s * 7], [218, 7, s * 6], 2.7, paint.pale, 6);
    kit.rod([112, -11, s * 7], [218, -7, s * 6], 2.7, paint.pale, 6);
    for (let i = 0; i < 5; i++) {
      const x0 = 120 + i * 19,
        x1 = x0 + 19,
        h = (x: number) => 11 - ((x - 112) / 106) * 4;
      kit.rod([x0, i % 2 ? h(x0) : -h(x0), s * 6.6], [x1, i % 2 ? -h(x1) : h(x1), s * 6.4], 1.6, paint.steel, 5);
      kit.rod([x1, -h(x1), s * 6.4], [x1, h(x1), s * 6.4], 1.3, paint.steel, 5);
    }
  }
  windows(kit, 30, 56, -8, 14.8, 5.6, 3.4);
  // Drive and hoses along the top.
  kit.box([44, 23, 0], [30, 9, 15], paint.pale);
  kit.drum([70, 22, 0], 'x', 5.5, 20, paint.steel);
  kit.hose(
    [
      [80, 22, 0],
      [108, 17, 0],
      [160, 14, 0],
      [212, 12, 0],
    ],
    1.9,
    paint.pitch,
  );
  kit.box([216, 0, 0], [16, 17, 15], livery);
  kit.box([216, 11, 0], [5, 4, 5], paint.lamp, 1);
  joint(kit, 25, 22, livery);
  return kit.build();
}

export type Tool = 'grab' | 'torch' | 'lamp';

/** The wrist, along x. What turns with a load is apart, in `grab`. */
function hand(long: number, scale: number, tool: Tool, livery: RGB) {
  const kit = new Kit(scale);
  const reach = long / scale;
  joint(kit, 14, 13, livery);
  kit.drum([18, 0, 0], 'x', 11, 14, paint.pale, 0, 9);
  kit.drum([26, 0, 0], 'x', 11.5, 4, paint.dark);
  kit.drum([29, 0, 0], 'x', 9, 3, paint.lamp, 1);
  if (tool === 'torch') {
    kit.drum([36, 0, 0], 'x', 9, 12, paint.ivory, 0, 8);
    kit.drum([46, 0, 0], 'x', 5, 10, paint.steel);
    kit.drum([(reach + 48) / 2, 0, 0], 'x', 4.6, reach - 50, paint.brass, 0, 1.8);
    kit.rod([34, 9, 0], [reach - 10, 5, 0], 1.6, paint.pitch);
    for (const s of [1, -1]) kit.rod([36, 0, s * 9], [reach - 12, 0, s * 6], 1.6, paint.steel, 5);
  } else if (tool === 'lamp') {
    kit.box([39, 0, 0], [14, 22, 22], paint.ivory);
    kit.box([39, 0, 0], [8, 24, 24], livery);
    kit.drum([50, 0, 0], 'x', 9, 10, paint.dark, 0, 13);
    kit.drum([55.5, 0, 0], 'x', 11, 2, paint.ice, 1);
  }
  return kit.build();
}

/** The spreader that locks onto a box. `half` is half the length of that box. */
function grab(scale: number, half: number, livery: RGB) {
  const kit = new Kit(scale);
  kit.drum([33, 0, 0], 'x', 13, 5, paint.steel);
  kit.box([39, 0, 0], [8, half * 2 + 6, 13], livery);
  kit.box([39, 0, 0], [9.5, half * 1.1, 15], paint.ivory);
  for (const s of [1, -1]) {
    kit.box([40, s * (half + 1), 0], [9, 7, 32], paint.pale);
    kit.box([34.5, s * half * 0.62, 0], [3, 4, 4], paint.lamp, 1);
    kit.rod([36, s * 8, 5], [37, s * (half - 6), 5], 2, paint.rod, 6);
  }
  return kit.build();
}

function claw(scale: number) {
  const kit = new Kit(scale);
  for (const s of [1, -1]) {
    kit.prism(
      [
        [-3, 0],
        [16, 0],
        [19, -5],
        [15, -8],
        [13, -4],
        [-3, -4],
      ],
      s * 12 - 2.6,
      s * 12 + 2.6,
      paint.brass,
    );
    kit.drum([0, -2, s * 12], 'z', 3.4, 7, paint.pitch, 0, undefined, 10);
  }
  kit.rod([5, -2, -12], [5, -2, 12], 1.6, paint.steel, 6);
  return kit.build();
}

/** A cargo box. It hangs from the spreader, so x is down and y is its length. */
function cargo(scale: number, half: number, deepness: number, color: RGB, band: RGB) {
  const kit = new Kit(scale);
  const x = 44 + deepness / 2,
    wide = 34;
  kit.box([x, 0, 0], [deepness, half * 2, wide], color);
  for (const s of [1, -1]) {
    for (let y = -half + 9; y < half - 4; y += 7) kit.box([x, y, (s * wide) / 2], [deepness - 9, 3, 2.4], color);
    kit.box([x, 0, (s * wide) / 2 + s * 0.8], [deepness - 6, 15, 2], band);
    kit.box([x - 3, 0, (s * wide) / 2 + s * 2.2], [4, 7, 1.4], paint.lamp, 1);
    for (const e of [1, -1]) kit.box([x, e * (half - 1.5), (s * wide) / 2 - s * 1], [deepness + 2, 5, 5], paint.dark);
    kit.box([x + (s * deepness) / 2, 0, 0], [2.6, half * 2 + 1, wide + 1.5], paint.dark);
    kit.box([x, s * half, 6], [deepness - 8, 1.6, 9], paint.pale);
    kit.box([x, s * half, -6], [deepness - 8, 1.6, 9], paint.pale);
  }
  return kit.build();
}

export function armMaterial() {
  return new ShaderMaterial({
    glslVersion: GLSL3,
    uniforms: {
      dawn: { value: 1 },
      pulse: { value: 0 },
      // The light of an eruption on the sun: where it starts, how far it has come, and its strength.
      wave: { value: new Vector4() },
      // Where the sun stands for the craft far behind the dock.
      behind: { value: new Vector3() },
      // Where a torch burns, and how bright.
      torches: { value: [new Vector4(), new Vector4(), new Vector4()] },
    },
    vertexShader: /* glsl */ `
      in vec3 tint;
      in vec3 mark;
      out vec3 vTint, vNormal, vAt, vHere;
      flat out float vPart;
      out float vGlow, vLine;
      void main() {
        // A small machine gets a thin line.
        vLine = clamp(.2 + mark.z * length(modelMatrix[0].xyz), .35, 1.);
        vTint = tint; vPart = mark.x; vGlow = mark.y; vHere = position;
        vec4 world = modelMatrix * vec4(position, 1.);
        vAt = world.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: /* glsl */ `
      precision highp float;
      in vec3 vTint, vNormal, vAt, vHere;
      flat in float vPart;
      in float vGlow, vLine;
      uniform float dawn, pulse;
      uniform vec4 torches[3], wave;
      uniform vec3 behind;
      layout(location = 0) out vec4 color;
      layout(location = 1) out vec4 line;
      float hash(vec3 p) { p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
      void main() {
        vec3 n = normalize(vNormal);
        // Cool light from the upper left, in one step of light and two of shadow.
        float key = dot(n, normalize(vec3(-.5, .74, .46)));
        float lit = step(.52, key), mid = step(.02, key);
        vec3 c = vTint * mix(mix(vec3(.3, .345, .48), vec3(.62, .655, .755), mid), vec3(1.02, 1., .97), lit);
        // The same small wear in every plate as the painting has.
        vec3 cell = floor(vHere / 2.3);
        c *= .955 + .09 * hash(cell + floor(vPart));
        c *= .94 + .12 * hash(vec3(floor(vPart) * 7.31));
        // The sun is low on the left, behind the dock.
        float sun = max(0., dot(n, normalize(vec3(-.93, .2, -.18))));
        c += vec3(1., .47, .16) * vTint * smoothstep(.42, .62, sun) * .62 * dawn;
        float front = (distance(vAt.xy, wave.xy) - wave.z) / 150.;
        c += vec3(1., .56, .24) * vTint * exp(-front * front) * wave.w * (.22 + 1.5 * sun);
        // Blue light off the Earth from below.
        c += vec3(.05, .12, .26) * max(0., -n.y) * .7;
        for (int i = 0; i < 3; i++) {
          vec3 to = torches[i].xyz - vAt; float far = length(to);
          float shine = max(0., dot(n, to / max(far, 1.))) * exp(-far / 70.) * torches[i].w;
          c += vec3(.55, .85, 1.) * (vTint * .6 + .15) * floor(shine * 4. + .5) / 4. * 1.5;
        }
        c *= mix(.6, 1., dawn);
        // A craft in front of the sun is a dark shape.
        if (vAt.z < -300.) c *= mix(vec3(.2, .11, .1), vec3(1.), smoothstep(36., 130., distance(vAt.xy, behind.xy)));
        c = mix(c, vTint * (1. + .12 * pulse), vGlow);
        color = vec4(c, vGlow > .5 ? .5 : 1.);
        line = vec4(n.xy * .5 + .5, fract(vPart * .61803), vLine);
      }`,
  });
}

export interface ArmPlan {
  foot: { x: number; y: number; z: number };
  build: Build;
  tool: Tool;
  livery?: 'orange' | 'ivory';
  /** How its box lies: the way it runs away from the reader, and how far it falls to the right for each step, as what it is set down on does. */
  lies?: { yaw: number; fall: number };
}

/** The size of its plates against the big arm's. */
const scaleOf = (build: Build) => build.upper / 240;

/** Shoulder height and hand length for an arm with these two beams. */
export const buildOf = (upperLong: number, foreLong: number, tool: Tool): Build => {
  const u = upperLong / 240;
  return {
    height: 62 * u,
    upper: upperLong,
    fore: foreLong,
    hand: (tool === 'grab' ? 44 : tool === 'torch' ? 78 : 58) * u,
  };
};

export function createArm(plan: ArmPlan, material: ShaderMaterial) {
  const { build, tool } = plan,
    scale = scaleOf(build);
  const livery = plan.livery === 'ivory' ? paint.pale : paint.orange;
  const root = new Group(),
    slew = new Group(),
    beam = new Group(),
    lower = new Group(),
    wrist = new Group(),
    spin = new Group();
  const half = 37;
  const meshes: Mesh[] = [];
  const add = (to: Group, shape: BufferGeometry, size = 1) => {
    const mesh = new Mesh(shape, material);
    mesh.scale.setScalar(size);
    mesh.frustumCulled = false;
    to.add(mesh);
    meshes.push(mesh);
    return mesh;
  };
  add(root, foot(), scale);
  add(slew, turret(62, livery), scale);
  add(beam, upper(build.upper, livery));
  add(lower, fore(build.fore, livery));
  add(wrist, hand(build.hand, scale, tool, livery));
  root.add(slew);
  slew.add(beam);
  beam.position.y = build.height;
  beam.add(lower);
  lower.position.x = build.upper;
  lower.add(wrist);
  wrist.position.x = build.fore;
  const claws: Mesh[] = [];
  const loads: Mesh[] = [];
  if (tool === 'grab') {
    wrist.add(spin);
    add(spin, grab(scale, half, livery));
    for (const s of [1, -1]) {
      const c = add(spin, claw(scale));
      c.position.set(40 * scale, s * (half + 5) * scale, 0);
      c.scale.y = s;
      claws.push(c);
    }
    for (const [color, band] of [
      [paint.blue, paint.ivory],
      [paint.orange, paint.ivory],
      [paint.ivory, paint.orange],
    ] as const)
      loads.push(add(spin, cargo(scale, half, 36, color, band)));
  }
  const { x, y, z } = plan.foot;
  root.position.set(x, -y, z);
  const tip = new Vector3(),
    turned = new Matrix4(),
    leans = new Matrix4(),
    back = new Matrix4();
  const lies = plan.lies?.yaw ?? 0;

  return {
    root,
    plan,
    /** The ring it turns on. */
    radius: 41 * scale,
    /** Show the arm with these joints. `load` is the number of a cargo box, or -1, and `fall` how far that slopes. */
    set(joints: Joints, grip: number, load: number, fall = 0) {
      slew.rotation.y = -joints.yaw;
      beam.rotation.z = joints.shoulder;
      lower.rotation.z = joints.elbow;
      wrist.rotation.z = joints.wrist;
      // A box keeps its length along the ship while the arm swings round. Its upright edges stay upright.
      spin.rotation.x = lies - joints.yaw;
      if (fall) {
        root.updateWorldMatrix(false, true);
        turned.extractRotation(wrist.matrixWorld);
        spin.matrix.makeRotationX(spin.rotation.x).premultiply(turned);
        spin.matrix.premultiply(leans.makeShear(-fall, 0, 0, 0, 0, 0)).premultiply(back.copy(turned).transpose());
      }
      spin.matrixAutoUpdate = !fall;
      spin.matrixWorldNeedsUpdate = true;
      claws.forEach((c, i) => (c.rotation.z = (i ? -1 : 1) * (1 - grip) * 0.65));
      loads.forEach((l, i) => (l.visible = i === load));
    },
    /** The tip of the tool in the scene. */
    tip() {
      root.updateWorldMatrix(true, true);
      return tip.set(build.hand, 0, 0).applyMatrix4(wrist.matrixWorld);
    },
    elbowAt: (to: Vector3) => to.setFromMatrixPosition(lower.matrixWorld),
    wristAt: (to: Vector3) => to.setFromMatrixPosition(wrist.matrixWorld),
    dispose() {
      for (const mesh of meshes) mesh.geometry.dispose();
    },
  };
}
export type Arm = ReturnType<typeof createArm>;
