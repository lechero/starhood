import { Box3, Color, DoubleSide, Group, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3, WebGLRenderer, type BufferGeometry } from 'three';
import { displayDesign, registry } from '../../lib/flight/registry';
import { shipModel } from '../../lib/flight/ship-model';
import type { EngineId } from '../../lib/uncharted/types';
import { OrbitInput } from '../camera';
import { hullGeometry, hullMaterial } from '../hull-material';
import { plumeMaterial } from '../ship-effects';
import { shipOrbit } from '../ship-transit';
import { backdrop } from './desk-room';
import { burnOf, withoutBells } from './engine-bells';
import { dressLine, windfallDress } from './windfall-dress';
import type { Dress, DressLine } from './windfall-look';

// Windfall on the slip of a yard, as she is or as she would be with one
// thing more on her. What is new shines gold and the picture is framed on
// it. It has a canvas of its own inside the card that offers the work.

export interface YardPicture {
  /** What she wears in the picture, and the engine on her mounts. */
  dress: Dress;
  engine: EngineId;
  /** How many steps the engine has been worked up. */
  mark: number;
  /** What is for sale: a line of the yard, or the engine itself. */
  about: DressLine | 'engine';
}
const FOV = 30;
const teal = parseInt(registry.Magpie.paint.slice(1), 16);

/** What is new, as if in gold leaf: its own shape in one colour, with a light that runs along it. */
function gold() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec3 N,eye; varying float s; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); N=normalMatrix*normal; eye=-p.xyz; s=position.x; gl_Position=projectionMatrix*p; }',
    fragmentShader: `
      uniform float time; varying vec3 N,eye; varying float s;
      void main(){
        vec3 v=normalize(eye), n=normalize(N); if(dot(n,v)<0.)n=-n;
        float sun=max(0.,dot(n,normalize(vec3(.62,.74,.26)))), rim=pow(1.-dot(n,v),2.2), run=.5+.5*sin(time*2.4-s*.09);
        gl_FragColor=vec4(vec3(1.,.58,.13)*(.22+.85*sun)+vec3(1.,.74,.36)*(rim*.5+.2*run),.72+.14*run);
        #include <colorspace_fragment>
      }`,
  });
}

export function yardView(canvas: HTMLCanvasElement, el: HTMLElement, read: () => YardPicture) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 10_000), wall = backdrop(), ship = new Group();
  scene.background = new Color(0x0b0e13);
  scene.add(wall, ship);
  const material = hullMaterial(), shine = gold();
  const model = shipModel({ ...displayDesign('Magpie', 0), live: true }, registry.Magpie.paint, 'display');
  const built = hullGeometry(model), plain = hullGeometry(withoutBells(model));
  const hull = new Mesh(built, material), worn = new Mesh<BufferGeometry, typeof material>(built, material), fresh = new Mesh<BufferGeometry, typeof shine>(built, shine);
  worn.visible = fresh.visible = false;
  fresh.renderOrder = 2;
  ship.add(hull, worn, fresh);
  // Her drive is lit while an engine is for sale: its plume is half of what is being bought.
  const jet = new PlaneGeometry(1, 1, 1, 22), fire = plumeMaterial(true);
  const plumes = [-15, 15].map((y) => {
    const plume = new Mesh(jet, fire);
    plume.position.set(-118, y, 0);
    plume.rotation.z = Math.PI / 2;
    plume.frustumCulled = false;
    plume.renderOrder = 3;
    ship.add(plume);
    return plume;
  });
  const usual = { mouth: fire.uniforms.mouth.value, flare: fire.uniforms.flare.value, sheath: fire.uniforms.sheathInk.value.toArray(), core: fire.uniforms.coreInk.value.toArray() };

  const input = new OrbitInput(el, () => {});
  input.minDistance = 0.5;
  input.maxDistance = 2.6;
  input.minPolar = 0.15;
  input.maxPolar = 2.7;
  const box = new Box3(), focus = new Vector3(), aim = new Vector3(), span = new Vector3();
  let clock = 0, last = 0, far = 420, want = 420, seen = '', about = '', running = true, frame = 0, first = true;

  function dressUp({ dress, engine, mark, about: thing }: YardPicture) {
    const word = Object.values(dress).join('') + engine + mark + thing;
    if (word === seen) return;
    seen = word;
    hull.geometry = engine === 'twins' ? built : plain;
    for (const mesh of [worn, fresh]) if (mesh.geometry !== built) mesh.geometry.dispose();
    const all = windfallDress(dress, teal, engine, mark);
    worn.geometry = all ?? built;
    worn.visible = !!all;
    const line = thing === 'engine' ? 'drive' : thing, part = dressLine(line, thing === 'engine' ? 0 : dress[line], teal, thing === 'engine' ? engine : 'twins', thing === 'engine' ? mark : 0);
    fresh.visible = part.index!.count > 0;
    if (fresh.visible) fresh.geometry = part;
    else {
      part.dispose();
      fresh.geometry = built;
    }
    const look = burnOf(engine, mark), u = fire.uniforms;
    u.mouth.value = look?.mouth ?? usual.mouth;
    u.flare.value = look?.flare ?? usual.flare;
    u.sheathInk.value.fromArray(look?.sheath ?? usual.sheath);
    u.coreInk.value.fromArray(look?.core ?? usual.core);
    u.power.value = 1;
    u.reach.value = 62 * (look?.reach ?? 1);
    const at = look?.at ?? [-15, 15];
    plumes.forEach((plume, i) => {
      plume.visible = thing === 'engine' && at[i] !== undefined;
      plume.position.y = at[i] ?? 0;
    });
    if (thing === about) return;
    // Framed on what is new: on its own side, and from under her when it hangs there.
    about = thing;
    if (thing === 'engine') {
      aim.set(-112, 0, 0);
      want = 215;
      input[first ? 'setAngles' : 'turnTo'](-2.25, 1.2);
    } else {
      if (fresh.visible) box.setFromBufferAttribute(fresh.geometry.attributes.position as never);
      else box.set(new Vector3(-120, -20, -10), new Vector3(120, 20, 10));
      box.getCenter(aim);
      box.getSize(span);
      want = Math.max(95, span.length() * 1.35);
      // From her port side unless it hangs to starboard, and from astern for what stands on her stern.
      const low = aim.z < -3 && span.z < 30, lean = aim.x < -40 ? -1 : 1;
      input[first ? 'setAngles' : 'turnTo'](lean * (aim.y < -1 ? 0.85 : 2.3), low ? 1.95 : 1.12);
    }
    if (first) {
      focus.copy(aim);
      far = want;
    }
    first = false;
  }

  function draw(now: number) {
    frame = running ? requestAnimationFrame(draw) : 0;
    const { width, height } = el.getBoundingClientRect(), dt = Math.min(0.1, last ? (now - last) / 1000 : 0), calm = reduced.matches;
    last = now;
    if (width < 2 || height < 2) return;
    clock += calm ? 0 : dt;
    const scale = renderer.getPixelRatio();
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) renderer.setSize(width, height, false);
    dressUp(read());
    shine.uniforms.time.value = clock;
    fire.uniforms.phase.value = clock * 1.4;
    input.update(calm ? 10 : dt);
    const ease = calm ? 1 : Math.min(1, dt * 3.4);
    focus.lerp(aim, ease);
    far += (want - far) * ease;
    const aspect = width / height, off = far * input.distance * Math.max(1, 1.5 / aspect);
    shipOrbit(input.azimuth, input.polar, camera.quaternion);
    camera.position.set(0, 0, off).applyQuaternion(camera.quaternion).add(focus);
    camera.aspect = aspect;
    camera.near = off * 0.03;
    camera.far = off * 8;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    wall.material.uniforms.wide.value = aspect;
    renderer.render(scene, camera);
  }
  frame = requestAnimationFrame(draw);
  return () => {
    running = false;
    cancelAnimationFrame(frame);
    input.dispose();
    for (const mesh of [worn, fresh]) if (mesh.geometry !== built) mesh.geometry.dispose();
    for (const thing of [built, plain, jet, material, shine, fire, wall.geometry, wall.material]) thing.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
