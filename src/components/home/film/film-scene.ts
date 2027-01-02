import {
  AddEquation,
  Camera,
  CustomBlending,
  DataTexture,
  DepthTexture,
  DoubleSide,
  Euler,
  GLSL3,
  Group,
  HalfFloatType,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Matrix3,
  Matrix4,
  Mesh,
  NearestFilter,
  NoBlending,
  NoColorSpace,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Quaternion,
  RGBAFormat,
  RawShaderMaterial,
  RepeatWrapping,
  Scene,
  SphereGeometry,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type BufferGeometry,
  type IUniform,
  type Object3D,
} from 'three';

import { nextTurn } from '~/engine/turns';
import { shapeOf } from '../plain-shape';
import { assemble } from '../windfall/deck';
import { BELLS, POINTS } from '../windfall/points';
import { beamsOf, etcher, plan, SHEET, worldsAt } from './etch';
import {
  BELT_VERTEX,
  CLOUD_FRAGMENT,
  CRATER_FRAGMENT,
  DUST_VERTEX,
  INK_FRAGMENT,
  LIGHT_FRAGMENT,
  LIGHT_VERTEX,
  ORBIT_FRAGMENT,
  SKY_FRAGMENT,
  SKY_VERTEX,
  STAR_FRAGMENT,
  STAR_VERTEX,
  STEEL_FRAGMENT,
  STEEL_VERTEX,
  WORLD_FRAGMENT,
} from './film-shaders';
import {
  backToFront,
  BERTH,
  beside,
  CLAIM,
  filmAt,
  LAST,
  MOONRISE,
  moonrise,
  opening,
  PHOBOS,
  PLACES,
  PORT,
  RING,
  smooth,
  standing,
  WORLDS,
  type V3,
  type World,
} from './flight-plan';
import { homecoming, RIM, type Homecoming, type Stage } from './homecoming';
import { SAW } from './prospect';
import { stageProspect } from './prospect-scene';
import { dice } from './rock-shapes';
import type { Picture } from '~/engine/picture';
import type { Stores } from './stores';

const CYAN = [0.5, 0.86, 1],
  WHITE = [0.92, 0.98, 1],
  RED = [1, 0.24, 0.2],
  GREEN = [0.27, 1, 0.75],
  WARM = [1, 0.74, 0.5];
/** When the Earth comes up under the badge. */
const RISES = 16;
/** How fast the Earth turns in the last picture, in radians a second: once round in three and a half minutes, and to the east. */
const TURNS = 0.03;
const POLE = new Vector3(0, 1, 0);
/** What the sun does to white paint, by day and when it has only just come up. */
const DAY = new Vector3(1.04, 1.02, 0.98),
  DAWN = new Vector3(1.5, 0.96, 0.78);
const FAR = 60_000,
  NEAR = 0.3,
  ROOM = 150;

const raw = (
  vertexShader: string,
  fragmentShader: string,
  uniforms: Record<string, IUniform>,
  defines: Record<string, unknown> = {},
) =>
  new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: `precision highp float;\nin vec3 position;\n${vertexShader}`,
    fragmentShader,
    uniforms,
    defines,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
  });
/** Laid over what is there: `over` hides it by its alpha, `added` only adds light. */
function blend(material: RawShaderMaterial, how: 'over' | 'added') {
  material.transparent = true;
  material.blending = CustomBlending;
  material.blendEquation = AddEquation;
  material.blendSrc = OneFactor;
  material.blendDst = how === 'over' ? OneMinusSrcAlphaFactor : OneFactor;
  material.side = DoubleSide;
  return material;
}

/** Many small quads in one call. */
function swarm(count: number, parts: Record<string, number>) {
  const shape = new InstancedBufferGeometry(),
    quad = new PlaneGeometry(2, 2);
  shape.setAttribute('position', quad.getAttribute('position'));
  shape.setIndex(quad.getIndex());
  const data = {} as Record<string, InstancedBufferAttribute>;
  for (const [name, size] of Object.entries(parts)) {
    data[name] = new InstancedBufferAttribute(new Float32Array(count * size), size);
    shape.setAttribute(name, data[name]);
  }
  shape.instanceCount = count;
  return { shape, data };
}

export interface FilmOptions {
  /** A small or slow machine gets fewer rocks and a plainer hull. */
  light: boolean;
  stores: Stores;
  /** Nobody waits for the film any more. */
  stopped?: () => boolean;
  onLost?: () => void;
}

/** The film was given up before it was ready. Nothing is wrong with it. */
export class Stopped extends Error {}

/** The voyage, drawn for any beat of the film. */
export async function createFilm(canvas: HTMLCanvasElement, options: FilmOptions) {
  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;
  renderer.setClearColor(0, 0);
  // Asking a phone whether a program is in order holds up the page.
  renderer.debug.checkShaderErrors = import.meta.env.DEV;
  const bin: { dispose(): void }[] = [];
  let gone = false;
  const keep = <T extends { dispose(): void }>(thing: T) => (bin.push(thing), thing);
  const dispose = () => {
    gone = true;
    canvas.removeEventListener('webglcontextlost', lost);
    for (const thing of bin) thing.dispose();
    renderer.dispose();
  };
  const lost = (event: Event) => {
    event.preventDefault();
    options.onLost?.();
  };
  canvas.addEventListener('webglcontextlost', lost);
  /** Lets the page have a turn, and looks whether the film is still wanted. */
  const breathe = async () => {
    await nextTurn();
    if (!options.stopped?.()) return;
    dispose();
    throw new Stopped();
  };

  const quad = keep(new PlaneGeometry(2, 2));
  const full = (material: RawShaderMaterial, order: number) => {
    const mesh = new Mesh(quad, keep(material));
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    return mesh;
  };

  // Made once: weather for the Earth, craters for everything else.
  const plain = new Camera();
  const bake = (fragment: string, width: number, height: number) => {
    const target = keep(
      new WebGLRenderTarget(width, height, {
        depthBuffer: false,
        generateMipmaps: true,
        minFilter: LinearMipmapLinearFilter,
        magFilter: LinearFilter,
        wrapS: RepeatWrapping,
        wrapT: RepeatWrapping,
        colorSpace: NoColorSpace,
      }),
    );
    const none = new Vector3(),
      material = raw(SKY_VERTEX, fragment, { ahead: { value: none }, across: { value: none }, over: { value: none } });
    const scene = new Scene();
    scene.add(new Mesh(quad, material));
    scene.children[0].frustumCulled = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, plain);
    renderer.setRenderTarget(null);
    material.dispose();
    return target.texture;
  };
  const clouds = bake(CLOUD_FRAGMENT, options.light ? 1024 : 2048, options.light ? 512 : 1024);
  await breathe();
  const ground = bake(CRATER_FRAGMENT, 1024, 1024);
  await breathe();

  // What every pass reads.
  const sun = new Vector3(0, 1, 0),
    clock = { value: 0 },
    rush = { value: 0 };
  // When she comes over the camera the sun has not come up yet. The Earth under her has its first light all the same.
  const morning = new Vector3(),
    moonlight = new Vector3();
  const ahead = new Vector3(),
    across = new Vector3(),
    over = new Vector3();
  const size = new Vector2(1, 1),
    lens = new Matrix4(),
    focal = { value: 1 };
  const rays = { ahead: { value: ahead }, across: { value: across }, over: { value: over } };
  const streaks = { lens: { value: lens }, size: { value: size }, focal };

  // Behind everything: the sky, the stars and the worlds.
  const back = new Scene();
  const glare = { value: 1 };
  back.add(full(raw(SKY_VERTEX, SKY_FRAGMENT, { ...rays, sun: { value: sun }, glare, rush }), 0));

  const roll = dice(19);
  const anywhere = (): V3 => {
    const y = roll() * 2 - 1,
      a = roll() * Math.PI * 2,
      r = Math.sqrt(1 - y * y);
    return [Math.cos(a) * r, y, Math.sin(a) * r];
  };
  const stars = swarm(options.light ? 1100 : 2300, { way: 3, tone: 4 });
  for (let i = 0; i < stars.shape.instanceCount; i++) {
    stars.data.way.setXYZ(i, ...anywhere());
    const warm = roll(),
      bright = roll() ** 5;
    stars.data.tone.setXYZW(i, 0.72 + 0.28 * warm, 0.86 + 0.1 * warm, 1 - 0.1 * warm, bright);
  }
  const course = new Vector3(0, 0, -1);
  const starMesh = new Mesh(
    keep(stars.shape),
    keep(blend(raw(STAR_VERTEX, STAR_FRAGMENT, { ...streaks, course: { value: course }, rush, time: clock }), 'added')),
  );
  starMesh.frustumCulled = false;
  starMesh.renderOrder = 1;
  back.add(starMesh);

  const dot = (r: number, g: number, b: number) => {
    const texture = keep(new DataTexture(new Uint8Array([r, g, b, 255]), 1, 1));
    texture.needsUpdate = true;
    return texture;
  };
  const first = { earth: dot(16, 40, 90), moon: dot(130, 130, 128), mars: dot(190, 90, 50), ceres: dot(120, 120, 120) };
  const worlds = WORLDS.map((world, i) => {
    const turnOf = ({ turn, tip }: Pick<World, 'turn' | 'tip'>) =>
      new Matrix4().makeRotationY(turn).multiply(new Matrix4().makeRotationX(tip));
    const turn = turnOf(world);
    const uniforms = {
      ...rays,
      at: { value: new Vector3() },
      sun: { value: [morning, moonlight][i] ?? sun },
      air: { value: new Vector3(...world.air) },
      r: { value: world.r },
      thick: { value: world.thick },
      seen: { value: 1 },
      dawn: { value: 0 },
      time: clock,
      turn: { value: new Matrix3().setFromMatrix4(turn) },
      map: { value: first[world.name] as Texture },
      clouds: { value: clouds },
      ground: { value: ground },
    };
    const mesh = full(blend(raw(SKY_VERTEX, WORLD_FRAGMENT, uniforms, { KIND: i }), 'over'), 2);
    back.add(mesh);
    return { world, uniforms, mesh, spin: turn, later: turnOf(world.again ?? world), distance: 0 };
  });
  /** Puts the map on a world. Without one it keeps its plain colour. */
  const dress = async (one: (typeof worlds)[number], map: Promise<Picture>) => {
    const picture = await map,
      texture = new Texture(picture);
    texture.flipY = picture instanceof HTMLImageElement;
    texture.colorSpace = NoColorSpace;
    texture.wrapS = RepeatWrapping;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    texture.needsUpdate = true;
    // It goes to the graphics card now, between two pictures of the film, and not when it is first seen.
    await nextTurn();
    if (gone) return texture.dispose();
    renderer.initTexture(texture);
    if (picture instanceof ImageBitmap) picture.close();
    one.uniforms.map.value = keep(texture);
  };
  const dressed = worlds.map((one, i) => dress(one, options.stores.maps[i]).catch(() => {}));

  // Everything built, and every rock, in a buffer of its own for the ink.
  const eye = new Camera(),
    machines = new Scene();
  const steelUniforms = () => ({
    sun: { value: sun },
    warm: { value: DAY.clone() },
    fill: { value: new Vector3(0.16, 0.3, 0.62) },
    dim: { value: 1 },
    haze: { value: 0 },
    torch: { value: new Vector4(0, 0, 0, 0) },
    dots: { value: 1 },
    time: clock,
  });
  const steelOf = (defines: Record<string, unknown> = {}, more: Record<string, IUniform> = {}) => {
    const material = keep(
      raw(
        `in vec3 normal;\nuniform mat4 projectionMatrix, viewMatrix, modelMatrix;\n${STEEL_VERTEX}`,
        STEEL_FRAGMENT,
        { ...steelUniforms(), ...more },
        defines,
      ),
    );
    material.depthTest = material.depthWrite = true;
    steels.push(material);
    return material;
  };
  const steels: RawShaderMaterial[] = [];
  const steel = steelOf();
  const place = (parent: Object3D, shape: BufferGeometry, material = steel) => {
    const mesh = new Mesh(keep(shape), material);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  };
  /** Something that stands at a place in the world, and is only there for a while. */
  const things: { root: Group; at: V3; from: number; to: number }[] = [];
  const stand = (at: V3, from: number, to: number) => {
    const root = new Group();
    machines.add(root);
    things.push({ root, at, from, to });
    return root;
  };

  // The worlds hide what goes behind them.
  const hide = keep(
    raw(
      `uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
       void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`,
      `precision highp float; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b;
       void main() { a = b = vec4(0.); }`,
      {},
    ),
  );
  hide.depthTest = hide.depthWrite = true;
  const ball = keep(new SphereGeometry(1, 96, 64));
  const covers = PLACES.map(({ at, r, from, to }) => {
    const root = stand(at, from, to),
      cover = place(root, ball, hide);
    cover.scale.setScalar(r * 0.9985);
    cover.renderOrder = -1;
    return root;
  });
  const globe = covers[0];

  // The ship, the ports and the rocks have been under way since the start.
  const built = await options.stores.built;
  const heat = { value: 1 };
  const hull = steelOf({ PLATED: '' }, { heat });
  // The yard turns many of her shells inside out, her drive bells too, and the game draws both faces of all.
  hull.side = DoubleSide;
  const windfall = keep(assemble(await options.stores.ship, hull)),
    ship = windfall.root;
  machines.add(ship);

  const earth = WORLDS[0];
  const ring = stand(earth.at, -1, 5);
  // From low over the Earth it stands in an arch over the rim, as it does in the painting of the dock.
  const level = new Quaternion().setFromUnitVectors(POLE, new Vector3(0.17, 0.95, 0.24).normalize()),
    risen = new Quaternion().setFromEuler(new Euler(0.52, 0, 0.05));
  place(ring, shapeOf(built.ring));
  const port = stand(PORT.at, 3.4, 5.6);
  port.rotation.set(0.1, 2.6, 0.06);
  const hub = place(port, shapeOf(built.port));

  const boulder = steelOf({ STONE: '', GRAIN: '0.16' });
  const phobos = stand(PHOBOS.at, 5, 7.7);
  const moonlet = place(phobos, shapeOf(built.moonlet), boulder);
  moonlet.rotation.set(0.4, 1.1, 0.2);
  const yard = place(phobos, shapeOf(built.yard));
  yard.scale.setScalar(1.7);
  yard.position.set(-6, PHOBOS.r * 0.83, 6);
  yard.rotation.set(0.16, 0.75, 0.12);

  const exchange = stand(BERTH, 7.1, 9.95);
  place(exchange, shapeOf(built.station), steelOf({ PANELS: built.metre.toFixed(4) }));
  const belt = stand(CLAIM.at, 8.9, LAST + 1);
  const stone = keep(shapeOf(built.claim));
  const cutter = stand(CLAIM.at, 13, LAST + 1);
  const shuttle = place(cutter, shapeOf(built.shuttle));

  const target = keep(new WebGLRenderTarget(4, 4, { count: 2, colorSpace: NoColorSpace }));
  target.textures[0].minFilter = target.textures[0].magFilter = LinearFilter;
  target.textures[1].minFilter = target.textures[1].magFilter = NearestFilter;
  target.depthTexture = keep(new DepthTexture(4, 4));

  // In front: the machines with their ink, and every light.
  const front = new Scene();
  const inkUniforms = {
    ahead: { value: ahead },
    across: { value: across },
    over: { value: over },
    fill: { value: target.textures[0] },
    line: { value: target.textures[1] },
    dot1: { value: new Vector2() },
    step1: { value: new Vector2() },
  };
  front.add(full(blend(raw(SKY_VERTEX, INK_FRAGMENT, inkUniforms), 'over'), 0));

  /** Where the eye is. */
  const here = new Vector3();
  const from = (at: V3, to: Vector3) => to.set(at[0] - here.x, at[1] - here.y, at[2] - here.z);

  const dust = swarm(options.light ? 260 : 620, { way: 3, tone: 4 });
  for (let i = 0; i < dust.shape.instanceCount; i++) {
    dust.data.way.setXYZ(i, roll(), roll(), roll());
    dust.data.tone.setXYZW(i, 0.62, 0.86, 1, roll());
  }
  const dustUniforms = {
    ...streaks,
    place: { value: new Vector3() },
    blur: { value: new Vector3() },
    room: { value: ROOM },
    depth: { value: target.depthTexture },
  };
  const dustMesh = new Mesh(keep(dust.shape), keep(blend(raw(DUST_VERTEX, LIGHT_FRAGMENT, dustUniforms), 'added')));
  dustMesh.frustumCulled = false;
  dustMesh.renderOrder = 1;
  front.add(dustMesh);

  const LIGHTS = 520,
    lights = swarm(LIGHTS, { from: 3, to: 3, tone: 4, kind: 3 });
  const lightMesh = new Mesh(
    keep(lights.shape),
    keep(blend(raw(LIGHT_VERTEX, LIGHT_FRAGMENT, { ...streaks, depth: { value: target.depthTexture } }), 'added')),
  );
  lightMesh.frustumCulled = false;
  lightMesh.renderOrder = 2;
  front.add(lightMesh);
  let lit = 0;
  /** A light between two places, seen from the eye. `form`: 0 a soft disc, 1 a plume, 2 a beam, 3 a flare. */
  function glow(
    a: Vector3,
    b: Vector3,
    wide: number,
    tone: readonly number[],
    strength: number,
    form = 0,
    least = 0.7,
  ) {
    if (lit >= LIGHTS || strength <= 0.003) return;
    lights.data.from.setXYZ(lit, a.x, a.y, a.z);
    lights.data.to.setXYZ(lit, b.x, b.y, b.z);
    lights.data.tone.setXYZW(lit, tone[0], tone[1], tone[2], strength);
    lights.data.kind.setXYZ(lit, wide, form, least * dots);
    lit++;
  }

  const right = new Vector3(),
    up = new Vector3();
  const prospecting = stageProspect(
    {
      machines,
      front,
      keep,
      steelOf,
      added: (vertex, fragment, uniforms) => blend(raw(vertex, fragment, uniforms), 'added'),
      glow,
      from,
      size: { value: size },
      depth: target.depthTexture,
      ship: windfall,
      right,
      up,
    },
    built,
    stone,
  );
  const gravel = steelOf({ FIELD: '', STONE: '', GRAIN: '1.7' }, prospecting.heard);
  for (const rocks of built.belt) place(belt, shapeOf(rocks), gravel);
  const beamAt = beamsOf(plan()),
    etching = etcher();
  const etched = keep(new DataTexture(built.logo.sheet, built.logo.wide, built.logo.high, RGBAFormat, HalfFloatType));
  etched.minFilter = etched.magFilter = LinearFilter;
  etched.needsUpdate = true;
  const carved = steelOf(
    { STONE: '', GRAIN: '0.3', CARVED: '' },
    {
      ...prospecting.uniforms,
      etched: { value: etched },
      sheet: { value: new Vector2(...SHEET) },
      face: { value: CLAIM.face },
      now: { value: 0 },
      power: { value: 0 },
      wave: { value: 99 },
      torch2: { value: new Vector4() },
      world1: { value: new Vector4() },
      world2: { value: new Vector4() },
    },
  );
  place(stand(CLAIM.at, 9.4, LAST + 1), stone, carved);
  await breathe();

  /** How much of a light the Earth leaves to be seen, from 0 to 1: nothing when it is behind the Earth. */
  function clear(light: Vector3) {
    const { at, r } = worlds[0].uniforms,
      off = light.length(),
      near = at.value.dot(light) / off;
    return near <= 0 || off < near
      ? 1
      : smooth(0, 3, Math.sqrt(Math.max(0, at.value.lengthSq() - near * near)) - r.value);
  }

  const badge = { star: { value: new Vector2() }, scale: { value: 1 }, show: { value: 0 }, drawn: { value: 1 } };
  const dotSize = { value: 1 };
  const orbits = full(
    blend(raw(SKY_VERTEX, ORBIT_FRAGMENT, { ...rays, size: { value: size }, ...badge, dots: dotSize }), 'added'),
    4,
  );
  front.add(orbits);
  const grains = swarm(options.light ? 700 : 1900, { way: 3, tone: 4 });
  for (let i = 0; i < grains.shape.instanceCount; i++) {
    grains.data.way.setXYZ(i, roll(), (roll() + roll() + roll()) / 3, (roll() + roll()) / 2);
    grains.data.tone.setXYZW(i, 0.6 + 0.3 * roll(), 0.8 + 0.12 * roll(), 1, roll() ** 2);
  }
  const grainMesh = new Mesh(
    keep(grains.shape),
    keep(
      blend(raw(BELT_VERTEX, STAR_FRAGMENT, { size: { value: size }, ...badge, time: clock, dots: dotSize }), 'added'),
    ),
  );
  grainMesh.frustumCulled = false;
  grainMesh.renderOrder = 3;
  front.add(grainMesh);

  // The size of the picture. One dot is a pixel of the page.
  let dots = 1,
    wide = 1,
    high = 1,
    quality = 1;
  function resize() {
    wide = canvas.clientWidth;
    high = canvas.clientHeight;
    if (!wide || !high) return false;
    const most = (options.light ? 2.2e6 : 5.2e6) * quality;
    dots = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(most / (wide * high)));
    const w = Math.round(wide * dots),
      h = Math.round(high * dots);
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    // The ink wants two samples to the page's pixel, also on a coarse screen.
    const finer = Math.min(2 / dots, Math.sqrt(most / (w * h)), 2);
    target.setSize(Math.round(w * Math.max(1, finer)), Math.round(h * Math.max(1, finer)));
    size.set(w / 2, h / 2);
    dotSize.value = dots;
    const stroke = Math.max(0.85, Math.min(1.5, high / 820));
    inkUniforms.dot1.value.set(stroke / wide, stroke / high);
    inkUniforms.step1.value.set(1 / w, 1 / h);
    return true;
  }

  const forward = new Vector3(),
    last = new Vector3(),
    speed = new Vector3(),
    drift = new Vector3();
  const basis = new Matrix4(),
    upright = new Matrix4(),
    // The side of the Earth that is under her at the end: the sea between Iceland and Norway.
    atlantic = new Matrix4().makeRotationX(-0.6),
    spin = new Quaternion(),
    a = new Vector3(),
    b = new Vector3(),
    c = new Vector3();
  let time = 0,
    // How far the Earth has turned since she came home.
    turned = 0,
    leanX = 0,
    leanY = 0,
    toX = 0,
    toY = 0,
    // How far the rock is up out of the way of the words.
    raised = 0,
    moved = false;
  // The two beams: where they meet the rock, from the middle of its face, and how strong they are.
  const beams = ([0, 1] as const).map((side) => ({ side, x: 0, y: 0, power: 0 }));
  // Which way the shuttle looks. It follows them with more weight.
  const heed = { x: 0, y: 0 };
  const sparks: { at: Vector3; go: Vector3; age: number; life: number }[] = [];
  const luck = dice(5);

  function look(shot: ReturnType<typeof filmAt>, beat: number) {
    const tall = wide / high < 0.95;
    leanX += (toX - leanX) * 0.06;
    leanY += (toY - leanY) * 0.06;
    here.set(...shot.eye);
    forward.set(...shot.aim).sub(here);
    const far = forward.length();
    forward.normalize();
    right.crossVectors(forward, up.set(0, 1, 0)).normalize();
    up.crossVectors(right, forward);
    // The pointer moves the camera a little way round what it looks at.
    const calm = 1 - smooth(15, 15.6, beat);
    here.addScaledVector(right, leanX * Math.min(far, 60) * 0.07 * calm);
    here.addScaledVector(up, -leanY * Math.min(far, 60) * 0.045 * calm);
    // A hand holds it.
    here.x += Math.sin(time * 0.41) * 0.14 * calm;
    here.y += Math.sin(time * 0.53 + 2) * 0.1 * calm;
    forward
      .set(...shot.aim)
      .sub(here)
      .normalize();
    right.crossVectors(forward, up.set(0, 1, 0)).normalize();
    up.crossVectors(right, forward);
    const lean = shot.roll + Math.sin(time * 0.29) * 0.006 * calm;
    a.copy(right);
    right.multiplyScalar(Math.cos(lean)).addScaledVector(up, Math.sin(lean));
    up.multiplyScalar(Math.cos(lean)).addScaledVector(a, -Math.sin(lean));

    const room = beside(wide, high),
      open = opening(shot.lens, wide, high) * (tall ? 1 : 1 + (room.off - 1) * Math.abs(shot.shift));
    // On a short phone the words come up to the rock, so it goes up as well.
    raised = tall ? Math.min(0.26, Math.max(0, (1.65 * (640 - high)) / high)) : 0;
    raised *= smooth(11.7, 12.1, beat) * (1 - smooth(14.9, 15.1, beat));
    const sx = tall ? 0 : shot.shift * room.aside,
      sy = tall ? Math.abs(shot.shift) * 0.34 + raised : 0;
    const e = 1 / open,
      m = eye.projectionMatrix;
    // prettier-ignore
    m.set((e * high) / wide, 0, -sx, 0,  0, e, -sy, 0,
      0, 0, -(FAR + NEAR) / (FAR - NEAR), (-2 * FAR * NEAR) / (FAR - NEAR),  0, 0, -1, 0);
    eye.projectionMatrixInverse.copy(m).invert();
    basis.makeBasis(right, up, a.copy(forward).negate());
    eye.quaternion.setFromRotationMatrix(basis);
    eye.updateMatrixWorld();
    lens.multiplyMatrices(m, eye.matrixWorldInverse);
    focal.value = e * size.y;
    across.copy(right).multiplyScalar((open * wide) / high);
    over.copy(up).multiplyScalar(open);
    ahead.copy(forward).addScaledVector(across, -sx).addScaledVector(over, -sy);
  }

  /** A place on the ship, seen from the eye. */
  const onShip = (at: readonly number[], to: Vector3) => to.set(at[0], at[1], at[2]).applyMatrix4(ship.matrixWorld);
  /** The last picture: where the page has the badge, and where it keeps room for her. */
  let stage: Omit<Stage, 'half' | 'side' | 'focal'> | undefined,
    home: Homecoming | undefined,
    // How far she has come on her way into it, from 0 to 1.
    come = 0,
    keen = 0,
    asked = false;
  /** A place in the last picture, seen from the eye. */
  const inView = (at: V3, to: Vector3) => to.set(...at).applyQuaternion(eye.quaternion);
  function comeHome(beat: number, dt: number) {
    come = 0;
    if (!stage || beat < 15.5) return void (home = undefined);
    home ??= homecoming({ ...stage, half: high / 2, side: wide / 2, focal: focal.value / dots });
    // The sun stays where it was, but now it counts from the picture.
    sun.lerp(inView([-0.62, 0.6, 0.5], b).normalize(), smooth(15.6, 15.95, beat)).normalize();
    come = home.along(beat);
    ship.visible = come > 0;
    if (!come) return;
    keen += ((asked && come > 0.9 ? 1 : 0) - keen) * (1 - Math.exp(-dt * 4));
    const still = smooth(0.8, 1, come);
    const { nose, up: roof } = home.pose(come);
    inView(home.at(come), ship.position);
    // Her nose is along -z. At rest she floats a little, and looks after the pointer.
    inView([-nose[0], -nose[1], -nose[2]], a);
    inView(roof, b);
    ship.quaternion.setFromRotationMatrix(basis.makeBasis(c.crossVectors(b, a), b, a));
    ship.rotateY((leanX * -0.1 + Math.sin(time * 0.31) * 0.02) * still);
    ship.rotateX((leanY * 0.05 + Math.sin(time * 0.43 + 1) * 0.012) * still - keen * 0.02);
    ship.rotateZ(Math.sin(time * 0.37) * 0.03 * still);
    ship.position.addScaledVector(b, Math.sin(time * 0.6) * 0.22 * still);
    ship.position.addScaledVector(a, -keen * 1.1);
    ship.updateMatrixWorld();
  }

  function lightUp(shot: ReturnType<typeof filmAt>, beat: number, dt: number) {
    lit = 0;
    // The drive: a hard white heart in a long blue plume, with knots in it.
    const burn = home && come ? home.thrust(come) + keen * 0.62 : shot.thrust;
    const push = ship.visible ? burn * (0.94 + 0.04 * Math.sin(time * 41) + 0.03 * Math.sin(time * 67)) : 0;
    heat.value = smooth(0, 0.3, burn);
    for (const bell of BELLS) {
      onShip(bell, a);
      const [x, y, z] = bell;
      glow(a, onShip([x, y, z + 2 + 34 * push], b), 1.5, [0.2, 0.5, 1], push * 0.6, 1);
      glow(a, onShip([x, y, z + 1.4 + 17 * push], b), 0.95, CYAN, push * 1.1, 1);
      glow(a, onShip([x, y, z + 0.8 + 7.5 * push], b), 0.55, WHITE, push * 1.5, 1);
      for (let i = 1; i < 5; i++) {
        onShip([x, y, z + 0.4 + i * 1.75 * (0.5 + 0.5 * push)], b);
        glow(b, b, 0.52 - i * 0.07, WHITE, push * (0.9 - i * 0.15));
      }
      glow(a, a, 2.9, CYAN, 0.12 + push * 0.62);
      glow(a, a, 1.1, WHITE, 0.2 + push * 0.8);
    }
    // Seen from behind, the drive is a flare.
    const stern = onShip([0, 0.1, 12.4], a);
    const facing = Math.max(0, onShip([0, 0.1, 40], b).sub(stern).normalize().dot(c.copy(stern).normalize().negate()));
    glow(stern, stern, 7 + 4 * push, CYAN, push * facing ** 3 * 0.4);
    glow(stern, stern, 13, WHITE, push * facing ** 6 * 0.42, 3);
    windfall.lamps.forEach((lamp, i) => {
      const wink = 0.3 + 0.9 * Math.max(0, Math.sin(time * 2.6)) ** 8;
      onShip(lamp, b);
      glow(b, b, 1.1, i ? GREEN : RED, wink);
      glow(b, b, 0.24, WHITE, wink);
    });
    // The way she came glows behind her for a while.
    if (home && come > 0 && come < 1) {
      const fade = 1 - smooth(0.72, 0.98, come),
        far = 1 - smooth(0.4, 0.62, come);
      // Far off, her drive is all that can be seen of her.
      onShip([0, 0.1, 13], a);
      glow(a, a, 26, CYAN, far * 0.5);
      glow(a, a, 52, WHITE, far * 0.6, 3);
      inView(home.at(come), a);
      for (let i = 1; i <= 36; i++) {
        const back = come - i * 0.0085;
        if (back < 0) break;
        inView(home.at(back), b);
        const left = (1 - i / 37) ** 2 * fade;
        glow(b, a, 0.9, WHITE, left * 0.6, 2, 1.1);
        glow(b, a, 3.6, CYAN, left * 0.24, 2, 2.6);
        a.copy(b);
      }
    }
    // Small jets turn her over.
    const puff = (on: number, off: number) =>
      beat > on && beat < off
        ? Math.cos(((beat - on) / (off - on)) * Math.PI) *
          smooth(on, on + 0.05, beat) *
          (1 - smooth(off - 0.05, off, beat))
        : 0;
    const jet = puff(5.33, 5.69) + puff(6.99, 7.27);
    if (jet)
      for (const [z, side] of [
        [-8, 1],
        [8, -1],
      ]) {
        const s = Math.sign(jet) * side;
        for (const y of [0.4, 1.2]) {
          onShip([s * 1.6, y, z], b);
          glow(b, onShip([s * (3 + 5.4 * Math.abs(jet)), y + (y - 0.8) * 2, z], c), 0.8, WHITE, Math.abs(jet) * 0.9, 1);
        }
      }

    // Beacons on the ring and on the ports.
    if (ring.visible) {
      ring.updateMatrixWorld();
      for (let i = 0; i < 40; i++) {
        const t = (i / 40) * Math.PI * 2;
        b.set(Math.sin(t) * RING, i % 4 ? 0 : 24, Math.cos(t) * RING).applyMatrix4(ring.matrixWorld);
        const pulse = Math.max(0, Math.sin(time * 1.6 - i * 0.62)) ** 6;
        glow(b, b, i % 4 ? 3 : 5, i % 4 ? CYAN : RED, ((i % 4 ? 0.3 : 0.5) + pulse * 0.6) * clear(b));
      }
    }
    if (port.visible)
      for (const [x, y, z, tone] of [
        [0, 8.6, 0, RED],
        [10.6, 0, -1.3, GREEN],
        [-10.6, 0, -1.3, RED],
        [0, -0.2, 9.3, CYAN],
      ] as const) {
        b.set(x, y, z).applyMatrix4(hub.matrixWorld);
        glow(b, b, tone === CYAN ? 1.5 : 0.9, tone, 0.35 + 0.65 * Math.max(0, Math.sin(time * 2.2 + x)) ** 5);
      }
    if (phobos.visible) {
      b.set(5.3, 8.4, -0.4).applyMatrix4(yard.matrixWorld);
      glow(b, b, 1.7, RED, 0.3 + 0.7 * Math.max(0, Math.sin(time * 1.9)) ** 6);
      for (const [x, k] of [
        [-4.6, 0],
        [0.4, 2],
      ]) {
        // Somebody is welding on both slips.
        const on = Math.max(0, Math.sin(time * 1.3 + k)) > 0.3 ? 0.55 + 0.45 * Math.sin(time * 71 + k) : 0;
        b.set(x + Math.sin(time * 0.3 + k), 3, 2.2).applyMatrix4(yard.matrixWorld);
        glow(b, b, 1.4, CYAN, on * 0.8);
        glow(b, b, 0.5, WHITE, on);
      }
    }

    // The logo goes on: a shuttle holds two beams, and the cut throws sparks.
    const site = prospecting.step(beat, time, focal.value / dots, dots);
    const face = carved.uniforms,
      work = etching.step(belt.visible ? dt : 0, beat);
    face.now.value = work.now;
    // Once it is whole it lights up from the middle out, and then keeps a calm light.
    face.power.value += ((work.done > 0 ? 1 : 0) - face.power.value) * (1 - Math.exp(-dt * 2.4));
    face.wave.value = work.done > 0 ? work.done * 11 - 1.5 : 99;
    worldsAt(time).forEach(({ at, front }, i) =>
      (i ? face.world2 : face.world1).value.set(at[0], at[1], face.power.value ** 2, front ? 1 : 0),
    );
    if (belt.visible) {
      let x = 0,
        y = 0;
      // Before that they saw the face flat, from the top down, each on its own half.
      const sawing = beat > 13.3 && Math.abs(site.saw) < SAW - 0.1,
        reach = 10.4 * Math.sqrt(Math.max(0, 1 - (site.saw / SAW) ** 2));
      for (const beam of beams) {
        const to = sawing
            ? {
                x: (beam.side ? 1 : -1) * reach * (0.5 + 0.5 * Math.sin(time * 9 + beam.side * 2)),
                y: site.saw,
                on: true,
              }
            : beamAt(beam.side, work.now),
          on = (work.cuts || sawing) && to.on;
        beam.power += ((on ? 1 : 0) - beam.power) * (1 - Math.exp(-dt * 60));
        beam.x = to.x;
        beam.y = to.y;
        x += to.x / 2;
        y += to.y / 2;
      }
      const busy = work.cuts || sawing ? 1 : 0;
      heed.x += (x * busy - heed.x) * (1 - Math.exp(-dt * 2.2));
      heed.y += (y * busy - heed.y) * (1 - Math.exp(-dt * 2.2));
      const far = smooth(13.1, 13.36, beat) * (1 - smooth(14.75, 15.2, beat));
      shuttle.position.set(
        6.2 + raised * 10 + heed.x * (0.42 - raised) + Math.sin(time * 0.53) * 0.2 + (1 - far) * 30,
        8.6 - raised * 13 + Math.sin(time * 0.9) * 0.25 + (1 - far) * 9,
        CLAIM.face + 8 + (1 - far) * 5,
      );
      // Its nose is along +x. Point that at the cut.
      a.set(heed.x, heed.y, CLAIM.face).sub(shuttle.position).normalize();
      b.crossVectors(a, forward.set(-0.35, 1, 0.1)).normalize();
      spin.setFromRotationMatrix(basis.makeBasis(a, forward.crossVectors(b, a), b));
      shuttle.quaternion.slerp(spin, 1 - Math.exp(-dt * 6 - (moved ? 0 : 9)));
      shuttle.scale.setScalar(0.066);
      shuttle.updateWorldMatrix(true, false);
      for (const s of [1, -1]) {
        a.set(-31, 0, s * 19).applyMatrix4(shuttle.matrixWorld);
        glow(a, b.set(-62, 0, s * 19).applyMatrix4(shuttle.matrixWorld), 0.3, CYAN, 0.7, 1);
        glow(a, a, 0.7, CYAN, 0.6);
      }
    }
    const rock = from(CLAIM.at, new Vector3());
    for (const beam of beams) {
      const { side, x, y, power } = beam;
      const point = c.set(x, y, CLAIM.face + 0.05).add(rock);
      (side ? face.torch2 : face.torch).value.set(point.x, point.y, point.z + 0.8, belt.visible ? 1.3 * power : 0);
      if (power < 0.02 || !belt.visible) continue;
      a.set(12, -3, side ? 12 : -12).applyMatrix4(shuttle.matrixWorld);
      glow(a, point, 0.08, WHITE, power, 2, 1.1);
      glow(a, point, 0.3, CYAN, 0.45 * power, 2);
      glow(a, a, 0.45, WHITE, 0.8 * power);
      glow(point, point, 1.5, CYAN, (0.46 + 0.1 * Math.sin(time * 53 + side)) * power);
      glow(point, point, 1.2, WHITE, power, 3);
      if (dt > 0)
        for (let n = Math.floor(dt * 80 * power + luck()); n > 0; n--) {
          const t = luck() * Math.PI * 2,
            v = 1.4 + luck() ** 2 * 9;
          sparks.push({
            at: new Vector3(x, y, CLAIM.face + 0.1),
            go: new Vector3(Math.cos(t) * v, Math.sin(t) * v + 1, 2 + luck() * 8),
            age: 0,
            life: 0.3 + luck() * 0.9,
          });
        }
    }
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.age += dt;
      if (s.age > s.life || !belt.visible) {
        sparks.splice(i, 1);
        continue;
      }
      s.go.multiplyScalar(1 - 0.8 * dt);
      s.at.addScaledVector(s.go, dt);
      const left = 1 - s.age / s.life;
      from(CLAIM.at, a).add(s.at);
      glow(
        a,
        b.copy(a).addScaledVector(s.go, -0.045),
        0.05,
        [0.6 + 0.4 * left, 0.8 + 0.2 * left, 1],
        left * 1.3,
        2,
        0.8,
      );
    }
    if (sparks.length > 200) sparks.splice(0, sparks.length - 200);

    // The sun, as far as no world stands before it.
    let open = 1;
    for (const { uniforms, mesh, distance } of worlds) {
      if (!mesh.visible) continue;
      const off = Math.acos(Math.min(1, Math.max(-1, b.copy(uniforms.at.value).normalize().dot(sun))));
      open = Math.min(open, smooth(-0.006, 0.03, off - Math.asin(Math.min(1, uniforms.r.value / distance))));
    }
    const strength = open * (1 - smooth(15, 15.4, beat));
    glare.value = strength;
    a.copy(sun).multiplyScalar(9000);
    glow(a, a, 1500, WARM, strength * 0.55);
    glow(a, a, 3600, [1, 0.86, 0.72], strength * 0.8, 3);

    lights.shape.instanceCount = lit;
    for (const part of Object.values(lights.data)) part.needsUpdate = true;
  }

  function draw() {
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(machines, eye);
    renderer.setRenderTarget(null);
    renderer.render(back, eye);
    renderer.render(front, eye);
  }

  /** The Moon on its way up behind the Earth, with the side to us that it always has to us. */
  function riseMoon(moon: (typeof worlds)[number], beat: number) {
    const { uniforms, mesh } = moon;
    mesh.visible = beat > MOONRISE.from;
    if (!mesh.visible) return;
    mesh.renderOrder = 1.5;
    a.set(...moonrise(beat));
    uniforms.at.value.copy(a).multiplyScalar(MOONRISE.off);
    uniforms.r.value = MOONRISE.r;
    uniforms.seen.value = 1;
    moon.distance = MOONRISE.off;
    // Its own axes: x to us, y north, z to its west.
    b.crossVectors(POLE, a).normalize();
    c.crossVectors(a, b);
    uniforms.turn.value.setFromMatrix4(basis.makeBasis(a.negate(), c, b).transpose());
    // The sun is on the left, and a little behind us.
    moonlight.copy(b).multiplyScalar(0.8).addScaledVector(a, 0.5).addScaledVector(c, 0.3).normalize();
  }

  function frame(beat: number, dt: number) {
    if (!wide || !high) return;
    time += dt;
    clock.value = time;
    const shot = filmAt(beat);
    sun.set(...shot.sun).normalize();
    look(shot, beat);
    // Later on she turns over to brake, and the dust still goes by the same way.
    const way = beat < 3 ? shot.yaw : 0;
    course.set(-Math.sin(way), 0, -Math.cos(way));

    // How fast she goes by: what the page is wound on, and what she does herself.
    speed.copy(here).sub(last);
    last.copy(here);
    if (dt > 0) speed.multiplyScalar(1 / dt);
    if (!moved || speed.length() > 6000) speed.set(0, 0, 0);
    moved = true;
    const ending = 1 - smooth(15, 15.3, beat);
    const go = Math.min(1, speed.length() / 1500) * ending;
    rush.value += (Math.max(shot.cruise * 0.55, go) - rush.value) * Math.min(1, dt * 5);
    drift.addScaledVector(course, shot.cruise * 95 * dt);
    const wrap = (v: number) => ((v % ROOM) + ROOM) % ROOM;
    dustUniforms.place.value.set(wrap(here.x + drift.x), wrap(here.y + drift.y), wrap(here.z + drift.z));
    b.copy(speed)
      .multiplyScalar(ending / 60)
      .addScaledVector(course, shot.cruise * 7);
    dustUniforms.blur.value.copy(b.clampLength(0, 26));
    dustMesh.visible = ending > 0;

    // On the way back she looks past the Moon at the Earth, so which one is in front changes.
    const now = WORLDS.map((world) => standing(world, beat)),
      order = backToFront([here.x, here.y, here.z], now);
    for (const [i, one] of worlds.entries()) {
      const { uniforms, mesh } = one,
        world = now[i],
        turn = world === one.world ? one.spin : one.later;
      if (world.name === 'moon') {
        uniforms.r.value = world.r;
        moonlight.copy(sun);
        if (beat < MOONRISE.to) {
          riseMoon(one, beat);
          continue;
        }
      }
      mesh.renderOrder = 2 + order.indexOf(world);
      mesh.visible = beat > world.from && beat < world.to;
      if (!mesh.visible) continue;
      from(world.at, uniforms.at.value);
      one.distance = uniforms.at.value.length();
      uniforms.r.value = world.r;
      uniforms.seen.value = smooth(world.from, world.from + 0.25, beat) * (1 - smooth(world.to - 0.25, world.to, beat));
      uniforms.turn.value.setFromMatrix4(basis.makeRotationY(time * 0.004).multiply(turn));
    }
    for (const { root, at, from: starts, to } of things) {
      root.visible = beat > starts && beat < to;
      from(at, root.position);
    }
    ship.visible = beat < 15.7;
    ring.quaternion.copy(level);
    from(shot.ship, ship.position);
    ship.rotation.set(Math.sin(time * 0.47) * 0.012, shot.yaw, shot.bank + Math.sin(time * 0.36) * 0.028, 'YXZ');
    ship.updateMatrixWorld();
    comeHome(beat, dt);
    // Not before this: at the end of the film the sun moves with the picture.
    const early = 1 - smooth(1, 1.5, beat);
    morning
      .set(-0.93, 0.24, -0.18)
      .normalize()
      .lerp(sun, smooth(1.02, 1.45, beat))
      .normalize();
    worlds[0].uniforms.dawn.value = early;
    if (!home) turned = 0;
    if (home && beat > RISES) {
      turned += dt * TURNS;
      // The Earth once more, under her. Its map turns with the picture, so that the same side is up on every screen.
      const { uniforms, mesh } = worlds[0];
      mesh.visible = ring.visible = globe.visible = true;
      inView(home.earth(beat), uniforms.at.value);
      worlds[0].distance = RIM.off;
      uniforms.seen.value = 1;
      basis.makeRotationFromQuaternion(spin.copy(eye.quaternion).invert());
      uniforms.turn.value.setFromMatrix4(
        upright
          .makeRotationY(Math.PI - 4.8 - turned)
          .multiply(atlantic)
          .multiply(basis),
      );
      ring.position.copy(uniforms.at.value);
      globe.position.copy(uniforms.at.value);
      // The ring runs ahead of the ground, as everything in a low orbit does.
      ring.quaternion
        .copy(eye.quaternion)
        .multiply(risen)
        .multiply(spin.setFromAxisAngle(POLE, turned * 1.5));
    }
    hub.rotation.z = time * 0.05;
    for (const material of steels) material.uniforms.dots.value = focal.value / dots;
    gravel.uniforms.haze.value = 0.0021 * ending;
    for (const { uniforms } of [steel, hull]) uniforms.warm.value.lerpVectors(DAY, DAWN, early);
    machines.updateMatrixWorld();
    lightUp(shot, beat, dt);
    draw();
  }

  /** Everything once, so that nothing has to be built in the middle of a shot. One thing at a time: a finger may be on the page. */
  async function warm() {
    if (!resize()) return;
    look(filmAt(2.5), 2.5);
    for (const [scene, onto] of [
      [machines, target],
      [back, null],
      [front, null],
    ] as const) {
      const all = [...scene.children];
      for (const thing of all) thing.visible = false;
      for (const thing of all) {
        thing.visible = true;
        renderer.setRenderTarget(onto);
        renderer.render(scene, eye);
        thing.visible = false;
        await breathe();
      }
      for (const thing of all) thing.visible = true;
    }
    renderer.setRenderTarget(null);
    draw();
  }

  await dressed[0];
  // The graphics card gets its programs while the page goes on, and the big picture on its own.
  renderer.setRenderTarget(target);
  const ready = [renderer.compileAsync(machines, eye)];
  renderer.setRenderTarget(null);
  ready.push(renderer.compileAsync(back, eye), renderer.compileAsync(front, eye));
  await Promise.all(ready);
  renderer.initTexture(etched);
  await breathe();
  await warm();

  return {
    frame,
    resize,
    /** Places on the ship that a label can point at. */
    points: POINTS,
    /** The pointer, from -1 to 1 both ways. */
    lean(x: number, y: number) {
      toX = x;
      toY = y;
    },
    /** Where a place on the ship is on the page, or nothing when it is behind the eye. */
    point(at: readonly number[]) {
      const v = new Vector4(...(onShip(at, a).toArray() as [number, number, number]), 1).applyMatrix4(lens);
      return v.w > 0.1 ? { x: (v.x / v.w + 1) * 0.5 * wide, y: (1 - v.y / v.w) * 0.5 * high } : undefined;
    },
    /** The same for a rock or a sign in the Belt. */
    spot(name: string) {
      const at = prospecting.spots[name],
        v = new Vector4(at.x, at.y, at.z, 1).applyMatrix4(lens);
      return v.w > 0.1 ? { x: (v.x / v.w + 1) * 0.5 * wide, y: (1 - v.y / v.w) * 0.5 * high } : undefined;
    },
    /** Where the middle of the claim is on the page. */
    claim() {
      const v = new Vector4(...(from(CLAIM.at, a).toArray() as [number, number, number]), 1).applyMatrix4(lens);
      return { x: (v.x / v.w + 1) * 0.5 * wide, y: (1 - v.y / v.w) * 0.5 * high };
    },
    /** The orbits of the badge: where its star is on the page, and its size against the artwork. */
    orbits(x: number, y: number, scale: number, show: number, drawn: number) {
      badge.star.value.set((x - wide / 2) * dots, (y - high / 2) * dots);
      badge.scale.value = scale * dots;
      badge.show.value = show;
      badge.drawn.value = drawn;
      orbits.visible = grainMesh.visible = show > 0;
    },
    /** Where the page has the badge now, and the room it keeps for her: pixels from the middle of the picture. */
    stage(at: Omit<Stage, 'half' | 'side' | 'focal'>) {
      stage = at;
      home = undefined;
    },
    /** Somebody is about to press Play: she wants to go. */
    eager(on: boolean) {
      asked = on;
    },
    /** Draws more coarsely from now on, or finely again. */
    grade(by: number) {
      quality = by;
      resize();
    },
    /** Every world has its map. */
    dressed: Promise.all(dressed),
    /** Every shot once, for nobody: what is drawn for the first time takes longer, and now nobody feels it. */
    async rehearse() {
      for (let beat = 0.25; beat <= LAST; beat += 0.43) {
        frame(beat, 0);
        await breathe();
      }
    },
    dispose,
  };
}
export type Film = Awaited<ReturnType<typeof createFilm>>;
