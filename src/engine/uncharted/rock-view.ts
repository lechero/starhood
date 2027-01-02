import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh,
  Matrix4, MeshStandardMaterial, PerspectiveCamera, PointLight, Points, Quaternion, Scene, ShaderMaterial, Sprite, SpriteMaterial, Vector3, type Texture,
} from 'three';
import { TAU } from '~/lib/astro/constants';
import { groundUnder, rockForm, roomScale, VAST, type RockForm } from '~/lib/uncharted/rock-form';
import { overWorks, plots, terraced } from '~/lib/uncharted/base-ground';
import { rockInks } from '~/lib/uncharted/rock-look';
import { docks, hasSlip, type SiteLook, type SiteShot } from '~/lib/uncharted/rock-site';
import type { RigId } from '~/lib/uncharted/drill-types';
import { groundOf } from '~/lib/uncharted/rock-veins';
import { isRemote, regions, type Rock } from '~/lib/uncharted/rocks';
import { roll, type RoomId } from '~/lib/uncharted/types';
import { livingSol } from '~/lib/world/system';
import type { InteriorFrame } from '../aurora/interior/view';
import { OrbitInput } from '../camera';
import { disposeModel } from '../outposts/parts';
import { shipOrbit } from '../ship-transit';
import { planet } from '../ship-worlds';
import { createSky } from '../sky';
import type { Caller } from '~/lib/uncharted/company-callers';
import type { HullId } from '~/lib/uncharted/old-hulls';
import { mapHit, type MapHit } from '../ship-rendezvous';
import { makeBase } from './base-works';
import { cradleShot, DOCK_AT } from './fab-dock';
import { companyCraft, type CompanyCraft } from './company-craft';
import { roadsOff } from './company-places';
import { makePlume } from './comet-tail';
import { makeGlowTexture } from '../textures';
import { handheld } from '../turns';
import { makeLanders } from './landers';
import { clamp, ease, groundMesh } from './rock-ground';
import { makeDrillRig } from './drill-rigs';
import { makeCut, makePods, makeRoom, makeTug, PODS, stand, type RoomModel } from './rock-works';
import { makeScouts } from './scouts';
import { LAUNCH, liftOff, makeSlip, SLIP_REACH, type Slip } from './slip-works';
import { makeWren } from './wren';

// Her rock in the main view, in metres: the lump itself under its own sky, the
// rig, the rooms and whoever is at work on it. It draws with the deck's own
// renderer, and stands on the rock: the sun, the stars and the world go round.

/** Where the sun and the world stand when the light is good, and what the sky turns about. */
const UP = new Vector3(0, 0, 1),
  SUN = new Vector3(-0.84, -0.34, 0.42).normalize(),
  WORLD = new Vector3(0.2, 0.95, 0.19).normalize(),
  // Where she lies with us aboard: behind whoever looks at the rock first.
  SHIP = new Vector3(-0.5, -0.82, 0.28).normalize(),
  AXLE = new Vector3(0.12, 0.74, 0.66).normalize();
const FOV = 42, SHIP_HIT = 'ship:', BASE_HIT = 'base';
/** How far one sees past a rock of the belt. Round one of kilometres the sky stands as many times farther off. */
const SIGHT = 30_000, WIDE = 900;

// ── Loose stones ───────────────────────────────────────────────────────

function stones(form: RockForm, rock: Rock, material: MeshStandardMaterial) {
  const mesh = new InstancedMesh(new IcosahedronGeometry(1, 2), material, form.stones.length);
  const shape = mesh.geometry.attributes.position;
  for (let i = 0; i < shape.count; i++) {
    const k = 0.84 + 0.3 * Math.abs(Math.sin(shape.getX(i) * 4.1 + shape.getY(i) * 7.3 + shape.getZ(i) * 5.7));
    shape.setXYZ(i, shape.getX(i) * k, shape.getY(i) * k, shape.getZ(i) * k * 0.8);
  }
  mesh.geometry.computeVertexNormals();
  const ink = new Color(rockInks[rock.cls].rock), colors = new Float32Array(shape.count * 3);
  for (let i = 0; i < shape.count; i++) ink.toArray(colors, 3 * i);
  mesh.geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const m = new Matrix4(), q = new Quaternion(), at = new Vector3(), size = new Vector3(), way = new Vector3();
  form.stones.forEach((s, i) => {
    q.setFromAxisAngle(way.set(Math.sin(i), Math.cos(i * 1.7), Math.sin(i * 2.3)).normalize(), i * 1.9);
    mesh.setMatrixAt(i, m.compose(at.set(...s.at), q, size.set(s.r * 1.25, s.r, s.r * 0.9)));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

// ── Dust: with no air to hold it, every grain flies straight until it is out of the light ──

function makeDust(count: number, tint: string) {
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('seed', new BufferAttribute(seeds, 4));
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { time: { value: 0 }, flow: { value: 0 }, way: { value: new Vector3(0, 0, 1) }, tint: { value: new Color(tint) }, sun: { value: 1 }, px: { value: 1 }, wide: { value: 0.5 } },
    vertexShader: `
      attribute vec4 seed; uniform float time,px,flow,wide; uniform vec3 way; varying float a;
      void main(){
        float t=fract(time*(.1+.12*seed.w)+seed.x);
        float turn=seed.y*6.2832;
        vec3 side=normalize(cross(way,abs(way.z)>.8?vec3(1.,0.,0.):vec3(0.,0.,1.))), other=cross(way,side);
        float lean=wide*sqrt(seed.z);
        vec3 d=normalize(way+lean*(side*cos(turn)+other*sin(turn)));
        vec3 p=d*t*(16.+34.*seed.w)+(side*cos(turn)+other*sin(turn))*(1.+1.6*seed.z);
        vec4 v=modelViewMatrix*vec4(p,1.);
        a=(1.-t)*(1.-t)*smoothstep(0.,.05,t)*step(seed.x*.96,flow);
        gl_PointSize=clamp(px*(.24+1.5*t)*(.4+seed.z)/-v.z,1.5,60.);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform vec3 tint; uniform float sun; varying float a;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        float s=smoothstep(1.,.1,d)*a*.8;
        if(s<.004)discard;
        gl_FragColor=vec4(tint*(.16+1.25*sun),s);
        #include <colorspace_fragment>
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return { points, uniforms: material.uniforms };
}

// ── What a comet gives off: jets where the sun is on it, a haze round it, and the two tails behind it ──

const JETS = 9;
function makeBreath(rock: Rock, form: RockForm, dot: Texture) {
  const root = new Group(), half = rock.metres / 2;
  const jets = Array.from({ length: JETS }, (_, i) => {
    const r = (what: string) => roll(rock.id, 'jet', i, what), jet = makePlume('jet', i % 3 ? '#e4eef2' : '#bfeaff');
    // None under the works, where a kitchen would stand on it.
    const a = TAU * ((i + 0.6 * r('a')) / JETS), z = -0.5 + 1.25 * r('z'), flat = Math.sqrt(1 - z * z);
    const at = new Vector3(...form.at(Math.cos(a) * flat, Math.sin(a) * flat, z)), up = at.clone().normalize();
    jet.mesh.position.copy(at);
    jet.uniforms.way.value.copy(up);
    jet.uniforms.bend.value.set(r('x') - 0.5, r('y') - 0.5, r('w') - 0.5).multiplyScalar(0.3);
    jet.uniforms.len.value = half * (0.7 + 1.1 * r('len'));
    jet.uniforms.root.value = 0.012;
    jet.uniforms.wide.value = 0.16 + 0.12 * r('wide');
    jet.uniforms.own.value = 20 * r('own');
    root.add(jet.mesh);
    return { jet, up, bright: 0.24 + 0.3 * r('bright'), lit: 0 };
  });
  const haze = new Sprite(new SpriteMaterial({ map: dot, color: 0x8fd4e6, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.16 }));
  haze.scale.setScalar(rock.metres * 4.4);
  const gas = makePlume('gas', '#5ea6f5'), dust = makePlume('dust', '#e8cfa6');
  gas.uniforms.len.value = half * 11;
  gas.uniforms.root.value = dust.uniforms.root.value = 0.1;
  gas.uniforms.wide.value = 0.16;
  gas.uniforms.dim.value = 0.2;
  dust.uniforms.len.value = half * 8;
  dust.uniforms.wide.value = 0.26;
  dust.uniforms.dim.value = 0.16;
  root.add(haze, gas.mesh, dust.mesh);
  const all = [gas, dust, ...jets.map((j) => j.jet)];
  return {
    root,
    /** Where the sun stands now, and the clock. A jet dies down when its ground turns into the night, and not at once. */
    blow(toSun: Vector3, clock: number, strength: number) {
      for (const tail of [gas, dust]) tail.uniforms.way.value.copy(toSun).negate();
      dust.uniforms.bend.value.set(toSun.y, -toSun.x, 0.1).multiplyScalar(0.4);
      for (const j of jets) {
        const lit = clamp(j.up.dot(toSun) * 2.2 + 0.35, 0, 1);
        j.lit += (lit - j.lit) * (clock ? 0.04 : 1);
        j.jet.uniforms.dim.value = j.bright * j.lit * strength;
      }
      for (const one of all) one.uniforms.time.value = clock;
    },
    dispose() {
      for (const one of all) one.dispose();
      haze.material.dispose();
      root.removeFromParent();
    },
  };
}

// ── The view ───────────────────────────────────────────────────────────

export interface RockPicture {
  look: SiteLook;
  shot: SiteShot;
  /** Our own ships that lie here, come in or leave, and the second it is. */
  ships: readonly Caller[];
  now: number;
  /** While hours go by at once: how far through them it is, and how many. */
  skip?: { share: number; hours: number };
  /** A great day at the base, filmed: a hull leaves the slip, or the lights of a town go on. The same object from the first frame to the last. */
  day?: { kind: 'hull' | 'town'; name: string; hull?: HullId; over: () => void };
  /** The camera goes by itself meanwhile, until the captain takes it. */
  steers?: boolean;
  /** Screen pixels taken up over and under the picture, by what lies on it. */
  clear: { top: number; bottom: number };
}
/** Seconds of a town that puts its lights on. */
const LIGHTS = 12;
/** How bright the lamps of a base are as it becomes a town: out, a few tries, and on. */
export const lightsOn = (seconds: number) => (seconds < 1.3 ? 0.03 : seconds < 2.8 ? (Math.sin(seconds * 31) * Math.sin(seconds * 13) > 0.1 ? 0.75 : 0.08) : 1);

/** Where our ships lie off a rock: behind it, wherever one stands. */
function lanesOff(form: Parameters<typeof roadsOff>[0], back: number) {
  const list = roadsOff(form, back);
  return { low: list, high: list, lee: list, under: list };
}
export function rockView(el: HTMLElement, read: () => RockPicture | undefined, wake: () => void) {
  const light = handheld();
  const scene = new Scene(),
    camera = new PerspectiveCamera(FOV, 1, 0.8, SIGHT);
  const input = new OrbitInput(el, wake),
    resize = new ResizeObserver(wake);
  resize.observe(el);
  input.minDistance = 0.3;
  const sun = new DirectionalLight(0xfff1dc, 4.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.16;
  let odd = false, filmed: RockPicture['day'], film = 0, lee = 0;
  const fill = new HemisphereLight(0x9fc4ff, 0x2a2f3a, 0.3),
    // What the world overhead throws back of the sun.
    shine = new DirectionalLight(0xbfd2ea, 0.34);
  // Lamps: one on the rig and one on whatever is looked at or cut. Always as many, so the ground keeps one shader.
  const lamps = [new PointLight(0xffeccc, 0, 130, 1.5), new PointLight(0xffb45a, 0, 110, 1.5)];
  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.group.scale.setScalar(210);
  sky.setOpacity(0.9);
  const heavens = new Group(),
    glare = new Sprite(new SpriteMaterial({ map: dot, color: 0xfff0d2, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  glare.scale.setScalar(1900);
  glare.position.copy(SUN).multiplyScalar(14_000);
  heavens.add(sky.group, glare);
  scene.add(sun, sun.target, fill, shine, heavens, ...lamps);

  let host: { world: ReturnType<typeof planet>; id: string } | undefined;
  let site: ReturnType<typeof build> | undefined;
  /** The paint is mixed while the ship is still to be seen: a rock comes into view when the graphics card is ready for it. */
  let mixed: 'no' | 'soon' | 'yes' = 'no', left = false;
  let shot = '', range = 0, swing = 0, turned = 0, clock = 0, run = 0, skipping: { turns: number } | undefined, last = 0;
  /** The way a camera looks at a place from outside. */
  const bearing = (p: Vector3) => Math.atan2(p.x, -p.y);
  /** The drone the camera stands beside, which way is up there, and how far the camera has leaned that way. */
  let watched: ReturnType<ReturnType<typeof makeLanders>['facing']> | undefined;
  const upright = new Quaternion(), lean = new Quaternion(), back_ = new Quaternion(), aim = new Matrix4();
  /** What can be tapped, from the middle of the picture. */
  let hits: MapHit[] = [];
  const toCamera = new Vector3(), was = new Vector3(), pivot = new Vector3(), target = new Vector3(), toSun = new Vector3(), toWorld = new Vector3(), v = new Vector3(), w = new Vector3();

  function build(rock: Rock, based: boolean) {
    // The ground is made level for the works of a base, before the first of them is cut.
    const bare = rockForm(rock), on = based ? plots(bare, rock.metres) : [], form = based ? terraced(bare, on) : bare, root = new Group();
    const scouts = makeScouts(based ? { ...form, ...overWorks(form, on) } : form, dot), landers = makeLanders(form, groundOf(rock).signs.map((s) => s.way), dot);
    const ground = groundMesh(rock, form, light ? 34 : 54, scouts.scan, landers.echo);
    ground.receiveShadow = ground.castShadow = true;
    const loose = stones(form, rock, ground.material);
    const top = new Group();
    top.position.z = form.top;
    const rig = makeDrillRig(), pods = makePods(new Color(rockInks[rock.cls].edge).getHex()), cut = makeCut();
    // A Wren takes the light of the scene she stands in.
    const skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, side: DoubleSide });
    const wren = makeWren(skin);
    wren.root.traverse((o) => { o.castShadow = true; });
    const dust = makeDust(light ? 260 : 620, rockInks[rock.cls].edge), spray = makeDust(light ? 220 : 480, rockInks[rock.cls].edge);
    top.add(rig.root, pods, dust.points);
    cut.root.add(spray.points);
    root.add(ground, loose, top, cut.root, wren.root, scouts.root, landers.root);
    scene.add(root);
    const breath = rock.cls === 'K' ? makeBreath(rock, form, dot) : undefined;
    if (breath) root.add(breath.root);
    // On kilometres of ground the works are a speck. A lamp over them says where they are.
    const beacon = rock.metres >= VAST ? new Sprite(new SpriteMaterial({ map: dot, color: 0xffc46b, blending: AdditiveBlending, depthWrite: false, transparent: true })) : undefined;
    if (beacon) root.add(beacon);
    const scale = roomScale(rock.metres), base = based ? makeBase(form, on, scale) : undefined;
    if (base) root.add(base.root);
    // Our ships stand off behind it, in the light of this sun.
    const hull = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.12, side: DoubleSide }), lanes = lanesOff(form, based ? SLIP_REACH : 0);
    return {
      rock, form, root, based, base, plots: on, hull, lanes, top, kind: undefined as RigId | undefined, reach: based ? SLIP_REACH : 0, ships: undefined as CompanyCraft | undefined, slip: undefined as Slip | undefined, rig, pods, cut, wren, scouts, landers, breath, beacon, out: clock, dust, spray, scale, tug: undefined as (ReturnType<typeof makeTug> & { flare: Sprite }) | undefined, rooms: new Map<RoomId, RoomModel & { lit: number }>(),
      dispose() {
        for (const room of this.rooms.values()) disposeModel(room.root);
        wren.root.removeFromParent();
        wren.dispose();
        skin.dispose();
        scouts.dispose();
        landers.dispose();
        breath?.dispose();
        beacon?.material.dispose();
        this.slip?.dispose();
        base?.dispose();
        this.ships?.root.removeFromParent();
        this.ships?.dispose();
        hull.dispose();
        this.tug?.flare.material.dispose();
        pods.dispose();
        loose.dispose();
        for (const d of [dust, spray]) {
          d.points.geometry.dispose();
          d.points.material.dispose();
        }
        disposeModel(root);
      },
    };
  }
  /** What the camera looks at, from where and from how far. */
  function frame(s: NonNullable<typeof site>, to: SiteShot, bare: boolean) {
    upright.identity();
    if (to === 'rock') {
      // A ship on the slip stands higher than most rocks are.
      const high = s.slip ? s.slip.place.floor + s.slip.place.height : 0;
      return { at: target.set(0, 0, Math.max(s.form.half[2] * 0.12, (high + 34 - s.form.half[2]) * 0.5)), az: -0.42, polar: 1.3, range: Math.max(s.rock.metres * 1.5, (high + s.form.half[2]) * 1.72) };
    }
    if (to === 'base') return { at: target.set(0, -9, s.form.top - 1), az: -0.34, polar: 1.04, range: 132 + 48 * s.scale };
    if (to === 'slip' && s.slip) return { at: target.set(0, s.slip.place.y, s.slip.place.floor + s.slip.place.height * 0.46), az: -0.62, polar: 1.28, range: s.slip.place.height * 1.62 };
    if (to === 'slip') to = 'works';
    if (to === 'cradle') return { ...cradleShot, at: target.set(DOCK_AT[0], DOCK_AT[1], s.form.top + DOCK_AT[2] + 4.4) };
    // Beside a scout and a little behind her, with the ground she scans beyond.
    if (to === 'scouts') return { at: target.copy(s.scouts.first), az: bearing(s.scouts.first) + 0.62, polar: 1.16, range: 21 };
    if (to === 'drones') {
      // The one in the best light when we come to look, seen from the ground beside it. Up is what is up for the drone.
      if (watched?.on === undefined || shot !== to) watched = s.landers.facing(toSun);
      if (!watched) return { at: target.set(0, 0, s.form.half[2] * 0.12), az: -0.42, polar: 1.3, range: s.rock.metres * 1.5 };
      upright.setFromUnitVectors(UP, watched.up);
      v.copy(toSun).applyQuaternion(back_.copy(upright).invert());
      return { at: target.copy(watched.at).addScaledVector(watched.up, 1.35), az: bearing(v) + 0.75, polar: 1.08, range: 13 };
    }
    // A Wren on bare ground is smaller than a rig.
    if (bare && to === 'works') return { at: target.set(0, 0, s.form.top + 7), az: -0.45, polar: 1.4, range: 62 };
    if (to === 'works' || to === 'shaft') return { at: target.set(0, 0, s.form.top + 17), az: to === 'works' ? -0.3 : 0.34, polar: 1.43, range: to === 'works' ? 92 : 78 };
    const { at, out } = s.form.door(to);
    const level = to === 'watch' ? 6 : to === 'dock' ? 3 : 1;
    return { at: target.set(at[0], at[1], at[2] + level * s.scale), az: Math.atan2(out[0], -out[1]) + (at[0] < 0 ? -0.3 : 0.3), polar: 1.3, range: 84 * s.scale };
  }
  const render: InteriorFrame = (renderer, dt, reduced) => {
    const rect = el.getBoundingClientRect(), picture = read();
    if (!rect.width || !rect.height || !picture) return false;
    const { look, skip, day: great } = picture;
    if (great !== filmed) {
      filmed = great;
      film = lee = 0;
    } else if (filmed) {
      film += Math.min(dt, 0.1);
      if (film > (filmed.kind === 'hull' ? LAUNCH : LIGHTS)) filmed.over();
    }
    if (site?.rock.id !== look.rock.id || site.based !== !!look.base) {
      const same = site?.rock.id === look.rock.id;
      site?.dispose();
      site = build(look.rock, !!look.base);
      if (!same) {
        shot = '';
        mixed = 'no';
        // One heavy thing a frame: the world beside it has the next.
        return true;
      }
    }
    const s = site, { form } = s, near = regions[look.rock.region];
    // Out on the long belt there is no world beside a rock, only the dark.
    const body = livingSol.bodies.find((b) => b.id === near.near);
    if (host?.id !== body?.id) {
      host?.world.pole.removeFromParent();
      host?.world.dispose();
      host = undefined;
      if (body) {
        const world = planet(body, wake);
        world.pole.rotation.x = Math.PI / 2;
        heavens.add(world.pole);
        host = { world, id: body.id };
      }
    }
    shine.visible = !!host;
    if (mixed !== 'yes') {
      if (mixed === 'no') {
        const shadows = renderer.shadowMap.enabled, done = () => { mixed = 'yes'; if (!left) wake(); };
        mixed = 'soon';
        renderer.shadowMap.enabled = true;
        renderer.compileAsync(scene, camera).then(done, done);
        renderer.shadowMap.enabled = shadows;
      }
      return true;
    }
    const vast = Math.max(1, s.rock.metres / WIDE), cold = isRemote(near.near);
    heavens.scale.setScalar(vast);
    camera.far = SIGHT * vast;
    // Past Neptune the sun is a star that hurts to look at. It lights the ground as well as the eye can use it, and no more.
    glare.scale.setScalar(cold ? 620 : 1900);
    sun.color.setHex(cold ? 0xf3f6ff : 0xfff1dc);
    fill.intensity = cold ? 0.2 : 0.3;
    const beat = reduced ? 0 : Math.min(dt, 0.1);
    clock += beat;

    // ── The sky: still while one looks, and round while hours go by. It turns more often than this, but nobody could look at that ──
    if (skip && !skipping) skipping = { turns: skip.hours > 30 ? 2 : 1 };
    if (!skip) skipping = undefined;
    turned = skip && skipping && !reduced ? TAU * skipping.turns * ease(clamp(skip.share, 0, 1)) : 0;
    heavens.quaternion.setFromAxisAngle(AXLE, -turned);
    toSun.copy(SUN).applyQuaternion(heavens.quaternion);
    toWorld.copy(WORLD).applyQuaternion(heavens.quaternion);
    const day = ease(clamp(toSun.z * 2.4 + 0.5, 0, 1));
    // At the distance of the region, and the size it is there.
    const far = 11_000;
    host?.world.pole.position.copy(WORLD).multiplyScalar(far);
    if (body) host?.world.pole.scale.setScalar((far * body.radiusKm) / (near.far * 1000));
    sun.intensity = (cold ? 3.3 : 4.6) * clamp(toSun.z * 5 + 0.6, 0, 1);
    shine.position.copy(toWorld).multiplyScalar(100);

    // One that was stopped out here is still warm enough to smoke, and close to the sun it pours.
    s.breath?.blow(toSun, reduced ? 0 : clock, near.comet === 'free' ? 1.5 : 0.8);

    // ── What stands there ──
    const kind = look.drill?.rig, held = !!look.drill?.stuck;
    if (s.kind !== kind) {
      // Another drill was ordered, and the old one is taken away.
      disposeModel(s.rig.root);
      s.rig = makeDrillRig(s.kind = kind);
      s.top.add(s.rig.root);
    }
    const hang = form.top + s.rig.raise(look.rig);
    const working = look.drilling && !look.cutting, pace = working ? clamp(look.drill?.pace ?? 1, 0.4, 2) : 1;
    // A hold is filled in many trips. Two of them are enough to see in one skip, and who wants no movement sees her at work.
    const craft = look.craft, trips = craft && skip && craft.task === 'dig' && skip.hours > 2.5 * craft.hours;
    const trip = !craft ? 0 : reduced ? 0.5 : trips ? (clamp(skip.share, 0, 0.999) * 2) % 1 : craft.share;
    const busy = !!craft && trip > 0.14 && trip < 0.86;
    if (working || look.cutting || busy) run += beat * (skip ? 15 : 3.4) * pace;
    // One that is stuck stays as it was when it stopped.
    s.rig.run(working || held ? run : 0);
    // What the tug has on her back is no longer in the stack.
    const tug = look.tug, laden = tug?.does === 'loads' ? Math.floor(tug.pods * clamp(tug.share * 1.15, 0, 1)) : (tug?.pods ?? 0);
    s.pods.count = clamp(look.pods - (tug?.does === 'loads' ? laden : 0), 0, PODS);
    for (const id of look.open) {
      if (s.rooms.has(id)) continue;
      const { at, out } = form.door(id);
      const room = makeRoom(id, at, out, id === 'shaft' ? Math.min(1, s.scale + 0.2) : s.scale);
      // One that was open when we came has its lights on. One that opens now puts them on while we look.
      s.rooms.set(id, { ...room, lit: last && shot ? 0 : 1 });
      s.root.add(room.root);
    }
    let lighting = false;
    for (const [id, room] of s.rooms) {
      room.root.visible = look.open.includes(id);
      if (room.lit < 1) {
        room.lit = reduced ? 1 : Math.min(1, room.lit + beat * 0.9);
        lighting = true;
      }
      // Lamps that strike before they stay on.
      const strike = room.lit < 0.5 ? (Math.sin(room.lit * 60) > 0.2 ? 0.7 : 0.1) : 1;
      room.glow(strike);
      if (room.spin) room.spin.rotation.z = clock * 0.35;
    }
    // ── The base: its works, the slip and what is on it ──
    if (look.base && s.base) {
      s.base.set(look.base);
      s.base.turn(reduced ? 0 : clock, toSun, day, reduced);
      s.base.lamps.material.color.setScalar(filmed?.kind === 'town' ? lightsOn(film) : 1);
      const bay = look.base.bays.find((b) => b.id === 'slip' && b.state !== 'waits'), kind = look.base.hull?.kind ?? filmed?.hull ?? s.slip?.kind ?? 'ox';
      if (s.slip && (!bay || s.slip.kind !== kind)) {
        s.slip.dispose();
        s.slip = undefined;
      }
      if (bay) {
        if (!s.slip) {
          s.root.add((s.slip = makeSlip(form, kind, s.base.skin, s.base.lamps.material)).root);
          // Behind a slip that reaches farther, they lie farther off.
          const back = Math.max(SLIP_REACH, s.slip.place.back);
          if (back !== s.reach) {
            s.reach = back;
            s.lanes = lanesOff(form, back);
            s.ships?.clear();
          }
        }
        // The day she flies she is on no list of the base any more.
        const goes = filmed?.kind === 'hull' && !look.base.hull ? liftOff(film, s.slip.place.height) : undefined;
        s.slip.set(bay.state === 'cut' ? bay.share : 1, bay.state === 'runs', goes ? { name: filmed!.name, share: 1 } : look.base.hull, goes?.up, goes?.burns);
      }
    }
    // ── Our ships: behind the rock, each at the second her line says ──
    if (picture.ships.length && !s.ships) s.root.add((s.ships = companyCraft(s.hull)).root);
    s.ships?.update(picture.ships, s.lanes, picture.now, Math.min(dt, 0.1), reduced, () => false);
    const cut = look.cutting;
    s.cut.root.visible = !!cut;
    if (cut) {
      const { at, out } = form.door(cut.id);
      stand(s.cut.root, at, out);
      // The shaft goes straight down.
      if (cut.id === 'shaft') s.cut.root.rotation.x = -Math.PI / 2;
      s.cut.root.scale.setScalar(s.scale * 0.95);
      s.cut.set(cut.share, run);
    }

    // ── The craft ──
    const raising = look.rig > 0 && look.rig < 1;
    s.wren.root.visible = raising || !!craft;
    if (raising) {
      // She brings it down piece by piece.
      s.wren.load('empty');
      s.wren.root.position.set(1.5 * Math.sin(clock * 0.5), 1.2 * Math.sin(clock * 0.37), hang + 15 + 0.6 * Math.sin(clock * 0.8));
      s.wren.root.rotation.set(0.02 * Math.sin(clock * 0.6), 0.03 * Math.sin(clock * 0.43), 0.5);
    } else if (craft) {
      s.wren.load('drill');
      const place = docks(look) ? form.door('dock') : undefined;
      if (place) v.set(place.at[0] + place.out[0] * 15 * s.scale, place.at[1] + place.out[1] * 15 * s.scale, place.at[2] + 1.6);
      else v.set(look.rig ? 15 : 0, look.rig ? 15 : 0, form.top + 2.1);
      // She waits over the place until the hours run, comes down on it, and when she is done goes up and away over the edge.
      const down = trip < 0.14 ? 1 - ease(trip / 0.14) : 0, gone = trip > 0.86 ? ((trip - 0.86) / 0.14) ** 2 : 0;
      s.wren.root.position.set(v.x - 2 * down + 120 * gone, v.y + 8 * down + 70 * gone, v.z + 17 * down + 75 * gone + (down ? 0.5 * Math.sin(clock * 0.8) : 0));
      s.wren.root.rotation.set(0.03 * down * Math.sin(clock * 0.6), -0.25 * Math.sin(Math.PI * Math.min(1, gone * 2)), 0.5 - 0.5 * down + 0.9 * gone);
    }
    // ── The tug: down beside the rig with an empty back, and up over the edge with a full one ──
    if (tug && !s.tug) {
      const flare = new Sprite(new SpriteMaterial({ map: dot, color: 0x9fd8ff, blending: AdditiveBlending, depthWrite: false, transparent: true }));
      flare.position.set(-16, 0, 3.6);
      s.tug = { ...makeTug(new Color(rockInks[look.rock.cls].edge).getHex()), flare };
      s.tug.root.add(flare);
      s.root.add(s.tug.root);
    }
    if (s.tug) s.tug.root.visible = !!tug;
    if (tug && s.tug) {
      const moves = tug.does !== 'loads' && !reduced, away = !moves ? 0 : tug.does === 'comes' ? (1 - tug.share) ** 2 : tug.share ** 2.2;
      const side = tug.does === 'comes' ? -1 : 1;
      // She stands on the open ground before the rig, where her load can be seen, and keeps clear of the tower on the way.
      s.tug.root.position.set(2 + side * 130 * away, -21 + 45 * away, form.top + 0.1 + 95 * away + (moves ? 5 * Math.sin(Math.PI * Math.min(1, away * 3)) : 0));
      s.tug.root.rotation.set(0, -side * 0.35 * Math.min(1, away * 4), 0.1 + 0.25 * Math.min(1, away * 3));
      const burns = moves && side > 0 && away > 0.015;
      s.tug.set(laden, burns, moves && away < 0.3);
      s.tug.flare.visible = burns;
      s.tug.flare.scale.setScalar(13 + 3 * Math.sin(clock * 23));
    }
    const bit = busy ? 1 : 0;
    s.dust.uniforms.flow.value = reduced ? 0 : working ? Math.min(1, 0.75 * pace) : bit;
    s.dust.points.position.set(!working && craft && look.rig ? 15 : 0, !working && craft && look.rig ? 15 : 0, 0.4);
    s.dust.points.visible = (working || !!bit) && !(bit && !working && docks(look));
    s.spray.uniforms.flow.value = cut && !reduced ? 1 : 0;
    s.spray.uniforms.way.value.set(0, cut?.id === 'shaft' ? -0.9 : -1, 0.25).normalize();
    for (const d of [s.dust, s.spray]) {
      d.uniforms.time.value = clock * (skip ? 2.4 : 1);
      d.uniforms.sun.value = 0.1 + 0.9 * day;
      d.uniforms.wide.value = 0.55;
    }

    // ── The scouts: out from the ship when we come to a rock, and round it for as long as we look ──
    was.copy(s.scouts.first);
    s.scouts.fly(clock - s.out, SHIP, reduced);
    // The drones on the ground, each on a sign of its own.
    s.landers.stand(look.drones?.spots, clock, SHIP, reduced, (look.drones?.share ?? 0) > 0.05);

    // ── The camera ──
    const to = frame(s, picture.shot, !look.rig), drives = !!filmed && !!picture.steers && (filmed.kind === 'hull' ? !!s.slip : !!s.base);
    if (drives && filmed!.kind === 'hull' && s.slip) {
      // Low before the hall, and up after her as she goes.
      const { up } = liftOff(film, s.slip.place.height), along = ease(clamp(film / LAUNCH, 0, 1));
      // From the side the sun is on.
      lee ||= toSun.x < 0 ? -1 : 1;
      to.at.z += s.slip.place.height * 0.13 + up * 0.8;
      to.az = lee * (1 - 0.62 * along);
      to.polar = 1.48 - 0.1 * along;
      to.range *= 1.12 + 0.2 * along + Math.min(0.6, up / 900);
    } else if (drives && filmed!.kind === 'town') {
      // From the name on the slope out to all of it.
      const along = ease(clamp(film / LIGHTS, 0, 1));
      to.at.lerp(w.copy(s.base!.named), 1 - along);
      to.az += -0.3 + 0.6 * along;
      to.polar += 0.3 * (1 - along);
      to.range *= 0.4 + 0.74 * along;
    }
    // A rock one may look at from below. Where people stand, one stays over the ground.
    input.maxPolar = picture.shot === 'rock' || picture.shot === 'scouts' ? 2.5 : 1.56;
    input.maxDistance = Math.max(1.6, (s.rock.metres * 2.1) / to.range);
    if (shot === 'scouts' && picture.shot === shot) {
      // Along with her, and round the rock as she goes round it.
      pivot.add(w.copy(s.scouts.first).sub(was));
      const turn = bearing(s.scouts.first) - bearing(was);
      swing += Math.atan2(Math.sin(turn), Math.cos(turn));
    } else if (swing) {
      input.setAngles(input.azimuth + swing, input.polar);
      swing = 0;
    }
    if (shot !== picture.shot) {
      if (!shot || reduced) {
        input.setAngles(to.az, to.polar);
        input.setDistance(shot || reduced ? 1 : 1.5);
        pivot.copy(to.at);
        lean.copy(upright);
        range = to.range;
      } else input.turnTo(to.az, to.polar);
      input.zoomTo(1);
      shot = picture.shot;
    }
    if (drives) input.setAngles(to.az, to.polar);
    // From far enough off it is the rock one looks at, and no longer the room.
    const back = picture.shot === 'rock' ? 0 : ease(clamp((input.distance - 1.3) / Math.max(0.5, input.maxDistance - 1.3), 0, 1));
    to.at.lerp(w.set(0, 0, form.half[2] * 0.12), back);
    const glide = reduced ? 1 : 1 - Math.exp(-2.6 * Math.min(dt, 0.1));
    const settling = Math.abs(range - to.range) > 0.05 || pivot.distanceToSquared(to.at) > 0.01;
    range += (to.range - range) * glide;
    pivot.lerp(to.at, glide);
    lean.slerp(upright, glide);
    const moving = input.update(reduced ? 10 : dt);
    // The rig fits into what is left of the screen, however narrow it is.
    const clear = picture.clear, free = Math.max(0.3 * rect.height, rect.height - clear.top - clear.bottom);
    const aspect = rect.width / rect.height, tall = rect.height / free;
    camera.aspect = aspect;
    const fit = Math.max(tall, (picture.shot === 'rock' ? 0.96 : 0.86) / aspect);
    const distance = range * input.distance * fit;
    shipOrbit(input.azimuth + swing, input.polar, camera.quaternion).premultiply(lean);
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(pivot);
    // Never inside the rock.
    const out = camera.position.length(), ground = groundUnder(form, camera.position.x, camera.position.y, camera.position.z);
    const over = picture.shot === 'drones' ? 2.5 : 5;
    if (out < ground + over) {
      camera.position.multiplyScalar((ground + over) / out);
      // Lifted over a lump, it still looks at the drone.
      if (watched && picture.shot === 'drones') camera.quaternion.setFromRotationMatrix(aim.lookAt(camera.position, pivot, v.copy(UP).applyQuaternion(lean)));
    }
    camera.near = clamp(distance * 0.02, 0.8, 12 * vast);
    const shift = (clear.bottom - clear.top) / 2;
    if (Math.abs(shift) > 1) camera.setViewOffset(rect.width, rect.height, 0, shift, rect.width, rect.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    s.scouts.shine(camera.position, (2 * Math.tan((FOV * Math.PI) / 360)) / rect.height);
    s.landers.shine(camera.position, (2 * Math.tan((FOV * Math.PI) / 360)) / rect.height);
    if (s.beacon) {
      s.beacon.position.set(0, 0, form.top + 40);
      const off = camera.position.distanceTo(s.beacon.position);
      s.beacon.scale.setScalar(off * 0.055);
      s.beacon.material.opacity = look.rig >= 1 ? clamp((off - 900) / 1800, 0, 1) * (reduced ? 0.8 : 0.45 + 0.5 * Math.sin(clock * 1.6) ** 6) : 0;
      s.beacon.visible = s.beacon.material.opacity > 0.01;
    }
    // Close to the ground a ring is a line that runs by, and not a flash over the whole picture.
    s.landers.echo.ringScale.value = clamp(camera.position.distanceTo(pivot) / s.landers.echo.reach.value, 0.04, 1);
    heavens.position.copy(camera.position);
    heavens.updateMatrixWorld();
    w.copy(toSun).negate();
    // It asks where the world is from the sun, and where Earth is. Nobody can tell from here.
    host?.world.rotate(2_451_545, true, [w.x, w.y, w.z], [0, 0, 0], camera, 0);

    // ── Light where one looks ──
    const whole_ = Math.max(s.rock.metres * 0.62, s.slip ? s.slip.place.height * 0.72 : 0), close = picture.shot === 'base' ? 104 : picture.shot === 'slip' && s.slip ? s.slip.place.height * 0.66 : 74;
    const reach = Math.round(picture.shot === 'rock' ? whole_ : close + Math.max(0, whole_ - close) * back);
    sun.target.position.copy(to.at);
    sun.position.copy(to.at).addScaledVector(toSun, reach * 2.4);
    if (sun.shadow.camera.right !== reach) {
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 5 });
      sun.shadow.camera.updateProjectionMatrix();
      // The wider the ground it has to cover, the coarser a shadow is, and the farther it has to stand off what throws it.
      sun.shadow.normalBias = reach > 76 ? 0.16 + (reach - 74) * 0.006 : 0.16;
      sun.shadow.bias = reach > 76 ? -0.0011 : -0.0004;
    }
    const dark = 1 - day;
    lamps[0].position.set(3, -13, form.top + 17);
    lamps[0].intensity = look.rig >= 1 ? 260 + 1100 * dark : raising ? 1300 * dark : craft ? 620 * dark : 0;
    // A drill that stands still calls with its lamp.
    lamps[0].color.setHex(held ? 0xff7a55 : 0xffeccc);
    if (held && !reduced) lamps[0].intensity *= 0.55 + 0.45 * Math.sin(clock * 2.4);
    const beside: RoomId | undefined = cut?.id ?? look.open.find((id) => id === picture.shot) ?? look.open.at(-1);
    const post = picture.shot === 'drones' ? watched : undefined;
    if (post) {
      // Its own lamp, on a mast nobody sees.
      lamps[1].position.copy(post.at).addScaledVector(post.up, 7).addScaledVector(w.copy(camera.position).sub(post.at).normalize(), 6);
      lamps[1].color.setHex(0xffe2b8);
      lamps[1].intensity = 34 + 90 * (1 - clamp(post.up.dot(toSun) * 3, 0, 1));
    } else if (picture.shot === 'base' && look.base) {
      // The lamps of the base together, over its front.
      lamps[1].position.set(-8, -34, form.top + 26);
      lamps[1].color.setHex(0xffd9a8);
      lamps[1].intensity = 240 + 2200 * dark;
    } else if (beside) {
      const { at, out: way } = form.door(beside);
      lamps[1].position.set(at[0] + way[0] * 13, at[1] + way[1] * 13, at[2] + way[2] * 13 + 4);
      lamps[1].color.setHex(cut ? 0xffd08a : beside === 'quarters' ? 0xffc98a : beside === 'dock' || beside === 'vault' ? 0xffa53a : 0x8fe2ff);
      // The cutter spits.
      lamps[1].intensity = (cut ? 500 + (reduced ? 0 : 420 * Math.abs(Math.sin(clock * 31) * Math.sin(clock * 17))) : 120) + 520 * dark;
    } else lamps[1].intensity = 0;
    last = 1;

    hits = s.ships?.spots(camera, rect.width, rect.height, (ship) => SHIP_HIT + ship) ?? [];
    if (look.base)
      for (const [i, plot] of s.plots.entries()) {
        const slip = i === s.plots.length - 1 && s.slip?.place, bay = look.base.bays.some((b) => b.plot === i && b.state !== 'waits');
        if (!bay && !slip) continue;
        // The works as a ball, if they are on this side of the ground.
        if (slip) v.set(0, slip.y, slip.floor + slip.height / 2);
        else v.set(...plot.at).addScaledVector(w.set(...plot.up), 6);
        if (!slip && w.dot(toCamera.copy(camera.position).sub(v)) < 0) continue;
        const r = ((slip ? slip.height * 0.3 : plot.r) / Math.tan((FOV * Math.PI) / 360) / camera.position.distanceTo(v)) * rect.height;
        v.project(camera);
        if (v.z < 1) hits.push({ id: BASE_HIT, x: (v.x * rect.width) / 2, y: (-v.y * rect.height) / 2, w: r, h: slip ? r * 1.7 : r });
      }

    const stays = !!(moving || settling || lighting || skip || filmed), surface = renderer.domElement, whole = surface.getBoundingClientRect(), shadows = renderer.shadowMap.enabled;
    const px = renderer.getPixelRatio() * rect.height;
    for (const d of [s.dust, s.spray]) d.uniforms.px.value = px * 1.3;
    renderer.setViewport(rect.left - whole.left, whole.bottom - rect.bottom, rect.width, rect.height);
    try {
      renderer.shadowMap.enabled = true;
      // On a phone the shadows are drawn on every other frame. A frame that may be the last one for a while has its own.
      sun.shadow.autoUpdate = !light;
      sun.shadow.needsUpdate = (reduced && !stays) || (odd = !odd);
      renderer.render(scene, camera);
    } finally {
      renderer.shadowMap.enabled = shadows;
      renderer.setViewport(0, 0, surface.clientWidth, surface.clientHeight);
    }
    if (stays) return true;
    // The scouts are never still.
    return !reduced && 'ambient';
  };
  return {
    render,
    /** What is at a point of the screen: a ship of ours, or the works of the base. */
    at(x: number, y: number): { ship: string } | 'base' | undefined {
      const box = el.getBoundingClientRect(), id = mapHit(hits, x - box.left - box.width / 2, y - box.top - box.height / 2)?.id;
      return id?.startsWith(SHIP_HIT) ? { ship: id.slice(SHIP_HIT.length) } : id ? 'base' : undefined;
    },
    dispose() {
      left = true;
      resize.disconnect();
      input.dispose();
      site?.dispose();
      host?.world.dispose();
      sun.shadow.dispose();
      glare.material.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
export type RockStage = ReturnType<typeof rockView>;
