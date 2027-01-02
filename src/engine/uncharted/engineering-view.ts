import { AdditiveBlending, Color, DoubleSide, Group, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Sprite, SpriteMaterial, Vector3, WebGLRenderer, type BufferGeometry } from 'three';
import { HullBuilder } from '../aurora/mesh';
import { quality } from '../classes/kit';
import { hullGeometry } from '../hull-material';
import { displayDesign, registry } from '../../lib/flight/registry';
import { shipModel } from '../../lib/flight/ship-model';
import type { Condition } from '../../lib/uncharted/engine-room';
import { systemIds, type EngineId, type SystemId, type WorkId } from '../../lib/uncharted/types';
import { OrbitInput } from '../camera';
import { shipOrbit } from '../ship-transit';
import { makeGlowTexture } from '../textures';
import { backdrop, table } from './desk-room';
import { coupling, drawCrawler, driveMesh, engineSpot, partsPaint, passageMesh, systemMesh, walk, workMesh, type EnginePlace } from './engine-parts';
import { withoutBells } from './engine-bells';
import { benchAt, makeBench, type BenchWork } from './fab-bench-view';
import { windfallDress } from './windfall-dress';
import type { Dress } from './windfall-look';

// Windfall on the engineering desk: her hull as a shell of glass, and in it
// what the engineer looks after, each at its own place and in the light of
// how it stands. The names on it are buttons of the page; this only says
// where they go. It has a canvas of its own, since the desk lies over the
// whole deck.

export interface EnginePicture {
  states: Record<SystemId, Condition>;
  /** What is looked at, and what the camera goes to. Nothing: the whole of her. */
  chosen?: EnginePlace;
  /** Which of the systems that is, if it is one. */
  system?: SystemId;
  /** The captain asked to see it. A new one each time, so asking twice turns back to it. */
  look?: object;
  built: readonly WorkId[];
  /** Somebody stands at Engineering. */
  manned: boolean;
  /** Where the job in hand is. Nothing: the engineer walks the rounds. */
  job?: EnginePlace;
  /** What lies on the bench. */
  bench?: BenchWork;
  /** Something hums in the port coupling. */
  hums: boolean;
  dress: Dress;
  /** What is on her drive mounts. */
  engine: EngineId;
  /** How many steps a yard has worked it up. */
  mark: number;
}
const FOV = 30,
  HALF = 124,
  GOLD = new Color(0xffc46d),
  light: Record<Condition, Color> = { sound: new Color(0x9fb3a9), worn: new Color(0xff9a45), bad: new Color(0xff4d38), lashed: new Color(0xff4d38) };
const clamp = (x: number, low: number, high: number) => Math.min(high, Math.max(low, x));

/** What stands in her: lit by a lamp that goes with whoever looks, and by how it is doing. */
function solid() {
  return new ShaderMaterial({
    vertexColors: true,
    side: DoubleSide,
    uniforms: { tone: { value: light.sound.clone() }, warn: { value: 0 }, lit: { value: 0 }, dim: { value: 0 }, time: { value: 0 } },
    vertexShader: `
      attribute float glow; varying vec3 N,eye,paint,local; varying float lamp;
      void main(){ vec4 p=modelViewMatrix*vec4(position,1.); N=normalMatrix*normal; eye=-p.xyz; paint=color; lamp=glow; local=position; gl_Position=projectionMatrix*p; }`,
    fragmentShader: `
      uniform vec3 tone; uniform float warn,lit,dim,time; varying vec3 N,eye,paint,local; varying float lamp;
      void main(){
        vec3 v=normalize(eye), n=normalize(N); if(dot(n,v)<0.)n=-n;
        float sun=max(0.,dot(n,normalize(vec3(-.45,.7,.6)))), back=max(0.,dot(n,normalize(vec3(.8,-.1,.35)))), rim=pow(1.-max(0.,dot(n,v)),2.4);
        float grey=dot(paint,vec3(.3,.59,.11));
        vec3 body=mix(paint,vec3(grey)*vec3(1.02,1.,.96),.45);
        vec3 c=body*(.16+1.05*sun+.28*back)+vec3(.55,.56,.58)*rim*.35+paint*lamp;
        // What is worn shows it: its light runs over the whole of it, slowly.
        float beat=.5+.5*sin(time*2.6-local.x*.06);
        c=mix(c,tone*(.22+.9*sun)+c*.25,warn*.72);
        c+=tone*(rim*(.25+warn*.9)+warn*.16*beat);
        c+=vec3(1.,.72,.34)*lit*(rim*1.1+.1);
        c*=1.-.72*dim;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}
/** Her hull as glass: an edge where it turns away, and hardly anything face on. */
function glass() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { near: { value: 0 }, faint: { value: 0 } },
    vertexShader: 'varying vec3 N,eye; varying float s; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); N=normalMatrix*normal; eye=-p.xyz; s=position.x; gl_Position=projectionMatrix*p; }',
    fragmentShader: `
      uniform float near,faint; varying vec3 N,eye; varying float s;
      void main(){
        float face=abs(dot(normalize(N),normalize(eye))), rim=pow(1.-face,2.2);
        float rib=smoothstep(.06,0.,abs(fract(s/8.)-.5))*.02;
        vec3 c=vec3(.74,.73,.69)*(.01+rib+.15*rim)*(gl_FrontFacing?1.:.45)*(1.-.55*near)*(1.-.92*faint);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** The rounds as times: when the engineer is where. */
const legs = (() => {
  const pace = 11, out: { from: Vector3; to: Vector3; start: number; go: number; end: number; near?: SystemId }[] = [];
  let t = 0;
  walk.forEach((stop, i) => {
    const from = new Vector3(...stop.at), to = new Vector3(...walk[(i + 1) % walk.length].at);
    const go = t + (stop.stop ?? 0), end = go + from.distanceTo(to) / pace;
    out.push({ from, to, start: t, go, end, near: stop.near });
    t = end;
  });
  return out;
})();
const lap = legs.at(-1)!.end;
/** Where the crawler goes: along the after deck, down the keel beam and back. */
const track = [[-97, 13, 9], [-66, 13, 9], [-66, -6, 9], [-97, -6, 9]].map((p) => new Vector3(...(p as [number, number, number])));

export function engineeringView(canvas: HTMLCanvasElement, el: HTMLElement, marks: Map<string, HTMLElement>, read: () => EnginePicture | undefined) {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 10_000), wall = backdrop(), floor = table(HALF * 1.16), ship = new Group();
  floor.position.z = -34;
  scene.add(wall, floor, ship);
  const made: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(thing: T) => (made.push(thing), thing);

  // ── Her, and what is in her ──
  const shellMaterial = keep(glass());
  const model = shipModel({ ...displayDesign('Magpie', 0), live: true }, registry.Magpie.paint, 'display');
  // Her class hull has the pair she was built with. Any other engine hangs on the plain face.
  const whole = keep(hullGeometry(model)), plain = keep(hullGeometry(withoutBells(model)));
  const hull = new Mesh<BufferGeometry, typeof shellMaterial>(whole, shellMaterial);
  hull.renderOrder = 4;
  ship.add(hull);
  const yard = new Mesh<BufferGeometry, typeof shellMaterial>(whole, shellMaterial);
  yard.renderOrder = 4;
  yard.visible = false;
  ship.add(yard);
  let dressed = '', fitted: BufferGeometry | undefined;
  const part = (geometry: BufferGeometry) => {
    const mesh = new Mesh(keep(geometry), keep(solid()));
    ship.add(mesh);
    return mesh;
  };
  const passage = part(passageMesh());
  passage.material.uniforms.dim.value = 0.72;
  const rooms = Object.fromEntries(systemIds.map((id) => [id, part(systemMesh(id))])) as Record<SystemId, ReturnType<typeof part>>;
  const works = new Map<WorkId, ReturnType<typeof part>>();
  const crawler = (() => {
    const c = { ...quality('display'), b: new HullBuilder(), paint: partsPaint, racks: 0 };
    drawCrawler(c);
    return part(c.b.geometry());
  })();
  crawler.visible = false;

  const bench = keep(makeBench());
  bench.root.position.set(...benchAt());
  bench.root.scale.setScalar(0.72);
  ship.add(bench.root);

  const dot = keep(makeGlowTexture(0.05));
  const glow = (color: number, size: number) => {
    const sprite = new Sprite(keep(new SpriteMaterial({ map: dot, color, blending: AdditiveBlending, depthWrite: false, depthTest: false, transparent: true })));
    sprite.scale.setScalar(size);
    sprite.renderOrder = 6;
    ship.add(sprite);
    return sprite;
  };
  const walker = glow(0xffc46d, 12), arc = glow(0xfff1d0, 26), hums = [0, 1, 2].map(() => {
    const ring = new Mesh(floor.geometry, keep(new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { show: { value: 0 } },
      vertexShader: 'varying vec2 q; void main(){ q=(uv-.5)*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'varying vec2 q; uniform float show; void main(){ float r=length(q); gl_FragColor=vec4(vec3(1.,.66,.28)*smoothstep(.08,0.,abs(r-.9))*show,1.); }',
    })));
    ring.position.set(...engineSpot('coupling')).setZ(0);
    ring.rotation.y = Math.PI / 2;
    ring.renderOrder = 5;
    ship.add(ring);
    return ring;
  });

  const input = new OrbitInput(el, () => {});
  input.minDistance = 0.3;
  input.maxDistance = 1.5;
  input.minPolar = 0.2;
  input.maxPolar = 2.3;
  const still = () => reduced.matches;
  input.setAngles(-0.5, 1.14);
  input.setDistance(still() ? 1 : 1.3);
  input.zoomTo(1);
  const focus = new Vector3(), aim = new Vector3(), v = new Vector3(), w = new Vector3();
  /** How close the camera goes: to the bench closer than to a drive. */
  let clock = 0, last = 0, near = 0, lens = 0, looked: object | undefined, touched = input.rotationGeneration, idle = 0, running = true, frame = 0, side = -1;

  function draw(now: number) {
    frame = running ? requestAnimationFrame(draw) : 0;
    const picture = read(), { width, height } = el.getBoundingClientRect(), dt = Math.min(0.1, last ? (now - last) / 1000 : 0), calm = still();
    last = now;
    if (!picture || width < 2 || height < 2) return;
    clock += dt;
    const ease = calm ? 1 : Math.min(1, dt * 4);
    const scale = Math.min(renderer.getPixelRatio(), 2);
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) renderer.setSize(width, height, false);

    // ── What the yards have hung on her ──
    const word = Object.values(picture.dress).join('') + picture.engine + picture.mark;
    if (word !== dressed) {
      dressed = word;
      fitted?.dispose();
      fitted = windfallDress(picture.dress, partsPaint, picture.engine, picture.mark);
      hull.geometry = picture.engine === 'twins' ? whole : plain;
      rooms.drive.geometry.dispose();
      rooms.drive.geometry = driveMesh(picture.engine, picture.dress.drive, picture.mark);
      yard.visible = !!fitted;
      if (fitted) yard.geometry = fitted;
    }

    // ── How everything stands ──
    const some = picture.system !== undefined || picture.chosen === 'bench';
    for (const id of systemIds) {
      const u = rooms[id].material.uniforms, state = picture.states[id];
      u.tone.value.lerp(light[state], ease);
      u.warn.value += ((state === 'sound' ? 0 : state === 'worn' ? 0.7 : 1) - u.warn.value) * ease;
      u.lit.value += ((picture.system === id ? 1 : 0) - u.lit.value) * ease;
      u.dim.value += ((some && picture.system !== id ? 0.62 : 0) - u.dim.value) * ease;
      u.time.value = calm ? 0 : clock;
      // Half way to the bench they are gone: the radiator stands before it.
      rooms[id].visible = lens < 0.35;
    }
    for (const id of picture.built) {
      if (id === 'crawler' || works.has(id)) continue;
      const mesh = part(workMesh(id));
      mesh.material.uniforms.tone.value.copy(GOLD);
      works.set(id, mesh);
    }
    bench.front(lens > 0.5);
    bench.turn(picture.bench, clock, calm, 0.5 * (1 - lens) * Number(picture.chosen !== 'bench' && some));
    for (const mesh of works.values()) mesh.material.uniforms.dim.value += ((some ? 0.5 : 0) - mesh.material.uniforms.dim.value) * ease;
    crawler.visible = picture.built.includes('crawler');
    if (crawler.visible) {
      const along = calm ? 0.3 : (clock * 0.035) % 1, at = along * track.length, i = Math.floor(at), to = track[(i + 1) % track.length];
      crawler.position.copy(track[i]).lerp(to, at - i);
      crawler.rotation.z = Math.atan2(to.y - track[i].y, to.x - track[i].x);
    }

    // ── The engineer: on the rounds, or at the job in hand ──
    walker.visible = picture.manned;
    arc.visible = false;
    if (picture.job) {
      walker.position.set(...engineSpot(picture.job, side));
      arc.visible = true;
      arc.position.copy(walker.position);
      // A welder's arc, now and then.
      const on = Math.sin(clock * 1.3) > -0.35 && !calm;
      arc.material.opacity = on ? 0.25 + 0.75 * Math.abs(Math.sin(clock * 37) * Math.sin(clock * 23.7)) : 0.12;
    } else {
      const t = calm ? 0 : clock % lap, leg = legs.find((l) => t < l.end) ?? legs[0];
      walker.position.copy(leg.from).lerp(leg.to, clamp((t - leg.go) / (leg.end - leg.go), 0, 1));
    }
    hums.forEach((ring, i) => {
      const t = calm ? 0.4 : (clock * 0.55 + i / hums.length) % 1;
      ring.visible = picture.hums;
      ring.scale.setScalar(((coupling.r + 17 * t) / (HALF * 1.16)) * 1.1);
      ring.material.uniforms.show.value = (1 - t) ** 1.5 * 0.9;
    });

    // ── The camera: to what is looked at, and slowly round while nobody does anything ──
    if (picture.look !== looked) {
      looked = picture.look;
      if (picture.chosen) {
        // From the side she is looked at already, a little from above.
        const from = picture.chosen === 'coupling' ? 1 : picture.chosen === 'bench' || picture.chosen === 'arm' ? -1 : side;
        v.set(...engineSpot(picture.chosen, from));
        const astern = v.x < -60 ? -0.75 : v.x > 40 ? 0.5 : 0;
        input.turnTo(from < 0 ? astern : Math.PI - astern, picture.chosen === 'air' ? 1.5 : picture.chosen === 'bench' ? 1.16 : 1.08);
        idle = -14;
      } else {
        input.turnTo(side < 0 ? -0.5 : Math.PI + 0.5, 1.14);
        idle = -3;
      }
    }
    if (input.pressed || input.rotationGeneration !== touched) {
      touched = input.rotationGeneration;
      idle = -9;
    }
    idle += dt;
    if (idle > 0 && !calm && !picture.chosen) {
      input.setAngles(input.azimuth + dt * 0.07 * Math.min(1, idle), input.polar);
      input.update(dt);
    } else input.update(calm ? 10 : dt);
    near += ((picture.chosen ? 1 : 0) - near) * (calm ? 1 : Math.min(1, dt * 2.6));
    lens += ((picture.chosen === 'bench' ? 1 : 0) - lens) * (calm ? 1 : Math.min(1, dt * 2.6));
    aim.set(0, 0, 0);
    if (picture.chosen === 'bench') aim.set(...benchAt()).setZ(benchAt()[2] + 4);
    else if (picture.chosen) aim.set(...engineSpot(picture.chosen, side)).multiplyScalar(0.86);
    focus.lerp(aim, calm ? 1 : Math.min(1, dt * 2.6));
    shellMaterial.uniforms.near.value = near;
    shellMaterial.uniforms.faint.value = lens;
    const aspect = width / height, tall = Math.tan((FOV * Math.PI) / 360);
    const far = Math.max((HALF * 1.02) / (tall * aspect), 62 / tall) * (1 - (0.46 + 0.435 * lens) * near) * input.distance;
    shipOrbit(input.azimuth, input.polar, camera.quaternion);
    camera.position.set(0, 0, far).applyQuaternion(camera.quaternion).add(focus);
    camera.aspect = aspect;
    camera.near = far * 0.03;
    camera.far = far * 6;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // What hangs to both sides is pointed at where it can be seen.
    const abeam = camera.position.y - focus.y;
    if (Math.abs(abeam) > far * 0.12) side = abeam > 0 ? 1 : -1;
    wall.material.uniforms.wide.value = aspect;
    floor.material.uniforms.time.value = calm ? 0 : clock;
    renderer.render(scene, camera);

    // ── The names, on the page ──
    const put = systemIds.map((id) => {
      v.set(...engineSpot(id, side)).project(camera);
      return { id: id as string, x: (v.x * 0.5 + 0.5) * width, y: (0.5 - v.y * 0.5) * height };
    });
    if (picture.hums) {
      v.set(...engineSpot('coupling')).project(camera);
      put.push({ id: 'hum', x: (v.x * 0.5 + 0.5) * width, y: (0.5 - v.y * 0.5) * height });
    }
    // None lies on another: two that come too close push each other apart.
    const room = width < 560 ? 44 : 50;
    for (let pass = 0; pass < 6; pass++)
      for (let i = 0; i < put.length; i++)
        for (let j = i + 1; j < put.length; j++) {
          const a = put[i], b = put[j], dx = b.x - a.x || 0.1, dy = b.y - a.y || 0.1, d = Math.hypot(dx, dy);
          if (d >= room) continue;
          const push = (room - d) / 2 / d;
          a.x -= dx * push; a.y -= dy * push;
          b.x += dx * push; b.y += dy * push;
        }
    for (const { id, x, y } of put) {
      const mark = marks.get(id);
      if (mark) mark.style.transform = 'translate(' + clamp(x, 24, width - 24).toFixed(1) + 'px,' + clamp(y, 24, height - 24).toFixed(1) + 'px)';
    }
    const who = marks.get('who');
    if (who) {
      w.copy(walker.position).project(camera);
      who.style.transform = 'translate(' + ((w.x * 0.5 + 0.5) * width).toFixed(1) + 'px,' + ((0.5 - w.y * 0.5) * height).toFixed(1) + 'px)';
    }
  }
  frame = requestAnimationFrame(draw);
  return () => {
    running = false;
    cancelAnimationFrame(frame);
    input.dispose();
    fitted?.dispose();
    rooms.drive.geometry.dispose();
    for (const thing of made) thing.dispose();
    for (const thing of [wall, floor]) {
      thing.geometry.dispose();
      thing.material.dispose();
    }
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
