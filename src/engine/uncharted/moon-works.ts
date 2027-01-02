import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, Quaternion,
  ShaderMaterial, Sprite, SpriteMaterial, Vector3, type Texture,
} from 'three';
import { TAU } from '~/lib/astro/constants';
import { PADS, RAIL, ROUTE, type MoonForm } from '~/lib/uncharted/moon-ground';
import { Parts, sides, type XYZ } from '../outposts/parts';
import { amber, cold, copper, dark, hull, lamp, mint, pale, post, red, slate, steel, warm, white, yellow } from './works-kit';

// What goes about on a moon, in metres, with Z up from the level ground: the
// hopper and its landing place, the rover and the tracks it leaves, the rail of
// a mass driver with what it throws, and the dust off the drill.

// ── The hopper ─────────────────────────────────────────────────────────

/** A cab on four long legs over a ring of tanks. It carries six people or four pods, and goes up and down all day. */
export function makeHopper(dot: Texture) {
  const p = new Parts(), f = new Parts();
  p.disc(0, 0, 3.4, 3.1, 1.1, slate);
  for (let i = 0; i < 4; i++) {
    const a = (TAU * (i + 0.5)) / 4, c = Math.cos(a), s = Math.sin(a);
    p.sphere(c * 2.5, s * 2.5, 4.1, 1.25, 1.25, 1.35, i % 2 ? pale : 0xd9a441);
    p.beam([c * 2.6, s * 2.6, 3.6], [c * 5.6, s * 5.6, 0.5], 0.24, steel);
    p.beam([c * 2.2, s * 2.2, 5], [c * 4.5, s * 4.5, 1.7], 0.14, pale);
    p.disc(c * 5.6, s * 5.6, 0.22, 1.05, 0.34, yellow);
  }
  p.disc(0, 0, 5.2, 2.7, 0.5, hull);
  p.disc(0, 0, 6.9, 2.3, 3, white);
  p.sphere(0, 0, 8.4, 2.3, 2.3, 1.5, steel);
  p.disc(0, 0, 9.9, 0.7, 0.5, slate);
  for (let i = -2; i <= 2; i++) p.radial(0, 0, 7.3, 2.24, -Math.PI / 2 + i * 0.42, 0.2, 0.74, 1.15, cold, true);
  p.disc(0, 0, 6, 2.36, 0.26, 0xe2582c);
  p.box(0, 2.3, 6.5, 1.5, 0.3, 2.1, slate);
  p.box(0, 2.46, 6.5, 1.1, 0.1, 1.7, warm, 0, true);
  p.beam([1.3, 0.8, 9], [1.3, 0.8, 11.6], 0.08, steel);
  p.sphere(1.3, 0.8, 11.7, 0.26, 0.26, 0.26, red, true);
  for (const s of sides) p.sphere(s * 2.5, 0, 5.9, 0.22, 0.22, 0.22, s > 0 ? mint : red, true);
  p.disc(0, 0, 2.5, 0.8, 0.9, dark);
  p.disc(0, 0, 1.9, 1.15, 0.5, hull);
  f.disc(0, 0, 1.5, 0.72, 0.5, 0xd8f0ff, true);
  const root = new Group(), body = p.build('Hopper'), fire = f.build('Hopper fire');
  const flare = new Sprite(new SpriteMaterial({ map: dot, color: 0xa9dcff, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  flare.position.z = 0.6;
  root.name = 'Hopper';
  root.add(body, fire, flare);
  return { root, burn(level: number) { fire.visible = flare.visible = level > 0.02; flare.scale.setScalar(5 + 8 * level); }, dispose() { flare.material.dispose(); } };
}
/** Where the hopper is, so many seconds on: how high, how far to the side, how hard it burns, and whether it stands. It falls with its engine off for most of the way down, as one does without air. */
export const HOP = 64;
export function hopAt(seconds: number) {
  const t = ((seconds % HOP) + HOP) % HOP;
  if (t < 9) { const k = 1 - t / 9; return { up: 260 * k * k, aside: 210 * k * k, burn: 0.35 + 0.65 * (1 - k), lean: -0.3 * k }; }
  if (t < 40) return { up: 0, aside: 0, burn: 0, lean: 0 };
  if (t < 52) { const k = (t - 40) / 12; return { up: 520 * k * k, aside: 380 * k ** 2.6, burn: 1, lean: 0.34 * k }; }
  return undefined;
}
/** A round of fused ground with lamps in its edge, and the way from it to the rig between two rows of them. */
export function makePads(form: MoonForm) {
  const p = new Parts(), [x, y] = PADS.hopper, z = form.high(x, y);
  p.disc(x, y, z - 1.6, 13.4, 4.2, 0x3b3f44);
  p.disc(x, y, z + 0.54, 12.6, 0.12, 0x4c5157);
  p.ring(x, y, z + 0.62, 8.4, 0.16, yellow);
  for (let i = 0; i < 12; i++) p.radial(x, y, z + 0.72, 12.9, (TAU * i) / 12, 0.5, 0.9, 0.36, i % 3 ? lamp : amber, true);
  for (const [dx, dy] of [[-17, 9], [-20, 3]] as const) {
    const g = form.high(x + dx, y + dy);
    p.disc(x + dx, y + dy, g + 2.4, 2, 5.6, white);
    p.sphere(x + dx, y + dy, g + 5.2, 2, 2, 1.2, steel);
    p.beam([x + dx, y + dy, g + 1.2], [x - 12, y + 3, z + 0.6], 0.16, copper);
  }
  post(p, x - 15, y - 10, 5, form.high(x - 15, y - 10));
  // Lamps by the way in.
  for (let i = 1; i < 8; i++) {
    const t = i / 8, px = x + (20 - x) * t, py = y + (-62 - y) * t - 10 * Math.sin(Math.PI * t), g = form.high(px, py);
    if (form.into(px, py) > -6) continue;
    p.beam([px, py, g - 0.6], [px, py, g + 1.3], 0.09, steel);
    p.box(px, py, g + 1.4, 0.34, 0.34, 0.3, lamp, 0, true);
  }
  return p.build('Landing place');
}

// ── The rover ──────────────────────────────────────────────────────────

const WHEEL = 1.05;
export function makeRover() {
  const p = new Parts(), w = new Parts();
  p.box(0, 0, 1.7, 7.4, 2.5, 0.5, slate);
  p.box(1.7, 0, 3.1, 3.4, 2.7, 2.3, white);
  p.box(1.7, 0, 4.4, 3.6, 2.9, 0.3, 0xe2582c);
  p.box(3.46, 0, 3.4, 0.12, 2.2, 1.2, cold, 0, true);
  for (const s of sides) {
    p.box(2.2, s * 1.38, 3.4, 1.8, 0.1, 1, warm, 0, true);
    p.box(3.9, s * 0.9, 2, 0.3, 0.6, 0.5, 0xfffbe8, 0, true);
    p.box(-3.72, s * 1, 2, 0.1, 0.4, 0.3, red, 0, true);
    for (const x of [-2.7, 0, 2.7]) p.beam([x, s * 1.1, 1.6], [x, s * 1.7, WHEEL], 0.16, steel);
  }
  // A pod on its back, and the dish that talks to the port.
  p.box(-1.8, 0, 3.1, 3.6, 2.2, 2, yellow);
  for (const x of [-3, -0.6]) p.box(x, 0, 3.1, 0.24, 2.4, 2.2, dark);
  p.beam([0.5, 0.9, 4.5], [0.5, 0.9, 6], 0.07, steel);
  p.disc(0.5, 0.9, 6.1, 0.7, 0.14, pale);
  p.sphere(0.5, 0.9, 6.35, 0.16, 0.16, 0.16, amber, true);
  w.beam([0, -0.35, 0], [0, 0.35, 0], WHEEL, 0x22272c, false, true);
  for (let i = 0; i < 10; i++) w.beam([Math.cos(i * 0.628) * WHEEL, -0.36, Math.sin(i * 0.628) * WHEEL], [Math.cos(i * 0.628) * WHEEL, 0.36, Math.sin(i * 0.628) * WHEEL], 0.09, steel);
  w.beam([0, -0.4, 0], [0, 0.4, 0], 0.36, yellow);
  const root = new Group(), body = p.build('Rover'), model = w.build('Wheel').children[0] as Mesh, wheels = new InstancedMesh(model.geometry, model.material, 6);
  wheels.name = 'Wheels';
  wheels.castShadow = true;
  root.name = 'Rover';
  root.add(body, wheels);
  const m = new Matrix4(), q = new Quaternion(), at = new Vector3(), one = new Vector3(1, 1, 1), axle = new Vector3(0, 1, 0);
  return {
    root,
    roll(metres: number) {
      q.setFromAxisAngle(axle, metres / WHEEL);
      for (let i = 0; i < 6; i++) wheels.setMatrixAt(i, m.compose(at.set(-2.7 + (i % 3) * 2.7, i < 3 ? 1.85 : -1.85, WHEEL), q, one));
      wheels.instanceMatrix.needsUpdate = true;
    },
    dispose() { wheels.dispose(); },
  };
}
/** The round it makes, on the ground, and the tracks of everybody who has made it. */
export function makeRound(form: MoonForm) {
  const curve = new CatmullRomCurve3(ROUTE.map(([x, y]) => new Vector3(x, y, 0)), true, 'catmullrom', 0.5), long = curve.getLength(), n = Math.round(long / 2.4);
  const xyz: number[] = [], index: number[] = [], at = new Vector3(), way = new Vector3();
  for (const [lane, off] of [-1.85, 1.85].entries())
    for (let i = 0; i <= n; i++) {
      curve.getPointAt((i % n) / n, at);
      curve.getTangentAt((i % n) / n, way);
      for (const e of [-0.34, 0.34]) {
        const x = at.x - way.y * (off + e), y = at.y + way.x * (off + e);
        xyz.push(x, y, form.high(x, y) + 0.06);
      }
      const v = 2 * (lane * (n + 1) + i);
      if (i < n) index.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  geometry.setIndex(index);
  const material = new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.27, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
  const tracks = new Mesh(geometry, material);
  tracks.name = 'Tracks';
  return {
    tracks, long,
    /** Put something on the round, so many metres along, with its nose the way it goes and its feet on the slope. */
    place(root: Group, metres: number) {
      const u = (((metres / long) % 1) + 1) % 1;
      curve.getPointAt(u, at);
      curve.getTangentAt(u, way);
      const a = form.high(at.x + way.x * 2.7, at.y + way.y * 2.7), b = form.high(at.x - way.x * 2.7, at.y - way.y * 2.7), l = form.high(at.x - way.y * 1.8, at.y + way.x * 1.8), r = form.high(at.x + way.y * 1.8, at.y - way.x * 1.8);
      root.position.set(at.x, at.y, (a + b + l + r) / 4);
      root.rotation.set(Math.atan2(l - r, 3.6), -Math.atan2(a - b, 5.4), Math.atan2(way.y, way.x), 'ZYX');
    },
  };
}

// ── The mass driver ────────────────────────────────────────────────────

const PITCH = 25;
/** Seconds from one pod to the next, and of those the ones in which the drums fill. */
export const CYCLE = 15, CHARGE = 4.5;
/**
 * The rail, from its breech to where the pod leaves it, with a coil every 25
 * metres. `speed` is what it takes to get up to the port, in m/s. One speed up
 * over one length of rail: what a pod goes through follows from the two.
 */
export function makeRail(form: MoonForm, long: number, speed: number, dot: Texture) {
  const root = new Group(), [x0, y0] = RAIL.at, [wx, wy] = RAIL.way, low = form.high(x0, y0) + 4.2, n = Math.floor(long / PITCH);
  root.name = 'Mass driver';
  // As little of a slope as clears every rise on the way.
  let slope = 0.012;
  for (let d = 60; d <= long; d += 20) slope = Math.max(slope, (form.high(x0 + wx * d, y0 + wy * d) + 4 - low) / d);
  const level = (d: number) => low + slope * d, yaw = Math.atan2(wy, wx), rise = Math.atan(slope);
  const on = (d: number, out: Vector3) => out.set(x0 + wx * d, y0 + wy * d, level(d));
  const legs = new Parts(), far: XYZ = [x0 + wx * long, y0 + wy * long, level(long)], near: XYZ = [x0, y0, low];
  for (const s of sides) legs.beam([near[0] - wy * s, near[1] + wx * s, near[2] - 0.9], [far[0] - wy * s, far[1] + wx * s, far[2] - 0.9], 0.24, steel);
  for (let i = 0; i <= n; i += i < 24 ? 1 : 2) {
    const d = i * PITCH, x = x0 + wx * d, y = y0 + wy * d, z = level(d);
    if (i % 4 === 0) legs.box(x - wy * 2.9, y + wx * 2.9, z + 1.5, 0.5, 0.5, 0.4, i % 8 ? lamp : amber, yaw, true);
    for (const s of sides) { const px = x - wy * s * 2.6, py = y + wx * s * 2.6; legs.beam([x - wy * s * 1.1, y + wx * s * 1.1, z - 1.2], [px, py, Math.min(z - 1.5, form.high(px, py)) - 1], 0.22, i % 4 ? slate : hull); }
  }
  // The breech: a bunker with soil on it, and one lit mouth.
  const a = yaw, put = (along: number, across: number, z: number, l: number, b: number, h: number, tone: number, lit = false) => legs.box(x0 + wx * along - wy * across, y0 + wy * along + wx * across, z, l, b, h, tone, a, lit);
  put(-9, 0, low + 0.2, 18, 11, 9.6, pale);
  put(-9, 0, low + 5.3, 19, 12, 0.7, slate);
  put(0.1, 0, low, 0.3, 5.4, 5.2, dark);
  put(0.3, 2.9, low, 0.3, 0.4, 5.4, 0x8fe2ff, true);
  put(0.3, -2.9, low, 0.3, 0.4, 5.4, 0x8fe2ff, true);
  for (let i = 0; i < 4; i++) put(-15.4 + i * 4, -5.6, low + 1.4, 2.4, 0.14, 1.1, i % 3 ? warm : cold, true);
  const model = legs.build('Rail');
  root.add(model);
  // A coil is a frame with eight corners: one shape, drawn so many times, in two draws.
  const hoop = (r: number, t: number, deep: number) => {
    const g: number[] = [], f: number[] = [];
    for (let i = 0; i < 8; i++) { const q = (TAU * (i + 0.5)) / 8; for (const [rr, xx] of [[r, -deep], [r + t, -deep], [r + t, deep], [r, deep]] as const) g.push(xx, Math.cos(q) * rr, Math.sin(q) * rr); }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const p = i * 4 + j, o = i * 4 + ((j + 1) % 4), u = ((i + 1) % 8) * 4 + j, v = ((i + 1) % 8) * 4 + ((j + 1) % 4); f.push(p, u, o, o, u, v); }
    const shape = new BufferGeometry();
    shape.setAttribute('position', new BufferAttribute(new Float32Array(g), 3));
    shape.setIndex(f);
    const flat = shape.toNonIndexed();
    shape.dispose();
    flat.computeVertexNormals();
    return flat;
  };
  const coils = new InstancedMesh(hoop(2.05, 0.75, 0.62), new MeshStandardMaterial({ color: 0xaab4be, metalness: 0.3, roughness: 0.5 }), n), uniforms = { shot: { value: -1 }, charge: { value: 0 }, live: { value: 1 } };
  const shine = new ShaderMaterial({
    uniforms,
    vertexShader: 'varying float along; uniform float shot,charge,live; void main(){ along=float(gl_InstanceID)*' + PITCH.toFixed(1) + '; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
    fragmentShader: `varying float along; uniform float shot,charge,live;
      void main(){
        // The drums fill the rail from the breech on. The pod goes by, and each coil is a while in going dark again.
        float full=charge*(1.-smoothstep(charge*3400.,charge*3400.+500.,along)), d=along-shot, hit=shot<0.?0.:d>0.?exp(-d/45.):exp(d/420.);
        float b=live*(.2+.5*full+2.2*hit);
        gl_FragColor=vec4(mix(vec3(.25,.7,1.),vec3(.95,1.,1.),clamp(hit*1.4,0.,1.))*b,1.);
        #include <colorspace_fragment>
      }`,
  }), glows = new InstancedMesh(hoop(1.9, 0.24, 0.5), shine, n);
  const m = new Matrix4(), q = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), yaw).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -rise)), at = new Vector3(), one = new Vector3(1, 1, 1);
  for (let i = 0; i < n; i++) { m.compose(on(i * PITCH + 8, at), q, one); coils.setMatrixAt(i, m); glows.setMatrixAt(i, m); }
  coils.castShadow = coils.receiveShadow = true;
  coils.frustumCulled = glows.frustumCulled = false;
  coils.name = 'Coils';
  glows.name = 'Coil lamps';
  const pod = new Mesh(new BoxGeometry(4.2, 2, 2), new MeshBasicMaterial({ color: 0xffe9c8 })), spark = new Sprite(new SpriteMaterial({ map: dot, color: 0xcfeeff, blending: AdditiveBlending, depthWrite: false, transparent: true, sizeAttenuation: false }));
  pod.quaternion.copy(q);
  root.add(coils, glows, pod, spark);
  const run = (2 * long) / speed, dir = new Vector3(wx, wy, slope).normalize();
  return {
    root, seconds: run,
    /** Half way along the first stretch of it, where one would stand to see it work. */
    look: new Vector3(x0 + wx * 74, y0 + wy * 74, low + 3),
    /** Where its light is, and how strong: with the pod, for as long as one could see by it. */
    at: new Vector3(), flash: 0,
    mouth: new Vector3(x0 + wx * 16 + wy * 15, y0 + wy * 16 - wx * 15, low + 9),
    /** So many seconds into its work, or standing still and dark. `fall` is how hard the moon pulls. */
    work(seconds: number, runs: boolean, still: boolean, fall: number) {
      const t = ((seconds % CYCLE) + CYCLE) % CYCLE, gone = t - CHARGE;
      uniforms.live.value = runs ? 1 : 0.12;
      uniforms.charge.value = !runs ? 0 : still ? 0.5 : gone < 0 ? t / CHARGE : Math.max(0, 1 - gone / run);
      const off = runs && !still && gone > 0 ? (gone < run ? long * (gone / run) ** 2 : long + speed * (gone - run)) : -1;
      // What is left of the light follows the pod off the end.
      uniforms.shot.value = off;
      pod.visible = !runs || still || gone < run;
      on(off > 0 ? Math.min(off, long) : 2, pod.position);
      spark.visible = off > 0 && off < long + speed * 6;
      this.flash = off > 0 && off < 900 ? 1 - off / 900 : 0;
      if (this.flash) on(off, this.at).z += 7;
      if (!spark.visible) return;
      on(Math.min(off, long), spark.position);
      if (off > long) { const s = gone - run; spark.position.addScaledVector(dir, off - long); spark.position.z -= 0.5 * fall * s * s; }
      spark.scale.setScalar(off > long ? 0.022 : 0.05);
    },
    dispose() { for (const mesh of [coils, glows]) mesh.dispose(); shine.dispose(); spark.material.dispose(); },
  };
}

// ── Dust off the drill ─────────────────────────────────────────────────

/** Every grain goes its own way up and comes down again where its speed takes it: no cloud, without air to hold one. `pull` is the weight of the place, in m/s². */
export function makeSpray(count: number, tint: string, pull: number) {
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.abs(Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1;
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('seed', new BufferAttribute(seeds, 4));
  // On Phobos it would be an hour before it came down. It is out of the light long before.
  const g = Math.max(0.25, pull);
  const uniforms = { time: { value: 0 }, flow: { value: 0 }, sun: { value: 1 }, px: { value: 600 }, tint: { value: new Color(tint) } };
  const points = new Points(geometry, new ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 seed; uniform float time,px,flow; varying float a;
      void main(){
        float up=2.4+5.2*seed.w, life=min(9.,2.*up/${g.toFixed(3)}), t=fract(time/life+seed.x)*life, turn=seed.y*6.2832, out_=(.5+3.2*seed.z)*t+1.3;
        vec4 v=modelViewMatrix*vec4(cos(turn)*out_,sin(turn)*out_,max(0.,up*t-.5*${g.toFixed(3)}*t*t),1.);
        a=(1.-.7*t/life)*smoothstep(0.,.2,t)*step(seed.x*.96,flow);
        gl_PointSize=clamp(px*(.16+.34*seed.z)/-v.z,1.,26.); gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `uniform vec3 tint; uniform float sun; varying float a;
      void main(){ float s=smoothstep(1.,.2,length(gl_PointCoord-.5)*2.)*a*.7; if(s<.005)discard; gl_FragColor=vec4(tint*(.1+1.2*sun),s);
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  points.name = 'Dust';
  return { points, uniforms, dispose() { geometry.dispose(); points.material.dispose(); } };
}
