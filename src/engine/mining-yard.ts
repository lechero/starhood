import { combatGlow } from './aurora/range-effects';
import {
  Sprite,
  SpriteMaterial,
  InstancedMesh,
  Matrix4,
  Quaternion,
  AdditiveBlending,
  BufferAttribute,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshBasicMaterial,
  Raycaster,
  ShaderMaterial,
  SphereGeometry,
  Vector3,
  type Object3D,
  type BufferGeometry,
  type Material,
} from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU } from '../lib/astro/constants';
import { StationKit } from './station-kit';
import { auroraMaterial, HullBuilder, bronze, gold, ice, navy, pearl, red, silver, slate, steel } from './aurora/mesh';
import { binGeometry, kestrelGeometry, mammothGeometry, miteGeometry, tankGeometry } from './mining-vessels';
import { shiftAt, type miningBerth, type ShiftView } from './mining-shift';

type Berth = NonNullable<ReturnType<typeof miningBerth>>;
const sides = [-1, 1];
const orange = 0xff8529;
function plantGeometry({ kind, site }: Berth) {
  const k = new StationKit(),
    trim = site.color;
  // The intake shares the structural rails behind the station wheel.
  for (const side of sides) {
    k.truss([side * 58, 320, 0], [side * 58, 390, 0], 10, slate, { bays: 6 });
    k.box(side * 58, 357, 5.8, 2.4, 66, 1.2, trim);
  }
  // A framed conveyor gallery feeds the plant.
  k.pod(-41, 379, 0, 211, 27, 19, steel, { along: 'x', round: 0.6 });
  for (let x = -131; x <= 58; x += 17) {
    k.pod(x, 379, 0, 5, 30, 22, navy, { along: 'x', round: 0.6, bevel: 0.8 });
    k.box(x, 379, 11.2, 2, 21, 0.8, ice, 0, 1.3);
  }
  // Enclosed processor, loading deck and overhead rail. Leave the entire
  // y=447 flight lane clear between the uprights.
  k.pod(-131, 380, 4, 91, 56, 35, slate, { along: 'x', round: 0.34, bevel: 3 });
  k.pod(-134, 380, 22, 83, 52, 4, silver, { along: 'z', round: 0.3 });
  k.pod(-141, 379, 24.4, 24, 28, 2, navy, { along: 'z', round: 0.4 });
  for (const [x, y] of [
    [-108, 366],
    [-108, 394],
    [-162, 394],
  ]) {
    // Exhaust stacks over the furnace end.
    k.lathe(
      [x, y, 24],
      'z',
      [
        [5, 0, steel, 0],
        [4.2, 3],
        [3.6, 13],
        [4.4, 13.6, navy, 0],
        [4.4, 15.4],
        [3.2, 15.4, orange, 0.8],
        [0, 14.2],
      ],
      steel,
    );
  }
  for (const side of sides) {
    const x = -130 + side * 42;
    k.pod(x, 403, -11, 5, 95, 9, steel, { round: 0.6 });
    k.tube([x, 437, -15], [x, 437, 41], 3, orange, { sides: 12 });
    k.pod(x, 437, 42, 6, 82, 5, slate, { round: 0.6 });
    k.ball(x, 476, 41, 2.8, red, 1.45);
    k.tube([x, 396, -0.5], [x, 396, 42], 3, bronze, { sides: 12 });
    for (let i = 0; i < 6; i++) k.collar([x, 437, i * 6], 'z', 3, 0.9, 0.5, navy);
    k.box(-141 + side * 7, 415, 45, 2.4, 86, 3.4, pearl);
    k.box(-141 + side * 7, 415, 47, 1.2, 85, 0.86, orange);
  }
  for (const y of [379, 437, 455]) k.truss([-174, y, 42], [-86, y, 42], 4.4, steel, { bays: 11 });
  for (let i = 0; i < 8; i++) {
    k.box(-73 + i * 22, 447, -14, 12, 1.4, 1.1, ice, 0, 1.64);
    k.pod(-73 + i * 22, 447, -16, 18, 3, 2, slate, { along: 'x', round: 0.7 });
  }
  k.tube([-121.5, 447, -18], [111.5, 447, -18], 1.4, slate, { sides: 8, caps: true });
  for (let j = 0; j < 10; j++) k.tube([-110 + j * 22, 447, -18.5], [-110 + j * 22, 447, -13.5], 1.2, steel, { sides: 6 });
  k.tube([65, 376, -18], [65, 448, -18], 1.5, slate, { sides: 8 });
  k.tube([65, 378, -19.5], [65, 378, 1.5], 2.6, slate, { sides: 10 });
  k.pod(79, 504, 6, 81, 31, 9, steel, { along: 'z', round: 0.28 });
  for (const x of [69, 87]) k.pod(x, 476, 1, 7, 65, 11, bronze, { round: 0.6 });
  k.pod(76, 447, -7, 26, 6, 17, slate, { round: 0.5 });
  for (let i = 0; i < 6; i++) k.pod(53 + i * 10, 505, 13, 7.6, 21, 5, i % 2 ? site.color : navy, { round: 0.6 });
  // Cryogenic columns, ore kilns or survey arrays depending on the lease.
  const count = kind === 'Refinery' ? 4 : kind === 'Freight pier' ? 1 : 2;
  for (let i = 0; i < count; i++) {
    const x = -55 + i * 29;
    const h = site.id === 'ceres' ? 64 : site.id === 'psyche' ? 50 : 37 + i * 5;
    k.lathe(
      [x, 374, 6],
      'z',
      [
        [13, 0],
        [12, h * 0.3],
        [12, h],
        [11.2, h + 2.6],
        [9, h + 4.6],
        [5, h + 5.7],
        [0, h + 6],
      ],
      site.id === 'ceres' ? pearl : steel,
      { crease: 1.2 },
    );
    for (let j = 0; j < 4; j++) {
      const z = 13 + (j * (h - 5)) / 4;
      k.collar([x, 374, z + 2], 'z', 12, 2, 0.7, j === 3 ? trim : navy);
      k.collar([x, 374, z + 4.5], 'z', 12, 0.5, 0.45, trim, 1.26);
    }
    for (const s of sides) k.tube([x + 5 * s, 388, 6], [x + 5 * s, 388, h + 6], 1.5, bronze, { sides: 8 });
  }
  if (kind === 'Survey post') {
    k.tube([40, 373, 0.5], [40, 373, 80], 2.4, pearl, { sides: 10 });
    k.dish([40, 373, 79], 'z', 24, 11, silver, steel);
    k.tube([40, 373, 81], [40, 373, 105], 0.8, navy, { sides: 6 });
    for (let j = 0; j < 3; j++) {
      const a = (TAU * j) / 3;
      k.tube([40 + 20 * Math.cos(a), 373 + 20 * Math.sin(a), 86.6], [40, 373, 102], 0.5, steel, { sides: 4 });
    }
    k.ball(40, 373, 105, 1.8, red, 2);
  } else if (kind === 'Freight pier') {
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 3; j++) {
        k.pod(-25 + i * 14, 375, 18 + j * 13, 12.4, 33, 12, (i + j) % 3 ? trim : pearl, { round: 0.5 });
        k.box(-25 + i * 14, 392, 18 + j * 13, 9, 1, 9, slate);
      }
  } else if (kind === 'Claim') {
    k.pod(31, 383, 35, 23, 20, 48, steel, { along: 'z', round: 0.5 });
    k.pod(31, 383, 61, 33, 25, 11, pearl, { along: 'z', round: 0.6 });
    k.pod(31, 383, 62, 34, 26, 5, navy, { along: 'z', round: 0.6, bevel: 0.6 });
    for (let i = 0; i < 7; i++) k.box(18 + i * 4.3, 396.2, 62, 3, 0.8, 2, ice, 0, 1.38);
    k.tube([25, 383, 61], [25, 383, 93], 0.9, slate, { sides: 6 });
    k.ball(25, 383, 93, 1.9, red, 2);
  }
  return k.geometry();
}

function mineralRock(berth: Berth) {
  // Weld the facets so the lit surface follows the ridges, not the mesh.
  const facets = new IcosahedronGeometry(1, 17);
  facets.deleteAttribute('normal');
  facets.deleteAttribute('uv');
  const g = mergeVertices(facets),
    p = g.attributes.position;
  facets.dispose();
  const colors = new Float32Array(p.count * 3),
    c = new Color(),
    v = new Vector3();
  const tone =
    berth.site.id === 'ceres'
      ? 0xb0dbee
      : berth.site.id === 'pallas'
        ? 0x668d8e
        : berth.site.id === 'psyche'
          ? 0xab8872
          : 0x807674;
  const vein = new Color(berth.site.color);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const { x, y, z } = v;
    const seam = Math.sin(15 * z + 3 * Math.sin(5 * x + 3 * y) + 2 * Math.cos(y * 7) + berth.slot);
    const ridge =
      0.45 * Math.sin(7 * x + y) * Math.cos(6 * y + z) +
      0.18 * Math.cos(21 * z + 5 * x) * Math.sin(17 * y) +
      0.12 * Math.sin(31 * x - 12 * y + 30 * z);
    const r = 1 + ridge * 0.21 + seam * 0.017;
    p.setXYZ(i, r * x * 61, r * y * 53, r * z * 48);
    c.setHex(tone).multiplyScalar(0.82 + ridge * 0.32 + 0.13 * seam);
    if (seam > 0.82) c.lerp(vein, (seam - 0.82) * 3.2);
    c.toArray(colors, 3 * i);
  }
  g.setAttribute('color', new BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const material = new ShaderMaterial({
    vertexColors: true,
    vertexShader: `varying vec3 paint,N,local;
    void main(){paint=color;N=normalMatrix*normal;local=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 paint,N,local;
    float hash(vec3 p){p=fract(p*vec3(.1031,.1021,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
    void main(){
      vec3 n=normalize(N);
      float diffuse=max(0.,dot(n,normalize(vec3(-.57,.82,.59))));
      float rim=pow(1.-abs(n.z),2.);
      float grain=hash(floor(local*2.7))*.28+hash(floor(local*1.1))*.18;
      vec3 c=paint*(vec3(.18,.22,.33)+diffuse*1.31)*(.65+grain)+rim*vec3(.04,.1,.18);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
  });
  return new Mesh(g, material);
}
// The processor sits above the crossbeam between the intake crane and
// the control tower. Its mechanics depend on the material in this orbit.
function processor(site: Berth['site']) {
  const frame = new HullBuilder(),
    tool = new HullBuilder();
  const trim = site.color;
  frame.box(0, 0, -20, 22, 22, 8, navy);
  frame.box(0, 0, -12, 28, 34, 11, slate);
  frame.box(0, 0, -6, 26, 32, 1, trim);
  if (site.id === 'vesta') {
    // Counter-rotating teeth feed the crusher hopper.
    for (const s of sides) {
      frame.box(0, s * 13, 1, 27, 3, 14, steel);
      frame.box(0, s * 14.6, 1, 22, 0.7, 3, navy);
      frame.box(0, s * 15, 1, 16, 0.4, 1, orange, 1.12);
      frame.box(s * 13, 0, 6, 2, 30, 4, orange);
    }
    tool.lathe(
      0,
      0,
      0,
      [
        [0, -12],
        [4.97, -12],
        [4.97, 12],
        [0, 12],
      ],
      navy,
    );
    for (let j = 0; j < 7; j++) {
      const a = (TAU * j) / 7;
      const at = (theta: number, r: number, z: number): [number, number, number] => [
        Math.cos(theta) * r,
        Math.sin(theta) * r,
        z,
      ];
      for (let k = 0; k < 6; k++) {
        const z = k * 3.8 - 11.4,
          angle = a + k * 0.39;
        tool.loft(
          [z, z + 2.9].map((v) => [
            at(angle, 4, v),
            at(angle + 0.18, 6.1, v),
            at(angle + 0.47, 6.1, v),
            at(angle + 0.58, 4, v),
          ]),
          j % 3 === 0 ? orange : silver,
          steel,
        );
      }
    }
  } else if (site.id === 'ceres') {
    frame.lathe(
      0,
      0,
      0,
      [
        [10, -7],
        [12, -3],
        [12, 7],
        [11, 8],
        [9, 8],
        [9, 2],
      ],
      pearl,
    );
    tool.lathe(
      0,
      0,
      0,
      [
        [0, 0],
        [4, 0],
        [4, 9],
        [0, 10],
      ],
      navy,
    );
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      const blade = (r: number, w: number, z: number): [number, number, number] => [
        r * Math.cos(a) - w * Math.sin(a),
        w * Math.cos(a) + r * Math.sin(a),
        z,
      ];
      tool.quad(blade(3, -0.6, 7), blade(9, -1.7, 6), blade(9, 2, 8), blade(3, 0.6, 8), ice, 0.77);
    }
  } else if (site.id === 'pallas') {
    frame.lathe(
      0,
      0,
      0,
      [
        [6, -6],
        [6, 20],
        [0, 23],
      ],
      pearl,
    );
    for (let i = 0; i < 6; i++) {
      const a = (TAU * i) / 6;
      tool.lathe(
        9 * Math.cos(a),
        9 * Math.sin(a),
        0,
        [
          [0, -5],
          [2.5, -4],
          [2.5, 15],
          [0, 16],
        ],
        trim,
        0.4,
        'z',
        8,
      );
    }
    for (const z of [-3, 13])
      tool.lathe(
        0,
        0,
        z,
        [
          [6, 0],
          [12, 0],
          [12, 2],
          [6, 2],
        ],
        navy,
      );
  } else {
    frame.box(0, 0, 0, 8, 7, 17, steel);
    for (const z of [1, 6, 11]) {
      tool.lathe(
        0,
        0,
        z,
        [
          [7, 0],
          [13, 0],
          [13, 2],
          [7, 2],
          [7, 0],
        ],
        bronze,
      );
      tool.lathe(
        0,
        0,
        z,
        [
          [13.2, 0.6],
          [13.2, 1.35],
        ],
        gold,
        1.7,
      );
    }
    for (const s of sides) tool.box(12 * s, 0, 7, 3.8, 5, 16, silver);
  }
  return { frame: frame.geometry(), rotor: tool.geometry() };
}

function craneGeometry() {
  const b = new HullBuilder();
  b.box(0, 0, 0, 22, 14, 5, orange);
  b.box(0, 0, 3, 14, 11, 3, slate);
  for (const s of sides) {
    b.box(s * 10, 0, 0, 3, 15, 7, navy);
    b.box(s * 10, 0, 4, 1.8, 9, 1, ice, 1.8);
  }
  return b.geometry();
}

export function makeMiningYard(berth: Berth, scale: number) {
  const root = new Group();
  root.scale.setScalar(scale);
  root.position.y = 21 * (1 - scale);
  const alloy = auroraMaterial();
  function part(geometry: BufferGeometry, name: string, parent: Object3D = root) {
    const mesh = new Mesh(geometry, alloy);
    mesh.name = name;
    parent.add(mesh);
    return mesh;
  }
  part(plantGeometry(berth), berth.title);
  const rotors: Mesh[] = [];
  if (berth.kind === 'Claim') {
    const rig = processor(berth.site);
    part(rig.frame, berth.plant + ' intake').position.set(1, 377, 29);
    for (const s of berth.site.id === 'vesta' ? sides : [0]) {
      const rotor = part(rig.rotor, 'Processor');
      rotor.position.set(1 + s * 6.28, 377, 29);
      rotor.rotation.x = s ? Math.PI / 2 : 0;
      rotors.push(rotor);
    }
  }
  const cutter = part(kestrelGeometry(), 'Kestrel');
  const hauler = part(mammothGeometry(), 'Mammoth');
  const tug = part(miteGeometry(), 'Mite');
  const bin = binGeometry(berth.site.color);
  for (const s of sides)
    for (let i = -1; i <= 1; i++) {
      if (i === 1 && s === 1) continue;
      part(bin, 'Ore bin', hauler).position.set(i * 11, 7 * s, 1.24);
    }
  const cargo = part(bin, 'Transfer bin');
  const crane = part(craneGeometry(), 'Gantry');
  const wireShape = new CylinderGeometry(0.4, 0.4, 1, 6).rotateX(Math.PI / 2);
  const cablePaint = new MeshBasicMaterial({ color: 0xb1b5b2 });
  const cables = sides.map(() => new Mesh(wireShape, cablePaint));
  root.add(...cables);
  const tank = part(tankGeometry(), 'Service tank', tug);
  tank.position.set(20, 0, -1);
  const rock = mineralRock(berth);
  rock.position.set(217, 411, 53);
  rock.name = 'Captured ' + berth.site.ore;
  rock.updateMatrixWorld();
  root.add(rock);
  // The contact is on the displaced rock, even when the ore and seam
  // pattern change. The beams are aligned along the translating forks.
  const beam = new CylinderGeometry(1, 1, 1, 8).rotateZ(-Math.PI / 2);
  const glow = combatGlow();
  const flare = new SpriteMaterial({ color: 0xff853c, map: glow, blending: AdditiveBlending, depthWrite: false });
  const hot = new MeshBasicMaterial({
    color: 0xffd362,
    blending: AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
  });
  const pulse = new SphereGeometry(1, 12, 8);
  const chips = new HullBuilder();
  for (let i = 0; i < 46; i++) {
    const a = (TAU * i) / 46,
      r = ((i % 7) + 1) * 1.24;
    const y = r * Math.cos(a),
      z = r * Math.sin(a),
      x = -3 - (i % 10);
    chips.quad(
      [x, y, z],
      [x, y + 0.16, z + 0.13],
      [x * 0.65, y * 0.55, z * 0.55],
      [x * 0.65, y * 0.55 + 0.08, z * 0.55 + 0.08],
      i % 4 ? gold : ice,
      2,
    );
  }
  const sparks = chips.geometry();
  const lasers = sides.map((s) => {
    const y = 411 + s * 8.7;
    const contact = new Raycaster(new Vector3(130, y, 53), new Vector3(1, 0, 0)).intersectObject(rock, false)[0].point;
    const line = new Mesh(beam, hot),
      flash = new Mesh(pulse, hot),
      burst = part(sparks, 'Ejecta');
    flash.position.copy(contact);
    burst.position.copy(contact);
    const halo = new Sprite(flare);
    halo.position.copy(contact);
    halo.position.x -= 1.5;
    root.add(line, flash, halo);
    return { line, flash, burst, contact, halo };
  });
  const pebble = new IcosahedronGeometry(1, 1);
  const debris = new InstancedMesh(pebble, rock.material, 42);
  root.add(debris);
  const pose = new Matrix4(),
    spin = new Quaternion(),
    size = new Vector3(),
    position = new Vector3();
  for (let i = 0; i < 42; i++) {
    const a = i * 2.39996,
      r = 76 + (i % 9) * 3;
    const offset = 46 * Math.sin(18 * a);
    position.set(217 + r * Math.cos(a), 411 + r * Math.sin(a), 53 + (Math.abs(offset) < 14 ? offset - 30 : offset));
    position.sub(rock.position);
    size.set(1.6 + (i % 4), 1 + (i % 3), 0.9 + (i % 5));
    spin.setFromAxisAngle(new Vector3(1, 0.5, 0.5).normalize(), i);
    debris.setMatrixAt(i, pose.compose(position, spin, size));
  }
  debris.position.copy(rock.position);
  pebble.setAttribute(
    'color',
    new BufferAttribute(new Float32Array(pebble.attributes.position.count * 3).fill(0.25), 3),
  );
  const jets = new HullBuilder();
  jets.lathe(
    0,
    0,
    0,
    [
      [1.54, 0],
      [1.1, -3],
      [0, -12],
    ],
    ice,
    1.65,
    'x',
    9,
  );
  const jet = jets.geometry();
  const plumes = [cutter, hauler, tug].flatMap((ship, i) =>
    sides.map((s) => {
      const flame = part(jet, 'Drive plume', ship);
      flame.position.set([-14.37, -29.12, -12.66][i], s * [6, 6.66, 6.3][i], i === 1 ? 2.64 : 0);
      return flame;
    }),
  );
  const focus: Record<ShiftView, Vector3> = {
    Yard: new Vector3(0, 298, 23),
    Plant: berth.kind === 'Survey post' ? new Vector3(35, 373, 63) : new Vector3(-14, 375, 37),
    Cutter: new Vector3(),
    Hauler: new Vector3(),
    Tug: new Vector3(),
  };
  const base = new Vector3();
  function update(seconds: number) {
    const { turn, t, cutterPower, cutterX, travel, align, hook, lift, transfer } = shiftAt(seconds);
    rotors.forEach((rotor, i) => (rotor.rotation.z = turn * (i ? -6 : 6)));
    cutter.position.set(cutterX, 411, 53);
    for (const { line, flash, burst, contact, halo } of lasers) {
      const start = cutterX + 18.1;
      line.position.copy(contact);
      line.position.x = (contact.x + start) * 0.5;
      const w = cutterPower * (0.43 + 0.06 * Math.sin(t * 90));
      line.scale.set(contact.x - start, w, w);
      halo.scale.setScalar(cutterPower * (18 + 4 * Math.cos(21 * t)));
      flash.scale.setScalar(cutterPower * (1.17 + 0.31 * Math.cos(t * 46)));
      burst.scale.setScalar(cutterPower * (0.71 + 0.28 * Math.sin(t * 19)));
      burst.rotation.x = t * 3;
      line.visible = flash.visible = burst.visible = halo.visible = cutterPower > 0.001;
    }
    hauler.position.set(
      76 - 206 * travel,
      505 - 27 * travel - 31 * align,
      29 - 29 * travel + 18 * Math.sin(travel * Math.PI),
    );
    hauler.rotation.z = Math.PI;
    const y = 440 - 61 * transfer;
    const z = 1.24 + lift * 31 - 3 * transfer;
    crane.position.set(-141, y, 49);
    cargo.position.set(hauler.position.x - 11, hauler.position.y - 7 - 61 * transfer, hauler.position.z + z);
    cables.forEach((c, i) => {
      const bottom = 40 + hook * (z + 5.53 - 40);
      c.scale.z = 47 - bottom;
      c.position.set(-141 + sides[i] * 3, y, (47 + bottom) * 0.5);
    });
    const a = turn + 1.4;
    tug.position.set(-219 + 81 * Math.cos(a), 366 + 91 * Math.sin(a), 73 + 17 * Math.cos(2 * a));
    tug.rotation.z = Math.atan2(91 * Math.cos(a), -81 * Math.sin(a));
    tug.rotation.y = 0.095 * Math.sin(2 * a);
    tug.rotation.x = 0.15 * Math.cos(a);
    plumes.forEach((m, i) => {
      const f =
        i < 2
          ? 0.21 + (1 - cutterPower) * 0.32
          : i < 4
            ? 0.1 + (t < 10 ? 0.92 : 0.18) * Math.sin(travel * Math.PI)
            : 0.87;
      m.scale.x = f * (1 + 0.11 * Math.sin(8 * t + i));
    });
    debris.rotation.z = turn;
    focus.Cutter.copy(cutter.position);
    focus.Cutter.x += 16;
    focus.Hauler.copy(hauler.position);
    focus.Hauler.z += 8 + lift * 6;
    focus.Tug.copy(tug.position).addScaledVector(base.set(1, 0, 0).applyQuaternion(tug.quaternion), 9);
  }
  update(3);
  return {
    root,
    update,
    focus,
    dispose() {
      root.removeFromParent();
      debris.dispose();
      glow.dispose();
      flare.dispose();
      const shapes = new Set<BufferGeometry>(),
        paints = new Set<Material>();
      root.traverse((m) => {
        if (m instanceof Mesh) {
          shapes.add(m.geometry);
          paints.add(m.material);
        }
      });
      shapes.forEach((g) => g.dispose());
      paints.forEach((m) => m.dispose());
    },
  };
}
