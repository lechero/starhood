import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, IcosahedronGeometry, InstancedMesh,
  Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, PointLight, Points, Quaternion, Scene, ShaderMaterial, Sprite, SpriteMaterial, Vector3,
} from 'three';
import { TAU } from '~/lib/astro/constants';
import { PAD, rockForm, roomScale, type RockForm, type V3 } from '~/lib/uncharted/rock-form';
import { rockInks } from '~/lib/uncharted/rock-look';
import { docks, type SiteLook, type SiteShot } from '~/lib/uncharted/rock-site';
import { regions, type Rock } from '~/lib/uncharted/rocks';
import type { RoomId } from '~/lib/uncharted/types';
import { livingSol } from '~/lib/world/system';
import type { InteriorFrame } from '../aurora/interior/view';
import { OrbitInput } from '../camera';
import { disposeModel } from '../outposts/parts';
import { shipOrbit } from '../ship-transit';
import { planet } from '../ship-worlds';
import { createSky } from '../sky';
import { makeGlowTexture } from '../textures';
import { handheld } from '../turns';
import { makeCut, makePods, makeRig, makeRoom, makeTug, PODS, stand, type RoomModel } from './rock-works';
import { makeScouts, scanShader, type ScanUniforms } from './scouts';
import { makeWren } from './wren';

// Her rock in the main view, in metres: the lump itself under its own sky, the
// rig, the rooms and whoever is at work on it. It draws with the deck's own
// renderer, and stands on the rock: the sun, the stars and the world go round.

/** Where the sun and the world stand when the light is good, and what the sky turns about. */
const SUN = new Vector3(-0.84, -0.34, 0.42).normalize(),
  WORLD = new Vector3(0.2, 0.95, 0.19).normalize(),
  // Where she lies with us aboard: behind whoever looks at the rock first.
  SHIP = new Vector3(-0.5, -0.82, 0.28).normalize(),
  AXLE = new Vector3(0.12, 0.74, 0.66).normalize();
const FOV = 42;
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const ease = (t: number) => t * t * (3 - 2 * t);

// ── The ground ─────────────────────────────────────────────────────────

function groundMesh(rock: Rock, form: RockForm, detail: number, scan: ScanUniforms) {
  // One ball of triangles, its corners shared, and closer together on top where people work.
  const ball = new IcosahedronGeometry(1, detail).attributes.position;
  const index: number[] = [], known = new Map<string, number>(), xyz: number[] = [], rgb: number[] = [];
  const base = new Color(rockInks[rock.cls].rock), edge = new Color(rockInks[rock.cls].edge), tone = new Color();
  for (let i = 0; i < ball.count; i++) {
    const d: V3 = [ball.getX(i), ball.getY(i), ball.getZ(i)];
    const key = d.map((v) => Math.round(v * 1e4)).join();
    let at = known.get(key);
    if (at === undefined) {
      known.set(key, (at = xyz.length / 3));
      const polar = Math.acos(clamp(d[2], -1, 1)), close = Math.PI * (polar / Math.PI) ** 1.4, flat = Math.hypot(d[0], d[1]) || 1;
      const p = form.at((d[0] / flat) * Math.sin(close), (d[1] / flat) * Math.sin(close), Math.cos(close));
      xyz.push(...p);
      // Ground that was worked is paler: dust off the drill.
      const worn = 1 - ease(clamp((Math.hypot(p[0], p[1]) - PAD * 0.7) / (PAD * 0.8), 0, 1));
      tone.copy(base).lerp(edge, p[2] > 0 ? 0.18 * worn : 0);
      rgb.push(tone.r, tone.g, tone.b);
    }
    index.push(at);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(rgb), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return new Mesh(geometry, stone(rock, scan));
}
/** Rock with grit, pits and veins down to a hand’s breadth, so the corners of the mesh never show. */
function stone(rock: Pick<Rock, 'cls'>, scan: ScanUniforms) {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: rock.cls === 'M' ? 0.62 : 0.96, metalness: rock.cls === 'M' ? 0.34 : 0.02 });
  const vein = { C: '0.10', S: '0.16', M: '0.22', V: '0.30' }[rock.cls];
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, scan);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRock;' + scanShader.vertexHead)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRock = position;' + scanShader.vertex);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vRock;
        ${scanShader.head}
        float rHash(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
        float rNoise(vec3 p){
          vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 d=vec2(1.,0.);
          return mix(mix(mix(rHash(i),rHash(i+d.xyy),f.x),mix(rHash(i+d.yxy),rHash(i+d.xxy),f.x),f.y),
            mix(mix(rHash(i+d.yyx),rHash(i+d.xyx),f.x),mix(rHash(i+d.yxx),rHash(i+1.),f.x),f.y),f.z);
        }
        float rPit(vec3 p){ float n=rNoise(p); return smoothstep(.62,.82,n); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float broad=rNoise(vRock*.028+7.), mid=rNoise(vRock*.11), fine=rNoise(vRock*.55), grit=rNoise(vRock*2.3);
        float seam=smoothstep(.06,.0,abs(rNoise(vRock*.034+31.)-.5));
        diffuseColor.rgb*=.5+.72*broad+.3*mid+.26*fine+.2*grit;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.9+.02,seam*${vein}*2.);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + scanShader.light)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float far=length(vViewPosition);
          float h=3.4*mid-1.7*rPit(vRock*.07+3.)+(.62*fine-.34*rPit(vRock*.31))*(1.-smoothstep(260.,900.,far))+.11*grit*(1.-smoothstep(70.,260.,far));
          vec3 sx=-dFdx(vViewPosition), sy=-dFdy(vViewPosition);
          vec3 r1=cross(sy,normal), r2=cross(normal,sx);
          float det=dot(sx,r1);
          vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
          normal=normalize(abs(det)*normal-g);
        }`);
  };
  return material;
}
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

// ── The view ───────────────────────────────────────────────────────────

export interface RockPicture {
  look: SiteLook;
  shot: SiteShot;
  /** While hours go by at once: how far through them it is, and how many. */
  skip?: { share: number; hours: number };
  /** Screen pixels taken up over and under the picture, by what lies on it. */
  clear: { top: number; bottom: number };
}
export function rockView(el: HTMLElement, read: () => RockPicture | undefined, wake: () => void) {
  const light = handheld();
  const scene = new Scene(),
    camera = new PerspectiveCamera(FOV, 1, 0.8, 30_000);
  const input = new OrbitInput(el, wake),
    resize = new ResizeObserver(wake);
  resize.observe(el);
  input.minDistance = 0.3;
  const sun = new DirectionalLight(0xfff1dc, 4.6);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(light ? 1024 : 2048);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.16;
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
  let shot = '', range = 0, swing = 0, turned = 0, clock = 0, run = 0, skipping: { turns: number } | undefined, last = 0;
  /** The way a camera looks at a place from outside. */
  const bearing = (p: Vector3) => Math.atan2(p.x, -p.y);
  const was = new Vector3(), pivot = new Vector3(), target = new Vector3(), toSun = new Vector3(), toWorld = new Vector3(), v = new Vector3(), w = new Vector3();

  function build(rock: Rock) {
    const form = rockForm(rock), root = new Group();
    const scouts = makeScouts(form, dot);
    const ground = groundMesh(rock, form, light ? 34 : 54, scouts.scan);
    ground.receiveShadow = ground.castShadow = true;
    const loose = stones(form, rock, ground.material);
    const top = new Group();
    top.position.z = form.top;
    const rig = makeRig(), pods = makePods(new Color(rockInks[rock.cls].edge).getHex()), cut = makeCut();
    // A Wren takes the light of the scene she stands in.
    const skin = new MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.15, side: DoubleSide });
    const wren = makeWren(skin);
    wren.root.traverse((o) => { o.castShadow = true; });
    const dust = makeDust(light ? 260 : 620, rockInks[rock.cls].edge), spray = makeDust(light ? 220 : 480, rockInks[rock.cls].edge);
    top.add(rig.root, pods, dust.points);
    cut.root.add(spray.points);
    root.add(ground, loose, top, cut.root, wren.root, scouts.root);
    scene.add(root);
    const scale = roomScale(rock.metres);
    return {
      rock, form, root, rig, pods, cut, wren, scouts, out: clock, dust, spray, scale, tug: undefined as (ReturnType<typeof makeTug> & { flare: Sprite }) | undefined, rooms: new Map<RoomId, RoomModel & { lit: number }>(),
      dispose() {
        for (const room of this.rooms.values()) disposeModel(room.root);
        wren.root.removeFromParent();
        wren.dispose();
        skin.dispose();
        scouts.dispose();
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
    if (to === 'rock') return { at: target.set(0, 0, s.form.half[2] * 0.12), az: -0.42, polar: 1.3, range: s.rock.metres * 1.5 };
    // Beside a scout and a little behind her, with the ground she scans beyond.
    if (to === 'scouts') return { at: target.copy(s.scouts.first), az: bearing(s.scouts.first) + 0.62, polar: 1.16, range: 21 };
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
    const { look, skip } = picture;
    if (site?.rock.id !== look.rock.id) {
      site?.dispose();
      site = build(look.rock);
      shot = '';
    }
    const s = site, { form } = s, near = regions[look.rock.region];
    if (host?.id !== near.near) {
      host?.world.pole.removeFromParent();
      host?.world.dispose();
      const world = planet(livingSol.bodies.find((b) => b.id === near.near)!, wake);
      world.pole.rotation.x = Math.PI / 2;
      heavens.add(world.pole);
      host = { world, id: near.near };
    }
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
    const body = livingSol.bodies.find((b) => b.id === near.near)!, far = 11_000;
    host.world.pole.position.copy(WORLD).multiplyScalar(far);
    host.world.pole.scale.setScalar((far * body.radiusKm) / (near.far * 1000));
    sun.intensity = 4.6 * clamp(toSun.z * 5 + 0.6, 0, 1);
    shine.position.copy(toWorld).multiplyScalar(100);

    // ── What stands there ──
    const hang = form.top + s.rig.raise(look.rig);
    const working = look.drilling && !look.cutting;
    // A hold is filled in many trips. Two of them are enough to see in one skip, and who wants no movement sees her at work.
    const craft = look.craft, trips = craft && skip && craft.task === 'dig' && skip.hours > 2.5 * craft.hours;
    const trip = !craft ? 0 : reduced ? 0.5 : trips ? (clamp(skip.share, 0, 0.999) * 2) % 1 : craft.share;
    const busy = !!craft && trip > 0.14 && trip < 0.86;
    if (working || look.cutting || busy) run += beat * (skip ? 15 : 3.4);
    s.rig.run(working ? run : 0);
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
    s.dust.uniforms.flow.value = reduced ? 0 : working ? 0.75 : bit;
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

    // ── The camera ──
    const to = frame(s, picture.shot, !look.rig);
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
        range = to.range;
      } else input.turnTo(to.az, to.polar);
      input.zoomTo(1);
      shot = picture.shot;
    }
    // From far enough off it is the rock one looks at, and no longer the room.
    const back = picture.shot === 'rock' ? 0 : ease(clamp((input.distance - 1.3) / Math.max(0.5, input.maxDistance - 1.3), 0, 1));
    to.at.lerp(w.set(0, 0, form.half[2] * 0.12), back);
    const glide = reduced ? 1 : 1 - Math.exp(-2.6 * Math.min(dt, 0.1));
    const settling = Math.abs(range - to.range) > 0.05 || pivot.distanceToSquared(to.at) > 0.01;
    range += (to.range - range) * glide;
    pivot.lerp(to.at, glide);
    const moving = input.update(reduced ? 10 : dt);
    // The rig fits into what is left of the screen, however narrow it is.
    const clear = picture.clear, free = Math.max(0.3 * rect.height, rect.height - clear.top - clear.bottom);
    const aspect = rect.width / rect.height, tall = rect.height / free;
    camera.aspect = aspect;
    const fit = Math.max(tall, (picture.shot === 'rock' ? 0.96 : 0.86) / aspect);
    const distance = range * input.distance * fit;
    shipOrbit(input.azimuth + swing, input.polar, camera.quaternion);
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(pivot);
    // Never inside the rock.
    const out = camera.position.length(), ground = Math.hypot(...form.at(camera.position.x, camera.position.y, camera.position.z));
    if (out < ground + 5) camera.position.multiplyScalar((ground + 5) / out);
    camera.near = clamp(distance * 0.02, 0.8, 12);
    const shift = (clear.bottom - clear.top) / 2;
    if (Math.abs(shift) > 1) camera.setViewOffset(rect.width, rect.height, 0, shift, rect.width, rect.height);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    s.scouts.shine(camera.position, (2 * Math.tan((FOV * Math.PI) / 360)) / rect.height);
    heavens.position.copy(camera.position);
    heavens.updateMatrixWorld();
    w.copy(toSun).negate();
    // It asks where the world is from the sun, and where Earth is. Nobody can tell from here.
    host.world.rotate(2_451_545, true, [w.x, w.y, w.z], [0, 0, 0], camera, 0);

    // ── Light where one looks ──
    const reach = Math.round(picture.shot === 'rock' ? s.rock.metres * 0.62 : 74 + Math.max(0, s.rock.metres * 0.62 - 74) * back);
    sun.target.position.copy(to.at);
    sun.position.copy(to.at).addScaledVector(toSun, reach * 2.4);
    if (sun.shadow.camera.right !== reach) {
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: reach * 5 });
      sun.shadow.camera.updateProjectionMatrix();
    }
    const dark = 1 - day;
    lamps[0].position.set(3, -13, form.top + 17);
    lamps[0].intensity = look.rig >= 1 ? 260 + 1100 * dark : raising ? 1300 * dark : craft ? 620 * dark : 0;
    const beside: RoomId | undefined = cut?.id ?? (picture.shot !== 'rock' && picture.shot !== 'works' && picture.shot !== 'scouts' ? picture.shot : look.open.at(-1));
    if (beside) {
      const { at, out: way } = form.door(beside);
      lamps[1].position.set(at[0] + way[0] * 13, at[1] + way[1] * 13, at[2] + way[2] * 13 + 4);
      lamps[1].color.setHex(cut ? 0xffd08a : beside === 'quarters' ? 0xffc98a : beside === 'dock' || beside === 'vault' ? 0xffa53a : 0x8fe2ff);
      // The cutter spits.
      lamps[1].intensity = (cut ? 500 + (reduced ? 0 : 420 * Math.abs(Math.sin(clock * 31) * Math.sin(clock * 17))) : 120) + 520 * dark;
    } else lamps[1].intensity = 0;
    last = 1;

    const surface = renderer.domElement, whole = surface.getBoundingClientRect(), shadows = renderer.shadowMap.enabled;
    const px = renderer.getPixelRatio() * rect.height;
    for (const d of [s.dust, s.spray]) d.uniforms.px.value = px * 1.3;
    renderer.setViewport(rect.left - whole.left, whole.bottom - rect.bottom, rect.width, rect.height);
    try {
      renderer.shadowMap.enabled = true;
      renderer.render(scene, camera);
    } finally {
      renderer.shadowMap.enabled = shadows;
      renderer.setViewport(0, 0, surface.clientWidth, surface.clientHeight);
    }
    if (moving || settling || lighting || skip) return true;
    // The scouts are never still.
    return !reduced && 'ambient';
  };
  return {
    render,
    dispose() {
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
