import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  Sprite,
  SpriteMaterial,
  Uint32BufferAttribute,
  Vector3,
  type Material,
} from 'three';
import { auroraMaterial } from './aurora/mesh';
import type { InteriorFrame } from './aurora/interior/view';
import { modelNear, OrbitInput } from './camera';
import type { Inspection } from './encyclopedia-view';
import { figureOffer, loading, nothing, type Offer } from './exhibit';
import type { Carved, Clay } from './exforce/carve';
import { flesh } from './exforce/flesh';
import { shipOrbit } from './ship-transit';
import { createSky } from './sky';
import { makeGlowTexture } from './textures';

// Carved figures stay for the visit: the human stands beside most of them.
const carved = new Map<string, Promise<Carved>>();
function carving(id: string) {
  const known = carved.get(id);
  if (known) return known;
  const task = new Promise<Carved>((resolve, reject) => {
    const alone = () => import('./exforce/carve').then(({ carve }) => carve(id)).then(resolve, reject);
    try {
      const worker = new Worker(new URL('./exforce/figure.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<{ carved?: Carved; error?: string }>) => {
        worker.terminate();
        if (data.carved) resolve(data.carved);
        else reject(new Error(data.error));
      };
      // No worker here: carve it on the page and let it wait a moment.
      worker.onerror = () => {
        worker.terminate();
        void alone();
      };
      worker.postMessage(id);
    } catch {
      void alone();
    }
  });
  carved.set(id, task);
  task.catch(() => carved.delete(id));
  return task;
}

function clayMesh(clay: Clay) {
  const mesh = new BufferGeometry();
  for (const { name, size, array } of clay.attributes) mesh.setAttribute(name, new Float32BufferAttribute(array, size));
  if (clay.index) mesh.setIndex(new Uint32BufferAttribute(clay.index as Uint32Array, 1));
  return mesh;
}

function stand(figure: Carved, into: Group, skin: Material, trim: Material) {
  for (const clay of figure.clay) into.add(new Mesh(clayMesh(clay), skin));
  if (figure.extras) into.add(new Mesh(clayMesh(figure.extras), trim));
}
/** A figure alone, without its floor, for a picture. It looks along +X, and up is +Z. */
export async function carvedFigure(id: string) {
  const figure = await carving(id),
    root = new Group(),
    skin = flesh(),
    trim = auroraMaterial();
  stand(figure, root, skin, trim);
  return {
    root,
    dispose() {
      for (const mesh of root.children) (mesh as Mesh).geometry.dispose();
      skin.dispose();
      trim.dispose();
    },
  };
}

// A height mark is a small plate of text that always faces the reader.
function mark(text: string) {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;
  ctx.font = '500 34px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#a9c4de';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 6, 34);
  const map = new CanvasTexture(canvas);
  const plate = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false }));
  plate.center.set(0, 0.5);
  return plate;
}

// One people of the books, standing on a lit floor at their true height. One
// unit is a metre. A human can stand beside them, and rings on the floor and
// marks on the post give the scale.
export function exforceFigureView(
  canvas: HTMLCanvasElement,
  id: string,
  color: number,
  read: () => Pick<Inspection, 'shot' | 'spin' | 'detail'>,
  offer: (offer: Offer) => void,
  wake: () => void,
) {
  const scene = new Scene(),
    camera = new PerspectiveCamera(32, 1, 0.01, 200),
    input = new OrbitInput(canvas, wake);
  input.minDistance = 0.22;
  input.maxDistance = 2.2;
  input.maxPolar = 1.72;
  const dot = makeGlowTexture(0.05),
    sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.setOpacity(0.62);
  const skin = flesh(),
    trim = auroraMaterial();
  const people = new Group(),
    friend = new Group(),
    stage = new Group();
  scene.add(sky.group, stage, people, friend);
  friend.visible = false;
  let dead = false,
    self: Carved | undefined,
    other: Carved | undefined,
    asked = false;

  // The floor: a pool of light in the people's colour and rings half a metre apart.
  const pool = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: dot, color, transparent: true, opacity: 0.34, blending: AdditiveBlending, depthWrite: false }),
  );
  const shade = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: dot, color: 0x000000, transparent: true, opacity: 0.75, depthWrite: false }),
  );
  shade.position.z = 0.002;
  const line = new LineBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false });
  function furnish(height: number) {
    pool.scale.setScalar(height * 3.4);
    shade.scale.setScalar(height * 0.9);
    const points: number[] = [];
    for (let r = 0.5; r < Math.max(1.6, height * 1.25); r += 0.5)
      for (let i = 0; i < 96; i++)
        for (const j of [i, i + 1]) {
          const a = (j * Math.PI) / 48;
          points.push(r * Math.cos(a), r * Math.sin(a), 0.001);
        }
    const top = Math.ceil(height * 10) / 10,
      post = -Math.max(0.62, height * 0.45);
    points.push(0, post, 0, 0, post, top);
    for (let z = 0; z <= top + 0.01; z += 0.1) {
      const long = Math.abs(z * 2 - Math.round(z * 2)) < 0.01 ? 0.12 : 0.05;
      points.push(0, post, z, 0, post + long, z);
    }
    const marks = new BufferGeometry();
    marks.setAttribute('position', new Float32BufferAttribute(points, 3));
    stage.add(pool, shade, new LineSegments(marks, line));
    for (let z = 0.5; z <= top + 0.01; z += 0.5) {
      const plate = mark(z.toFixed(1) + ' m');
      plate.scale.set(height * 0.18, height * 0.06, 1);
      plate.position.set(0, post - height * 0.17, z);
      stage.add(plate);
    }
  }

  offer(loading);
  carving(id)
    .then((figure) => {
      if (dead) return;
      self = figure;
      stand(figure, people, skin, trim);
      furnish(figure.height);
      offer({
        ...nothing,
        ...figureOffer(id === 'human'),
        shots: ['Whole body', 'Face', 'From behind'],
      });
      wake();
    })
    .catch((error: unknown) => {
      if (dead) return;
      console.error(error);
      offer({ ...nothing, status: 'failed' });
    });

  let preset = '',
    turn = 0,
    span = 0;
  const pivot = new Vector3(),
    target = new Vector3();
  const reset = () => {
    preset = '';
    turn = 0;
    wake();
  };
  const render: InteriorFrame = (renderer, dt, reduced) => {
    const { detail, spin, ...rest } = read(),
      pairUp = detail === 'Scale',
      shot = pairUp ? 0 : rest.shot;
    if (!canvas.clientWidth || !canvas.clientHeight) return false;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    let moving = false,
      distance = 5;
    if (self) {
      if (pairUp && !asked) {
        asked = true;
        carving('human')
          .then((figure) => {
            if (dead) return;
            other = figure;
            stand(figure, friend, skin, trim);
            wake();
          })
          .catch(() => (asked = false));
      }
      const both = pairUp && Boolean(other);
      friend.visible = both;
      const tall = both ? Math.max(self.height, other!.height) : self.height;
      // Side by side, both looking the same way.
      const apart = both ? 0.34 * self.height + 0.55 : 0;
      friend.position.y = apart;
      const face = shot === 1;
      // On a phone the title and the buttons take a good part of the picture,
      // so the figure stands between them.
      const high = canvas.clientHeight,
        low = high < 520;
      const room = low ? Math.max(0.45, (high - 170) / high) / 1.03 : 1 / 1.38;
      const back = face
        ? self.face.distance
        : Math.max(tall / room / 0.573, ((apart + tall) * 1.25) / (0.573 * Math.max(camera.aspect, 0.4)));
      if (face) target.set(...self.face.at);
      else target.set(0, apart / 2 - (both ? 0 : 0.05 * tall), tall * (low ? 0.5 + 19 / high / room : 0.54));
      const key = shot + (both ? '+' : '');
      if (preset !== key) {
        // Azimuth a quarter turn looks the figure in the face.
        const [azimuth, polar] = face ? [1.86, 1.5] : shot === 2 ? [-1.15, 1.4] : [2.08, 1.44];
        if (!preset || reduced) {
          input.setAngles(azimuth, polar);
          input.setDistance(1);
          pivot.copy(target);
          span = back;
        } else {
          input.setAngles(input.azimuth + turn, input.polar);
          input.turnTo(azimuth, polar);
          input.zoomTo(1);
        }
        turn = 0;
        preset = key;
      }
      const ease = reduced ? 1 : 1 - Math.exp(-6 * dt);
      pivot.lerp(target, ease);
      span += (back - span) * ease;
      moving = Math.abs(back - span) > 0.002 || pivot.distanceToSquared(target) > 1e-6;
      distance = span;
    }
    if (spin) turn += dt * 0.35;
    const turning = input.update(reduced ? 10 : dt);
    distance *= input.distance;
    camera.near = modelNear(distance);
    camera.updateProjectionMatrix();
    shipOrbit(input.azimuth + turn, input.polar, camera.quaternion);
    camera.position.set(0, 0, distance).applyQuaternion(camera.quaternion).add(pivot);
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    // Seen from under the floor, the pool of light is out of the way.
    stage.visible = Boolean(self) && camera.position.z > 0;
    renderer.render(scene, camera);
    return turning || moving || spin;
  };
  return {
    render,
    reset,
    zoom: (amount: number) => input.zoomBy(amount),
    dispose() {
      dead = true;
      input.dispose();
      const materials = new Set<Material>([skin, trim, line]);
      scene.traverse((node) => {
        if (node instanceof Mesh || node instanceof LineSegments || node instanceof Sprite) {
          if (!(node instanceof Sprite)) node.geometry.dispose();
          for (const m of [node.material].flat() as Material[]) materials.add(m);
        }
      });
      for (const m of materials) {
        if (m instanceof SpriteMaterial && m.map !== dot) m.map?.dispose();
        m.dispose();
      }
      sky.dispose();
      dot.dispose();
    },
  };
}
