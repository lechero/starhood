import {
  AdditiveBlending,
  SphereGeometry,
  TorusGeometry,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  ShaderMaterial,
  SRGBColorSpace,
  TextureLoader,
} from 'three';
import { seatSystem } from '../systems';
import { planetMap } from '../../../lib/astro/planet-map';
import { black, gold, HullBuilder, ice, navy, pearl, silver, slate, steel } from '../mesh';
import { stations, type Station } from './layout';
import { cabinMaterial } from './rooms';
import type { Instruments } from './telemetry';

function display(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return { ctx: c.getContext('2d')!, map };
}

// A common atlas keeps the thirteen illuminated panels in a single texture.
function instrumentPanel(c: CanvasRenderingContext2D, st: Station, index: number, t: Instruments) {
  const accent = '#' + st.color.toString(16);
  c.save();
  c.translate((index % 4) * 512, Math.floor(index / 4) * 256);
  c.fillStyle = '#061320';
  c.fillRect(0, 0, 512, 256);
  c.fillStyle = accent;
  c.fillRect(8, 8, 7, 32);
  c.font = 'bold 23px monospace';
  c.fillText(st.name.toUpperCase(), 27, 32);
  c.fillStyle = '#9ac7dd';
  c.font = '16px monospace';
  c.fillText('CV-01  /  ' + st.code, 340, 31);
  c.strokeStyle = '#395669';
  c.lineWidth = 1;
  for (let i = 0; i < 8; i++) {
    c.beginPath();
    c.moveTo(20, 54 + i * 25);
    c.lineTo(491, 54 + i * 25);
    c.stroke();
  }
  const circuit = t.grid?.rows[seatSystem[st.code]];
  if (circuit && !circuit.online) {
    c.fillStyle = '#ffb071';
    c.font = 'bold 33px monospace';
    c.fillText(circuit.status.toUpperCase(), 24, 132);
    c.font = '20px monospace';
    c.fillText(circuit.reason, 24, 176, 452);
    c.restore();
    return;
  }
  const metrics =
    st.code === 'SYS' ? t.power : st.code.startsWith('COM') ? t.communications : t.metrics[st.action ?? 'preview'];
  for (const [j, [label, value]] of metrics.entries()) {
    c.fillStyle = '#a3bdd3';
    c.font = '16px monospace';
    c.fillText(label.toUpperCase(), 24, 76 + 58 * j);
    c.fillStyle = whiteHex;
    c.font = 'bold 28px monospace';
    c.fillText(value, 24, 104 + 58 * j, 264);
  }
  c.translate(397, 147);
  c.rotate(-0.27);
  for (const r of [30, 53, 78]) {
    c.strokeStyle = accent;
    c.lineWidth = r === 78 ? 3 : 1.6;
    c.beginPath();
    c.ellipse(0, 0, r, r * 0.79, 0, 0, Math.PI * 2);
    c.stroke();
  }
  for (const s of [-1, 1]) {
    c.fillStyle = accent;
    c.fillRect(s * 61, -1, 25, 2);
    c.fillRect(0, s * 50, 2, 15);
  }
  const a = (parseFloat(t.heading) * Math.PI) / 180;
  c.fillStyle = '#ffbb6c';
  c.beginPath();
  c.arc(53 * Math.cos(a), 42 * Math.sin(a), 6, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = accent;
  c.fillRect(-6, -6, 12, 12);
  c.restore();
}
const whiteHex = '#e2f7ff';
const front = (a: number) => [4.64 * Math.sin(a), 3.12 + 3.16 * Math.cos(a)] as const;

function screen(wake: () => void) {
  const overlay = display(2048, 512);
  const loader = new TextureLoader();
  let world = loader.load(planetMap('earth', true)!, wake),
    bodyId = 'earth';
  world.colorSpace = SRGBColorSpace;
  const positions: number[] = [],
    uv: number[] = [],
    indices: number[] = [];
  for (let i = 0; i <= 64; i++) {
    const [x, y] = front((i / 64 - 0.5) * Math.PI);
    positions.push(x, y, 0.45, x, y, 3.54);
    uv.push(i / 64, 0, i / 64, 1);
    const n = i * 2;
    if (i) indices.push(n - 2, n, n + 1, n - 2, n + 1, n - 1);
  }
  const arc = new BufferGeometry();
  arc.setAttribute('position', new Float32BufferAttribute(positions, 3));
  arc.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  arc.setIndex(indices);
  // The curved forward display follows the live reference body.
  const mat = new ShaderMaterial({
    side: DoubleSide,
    uniforms: { mapped: { value: true }, planet: { value: world }, panel: { value: overlay.map } },
    vertexShader: `varying vec2 p;
      void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec2 p;uniform bool mapped;uniform sampler2D panel,planet;
      float star(vec2 u){return fract(sin(dot(u,vec2(12.98,78.233)))*4375.86);}
      void main(){
        vec2 st=p*vec2(570.,150.);
        float spark=step(.987,star(floor(st)))*(1.-smoothstep(.0,.32,length(fract(st)-.5)));
        vec2 q=(p-vec2(.47,-.72))*vec2(3.35,.86);
        float r=length(q);
        vec3 col=vec3(.001,.006,.02)+vec3(.028,.06,.12)*exp(-9.*abs(p.y-p.x*.28-.36))+spark*.75;
        if(r<1.){
          vec3 n=vec3(q,sqrt(1.-r*r));
          vec2 uv=vec2(.71+atan(n.x,n.z)/6.283,.38+asin(n.y)/3.142);
          vec3 g=mapped?texture2D(planet,uv).rgb:vec3(.19,.24,.31);
          float sun=max(0.,dot(n,normalize(vec3(.64,.83,-.25))));
          col=(g*vec3(.76,1.,1.36)+vec3(.004,.033,.11))*(.2+1.25*sun);
        }
        col+=vec3(.06,.35,.95)*exp(-18.*abs(1.-r))+vec3(.47,.86,1.)*exp(-155.*abs(1.-r));
        vec2 flare=(p-vec2(.625,.273))*vec2(4.,1.);
        col+=vec3(1.,.72,.44)*(.028/max(.006,length(flare))+.35*exp(-42.*abs(flare.y)-3.*abs(flare.x)));
        vec4 hud=texture2D(panel,p);
        gl_FragColor=vec4(mix(col,hud.rgb,hud.a),1.);
        #include <colorspace_fragment>
      }`,
  });
  return {
    mesh: new Mesh(arc, mat),
    dispose: () => world.dispose(),
    map: overlay.map,
    paint(t: Instruments) {
      if (bodyId !== t.bodyId) {
        const url = planetMap(t.bodyId, true);
        mat.uniforms.mapped.value = !!url;
        bodyId = t.bodyId;
        if (url) {
          world.dispose();
          world = loader.load(url, wake);
          world.colorSpace = SRGBColorSpace;
          mat.uniforms.planet.value = world;
        }
      }
      const c = overlay.ctx;
      c.clearRect(0, 0, 2048, 512);
      c.lineWidth = 2;
      for (const side of [-1, 1]) {
        c.save();
        c.translate(1024 + side * 653, 228);
        c.strokeStyle = '#6adbffb0';
        c.lineWidth = 2;
        c.beginPath();
        c.arc(0, 0, 108, 0.14, Math.PI * 1.93);
        c.stroke();
        c.beginPath();
        c.arc(
          0,
          0,
          95,
          -Math.PI * 0.5,
          -Math.PI * 0.5 + Math.PI * 1.98 * (side < 0 ? parseFloat(t.fuel) * 0.01 : t.drive),
        );
        c.lineWidth = 7;
        c.stroke();
        c.textAlign = 'center';
        c.fillStyle = '#98e7ff';
        c.font = '19px monospace';
        c.fillText(side < 0 ? 'PROPELLANT' : 'PROPULSION', 0, -15);
        c.font = 'bold 30px monospace';
        c.fillStyle = '#eefbff';
        c.fillText(side < 0 ? t.fuel : t.thrust, 0, 24);
        c.restore();
      }
      c.strokeStyle = '#85ddffaa';
      c.font = 'bold 20px monospace';
      c.fillStyle = '#c9f1ff';
      c.textAlign = 'center';
      c.fillText('A U R O R A     /     ' + t.reference.toUpperCase() + '     •     ' + t.utc, 1024, 41);
      for (let i = -38; i <= 38; i++) c.fillRect(1023 + i * 22, 64, 2, i % 5 === 0 ? 13 : 5);
      c.beginPath();
      c.arc(1024, 252, 60, 0, 2 * Math.PI);
      c.stroke();
      for (const s of [-1, 1]) {
        c.fillRect(1024 + s * 75 - 18, 251, 36, 2);
        c.fillRect(1023, 252 + s * 60 - 8, 2, 16);
      }
      c.font = 'bold 25px monospace';
      c.fillStyle = '#d3f4ff';
      c.fillText('HDG  ' + t.heading, 617, 171);
      c.fillText(t.destination.toUpperCase(), 1430, 171);
      c.font = 'bold 21px monospace';
      c.fillStyle = '#7edfff';
      c.fillText('THRUST  ' + t.thrust, 617, 207);
      c.fillText(t.distance, 1430, 207);
      overlay.map.needsUpdate = true;
    },
  };
}

// The cabin is modelled in metres. In the hull it stands at true size on the
// citadel floor, this far above A deck in hull units.
export const cabinLift = 0.26;
export function bridgeShell() {
  const b = new HullBuilder();
  // Bezel for the tactical globe between helm and the forward wall.
  for (const [z, r, h, tone, glow] of [
    [0, 0.69, 0.19, navy, 0],
    [0.19, 0.58, 0.35, steel, 0],
    [0.53, 0.61, 0.039, gold, 1.3],
    [0.58, 0.65, 0.1, navy, 0],
    [0.68, 0.54, 0.06, ice, 1.65],
  ]) {
    b.lathe(
      0,
      4.87,
      z,
      [
        [r, 0],
        [r, h],
        [0, h],
      ],
      tone,
      glow,
      'z',
      32,
    );
  }
  // Catwalks, recessed command well, steps, and the forward view rail.
  b.box(0, -1.34, -0.24, 9.52, 9.2, 0.43, slate);
  b.box(0, -1.34, -0.02, 9.25, 9.16, 0.045, 0x263645);
  b.lathe(
    0,
    3.08,
    -0.32,
    [
      [3.19, 0],
      [3.19, 0.33],
      [0, 0.33],
    ],
    0x243849,
    0,
    'z',
    48,
  );
  for (let i = 0; i < 48; i++) {
    const a = (i / 48 - 0.5) * Math.PI,
      k = a + Math.PI / 48;
    const ring = (angle: number, z: number, r = 1): [number, number, number] => {
      const [x, y] = front(angle);
      return [x * r, 3.12 + (y - 3.12) * r, z];
    };
    b.quad([0, 3.12, 0], ring(a, 0), ring(k, 0), [0, 3.12, 0], 0x293d51);
    for (const [z, h, tone, glow] of [
      [-0.35, 0.7, navy, 0],
      [0.35, 0.08, ice, 1],
      [3.55, 0.09, ice, 1.3],
      [3.64, 0.35, slate, 0],
    ]) {
      b.quad(ring(a, z), ring(k, z), ring(k, z + h), ring(a, z + h), tone, glow);
      b.quad(ring(a, z + h), ring(k, z + h), ring(k, z + h, 1.055), ring(a, z + h, 1.055), tone, glow);
    }
    b.quad(ring(a, 0.024, 0.91), ring(k, 0.024, 0.91), ring(k, 0.024, 0.94), ring(a, 0.024, 0.94), ice, 0.65);
  }
  for (const s of [-1, 1]) {
    // Raised command rail and alternating safety beacons in the aisles.
    for (const y of [-0.22, 0.78, 1.87]) {
      b.box(s * 1.35, y, 0.39, 0.07, 0.07, 0.77, steel);
    }
    b.box(s * 1.35, 0.8, 0.77, 0.1, 2.18, 0.09, gold, 0.46);
    b.box(s * 1.35, 0.8, 0.69, 0.07, 2.12, 0.04, ice, 1.5);
    for (let i = 0; i < 9; i++) {
      const y = -4.95 + i * 0.95;
      b.box(s * 2.08, y, 0.047, 0.35, 0.76, 0.063, navy);
      for (const d of [-1, 1]) b.box(s * 2.08 + d * 0.12, y, 0.084, 0.025, 0.66, 0.017, i % 3 ? steel : ice, 0.68);
    }
    b.box(s * 4.68, -1.38, 1.74, 0.34, 9.2, 4.18, navy);
    for (let j = 0; j < 7; j++) {
      const y = 2.4 - j * 1.25;
      b.box(s * 4.49, y, 1.57, 0.14, 1.16, 3.1, slate);
      b.box(s * 4.38, y, 2.58, 0.12, 1.04, 0.46, black);
      b.box(s * 4.3, y, 2.57, 0.06, 0.82, 0.055, ice, 1.8);
      b.box(s * 4.31, y - 0.57, 1.95, 0.26, 0.09, 3.88, steel);
      b.box(s * 4.17, y - 0.57, 2.54, 0.045, 0.099, 0.96, pearl, 0.92);
    }
    for (const z of [0.16, 3.29, 3.75]) {
      b.box(s * 4.34, -1.41, z, 0.43, 9.12, 0.25, black);
      b.box(s * 4.09, -1.41, z, 0.07, 9, 0.059, z === 0.16 ? 0xff6547 : ice, 1.8);
    }
    for (const x of [1.32, 2.37, 3.76]) {
      b.box(s * x, -1, 0.014, 0.025, 9, 0.025, black);
    }
    for (let i = 0; i < 18; i++) b.box(s * 2.35, -5.51 + i * 0.49, 0.04, 0.063, 0.21, 0.023, ice, 0.61);
    b.box(s * 1.5, -5.91, 0.54, 3, 0.18, 1.19, slate);
    b.box(s * 1.5, -5.91, 1.16, 3, 0.16, 0.07, ice, 1.15);
  }
  for (let i = 0; i < 12; i++) b.box(0, -5.47 + i * 0.77, 0.012, 8.35, 0.016, 0.018, navy);
  b.lathe(
    0,
    0.82,
    0.045,
    [
      [1.24, 0],
      [1.24, 0.23],
      [0, 0.23],
    ],
    navy,
  );
  b.lathe(
    0,
    0.82,
    0.28,
    [
      [1.16, 0],
      [1.09, 0.04],
    ],
    gold,
    1.2,
  );
  b.lathe(
    0,
    0.82,
    0.28,
    [
      [1.07, 0],
      [1.07, 0.05],
      [0, 0.05],
    ],
    slate,
  );
  return b.geometry();
}

// A separate cap lets us open up the bridge in plan view.
export function overhead() {
  const b = new HullBuilder();
  b.box(0, 0, 4.15, 10, 13, 0.4, black);
  b.box(0, -5.95, 2.52, 9.5, 0.18, 2.91, slate);
  b.box(0, -5.83, 2.21, 7, 0.08, 1.35, black);
  for (const s of [-1, 1]) {
    b.box(s * 2.7, 0.1, 3.88, 0.9, 12, 0.21, slate);
    b.box(s * 2.7, 0.1, 3.73, 0.5, 12, 0.11, navy);
    b.box(s * 2.7, 0.1, 3.65, 0.16, 12, 0.05, ice, 0.7);
    b.box(s * 3.54, -5.72, 2.31, 0.11, 0.08, 2.31, ice, 1.1);
    for (let i = 0; i < 12; i++) {
      const p = i - 5.5;
      b.box(s * 1.1, p, 3.92, 2.12, 0.91, 0.16, navy);
      b.box(s * 1.82, p, 3.82, 0.33, 0.2, 0.05, steel);
      b.box(s * 1.82, p, 3.784, 0.19, 0.04, 0.03, gold, 0.85);
      b.box(s * 3.87, p, 3.88, 1.1, 0.12, 0.43, steel);
      b.box(
        s * (0.19 + i * 0.27),
        -5.77,
        2.21,
        0.2,
        0.05,
        i % 3 === 0 ? 0.73 : 0.45,
        i % 3 === 0 ? 0x166088 : 0x13304c,
        0.7,
      );
    }
  }
  return b.geometry();
}

function furniture(st: Station) {
  const b = new HullBuilder(),
    captain = st.code === 'CO';
  b.lathe(
    0,
    -0.29,
    0,
    [
      [0.39, 0.02],
      [0.32, 0.1],
      [0.12, 0.15],
      [0.12, 0.53],
    ],
    black,
  );
  b.box(0, -0.29, 0.55, 0.69, 0.66, 0.17, slate);
  b.box(0, -0.29, 0.65, 0.59, 0.63, 0.1, 0x101c27);
  const cushion = (y: number, w: number, z: number, h: number): [number, number, number][] => [
    [-w + 0.065, y, z - h],
    [w - 0.065, y, z - h],
    [w, y, z - h + 0.07],
    [w, y, z + h - 0.07],
    [w - 0.065, y, z + h],
    [-w + 0.065, y, z + h],
    [-w, y, z + h - 0.07],
    [-w, y, z - h + 0.07],
  ];
  b.loft([cushion(-0.48, 0.29, 1.06, 0.39), cushion(-0.56, 0.34, 1.06, 0.42), cushion(-0.67, 0.31, 1.08, 0.4)], navy);
  b.loft([cushion(-0.67, 0.245, 1.13, 0.27), cushion(-0.72, 0.208, 1.13, 0.23)], steel, slate);
  for (let i = 0; i < 4; i++) b.box(0, -0.728, 1.03 - i * 0.034, 0.29, 0.02, 0.018, black);
  b.box(0, -0.728, 1.22, 0.31, 0.025, 0.036, st.color, 1.1);
  b.box(0, -0.728, 1.16, 0.19, 0.025, 0.014, steel);
  b.loft(
    [cushion(-0.47, 0.19, 1.52, 0.11), cushion(-0.54, 0.236, 1.53, 0.126), cushion(-0.65, 0.207, 1.53, 0.1)],
    slate,
    navy,
  );
  for (const s of [-1, 1]) {
    b.box(s * 0.36, -0.23, 0.73, 0.11, 0.5, 0.31, slate);
    b.box(s * 0.36, -0.23, 0.92, 0.13, 0.53, 0.065, black);
    b.box(s * 0.36, -0.08, 0.96, 0.095, 0.15, 0.02, st.color, 1.12);
  }
  if (!captain) {
    b.box(0, 0.38, 0.43, 1.43, 0.57, 0.84, 0x243448);
    b.box(0, 0.38, 0.11, 1.47, 0.62, 0.08, st.color, 0.87);
    b.box(0, 0.38, 0.87, 1.56, 0.72, 0.12, black);
    b.box(0, 0.62, 1.19, 1.52, 0.1, 0.76, black);
    b.box(0, 0.685, 1.23, 1.37, 0.06, 0.44, slate);
    for (const s of [-1, 1]) {
      b.box(s * 0.74, 0.61, 1.26, 0.045, 0.16, 0.76, steel);
      b.box(s * 0.48, 0.2, 0.96, 0.43, 0.27, 0.055, 0x102438);
      for (let j = 0; j < 5; j++) {
        b.box(s * 0.48, 0.11 + 0.045 * j, 0.994, 0.35, 0.006, 0.008, steel);
        b.box(s * (0.31 + 0.024 * j), 0.11 + 0.045 * j, 0.999, 0.072 + 0.048 * j, 0.011, 0.008, st.color, 0.88);
        b.box(s * 0.62, 0.11 + 0.045 * j, 0.999, 0.042, 0.026, 0.008, j === 0 ? gold : st.color, 1);
      }
      b.box(s * 0.56, 0.07, 0.37, 0.09, 0.04, 0.25, ice, 0.72);
    }
    for (let i = 0; i < 7; i++)
      for (let j = 0; j < 3; j++)
        b.box((i - 3) * 0.06, 0.1 + 0.08 * j, 0.956, 0.047, 0.05, 0.023, i === 4 ? gold : silver, 0.52);
  }
  return b.geometry();
}

export function bridgeModel(wake: () => void) {
  const root = new Group(),
    material = cabinMaterial(),
    atlas = display(2048, 1024),
    projection = screen(wake);
  // A transparent projection at the front of the command well. The
  // ship pip uses the current heading, even when scrubbing a preview.
  const table = new Group();
  table.position.set(0, 4.87, 1.46);
  const surface = new MeshBasicMaterial({
    color: 0x0876b8,
    transparent: true,
    opacity: 0.37,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const globe = new Mesh(new SphereGeometry(0.53, 36, 22), surface);
  const lines = new MeshBasicMaterial({
    color: 0x3ceafa,
    transparent: true,
    opacity: 0.47,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const tracks = new MeshBasicMaterial({ color: 0x68edff, transparent: true, opacity: 0.86, depthWrite: false });
  table.add(globe);
  for (let i = 0; i < 8; i++) {
    const hoop = new Mesh(new TorusGeometry(0.536, 0.004, 4, 48), lines);
    hoop.rotation.set(Math.PI / 2, 0, (i * Math.PI) / 8);
    table.add(hoop);
  }
  for (let j = -4; j <= 4; j++) {
    const hoop = new Mesh(new TorusGeometry(Math.sqrt(0.536 ** 2 - (j * 0.11) ** 2), 0.004, 4, 48), lines);
    hoop.position.z = j * 0.11;
    table.add(hoop);
  }
  const track = new Mesh(new TorusGeometry(0.91, 0.009, 5, 80), tracks);
  track.rotation.x = 0.39;
  track.rotation.y = 0.27;
  const beacon = new MeshBasicMaterial({ color: 0xffae51 });
  const pip = new Mesh(new SphereGeometry(0.062, 14, 10), beacon);
  track.add(pip);
  table.add(track);
  root.add(table);
  const ceiling = new Mesh(overhead(), material);
  root.add(new Mesh(bridgeShell(), material), projection.mesh, ceiling);
  const panels = new MeshBasicMaterial({ map: atlas.map });
  const consoles = stations.map((station, i) => {
    const island = new Mesh(furniture(station), material);
    island.position.set(station.x, station.y, i === 0 ? 0.34 : 0.04);
    island.rotation.z = station.angle;
    const geometry = new PlaneGeometry(1.38, 0.68);
    const tex = geometry.attributes.uv;
    for (let n = 0; n < tex.count; n++)
      tex.setXY(n, ((i % 4) + tex.getX(n)) / 4, (3 - Math.floor(i / 4) + tex.getY(n)) / 4);
    const displayMesh = new Mesh(geometry, panels);
    displayMesh.rotation.x = Math.PI / 2;
    displayMesh.position.set(0, 0.56, 1.215);
    if (i === 0) {
      displayMesh.position.set(0.49, -0.02, 1);
      displayMesh.rotation.x = 0.45;
      displayMesh.scale.setScalar(0.32);
    }
    island.add(displayMesh);
    root.add(island);
    return island;
  });
  let key = '',
    last = 0;
  return {
    root,
    consoles,
    ceiling,
    refresh(t: Instruments) {
      const value = JSON.stringify(t);
      if (key === value) return false;
      if (performance.now() - last < 120 && key) return true;
      key = value;
      last = performance.now();
      stations.forEach((s, i) => instrumentPanel(atlas.ctx, s, i, t));
      atlas.map.needsUpdate = true;
      pip.position.set(Math.cos(t.bearing) * 0.91, Math.sin(t.bearing) * 0.91, 0);
      projection.paint(t);
      return false;
    },
    dispose() {
      projection.dispose();
      projection.map.dispose();
      atlas.map.dispose();
      surface.dispose();
      lines.dispose();
      tracks.dispose();
      beacon.dispose();
      panels.dispose();
      material.dispose();
      projection.mesh.material.dispose();
      root.traverse((o) => {
        if (o instanceof Mesh) o.geometry.dispose();
      });
    },
  };
}
