import { PerspectiveCamera, Vector3, type WebGLRenderer } from 'three';
import type { InteriorFrame } from './aurora/interior/view';
import { modelNear, OrbitInput } from './camera';
import type { Detail } from './capitals';
import { handheld } from './finish/daylight';
import { bodies, type BodyId } from './life/bodies';
import type { Living, Order } from './life/bake.worker';
import type { Body, Layer } from './life/body';
import { figure, type LivingFigure } from './life/figure';
import { studio } from './life/studio';

// A living figure in the encyclopedia: it breathes, looks about and blinks,
// and stands beside a human when a reader asks how tall it is.

type Made = { body: Body; living: Living };
/** A phone gets a coarser net and fewer layers of fur. */
const light = handheld(),
  rough = light ? 1.35 : 1,
  shells = light ? 12 : 26;
// Sculpting takes a second or so, so the last few stay ready.
const ready = new Map<BodyId, Promise<Made>>();
function carve(order: Order): Promise<Living> {
  return new Promise((done, failed) => {
    const worker = new Worker(new URL('./life/bake.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Living>) => {
      done(data);
      worker.terminate();
    };
    worker.onerror = (e) => {
      failed(e);
      worker.terminate();
    };
    worker.postMessage(order);
  });
}
async function make(id: BodyId): Promise<Made> {
  const body = await bodies[id]();
  // The layers share nothing, so a few workers can sculpt side by side. The
  // finest net over the largest box takes the longest.
  const hands = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1)),
    shares = Array.from({ length: hands }, () => ({ load: 0, only: [] as string[] }));
  const cost = (l: Layer) => (l.thin ? 0.2 : 1) * (0.007 / l.cell) ** 2 + (l.fine?.length ?? 0) * 0.6;
  for (const layer of [...body.layers].sort((a, b) => cost(b) - cost(a))) {
    const least = shares.reduce((a, b) => (b.load < a.load ? b : a));
    least.load += cost(layer);
    least.only.push(layer.name);
  }
  const parts = await Promise.all(shares.filter((s) => s.only.length).map(({ only }) => carve({ id, only, rough })));
  return { body, living: { skins: parts.flatMap((p) => p.skins), coats: parts.flatMap((p) => p.coats) } };
}
export function sculpted(id: BodyId): Promise<Made> {
  const known = ready.get(id);
  if (known) return known;
  const made = make(id);
  ready.set(id, made);
  made.catch(() => ready.delete(id));
  if (ready.size > 4) ready.delete(ready.keys().next().value!);
  return made;
}

const HUMAN: BodyId = 'tns-human';
const FOV = 26;

export function figureView(
  canvas: HTMLCanvasElement,
  renderer: WebGLRenderer,
  id: BodyId,
  read: () => { detail: Detail; shot: number; spin: boolean },
  /** The names of the close looks, and that the figure is there. */
  shots: (names: string[]) => void,
  wake: () => void,
) {
  const input = new OrbitInput(canvas, wake);
  input.minDistance = 0.25;
  input.maxDistance = 2.2;
  input.maxPolar = 1.62;
  const camera = new PerspectiveCamera(FOV, 1, 0.01, 60),
    set = studio(renderer);
  let body: Body | undefined,
    main: LivingFigure | undefined,
    other: { figure: LivingFigure; body: Body; x: number } | undefined,
    asked = false,
    slow = 0,
    thinned = 0,
    dead = false,
    time = 2.2;
  void sculpted(id).then(({ body: b, living }) => {
    if (dead) return;
    body = b;
    main = figure(b, living, set.key, shells);
    set.scene.add(main.root);
    shots(['Whole body', ...b.views.map((v) => v.label)]);
    wake();
  });

  function beside() {
    if (asked || id === HUMAN) return;
    asked = true;
    void sculpted(HUMAN).then(({ body: b, living }) => {
      if (dead) return;
      const made = figure(b, living, set.key, shells);
      const x = main!.bounds.max.x - made.bounds.min.x + 0.16;
      made.root.position.x = x;
      set.scene.add(made.root);
      other = { figure: made, body: b, x };
      held = '';
      wake();
    });
  }

  const pivot = new Vector3(),
    target = new Vector3(),
    gaze = new Vector3();
  let held = '',
    angle = 0,
    range = 1;
  /** Fits a box of this width and height. */
  const fit = (w: number, h: number) => {
    const t = 2 * Math.tan((FOV * Math.PI) / 360);
    return Math.max(h / t, w / (t * Math.max(0.2, camera.aspect))) * 1.16;
  };
  /** Half a second of slow frames in a row, and the fur gets thinner. Twice at most. */
  function pace(dt: number) {
    slow = dt > 0.026 ? slow + dt : 0;
    if (slow < 0.5 || thinned === 2) return;
    slow = 0;
    thinned++;
    main?.thin();
    other?.figure.thin();
  }
  const render: InteriorFrame = (_renderer, dt, reduced) => {
    const { detail, shot, spin } = read(),
      { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return false;
    camera.aspect = w / h;
    if (body && main) {
      pace(dt);
      const scale = detail === 'Scale';
      if (scale) beside();
      if (other) other.figure.root.visible = scale;
      const { min, max } = main.bounds,
        wide = max.x - min.x,
        deep = max.z - min.z;
      const pair = scale && other,
        tall = Math.max(body.height, pair ? other!.body.height : 0),
        left = min.x,
        right = pair ? other!.x + other!.figure.bounds.max.x : max.x;
      const near = scale ? undefined : body.views[shot - 1]?.pose;
      const [x, y, z, azimuth, polar, distance] = near ?? [
        scale ? (left + right) / 2 : 0,
        tall * 0.5,
        (min.z + max.z) / 2,
        scale ? 0 : 0.5,
        1.5,
        fit(scale ? right - left + 0.3 : Math.hypot(wide, deep) * 0.94, tall) + deep / 2,
      ];
      const pose = [detail, shot, !!pair].join();
      if (pose !== held) {
        target.set(x, y, z);
        set.measure(left - 0.16, tall);
        set.light(new Vector3((left + right) / 2, tall / 2, 0), Math.max(tall, right - left, deep) * 0.62);
        if (!held || reduced) {
          pivot.copy(target);
          range = distance;
          input.setAngles(azimuth, polar);
          input.setDistance(1);
        } else {
          input.setAngles(input.azimuth + angle, input.polar);
          input.turnTo(azimuth, polar);
          input.zoomTo(1);
        }
        angle = 0;
        held = pose;
      }
      set.ruler(!near);
      if (!reduced) time += dt;
      if (spin) angle += dt * 0.35;
      const ease = reduced ? 1 : 1 - Math.exp(-6 * dt);
      pivot.lerp(target, ease);
      range += (distance - range) * ease;
      input.update(reduced ? 10 : dt);
      const far = range * input.distance,
        a = input.azimuth + angle,
        s = Math.sin(input.polar);
      camera.position
        .set(Math.sin(a) * s, Math.cos(input.polar), Math.cos(a) * s)
        .multiplyScalar(far)
        .add(pivot);
      camera.position.y = Math.max(0.05, camera.position.y);
      camera.lookAt(pivot);
      main.update(time, gaze.copy(camera.position));
      other?.figure.update(time + 3, gaze.copy(camera.position).setX(camera.position.x - other.x));
    } else {
      camera.position.set(0, 1, 5);
      camera.lookAt(0, 1, 0);
    }
    camera.near = modelNear(camera.position.distanceTo(pivot));
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    set.render(camera);
    return !reduced && !!main;
  };
  return {
    render,
    reset() {
      held = '';
      wake();
    },
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      dead = true;
      main?.dispose();
      other?.figure.dispose();
      set.dispose();
      input.dispose();
    },
  };
}
