import {
  AdditiveBlending, BackSide, BufferAttribute, Color, DirectionalLight, DoubleSide, FogExp2, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Object3D,
  PerspectiveCamera, PointLight, Quaternion, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3, type BufferGeometry, type WebGLRenderer,
} from 'three';
import type { Caller } from '~/lib/uncharted/company-callers';
import type { Plot } from '~/lib/uncharted/base-ground';
import { EDGE, EYE, moonForm, PADS, railLong, type MoonForm } from '~/lib/uncharted/moon-ground';
import { moonInks, type Aim, type Sky } from '~/lib/uncharted/moon-look';
import type { MoonPictureLook, MoonShot } from '~/lib/uncharted/moon-site-look';
import type { MoonSite } from '~/lib/uncharted/moon-sites';
import { climb, moons } from '~/lib/uncharted/moons';
import { docks, type BaseLook } from '~/lib/uncharted/rock-site';
import { roll, type RoomId } from '~/lib/uncharted/types';
import { livingSol } from '~/lib/world/system';
import type { InteriorFrame } from '../aurora/interior/view';
import { OrbitInput } from '../camera';
import { disposeModel } from '../outposts/parts';
import { mapHit, type MapHit } from '../ship-rendezvous';
import { shipOrbit } from '../ship-transit';
import { planet } from '../ship-worlds';
import { createSky } from '../sky';
import { makeGlowTexture } from '../textures';
import { handheld, inTurns } from '../turns';
import { makeBase, worksOf } from './base-works';
import { makePlume } from './comet-tail';
import { companyCraft, type CompanyCraft } from './company-craft';
import { roadsOff } from './company-places';
import { cradleShot, DOCK_AT } from './fab-dock';
import { makeLake, soil, soilLight, soilMesh, soilSteps } from './moon-soil';
import { CYCLE, hopAt, makeHopper, makePads, makeRail, makeRound, makeRover, makeSpray } from './moon-works';
import { clamp, ease } from './rock-ground';
import type { RockPicture, RockStage } from './rock-view';
import { makeCut, makePods, makeRig, makeRoom, makeTug, PODS, stand, type RoomModel } from './rock-works';
import { LAUNCH, liftOff, makeSlip, SLIP_REACH, type Slip } from './slip-works';
import { makeWren } from './wren';

// A claim on a moon in the main view, in metres, seen from its own ground. The
// horizon is as near as that moon has it, the planet hangs where it hangs and
// as large as it is, and the Sun is where it stands at that hour. What people
// put there is what they put on a rock, with soil heaped against it, and what
// only a moon has: a landing place, a rover on its round, a mass driver.

const FOV = 42, rad = Math.PI / 180, SHIP_HIT = 'ship:', BASE_HIT = 'base';
/** How far off the planet and the sun are put: past the last mountain. */
const FAR = 62_000;
const LIGHTS = 12;

export interface MoonPicture extends Pick<RockPicture, 'now' | 'day' | 'steers' | 'clear'> {
  look: MoonPictureLook;
  shot: MoonShot;
  sky: Sky;
  /** How far the stars have gone round, in radians. */
  stars: number;
  /** Our own ships that lie off a moon so small that one can lie off it. */
  ships: readonly Caller[];
  skip?: { share: number; hours: number };
}
/** A bearing and a height in the sky of a claim, as a direction in its picture. `facing` is the bearing one looks along. */
export const towards = (aim: Aim, facing: number, out = new Vector3()) => {
  const a = (aim.round - facing) * rad, flat = Math.cos(aim.high * rad);
  return out.set(Math.sin(a) * flat, Math.cos(a) * flat, Math.sin(aim.high * rad));
};
/** Which way a picture looks: so that the planet stands a little to the right over the base. Where there is none, with the noon sun on the left. */
export const facingOf = (s: Pick<MoonSite, 'at'>, sky: Pick<Sky, 'seen' | 'at'>) => (sky.seen ? sky.at.round - 15 : s.at[0] >= 0 ? 280 : 100);
/** The lights of a planet on the ground under it. */
const shines = { earth: 0xbcd4ff, mars: 0xffb48a, jupiter: 0xffe2bd, saturn: 0xffe9b8 };
/** Where the sun is weaker the eye opens, so a tenth of the light is not a tenth as bright. */
const strength = (light: number) => 4.6 * light ** 0.12;

function stones(form: MoonForm, s: MoonSite, material: MeshStandardMaterial) {
  const mesh = new InstancedMesh(new IcosahedronGeometry(1, 2), material, form.stones.length), shape = mesh.geometry.attributes.position, ink = new Color(moonInks[s.moon].rock).lerp(new Color(moonInks[s.moon].edge), 0.16), colors = new Float32Array(shape.count * 3);
  for (let i = 0; i < shape.count; i++) {
    const k = 0.8 + 0.34 * Math.abs(Math.sin(shape.getX(i) * 4.1 + shape.getY(i) * 7.3 + shape.getZ(i) * 5.7));
    shape.setXYZ(i, shape.getX(i) * k, shape.getY(i) * k, shape.getZ(i) * k * 0.78);
    ink.toArray(colors, 3 * i);
  }
  mesh.geometry.computeVertexNormals();
  mesh.geometry.setAttribute('color', new BufferAttribute(colors, 3));
  const m = new Matrix4(), q = new Quaternion(), way = new Vector3(), at = new Vector3(), size = new Vector3();
  form.stones.forEach((stone, i) => {
    q.setFromAxisAngle(way.set(Math.sin(i), Math.cos(i * 1.7), Math.sin(i * 2.3)).normalize(), i * 1.9);
    mesh.setMatrixAt(i, m.compose(at.set(stone.at[0], stone.at[1], stone.at[2] - form.top), q, size.set(stone.r * 1.2, stone.r, stone.r * 0.9)));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'Stones';
  return mesh;
}
/** The one sky there is with air in it: orange from end to end, lighter where the sun must be. */
function hazeDome() {
  const uniforms = { haze: { value: new Color() }, sun: { value: new Vector3(0, 0, 1) }, day: { value: 1 } };
  const mesh = new Mesh(new SphereGeometry(900, 32, 20), new ShaderMaterial({
    uniforms, side: BackSide, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec3 way; void main(){ way=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 way; uniform vec3 haze,sun; uniform float day;
      void main(){ vec3 d=normalize(way); float up=max(0.,d.z), glow=pow(max(0.,dot(d,sun)),6.)*day*smoothstep(-.1,.2,sun.z);
        gl_FragColor=vec4(haze*(1.-.36*pow(up,.6))+haze*vec3(.6,.5,.34)*glow,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}
/** What comes out of warm ground: a row of geysers in a crack, or the one plume over Io that reaches into space. */
function makeBreath(s: MoonSite, form: MoonForm) {
  const jets: { plume: ReturnType<typeof makePlume>; dim: number }[] = [], r = (...part: (string | number)[]) => roll(s.id, 'breath', ...part);
  const add = (kind: 'jet' | 'gas', ink: string, at: [number, number, number], len: number, wide: number, dim: number, root = 0.012) => {
    const plume = makePlume(kind, ink), { uniforms } = plume;
    plume.mesh.position.set(...at);
    uniforms.len.value = len;
    uniforms.wide.value = wide;
    uniforms.root.value = root;
    uniforms.own.value = 20 * r(jets.length);
    uniforms.bend.value.set(r('x', jets.length) - 0.5, r('y', jets.length) - 0.5, 0).multiplyScalar(0.18);
    jets.push({ plume, dim });
  };
  if (form.land.front === 'crack' && s.moon === 'enceladus')
    for (let i = 0; i < 11; i++) {
      // Near ones to look up at, and a curtain of them along the crack until it is out of sight.
      const near = i < 5, x = near ? -420 + i * 205 + 60 * r('at', i) : (i % 2 ? 1 : -1) * (900 + 900 * (i - 5) * (0.8 + 0.4 * r('at', i))), y = -(EDGE.rim + EDGE.wide) + 0.06 * x;
      add('jet', i % 3 ? '#dff1ff' : '#a9dcff', [x, y, near ? -200 : -160], near ? 420 + 420 * r('len', i) : 2_600 + 2_200 * r('len', i), near ? 0.13 : 0.2, near ? 0.34 : 0.26);
    }
  if (s.id.endsWith('pele')) {
    add('gas', '#e9d6bd', [9_200, 14_600, 1_900], 42_000, 0.85, 0.2, 0.02);
    add('jet', '#ffb27a', [9_200, 14_600, 1_900], 15_000, 0.3, 0.34, 0.03);
  }
  return jets;
}

/** Where to stand for a look at the sky over the base, along a bearing from +Y: on this side of the edge, with as little soil in the way as may be. */
export function standAt(form: MoonForm, way: number): [number, number] {
  let best: [number, number] = [0, -84], least = Infinity;
  for (let turn = -0.6; turn <= 0.61; turn += 0.12)
    for (const far of [72, 80, 88, 104]) {
      const x = -Math.sin(way + turn) * far, y = -Math.cos(way + turn) * far;
      if (form.into(x, y) > -5) continue;
      const eye = form.high(x, y) + 3.4;
      let up = 0.5 * Math.abs(turn) - far * 0.002;
      for (let d = 4; d < 64; d += 6) up = Math.max(up, 0.5 * Math.abs(turn) - far * 0.002 + 3 * Math.max(0, (form.high(x + Math.sin(way) * d, y + Math.cos(way) * d) - eye) / d));
      if (up < least) { least = up; best = [x, y]; }
    }
  return best;
}
/** Which places have a building: soil is heaped round those. */
const builtOf = (base: BaseLook | undefined) => (base?.bays ?? []).filter((b) => b.state !== 'waits' && b.id !== 'slip').flatMap((b) => b.plot ?? []).sort((a, b) => a - b);

export function moonView(el: HTMLElement, read: () => MoonPicture | undefined, wake: () => void): RockStage {
  const light = handheld(), scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 0.8, FAR * 2.4), input = new OrbitInput(el, wake), resize = new ResizeObserver(wake);
  resize.observe(el);
  input.minDistance = 0.3;
  const sun = new DirectionalLight(0xfff4e4, 4.6), fill = new HemisphereLight(0x9fb8e0, 0x23262c, 0.2), shine = new DirectionalLight(0xbfd2ea, 0.2);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  // Lamps: on the rig, over the base, and by the landing place. Always as many, so the ground keeps one shader.
  const lamps = [new PointLight(0xffeccc, 0, 130, 1.5), new PointLight(0xffd9a8, 0, 130, 1.5), new PointLight(0xdcecff, 0, 90, 1.5)];
  const dot = makeGlowTexture(0.05), sky = createSky(dot, Math.min(window.devicePixelRatio, 2)), heavens = new Group(), rays = soilLight();
  sky.group.scale.setScalar(210);
  sky.setOpacity(0.9);
  const glare = new Sprite(new SpriteMaterial({ map: dot, color: 0xfff4de, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  heavens.add(sky.group, glare);
  scene.add(sun, sun.target, fill, shine, heavens, ...lamps);
  let host: { world: ReturnType<typeof planet>; id: string } | undefined, air: ReturnType<typeof hazeDome> | undefined;
  let site: ReturnType<typeof finish> | undefined, making = '', gone = false, banked = '', banking = false, ready = false;
  let shot = '', range = 0, clock = 0, run = 0, odd = false, filmed: MoonPicture['day'], film = 0, last = 0, hits: MapHit[] = [];
  const pivot = new Vector3(), target = new Vector3(), toSun = new Vector3(0, 0, 1), toPlanet = new Vector3(), pole = new Vector3(), v = new Vector3(), w = new Vector3(), q = new Quaternion(), Y = new Vector3(0, 1, 0), haze = new Color(), white_ = new Color(0xc87f36);

  /** What is not drawn yet, by its paint. A card takes a while over each paint it meets for the first time, so it meets one in every picture. */
  let veiled: Object3D[][] = [];
  function veil(root: Group) {
    const by = new Map<unknown, Object3D[]>();
    root.traverse((o) => {
      const { material } = o as Mesh;
      if (!material) return;
      o.layers.set(1);
      const kind = Array.isArray(material) ? material[0] : material;
      by.set(kind, [...(by.get(kind) ?? []), o]);
    });
    veiled = [...by.values()];
  }

  /** Everything about a claim, made a piece at a time: nobody waits for any of it. */
  function* make(look: MoonPictureLook, key: string): Generator<void> {
    const s = look.site, form = moonForm(s), based = !!look.base;
    form.bank(builtOf(look.base));
    yield;
    const geometry = yield* soilSteps(s, form, light ? 34 : 54);
    yield;
    for (const bay of look.base?.bays ?? []) { worksOf(bay.id); yield; }
    const parts = finish(s, form, based, geometry);
    yield;
    if (based) { parts.addLife(); yield; }
    if (look.driver) { parts.addRail(); yield; }
    if (gone || making !== key) return parts.dispose();
    banked = builtOf(look.base).join();
    site?.dispose();
    site = parts;
    ready = false;
    parts.root.visible = false;
    scene.add(parts.root);
  }
  function finish(s: MoonSite, form: MoonForm, based: boolean, geometry: BufferGeometry) {
    const moon = moons[s.moon], root = new Group(), deep = new Group(), top = new Group(), skin = soil(s, rays), ground = soilMesh(geometry, skin), loose = stones(form, s, skin), tone = new Color(moonInks[s.moon].edge);
    deep.position.z = -form.top;
    root.name = s.name;
    const rig = makeRig(), pods = makePods(tone.getHex()), cut = makeCut(), paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, side: DoubleSide }), wren = makeWren(paint);
    wren.root.traverse((o) => { o.castShadow = true; });
    const spray = makeSpray(light ? 260 : 620, moonInks[s.moon].edge, moon.gravity), lake = makeLake(s, form, haze), breath = makeBreath(s, form);
    top.add(rig.root, pods, spray.points);
    deep.add(cut.root);
    root.add(ground, loose, deep, top, wren.root, ...breath.map((jet) => jet.plume.mesh));
    if (lake) root.add(lake.mesh);
    const base = based ? makeBase(form, form.plots, 1) : undefined;
    if (base) deep.add(base.root);
    const hull = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.12, side: DoubleSide });
    // They lie off a moon that hardly pulls. Over a large one a ship goes round, and the hopper goes up to her.
    const list = roadsOff({ half: [150, 120, 90], top: 0 }, based ? SLIP_REACH : 0).filter((p) => p.at[2] > 40), lanes = { low: list, high: list, lee: list, under: list };
    return {
      s, form, based, root, deep, ground, skin, rig, pods, cut, wren, spray, lake, breath, base, hull, lanes, rooms: new Map<RoomId, RoomModel & { lit: number }>(),
      slip: undefined as Slip | undefined, ships: undefined as CompanyCraft | undefined, tug: undefined as (ReturnType<typeof makeTug> & { flare: Sprite }) | undefined,
      hopper: undefined as ReturnType<typeof makeHopper> | undefined, rover: undefined as ReturnType<typeof makeRover> | undefined, round: undefined as ReturnType<typeof makeRound> | undefined, rail: undefined as ReturnType<typeof makeRail> | undefined,
      addLife() {
        this.hopper = makeHopper(dot);
        this.rover = makeRover();
        this.round = makeRound(form);
        root.add(makePads(form), this.hopper.root, this.rover.root, this.round.tracks);
      },
      addRail() {
        const long = railLong(s);
        if (long && !this.rail) root.add((this.rail = makeRail(form, long, climb(moon) * 1_000, dot)).root);
      },
      dispose() {
        for (const room of this.rooms.values()) disposeModel(room.root);
        wren.root.removeFromParent();
        wren.dispose();
        this.slip?.dispose();
        base?.dispose();
        this.ships?.root.removeFromParent();
        this.ships?.dispose();
        this.tug?.flare.material.dispose();
        this.hopper?.dispose();
        this.rover?.dispose();
        this.rail?.dispose();
        for (const jet of breath) jet.plume.dispose();
        for (const thing of [pods, loose, spray, paint, hull]) thing.dispose();
        disposeModel(root);
      },
    };
  }
  /** Soil against what was built since: the ground is made again beside the old one, and then takes its place. */
  async function bank(s: NonNullable<typeof site>, look: MoonPictureLook) {
    banking = true;
    banked = builtOf(look.base).join();
    s.form.bank(builtOf(look.base));
    let made: BufferGeometry | undefined;
    await inTurns((function* () { made = yield* soilSteps(s.s, s.form, light ? 34 : 54); })(), () => gone || site !== s);
    banking = false;
    if (!made || gone || site !== s) return made?.dispose();
    s.ground.geometry.dispose();
    s.ground.geometry = made;
    wake();
  }

  /** What the camera looks at, from where and from how far. */
  function frame(s: NonNullable<typeof site>, to: MoonShot, bare: boolean, seen: boolean, wide: number): { at: Vector3; az: number; polar: number; range: number; sees?: number } {
    const top = s.form.top;
    if (to === 'sky') {
      // From where a person stands: on the far side of the base from what there is to see over it, and wide enough for both.
      const [x, y] = standAt(s.form, seen ? Math.atan2(toPlanet.x, toPlanet.y) : 0.24), high = seen ? Math.asin(clamp(toPlanet.z, -1, 1)) / rad : 12;
      const upper = Math.min(89, high + wide / 2 + 3), sees = clamp((upper + 4) / 0.8, 46, 74);
      return { at: target.set(x, y, s.form.high(x, y) + 3.4), az: seen ? Math.atan2(-toPlanet.x, toPlanet.y) : Math.atan2(x, -y), polar: Math.PI / 2 + Math.max(7, upper + 0.16 * sees - sees / 2) * rad, range: 0.1, sees };
    }
    if (to === 'driver' && s.rail) return { at: target.copy(s.rail.look), az: 0.74, polar: 1.43, range: 118 };
    if (to === 'driver') to = 'plain';
    if (to === 'base') return { at: target.set(2, -6, 4), az: -0.34, polar: 1.31, range: 188 };
    // Where there is a lake or a crack to see, one looks over the base at it. Anywhere else out over the country.
    if (to === 'plain' && (s.form.land.front === 'coast' || s.form.land.front === 'crack')) return { at: target.set(6, -26, 8), az: 2.72, polar: 1.36, range: s.based ? 262 : 190 };
    // From the floor of a cold crater one looks up, to where the sun is.
    if (to === 'plain' && s.s.sun === 'dark') return { at: target.set(-8, 24, 46), az: -0.3, polar: 1.53, range: s.based ? 262 : 190 };
    if (to === 'plain') return { at: target.set(-8, 24, 12), az: -0.3, polar: 1.385, range: s.based ? 262 : 190 };
    if (to === 'slip' && s.slip) return { at: target.set(0, s.slip.place.y, s.slip.place.floor - top + s.slip.place.height * 0.46), az: -0.62, polar: 1.34, range: s.slip.place.height * 1.62 };
    if (to === 'slip') to = 'works';
    if (to === 'cradle') return { ...cradleShot, at: target.set(DOCK_AT[0], DOCK_AT[1], DOCK_AT[2] + 4.4) };
    if (bare && to === 'works') return { at: target.set(0, 0, 7), az: -0.45, polar: 1.44, range: 62 };
    if (to === 'works' || to === 'shaft') return { at: target.set(0, 0, 15), az: to === 'works' ? -0.3 : 0.34, polar: 1.46, range: to === 'works' ? 92 : 78 };
    const { at, out } = s.form.door(to), level = to === 'watch' ? 6 : to === 'dock' ? 3 : 1;
    return { at: target.set(at[0], at[1], at[2] - top + level), az: Math.atan2(out[0], -out[1]) + (at[0] < 0 ? -0.3 : 0.3), polar: 1.36, range: 84 };
  }

  const render: InteriorFrame = (renderer, dt, reduced) => {
    const rect = el.getBoundingClientRect(), picture = read();
    if (!rect.width || !rect.height || !picture) return false;
    const { look, skip, day: great, sky: over } = picture, moon = moons[look.site.moon], key = look.site.id + (look.base ? ' base' : '');
    if (making !== key) {
      making = key;
      if (site?.s.id !== look.site.id) shot = '';
      void inTurns(make(look, key), () => gone || making !== key).then(wake);
    }
    if (great !== filmed) {
      filmed = great;
      film = 0;
    } else if (filmed && site) {
      film += Math.min(dt, 0.1);
      if (film > (filmed.kind === 'hull' ? LAUNCH : LIGHTS)) filmed.over();
    }
    const beat = reduced ? 0 : Math.min(dt, 0.1);
    clock += beat;

    // ── The sky ──
    const facing = facingOf(look.site, over), dark = look.site.sun === 'dark', power = strength(moon.light), wet = !!moon.air;
    towards(over.sun, facing, toSun);
    towards(over.at, facing, toPlanet);
    towards({ high: look.site.at[0], round: 0 }, facing, pole);
    const up = wet ? clamp((over.sun.high + 8) / 40, 0, 1) : clamp((over.sun.high + 0.5) / 2, 0, 1), day = dark ? 0 : up;
    sky.group.visible = !wet;
    sky.group.quaternion.setFromAxisAngle(pole, -picture.stars).multiply(q.setFromUnitVectors(Y, pole));
    const body = over.seen ? livingSol.bodies.find((b) => b.id === over.planet) : undefined;
    if (host?.id !== body?.id) {
      host?.world.pole.removeFromParent();
      host?.world.dispose();
      host = undefined;
      if (body) {
        host = { world: planet(body, wake), id: body.id };
        heavens.add(host.world.pole);
      }
    }
    if (host) {
      const { pole: globe } = host.world;
      globe.position.copy(toPlanet).multiplyScalar(FAR);
      // As wide as it is, and upright as its moon is: they turn about the same line.
      globe.scale.setScalar(FAR * Math.sin((over.wide / 2) * rad));
      globe.quaternion.setFromUnitVectors(Y, pole);
    }
    glare.visible = !wet && over.sun.high > -1.5;
    glare.position.copy(towards(dark ? { ...over.sun, high: -1.2 } : over.sun, facing, w)).multiplyScalar(FAR * 1.1);
    glare.scale.setScalar(FAR * (0.05 + 0.09 * moon.light ** 0.25));
    haze.copy(white_).multiplyScalar(0.05 + 0.95 * up);
    if (wet && !air) {
      heavens.add((air = hazeDome()).mesh);
      scene.fog = new FogExp2(0, 0.00021);
    }
    if (air) {
      air.uniforms.haze.value.copy(haze);
      air.uniforms.sun.value.copy(toSun);
      air.uniforms.day.value = up;
      (scene.fog as FogExp2).color.copy(haze);
    }
    // On a floor the sun never sees, it is on the mountains round it.
    rays.uSun.value.copy(towards({ ...over.sun, high: 4 }, facing, w));
    rays.uRim.value = dark ? power / Math.PI : 0;
    sun.intensity = wet ? 0.5 * up : power * day;
    sun.color.setHex(wet ? 0xffb867 : 0xfff4e4);
    shine.color.setHex(shines[over.planet]);
    shine.intensity = over.seen ? over.lit * clamp(over.wide / 20, 0.12, 1.5) * 0.6 * clamp(toPlanet.z * 6 + 0.3, 0, 1) : 0;
    shine.position.copy(toPlanet).multiplyScalar(100);
    fill.color.setHex(wet ? 0xffb061 : 0x9fb8e0);
    fill.groundColor.setHex(wet ? 0x5a3312 : 0x23262c);
    fill.intensity = wet ? 0.24 + 1.7 * up : 0.24 - 0.02 * day;

    const aspect = rect.width / rect.height, clear = picture.clear, free = Math.max(0.3 * rect.height, rect.height - clear.top - clear.bottom), s = site;
    if (s && !ready) {
      // Its shaders are made while the sky is up. Where a browser can, it does that beside everything else.
      ready = true;
      const on = renderer.shadowMap.enabled;
      renderer.shadowMap.enabled = true;
      prepare(s, look, picture);
      const made = (renderer as WebGLRenderer).compileAsync(scene, camera);
      renderer.shadowMap.enabled = on;
      void made.catch(() => undefined).then(() => { if (site === s) { veil(s.root); s.root.visible = true; wake(); } });
    }
    let moving = false, settling = false, lighting = false;
    if (s) {
      if (!banking && banked !== builtOf(look.base).join()) void bank(s, look);
      if (look.driver && !s.rail) s.addRail();
      lighting = prepare(s, look, picture);
      // ── The camera ──
      const to = frame(s, picture.shot, !look.rig, over.seen, over.wide), stands = picture.shot === 'sky', drives = !!filmed && !!picture.steers;
      if (drives && filmed!.kind === 'hull' && s.slip) {
        const rise = liftOff(film, s.slip.place.height).up, along = ease(clamp(film / LAUNCH, 0, 1));
        to.at.z += s.slip.place.height * 0.13 + rise * 0.8;
        to.az = (toSun.x < 0 ? -1 : 1) * (1 - 0.62 * along);
        to.polar = 1.48 - 0.1 * along;
        to.range *= 1.12 + 0.2 * along + Math.min(0.6, rise / 900);
      } else if (drives && filmed!.kind === 'town' && s.base) {
        const along = ease(clamp(film / LIGHTS, 0, 1));
        to.at.lerp(w.copy(s.base.named).setZ(s.base.named.z - s.form.top), 1 - along);
        to.az += -0.3 + 0.6 * along;
        to.range *= 0.4 + 0.74 * along;
      }
      input.minPolar = stands ? 0.9 : 0.42;
      input.maxPolar = stands ? 2.9 : 1.555;
      input.minDistance = stands ? 0.12 : 0.3;
      input.maxDistance = stands ? 1 : Math.max(1.2, (EYE * 1.1) / to.range);
      if (shot !== picture.shot) {
        if (!shot || reduced || stands || shot === 'sky') {
          input.setAngles(to.az, to.polar);
          input.setDistance(1);
          pivot.copy(to.at);
          range = to.range;
        } else input.turnTo(to.az, to.polar);
        input.zoomTo(1);
        shot = picture.shot;
      }
      if (drives) input.setAngles(to.az, to.polar);
      const glide = reduced ? 1 : 1 - Math.exp(-2.6 * Math.min(dt, 0.1));
      settling = Math.abs(range - to.range) > 0.05 || pivot.distanceToSquared(to.at) > 0.01;
      range += (to.range - range) * glide;
      pivot.lerp(to.at, glide);
      moving = input.update(reduced ? 10 : dt);
      const fit = stands ? 1 : Math.max(rect.height / free, 0.92 / aspect), distance = stands ? 0.1 : Math.min(EYE * 1.25, range * input.distance * fit);
      // Whoever stands there and turns the wheel looks through glasses.
      camera.fov = stands ? to.sees! * input.distance : FOV;
      shipOrbit(input.azimuth, input.polar, camera.quaternion);
      camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(pivot);
      if (!stands) {
        camera.position.z = Math.max(camera.position.z, s.form.high(camera.position.x, camera.position.y) + 4, s.form.land.lake ? -70 : -1e4);
        camera.near = clamp(distance * 0.02, 0.8, 6);
      } else camera.near = 0.5;
    } else {
      input.setAngles(-0.3, 1.4);
      input.update(1);
      shipOrbit(-0.3, 1.5, camera.quaternion);
      camera.position.set(0, 0, 20);
    }
    for (const o of veiled.shift() ?? []) o.layers.set(0);
    camera.aspect = aspect;
    const shift = (clear.bottom - clear.top) / 2;
    if (Math.abs(shift) > 1) camera.setViewOffset(rect.width, rect.height, 0, shift, rect.width, rect.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    heavens.position.copy(camera.position);
    heavens.updateMatrixWorld();
    w.copy(towards(over.sun, facing, v)).negate();
    host?.world.rotate(2_451_545 + picture.now / 86_400, true, [w.x, w.y, w.z], [0, 0, 0], camera, 0);

    // ── Light where one looks ──
    const reach = Math.round(picture.shot === 'plain' || picture.shot === 'sky' ? 150 : picture.shot === 'base' ? 118 : picture.shot === 'slip' && s?.slip ? s.slip.place.height * 0.7 : 84), middle = picture.shot === 'sky' ? w.set(0, 0, 8) : pivot;
    // A sun on the edge of the world would leave all but the tops of things black. What it shines on is lit as if it stood a little higher than it does.
    const ray = over.sun.high < 8 && up ? towards({ ...over.sun, high: 8 }, facing, v) : v.copy(toSun);
    sun.target.position.copy(middle);
    sun.position.copy(middle).addScaledVector(ray, reach * 3);
    if (sun.shadow.camera.right !== reach) {
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 6 });
      sun.shadow.camera.updateProjectionMatrix();
      sun.shadow.normalBias = 0.16 + Math.max(0, reach - 76) * 0.006;
      sun.shadow.bias = reach > 76 ? -0.0011 : -0.0004;
    }
    // White ice gives most of it back, so there it takes less of it.
    const night = (1 - (wet ? 0.5 * up : day)) * (look.site.moon === 'enceladus' ? 0.4 : 1);
    lamps[0].position.set(3, -13, 17);
    lamps[0].intensity = look.rig >= 1 ? 200 + 800 * night : look.rig > 0 ? 1300 * night : look.craft ? 620 * night : 0;
    const beside = look.cutting?.id ?? look.open.find((id) => id === picture.shot);
    if (beside && s) {
      const { at, out } = s.form.door(beside);
      lamps[1].position.set(at[0] + out[0] * 13, at[1] + out[1] * 13, at[2] - s.form.top + out[2] * 13 + 4);
      lamps[1].intensity = (look.cutting ? 500 + (reduced ? 0 : 420 * Math.abs(Math.sin(clock * 31) * Math.sin(clock * 17))) : 120) + 520 * night;
    } else {
      lamps[1].position.set(-8, -36, 24);
      lamps[1].intensity = look.base ? 200 + 2300 * night : 0;
    }
    if (picture.shot === 'driver' && s?.rail) {
      // By the breech, until a pod goes by with a light of its own.
      const { flash } = s.rail;
      lamps[2].position.copy(flash ? s.rail.at : s.rail.mouth);
      lamps[2].color.setHex(flash ? 0x9fe4ff : 0xffe2b0);
      lamps[2].intensity = flash ? 9000 * flash : 60 + 1900 * night;
      lamps[2].distance = flash ? 260 : 130;
    } else {
      lamps[2].position.set(PADS.hopper[0] - 6, PADS.hopper[1] - 8, 15);
      lamps[2].color.setHex(0xdcecff);
      lamps[2].intensity = look.base ? 60 + 900 * night : 0;
      lamps[2].distance = 90;
    }
    last = 1;
    hits = [];
    if (s && look.base) {
      hits = s.ships?.spots(camera, rect.width, rect.height, (ship) => SHIP_HIT + ship) ?? [];
      const wide = Math.tan((camera.fov * rad) / 2);
      s.form.plots.forEach((plot: Plot, i) => {
        const slip = i === s.form.plots.length - 1 && s.slip?.place;
        if (!slip && !look.base!.bays.some((b) => b.plot === i && b.state !== 'waits')) return;
        if (slip) v.set(0, slip.y, slip.floor - s.form.top + slip.height / 2);
        else v.set(plot.at[0], plot.at[1], plot.at[2] - s.form.top + 6);
        const r = ((slip ? slip.height * 0.3 : plot.r) / wide / camera.position.distanceTo(v)) * rect.height;
        v.project(camera);
        if (v.z < 1) hits.push({ id: BASE_HIT, x: (v.x * rect.width) / 2, y: (-v.y * rect.height) / 2, w: r, h: slip ? r * 1.7 : r });
      });
    }

    const stays = !!(moving || settling || lighting || skip || filmed || veiled.length || !s?.root.visible), surface = renderer.domElement, whole = surface.getBoundingClientRect(), shadows = renderer.shadowMap.enabled;
    if (s) s.spray.uniforms.px.value = renderer.getPixelRatio() * rect.height;
    renderer.setViewport(rect.left - whole.left, whole.bottom - rect.bottom, rect.width, rect.height);
    try {
      renderer.shadowMap.enabled = true;
      sun.shadow.autoUpdate = false;
      // In the dark nothing throws one. On a phone they are drawn on every other frame.
      sun.shadow.needsUpdate = sun.intensity > 0.01 && !veiled.length && (!light || (reduced && !stays) || (odd = !odd));
      renderer.render(scene, camera);
    } finally {
      renderer.shadowMap.enabled = shadows;
      renderer.setViewport(0, 0, surface.clientWidth, surface.clientHeight);
    }
    if (stays) return true;
    // The rover is never still for long, and the lamps never.
    return !reduced && 'ambient';
    function prepare(s: NonNullable<typeof site>, look: MoonPictureLook, picture: MoonPicture) { return dress(s, look, picture, { dt, beat, reduced, day, up, toSun }); }
  };

  /** Put everything where it is at this moment. True while lamps are still coming on. */
  function dress(s: NonNullable<typeof site>, look: MoonPictureLook, picture: MoonPicture, at: { dt: number; beat: number; reduced: boolean; day: number; up: number; toSun: Vector3 }) {
    const { beat, reduced, day, up } = at, { form } = s, { skip } = picture, top = form.top, moon = moons[s.s.moon];
    const hang = s.rig.raise(look.rig), working = look.drilling && !look.cutting, craft = look.craft, trips = craft && skip && craft.task === 'dig' && skip.hours > 2.5 * craft.hours;
    const trip = !craft ? 0 : reduced ? 0.5 : trips ? (clamp(skip.share, 0, 0.999) * 2) % 1 : craft.share, busy = !!craft && trip > 0.14 && trip < 0.86;
    if (working || look.cutting || busy) run += beat * (skip ? 15 : 3.4);
    s.rig.run(working ? run : 0);
    const tug = look.tug, laden = tug?.does === 'loads' ? Math.floor(tug.pods * clamp(tug.share * 1.15, 0, 1)) : (tug?.pods ?? 0);
    s.pods.count = clamp(look.pods - (tug?.does === 'loads' ? laden : 0), 0, PODS);
    for (const id of look.open) {
      if (s.rooms.has(id)) continue;
      const { at: spot, out } = form.door(id), room = makeRoom(id, spot, out, 1);
      s.rooms.set(id, { ...room, lit: last && shot ? 0 : 1 });
      s.deep.add(room.root);
    }
    let lighting = false;
    for (const [id, room] of s.rooms) {
      room.root.visible = look.open.includes(id);
      if (room.lit < 1) {
        room.lit = reduced ? 1 : Math.min(1, room.lit + beat * 0.9);
        lighting = true;
      }
      room.glow(room.lit < 0.5 ? (Math.sin(room.lit * 60) > 0.2 ? 0.7 : 0.1) : 1);
      if (room.spin) room.spin.rotation.z = clock * 0.35;
    }
    if (look.base && s.base) {
      s.base.set(look.base);
      s.base.turn(reduced ? 0 : clock, at.toSun, day, reduced);
      const t = film, on = t < 1.3 ? 0.03 : t < 2.8 ? (Math.sin(t * 31) * Math.sin(t * 13) > 0.1 ? 0.75 : 0.08) : 1;
      s.base.lamps.material.color.setScalar(filmed?.kind === 'town' ? on : 1);
      const bay = look.base.bays.find((b) => b.id === 'slip' && b.state !== 'waits'), kind = look.base.hull?.kind ?? filmed?.hull ?? s.slip?.kind ?? 'ox';
      if (s.slip && (!bay || s.slip.kind !== kind)) {
        s.slip.dispose();
        s.slip = undefined;
      }
      if (bay) {
        if (!s.slip) s.deep.add((s.slip = makeSlip(form, kind, s.base.skin, s.base.lamps.material)).root);
        const goes = filmed?.kind === 'hull' && !look.base.hull ? liftOff(film, s.slip.place.height) : undefined;
        s.slip.set(bay.state === 'cut' ? bay.share : 1, bay.state === 'runs', goes ? { name: filmed!.name, share: 1 } : look.base.hull, goes?.up, goes?.burns);
      }
    }
    if (moon.loose) {
      if (picture.ships.length && !s.ships) s.root.add((s.ships = companyCraft(s.hull)).root);
      s.ships?.update(picture.ships, s.lanes, picture.now, Math.min(at.dt, 0.1), reduced, () => false);
    }
    const cut = look.cutting;
    s.cut.root.visible = !!cut;
    if (cut) {
      const { at: spot, out } = form.door(cut.id);
      stand(s.cut.root, spot, out);
      if (cut.id === 'shaft') s.cut.root.rotation.x = -Math.PI / 2;
      s.cut.root.scale.setScalar(0.95);
      s.cut.set(cut.share, run);
    }

    // ── Our craft ──
    const raising = look.rig > 0 && look.rig < 1;
    s.wren.root.visible = raising || !!craft;
    if (raising) {
      s.wren.load('empty');
      s.wren.root.position.set(1.5 * Math.sin(clock * 0.5), 1.2 * Math.sin(clock * 0.37), hang + 15 + 0.6 * Math.sin(clock * 0.8));
      s.wren.root.rotation.set(0.02 * Math.sin(clock * 0.6), 0.03 * Math.sin(clock * 0.43), 0.5);
    } else if (craft) {
      s.wren.load('drill');
      const place = docks(look) ? form.door('dock') : undefined, side = look.rig ? 15 : 0;
      if (place) v.set(place.at[0] + place.out[0] * 15, place.at[1] + place.out[1] * 15, place.at[2] - top + 1.6);
      else v.set(side, side, 2.1);
      const down = trip < 0.14 ? 1 - ease(trip / 0.14) : 0, left = trip > 0.86 ? ((trip - 0.86) / 0.14) ** 2 : 0;
      s.wren.root.position.set(v.x - 2 * down + 120 * left, v.y + 8 * down + 70 * left, v.z + 17 * down + 75 * left + (down ? 0.5 * Math.sin(clock * 0.8) : 0));
      s.wren.root.rotation.set(0.03 * down * Math.sin(clock * 0.6), -0.25 * Math.sin(Math.PI * Math.min(1, left * 2)), 0.5 - 0.5 * down + 0.9 * left);
    }
    // ── The tug: down on her jets, and up over the edge with a full back ──
    if (tug && !s.tug) {
      const flare = new Sprite(new SpriteMaterial({ map: dot, color: 0x9fd8ff, blending: AdditiveBlending, depthWrite: false, transparent: true }));
      flare.position.set(-16, 0, 3.6);
      s.tug = { ...makeTug(new Color(moonInks[s.s.moon].edge).getHex()), flare };
      s.tug.root.add(flare);
      s.root.add(s.tug.root);
    }
    if (s.tug) s.tug.root.visible = !!tug;
    if (tug && s.tug) {
      const moves = tug.does !== 'loads' && !reduced, away = !moves ? 0 : tug.does === 'comes' ? (1 - tug.share) ** 2 : tug.share ** 2.2, side = tug.does === 'comes' ? -1 : 1;
      s.tug.root.position.set(2 + side * 160 * away, -21 + 45 * away, 0.1 + 150 * away + (moves ? 5 * Math.sin(Math.PI * Math.min(1, away * 3)) : 0));
      s.tug.root.rotation.set(0, -side * 0.35 * Math.min(1, away * 4), 0.1 + 0.25 * Math.min(1, away * 3));
      const burns = moves && side > 0 && away > 0.015;
      s.tug.set(laden, burns, moves && away < 0.3);
      s.tug.flare.visible = burns;
      s.tug.flare.scale.setScalar(13 + 3 * Math.sin(clock * 23));
    }
    s.spray.points.visible = (working || (busy && !docks(look))) && !reduced && !moon.air;
    s.spray.uniforms.flow.value = working ? 0.8 : 1;
    s.spray.uniforms.time.value = clock;
    s.spray.uniforms.sun.value = 0.16 + 0.84 * day;
    if (s.lake) {
      s.lake.uniforms.time.value = reduced ? 0 : clock;
      s.lake.uniforms.day.value = up;
      s.lake.uniforms.lamps.value = look.open.length ? 1 : look.rig >= 1 ? 0.4 : 0;
    }
    for (const jet of s.breath) {
      jet.plume.uniforms.time.value = reduced ? 4 : clock;
      // Lit from behind or from the side it is white. At night one sees the stars through it.
      jet.plume.uniforms.dim.value = jet.dim * (0.3 + 0.7 * up);
    }

    // ── What goes about ──
    const lived = look.people > 0;
    if (s.hopper) {
      const [x, y] = PADS.hopper, hop = reduced ? { up: 0, aside: 0, burn: 0, lean: 0 } : hopAt(clock + 12), ground = form.high(x, y) + 0.6;
      s.hopper.root.visible = lived && !!hop;
      if (hop) {
        s.hopper.root.position.set(x + hop.aside, y + hop.aside * 0.5, ground + hop.up);
        s.hopper.root.rotation.set(0, hop.lean, 0.7);
        s.hopper.burn(hop.burn);
      }
    }
    if (s.rover && s.round) {
      // Three metres a second, which is as fast as anybody drives there, and a stop for a look where the rail begins.
      const metres = reduced ? 40 : clock * 3.1;
      s.rover.root.visible = lived;
      s.round.tracks.visible = lived || look.rig >= 1;
      s.round.place(s.rover.root, metres);
      s.rover.roll(metres);
    }
    if (s.rail) {
      s.rail.root.visible = !!look.driver;
      s.rail.work(clock + CYCLE * 0.6, !!look.driver?.runs, reduced, moon.gravity);
    }
    return lighting;
  }
  return {
    render,
    at(x: number, y: number): { ship: string } | 'base' | undefined {
      const box = el.getBoundingClientRect(), id = mapHit(hits, x - box.left - box.width / 2, y - box.top - box.height / 2)?.id;
      return id?.startsWith(SHIP_HIT) ? { ship: id.slice(SHIP_HIT.length) } : id ? 'base' : undefined;
    },
    dispose() {
      gone = true;
      resize.disconnect();
      input.dispose();
      site?.dispose();
      host?.world.dispose();
      if (air) { air.mesh.geometry.dispose(); air.mesh.material.dispose(); }
      sun.shadow.dispose();
      glare.material.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
