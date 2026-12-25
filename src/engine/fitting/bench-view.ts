import {
  BufferAttribute,
  BufferGeometry,
  Mesh,
  PerspectiveCamera,
  Points,
  Scene,
  ShaderMaterial,
  Vector3,
  WebGLRenderer,
} from 'three';
import { battleOf } from '../../lib/fitting/battle';
import type { Loadout } from '../../lib/fitting/hardpoints';
import type { DrillId } from '../../lib/fitting/drills';
import type { Ship } from '../../lib/fitting/locker';
import { auroraMaterial } from '../aurora/mesh';
import { modelNear, OrbitInput } from '../camera';
import { libraryHull } from '../library-hulls';
import { shipOrbit } from '../ship-transit';
import { createSky } from '../sky';
import { makeGlowTexture } from '../textures';
import { drawn, mountParts, unitsPerMetre } from './mount';
import { drill } from './black-ship-drills';
import { salvo, shake } from './salvo';

// The ship on the fitting screen: her hull, the parts of the loadout on it, and
// a mark on every mount that can be chosen. The page draws the lists.
const NEAR_PIXELS = 24;
/** How far the camera goes back, in lengths of the ship. A drill with cruisers on it needs more. */
const FARTHEST = 2.2;
const FREE = 0,
  FILLED = 1,
  CHOSEN = 2,
  WORN = 3;

/** How much of her the stealth skin covers, and if a yard laid it over paint of another color. */
export function veilOf(ship: Pick<Ship, 'frame' | 'standard'>, loadout: Loadout) {
  const covers = (worn: Loadout) => battleOf(ship, worn).heat?.cloak ?? 0,
    veil = covers(loadout);
  return { veil, dyed: covers(ship.standard) ? 0 : veil };
}

async function meshOf(hull: string): Promise<BufferGeometry | undefined> {
  const guest = libraryHull(hull);
  if (guest) return (await guest.load()).geometry();
  const { bodyOf } = await import('./bodies');
  return bodyOf(hull)?.mesh;
}

const marks = () =>
  new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { ratio: { value: 1 }, pulse: { value: 0 }, gap: { value: 0 }, tall: { value: 1 } },
    vertexShader: `
      attribute float state;
      varying float kind;
      uniform float ratio;
      uniform float gap;
      uniform float tall;
      void main(){
        kind=state;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        // Dots of filled mounts never cover the ship: half the way to the next one at most.
        float room=.5*gap*projectionMatrix[1][1]*.5*tall/gl_Position.w;
        gl_PointSize=state>2.5?54.*ratio:state>1.5?30.*ratio:state<.5?20.*ratio:clamp(room,2.*ratio,13.*ratio);
      }`,
    fragmentShader: `
      varying float kind;
      uniform float pulse;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float thin=kind>2.5?.12:0.;
        float ring=smoothstep(.62+thin,.7+thin,r)*(1.-smoothstep(.86,.96,r));
        float core=1.-smoothstep(.18,.3,r);
        // Free: an open ring that breathes. Filled: a small dot. Chosen: both, or
        // a wide ring around the part that is on it.
        vec3 tint=kind>1.5?vec3(1.):kind<.5?vec3(.47,.91,.76):vec3(.55,.75,.95);
        float a=kind>2.5?ring*.8:kind>1.5?max(ring,core):kind<.5?ring*(.62+.38*pulse):core*.85+ring*.3;
        if(a<.02)discard;
        gl_FragColor=vec4(tint,a);
        #include <colorspace_fragment>
      }`,
  });

/** How far a mount usually is from the next one. */
function spacing(points: readonly Vector3[]): number {
  const near = points.map((a) => Math.min(...points.map((b) => (a === b ? Infinity : a.distanceTo(b)))));
  return Math.min(400, near.sort((a, b) => a - b)[near.length >> 1] ?? 400);
}

export function benchView(canvas: HTMLCanvasElement, pick: (mount: string) => void, wake: () => void) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const input = new OrbitInput(canvas, wake);
  input.minPolar = 0;
  input.minDistance = 0.02;
  input.maxDistance = FARTHEST;
  const scene = new Scene(),
    camera = new PerspectiveCamera(36, 1, 0.1, 20_000);
  const dot = makeGlowTexture(0.06),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.setOpacity(0.7);
  scene.add(sky.group);
  const skin = auroraMaterial(),
    /** For what she shoots, and what she shoots at: a skin on her is not on them. */
    loose = auroraMaterial();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const markSkin = marks();
  let hull: Mesh | undefined, parts: ReturnType<typeof mountParts> | undefined, markers: Points | undefined;
  let guns: ReturnType<typeof salvo> | undefined,
    fired = -1,
    /** What the player hears when a drill is over, and the order it came from. */
    after: (() => void) | undefined,
    order = 0;
  /** Models of what she shoots at, kept until the bench closes. */
  const models = new Map<string, BufferGeometry>();
  let ship: Ship | undefined,
    worn: Loadout = { fit: {} },
    points: { id: string; at: Vector3 }[] = [];
  const pivot = new Vector3(),
    target = new Vector3(),
    home = new Vector3();
  let size = 430,
    time = 0,
    turning = false,
    loading = 0,
    dead = false;

  const cease = () => {
    guns?.dispose();
    guns = undefined;
    fired = -1;
    after = undefined;
    order++;
    input.maxDistance = FARTHEST;
  };
  const strip = () => {
    cease();
    if (parts) {
      scene.remove(parts.root);
      parts.dispose();
    }
    if (markers) {
      scene.remove(markers);
      markers.geometry.dispose();
    }
    parts = markers = undefined;
  };
  const clearShip = () => {
    strip();
    if (hull) {
      scene.remove(hull);
      hull.geometry.dispose();
    }
    hull = undefined;
  };
  const dressed = (loadout: Loadout, chosen: readonly string[]) => {
    if (!ship) return;
    strip();
    worn = loadout;
    parts = mountParts(ship.frame, loadout, skin);
    const { veil, dyed } = veilOf(ship, loadout);
    skin.uniforms.veil.value = veil;
    skin.uniforms.dyed.value = dyed;
    scene.add(parts.root);
    const free = ship.frame.hardpoints.filter((p) => drawn(p) || chosen.includes(p.id));
    points = free.map((p) => ({ id: p.id, at: new Vector3(...p.at) }));
    const mesh = new BufferGeometry();
    mesh.setAttribute('position', new BufferAttribute(new Float32Array(free.flatMap((p) => p.at)), 3));
    mesh.setAttribute(
      'state',
      new BufferAttribute(
        new Float32Array(
          free.map((p) =>
            // A wide ring shows the part inside it. Rings of a whole row would cover one another.
            chosen.includes(p.id)
              ? loadout.fit[p.id] && drawn(p) && chosen.length < 5
                ? WORN
                : CHOSEN
              : loadout.fit[p.id]
                ? FILLED
                : FREE,
          ),
        ),
        1,
      ),
    );
    markers = new Points(mesh, markSkin);
    markers.renderOrder = 5;
    markers.frustumCulled = false;
    scene.add(markers);
    wake();
  };
  const toward = (dir: Vector3) => {
    dir.normalize();
    const azimuth = Math.atan2(dir.x, -dir.y),
      polar = Math.acos(Math.min(1, Math.max(-1, dir.z)));
    if (reduced.matches) input.setAngles(azimuth, polar);
    else input.turnTo(azimuth, polar);
  };

  const screen = new Vector3();
  let press: { x: number; y: number } | undefined;
  const abort = new AbortController();
  canvas.addEventListener('pointerdown', (e) => (press = { x: e.clientX, y: e.clientY }), { signal: abort.signal });
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (!press || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) return;
      const box = canvas.getBoundingClientRect();
      let best = NEAR_PIXELS,
        found = '';
      for (const { id, at } of points) {
        screen.copy(at).project(camera);
        const far = Math.hypot(
          ((screen.x + 1) / 2) * box.width - (e.clientX - box.left),
          ((1 - screen.y) / 2) * box.height - (e.clientY - box.top),
        );
        if (screen.z < 1 && far < best) {
          best = far;
          found = id;
        }
      }
      if (found) pick(found);
    },
    { signal: abort.signal },
  );
  const resize = new ResizeObserver(wake);
  resize.observe(canvas);

  return {
    /** Put another ship on the slip. Resolves to false when she has no model yet. */
    async load(next: Ship, loadout: Loadout, chosen: readonly string[]) {
      const turn = ++loading;
      const mesh = await meshOf(next.hull);
      if (dead || turn !== loading) return !!mesh;
      clearShip();
      ship = next;
      markSkin.uniforms.gap.value = spacing(next.frame.hardpoints.filter(drawn).map((p) => new Vector3(...p.at)));
      if (mesh) {
        hull = new Mesh(mesh, skin);
        scene.add(hull);
        mesh.computeBoundingBox();
        mesh.boundingBox!.getCenter(home);
        size = mesh.boundingBox!.getSize(new Vector3()).length();
      }
      pivot.copy(home);
      target.copy(home);
      input.setAngles(0.62, 1.05);
      input.setDistance(1);
      dressed(loadout, chosen);
      return !!mesh;
    },
    dress: dressed,
    /** Turn her so that a mount faces the player, close enough to see the part. */
    face(ids: readonly string[]) {
      const shown = ship?.frame.hardpoints.filter((p) => ids.includes(p.id));
      if (!ship || !shown?.length) return;
      turning = false;
      target.set(0, 0, 0);
      const up = new Vector3(),
        ahead = new Vector3();
      for (const p of shown) {
        target.add(new Vector3(...p.at));
        up.add(new Vector3(...p.up));
        ahead.add(new Vector3(...p.facing));
      }
      target.divideScalar(shown.length);
      const spread = Math.max(...shown.map((p) => new Vector3(...p.at).distanceTo(target)));
      const side = Math.abs(up.y) > 0.3 ? 0 : target.y > 1 ? 0.55 : -0.55;
      toward(
        up
          .normalize()
          .multiplyScalar(0.8)
          .add(new Vector3(0, side, Math.abs(up.y) > 0.3 ? 0.35 : 0))
          .addScaledVector(ahead.normalize(), 0.4),
      );
      const long = { XS: 5, S: 12, M: 34, L: 90, XL: 260 }[shown[0].size] * unitsPerMetre(ship.frame.length);
      const inside = !drawn(shown[0]);
      const near = inside
        ? size * 0.7
        : Math.min(size * (spread > size * 0.25 ? 0.95 : 0.7), Math.max(8, long * 4, spread * 2.8));
      if (reduced.matches) input.setDistance(near / size);
      else input.zoomTo(near / size);
      wake();
    },
    home() {
      target.copy(home);
      toward(new Vector3(0.55, -0.62, 0.5));
      input.zoomTo(1);
      wake();
    },
    /** One salvo of everything on her, or a drill. False when she has nothing to fire. A drill tells how it ended. */
    async fire(id: DrillId = 'all', tell?: (text: string) => void) {
      if (!ship) return false;
      cease();
      const mine = order,
        { frame } = ship;
      const run = id === 'all' ? undefined : drill(id, frame, worn);
      for (const { hull } of run?.plan.prey ?? []) {
        if (models.has(hull)) continue;
        const model = await meshOf(hull);
        if (model) models.set(hull, model);
      }
      // Something else was ordered while her target was on its way.
      if (dead || mine !== order) return true;
      guns = salvo(frame, worn, loose, run?.plan, models);
      if (!guns.seconds) {
        cease();
        return false;
      }
      scene.add(guns.root);
      fired = 0;
      if (run) {
        after = () => tell?.(run.said);
        turning = false;
        // From behind her shoulder, with her targets ahead.
        const deep = guns.span / size;
        input.maxDistance = Math.max(FARTHEST, 1.2 * deep);
        target.copy(guns.middle);
        toward(new Vector3(-0.62, -0.66, 0.42));
        if (reduced.matches) input.setDistance(0.92 * deep);
        else input.zoomTo(0.92 * deep);
        wake();
        return true;
      }
      // Seen whole, she needs room for the range ahead of her. Up close the player
      // is looking at one gun, and the camera stays there.
      if (input.distance > 0.6) {
        target.copy(guns.middle);
        input.zoomTo(1.5);
      }
      wake();
      return true;
    },
    turn(on: boolean) {
      turning = on && !reduced.matches;
      wake();
    },
    zoom: (factor: number) => input.zoomBy(factor),
    render(dt: number) {
      const { clientWidth: w, clientHeight: h } = canvas;
      if (!w || !h) return false;
      const ratio = renderer.getPixelRatio();
      if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio))
        renderer.setSize(w, h, false);
      if (turning) input.setAngles(input.azimuth + dt * 0.16, input.polar);
      const moving = input.update(reduced.matches ? 10 : dt);
      const gap = pivot.distanceTo(target);
      pivot.lerp(target, reduced.matches ? 1 : 1 - Math.exp(-dt * 8));
      camera.aspect = w / h;
      const distance = size * 1.32 * Math.max(1, 1.25 / camera.aspect) * input.distance;
      camera.near = modelNear(distance);
      camera.updateProjectionMatrix();
      shipOrbit(input.azimuth, input.polar, camera.quaternion);
      camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(pivot);
      if (guns && !reduced.matches) camera.position.z += size * shake(guns.jolts, fired);
      camera.updateMatrixWorld();
      sky.group.position.copy(camera.position);
      // The stars stay behind a drill that is much larger than she is.
      sky.group.scale.setScalar(Math.max(1, distance / (2 * size)));
      time += dt;
      // Her skin hums while the picture runs. In a still picture it is only black.
      const hums = skin.uniforms.veil.value > 0 && !reduced.matches;
      if (hums) skin.uniforms.hum.value += dt;
      if (guns) {
        if (!reduced.matches) parts?.turn(fired, guns.starts);
        if (guns.update(fired, (1.4 * Math.tan((camera.fov * Math.PI) / 360)) / h)) fired += dt;
        else {
          const done = after;
          cease();
          if (done) {
            this.home();
            done();
          }
        }
      }
      if (markers) markers.visible = !guns;
      markSkin.uniforms.ratio.value = ratio;
      markSkin.uniforms.tall.value = canvas.height;
      markSkin.uniforms.pulse.value = reduced.matches ? 1 : 0.5 + 0.5 * Math.sin(time * 2.4);
      renderer.render(scene, camera);
      // Free mounts breathe, so the picture runs while there is one.
      const breathing = !reduced.matches && !!markers;
      return moving || turning || gap > 0.01 || breathing || hums || !!guns;
    },
    /** Draw calls of the last picture, for the check on a ship with hundreds of mounts. */
    calls: () => renderer.info.render.calls,
    dispose() {
      dead = true;
      abort.abort();
      resize.disconnect();
      clearShip();
      for (const model of models.values()) model.dispose();
      input.dispose();
      sky.dispose();
      dot.dispose();
      skin.dispose();
      loose.dispose();
      markSkin.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type BenchView = ReturnType<typeof benchView>;
