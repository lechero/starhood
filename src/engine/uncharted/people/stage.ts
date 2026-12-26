import {
  BackSide,
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NeutralToneMapping,
  PCFSoftShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  WebGLRenderer,
  type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Baked } from '../../life/bake';
import type { V3 } from '../../life/clay';
import { SUNK, type Bust, type Finish } from './bust';
import type { Prop, PropFinish } from './kit';
import type { Backdrop, Look } from './look';

// The room a portrait is taken in: one plain wall for each port, in its
// light, a key lamp from the left with a shadow, and a lamp from behind in
// the colour of the port. Nothing here is in the game: `scripts/uncharted-people.ts`
// takes the pictures, and the page shows the files.

type Wall = { high: number; low: number; glow: number; key: number; rim: number; panels?: true; split?: true };
export const walls: Record<Backdrop, Wall> = {
  highport: { high: 0x1d5391, low: 0x0a1d3a, glow: 0x5fa4e6, key: 0xfff6ea, rim: 0x8cc4ff },
  shackleton: { high: 0x4d5260, low: 0x14161d, glow: 0xa2aabb, key: 0xfbfbff, rim: 0xd9c4ff },
  'phobos-yard': { high: 0x7c3521, low: 0x230e0a, glow: 0xd87644, key: 0xffe9d2, rim: 0xffa56a },
  occator: { high: 0x1f4c52, low: 0x0a181c, glow: 0x52bcb4, key: 0xf2fbff, rim: 0x8be4ff },
  ishtar: { high: 0xb98a3a, low: 0x5a3a16, glow: 0xffe2a0, key: 0xfff4dc, rim: 0xffe0a0 },
  // The line between day and night runs through the room.
  terminator: { high: 0xe0862c, low: 0x0d0b12, glow: 0xffd27a, key: 0xfff0e0, rim: 0xffa24a, split: true },
  rheasilvia: { high: 0x6e6a42, low: 0x26240f, glow: 0xb8b070, key: 0xfff6e4, rim: 0xe6d49a },
  'psyche-deep': { high: 0xaab6c8, low: 0x56627a, glow: 0xe8f0ff, key: 0xffffff, rim: 0xd0e0ff },
  'pallas-freehold': { high: 0x6a2430, low: 0x1c080c, glow: 0xb0484e, key: 0xfff2e8, rim: 0xff9a9a },
  exchange: { high: 0x40405a, low: 0x15151f, glow: 0x8686a8, key: 0xfff8ee, rim: 0xc0c0e0 },
  shipping: { high: 0x1f4b62, low: 0x0c1c26, glow: 0x55a0c0, key: 0xfff8ee, rim: 0x9fd8ff },
  ship: { high: 0x2c313b, low: 0x0c0e12, glow: 0xb98242, key: 0xffe8c8, rim: 0x8be4ff, panels: true },
};

export type View = { aim: V3; tall: number; from?: number; above?: number };
export const views = {
  /** The large picture: from the middle of the chest to over the hair. */
  bust: { aim: [0, -0.118, 0], tall: 0.52 },
  /** The small round one: the head and the collar. */
  face: { aim: [0, -0.04, 0], tall: 0.325 },
} satisfies Record<string, View>;

const materials: Record<Finish | PropFinish, () => MeshPhysicalMaterial> = {
  skin: () => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.58, specularIntensity: 0.4, sheen: 0.3, sheenRoughness: 0.55, sheenColor: new Color(0.9, 0.55, 0.45) }),
  hair: () => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, specularIntensity: 0.55 }),
  cloth: () => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.97, sheen: 0.22, sheenRoughness: 0.85, sheenColor: new Color(0.6, 0.6, 0.6) }),
  knit: () => new MeshPhysicalMaterial({ vertexColors: true, roughness: 1, sheen: 0.7, sheenRoughness: 0.9, sheenColor: new Color(0.7, 0.7, 0.7) }),
  leather: () => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.64, specularIntensity: 0.45 }),
  plastic: () => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42 }),
  rubber: () => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.82 }),
  metal: () => new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.9 }),
  glass: () => new MeshPhysicalMaterial({ roughness: 0.06, transparent: true, side: DoubleSide, depthWrite: false }),
  glow: () => new MeshPhysicalMaterial({ roughness: 0.3 }),
};

/** Light from all sides, painted into a small room that is never seen itself. */
function softboxes(renderer: WebGLRenderer) {
  const room = new Scene();
  room.add(
    new Mesh(
      new SphereGeometry(20, 32, 20),
      new ShaderMaterial({
        side: BackSide,
        vertexShader: 'varying vec3 p; void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 p; void main(){
          vec3 low=vec3(.06,.055,.05),mid=vec3(.13,.14,.16),high=vec3(.34,.38,.44);
          vec3 c=mix(low,mid,smoothstep(-.5,.1,p.y)); c=mix(c,high,smoothstep(.1,1.,p.y));
          gl_FragColor=vec4(c,1.);}`,
      }),
    ),
  );
  const lamp = (at: V3, w: number, h: number, color: number, power: number) => {
    const box = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }));
    box.position.set(...at);
    box.lookAt(0, 0, 0);
    room.add(box);
  };
  lamp([-7, 6, 8], 5, 7, 0xfff1df, 8);
  lamp([9, 2, 5], 3, 9, 0xcfe2ff, 3);
  lamp([5, 5, -9], 4, 8, 0xbfd8ff, 6);
  lamp([-8, 1, -8], 2, 8, 0xffe2c4, 3.5);
  const pmrem = new PMREMGenerator(renderer),
    around = pmrem.fromScene(room, 0.02);
  pmrem.dispose();
  room.traverse((o) => {
    if (o instanceof Mesh) {
      o.geometry.dispose();
      (o.material as Material).dispose();
    }
  });
  return around;
}

const wallShader = `uniform vec3 high,low,glow; uniform float panels,split,wide; varying vec2 q;
void main(){
  vec3 c=mix(low,high,smoothstep(-.05,1.05,q.y));
  vec2 d=(q-vec2(.5,.6))*vec2(wide,1.);
  c=mix(c,glow,.6*exp(-dot(d,d)*5.5));
  if(split>.5){
    // Night on one side and day on the other, with a bright edge between them.
    float s=(q.x-.5)*wide+(q.y-.55)*.3;
    c=mix(low,high,smoothstep(-.02,.02,s));
    c=mix(c,glow,.8*exp(-pow(max(s,0.)*9.,2.))*step(0.,s));
  }
  if(panels>.5){
    // A bulkhead: seams, a lamp along the top and a row of rivets.
    float seam=min(abs(q.y-.81),min(abs(q.x-.16),abs(q.x-.9)));
    c*=1.-.45*smoothstep(.006,.001,seam);
    c+=vec3(1.,.72,.4)*.2*exp(-pow((q.y-.93)*24.,2.))*smoothstep(.2,.3,q.x)*smoothstep(.86,.76,q.x);
    vec2 r=vec2(fract(q.x*14.)-.5,(q.y-.775)*14./wide); c*=1.-.3*smoothstep(.09,.05,length(r));
  }
  c*=1.-.5*smoothstep(.35,1.,length((q-.5)*vec2(wide,1.))*1.25);
  c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`;

const hexOf = (hex: number) => new Color(hex);

function meshOf(baked: Baked, finish: Finish) {
  const g = new BufferGeometry(),
    count = baked.position.length / 3,
    color = new Float32Array(count * 3);
  // The shade the body throws on itself is baked into its colour.
  for (let i = 0; i < count; i++) {
    const open = (finish === 'skin' ? 0.52 : 0.4) + (finish === 'skin' ? 0.48 : 0.6) * baked.feel[i * 3];
    for (let a = 0; a < 3; a++) color[i * 3 + a] = baked.color[i * 3 + a] * open;
  }
  g.setAttribute('position', new BufferAttribute(baked.position, 3));
  g.setAttribute('normal', new BufferAttribute(baked.normal, 3));
  g.setAttribute('color', new BufferAttribute(color, 3));
  g.setIndex(new BufferAttribute(baked.index, 1));
  const mesh = new Mesh(g, materials[finish]());
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

const v3 = (p: V3) => new Vector3(p[0], p[1], p[2]);
const UP = new Vector3(0, 1, 0),
  OUT = new Vector3(0, 0, 1);

function propOf(p: Prop) {
  const material = materials[p.finish]();
  material.vertexColors = false;
  material.color = hexOf(p.paint);
  if (p.finish === 'glass') material.opacity = 1 - (p.clear ?? 0.7);
  if (p.finish === 'glow') {
    material.emissive = hexOf(p.paint);
    material.emissiveIntensity = 2.2;
  }
  let g: BufferGeometry;
  const mesh = new Mesh(undefined, material);
  if (p.kind === 'tube') {
    const curve = new CatmullRomCurve3(p.path.map(v3), p.closed, 'catmullrom', 0.5);
    g = new TubeGeometry(curve, Math.max(24, p.path.length * 10), p.r, 10, p.closed);
  } else if (p.kind === 'rod') {
    const a = v3(p.from),
      b = v3(p.to);
    g = new CylinderGeometry(p.r2 ?? p.r, p.r, a.distanceTo(b), 20);
    mesh.position.copy(a).add(b).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(UP, b.sub(a).normalize());
  } else if (p.kind === 'ball') {
    g = new SphereGeometry(1, 28, 20);
    mesh.position.copy(v3(p.at));
    mesh.scale.set(...p.radii);
    if (p.turn) mesh.rotation.set(...p.turn);
  } else if (p.kind === 'box') {
    g = new RoundedBoxGeometry(p.half[0] * 2, p.half[1] * 2, p.half[2] * 2, 3, Math.min(p.round ?? 0.002, ...p.half));
    mesh.position.copy(v3(p.at));
    if (p.turn) mesh.rotation.set(...p.turn);
  } else if (p.kind === 'ring') {
    g = new TorusGeometry(p.R, p.r, 12, 56);
    mesh.position.copy(v3(p.at));
    mesh.quaternion.setFromUnitVectors(OUT, v3(p.axis).normalize());
    mesh.scale.set(1, p.squash ?? 1, 1);
  } else if (p.kind === 'disc') {
    g = new CircleGeometry(p.r, 36);
    mesh.position.copy(v3(p.at));
    mesh.quaternion.setFromUnitVectors(OUT, v3(p.axis).normalize());
    mesh.scale.set(1, p.squash ?? 1, 1);
    material.side = DoubleSide;
  } else {
    // A shade over the eyes: a band of a cone round the front of the head, lower at its outer edge.
    const n = 40,
      at: number[] = [],
      index: number[] = [],
      drop = (p.r1 - p.r0) * Math.tan(p.tilt);
    for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * p.arc,
        [sin, cos] = [Math.sin(a), Math.cos(a)],
        // It is deepest at the front and runs out to nothing at its ends.
        far = p.r0 + (p.r1 - p.r0) * Math.cos((a / p.arc) * Math.PI) ** 0.6;
      at.push(p.wide * p.r0 * sin, 0, p.r0 * cos, p.wide * far * sin, (-drop * (far - p.r0)) / (p.r1 - p.r0), far * cos);
      if (i < n) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(at, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    mesh.position.copy(v3(p.at));
    material.side = DoubleSide;
  }
  mesh.geometry = g;
  mesh.castShadow = p.finish !== 'glass';
  mesh.receiveShadow = true;
  return mesh;
}

/** One eye: a ball with its iris toward `gaze`, a place in the space of the head. */
function eyeOf(at: V3, r: number, iris: number, gaze: Vector3) {
  const g = new SphereGeometry(r, 48, 72),
    turn = new Quaternion().setFromUnitVectors(UP, gaze),
    position = g.getAttribute('position'),
    color = new Float32Array(position.count * 3),
    paint = hexOf(iris),
    v = new Vector3();
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i).normalize();
    const angle = Math.acos(Math.min(1, v.y)),
      // Where the lid lies over it, the ball is in its shade.
      lid = 1 - 0.55 * Math.min(1, Math.max(0, (v.applyQuaternion(turn).y - 0.05) / 0.5));
    // The white is not white: it is a ball in a socket, and darker toward its corners.
    const far = 1 - 0.4 * Math.min(1, Math.max(0, (angle - 0.6) / 0.6));
    let c: [number, number, number] = [0.66 * far, 0.64 * far, 0.62 * far];
    if (angle < 0.21) c = [0.012, 0.01, 0.01];
    else if (angle < 0.6) {
      const t = (angle - 0.21) / 0.39,
        ring = t > 0.82 ? 0.4 : 0.7 + 0.55 * t;
      c = [paint.r * ring, paint.g * ring, paint.b * ring];
    } else if (angle < 0.64) c = [0.26, 0.24, 0.23];
    color.set([c[0] * lid, c[1] * lid, c[2] * lid], i * 3);
  }
  g.setAttribute('color', new BufferAttribute(color, 3));
  const mesh = new Mesh(g, new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, specularIntensity: 0.9 }));
  mesh.position.set(...at);
  mesh.quaternion.copy(turn);
  mesh.receiveShadow = true;
  return mesh;
}

export function studio(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const scene = new Scene(),
    around = softboxes(renderer);
  scene.environment = around.texture;
  scene.environmentIntensity = 0.62;
  const key = new DirectionalLight(0xffffff, 3.3),
    rim = new DirectionalLight(0xffffff, 3.8),
    kick = new DirectionalLight(0xffffff, 0.8);
  key.position.set(-1.5, 2.1, 2.7);
  key.target.position.set(0, -0.1, 0);
  rim.position.set(1.6, 0.9, -1.9);
  rim.target.position.set(0, -0.05, 0);
  kick.position.set(-1.9, 0.2, -1.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 5;
  key.shadow.bias = -0.001;
  key.shadow.normalBias = 0.007;
  Object.assign(key.shadow.camera, { left: -0.5, right: 0.5, top: 0.5, bottom: -0.5, near: 2.4, far: 5 });
  key.shadow.camera.updateProjectionMatrix();
  scene.add(key, key.target, rim, rim.target, kick);

  const wall = new Mesh(
    new PlaneGeometry(2, 2),
    new ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: { high: { value: new Color() }, low: { value: new Color() }, glow: { value: new Color() }, panels: { value: 0 }, split: { value: 0 }, wide: { value: 1 } },
      vertexShader: 'varying vec2 q; void main(){q=uv;gl_Position=vec4(position.xy,1.,1.);}',
      fragmentShader: wallShader,
    }),
  );
  wall.frustumCulled = false;
  wall.renderOrder = -1;
  scene.add(wall);
  const camera = new PerspectiveCamera(12, 1, 0.5, 8);

  /** Puts one person in the room. */
  function seat(bust: Bust, baked: readonly Baked[], look: Look) {
    const root = new Group(),
      top = new Group(),
      [px, py, pz] = bust.pivot,
      m = bust.turn;
    // Everything of the clay is in the space of the head, and this takes it to the body.
    top.matrixAutoUpdate = false;
    top.matrix.set(
      m[0], m[1], m[2], px - (m[0] * px + m[1] * py + m[2] * pz),
      m[3], m[4], m[5], py - SUNK - (m[3] * px + m[4] * py + m[5] * pz),
      m[6], m[7], m[8], pz - (m[6] * px + m[7] * py + m[8] * pz),
      0, 0, 0, 1,
    );
    root.rotation.y = look.turn ?? 0;
    root.add(top);
    for (const part of baked) top.add(meshOf(part, bust.finish[bust.body.layers[part.layer].name] ?? 'cloth'));
    for (const prop of bust.props) (prop.on === 'head' ? top : root).add(propOf(prop));
    scene.add(root);
    root.updateMatrixWorld(true);
    const s = bust.shape,
      eyes: Mesh[] = [];
    // A dark line along the edge of each upper lid.
    for (const side of [1, -1]) {
      const path: V3[] = [];
      for (let t = -0.96; t <= 0.97; t += 0.16) {
        const [x, y, z] = s.lidEdge(t, 0.0002);
        path.push([side * x, y - 0.0004, z]);
      }
      top.add(propOf({ on: 'head', kind: 'tube', path, r: 0.00062, paint: 0x241a15, finish: 'rubber' }));
    }
    return {
      root,
      /** Turns the eyes to whoever looks from there. */
      look(from: Vector3) {
        for (const eye of eyes.splice(0)) {
          top.remove(eye);
          eye.geometry.dispose();
          (eye.material as Material).dispose();
        }
        const toHead = new Matrix4().copy(top.matrixWorld).invert(),
          seen = from.clone().applyMatrix4(toHead),
          lamp = key.position.clone().normalize().transformDirection(toHead);
        for (const side of [1, -1]) {
          const at: V3 = [side * s.eye[0], s.eye[1], s.eye[2]],
            gaze = seen.clone().sub(v3(at)).normalize();
          // Eyes do not turn further than this in a head.
          if (gaze.angleTo(OUT) > 0.5) gaze.copy(OUT).lerp(gaze, 0.5 / gaze.angleTo(OUT)).normalize();
          const eye = eyeOf(at, s.ball, look.eyes, gaze);
          // A spark in each eye, on the side of the key lamp.
          const spark = new Mesh(new SphereGeometry(0.00085, 10, 8), new MeshBasicMaterial({ color: 0xffffff }));
          spark.position.copy(gaze.clone().multiplyScalar(0.93).add(lamp.clone().multiplyScalar(0.33)).normalize().multiplyScalar(s.ball)).add(v3(at));
          eyes.push(eye, spark);
          top.add(eye, spark);
        }
        root.updateMatrixWorld(true);
      },
      dispose() {
        scene.remove(root);
        root.traverse((o) => {
          if (o instanceof Mesh) {
            o.geometry.dispose();
            (o.material as Material).dispose();
          }
        });
      },
    };
  }

  /** Takes one picture, `wide` by `high` pixels, of whoever is seated. */
  function shoot(who: ReturnType<typeof seat>, look: Look, view: View, wide: number, high: number) {
    const set = walls[look.backdrop],
      u = wall.material.uniforms,
      far = 2.6,
      from = view.from ?? 0,
      above = view.above ?? 0.035;
    u.high.value.set(set.high);
    u.low.value.set(set.low);
    u.glow.value.set(set.glow);
    u.panels.value = set.panels ? 1 : 0;
    u.split.value = set.split ? 1 : 0;
    u.wide.value = wide / high;
    key.color.set(set.key);
    rim.color.set(set.rim);
    kick.color.set(set.rim);
    renderer.setPixelRatio(1);
    renderer.setSize(wide, high, false);
    camera.fov = (2 * Math.atan(view.tall / 2 / far) * 180) / Math.PI;
    camera.aspect = wide / high;
    camera.position.set(view.aim[0] + far * Math.sin(from) * Math.cos(above), view.aim[1] + far * Math.sin(above), view.aim[2] + far * Math.cos(from) * Math.cos(above));
    camera.lookAt(...view.aim);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    who.look(camera.position);
    renderer.render(scene, camera);
    return canvas;
  }

  return {
    seat,
    shoot,
    dispose() {
      around.dispose();
      wall.geometry.dispose();
      wall.material.dispose();
      renderer.dispose();
    },
  };
}
