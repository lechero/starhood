import { AdditiveBlending, Mesh, ShaderMaterial, SphereGeometry, Vector3, type Group, type Material } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { TAU } from '../lib/astro/constants';
import { bronze, steel, navy, ice, red, gold, slate } from './aurora/mesh';
import { StationKit } from './station-kit';
import { driveCount, type FieldTest } from './capitals';

const glass = 0x18304c;

// The jump hardware is installed in four bands on the uncut rock. Each
// bank is a buttressed drum with a lit control gallery, eight emitter
// horns and a generator dome. Local +Z points away from the rock.
const horn = 6.75;
function housing() {
  const k = new StationKit();
  k.lathe(
    [0, 0, 0],
    'z',
    [
      [9.6, -9, navy],
      [9.6, -0.8],
      [9, 0.4, steel],
      [8.5, 0.8],
      [8.3, 1, glass, -1],
      [8, 2.7, steel, 0],
      [8.4, 3, navy],
      [8.4, 3.5],
      [7.8, 4],
      [5.7, 4, bronze],
      [5.5, 4.6],
      [5, 5],
      [0, 5],
    ],
    navy,
    { cells: { u: 0.24, v: 0.2 }, steps: 32 },
  );
  for (let i = 0; i < 8; i++) {
    const a = (TAU * i) / 8;
    k.lathe(
      [horn * Math.cos(a), horn * Math.sin(a), 4],
      'z',
      [
        [1, 0, steel],
        [1, 0.45],
        [0.72, 0.8, navy],
        [0.72, 1.25],
        [0.92, 1.6, i % 2 ? gold : ice, 1.27],
        [0.92, 1.76, steel, 0],
        [0.62, 1.76],
      ],
      steel,
      { steps: 8 },
    );
    // A buttress between each pair of horns.
    k.lathe(
      [0, 0, 0],
      'z',
      [
        [9.4, -3],
        [10.4, -3],
        [10.4, -0.2],
        [8.9, 2.9],
        [8.2, 2.9],
      ],
      i % 2 ? slate : steel,
      { start: a + TAU / 16 - 0.09, sweep: 0.18, steps: 2, closed: true, caps: true },
    );
  }
  return k.geometry();
}
// The parts that change with the field test: the dome, the eight horn
// cores and the feeds between them.
function lens(color: number, emission: number) {
  const k = new StationKit();
  const lit = { glow: emission, crease: 4 };
  k.lathe(
    [0, 0, 0],
    'z',
    [
      [4.5, 5],
      [4.5, 5.35],
      [4.05, 6.15],
      [3.05, 6.85],
      [1.6, 7.25],
      [0, 7.4],
    ],
    color,
    { ...lit, steps: 24 },
  );
  for (let i = 0; i < 8; i++) {
    const c = Math.cos((TAU * i) / 8),
      s = Math.sin((TAU * i) / 8);
    k.lathe(
      [horn * c, horn * s, 4],
      'z',
      [
        [0.6, 1.7],
        [0.38, 1.9],
        [0, 1.97],
      ],
      color,
      { ...lit, steps: 8 },
    );
    k.tube([4.6 * c, 4.6 * s, 4.12], [5.9 * c, 5.9 * s, 4.12], 0.12, color, { glow: emission, sides: 4 });
  }
  return k.geometry();
}
export function jumpArray(root: Group, sites: Vec3[], skin: Material) {
  const dormant = lens(0x398ec7, 0.4),
    live = lens(ice, 3),
    isolated = lens(red, 2.4);
  const base = housing(),
    axis = new Vector3(0, 0, 1);
  const heads = sites.map((site, i) => {
    const socket = new Mesh(base, skin);
    socket.name = 'Jump bank ' + String(i + 1).padStart(2, '0');
    socket.position.set(...site);
    socket.quaternion.setFromUnitVectors(axis, socket.position.clone().normalize());
    const head = new Mesh(dormant, skin);
    socket.add(head);
    root.add(socket);
    return { socket, head };
  });
  // A grazing-angle veil leaves the actual surface visible through it.
  const material = new ShaderMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    uniforms: { clock: { value: 0 } },
    vertexShader: `
    varying vec3 local,eye,N;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      local=position;N=normalMatrix*normal;eye=-v.xyz;
      gl_Position=projectionMatrix*v;
    }
   `,
    fragmentShader: `
    varying vec3 local,eye,N;
    uniform float clock;
    void main(){
      float rim=1.-clamp(dot(normalize(N),normalize(eye)),0.,1.);
      float band=local.z+.045*sin(10.*local.y-clock)+.04*sin(8.*local.x+clock*.7);
      float wave=pow(.5+.5*cos(band*21.+clock*2.),9.);
      float line=pow(.5+.5*cos(local.z*98.-clock*4.),26.);
      float edge=pow(rim,2.2);
      vec3 color=mix(vec3(.09,.43,.98),vec3(.46,.96,1.),wave+.27*edge);
      float light=.06+edge*.94+.12*line+wave*(.17+.59*edge);
      gl_FragColor=vec4(color,light);
      #include <colorspace_fragment>
    }
   `,
  });
  const shell = new Mesh(new SphereGeometry(1, 96, 64), material);
  shell.scale.set(247, 220, 192);
  shell.name = 'Jump field';
  shell.visible = false;
  root.add(shell);
  return {
    update(cut: boolean, test: FieldTest, dt: number, reduced: boolean) {
      let linked = 0;
      for (const [i, { socket, head }] of heads.entries()) {
        socket.visible = !cut || socket.position.z < 0;
        head.geometry = test === 'idle' ? dormant : i === 0 && test === 'isolated' ? isolated : live;
        if (head.geometry === live) linked++;
      }
      shell.visible = linked === driveCount;
      if (!shell.visible || reduced) {
        material.uniforms.clock.value = 0;
        return false;
      }
      material.uniforms.clock.value += dt;
      return true;
    },
    dispose() {
      // The scene traversal only visits the lenses mounted at disposal.
      const mounted = new Set(heads.map(({ head }) => head.geometry));
      for (const part of [dormant, live, isolated]) if (!mounted.has(part)) part.dispose();
    },
  };
}
