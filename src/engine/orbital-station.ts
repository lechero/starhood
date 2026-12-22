import {
  CanvasTexture,
  PlaneGeometry,
  MeshBasicMaterial,
  SRGBColorSpace,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Matrix4,
  Mesh,
  Quaternion,
  ShaderMaterial,
  TorusGeometry,
  Vector3,
} from 'three';
import type { Berth } from '../lib/flight/ship-docking';
import { TAU } from '../lib/astro/constants';
import { armSpacing, axial, stationScale } from './docking';
export { stationReference, stationScale } from './docking';
import { makeMiningYard } from './mining-yard';
import { miningBerth, shiftSeconds, type ShiftView } from './mining-shift';
import { attachModules } from './station-modules';
import { designFor, facilityKey, hasModule } from './facilities';
import type { Port } from './ship-ports';

const silver = 0xc3d2e0,
  white = 0xedf5ff,
  blue = 0x51718a,
  graphite = 0x233349,
  rubber = 0x0a1525;
const ice = 0x82faff,
  warm = 0xffc270,
  red = 0xff4821;
const axis = new Vector3(0, 1, 0);

const rimRadius = (port: Port) => (designFor(port) === 'habitat' ? 119 : designFor(port) === 'terminal' ? 144 : 100);

// Metres in the ship's local frame. The berth is at the origin, the docking
// arm runs outboard from the port rail, and the wheel turns around +Y.
// Bake the fittings into one vertex-coloured mesh, including the lights.
export function stationGeometry(port: Port, reserveSlip: Berth | boolean = false, twinArms = true) {
  const pos: number[] = [],
    colors: number[] = [],
    lights: number[] = [];
  const cube = new BoxGeometry(),
    cylinder = new CylinderGeometry(1, 1, 1, 24);
  const color = new Color(),
    vertex = new Vector3(),
    scale = new Vector3();
  const matrix = new Matrix4(),
    q = new Quaternion();
  const { color: trim } = port;
  const type = designFor(port);
  const ring = rimRadius(port);
  const center = 222;
  function stamp(
    shape: BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    paint: number,
    angle = 0,
    glow = 0,
  ) {
    matrix.compose(vertex.set(x, y, z), q.setFromAxisAngle(axis, -angle), scale.set(w, d, h));
    color.setHex(paint);
    const points = shape.attributes.position,
      indices = shape.index!;
    for (let i = 0; i < indices.count; i++) {
      vertex.fromBufferAttribute(points, indices.getX(i)).applyMatrix4(matrix);
      pos.push(vertex.x, vertex.y, vertex.z);
      colors.push(color.r, color.g, color.b);
      lights.push(glow);
    }
  }
  function box(x: number, y: number, z: number, w: number, d: number, h: number, tone: number, angle = 0, glow = 0) {
    stamp(cube, x, y, z, w, d, h, tone, angle, glow);
  }
  function barrel(x: number, y: number, z: number, r: number, d: number, tone: number, glow = 0) {
    stamp(cylinder, x, y, z, r, d, r, tone, 0, glow);
  }
  function hoop(r: number, y: number, t: number, tone: number, glow = 0) {
    const geometry = new TorusGeometry(r, t, 6, 56);
    geometry.rotateX(Math.PI / 2);
    stamp(geometry, 0, y, 0, 1, 1, 1, tone, 0, glow);
    geometry.dispose();
  }

  function fork() {
    // Telescoping collars, paired transfer pipes and a striped capture fork.
    barrel(0, 115, 0, 8, 186, graphite);
    for (let j = 0; j < 7; j++) {
      const y = 38 + 20 * j;
      barrel(0, y, 0, 10, 16, j % 2 ? blue : silver);
      barrel(0, y - 8, 0, 10.8, 2, j === 0 ? ice : trim, j === 0 ? 1 : 0);
    }
    for (const s of [-1, 1]) {
      barrel(s * 13, 112, 0, 2.4, 158, blue);
      box(s * 14, 40, 0, 9, 38, 13, white);
      box(s * 14, 28, 0, 10, 6, 14, trim);
      box(s * 14, 33, 7, 5, 10, 1, ice, 0, 1.8);
      for (let i = 0; i < 6; i++) box(s * 15, 60 + i * 20, 0, 4, 4, 8, silver);
    }
  }
  fork();
  const secondStart = pos.length;
  if (twinArms) fork();
  const secondEnd = pos.length;
  barrel(0, 229, 0, 33, 136, graphite);
  for (let i = 0; i < 6; i++) {
    const y = 174 + 22 * i;
    barrel(0, y, 0, 36, 16, i === 1 ? trim : silver);
    barrel(0, y - 10, 0, 37, 2, i === 0 ? ice : blue, i === 0 ? 1 : 0);
  }
  barrel(0, 160, 0, 26, 10, blue);
  barrel(0, 154, 0, 22, 4, rubber);
  barrel(0, 151, 0, 17, 5, white);
  barrel(0, 305, 0, 16, 24, white);
  barrel(0, 340, 0, 3, 66, blue);
  barrel(0, 373, 0, 3, 5, red, 2);

  if (hasModule(port, 'wheel')) {
    // The pressurized rim sits clear of the service hub. Lit windows,
    // radial structural ribs and exposed tracks break up the silhouette.
    hoop(ring, center, 9, graphite);
    hoop(ring - 14, center - 5, 2.6, silver);
    hoop(ring - 18, center - 6, 1.25, ice, 1.6);
    if (type === 'habitat') {
      hoop(ring, center + 36, 10, blue);
      hoop(ring + 7, center + 36, 3, white);
    }
    const sectors = type === 'habitat' ? 32 : 24;
    for (let i = 0; i < sectors; i++) {
      const a = (TAU * i) / sectors,
        c = Math.cos(a),
        s = Math.sin(a);
      const panel = (r: number, y: number, w: number, d: number, h: number, tone: number, glow = 0, offset = 0) =>
        box(r * c - offset * s, y, r * s + offset * c, w, d, h, tone, a, glow);
      if (i % 4 === 0) {
        panel(ring * 0.6, center, ring * 0.8, 16, 9, blue);
        panel(ring * 0.62, center - 10, ring * 0.7, 6, 5, silver);
        panel(ring * 0.6, center - 14, ring * 0.32, 2, 2, ice, 1);
        panel(ring, center, 34, 52, 15, graphite);
        panel(ring + 16, center, 8, 35, 12, trim);
        panel(ring + 21, center, 2, 5, 5, red, 2);
      }
      const length = (ring * TAU) / sectors;
      panel(ring, center, 21, 32, length * 0.88, i % 4 === 1 ? trim : i % 2 ? white : silver);
      panel(ring, center - 17, 14, 4, length * 0.86, blue);
      panel(ring + 1, center - 20, 8, 3, length * 0.83, graphite);
      panel(ring + 8, center - 20, 3, 2, length * 0.8, white);
      for (const k of [-1, 0, 1]) panel(ring, center - 22, 2.4, 1.3, 3.8, (i + k) % 5 ? ice : warm, 1.7, k * 5.7);
      if (type === 'habitat') panel(ring, center + 30, 17, 31, length * 0.68, silver);
    }
  } else {
    box(0, center - 23, ring / 2, 15, 12, ring, blue);
  }
  attachModules(port, ring, { box, hoop, barrel }, reserveSlip === true ? 'slip-2' : reserveSlip || undefined);

  // Mineral terminals have a twin gantry, removable ore bins and two
  // loader booms behind the wheel, clear of the approach corridor.
  if (type === 'mining') {
    for (const side of [-1, 1]) {
      const x = side * 57;
      for (const rail of [-13, 13]) {
        box(x + rail, center + 62, 0, 4, 125, 7, graphite);
        box(x + rail, center + 104, 0, 5, 21, 8, trim);
      }
      for (let row = 0; row < 3; row++) {
        const y = center + 40 + row * 28;
        box(x, y, 0, 29, 25, 48, blue);
        for (const z of [-19, 19]) {
          box(x, y, z, 30, 23, 14, row === 1 ? silver : trim);
          for (const rib of [-8, 0, 8]) box(x, y + rib, z, 31, 2, 15, graphite);
        }
      }
      box(x, center + 123, 0, 34, 10, 19, white);
      box(x, center + 123, 0, 10, 9, 142, warm);
      for (const z of [-67, 67]) {
        box(x, center + 110, z, 14, 34, 10, graphite);
        box(x, center + 96, z, 21, 10, 11, trim);
        box(x, center + 90, z, 8, 2, 9, ice, 0, 2);
      }
    }
  }

  // Backlit call sign, avionics housings and warning strips.
  box(0, center - 25, ring, 78, 17, 20, blue);
  for (const sign of [-1, 1]) {
    box(sign * 38, center - 25, ring, 5, 19, 23, trim);
    box(sign * 38, center - 35, ring + 8, 4, 2, 2, ice, 0, 2);
    if (hasModule(port, 'wheel'))
      for (let i = 0; i < 5; i++) {
        const x = sign * (ring + 11 + i * 5);
        box(x, center, 0, 2, 18, 19, i % 2 ? graphite : warm);
      }
    for (let j = 0; j < 4; j++) {
      const y = 197 + j * 23;
      box(0, y, -34, 27, 19, 12, graphite);
      box(0, y, -41, 24, 17, 3, blue);
      box(0, y, -43, 14, 3, 1, warm, 0, 1.3);
      box(sign * 30, y, 18, 12, 15, 12, white);
      box(sign * 36, y, 18, 2, 6, 6, rubber);
    }
  }

  if (hasModule(port, 'solar')) {
    if (!hasModule(port, 'wheel')) {
      box(0, center, 0, 2 * ring + 50, 16, 12, blue);
      box(0, center, 0, 9, 10, 2 * ring, white);
    }
    // Trussed booms and separate photovoltaic leaves with bus bars.
    for (const side of [-1, 1]) {
      const start = ring + 22;
      const cols = type === 'relay' ? 4 : 3;
      const width = cols * 31;
      const x = side * (start + width / 2);
      for (const z of [-5, 5]) box(x, center, z, width + 34, 8, 4, white);
      for (let i = 0; i < cols; i++) {
        const at = side * (start + 15 + i * 31);
        box(at, center, 0, 12, 20, 20, i % 2 ? trim : graphite);
        for (const sign of [-1, 1]) {
          const height = (type === 'relay' ? 92 : 70) - (i === cols - 1 ? 12 : 0);
          const z = sign * (14 + height / 2);
          box(at, center, z, 28, 4, height, blue);
          box(at, center, z, 26, 5, height - 2, i % 2 ? 0x244481 : 0x29508e);
          for (let k = 1; k < 7; k++) box(at, center, sign * (14 + (k * height) / 7), 26, 5.5, 0.75, 0x709acf);
          box(at, center, z, 1.3, 5.5, height, warm);
          box(at, center, sign * (14 + height), 28, 5, 2, silver);
        }
      }
      box(side * (start + width + 15), center, 0, 6, 12, 14, trim);
      box(side * (start + width + 19), center, 0, 3, 6, 6, side > 0 ? red : ice, 2);
      // Communication mast and tracking array.
      const tip = side * (ring + 50);
      box(0, center, side * (ring + 21), 5, 7, 48, silver);
      box(0, center, tip, 2, 3, 40, white);
      box(0, center, tip + side * 20, 4, 4, 4, red, 2);
      for (const k of [-1, 1]) {
        box(k * 10, center, side * (ring + 31), 16, 5, 9, blue);
        box(k * 14, center, side * (ring + 43), 2, 2, 30, silver);
      }
    }
  }
  const metres = stationScale(port);
  for (let i = 0; i < pos.length; i += 3) {
    const y = pos[i + 1];
    const taper = 1 + (metres - 1) * Math.max(0, Math.min(1, (y - 46) / 96));
    pos[i] *= taper;
    pos[i + 1] = axial(y, metres);
    pos[i + 2] *= taper;
    if (i >= secondStart && i < secondEnd) pos[i + 2] -= armSpacing;
  }
  // Twin cross-members are built directly in metres so every station
  // has the same clearance between the two transfer arms.
  if (twinArms)
    for (const y of [145, 178]) {
      const joint = axial(y, metres);
      box(0, joint, -armSpacing / 2, 54, 46, armSpacing, graphite);
      box(0, joint, -armSpacing, 106, 88, 98, trim);
      for (const sign of [-1, 1]) {
        box(sign * 28, joint, -armSpacing / 2, 8, 24, armSpacing, silver);
        for (let j = 1; j < 6; j++) box(sign * 33, joint, (-armSpacing * j) / 6, 3, 11, 25, ice, 0, 1.6);
      }
    }
  cube.dispose();
  cylinder.dispose();
  const mesh = new BufferGeometry();
  mesh.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  mesh.setAttribute('color', new BufferAttribute(new Float32Array(colors), 3));
  mesh.setAttribute('glow', new BufferAttribute(new Float32Array(lights), 1));
  mesh.computeVertexNormals();
  return mesh;
}

export function makeStation({ twinArms = false } = {}) {
  const sunlight = new Vector3();
  const material = new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    uniforms: { sun: { value: sunlight } },
    vertexShader: `
      attribute float glow;
      varying vec3 paint, N, eye, local;
      varying float emissive;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        local=position;
        paint=color;
        emissive=glow;
        eye=-p.xyz;
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 paint, N, eye, local;
      varying float emissive;
      uniform vec3 sun;
      void main(){
        vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
        vec3 v=normalize(eye);
        float key=max(0.,dot(n,sun));
        float highlight=pow(max(0.,dot(n,normalize(sun+v))),28.);
        float fill=max(0.,dot(n,normalize(vec3(-.25,.72,.6))));
        vec3 light=vec3(.095,.135,.21)+vec3(1.06,.96,.84)*key+vec3(.31,.43,.58)*fill;
        vec3 axis=abs(normalize(cross(dFdx(local),dFdy(local))));
        vec2 face = axis.y>.64 ? local.xz : axis.z>.64 ? local.xy : local.yz;
        bool cells=paint.r<.04 && paint.b>.16 && paint.g<.11;
        vec2 tile=face/(cells?vec2(2.6,3.):vec2(10.,6.));
        vec2 seam=abs(fract(tile+.5)-.5);
        vec2 pixel=max(fwidth(tile),vec2(.0001));
        vec2 lines=1.-smoothstep(vec2(.0),pixel+.025,seam);
        float noise=fract(sin(dot(floor(tile),vec2(127.1,311.7)))*43758.5453);
        float edge=max(lines.x,lines.y)*(1.-smoothstep(.2,.8,max(pixel.x,pixel.y)));
        float panel=mix(.75,1.,noise)*(1.-edge*.35);
        if(cells)panel*=.54+.33*noise;
        float shadow=smoothstep(22.,64.,length(local.xz)+abs(local.y-194.)*.25);
        vec3 c=paint*(light*panel*(.68+.32*shadow)+emissive)+vec3(.48,.62,.75)*(highlight*.4+.16*pow(max(0.,1.-abs(dot(n,v))),3.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new BufferGeometry(), material);
  const plate = document.createElement('canvas');
  plate.width = 512;
  plate.height = 128;
  const label = plate.getContext('2d')!;
  const map = new CanvasTexture(plate);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  const sign = new Mesh(new PlaneGeometry(70, 16), new MeshBasicMaterial({ map }));
  sign.rotation.x = Math.PI / 2;
  mesh.add(sign);
  let yard: ReturnType<typeof makeMiningYard> | undefined;
  let shift = 3;
  let current = '',
    callSign = '';
  return {
    mesh,
    sunlight,
    show(port: Port, berth?: Berth) {
      if (port.name !== callSign) {
        callSign = port.name;
        label.fillStyle = '#0c1926';
        label.fillRect(0, 0, 512, 128);
        label.fillStyle = '#' + port.color.toString(16).padStart(6, '0');
        for (const y of [0, 119]) label.fillRect(0, y, 512, 9);
        label.font = 'bold 80px monospace';
        label.fillStyle = '#ddf7ff';
        label.textAlign = 'center';
        label.fillText(callSign.toUpperCase(), 256, 92, 478);
        map.needsUpdate = true;
        const scale = stationScale(port);
        sign.scale.setScalar(scale);
        sign.position.set(0, axial(188, scale), rimRadius(port) * scale);
      }
      const reserveSlip = berth === 'slip-1' || berth === 'slip-2' ? berth : false;
      const key = facilityKey(port) + (reserveSlip ? '/' + reserveSlip : '');
      if (key === current) return;
      mesh.geometry.dispose();
      mesh.geometry = stationGeometry(port, reserveSlip, twinArms);
      mesh.name = port.name;
      yard?.dispose();
      const mine = miningBerth(port);
      yard = mine ? makeMiningYard(mine, stationScale(port)) : undefined;
      if (yard) mesh.add(yard.root);
      current = key;
    },
    advance(dt: number, reduced: boolean) {
      if (!yard || reduced) return false;
      shift = (shift + dt) % shiftSeconds;
      yard.update(shift);
      return true;
    },
    inspect(view: ShiftView, seconds: number, pivot: Vector3) {
      if (!yard) return false;
      yard.update(seconds);
      pivot.copy(yard.focus[view]);
      yard.root.localToWorld(pivot);
      return true;
    },
    dispose() {
      yard?.dispose();
      mesh.geometry.dispose();
      material.dispose();
      sign.geometry.dispose();
      sign.material.dispose();
      map.dispose();
    },
  };
}
