import { AdditiveBlending, Mesh, ShaderMaterial, SphereGeometry, Vector3, type Group, type Material } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { HullBuilder, bronze, steel, navy, ice, red, gold } from './aurora/mesh';
import { driveCount, type FieldTest } from './capitals';

// The jump hardware is installed in four bands on the uncut rock. Each
// housing has its own bank, a central generator and eight emitter heads.
function housing() {
  const b = new HullBuilder();
  b.lathe(
    0,
    0,
    0,
    [
      [9, -9],
      [9, 1],
      [7, 4],
      [0, 4],
    ],
    navy,
    0,
    'z',
    8,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [7.5, 2],
      [8, 3],
      [7, 4],
      [5, 4],
    ],
    steel,
    0,
    'z',
    8,
  );
  b.lathe(
    0,
    0,
    0,
    [
      [5.6, 4],
      [5, 5],
      [0, 5],
    ],
    bronze,
    0,
    'z',
    8,
  );
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    b.box(6.6 * Math.cos(a), 6.6 * Math.sin(a), 4.3, 1.34, 1.34, 1.1, i % 2 ? gold : ice, 1.27);
  }
  return b.geometry();
}
function lens(color: number, emission: number) {
  const b = new HullBuilder();
  b.lathe(
    0,
    0,
    0,
    [
      [4.3, 5],
      [3.6, 6.4],
      [2, 7],
      [0, 7],
    ],
    color,
    emission,
  );
  return b.geometry();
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
