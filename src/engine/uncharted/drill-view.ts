import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, Group, HemisphereLight, Mesh, MeshStandardMaterial, type Object3D, PerspectiveCamera,
  Points, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, TubeGeometry, Vector3, WebGLRenderer,
} from 'three';
import type { Column, LayerKind } from '~/lib/uncharted/drill-ground';
import type { DrillOrder, DrillPlace, HeadId, RigId, StuckId } from '~/lib/uncharted/drill-types';
import { oreInk } from '~/lib/uncharted/rock-look';
import { roll } from '~/lib/uncharted/types';
import { OrbitInput } from '../camera';
import { disposeModel, Parts } from '../outposts/parts';
import { shipOrbit } from '../ship-transit';
import { makeGlowTexture } from '../textures';
import { handheld } from '../turns';
import { backdrop } from './desk-room';
import { BLOCK, faceAt, makeGround, POCKET_X, pocketWide } from './drill-ground-model';
import { makeDrillRig, makeHead, type DrillRig } from './drill-rigs';
import { clamp } from './rock-ground';
import { makePods, PODS } from './rock-works';

// The picture on the drill desk: the ground cut open under a rig, the string in
// the hole, and the head at work. Everything in it is read from the game at
// every frame: how deep it is, what it is in, how hard it is pushed, and
// whether it turns at all. The words are on the page; this says where they go.

export interface DrillPicture {
  id: string;
  column: Column;
  /** The colour of the ground. */
  ink: string;
  /** Metres: the head, the end of what is known, and the end of what is dug. */
  depth: number;
  known: number;
  worked: number;
  place: DrillPlace;
  /** What is left in each pocket, 0 to 1, where somebody knows of it. */
  pockets: (number | undefined)[];
  head: HeadId;
  rig?: RigId;
  order: DrillOrder;
  kind: LayerKind;
  /** How fast it goes next to a kit rig on a steady order, and 0 when it stands. */
  pace: number;
  stuck?: StuckId;
  /** The string is out of the hole, for a new head. */
  out: boolean;
  pods: number;
  /** The clock of the port runs fast. */
  fast: boolean;
}
const FOV = 30, RIG = 0.6, CHIPS = 340,
  chipInks: Record<LayerKind, number> = { loose: 0xc9a97e, rock: 0xb9aea0, band: 0xe6eef6, ice: 0xe2f6ff, hollow: 0xffffff };
const heats: Record<DrillOrder, number> = { gentle: 0.4, steady: 0.72, hard: 1.35 };

/** Chips off the bottom of the hole: some fly where the head bites, the rest go up beside the string and out to the heap. */
function makeChips() {
  const g = new BufferGeometry(), seed = new Float32Array(CHIPS * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = roll('chip', i);
  g.setAttribute('position', new BufferAttribute(new Float32Array(CHIPS * 3), 3));
  g.setAttribute('seed', new BufferAttribute(seed, 4));
  const uniforms = { flow: { value: 0 }, show: { value: 0 }, gas: { value: 0 }, at: { value: new Vector3() }, turn: { value: 0 }, px: { value: 1 }, ink: { value: new Color() }, ore: { value: new Color() } };
  const points = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms,
    vertexShader: `
      attribute vec4 seed; uniform float flow,show,gas,px,turn; uniform vec3 at,ink,ore; varying vec3 vC; varying float vA;
      void main(){
        float t=fract(seed.x+flow*(.6+.4*seed.y)), a=seed.z*6.283; vec3 p; vA=step(seed.y,show);
        if(gas>.5){ float k=fract(seed.x+flow*.25); p=vec3(cos(a+k*5.)*.9,-.6+sin(a+k*5.)*.7,at.z-2.+20.*k); vA=.5*smoothstep(0.,.2,k)*smoothstep(1.,.6,k); }
        else if(seed.w<.34){ p=at+vec3(cos(a)*(1.+3.4*t),-.8-abs(sin(a))*(.6+2.8*t),.3+2.6*t*(1.-t)*(1.+seed.y)-1.6*t*t); vA*=1.-t; }
        else if(t<.74){ float k=t/.74; p=vec3(cos(a+k*17.)*1.05,-.45+sin(a+k*17.)*.85,mix(turn,1.4,k)); vA*=.85; }
        else{ float k=(t-.74)/.26; p=vec3(mix(0.,19.+7.*(seed.y-.5),k),mix(-.4,3.+7.*(seed.z-.5),k),1.4+34.*k*(1.-k)*(.7+.6*seed.w)+2.*k); vA*=smoothstep(1.,.9,k); }
        vC=gas>.5?vec3(.75,.92,1.):mix(ink,ore,step(.78,seed.z));
        vec4 v=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=(gas>.5?3.4:.34+.5*seed.w*seed.w)*px/-v.z;
      }`,
    fragmentShader: `
      uniform float gas; varying vec3 vC; varying float vA;
      void main(){ if(vA<.01)discard; float d=length(gl_PointCoord-.5); float a=gas>.5?smoothstep(.5,0.,d)*.35:smoothstep(.5,.34,d); gl_FragColor=vec4(vC*(.55+.6*(1.-gl_PointCoord.y)),a*vA);
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  return { points, uniforms };
}
/** The string: pipe with a flute wound round it, as long as the hole is deep. */
function makeString() {
  const uniforms = { turn: { value: 0 }, smooth_: { value: 0 }, reach: { value: 1 } };
  const g = new CylinderGeometry(0.6, 0.6, 1, 14, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5);
  const mesh = new Mesh(g, new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 vQ,vN; uniform float reach; void main(){ vQ=vec3(position.xy,position.z*reach); vN=normalize((modelMatrix*vec4(normal,0.)).xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec3 vQ,vN; uniform float turn,smooth_;
      void main(){
        float a=atan(vQ.y,vQ.x), s=fract((a-turn)/6.28318+vQ.z*.34), rib=smoothstep(.0,.08,s)*smoothstep(.36,.28,s), joint=smoothstep(.46,.5,abs(fract(vQ.z/9.)-.5));
        float lit=.34+.9*max(0.,dot(vN,normalize(vec3(-.5,-.75,.3))));
        vec3 pipe=mix(vec3(.3,.36,.42),vec3(.75,.58,.24),rib); pipe=mix(pipe,vec3(.2,.24,.28),joint);
        vec3 coil=vec3(.58,.66,.72)*(.9+.1*sin(vQ.z*3.+turn*2.));
        gl_FragColor=vec4(mix(pipe,coil,smooth_)*lit,1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

export function drillView(canvas: HTMLCanvasElement, el: HTMLElement, marks: Map<string, HTMLElement>, read: () => DrillPicture | undefined) {
  const light = handheld(), reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, light ? 1.5 : 2));
  let running = true;
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 2_000), wall = backdrop();
  const key = new DirectionalLight(0xfff0da, 3.4), rim = new DirectionalLight(0x7fc4ff, 1.6), fill = new HemisphereLight(0x9fc8ff, 0x3a3128, 0.8);
  key.position.set(-45, -78, 60);
  rim.position.set(80, 30, 30);
  scene.add(key, rim, fill);
  const dot = makeGlowTexture(0.05), chips = makeChips(), string = makeString();
  const glow = new Sprite(new SpriteMaterial({ map: dot, blending: AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
  const ice = new Mesh(new SphereGeometry(1, 20, 14), new MeshStandardMaterial({ color: 0xbfeaff, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0.1 }));
  ice.scale.set(2.3, 2.1, 4.6);
  // A model joins the scene when the graphics card has read its paint. Until then the page goes on, and the card takes its time.
  const gone = new WeakSet<Object3D>();
  function admit(model: Object3D) {
    renderer.compileAsync(model, camera, scene).then(() => { if (running && !gone.has(model)) scene.add(model); }, () => {});
  }
  const discard = (model: Group) => { gone.add(model); disposeModel(model); };
  for (const model of [wall, string.mesh, glow, chips.points, ice]) admit(model);
  const input = new OrbitInput(el, () => {});
  input.minDistance = 0.3;
  input.maxDistance = 1.15;
  input.minPolar = 0.85;
  input.maxPolar = 1.72;
  input.setAngles(-0.44, 1.32);
  let ground: ReturnType<typeof makeGround> | undefined, site = '', rig: { id: string; it: DrillRig } | undefined, head: { id: HeadId; it: Group } | undefined;
  let heap: Group | undefined, pods: ReturnType<typeof makePods> | undefined, rubble: Group | undefined, branch: { at: string; mesh: Mesh; line: CatmullRomCurve3 } | undefined;
  let clock = 0, last = 0, turn = 0, flow = 0, heat = 0, span = 0, deep = 0, known = 0, off = 0, born = 0, idle = 0, touched = input.rotationGeneration, frame = 0;
  const at = new Vector3(), v = new Vector3(), look = new Vector3(), warm = new Color(), amber = new Color(0xff9a3c), white = new Color(0xffe6bd), blue = new Color(0x7fdcff), alarm = new Color(0xff4a34);

  /** What lies about on top: the heap of what came up, and stones. */
  function litter(tone: string) {
    const p = new Parts(), base = new Color(tone), c = new Color();
    for (let i = 0; i < 74; i++) {
      const a = i * 2.4, r = 9 * Math.sqrt(i / 74), h = Math.max(0, 5.2 * (1 - r / 9.4));
      p.stone(Math.cos(a) * r, Math.sin(a) * r * 0.85, h * (0.55 + 0.45 * roll('heap', i)), 1 + 1.3 * roll('lump', i), c.copy(base).multiplyScalar(0.75 + 0.7 * roll('tone', i)).getHex());
    }
    return p.build('Spoil heap');
  }
  function caved(tone: string) {
    const p = new Parts(), base = new Color(tone), c = new Color();
    for (let i = 0; i < 46; i++) p.stone((roll('cave', i) - 0.5) * 3.4, -1.5 * roll('in', i), 1 + 15 * roll('up', i), 0.5 + 0.9 * roll('big', i), c.copy(base).multiplyScalar(0.7 + 0.9 * roll('tone', i)).getHex());
    return p.build('Fallen walls');
  }
  /** One thing a frame, so that opening the desk never holds the page up. */
  function build(p: DrillPicture): boolean {
    if (site !== p.id) {
      site = p.id;
      if (ground) gone.add(ground.root);
      ground?.dispose();
      for (const old of [heap, rubble, pods]) if (old instanceof Group) discard(old); else if (old) { gone.add(old); old.removeFromParent(); old.geometry.dispose(); (old.material as MeshStandardMaterial).dispose(); old.dispose(); }
      heap = rubble = undefined;
      pods = undefined;
      dropBranch();
      ground = makeGround(p.column, p.ink);
      admit(ground.root);
      deep = p.out ? 1 : p.depth;
      known = p.known;
      off = typeof p.place === 'number' ? 1 : 0;
      born = clock;
      return true;
    }
    const kind = p.rig ?? 'kit';
    if (rig?.id !== kind) {
      if (rig) discard(rig.it.root);
      rig = { id: kind, it: makeDrillRig(p.rig) };
      rig.it.raise(1);
      rig.it.root.scale.setScalar(RIG);
      admit(rig.it.root);
      return true;
    }
    if (head?.id !== p.head) {
      if (head) discard(head.it);
      head = { id: p.head, it: makeHead(p.head) };
      admit(head.it);
      return true;
    }
    if (!heap) {
      heap = litter(p.ink);
      heap.position.set(20, 4, 0);
      admit(heap);
      return true;
    }
    if (!pods) {
      pods = makePods(new Color(oreInk(p.column.ore)).lerp(new Color(0x8795a3), 0.45).getHex());
      pods.scale.setScalar(RIG * 1.1);
      pods.position.set(-13, 13, 0);
      pods.frustumCulled = false;
      admit(pods);
      return true;
    }
    if (p.stuck === 'cave' && !rubble) {
      rubble = caved(p.ink);
      admit(rubble);
      return true;
    }
    return false;
  }
  function dropBranch() {
    if (!branch) return;
    gone.add(branch.mesh);
    branch.mesh.removeFromParent();
    branch.mesh.geometry.dispose();
    (branch.mesh.material as MeshStandardMaterial).dispose();
    branch = undefined;
  }
  /** The way off the shaft to a pocket, along the face of the cut. */
  function branchTo(p: DrillPicture, n: number) {
    const name = p.id + '/' + n;
    if (branch?.at === name) return branch;
    dropBranch();
    const pocket = p.column.pockets[n], z = -pocket.depth * ground!.unit, line: Vector3[] = [];
    for (let i = 0; i <= 14; i++) {
      const k = i / 14, x = pocket.side * (0.2 + (POCKET_X - 1.5) * k);
      line.push(new Vector3(x, Math.min(-0.7, faceAt(x) - 0.25), z + 9 * (1 - k) ** 2));
    }
    const curve = new CatmullRomCurve3(line), mesh = new Mesh(new TubeGeometry(curve, 60, 0.62, 8), new MeshStandardMaterial({ color: 0x93a3b1, metalness: 0.5, roughness: 0.4 }));
    admit(mesh);
    return (branch = { at: name, mesh, line: curve });
  }

  function draw(now: number) {
    frame = running ? requestAnimationFrame(draw) : 0;
    const p = read(), { width, height } = el.getBoundingClientRect(), dt = Math.min(0.1, last ? (now - last) / 1000 : 0), still = reduced.matches;
    last = now;
    if (!p || width < 2 || height < 2) return;
    clock += dt;
    build(p);
    const g = ground!, unit = g.unit, ease = still ? 1 : Math.min(1, dt * 2.6);
    const scale = Math.min(renderer.getPixelRatio(), 2);
    if (canvas.width !== Math.round(width * scale) || canvas.height !== Math.round(height * scale)) renderer.setSize(width, height, false);

    // ── How deep, and how fast ──
    const beside = typeof p.place === 'number' ? branchTo(p, p.place) : undefined, turns = p.pace > 0 && !p.out && !p.stuck;
    const down = p.out ? 1.5 / unit : beside ? p.column.pockets[p.place as number].depth - 9 / unit : p.depth;
    deep += (down - deep) * ease;
    known += (p.known - known) * ease;
    off += ((beside && !p.out ? 1 : 0) - off) * ease * 0.7;
    const speed = turns ? p.pace * (p.fast ? 3 : 1) : 0;
    if (!still) { turn += dt * 4.2 * speed; flow += dt * 0.26 * Math.sqrt(speed); }
    rig?.it.run(turn);
    const z = -deep * unit;
    string.mesh.scale.z = Math.max(0.1, 4 - z);
    string.mesh.position.z = z;
    string.uniforms.reach.value = string.mesh.scale.z;
    string.uniforms.turn.value = turn;
    string.uniforms.smooth_.value = p.rig === 'coil' ? 1 : 0;
    string.mesh.position.x = 0;
    at.set(0, -0.35, z);
    if (branch) {
      branch.mesh.visible = off > 0.02;
      branch.mesh.geometry.setDrawRange(0, Math.floor(60 * off) * 48);
      if (!beside && off < 0.03) dropBranch();
      else if (off > 0.02) branch.line.getPointAt(clamp(off, 0, 1), at);
    }
    if (head) {
      const shake = p.stuck === 'jam' && !still ? Math.sin(clock * 31) * 0.06 * Math.max(0, Math.sin(clock * 1.4)) : 0;
      head.it.position.copy(at);
      head.it.position.x += shake;
      if (branch && off > 0.02) { branch.line.getTangentAt(clamp(off, 0, 1), v); head.it.quaternion.setFromUnitVectors(look.set(0, 0, -1), v); }
      else { head.it.rotation.set(0, 0, p.rig === 'coil' ? turn * 1.6 : turn); head.it.position.z -= 0.2; }
      head.it.scale.setScalar(1.12);
    }
    g.set(Math.max(p.depth, deep), known, p.worked, p.pockets);

    // ── Heat, chips and what has gone wrong ──
    const want = turns ? heats[p.order] * (p.kind === 'band' ? 1.35 : p.kind === 'hollow' ? 0.4 : 1) : p.stuck === 'jam' ? 0.5 : 0;
    heat += (want - heat) * ease;
    warm.copy(p.stuck === 'jam' ? alarm : p.head === 'hot' || p.kind !== 'ice' ? amber : blue);
    if (turns) warm.lerp(white, clamp((want - 0.9) * 0.8, 0, 0.6));
    const beat = still || p.stuck ? 1 : 1 + 0.12 * Math.sin(clock * 23) * Math.sin(clock * 7.7);
    g.glow(at, heat * beat * 0.8, warm);
    glow.position.copy(at).y -= 1.2;
    glow.scale.setScalar(5 + 7.5 * heat * beat);
    glow.material.color.copy(warm).multiplyScalar(Math.min(1, heat) * 0.72);
    glow.visible = heat > 0.02;
    const c = chips.uniforms;
    c.gas.value = p.stuck === 'gas' ? 1 : 0;
    c.show.value = still ? 0 : p.stuck === 'gas' ? 1 : turns ? clamp(0.34 + 0.44 * p.pace, 0, 1) : 0;
    chips.points.visible = c.show.value > 0;
    if (p.stuck === 'gas' && !still) flow += dt * 0.5;
    c.flow.value = flow;
    c.at.value.copy(at);
    c.turn.value = z;
    c.ink.value.setHex(chipInks[p.kind]);
    c.ore.value.set(oreInk(typeof p.place === 'number' ? p.column.pockets[p.place].ore : p.place === 'under' ? p.column.under.ore : p.column.ore));
    ice.visible = p.stuck === 'frozen';
    ice.position.copy(at).z += 0.8;
    if (rubble) { rubble.visible = p.stuck === 'cave'; rubble.position.set(0, -0.4, at.z); }
    if (pods) pods.count = Math.min(PODS, Math.floor(p.pods));
    heap?.scale.setScalar(0.42 + 0.68 * clamp(p.worked / p.column.floor, 0, 1));

    // ── The camera: all of it, and close to the head for whoever comes closer ──
    if (Math.abs(input.azimuth) > 1.02) input.setAngles(clamp(input.azimuth, -1.02, 1.02), input.polar);
    if (input.pressed || input.rotationGeneration !== touched) { touched = input.rotationGeneration; idle = -8; }
    idle += dt;
    if (idle > 0 && !still) input.setAngles(input.azimuth + (-0.44 + 0.16 * Math.sin(clock * 0.16) - input.azimuth) * Math.min(1, dt * 0.7), input.polar + (1.32 - input.polar) * Math.min(1, dt * 0.7));
    input.update(still ? 10 : dt);
    const aspect = width / height, half = Math.tan((FOV * Math.PI) / 360), close = clamp((1 - input.distance) / 0.55, 0, 1), come = still ? 0 : 0.14 * Math.exp(-(clock - born) * 1.7);
    // A hole that has only begun is looked at from nearer by. What lies under the page's row of drills counts for nothing.
    const reach_ = clamp(known * unit * 1.2 + 26, 52, BLOCK.deep + 3), foot = (el.querySelector('nav')?.clientHeight ?? 0) * 0.72, free = Math.max(0.5, 1 - foot / height);
    span += ((reach_ + 31) - span) * (span ? ease : 1);
    // On a narrow screen the block makes room for the names beside it.
    const room = aspect < 1.45 ? 88 / width : 0;
    const far = Math.max(span / 2 / (half * free), (room ? 41 : 47) / (half * aspect * (1 - room))) * input.distance * (1 + come) + 12, middle = 30 - span / 2;
    look.set(at.x * close * 0.8 + far * half * aspect * room * (1 - close), 0, middle + (at.z - middle) * close - far * half * (1 - free));
    shipOrbit(input.azimuth, input.polar, camera.quaternion);
    camera.position.set(0, 0, far).applyQuaternion(camera.quaternion).add(look);
    camera.aspect = aspect;
    camera.near = far * 0.1;
    camera.far = far * 4;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    wall.material.uniforms.wide.value = aspect;
    c.px.value = (height * scale) / (2 * half);
    renderer.render(scene, camera);
    place(p, width, height);
  }
  /** Names go beside the block, and never on each other: the ground the head is in first, then what comes, then the thick ones. */
  function place(p: DrillPicture, width: number, height: number) {
    const unit = ground!.unit, put = (mark: HTMLElement, x: number, y: number, show: boolean) => {
      mark.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
      const hide = show ? 'false' : 'true';
      if (mark.dataset.hide !== hide) mark.dataset.hide = hide;
    };
    const flat = (x: number, y: number, z: number) => { v.set(x, y, z).project(camera); return { x: (v.x * 0.5 + 0.5) * width, y: (0.5 - v.y * 0.5) * height }; };
    const names: { mark: HTMLElement; x: number; y: number; first: number }[] = [];
    for (const [id, mark] of marks) {
      if (!mark.isConnected) { marks.delete(id); continue; }
      const n = Number(id.slice(1));
      if (id === 'head') {
        const s = flat(at.x, at.y, at.z);
        const taken = (side: number) => p.column.pockets.some((pocket, i) => p.pockets[i] !== undefined && pocket.side === side && Math.abs(flat(0, 0, -pocket.depth * unit).y - s.y) < 52);
        const right = taken(-1) && !taken(1);
        if (mark.dataset.right !== String(right)) mark.dataset.right = String(right);
        put(mark, clamp(right ? s.x + 20 : s.x - 20, 86, width - 86), clamp(s.y, 16, height - 16), true);
      } else if (id[0] === 'l') {
        const layer = p.column.layers[n];
        if (!layer) continue;
        const s = flat(BLOCK.half + 0.8, BLOCK.front, -((layer.from + layer.to) / 2) * unit);
        names.push({ mark, x: s.x, y: s.y, first: (p.depth >= layer.from && p.depth < layer.to ? 90 : 0) + (layer.to - layer.from) * unit });
      } else if (id[0] === 'p') {
        const pocket = p.column.pockets[n];
        if (!pocket) continue;
        const s = flat(pocket.side * POCKET_X, BLOCK.front, -pocket.depth * unit - 0.62 * pocketWide(pocket.pods) - 3.4);
        put(mark, clamp(s.x, 62, width - 62), clamp(s.y, 20, height - 20), true);
      }
    }
    const kept: number[] = [];
    for (const name of names.sort((a, b) => b.first - a.first)) {
      const free = name.y > 12 && name.y < height - 62 && kept.every((y) => Math.abs(y - name.y) > 31);
      if (free) kept.push(name.y);
      put(name.mark, Math.min(name.x, width - 92), name.y, free);
    }
  }
  frame = requestAnimationFrame(draw);
  return () => {
    running = false;
    cancelAnimationFrame(frame);
    input.dispose();
    ground?.dispose();
    dropBranch();
    for (const model of [rig?.it.root, head?.it, heap, rubble]) if (model) disposeModel(model);
    for (const mesh of [pods, string.mesh, chips.points, ice, wall]) { mesh?.geometry.dispose(); (mesh?.material as MeshStandardMaterial | undefined)?.dispose(); }
    pods?.dispose();
    glow.material.dispose();
    dot.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
  };
}
