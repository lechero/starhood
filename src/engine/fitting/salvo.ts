import {
  AdditiveBlending,
  Box3,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  type BufferGeometry,
  type Material,
} from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import { partById, type Component, type Family } from '../../lib/fitting/components';
import type { Loadout } from '../../lib/fitting/hardpoints';
import { rangeDrone } from '../aurora/range-effects';
import { barrels, drawn, seat, unitsPerMetre, type Barrel, type Body } from './mount';
import { macCoils } from './parts';

// One salvo of everything a ship carries, fired from the muzzles of her parts.
// The plan is plain data, so a test can read it. The picture is three draw
// calls whatever the number of guns: streaks, lights and target drones. The
// shaders work out every place from the clock, and nothing moves on the CPU.
// Times and distances are for the eye. What a gun does is in the catalog.

/** A round on a curve from `from` over `by` to `to`. A straight shot has `by` halfway. */
export type Shot = {
  from: Vec3;
  by: Vec3;
  to: Vec3;
  start: number;
  flight: number;
  /** Length of the streak as a share of the way. */
  tail: number;
  /** Above 1 it starts slowly and gathers speed. */
  ease: number;
  width: number;
  color: number;
  family: Family;
};
export type Light = {
  at: Vec3;
  start: number;
  rise: number;
  fall: number;
  size: number;
  color: number;
  /** A wave that spreads, in place of a flash. */
  wave?: true;
};
export type Drone = { at: Vec3; hit: number };
/** A ship on the range in place of a drone: her model, how much larger she is drawn than the one who
 * fires, the way she looks in the plane, and the way she goes between two moments. */
export type Prey = {
  hull: string;
  scale: number;
  heading: number;
  from: Vec3;
  to: Vec3;
  sets: number;
  arrives: number;
  /** When she is gone. Most of them live. */
  gone?: number;
};
export type SalvoPlan = {
  shots: Shot[];
  lights: Light[];
  drones: Drone[];
  /** When each mount opens fire, in seconds. */
  starts: Record<string, number>;
  seconds: number;
  prey?: Prey[];
  /** When a great gun shakes the ship that fires it. */
  jolts?: number[];
};

const REACH = 230,
  LANE = 30;
type Pattern = { rounds: number; gap: number; flight: number; tail: number; width: number; color: number };
const patterns: Partial<Record<Family, Pattern>> = {
  mac: { rounds: 1, gap: 0, flight: 0.34, tail: 0.5, width: 0.05, color: 0xffd9a0 },
  rail: { rounds: 3, gap: 0.42, flight: 0.44, tail: 0.24, width: 0.035, color: 0xffbe55 },
  gun: { rounds: 24, gap: 0.07, flight: 0.4, tail: 0.05, width: 0.03, color: 0xffcf83 },
  launcher: { rounds: 1, gap: 0, flight: 1.7, tail: 0.16, width: 0.05, color: 0xffa367 },
};
const plasma: Pattern = { rounds: 3, gap: 0.5, flight: 0.62, tail: 0.07, width: 0.13, color: 0x39ffdf };
const pulse: Pattern = { rounds: 6, gap: 0.16, flight: 0.46, tail: 0.1, width: 0.05, color: 0xb89aff };
// A beam is there all at once and stays for a moment: its tail is longer than the way.
const beam = (color: number, width: number, stays: number): Pattern => ({
  rounds: 1,
  gap: 0,
  flight: 0.1,
  tail: 10 * stays,
  width,
  color,
});
/** Guns that do not look like the rest of their family. */
const special: Record<string, Pattern> = {
  'laser-m': beam(0xff8d5a, 0.05, 0.5),
  'laser-l': beam(0xff8d5a, 0.05, 0.7),
  'particle-l': beam(0xe2a0ff, 0.035, 0.6),
  'particle-xl': beam(0xe2a0ff, 0.035, 0.9),
  'pulse-beam': beam(0x7fc4ff, 0.05, 1.5),
  'pulse-beam-turret': beam(0x7fc4ff, 0.05, 1.3),
  'mass-driver-m': { rounds: 2, gap: 0.8, flight: 0.9, tail: 0.05, width: 0.05, color: 0xffd9a0 },
  'coil-xs': { rounds: 10, gap: 0.13, flight: 0.36, tail: 0.08, width: 0.04, color: 0x9fd8ff },
  'coil-s': { rounds: 10, gap: 0.13, flight: 0.36, tail: 0.08, width: 0.04, color: 0x9fd8ff },
  'pd-kinetic': { rounds: 16, gap: 0.05, flight: 0.3, tail: 0.05, width: 0.03, color: 0xffcf83 },
  'pd-xs': { rounds: 16, gap: 0.05, flight: 0.3, tail: 0.05, width: 0.03, color: 0xffcf83 },
  'cannon-tri-s': { rounds: 2, gap: 0.9, flight: 0.5, tail: 0.12, width: 0.05, color: 0xffb060 },
  'rail-micro-xs': { rounds: 1, gap: 0, flight: 0.3, tail: 0.4, width: 0.06, color: 0xbfe2ff },
};
const patternOf = (part: Component) =>
  special[part.id] ??
  (part.family === 'energy' ? (part.id.startsWith('pulse') ? pulse : plasma) : patterns[part.family]);
/** Seconds that light gathers at the mouth of a gun that must charge. */
const GATHERS = 1.4;

export const along = (p: Vec3, d: Vec3, n: number): Vec3 => [p[0] + d[0] * n, p[1] + d[1] * n, p[2] + d[2] * n];
export const middle = (a: Vec3, b: Vec3): Vec3 => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
/** How a cell's missile turns after it has left its door: the way the bow points. */
export const downrange = (facing: Vec3): Vec3 =>
  Math.abs(facing[2]) > 0.7 || facing[0] > -0.5 ? [1, 0, 0] : [-1, 0, 0];

export function salvoPlan(body: Body, loadout: Loadout): SalvoPlan {
  const scale = unitsPerMetre(body.length);
  const shots: Shot[] = [],
    lights: Light[] = [];
  const starts: Record<string, number> = {},
    jolts: number[] = [];
  const lanes = new Map<string, Drone>();
  // Guns that aim at the same place share a drone. The last hit breaks it.
  const mark = (at: Vec3): Drone => {
    const key = at.map((v) => Math.round(v / LANE)).join();
    let lane = lanes.get(key);
    if (!lane) lanes.set(key, (lane = { at, hit: 0 }));
    return lane;
  };
  const mounts = new Map<string, Barrel[]>();
  for (const barrel of barrels(body, loadout)) {
    const list = mounts.get(barrel.point.id);
    if (list) list.push(barrel);
    else mounts.set(barrel.point.id, [barrel]);
  }
  // A ripple from bow to stern, no longer than a second however many there are.
  const order = [...mounts.values()].sort((a, b) => b[0].at[0] - a[0].at[0]);
  const step = Math.min(0.07, 1 / Math.max(1, order.length));

  order.forEach((guns, place) => {
    const { part, point } = guns[0];
    const pattern = patternOf(part),
      stream = part.family === 'gun' || part.id.startsWith('pd-'),
      long = Math.max(0.5, part.length * scale);
    const up = guns[0].facing[2] > 0.9 && part.family === 'launcher';
    let start = (starts[point.id] = place * step);
    if (part.family === 'mac') {
      // The rings of light fill from the breech to the muzzle, and then she fires.
      const matrix = seat(point, scale),
        // The hull hides the coils of a gun it is built around.
        coils = point.builtIn ? [] : macCoils(part, point.mount);
      coils.forEach(({ x, radius, height }, i) =>
        lights.push({
          at: new Vector3(x, 0, height).applyMatrix4(matrix).toArray() as Vec3,
          start: start + (0.8 * i) / coils.length,
          rise: 0.12,
          fall: 1 - (0.8 * i) / coils.length,
          size: Math.max(0.7, radius * scale * 3),
          color: 0x9fe4ff,
        }),
      );
      start += 1;
    }
    if (part.effect.kind === 'gun' && part.effect.charge) {
      for (const { at } of guns)
        for (const [size, late] of [
          [0.1, 0],
          [0.2, 0.5],
          [0.35, 0.9],
        ])
          lights.push({
            at,
            start: start + late,
            rise: GATHERS - late,
            fall: 0.25,
            size: Math.max(2, long * size),
            color: 0x7fc4ff,
          });
      start += GATHERS;
      jolts.push(start);
    }
    guns.forEach(({ at, facing }, i) => {
      const way = up ? downrange(facing) : facing;
      const drone = mark(along(up ? along(at, facing, 26) : at, way, REACH));
      if (part.family === 'laser' && !stream) {
        // A beam in empty space cannot be seen. Its eye glints, and the target flashes.
        for (let n = 0; n < 5; n++) {
          const t = start + 0.35 * n + 0.09 * i;
          lights.push({ at, start: t, rise: 0.02, fall: 0.1, size: Math.max(1, long * 0.7), color: 0xff8d7a });
          lights.push({ at: drone.at, start: t, rise: 0.02, fall: 0.16, size: 9, color: 0xffb09c });
          drone.hit = Math.max(drone.hit, t);
        }
        return;
      }
      if (!pattern) return;
      const { rounds, gap, flight, tail, color } = pattern;
      const width = Math.min(3.2, Math.max(0.24, long * pattern.width));
      for (let n = 0; n < rounds; n++) {
        // Barrels of one mount fire in turn.
        const t = start + gap * (n + i / guns.length) + (gap ? 0 : 0.12 * i);
        const by: Vec3 = up ? along(along(at, facing, 34), way, 8) : middle(at, drone.at);
        shots.push({
          from: at,
          by,
          to: drone.at,
          start: t,
          flight,
          tail,
          ease: part.family === 'launcher' ? 1.9 : 1,
          width,
          color,
          family: part.family,
        });
        if (!stream || !(n % 2))
          lights.push({ at, start: t - 0.03, rise: 0.03, fall: 0.16, size: Math.max(1.2, long * 0.9), color });
        if (!stream || !(n % 4))
          lights.push({
            at: drone.at,
            start: t + flight,
            rise: 0.03,
            fall: part.family === 'mac' ? 0.7 : 0.3,
            size: part.family === 'mac' ? 46 : stream ? 9 : 24,
            color,
          });
        drone.hit = Math.max(drone.hit, t + flight);
      }
      if (part.family === 'mac')
        lights.push({ at, start, rise: 0.05, fall: 0.5, size: long * 1.6, color: 0xffd9a0, wave: true });
      // The barrels of a chain gun glow while they run, and cool slowly.
      if (part.family === 'gun')
        lights.push({ at, start, rise: rounds * gap, fall: 1.1, size: Math.max(0.8, long * 0.36), color: 0xff3a14 });
    });
  });

  // A disruptor has no barrel. It sends slow waves that hold a drive back.
  for (const point of body.hardpoints) {
    const part = partById(loadout.fit[point.id] ?? '');
    if (part?.family !== 'disruptor' || !drawn(point)) continue;
    for (let n = 0; n < 4; n++)
      lights.push({ at: [...point.at], start: 0.8 * n, rise: 0.4, fall: 2.2, size: 330, color: 0x8f7bff, wave: true });
  }
  const seconds = Math.max(0, ...shots.map((s) => s.start + s.flight), ...lights.map((l) => l.start + l.rise + l.fall));
  return { shots, lights, drones: [...lanes.values()], starts, seconds, ...(jolts.length ? { jolts } : {}) };
}

/** How far a jolt pushes the camera, as a share of her length: one hard knock that rings out. */
export function shake(jolts: readonly number[] | undefined, time: number): number {
  return (jolts ?? []).reduce((sum, at) => {
    const t = time - at;
    return t < 0 || t > 1.2 ? sum : sum + 0.012 * Math.exp(-4.5 * t) * Math.sin(38 * t);
  }, 0);
}

const tint = (color: number) => [((color >> 16) & 255) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255];
const additive = { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide };
const PIECES = 8;

function streaks(shots: readonly Shot[], clock: { value: number }, pixel: { value: number }) {
  const plane = new PlaneGeometry(2, 1, 1, PIECES);
  const mesh = new InstancedBufferGeometry();
  mesh.index = plane.index;
  mesh.setAttribute('position', plane.getAttribute('position'));
  const put = (name: string, size: number, row: (s: Shot) => number[]) =>
    mesh.setAttribute(name, new InstancedBufferAttribute(new Float32Array(shots.flatMap(row)), size));
  put('p0', 3, (s) => s.from);
  put('p1', 3, (s) => s.by);
  put('p2', 3, (s) => s.to);
  put('timing', 4, (s) => [s.start, s.flight, s.tail, s.ease]);
  put('look', 4, (s) => [...tint(s.color), s.width]);
  mesh.instanceCount = shots.length;
  const skin = new ShaderMaterial({
    ...additive,
    uniforms: { clock, pixel },
    vertexShader: `
      attribute vec3 p0,p1,p2;
      attribute vec4 timing,look;
      uniform float clock,pixel;
      varying vec3 tint;
      varying vec2 spot;
      void main(){
        float t=(clock-timing.x)/timing.y;
        float tail=pow(clamp(t-timing.z,0.,1.),timing.w),head=pow(clamp(t,0.,1.),timing.w);
        tint=look.rgb;
        spot=vec2(position.x,position.y+.5);
        if(t<=0.||tail>=1.){gl_Position=vec4(2.,2.,2.,1.);return;}
        float f=mix(tail,head,spot.y),g=1.-f;
        vec3 at=g*g*p0+2.*g*f*p1+f*f*p2,way=2.*g*(p1-p0)+2.*f*(p2-p1);
        vec4 v=modelViewMatrix*vec4(at,1.);
        vec3 side=cross((modelViewMatrix*vec4(way,0.)).xyz,v.xyz);
        side/=max(length(side),1e-6);
        v.xyz+=side*spot.x*max(look.w,1.3*pixel*-v.z);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 spot;
      void main(){
        float edge=1.-spot.x*spot.x,lead=smoothstep(0.,1.,spot.y);
        gl_FragColor=vec4(mix(tint,vec3(1.),edge*edge*lead*.8),edge*edge*(.08+.92*lead));
        #include <colorspace_fragment>
      }`,
  });
  return new Mesh(mesh, skin);
}

function flashes(lights: readonly Light[], clock: { value: number }, pixel: { value: number }) {
  const plane = new PlaneGeometry(2, 2);
  const mesh = new InstancedBufferGeometry();
  mesh.index = plane.index;
  mesh.setAttribute('position', plane.getAttribute('position'));
  const put = (name: string, size: number, row: (l: Light) => number[]) =>
    mesh.setAttribute(name, new InstancedBufferAttribute(new Float32Array(lights.flatMap(row)), size));
  put('at', 3, (l) => l.at);
  put('timing', 4, (l) => [l.start, l.rise, l.fall, l.wave ? 1 : 0]);
  put('look', 4, (l) => [...tint(l.color), l.size]);
  mesh.instanceCount = lights.length;
  const skin = new ShaderMaterial({
    ...additive,
    uniforms: { clock, pixel },
    vertexShader: `
      attribute vec3 at;
      attribute vec4 timing,look;
      uniform float clock,pixel;
      varying vec3 tint;
      varying vec2 spot;
      varying float glow,wave;
      void main(){
        float t=clock-timing.x,life=timing.y+timing.z;
        glow=t<timing.y?t/timing.y:1.-(t-timing.y)/timing.z;
        tint=look.rgb;spot=position.xy;wave=timing.w;
        if(t<=0.||t>=life){gl_Position=vec4(2.,2.,2.,1.);return;}
        float size=look.w*(wave>.5?.08+.92*t/life:.55+.45*glow)*.5;
        vec4 v=modelViewMatrix*vec4(at,1.);
        v.xy+=position.xy*max(size,5.*pixel*-v.z);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec3 tint;
      varying vec2 spot;
      varying float glow,wave;
      void main(){
        float r=length(spot);
        float bloom=.6*exp(-26.*r*r)+.4*exp(-5.*r*r)*(1.-smoothstep(.7,1.,r));
        float ring=smoothstep(.72,.94,r)*(1.-smoothstep(.95,1.,r))*.55;
        float a=glow*mix(bloom,ring,wave);
        if(a<.004)discard;
        gl_FragColor=vec4(mix(tint,vec3(1.),(1.-wave)*exp(-30.*r*r)),a);
        #include <colorspace_fragment>
      }`,
  });
  return new Mesh(mesh, skin);
}

/** The picture of a salvo. The material is the hull's, and stays the caller's. So do the models of prey. */
export function salvo(
  body: Body,
  loadout: Loadout,
  material: Material,
  plan = salvoPlan(body, loadout),
  models: ReadonlyMap<string, BufferGeometry> = new Map(),
) {
  const root = new Group();
  root.name = 'Salvo';
  root.visible = false;
  const clock = { value: 0 },
    pixel = { value: 0.001 };
  const effects = [streaks(plan.shots, clock, pixel), flashes(plan.lights, clock, pixel)];
  for (const mesh of effects) {
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    root.add(mesh);
  }
  const shape = rangeDrone(),
    targets = new InstancedMesh(shape, material, Math.max(1, plan.drones.length));
  targets.frustumCulled = false;
  root.add(targets);
  const prey = (plan.prey ?? []).flatMap((ship) => {
    const model = models.get(ship.hull);
    if (!model) return [];
    const mesh = new Mesh(model, material);
    mesh.rotation.z = ship.heading;
    mesh.scale.setScalar(ship.scale);
    root.add(mesh);
    return [{ ship, mesh }];
  });
  // A bow gun fires ahead and a planet fires all round. The middle lies between her and what she shoots at.
  const field = new Box3(new Vector3(-200, 0, 0), new Vector3(200, 0, 0));
  for (const drone of plan.drones) field.expandByPoint(new Vector3(...drone.at));
  for (const { from, to, scale } of plan.prey ?? [])
    for (const [x, y, z] of [from, to])
      for (const side of [-1, 1]) field.expandByPoint(new Vector3(x + 60 * scale * side, y + 200 * scale * side, z));
  const place = new Matrix4(),
    spin = new Quaternion(),
    size = new Vector3(),
    at = new Vector3(),
    crown = new Vector3(0, 0, 1);
  return {
    root,
    seconds: plan.seconds,
    starts: plan.starts,
    /** The place a camera looks at to see her and all her targets. */
    middle: field.getCenter(new Vector3()),
    /** From one end of the range to the other. */
    span: field.getSize(new Vector3()).length(),
    jolts: plan.jolts,
    /** Show the salvo at a time. Hidden before its start and after its end. `pixelSize` is
     * the size of a pixel one unit away, so that a thin round never falls between two. */
    update(time: number, pixelSize: number) {
      root.visible = time >= 0 && time < plan.seconds;
      if (!root.visible) return false;
      clock.value = time;
      pixel.value = pixelSize;
      plan.drones.forEach((drone, i) => {
        // Drones come up at the start and are gone after the last hit.
        const there = time < drone.hit ? Math.min(1, 0.2 + time * 4) : 0;
        place.compose(at.set(...drone.at), spin.setFromAxisAngle(crown, time * 0.8 + i), size.setScalar(9 * there));
        targets.setMatrixAt(i, place);
      });
      for (const { ship, mesh } of prey) {
        const way = Math.min(1, Math.max(0, (time - ship.sets) / (ship.arrives - ship.sets)));
        // She gathers way and loses it again, as anything so heavy does.
        mesh.position.lerpVectors(at.set(...ship.from), size.set(...ship.to), way * way * (3 - 2 * way));
        mesh.visible = time < (ship.gone ?? Infinity);
      }
      targets.count = plan.drones.length;
      targets.instanceMatrix.needsUpdate = true;
      return true;
    },
    dispose() {
      root.removeFromParent();
      for (const { geometry, material: skin } of effects) {
        geometry.dispose();
        skin.dispose();
      }
      shape.dispose();
      targets.dispose();
    },
  };
}
