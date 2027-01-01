import {
  AddEquation,
  Camera,
  CustomBlending,
  DoubleSide,
  GLSL3,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearFilter,
  LinearSRGBColorSpace,
  MathUtils,
  Mesh,
  NearestFilter,
  NoBlending,
  NoColorSpace,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  RawShaderMaterial,
  Scene,
  Shape,
  ShapeGeometry,
  Texture,
  CanvasTexture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  WebGLRenderTarget,
  type IUniform,
} from 'three';

import { nextTurn } from '~/engine/turns';
import { armMaterial, createArm } from './arm-model';
import { createCarriage, createHead, createRunway, GAUGE } from './mount-model';
import { poseAt, solve, type Pose } from './arm-motion';
import { smooth } from '../film/flight-plan';
import {
  along,
  FLIGHTS,
  HATCH,
  LAUNCH,
  onRails,
  POSTER,
  rollAt,
  ROUND,
  RUNWAY,
  RUNWAY_MID,
  STATIONS,
} from './dock-plan';
import { GLOW_FRAGMENT, GLOW_VERTEX, INK_FRAGMENT, INK_VERTEX, PICTURE_FRAGMENT, PICTURE_VERTEX } from './dock-shaders';
import {
  BEACONS,
  BUILT,
  coverCrop,
  EYE,
  inScene,
  JETS,
  LIGHTS,
  LIMB,
  OUTLINES,
  PHONE,
  PLATE,
  RING,
  SUN,
  TILT,
  UPRIGHT,
  VENTS,
  type Point,
} from './plate';
import { shuttleShape } from './shuttle-model';

/** The strength of the sun in the still picture. From there it swells. */
export const DAWN = 0.55;
/** How far behind the dock the traffic passes. */
const FAR = -420;
/** When the sun throws off an arc, in seconds of the scene: the first time soon after the page has opened. */
const ERUPTS = { first: POSTER + 8.5, every: 25 };
const MID = { x: PLATE.width / 2, y: PLATE.height / 2 };

const raw = (vertexShader: string, fragmentShader: string, uniforms: Record<string, IUniform>) =>
  new RawShaderMaterial({
    glslVersion: GLSL3,
    vertexShader: `precision highp float;\nin vec3 position;\n${vertexShader}`,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
    blending: NoBlending,
  });

/** Little lights, laid over the picture in one call. */
function createGlow(crop: Vector4, room: number) {
  const shape = new InstancedBufferGeometry();
  const quad = new PlaneGeometry(2, 2);
  shape.setAttribute('position', quad.getAttribute('position'));
  shape.setIndex(quad.getIndex());
  const spot = new InstancedBufferAttribute(new Float32Array(room * 4), 4),
    tone = new InstancedBufferAttribute(new Float32Array(room * 4), 4),
    kind = new InstancedBufferAttribute(new Float32Array(room * 2), 2);
  shape.setAttribute('spot', spot);
  shape.setAttribute('tone', tone);
  shape.setAttribute('kind', kind);
  const material = raw(GLOW_VERTEX, GLOW_FRAGMENT, { crop: { value: crop } });
  material.blending = CustomBlending;
  material.blendEquation = AddEquation;
  material.blendSrc = OneFactor;
  material.blendDst = OneFactor;
  // The picture counts y downwards, which turns every quad over.
  material.side = DoubleSide;
  material.transparent = true;
  const mesh = new Mesh(shape, material);
  mesh.frustumCulled = false;
  const scene = new Scene();
  scene.add(mesh);
  let n = 0;
  return {
    scene,
    clear: () => void (n = 0),
    /** `form`: 0 a soft disc, 1 a streak with its head at +x, 2 a beam from -x, 3 a flare. */
    add(x: number, y: number, rx: number, ry: number, [r, g, b]: readonly number[], a: number, form = 0, turn = 0) {
      if (n >= room || a <= 0.002) return;
      spot.setXYZW(n, x, y, rx, ry);
      tone.setXYZW(n, r, g, b, a);
      kind.setXY(n, turn, form);
      n++;
    },
    ready() {
      shape.instanceCount = n;
      spot.needsUpdate = tone.needsUpdate = kind.needsUpdate = true;
    },
    dispose() {
      shape.dispose();
      quad.dispose();
      material.dispose();
    },
  };
}

/** A soft map of everything built, so that no cloud drifts over it. */
function builtMap() {
  const canvas = document.createElement('canvas');
  canvas.width = 209;
  canvas.height = 118;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(canvas.width / PLATE.width, canvas.height / PLATE.height);
  ctx.fillStyle = ctx.strokeStyle = '#fff';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  for (const points of BUILT) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  const map = new CanvasTexture(canvas);
  map.flipY = false;
  map.colorSpace = NoColorSpace;
  map.generateMipmaps = false;
  map.minFilter = LinearFilter;
  return map;
}

type Point3 = [x: number, y: number, size: number];
const CYAN = [0.55, 0.9, 1],
  AMBER = [1, 0.62, 0.24],
  RED = [1, 0.2, 0.16],
  WHITE = [0.9, 0.97, 1];

export interface DockOptions {
  /** Where the crop of the picture sits, as `object-position` gives it. */
  focus: () => { x: number; y: number };
  /** The whole painting, also on an upright phone. */
  whole?: boolean;
  /** Called once everything it needs has come in. */
  onHere?: () => void;
  /** Called once the first frame stands. */
  onReady?: () => void;
  onLost?: () => void;
}

async function loadPlate(whole: boolean) {
  const image = new Image();
  await new Promise((loaded, failed) => {
    image.onload = loaded;
    image.onerror = failed;
    image.src = whole ? '/highport-plate.webp' : '/highport-plate-phone.webp';
  });
  return image;
}

function plateMap(image: HTMLImageElement) {
  const map = new Texture(image);
  map.flipY = false;
  map.colorSpace = NoColorSpace;
  map.generateMipmaps = false;
  map.minFilter = LinearFilter;
  map.needsUpdate = true;
  return map;
}

/** The living picture of the Highport dock. */
export async function createDock(canvas: HTMLCanvasElement, options: DockOptions) {
  const upright = matchMedia(UPRIGHT);
  let whole = options.whole || !upright.matches;
  const image = await loadPlate(whole);
  options.onHere?.();

  const renderer = new WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = LinearSRGBColorSpace;
  renderer.autoClear = false;
  renderer.setClearColor(0, 0);

  const crop = new Vector4(0, 0, PLATE.width, PLATE.height);
  const plate = { value: plateMap(image) };
  const held = new Vector4();
  const hold = () =>
    whole ? held.set(0, 0, PLATE.width, PLATE.height) : held.set(PHONE.x, PHONE.y, PHONE.width, PHONE.height);
  hold();
  await nextTurn();
  const built = builtMap();

  // The picture.
  const quad = new PlaneGeometry(2, 2);
  const torches = [new Vector4(), new Vector4(), new Vector4()];
  const pictureMaterial = raw(PICTURE_VERTEX, PICTURE_FRAGMENT, {
    crop: { value: crop },
    plate,
    held: { value: held },
    built: { value: built },
    size: { value: new Vector2(PLATE.width, PLATE.height) },
    limb: { value: new Vector3(LIMB.x, LIMB.y, LIMB.r) },
    sun: { value: new Vector2(...SUN) },
    star: { value: new Vector3(...SUN, 36) },
    burst: { value: new Vector4() },
    time: { value: 0 },
    bloom: { value: DAWN },
    torches: { value: torches },
  });
  const picture = new Scene();
  const backdrop = new Mesh(quad, pictureMaterial);
  backdrop.frustumCulled = false;
  picture.add(backdrop);

  // The machines, in their own buffer: colour, and what the ink needs to know.
  const eye = new Camera();
  const machines = new Scene();
  const steel = armMaterial();
  const arms: ReturnType<typeof createArm>[] = [];
  const mounts: { dispose(): void }[] = [];
  for (const plan of STATIONS) {
    const arm = createArm(plan, steel);
    arms.push(arm);
    const mount = plan.head ? createHead(plan.head, arm.radius, steel) : createCarriage(arm.radius, RUNWAY.yaw, steel);
    mounts.push(mount);
    arm.root.add(mount.root);
    machines.add(arm.root);
    await nextTurn();
  }
  const craft = shuttleShape();
  const shuttles = FLIGHTS.map(() => {
    const mesh = new Mesh(craft, steel);
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    machines.add(mesh);
    return mesh;
  });
  const place = (x: number, y: number, z: number, to = new Vector3()) => {
    const at = inScene(x, y, z);
    return to.set(at[0], -at[1], z);
  };
  const sunAt = place(SUN[0], SUN[1], 0);
  place(SUN[0], SUN[1] - 10, FAR, steel.uniforms.behind.value);
  const rails = place(RUNWAY.x, RUNWAY.y, RUNWAY.z),
    runway = createRunway(rails.y - place(RUNWAY.x, 846, RUNWAY.z).y, RUNWAY.run, steel);
  runway.root.rotation.y = -RUNWAY.yaw;
  machines.add(runway.root);
  await nextTurn();
  // The painted ship and docks hide what is behind them.
  const hide = new RawShaderMaterial({
    glslVersion: GLSL3,
    side: DoubleSide,
    vertexShader: `precision highp float; in vec3 position; uniform mat4 projectionMatrix, viewMatrix, modelMatrix;
      void main() { gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`,
    fragmentShader: `precision highp float; layout(location = 0) out vec4 a; layout(location = 1) out vec4 b;
      void main() { a = b = vec4(0.); }`,
  });
  const covers = Object.values(OUTLINES).map(({ z, points }) => {
    const shape = new ShapeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))));
    const at = shape.getAttribute('position'),
      p = new Vector3();
    for (let i = 0; i < at.count; i++) {
      place(at.getX(i), at.getY(i), z, p);
      at.setXYZ(i, p.x, p.y, p.z);
    }
    const mesh = new Mesh(shape, hide);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    machines.add(mesh);
    return mesh;
  });
  let sway = 0;
  /** From the scene to the picture. */
  const project = (p: Vector3): [number, number] => {
    const w = 1 - p.z / EYE;
    return [MID.x + (p.x - MID.x + sway * p.z) / w, MID.y + (-p.y - MID.y + TILT * p.z) / w];
  };

  const target = new WebGLRenderTarget(4, 4, { count: 2, colorSpace: NoColorSpace });
  target.textures[0].minFilter = target.textures[0].magFilter = LinearFilter;
  target.textures[1].minFilter = target.textures[1].magFilter = NearestFilter;
  const inkMaterial = raw(INK_VERTEX, INK_FRAGMENT, {
    fill: { value: target.textures[0] },
    line: { value: target.textures[1] },
    dot1: { value: new Vector2() },
    step1: { value: new Vector2() },
  });
  inkMaterial.blending = CustomBlending;
  inkMaterial.blendSrc = OneFactor;
  inkMaterial.blendDst = OneMinusSrcAlphaFactor;
  inkMaterial.transparent = true;
  const ink = new Scene();
  const inked = new Mesh(quad, inkMaterial);
  inked.frustumCulled = false;
  ink.add(inked);

  const under = createGlow(crop, 360),
    over = createGlow(crop, 700);

  // Sparks and dust.
  let seed = 7;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const sparks: { x: number; y: number; vx: number; vy: number; age: number; life: number; heat: number }[] = [];
  const dust = Array.from({ length: 46 }, () => ({
    x: random() * PLATE.width,
    y: 420 + random() * 520,
    z: 0.4 + random() * 1.6,
    p: random() * 9,
  }));
  const walk = (line: Point[]) => {
    const spans = line.slice(1).map((b, i) => Math.hypot(b[0] - line[i][0], b[1] - line[i][1]));
    const total = spans.reduce((a, b) => a + b);
    return (u: number): [number, number] => {
      let d = (((u % 1) + 1) % 1) * total,
        i = 0;
      while (i < spans.length - 1 && d > spans[i]) d -= spans[i++];
      const t = d / spans[i];
      return [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t];
    };
  };
  const ringSpots = walk(RING),
    rows = LIGHTS.map(walk);

  const at = new Vector3(),
    ahead = new Vector3(),
    up = new Vector3(),
    aside = new Vector3();

  /** The wake behind a craft: thin and white at its heart, blue at the edges. */
  function trail(
    way: Point3[],
    ease: (u: number) => number,
    u: number,
    gap: number,
    each: number,
    n: number,
    fade: number,
    wide: number,
  ) {
    let [px, py] = along(way, ease(Math.max(0, u - gap * 22)));
    for (let i = 1; i <= n; i++) {
      const [qx, qy, size] = along(way, ease(Math.max(0, u - gap * 22 - i * each)));
      const long = Math.hypot(px - qx, py - qy);
      if (long < 0.05) break;
      const dim = (1 - i / (n + 1)) ** 1.5 * fade,
        turn = Math.atan2(py - qy, px - qx),
        x = (px + qx) / 2,
        y = (py + qy) / 2;
      under.add(x, y, long / 2, (7 * size + 1) * wide, CYAN, dim * 0.42, 4, turn);
      under.add(x, y, long / 2, (2.2 * size + 0.8) * wide, WHITE, dim * 0.7, 4, turn);
      [px, py] = [qx, qy];
    }
  }

  /** When the view leans, everything turns about its own foot. That keeps it where it stands in the painting. */
  const stays = (x: number, z: number) => x - sway * z;

  /** The bridge with its lift and its lights. `roll` is where the carriage is, and `speed` how fast it goes. */
  function setRunway(time: number, roll: number, speed: number) {
    runway.root.position.set(stays(rails.x, RUNWAY_MID), rails.y, rails.z);
    const ride = (time / 19) % 2,
      up = smooth(0.12, 0.88, ride < 1 ? ride : 2 - ride);
    runway.set(roll * RUNWAY.run, up);
    runway.root.updateMatrixWorld();
    const spot = (x: number, y: number, z: number) => project(runway.root.localToWorld(at.set(x, y, z)));
    // The lamps along the rails run ahead of the carriage while it rolls.
    const moves = Math.min(1, Math.abs(speed) * 7),
      way = Math.sign(speed);
    for (let i = 0; i < 13; i++) {
      const [x, y] = spot(-52 + i * 17.6, -8, 25),
        pulse = Math.max(0, Math.sin(time * 5.5 - way * i * 0.9)) ** 3 * moves;
      over.add(x, y, 3.2 + 7 * pulse, 3.2 + 7 * pulse, moves > 0.1 ? AMBER : CYAN, 0.4 + 0.6 * pulse);
    }
    const [x, y] = spot(roll * RUNWAY.run + 40, -14, 20);
    over.add(x, y, 22, 22, AMBER, moves * (0.35 + 0.65 * Math.max(0, Math.sin(time * 7)) ** 2));
    for (const [u, v] of [
      [-62, 16],
      [168, 16],
    ]) {
      const [lx, ly] = spot(u, v, GAUGE),
        wink = 0.2 + Math.max(0, Math.sin(time * 1.9 + u)) ** 5;
      over.add(lx, ly, 13, 13, RED, wink * 0.9);
      over.add(lx, ly, 3, 3, [1, 0.75, 0.7], wink);
    }
  }

  /** How high the sun has climbed since the page was opened, from 0 to 1. */
  let climbed = 0;
  /** The sun climbs, and every so often it erupts. */
  function setSun(time: number) {
    const { star, burst, bloom } = pictureMaterial.uniforms;
    const k = smooth(0, 1, climbed);
    star.value.set(SUN[0] + 2 * k, SUN[1] + 2 - 13 * k, 35 + 8 * k);
    const since = time - ERUPTS.first,
      n = Math.floor(since / ERUPTS.every),
      age = since - n * ERUPTS.every,
      power = smooth(0, 0.7, age) * Math.exp(-Math.max(0, age - 0.5) / 1.7) * (age < 9 ? 1 : 0);
    // The light that runs out from it lives longer, or it would not get to the far side of the dock.
    const light = smooth(0, 0.7, age) * (1 - smooth(2.6, 5, age));
    burst.value.set(age, power, [0.5, -0.35, 0.95, 0.1][((n % 4) + 4) % 4], light * 0.8);
    steel.uniforms.wave.value.set(sunAt.x, sunAt.y, age * 430, light);
    steel.uniforms.dawn.value = 0.94 + 0.14 * k;
    const glare = bloom.value * (0.9 + 0.1 * Math.sin(time * 0.7)) * (1 + power * 0.9),
      [x, y] = [star.value.x, star.value.y];
    // A flare lies across it. The face itself stays readable.
    under.add(x, y, 330 + 300 * power, 90, [1, 0.6, 0.26], glare * 0.3, 3);
    over.add(x, y, 210, 210, [1, 0.46, 0.14], glare * 0.13);
  }

  /** The big arm works over the painted hatch, so it has to follow that when the view leans. */
  function follow(pose: Pose) {
    const x = Math.cos(pose.yaw) * pose.out + sway * (RUNWAY_MID - HATCH[2]),
      z = Math.sin(pose.yaw) * pose.out;
    const yaw = Math.atan2(z, x);
    pose.yaw = yaw < -Math.PI / 2 ? yaw + Math.PI * 2 : yaw;
    pose.out = Math.hypot(x, z);
  }

  function pose(time: number, dt: number) {
    under.clear();
    over.clear();
    let torch = 0;
    const roll = rollAt(time);
    setRunway(time, roll, (rollAt(time + 0.1) - roll) * 10);
    arms.forEach((arm, k) => {
      const plan = STATIONS[k],
        foot = plan.head ? plan.foot : onRails(roll);
      arm.root.position.set(stays(foot.x, plan.head ? foot.z : RUNWAY_MID), -foot.y, foot.z);
      const now = poseAt(plan.marks, ROUND, time);
      if (!plan.head) follow(now);
      const joints = solve(plan.build, now, now.tool);
      const clock = ((time % ROUND) + ROUND) % ROUND;
      const holds = plan.carries?.some(([a, b]) => clock >= a && clock < b);
      // Over the ship a box takes the slope of her deck.
      const near = 1 - smooth(980, 1260, foot.x + Math.cos(now.yaw) * now.out);
      arm.set(joints, now.grip, holds ? (Math.floor(time / ROUND) + k) % 3 : -1, (plan.lies?.fall ?? 0) * near);
      const tip = arm.tip(),
        [x, y] = project(tip);
      if (plan.tool === 'torch') {
        const on = Math.max(0, now.grip - 0.55) / 0.45;
        const burn = on * (0.62 + 0.38 * Math.sin(time * 61) * Math.sin(time * 37 + 1));
        torches[torch].set(x, y, tip.z, burn * 1.15);
        steel.uniforms.torches.value[torch].set(tip.x, tip.y, tip.z + 6, burn * 1.6);
        torch++;
        over.add(x, y, 74, 74, CYAN, burn * 0.5);
        over.add(x, y, 46, 30, WHITE, burn * 0.95, 3);
        if (dt > 0 && on > 0.3) {
          for (let n = Math.floor(dt * 95 * on + random()); n > 0; n--) {
            const turn = -Math.PI * (0.05 + random() * 1.25),
              v = 30 + random() ** 2 * 190;
            sparks.push({
              x,
              y,
              vx: Math.cos(turn) * v,
              vy: Math.sin(turn) * v,
              age: 0,
              life: 0.35 + random() ** 2 * 1.5,
              heat: random(),
            });
          }
        }
      } else if (plan.tool === 'lamp') {
        const [ex, ey] = project(arm.wristAt(at));
        const long = Math.hypot(x - ex, y - ey) || 1,
          turn = Math.atan2(y - ey, x - ex);
        const reach = 178,
          shine = now.grip * (0.93 + 0.07 * Math.sin(time * 9));
        over.add(
          x + ((x - ex) / long) * reach * 0.5,
          y + ((y - ey) / long) * reach * 0.5,
          reach / 2,
          46,
          CYAN,
          shine * 0.62,
          2,
          turn,
        );
        over.add(x, y, 26, 26, WHITE, shine * 0.75);
      }
      // Lamps on the joints, and a red one that says: this arm swings.
      const s = plan.build.upper / 240;
      const [bx, by] = project(arm.elbowAt(at));
      const wink = Math.max(0, Math.sin(time * 3.6 + k * 1.7)) ** 6;
      over.add(bx, by - 30 * s, 26 * s + 5, 26 * s + 5, RED, wink * 0.95);
      over.add(bx, by - 30 * s, 5 * s + 1.5, 5 * s + 1.5, WHITE, wink * 0.7);
      over.add(bx, by, 34 * s, 34 * s, AMBER, 0.3);
      const [wx, wy] = project(arm.wristAt(at));
      over.add(wx, wy, 26 * s, 26 * s, AMBER, 0.28);
    });

    FLIGHTS.forEach((flight, k) => {
      const craftMesh = shuttles[k];
      const t = (((time - flight.start) % flight.period) + flight.period) % flight.period;
      const u = t / flight.takes;
      craftMesh.visible = u < 1;
      if (u >= 1) return;
      const ease = (v: number) => v * (0.72 + 0.28 * v);
      const [x, y, size] = along(flight.way, ease(u)),
        [x2, y2, size2] = along(flight.way, ease(Math.min(1, u + 0.012)));
      // Far craft pass behind the arms.
      const z = FAR + Math.min(1, size) * 60;
      const w = 1 - z / EYE;
      place(x, y, z, at);
      ahead.set(x2 - x, y - y2, (size2 - size) * 420).normalize();
      const [x0, y0] = along(flight.way, ease(Math.max(0, u - 0.03)));
      const bend = Math.atan2((x2 - x) * (y - y0) - (y2 - y) * (x - x0), (x2 - x) * (x - x0) + (y2 - y) * (y - y0));
      aside.set(0, 1, 0).cross(ahead).normalize().negate();
      up.copy(aside).cross(ahead).normalize();
      if (up.y < 0) {
        up.negate();
        aside.negate();
      }
      up.addScaledVector(aside, Math.max(-0.8, Math.min(0.8, bend * 5)) + 0.25).normalize();
      aside.copy(ahead).cross(up).normalize();
      up.copy(aside).cross(ahead).normalize();
      const big = size * w * 0.92 * Math.min(1, 0.2 + u * 14);
      craftMesh.matrix
        .makeBasis(ahead, up, aside)
        .scale(ahead.set(big, big, big))
        .setPosition(at);
      craftMesh.matrixWorldNeedsUpdate = true;
      const fade = Math.min(1, u * 9, (1 - u) * 9);
      const heading = Math.atan2(y2 - y, x2 - x),
        tail = { x: x - Math.cos(heading) * 26 * size, y: y - Math.sin(heading) * 26 * size };
      trail(flight.way, ease, u, 0.0011, 0.0085, 14, fade, 1);
      under.add(tail.x, tail.y, 34 * size, 34 * size, CYAN, 0.75 * fade);
      under.add(tail.x, tail.y, 13 * size, 13 * size, WHITE, 0.8 * fade);
    });

    const climb = ((((time - LAUNCH.start) % LAUNCH.period) + LAUNCH.period) % LAUNCH.period) / LAUNCH.takes;
    if (climb < 1) {
      const speed = (v: number) => v * v * (1.5 - 0.5 * v);
      const [x, y, size] = along(LAUNCH.way, speed(climb));
      const fade = Math.min(1, climb * 6, (1 - climb) * 3);
      trail(LAUNCH.way, speed, climb, 0, 0.016, 22, fade, 0.62);
      under.add(x, y, 26 * size + 4, 26 * size + 4, AMBER, fade * 0.6);
      under.add(x, y, 13 * size + 5, 9 * size + 3, WHITE, fade, 3);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.age += dt;
      if (s.age > s.life) {
        sparks.splice(i, 1);
        continue;
      }
      s.vy += 120 * dt;
      s.vx *= 1 - 0.9 * dt;
      s.vy *= 1 - 0.5 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      const left = 1 - s.age / s.life,
        v = Math.hypot(s.vx, s.vy);
      const hot = left * left;
      over.add(
        s.x,
        s.y,
        1.6 + v * 0.03,
        1.15 + 0.5 * left,
        [1, 0.45 + 0.5 * hot, 0.16 + 0.84 * hot],
        Math.min(1, left * 2.2) * (0.7 + 0.5 * s.heat),
        1,
        Math.atan2(s.vy, s.vx),
      );
      if (s.heat > 0.8) over.add(s.x, s.y, 7, 7, AMBER, left * 0.3);
    }
    if (sparks.length > 260) sparks.splice(0, sparks.length - 260);

    // Steam from the valves: a hiss, a plume that widens, and it is gone.
    VENTS.forEach(([x, y, way], k) => {
      const t = (((time + k * 3.7) % 11) + 11) % 11;
      for (let i = 0; i < 9; i++) {
        const age = (t - i * 0.13) / 2.1;
        if (age <= 0 || age >= 1) continue;
        const far = 46 * (1 - (1 - age) ** 2),
          r = 2.5 + 15 * age;
        under.add(
          x + way * far + Math.sin(i * 2.4 + k) * 5 * age,
          y - far * 0.34 - age * age * 9,
          r * 1.25,
          r,
          [0.62, 0.76, 0.95],
          0.3 * (1 - age) ** 1.5 * Math.min(1, age * 8),
        );
      }
    });
    BEACONS.forEach(([x, y], i) => {
      const wink = 0.18 + Math.max(0, Math.sin(time * 1.9 + i * 2.3)) ** 5;
      under.add(x, y, 15, 15, RED, wink * 0.95);
      under.add(x, y, 3.4, 3.4, [1, 0.75, 0.7], wink);
    });
    JETS.forEach(([x, y], i) => {
      const push = 0.72 + 0.16 * Math.sin(time * 23 + i * 2) + 0.12 * Math.sin(time * 9.1 + i);
      under.add(x - 7, y + 26, 30, 17, CYAN, push * 0.85, 2, Math.PI / 2 + 0.28);
      under.add(x, y, 17, 17, CYAN, push * 0.7);
    });
    // A pulse runs down each row of lights.
    rows.forEach((spot, k) => {
      const n = k > 1 ? 7 : 15;
      for (let i = 0; i <= n; i++) {
        const [x, y] = spot((i / n) * 0.999),
          pulse = Math.max(0, 1 - Math.abs((((time * 0.42 + k * 0.3) % 1) * 1.5 - 0.25 - i / n) * 5));
        under.add(x, y, 2.6 + 6 * pulse, 2.6 + 6 * pulse, CYAN, 0.35 + 0.65 * pulse);
      }
    });
    // Trams on the ring, both ways.
    for (let i = 0; i < 15; i++) {
      const way = i % 2 ? 1 : -1,
        u = i / 15 + (way * time) / (74 + (i % 4) * 13);
      const [x, y] = ringSpots(u),
        far = Math.min(1, Math.max(0.12, (x - 330) / 500));
      under.add(x, y + way * 1.6, 9 * far + 3, 2.6 * far + 0.7, i % 3 ? CYAN : WHITE, 0.95 * far);
    }
    for (const d of dust) {
      const x = ((d.x + time * 5 * d.z) % (PLATE.width + 40)) - 20,
        y = d.y + Math.sin(time * 0.23 * d.z + d.p) * 16;
      over.add(
        x + sway * 160 * d.z,
        y,
        1.1 + d.z * 0.9,
        1.1 + d.z * 0.9,
        CYAN,
        0.16 + 0.16 * Math.sin(time * 0.9 + d.p * 5),
      );
    }
    setSun(time);
    under.ready();
    over.ready();
  }

  // How fine the canvas is, against the picture. A slow machine gets less.
  let quality = 1;
  function resize() {
    const box = canvas.getBoundingClientRect();
    const width = canvas.clientWidth || box.width,
      height = canvas.clientHeight || box.height;
    if (!width || !height) return false;
    const cut = coverCrop({ width, height }, options.focus());
    crop.set(cut.x, cut.y, cut.width, cut.height);
    const fine = Math.min(cut.scale * Math.min(window.devicePixelRatio || 1, 2), 1.3) * quality;
    const w = Math.max(2, Math.round(cut.width * fine)),
      h = Math.max(2, Math.round(cut.height * fine));
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    const finer = Math.max(1, 1.95 * quality);
    target.setSize(Math.round(cut.width * finer), Math.round(cut.height * finer));
    inkMaterial.uniforms.dot1.value.set(1 / cut.width, 1 / cut.height);
    inkMaterial.uniforms.step1.value.set(1 / w, 1 / h);
    return true;
  }

  function look() {
    const { x, y, z: w, w: h } = crop;
    const ax = ((MID.x - x) * 2) / w - 1,
      ay = 1 - ((MID.y - y) * 2) / h;
    // prettier-ignore
    eye.projectionMatrix.set(
      2 / w, 0, (sway * 2) / w - ax / EYE, ax - (MID.x * 2) / w,
      0, 2 / h, (-TILT * 2) / h - ay / EYE, ay + (MID.y * 2) / h,
      0, 0, -1 / 1000, 0,
      0, 0, -1 / EYE, 1,
    );
    eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
  }

  function draw() {
    look();
    renderer.setRenderTarget(target);
    renderer.clear();
    renderer.render(machines, eye);
    renderer.setRenderTarget(null);
    renderer.render(picture, eye);
    renderer.render(under.scene, eye);
    renderer.render(ink, eye);
    renderer.render(over.scene, eye);
  }

  let time = POSTER,
    last = 0,
    frame = 0,
    running = false,
    gone = false,
    lean = 0,
    age = 0,
    ready = false;

  // Slow frames make the picture coarser. If that does not help, the browser
  // is holding the frames back to save power, and the picture stays fine.
  let frames = 0,
    spent = 0,
    before = 0,
    settled = false;
  function pace(ms: number) {
    if (settled || ms > 200) return;
    spent += ms;
    if (++frames < 45) return;
    const mean = spent / frames;
    frames = spent = 0;
    if (before && mean > before * 0.88) {
      quality = Math.min(1, quality / 0.75);
      settled = true;
    } else if (mean > 24 && quality > 0.5) {
      before = mean;
      quality *= 0.75;
    } else {
      before = 0;
      return;
    }
    resize();
  }

  function step(dt: number, show = true) {
    time += dt;
    // The view never quite stands still.
    sway += (lean + 0.02 * Math.sin(time * 0.24) - sway) * Math.min(1, dt * 2.4);
    const { uniforms } = pictureMaterial;
    uniforms.time.value = time;
    uniforms.bloom.value = Math.min(1, uniforms.bloom.value + dt / 9);
    climbed = Math.min(1, climbed + dt / 24);
    pose(time, dt);
    if (show) draw();
  }

  function tick(now: number) {
    frame = 0;
    if (!running || gone) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
    if (last) pace(now - last);
    last = now;
    // It takes over from the still picture in the same pose, and sets off gently: otherwise every arm is there twice.
    age += dt;
    step(dt * MathUtils.smoothstep(age, 0.25, 1.9));
    if (!ready) {
      ready = true;
      options.onReady?.();
    }
    frame = requestAnimationFrame(tick);
  }

  const observer = new ResizeObserver(() => {
    if (resize() && ready && !frame) step(0);
  });
  observer.observe(canvas);
  const lost = (event: Event) => {
    event.preventDefault();
    running = false;
    options.onLost?.();
  };
  canvas.addEventListener('webglcontextlost', lost);
  // A phone that is laid on its side shows more than the copy for phones has.
  const turned = async () => {
    if (whole || upright.matches) return;
    const wider = await loadPlate(true).catch(() => undefined);
    if (gone || whole || !wider) return;
    plate.value.dispose();
    plate.value = plateMap(wider);
    whole = true;
    hold();
    if (ready && !frame) step(0);
  };
  upright.addEventListener('change', turned);
  turned();
  resize();

  return {
    /** Runs only while somebody can see it. */
    run(on: boolean) {
      if (running === on || gone) return;
      running = on;
      last = 0;
      if (on && !frame) frame = requestAnimationFrame(tick);
    },
    /** The pointer, from -1 at the left to 1 at the right. The machines lean with it. */
    lean(x: number) {
      lean = x * 0.08;
    },
    /** One given moment, for the still picture and for looking at the work. */
    show(moment: number, lead = 2.5, bloom = 1) {
      sparks.length = 0;
      seed = 7;
      time = moment - lead;
      sway = 0;
      for (let i = 0; i < lead * 30; i++) step(1 / 30, false);
      pictureMaterial.uniforms.bloom.value = bloom;
      climbed = bloom > DAWN ? 1 : 0;
      step(0);
    },
    dispose() {
      gone = true;
      running = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener('webglcontextlost', lost);
      for (const thing of [...arms, ...mounts, runway]) thing.dispose();
      for (const cover of covers) cover.geometry.dispose();
      craft.dispose();
      hide.dispose();
      steel.dispose();
      quad.dispose();
      pictureMaterial.dispose();
      inkMaterial.dispose();
      under.dispose();
      over.dispose();
      upright.removeEventListener('change', turned);
      plate.value.dispose();
      built.dispose();
      target.dispose();
      renderer.dispose();
    },
  };
}
export type Dock = Awaited<ReturnType<typeof createDock>>;

/** Makes public/highport.webp again, the still that stands before the scene
 * does. Call it from the console of the dev server when the arms have changed, and
 * run scripts/homepage-phone-pictures.ts after it. */
export async function stillPicture() {
  const canvas = document.createElement('canvas');
  canvas.style.cssText = `position:fixed;inset:0 auto auto 0;width:${PLATE.width}px;height:${PLATE.height}px;opacity:0`;
  document.body.append(canvas);
  const dock = await createDock(canvas, { whole: true, focus: () => ({ x: 0.5, y: 0.5 }) });
  dock.show(POSTER, 4, DAWN);
  const still = new OffscreenCanvas(PLATE.width, PLATE.height),
    ctx = still.getContext('2d')!;
  ctx.imageSmoothingQuality = 'high';
  // In the same turn as the drawing, while the canvas still has it.
  ctx.drawImage(canvas, 0, 0, PLATE.width, PLATE.height);
  dock.dispose();
  canvas.remove();
  return still.convertToBlob({ type: 'image/webp', quality: 0.9 });
}
