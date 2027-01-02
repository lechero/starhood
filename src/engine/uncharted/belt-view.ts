import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Line, LineBasicMaterial, LineLoop, Mesh, MeshBasicMaterial,
  PerspectiveCamera, PlaneGeometry, Points, Quaternion, Scene, ShaderMaterial, Sprite, SpriteMaterial, Vector3,
} from 'three';
import { beltReach, beltReaches, inRing } from '~/lib/flight/belt-reaches';
import { cometOf, skyParts, type SkyPart } from '~/lib/flight/comets';
import { farReaches } from '~/lib/flight/far-reaches';
import { BELT_EPOCH, beltSwarm, beltTones, farPorts, farSwarm, farTones, farWorlds, isFarPlace, isFarPort, levelAt, partOf, postSpots, reachSpan, seenKm, standAt, standFor, type BeltLevel, type ClusterMark, type Spot } from '~/lib/uncharted/belt-chart';
import { daysFrom } from '~/lib/uncharted/comet-path';
import { placeAu } from '~/lib/uncharted/legs';
import type { LookKind } from '~/lib/uncharted/types';
import { roll } from '~/lib/uncharted/types';
import type { InteriorFrame } from '../aurora/interior/view';
import { OrbitInput } from '../camera';
import { shipOrbit } from '../ship-transit';
import { createSky } from '../sky';
import { makeCorona, makeGlowTexture } from '../textures';
import { handheld } from '../turns';
import { makeComet, type CometModel } from './comet-tail';

// The long belt in the main view, in AU and at its true size: from the whole
// ring down to the swarm beside one buoy, which is ten thousand times smaller.
// The graphics card keeps every rock on its own orbit. What is looked at is the
// origin, so that a cluster is as sharp as Jupiter.

type V3 = [number, number, number];
const TAU = Math.PI * 2, FOV = 42;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const ease = (x: number) => x * x * (3 - 2 * x);

export interface BeltPicture {
  jd: number;
  /** How well each twelfth is known, from the one round Ceres on. */
  cover: number[];
  pick: string;
  level: BeltLevel;
  /** Counts up when the captain asks for the level again. */
  asked: number;
  /** Where she is, from the Sun and in AU. */
  ship: V3;
  /** The course she is on, in the same measure. */
  path?: V3[];
  /** The crossing that is being thought about, and the way on from there. */
  route?: { to: V3; on?: V3; safe: boolean };
  clusters: ClusterMark[];
  look?: { kind: LookKind; share: number };
  /** Whether it goes out past Neptune, to the Kuiper belt. */
  far: boolean;
  /** The comets she knows of. One that is being stopped is on its way to a place, and so far along it. */
  comets: { id: string; towards?: string; share?: number }[];
  /** The parts of the sky a post of hers listens to. */
  posts: readonly SkyPart[];
  /** What the View menu leaves on the picture. */
  layers: { rocks: boolean; orbits: boolean; ways: boolean };
  /** It turns by itself. */
  drift: boolean;
  clear: { top: number; right: number; bottom: number; left: number };
}
export interface BeltStage {
  render: InteriorFrame;
  /** Which stretch lies under a place on the picture. */
  under(x: number, y: number): string | undefined;
  /** How close the picture is now, after the wheel had its say. */
  level(): BeltLevel;
  zoom(factor: number): void;
  /** How far it sees from the middle to the edge, in km, and how far it may. */
  km(): number;
  reachKm(): [number, number];
  seek(km: number): void;
  /** Whether it looks straight down, and the way to get there and back. */
  above(): boolean;
  lie(above: boolean): void;
  dispose(): void;
}

const paths = ['earth', 'mars', 'vesta', 'pallas', 'psyche', 'jupiter'] as const;
const periods: Record<(typeof paths)[number], number> = { earth: 365.25, mars: 687, vesta: 1325.5, pallas: 1684, psyche: 1823, jupiter: 4332.6 };
const farPaths = { saturn: 10_759, uranus: 30_688, neptune: 60_190, pluto: 90_560 } as const;
const worldInks: Record<string, string> = { saturn: '#f2dcae', uranus: '#a9e6ea', neptune: '#7fa6ff', pluto: '#e6c8ae', haumea: '#f2f6f8', makemake: '#e0a48c', eris: '#eceff2', sedna: '#e0664c', halley: '#bfeaff',
  earth: '#a8c9ee', mars: '#ff9a6e', jupiter: '#ffd9a8', ceres: '#fff3da', vesta: '#f2b8a6', pallas: '#dcd6ea', psyche: '#e8e2cf' };
const inkAhead = new Color('#efe9da'), inkAstern = new Color('#f0a763'), inkFar = new Color('#c79bff');

const kepler = `
  vec3 orbit(vec4 shape, vec4 place, float days){
    float A=shape.x,e=shape.y;
    float m=mod(place.y+.01720209895*days/(A*sqrt(A)),6.28318530718);
    float E=m+e*sin(m);
    for(int k=0;k<3;k++) E-=(E-e*sin(E)-m)/(1.-e*cos(E));
    float x=A*(cos(E)-e), y=A*sqrt(1.-e*e)*sin(E);
    float cw=cos(place.x),sw=sin(place.x),ci=cos(shape.z),si=sin(shape.z),cn=cos(shape.w),sn=sin(shape.w);
    float u=x*cw-y*sw, v=x*sw+y*cw;
    return vec3(u*cn-v*sn*ci,u*sn+v*cn*ci,v*si);
  }`;
const survey = `
  uniform float cover[12]; uniform float home;
  float known(vec2 p){
    float turn=mod((atan(p.y,p.x)-home)/6.28318530718+2.,1.)*12.;
    int a=int(floor(turn));
    return mix(cover[a%12],cover[(a+1)%12],smoothstep(.34,.66,fract(turn)));
  }`;

/** A soft ring and a cross, for a contact nobody has settled. */
function ringTexture() {
  const size = 128, canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.strokeStyle = '#fff';
  c.lineWidth = 5;
  c.setLineDash([17, 10.5]);
  c.beginPath();
  c.arc(64, 64, 52, 0, TAU);
  c.stroke();
  return new CanvasTexture(canvas);
}

export function beltView(el: HTMLElement, read: () => BeltPicture | undefined, marks: Map<string, HTMLElement>, wake: () => void, closest: () => void, farthest: () => void): BeltStage {
  const light = handheld();
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 0.01, 200);
  const input = new OrbitInput(el, wake, closest), resize = new ResizeObserver(wake);
  resize.observe(el);
  input.minPolar = 0.02;
  input.onFarZoom = farthest;
  input.maxDistance = 21;
  input.maxPolar = Math.PI - 0.1;
  input.zoomFrequency = 4.4;
  const dot = makeGlowTexture(0.08), ring = ringTexture();
  const sky = createSky(dot, Math.min(window.devicePixelRatio, 2));
  sky.group.scale.setScalar(0.5);
  sky.setOpacity(0.5);
  scene.add(sky.group);
  /** Everything that is placed from the Sun. */
  const sol = new Group();
  scene.add(sol);

  // ── The rocks ──
  const first = read();
  const jupiter = placeAu('jupiter', BELT_EPOCH);
  const swarm = beltSwarm(light ? 22_000 : 64_000, Math.atan2(jupiter[1], jupiter[0]));
  const cloud = new BufferGeometry();
  cloud.setAttribute('position', new BufferAttribute(new Float32Array(swarm.count * 3), 3));
  cloud.setAttribute('shape', new BufferAttribute(swarm.shape, 4));
  cloud.setAttribute('place', new BufferAttribute(swarm.place, 4));
  const shared = { cover: { value: Array.from({ length: 12 }, () => 0) }, home: { value: 0 } };
  const rocks = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    uniforms: {
      ...shared, days: { value: 0 }, px: { value: 1 }, pivot: { value: new Vector3() }, dim: { value: 1 }, zoom: { value: 1 },
      tones: { value: beltTones.map((tone) => new Color(tone)) },
    },
    vertexShader: `
      attribute vec4 shape,place; uniform float days,px,dim,zoom; uniform vec3 pivot,tones[5]; varying vec4 ink;
      ${kepler}${survey}
      void main(){
        vec3 p=orbit(shape,place,days);
        float hidden=step(9.5,place.w); int tone=int(place.w-10.*hidden+.5);
        bool belt=shape.x>2.04&&shape.x<3.5;
        float k=belt?known(p.xy):.55;
        vec4 v=modelViewMatrix*vec4(p-pivot,1.);
        float near=clamp(zoom/-v.z,.55,2.4);
        float a=mix(mix(.2,.62,k),k*k*.7,hidden)*dim;
        ink=vec4(mix(vec3(.5,.49,.51),tones[tone],.25+.75*k)*(1.+.25*hidden),a*min(1.,near+.25));
        gl_PointSize=px*(.75+place.z)*clamp(near,.8,1.7)*(1.+.25*hidden);
        gl_Position=a<.01?vec4(2.,2.,2.,1.):projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec4 ink;
      void main(){
        float d=length(gl_PointCoord-.5)*2.;
        gl_FragColor=vec4(ink.rgb,ink.a*smoothstep(1.,.25,d));
        #include <colorspace_fragment>
      }`,
  });
  const points = new Points(cloud, rocks);
  points.frustumCulled = false;
  scene.add(points);
  // The second belt, past Neptune: the same sum on the card, and drawn only when the picture goes out there.
  const farRocks = rocks.clone();
  farRocks.uniforms.tones.value = farTones.map((tone) => new Color(tone));
  let farPoints: Points | undefined;
  function outerBelt() {
    const neptune = placeAu('neptune', BELT_EPOCH), swarm = farSwarm(light ? 5_000 : 15_000, Math.atan2(neptune[1], neptune[0])), cloud = new BufferGeometry();
    cloud.setAttribute('position', new BufferAttribute(new Float32Array(swarm.count * 3), 3));
    cloud.setAttribute('shape', new BufferAttribute(swarm.shape, 4));
    cloud.setAttribute('place', new BufferAttribute(swarm.place, 4));
    const points = new Points(cloud, farRocks);
    points.frustumCulled = false;
    scene.add(points);
    return points;
  }

  // ── The survey: a light over the ring where it is known, the stretch that is picked, and a scale round the outside ──
  const sheet = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { ...shared, picked: { value: 0 }, glow: { value: 0 }, dim: { value: 1 } },
    vertexShader: 'varying vec2 at; void main(){ at=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec2 at; uniform float picked,glow,dim;
      ${survey}
      void main(){
        float r=length(at), k=known(at);
        float turn=mod((atan(at.y,at.x)-home)/6.28318530718+2.,1.)*12.;
        float off=abs(mod(turn-picked+6.,12.)-6.);
        float band=smoothstep(2.02,2.3,r)*(1.-smoothstep(3.0,3.36,r));
        vec3 c=vec3(.4,.38,.34)*band*k*.085;
        // The stretch that is picked, with soft ends.
        float mine=(1.-smoothstep(.44,.5,off))*glow;
        c+=vec3(1.,.72,.3)*band*mine*.062;
        float edge=smoothstep(.014,.0,abs(off-.5))*glow*smoothstep(1.95,2.1,r)*(1.-smoothstep(3.36,3.5,r));
        c+=vec3(1.,.78,.4)*edge*.34;
        // The scale: twelve pieces, bright where the work is done.
        float scale=smoothstep(3.46,3.475,r)*(1.-smoothstep(3.515,3.53,r))*smoothstep(.0,.03,.5-abs(fract(turn)-.5)-.015+.0);
        float piece=step(.02,abs(fract(turn)-.5));
        c+=mix(vec3(.24,.24,.27),vec3(.92,.88,.78),k)*scale*piece*(.35+.65*k)*(1.+.8*mine);
        gl_FragColor=vec4(c*dim,1.);
        #include <colorspace_fragment>
      }`,
  });
  const plane = new Mesh(new PlaneGeometry(7.4, 7.4), sheet);
  plane.frustumCulled = false;
  sol.add(plane);

  // ── The Sun and the worlds ──
  const glowing = (color: string | Color, map = dot) => new Sprite(new SpriteMaterial({ map, color, blending: AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
  const corona = makeCorona(light ? 256 : 512);
  const sun = glowing('#ffe3b0', corona), core = glowing('#fff6e4');
  sun.scale.setScalar(1.5);
  core.scale.setScalar(0.34);
  sol.add(sun, core);
  const lanterns = new Map<string, Sprite>();
  for (const id of ['earth', 'mars', 'jupiter', 'ceres', 'vesta', 'pallas', 'psyche']) {
    const lamp = glowing(worldInks[id]);
    lanterns.set(id, lamp);
    sol.add(lamp);
  }
  for (const reach of beltReaches) {
    const lamp = glowing(reach.color);
    lanterns.set(reach.id, lamp);
    sol.add(lamp);
  }
  // Out there: the worlds, the reaches of the Kuiper belt and the posts that listen for comets.
  for (const id of [...farWorlds, ...farReaches.map((r) => r.id), ...skyParts.map((part) => 'post/' + part)]) {
    const lamp = glowing(worldInks[id] ?? beltReach(id)?.color ?? '#8ff0ff');
    lamp.visible = false;
    lanterns.set(id, lamp);
    sol.add(lamp);
  }
  const jd0 = first?.jd ?? BELT_EPOCH;
  const railOf = (id: string, days: number) => {
    const geometry = new BufferGeometry(), steps = 120, at = new Float32Array(steps * 3);
    for (let i = 0; i < steps; i++) at.set(placeAu(id, jd0 + (days * i) / steps), i * 3);
    geometry.setAttribute('position', new BufferAttribute(at, 3));
    const rail = new LineLoop(geometry, new LineBasicMaterial({ color: worldInks[id], transparent: true, opacity: id === 'jupiter' ? 0.2 : 0.13, depthWrite: false, depthTest: false }));
    rail.frustumCulled = false;
    sol.add(rail);
    return rail;
  };
  const rails = paths.map((id) => railOf(id, periods[id])), farRails = Object.entries(farPaths).map(([id, days]) => railOf(id, days));

  // ── Comets: each with its tails, and the way it falls ──
  const fallers = new Map<string, { model: CometModel; way: Line<BufferGeometry, LineBasicMaterial>; at: V3; going: V3 }>();
  function faller(id: string) {
    const comet = cometOf(id)!, model = makeComet(dot, comet.color, comet.fresh, id), steps = 180, at = new Float32Array((steps + 1) * 3), fade = new Float32Array((steps + 1) * 3), far = daysFrom(comet, 60);
    // Close together where it is fast, which is by the Sun.
    for (let i = 0; i <= steps; i++) {
      const s = (2 * i) / steps - 1;
      at.set(placeAu(id, comet.nearest + Math.sign(s) * Math.abs(s) ** 2.4 * far), i * 3);
      fade.fill(comet.fresh ? 1 - s * s * s * s : 1, i * 3, i * 3 + 3);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(at, 3));
    geometry.setAttribute('color', new BufferAttribute(fade, 3));
    const way = new Line(geometry, new LineBasicMaterial({ color: comet.color, vertexColors: true, blending: AdditiveBlending, transparent: true, opacity: 0.3, depthWrite: false, depthTest: false }));
    way.frustumCulled = false;
    sol.add(way, model.root);
    return { model, way, at: [0, 0, 0] as V3, going: [0, 1, 0] as V3 };
  }
  function drop(id: string) {
    const gone = fallers.get(id)!;
    gone.model.dispose();
    gone.way.removeFromParent();
    gone.way.geometry.dispose();
    gone.way.material.dispose();
    fallers.delete(id);
  }

  // ── Dotted ways: the two directions from Ceres, the course, and the crossing one thinks about ──
  function dotted(count: number) {
    const geometry = new BufferGeometry();
    const at = new BufferAttribute(new Float32Array(count * 3), 3), ink = new BufferAttribute(new Float32Array(count * 4), 4);
    geometry.setAttribute('position', at);
    geometry.setAttribute('ink', ink);
    const material = new ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
      uniforms: { px: { value: 1 }, flow: { value: 0 }, dim: { value: 1 }, size: { value: 3 } },
      vertexShader: `
        attribute vec4 ink; uniform float px,flow,dim,size; varying vec4 c;
        void main(){
          float pulse=fract(ink.a-flow);
          float lit=.34+.66*pow(pulse,5.);
          c=vec4(ink.rgb,lit*dim);
          gl_PointSize=px*size*(.8+.5*pow(pulse,5.));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec4 c;
        void main(){ gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.4,length(gl_PointCoord-.5)*2.));
          #include <colorspace_fragment>
        }`,
    });
    const line = new Points(geometry, material);
    line.frustumCulled = false;
    line.visible = false;
    return { line, at, ink, uniforms: material.uniforms };
  }
  const arms = dotted(360), course = dotted(150), idea = dotted(150);
  // The ways are laid out from what is looked at, and not from the Sun: a dot beside a buoy has to lie beside it.
  scene.add(arms.line, course.line, idea.line);
  idea.uniforms.size.value = 3.4;

  // ── Beside the buoys ──
  const field = new Group();
  scene.add(field);
  let shown = '', swarms: { mark: ClusterMark; group: Group; ring?: Sprite; cloud: Points<BufferGeometry, ShaderMaterial> }[] = [];
  const grit = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending,
    uniforms: { px: { value: 1 }, time: { value: 0 }, dim: { value: 0 }, sun: { value: new Vector3(1, 0, 0) } },
    vertexShader: `
      attribute vec4 seed; uniform float px,time,dim; varying float a,big,own; varying vec3 c;
      void main(){
        float s=sin(time*.05+seed.y*6.28),k=cos(time*.05+seed.y*6.28);
        vec3 p=position; p.xy=mat2(k,s,-s,k)*p.xy*.06+p.xy*.94;
        a=seed.x*dim*(seed.w>.5?.45+.55*sin(time*(1.+seed.z*2.)+seed.y*40.):1.);
        c=mix(vec3(.74,.72,.72),vec3(1.,.83,.58),seed.z);
        // The rocks of a chart are large enough to have a shape. The rest is dust.
        big=step(.95,seed.x); own=seed.y;
        gl_PointSize=px*mix(1.2+3.6*seed.x,8.+13.*pow(seed.y,3.),big);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying float a,big,own; varying vec3 c; uniform vec3 sun;
      void main(){
        vec2 q=vec2(gl_PointCoord.x,1.-gl_PointCoord.y)*2.-1.;
        float d=length(q);
        if(big<.5) gl_FragColor=vec4(c,a*smoothstep(1.,.3,d));
        else {
          // A lump, lit from where the Sun is.
          float turn=atan(q.y,q.x), rim=.8+.11*sin(turn*2.+own*31.)+.07*sin(turn*3.+own*67.);
          q/=rim; d/=rim;
          if(d>1.) discard;
          vec3 n=normalize(vec3(q,sqrt(1.-d*d))+.24*vec3(sin(q.y*6.+own*40.),cos(q.x*7.+own*55.),0.));
          gl_FragColor=vec4(c*(.07+1.15*max(0.,dot(n,sun))),a*smoothstep(1.,.86,d));
        }
        #include <colorspace_fragment>
      }`,
  });
  function pebbles(count: number, spot: (i: number) => V3, seed: (i: number) => [number, number, number, number]) {
    const geometry = new BufferGeometry();
    const at = new Float32Array(count * 3), seeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      at.set(spot(i), i * 3);
      seeds.set(seed(i), i * 4);
    }
    geometry.setAttribute('position', new BufferAttribute(at, 3));
    geometry.setAttribute('seed', new BufferAttribute(seeds, 4));
    const mesh = new Points(geometry, grit);
    mesh.frustumCulled = false;
    return mesh;
  }
  const around = (key: string, i: number, flat: number): V3 => {
    const a = TAU * roll(key, i, 'a'), r = Math.pow(roll(key, i, 'r'), 0.6), z = (roll(key, i, 'z') - 0.5) * flat;
    return [Math.cos(a) * r, Math.sin(a) * r, z * (1.2 - r)];
  };
  // The dust in the plane that hides everything else.
  const haze = pebbles(light ? 520 : 2200, (i) => around('haze', i, 0.34), (i) => [0.16 + 0.5 * roll('haze', i, 's') ** 3, roll('haze', i, 'p'), roll('haze', i, 'c'), 0]);
  const buoy = glowing('#ffffff');
  const sweep = new ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, side: DoubleSide, blending: AdditiveBlending,
    uniforms: { time: { value: 0 }, kind: { value: -1 }, share: { value: 0 }, dim: { value: 0 } },
    vertexShader: 'varying vec2 at; void main(){ at=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec2 at; uniform float time,kind,share,dim;
      float grain(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float drift(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(grain(i),grain(i+vec2(1.,0.)),f.x),mix(grain(i+vec2(0.,1.)),grain(i+vec2(1.,1.)),f.x),f.y); }
      void main(){
        float r=length(at); if(r>1.)discard;
        // The dust in the plane, which hides what flies in it.
        vec2 p=at*3.; float dust=0.,part=.55;
        for(int k=0;k<4;k++){ dust+=part*drift(p+time*.006*float(k+1)); p=p*2.1+7.3; part*=.5; }
        dust=smoothstep(.34,.86,dust)*smoothstep(1.,.25,r);
        float line=0.;
        for(int i=1;i<5;i++) line+=smoothstep(.006,.0,abs(r-.25*float(i)+.003));
        vec3 c=vec3(.52,.5,.46)*line*.38+mix(vec3(.3,.26,.25),vec3(.62,.45,.27),dust)*dust*.2;
        float turn=atan(at.y,at.x)/6.2831853;
        if(kind>.5&&kind<1.5){ float beam=fract(turn-time*.3); c+=vec3(.35,1.,.82)*pow(beam,9.)*(1.-r*.4)*.55; }
        else if(kind>=0.&&kind<.5){ float w=fract(r*1.5-time*.1); c+=vec3(1.,.42,.22)*(.1+.3*pow(w,7.))*(1.-r); }
        else if(kind>1.5){ c+=vec3(.78,.64,1.)*(.05+.16*smoothstep(.34,.0,abs(r-.46-.1*sin(time*.7+turn*18.8))))*(1.-r*.6); }
        if(kind>=0.) c+=vec3(1.,.88,.62)*smoothstep(.012,.0,abs(r-.985))*step(fract(.25-turn),share)*.95;
        gl_FragColor=vec4(c*dim,1.);
        #include <colorspace_fragment>
      }`,
  });
  const disc = new Mesh(new PlaneGeometry(2, 2), sweep);
  disc.frustumCulled = false;
  const kites = [0, 1, 2].map(() => glowing('#e0d0ff'));
  field.add(haze, disc, buoy, ...kites);
  function seed(list: ClusterMark[]) {
    for (const s of swarms) {
      s.group.removeFromParent();
      s.cloud.geometry.dispose();
      s.ring?.material.dispose();
    }
    swarms = list.map((mark) => {
      const group = new Group(), chart = mark.state === 'chart';
      const cloud = pebbles(
        chart ? mark.rocks * 9 : 46,
        (i) => around(mark.id, i, 0.9),
        // A rock of the chart is steady and bright, with its grit round it. A contact flickers.
        (i) => [chart ? (i < mark.rocks ? 1 : 0.18 + 0.2 * roll(mark.id, i, 's')) : 0.34, roll(mark.id, i, 'p'), roll(mark.id, i, 'c'), chart ? 0 : 1],
      );
      group.add(cloud);
      let circle: Sprite | undefined;
      if (!chart) {
        circle = glowing('#ffcf7a', ring);
        group.add(circle);
      }
      field.add(group);
      return { mark, group, ring: circle, cloud };
    });
  }

  const ship = glowing('#c9fff0');
  scene.add(ship);
  let skyDay = NaN;
  const sites = new Map<string, V3>();
  function settle(jd: number) {
    if (Math.abs(jd - skyDay) < 2e-4) return;
    skyDay = jd;
    for (const id of lanterns.keys()) sites.set(id, id.startsWith('post/') ? postSpots[id.slice(5) as SkyPart] : placeAu(id, jd));
    for (const [port, world] of Object.entries(farPorts)) sites.set(port, sites.get(world)!);
  }
  /** The comets of this moment: new ones are made, and those nobody sees any more are let go. */
  function follow(p: BeltPicture) {
    for (const id of fallers.keys()) if (!p.comets.some((c) => c.id === id)) drop(id);
    for (const { id, towards, share = 0 } of p.comets) {
      let one = fallers.get(id);
      if (!one) fallers.set(id, (one = faller(id)));
      const now = placeAu(id, p.jd), then = placeAu(id, p.jd + 1);
      one.going = [then[0] - now[0], then[1] - now[1], then[2] - now[2]];
      // One that is being stopped leaves its own way, and comes to lie where it was told to.
      one.at = towards ? between(now, placeAu(towards, p.jd), ease(share)) : now;
      sites.set(id, one.at);
    }
  }
  const spotOf = (p: BeltPicture): Spot => ({ arm: partOf(p.pick), au: Math.hypot(...(sites.get(p.pick) ?? [0, 0, 0])) });
  /** A place on the circle the reaches lie on, so many degrees ahead of Ceres. */
  const ringOrder = ['ceres', ...[...beltReaches].sort((a, b) => ((a.turn + 360) % 360) - ((b.turn + 360) % 360)).map((r) => r.id)];
  function onRing(turn: number): V3 {
    const t = (((turn % 360) + 360) % 360) / 30, i = Math.floor(t), f = t - i;
    const a = sites.get(ringOrder[i % 12])!, b = sites.get(ringOrder[(i + 1) % 12])!;
    const A = Math.sin((1 - f) * (Math.PI / 6)) * 2, B = Math.sin(f * (Math.PI / 6)) * 2;
    return [a[0] * A + b[0] * B, a[1] * A + b[1] * B, a[2] * A + b[2] * B];
  }

  const pivot = new Vector3(), v = new Vector3(), w = new Vector3();
  let shine = { outer: 0, inner: 1 };
  let ready = false, clock = 0, level: BeltLevel = 'belt', key = '', picked = '', span = 0.001, above = false;
  /** The way of the camera to another place: where it began, and how far off the eye was then. */
  let flight: { from: Vector3; start: number; run: number } | undefined;
  const shade = Array.from({ length: 12 }, () => 0);
  let pickGlow = 0;

  /** What the picture turns about when the eye is this far off: the Sun, then the middle of the way round, then the
   * place itself. What is left of the way shrinks with the distance, so the place never leaves the picture. */
  function middle(p: BeltPicture, far: number, out: Vector3) {
    // A port out there is seen with the whole of it round the Sun.
    const at = (isFarPort(p.pick) ? undefined : sites.get(p.pick)) ?? sites.get('ceres')!, reach = beltReach(p.pick);
    if (reach && !inRing(reach)) {
      // Out there the Sun stays in the picture as well, at the far end of the way.
      const comet = reach.arm === 'comet', arm = standAt('arm', [], spotOf(p)), close = comet ? arm * 0.2 : standAt('reach', p.clusters) * 1.6;
      v.set(...at).multiplyScalar(comet ? 0.84 : 0.8);
      if (far >= arm) return out.copy(v).multiplyScalar(1 - clamp(Math.log(far / arm) / Math.log(standAt('far', []) / arm), 0, 1));
      return out.set(...at).lerp(v, clamp((far - close) / (arm - close), 0, 1));
    }
    const arm = standAt('arm', []), all = standAt('belt', []), mid = reach ? onRing(reach.turn * 0.72) : at;
    v.set(mid[0] * 0.86, mid[1] * 0.86, 0);
    if (far >= arm) return out.copy(v).multiplyScalar(1 - clamp((far - arm) / (all - arm), 0, 1));
    const close = standAt('reach', p.clusters) * 1.6;
    return out.set(...at).lerp(v, clamp((far - close) / (arm - close), 0, 1));
  }
  /** Where the eye stands for what was asked for. */
  function aim(p: BeltPicture): { range: number; azimuth: number; polar: number } {
    const ceres = sites.get('ceres')!, at = sites.get(p.pick) ?? ceres, range = standAt(p.level, p.clusters, spotOf(p)), { arm } = spotOf(p);
    const turn = above ? input.minPolar : undefined, out = Math.atan2(at[1], at[0]) + Math.PI / 2;
    if (p.level === 'far') return { range, azimuth: arm === 'kuiper' ? out - 0.5 : arm === 'comet' ? out - 1.2 : Math.atan2(ceres[1], ceres[0]) + Math.PI / 2, polar: turn ?? 0.86 };
    // A tail points away from the Sun, and is seen from the side.
    if (p.level === 'arm' && arm === 'comet') return { range, azimuth: out - 1.15, polar: turn ?? 1.05 };
    if (p.level === 'arm' && arm === 'kuiper') return { range, azimuth: out - 0.3, polar: turn ?? 1.02 };
    // Ceres stands nearest to the eye, and the far side is at the far end.
    if (p.level === 'belt') return { range, azimuth: Math.atan2(ceres[1], ceres[0]) + Math.PI / 2, polar: turn ?? 0.86 };
    if (p.level === 'arm') {
      const reach = beltReaches.find((r) => r.id === p.pick), mid = reach ? onRing(reach.turn * 0.72) : ceres;
      return { range, azimuth: Math.atan2(mid[1], mid[0]) + Math.PI / 2, polar: turn ?? 0.92 };
    }
    return { range, azimuth: Math.atan2(at[1], at[0]) + Math.PI / 2 - 0.35, polar: turn ?? 1.02 };
  }
  function write(d: ReturnType<typeof dotted>, n: number, at: (f: number) => V3, tone: (f: number) => [Color, number]) {
    for (let i = 0; i < n; i++) {
      const f = i / (n - 1), p = at(f), [c, phase] = tone(f);
      d.at.setXYZ(i, p[0] - pivot.x, p[1] - pivot.y, p[2] - pivot.z);
      d.ink.setXYZW(i, c.r, c.g, c.b, phase);
    }
    d.at.needsUpdate = d.ink.needsUpdate = true;
    d.line.geometry.setDrawRange(0, n);
    d.line.visible = true;
  }
  const between = (a: V3, b: V3, f: number): V3 => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
  const project = (x: number, y: number, z: number, rect: DOMRect) => {
    v.set(x - pivot.x, y - pivot.y, z - pivot.z).project(camera);
    return { x: ((v.x + 1) / 2) * rect.width, y: ((1 - v.y) / 2) * rect.height, on: v.z < 1 && Math.abs(v.x) < 1.06 && Math.abs(v.y) < 1.06 };
  };

  const render: InteriorFrame = (renderer, dt, reduced) => {
    const rect = el.getBoundingClientRect(), p = read();
    if (!rect.width || !rect.height || !p) return false;
    const step = Math.min(dt, 0.1);
    clock += reduced ? 0 : step;
    settle(p.jd);
    follow(p);
    const ceres = sites.get('ceres')!;
    shared.home.value = Math.atan2(ceres[1], ceres[0]);
    rocks.uniforms.days.value = p.jd - BELT_EPOCH;

    // ── What lies beside the buoys that are picked ──
    const any = beltReach(p.pick), reach = any?.arm === 'comet' ? undefined : any, outside = !!any && !inRing(any);
    const now = reach ? p.pick + p.clusters.map((c) => c.id + c.state).join() : '';
    if (now !== shown) {
      shown = now;
      seed(reach ? p.clusters : []);
      span = reach ? reachSpan(p.clusters) : 0.0003;
    }

    // ── The camera ──
    // A world has no buoys to come down to.
    input.minDistance = reach ? Math.min(0.0002, span * 0.5) : isFarPort(p.pick) ? 6 : 0.5;
    input.maxDistance = p.far ? 190 : 21;
    const want = p.level + '/' + p.pick + '/' + p.asked;
    if (!ready) {
      const to = aim(p);
      input.setAngles(to.azimuth, to.polar);
      input.setDistance(reduced ? to.range : to.range * 1.5);
      if (!reduced) input.zoomTo(to.range);
      ready = true;
      key = want;
      picked = p.pick;
    } else if (key !== want) {
      const to = aim(p);
      key = want;
      if (reduced) {
        input.setDistance(to.range);
        input.setAngles(to.azimuth, to.polar);
      } else {
        input.zoomTo(to.range);
        input.turnTo(to.azimuth, to.polar);
        if (picked !== p.pick) flight = { from: pivot.clone(), start: input.distance, run: 0 };
      }
      picked = p.pick;
    }
    if (p.drift && !reduced && !input.pressed && !flight) input.setAngles(input.azimuth + step * 0.045, input.polar);
    const moving = input.update(reduced ? 10 : step);
    // A hand that tilts it lets go of the view from above.
    if (above && input.pressed && input.polar > 0.3) above = false;
    middle(p, input.distance, pivot);
    if (flight) {
      flight.run += step;
      const left = Math.min(1 - ease(clamp(flight.run / 0.9, 0, 1)), input.distance / flight.start);
      pivot.lerp(flight.from, left);
      if (flight.run > 0.9) flight = undefined;
    }
    const distance = input.distance;
    // The wheel can take the picture from one level to the next. The names beside it follow.
    level = levelAt(distance, p.clusters, p.far, spotOf(p));
    // The belt shrinks to a ring beside the Sun when the eye goes out past Neptune, and what is out there comes up.
    const away = ease(clamp(Math.log(distance / 13) / Math.log(40 / 13), 0, 1)), outer = any?.arm === 'kuiper' ? 1 : away, inner = any?.arm === 'kuiper' ? 0 : 1 - away;
    shine = { outer, inner };
    const close = ease(clamp((Math.log(0.25) - Math.log(distance)) / 2.4, 0, 1)), wide = 1 - close;

    const { clear } = p, freeW = Math.max(rect.width * 0.35, rect.width - clear.left - clear.right), freeH = Math.max(rect.height * 0.3, rect.height - clear.top - clear.bottom);
    camera.aspect = rect.width / rect.height;
    const fit = Math.max(rect.height / freeH, (rect.height / freeW) * (p.level === 'belt' || p.level === 'far' ? 1.16 : 0.92));
    shipOrbit(input.azimuth, input.polar, camera.quaternion);
    camera.position.set(0, 0, distance * fit).applyQuaternion(camera.quaternion);
    camera.near = distance * fit * 0.004;
    camera.far = Math.max(60, distance * 8);
    camera.setViewOffset(rect.width, rect.height, (clear.right - clear.left) / 2, (clear.bottom - clear.top) / 2, rect.width, rect.height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    sky.group.position.copy(camera.position);
    sky.group.scale.setScalar(camera.far * 0.004);
    /** One screen pixel at the distance of the pivot, in AU. */
    const pixel = (2 * Math.tan((FOV * Math.PI) / 360) * distance * fit) / rect.height;
    const ratio = renderer.getPixelRatio();

    // ── The survey fills in as it is done ──
    let filling = false;
    for (let i = 0; i < 12; i++) {
      const left = p.cover[i] - shade[i];
      if (Math.abs(left) > 0.002 && !reduced) {
        shade[i] += left * (1 - Math.exp(-step * 1.8));
        filling = true;
      } else shade[i] = p.cover[i];
      shared.cover.value[i] = shade[i];
    }
    rocks.uniforms.px.value = ratio;
    rocks.uniforms.pivot.value.copy(pivot);
    // The same rocks on a smaller picture lie closer together, and are drawn fainter for it.
    const room = Math.min(freeW / 1.55, freeH) / 620;
    const thin = (0.42 + 0.58 * wide) * clamp(room * room * (light ? 2.2 : 1), 0.2, 1.1);
    rocks.uniforms.dim.value = thin * (0.06 + 0.94 * inner);
    rocks.uniforms.zoom.value = 9 * fit;
    sol.position.copy(pivot).negate();
    if (p.far && outer > 0.01) farPoints ??= outerBelt();
    if (farPoints) {
      farPoints.visible = p.layers.rocks && outer > 0.01;
      Object.assign(farRocks.uniforms.dim, { value: Math.min(1.1, thin * 2.1) * outer });
      farRocks.uniforms.days.value = p.jd - BELT_EPOCH;
      farRocks.uniforms.px.value = ratio;
      farRocks.uniforms.zoom.value = 150 * fit;
      farRocks.uniforms.pivot.value.copy(pivot);
    }
    const turn = reach && !outside ? (((reach.turn % 360) + 360) % 360) / 30 : 0;
    const glow = (reach && !outside) || p.pick === 'ceres' ? 1 : 0;
    pickGlow += (glow - pickGlow) * (reduced ? 1 : 1 - Math.exp(-step * 5));
    sheet.uniforms.picked.value = turn;
    sheet.uniforms.glow.value = pickGlow * wide;
    sheet.uniforms.dim.value = wide * inner;
    plane.visible = wide * inner > 0.01;
    points.visible = p.layers.rocks;

    // ── Lights: as large on the screen from everywhere ──
    sun.scale.setScalar(Math.min(1.7, 0.5 + distance * 0.13));
    core.scale.setScalar(Math.max(0.12, pixel * 46));
    const lit = isFarPort(p.pick) ? farPorts[p.pick] : p.pick;
    for (const [id, lamp] of lanterns) {
      lamp.position.set(...sites.get(id)!);
      const big = id === 'jupiter' ? 30 : id === 'ceres' ? 26 : lanterns.size && id.includes('-') ? 15 : 17;
      // Far from what is looked at a light is farther off, and smaller for it.
      const off = w.copy(lamp.position).sub(pivot).sub(camera.position).length() / (distance * fit);
      lamp.scale.setScalar(pixel * big * (id === lit ? 1.25 : 1) * Math.max(1, off * 0.92));
      const shows = isFarPlace(id) ? (p.far && (!id.startsWith('post/') || p.posts.includes(id.slice(5) as SkyPart)) ? outer : 0) : id === 'jupiter' ? 1 : inner;
      lamp.material.opacity = id === p.pick && reach ? wide : id === lit ? 1 : shows;
      lamp.visible = lamp.material.opacity > 0.01;
    }
    for (const rail of rails) rail.visible = p.layers.orbits;
    for (const rail of rails) rail.material.opacity = (rail === rails[5] ? 0.2 : 0.13 * (0.2 + 0.8 * inner)) * (0.3 + 0.7 * wide);
    for (const rail of farRails) {
      rail.visible = p.far && p.layers.orbits && outer > 0.01;
      rail.material.opacity = 0.2 * outer * (0.3 + 0.7 * wide);
    }
    for (const [id, one] of fallers) {
      one.model.root.position.set(...one.at);
      one.model.set(one.at, one.going, pixel * Math.max(1, (w.set(...one.at).sub(pivot).sub(camera.position).length() / (distance * fit)) * 0.92), reduced ? 0 : clock, id === p.pick);
      one.model.root.visible = wide > 0.01;
      one.way.visible = p.layers.orbits && wide > 0.01;
      one.way.material.opacity = (id === p.pick ? 0.62 : 0.2) * wide;
    }

    // ── The two ways round ──
    const dots = light ? 240 : 360;
    write(arms, dots, (f) => onRing(f < 0.5 ? 6 + f * 2 * 171 : -6 - (f - 0.5) * 2 * 171),
      (f) => {
        const along = f < 0.5 ? f * 2 : (f - 0.5) * 2;
        return [w2.copy(f < 0.5 ? inkAhead : inkAstern).lerp(inkFar, ease(clamp((along - 0.72) / 0.28, 0, 1))), along * 3.4];
      });
    arms.line.visible = p.layers.ways && inner > 0.02;
    arms.uniforms.px.value = course.uniforms.px.value = idea.uniforms.px.value = ratio;
    arms.uniforms.flow.value = clock * 0.16;
    arms.uniforms.dim.value = (0.25 + 0.75 * wide) * inner;
    if (p.path?.length) {
      const path = p.path;
      write(course, 150, (f) => {
        const at = f * (path.length - 1), i = Math.min(path.length - 2, Math.floor(at));
        return path.length < 2 ? path[0] : between(path[i], path[i + 1], at - i);
      }, (f) => [inkShip, f * 5]);
      course.uniforms.flow.value = clock * 0.5;
    } else course.line.visible = false;
    const { route } = p;
    if (route) {
      const on = route.on, split = on ? 0.55 : 1;
      write(idea, 150, (f) => (f <= split ? between(p.ship, route.to, f / split) : between(route.to, on!, (f - split) / (1 - split))),
        (f) => [f <= split ? (route.safe ? inkIdea : inkStop) : inkBack, f * 6]);
      idea.uniforms.flow.value = clock * 0.55;
    } else idea.line.visible = false;
    ship.position.set(p.ship[0] - pivot.x, p.ship[1] - pivot.y, p.ship[2] - pivot.z);
    ship.scale.setScalar(pixel * (18 + (reduced ? 0 : 3 * Math.sin(clock * 3))));

    // ── Close by: the clusters, and the look that is being taken ──
    field.visible = !!reach && close > 0.01;
    if (field.visible) {
      const at = sites.get(p.pick)!;
      field.position.set(at[0] - pivot.x, at[1] - pivot.y, at[2] - pivot.z);
      grit.uniforms.px.value = ratio;
      grit.uniforms.time.value = clock;
      grit.uniforms.sun.value.set(-at[0], -at[1], -at[2]).normalize().applyQuaternion(w4.copy(camera.quaternion).invert());
      grit.uniforms.dim.value = close;
      haze.scale.setScalar(span * 1.9);
      disc.scale.setScalar(span * 1.06);
      buoy.scale.setScalar(pixel * 22);
      buoy.material.color.set(reach!.color);
      for (const s of swarms) {
        s.group.position.set(...s.mark.off);
        const size = span * (s.mark.state === 'chart' ? 0.13 : 0.1 + 0.07 * (1 - s.mark.sure));
        s.cloud.scale.setScalar(size);
        s.ring?.scale.setScalar(size * (2.5 + (reduced ? 0 : 0.2 * Math.sin(clock * 2.4))));
        if (s.ring) s.ring.material.opacity = 0.75 * close;
      }
      const { look } = p;
      sweep.uniforms.time.value = clock;
      sweep.uniforms.kind.value = look ? { heat: 0, radar: 1, climb: 2 }[look.kind] : -1;
      sweep.uniforms.share.value = look?.share ?? 0;
      sweep.uniforms.dim.value = close;
      // The drones go up until they look down on all of it.
      const climb = look?.kind === 'climb' ? ease(clamp(look.share * 4, 0.12, 1)) * ease(clamp((1 - look.share) * 9, 0, 1)) : 0;
      kites.forEach((kite, i) => {
        kite.visible = look?.kind === 'climb';
        const a = (TAU * i) / 3 + clock * 0.1;
        kite.position.set(Math.cos(a) * span * 0.46 * climb, Math.sin(a) * span * 0.46 * climb, span * 0.72 * climb);
        kite.scale.setScalar(pixel * 17);
      });
    }

    renderer.setClearColor(0x050507, 1);
    renderer.render(scene, camera);

    // ── Names ──
    place(rect, p, close);
    return !reduced || moving || !!flight || filling;
  };
  const w4 = new Quaternion(), w2 = new Color(), inkShip = new Color('#7ff5d2'), inkIdea = new Color('#ffd07a'), inkBack = new Color('#d5d0c6'), inkStop = new Color('#ff9274');

  /** A place on one of the circles round the buoys: towards the eye, and to the left. */
  function onScale(at: V3, share: number): V3 {
    v.set(-0.75, 0, 1).applyQuaternion(camera.quaternion).setZ(0).normalize().multiplyScalar(span * 1.06 * share);
    return [at[0] + v.x, at[1] + v.y, at[2]];
  }
  /** Put every name beside its light. One that has no room keeps its light and loses its name. */
  function place(rect: DOMRect, p: BeltPicture, close: number) {
    const taken: { x: number; y: number; w: number; h: number }[] = [];
    const near = new Map(p.clusters.map((c) => [c.id, c]));
    // A name on the Sun would read as the Sun's own.
    const sunAt = project(0, 0, 0, rect), eye = [camera.position.x + pivot.x, camera.position.y + pivot.y, camera.position.z + pivot.z], sunFar = Math.hypot(...eye);
    const behindSun = (at: V3, x: number, y: number) =>
      !!sunAt?.on && Math.hypot(x - sunAt.x, y - sunAt.y) < 26 && Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]) > sunFar;
    const rank = (id: string) => (near.has(id) ? 0.5 : id.startsWith('ring') ? 0.7 : id === 'ship' ? 1 : id === p.pick ? 0 : id === 'ceres' ? 2 : id === 'far-side' ? 3 : Number(marks.get(id)?.dataset.rank ?? 5));
    for (const id of [...marks.keys()].sort((a, b) => rank(a) - rank(b))) {
      const mark = marks.get(id)!, cluster = near.get(id);
      if (!mark.isConnected) continue;
      const ring = id.startsWith('ring') && beltReach(p.pick) && !fallers.has(p.pick) ? Number(id.slice(5)) : 0;
      const at: V3 | undefined = ring ? onScale(sites.get(p.pick)!, ring) : id === 'ship' ? p.ship : cluster ? sites.get(p.pick) && add(sites.get(p.pick)!, cluster.off) : sites.get(id);
      const spot = at && project(...at, rect);
      const shows = id === p.pick || id === 'ship' || cluster || ring || fallers.has(id) ? 1 : isFarPlace(id) ? (!id.startsWith('post/') || p.posts.includes(id.slice(5) as SkyPart) ? shine.outer : 0) : id === 'jupiter' || id === 'callisto' ? 1 : shine.inner;
      const seen = !!spot?.on && shows > 0.5 && (id === p.pick || !behindSun(at!, spot.x, spot.y)) && (!(cluster || ring) || close > 0.35) && spot.y > p.clear.top - 8 && spot.x > p.clear.left - 20 && spot.x < rect.width - p.clear.right + 4 && spot.y < rect.height - p.clear.bottom + 10;
      mark.style.visibility = seen ? 'visible' : 'hidden';
      if (!seen || mark.dataset.off === 'true' || mark.dataset.off === '') {
        if (seen) mark.style.transform = `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px)`;
        continue;
      }
      mark.style.transform = `translate(${spot.x.toFixed(1)}px,${spot.y.toFixed(1)}px)`;
      const wide = (Number(mark.dataset.long) || 9) * 7.1 + 22;
      const beside = (side: string) => ({ side, x: side === 'left' ? spot.x - 6 - wide : spot.x + 6, y: spot.y - 13, w: wide, h: 26 });
      const fits = (b: { x: number }) => b.x >= p.clear.left + 2 && b.x + wide <= rect.width - p.clear.right - 4;
      const free = (b: { x: number; y: number }) => !taken.some((o) => o.x < b.x + wide && o.x + o.w > b.x && o.y < b.y + 26 && o.y + o.h > b.y);
      // It stays on the side it is on for as long as there is room, then tries the other.
      const held = beside(mark.dataset.side ?? 'right'), other = beside(held.side === 'left' ? 'right' : 'left');
      const box = [held, other].find((b) => fits(b) && free(b)) ?? [beside('right'), beside('left')].find(fits) ?? beside('right'), hit = !free(box);
      mark.dataset.side = box.side;
      mark.dataset.bare = hit ? 'true' : 'false';
      // Of two lights on top of each other, a tap is for the one that has its name.
      mark.style.zIndex = hit ? '' : '1';
      taken.push(hit ? { x: spot.x - 7, y: spot.y - 7, w: 14, h: 14 } : box);
    }
  }
  const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

  return {
    render,
    level: () => level,
    zoom: (factor) => { input.zoomBy(factor); },
    km: () => seenKm(input.distance),
    reachKm: () => [seenKm(input.minDistance), seenKm(input.maxDistance)],
    seek(km) {
      input.setDistance(clamp(standFor(km), input.minDistance, input.maxDistance));
      wake();
    },
    above: () => above,
    lie(on) {
      above = on;
      const p = read();
      if (p) input.turnTo(input.azimuth, aim(p).polar);
    },
    under(x, y) {
      if (input.distance < 0.5 || shine.inner < 0.6) return;
      const rect = el.getBoundingClientRect();
      v.set(((x - rect.left) / rect.width) * 2 - 1, 1 - ((y - rect.top) / rect.height) * 2, 0.5).unproject(camera).sub(camera.position);
      const far = -(camera.position.z + pivot.z) / v.z;
      if (!(far > 0)) return;
      const px = camera.position.x + v.x * far + pivot.x, py = camera.position.y + v.y * far + pivot.y, r = Math.hypot(px, py);
      if (r < 1.95 || r > 3.65) return;
      const turn = (((Math.atan2(py, px) - shared.home.value) / TAU) * 12 + 24) % 12;
      return ringOrder[Math.round(turn) % 12];
    },
    dispose() {
      input.dispose();
      resize.disconnect();
      seed([]);
      for (const id of Array.from(fallers.keys())) drop(id);
      scene.traverse((o) => {
        if (o instanceof Sprite) return o.material.dispose();
        if (o instanceof Mesh || o instanceof Points || o instanceof LineLoop) {
          o.geometry.dispose();
          for (const m of [o.material].flat()) (m as MeshBasicMaterial).dispose();
        }
      });
      for (const map of [dot, ring, corona]) map.dispose();
      sky.dispose();
    },
  };
}
