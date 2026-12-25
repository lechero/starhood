import { Group, Mesh, PerspectiveCamera, Scene, Vector3, type BufferGeometry, type WebGLRenderer } from 'three';
import { anyShip, type AnyShip } from './any-ship';
import { auroraMaterial } from './aurora/mesh';
import type { InteriorFrame } from './aurora/interior/view';
import { modelNear, OrbitInput } from './camera';
import { shipOf } from './company';
import type { Entry } from './encyclopedia-entry';
import { person } from './exforce/person';
import { daylight } from './finish/daylight';
import { hollows, type Hollows } from './finish/hollows';
import { shipOrbit } from './ship-transit';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';

// Two ships side by side at one scale, seen from above, whatever books they
// come from. The larger one is 400 units long. The camera moves over to the
// smaller one as the reader comes closer.
const LONG = 400;
type Moored = { ship: AnyShip; root: Group; from: Vector3; size: Vector3 };

export function pairView(
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  host: Entry,
  read: () => Entry,
  /** Tells the page how it goes with the loading. */
  tell: (status: 'loading' | 'ready' | 'failed') => void,
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(38, 1, 0.1, 10_000),
    input = new OrbitInput(canvas, wake),
    dot = makeGlowTexture(0.06),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2)),
    light = daylight(renderer, scene),
    plain = auroraMaterial();
  input.minPolar = 0;
  input.maxDistance = 2.4;
  sky.setOpacity(0.93);
  scene.add(sky.group);

  const maps: Hollows[] = [];
  let dead = false,
    someone: Mesh<BufferGeometry> | undefined;
  async function moor(entry: Entry): Promise<Moored | undefined> {
    const source = shipOf(entry),
      ship = source && (await anyShip(source, dot));
    if (!ship) throw new Error('There is no model of ' + entry.name);
    if (dead) {
      ship.dispose();
      return undefined;
    }
    const root = new Group(),
      hull = new Mesh(ship.flying?.() ?? ship.mesh, ship.skin);
    root.name = entry.name;
    root.add(hull);
    if (ship.parts) root.add(ship.parts);
    if ('shade' in ship.skin) {
      const map = hollows(root, ship.skin);
      maps.push(map);
      ship.skin.shade!(map);
    }
    root.traverse((o) => {
      if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
    });
    if (ship.lamps) root.add(ship.lamps);
    hull.geometry.computeBoundingBox();
    const box = hull.geometry.boundingBox!;
    return { ship, root, from: box.getCenter(new Vector3()), size: box.getSize(new Vector3()) };
  }
  const known = new Map<Entry, Promise<Moored | undefined>>(),
    fetch = (entry: Entry) => {
      let found = known.get(entry);
      if (!found) known.set(entry, (found = moor(entry)));
      return found;
    };

  let wanted: Entry | undefined,
    pair: Moored[] = [],
    span = 0,
    near = new Vector3();
  async function bring(mate: Entry) {
    wanted = mate;
    tell('loading');
    try {
      const both = await Promise.all([fetch(host), fetch(mate)]);
      if (dead || wanted !== mate || !both[0] || !both[1]) return;
      arrange(both as Moored[]);
      tell('ready');
    } catch (error) {
      if (dead || wanted !== mate) return;
      console.error(error);
      tell('failed');
    }
    wake();
  }
  function arrange(both: Moored[]) {
    for (const { root } of pair) scene.remove(root);
    pair = both;
    const metres = Math.max(...both.map((m) => m.ship.metres)),
      scales = both.map((m) => m.ship.metres / metres),
      wide = both.map((m, i) => m.size.y * scales[i]),
      long = both.map((m, i) => m.size.x * scales[i]),
      gap = 0.14 * Math.max(...wide) + 0.012 * LONG,
      across = wide[0] + gap + wide[1];
    for (const [i, { root, from }] of both.entries()) {
      const y = i ? -(across - wide[1]) / 2 : (across - wide[0]) / 2;
      root.scale.setScalar(scales[i]);
      root.position.copy(from).multiplyScalar(-scales[i]);
      root.position.y += y;
      scene.add(root);
      root.updateMatrixWorld(true);
      both[i].ship.skin.follow?.(root);
    }
    const small = long[0] < long[1] ? 0 : 1;
    near.set(0, small ? -(across - wide[1]) / 2 : (across - wide[0]) / 2, 0);
    span = 1.28 * Math.max(Math.max(...long) / 0.855, across / 0.69);
    input.minDistance = Math.min(0.12, (0.9 * long[small]) / span);
    input.setAngles(0, 0.06);
    input.setDistance(1);
    // Beside a small craft stands a person.
    const units = LONG / metres;
    if (someone) someone.visible = false;
    if (Math.min(...both.map((m) => (m.ship.metres * m.size.x) / LONG)) < 130) {
      if (!someone) scene.add((someone = new Mesh(person(), plain)));
      someone.visible = true;
      someone.scale.setScalar(units);
      someone.position.set(long[small] / 2 + 2.4 * units, near.y, 0);
    }
  }

  const pivot = new Vector3(),
    middle = new Vector3();
  const render: InteriorFrame = (_renderer, dt, reduced) => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return false;
    const mate = read();
    if (mate !== wanted) void bring(mate);
    const moving = input.update(reduced ? 10 : dt);
    camera.aspect = w / h;
    const distance = (span || 1000) * Math.max(1, 1.24 / camera.aspect) * input.distance;
    camera.near = modelNear(distance);
    camera.far = Math.max(10_000, 4 * distance);
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth, input.polar, camera.quaternion);
    // All the way over once she would fill a third of the picture.
    const t = Math.min(1, Math.max(0, Math.log(input.distance) / Math.log(Math.max(0.02, 3 * input.minDistance))));
    pivot.copy(near).multiplyScalar(t);
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(pivot);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    sky.group.scale.setScalar(Math.max(1, distance / 700));
    light.render(camera, middle, 0.62 * Math.max(LONG, span / 1.6));
    return moving;
  };
  return {
    render,
    reset() {
      input.setAngles(0, 0.06);
      input.setDistance(1);
      wake();
    },
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      dead = true;
      for (const one of known.values()) void one.then((m) => m?.ship.dispose()).catch(() => undefined);
      for (const { map } of maps) map.dispose();
      someone?.geometry.dispose();
      plain.dispose();
      light.dispose();
      input.dispose();
      sky.dispose();
      dot.dispose();
    },
  };
}
