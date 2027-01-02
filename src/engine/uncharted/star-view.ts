import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, LineSegments, Matrix3, Mesh, NormalBlending, Points, Scene, ShaderMaterial,
  SphereGeometry, Vector2, Vector3,
} from 'three';
import { bend, FAR_AU, kneeAt, rulerAt, SOL_AU } from '~/lib/uncharted/star-scale';
import { bubbleAu, bubbleNose, farAt, farBodies, farPath, farProbes, probeAt } from '~/lib/uncharted/star-places';
import { nearStars, type NearStar } from '~/lib/uncharted/star-data';
import { spinAxis } from '~/lib/astro/frames';
import { AU_KM, LY_AU } from '~/lib/astro/constants';
import type { Vec3 } from '~/lib/astro/kepler';
import { INK_GONE, type Beyond, type BeyondPose } from '../beyond';
import { handheld } from '../turns';
import { starFaces } from './star-faces';

// Everything past the last planet, drawn on the solar chart's own camera: the
// far worlds on their orbits, the Kuiper belt, the bubble that the wind of the
// Sun blows, the comets and the probes, the Oort cloud, and the stars. One
// vertex program folds every distance the way `star-scale.ts` says, so the
// graphics card does the work and a turn of the wheel costs nothing but
// a few numbers.

const TAU = Math.PI * 2;
const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ease = (x: number) => x * x * (3 - 2 * x);
/** From 0 to 1 while the chart opens from one range to the other. */
const open = (reach: number, from: number, to: number) => ease(clamp(Math.log(reach / from) / Math.log(to / from)));

/** One thing with a name on the picture. */
export interface FarMark {
  id: string;
  /** From the Sun, in AU. */
  at: Vec3;
  /** It is named while the chart sees as far as this, from and to, in AU. */
  from: number;
  to: number;
  /** Who keeps her name when two would lie on each other. The higher one. */
  rank: number;
  /** How far the name stands from the middle of it, in pixels. */
  gap: number;
}
export interface FarPicture {
  /** The places that change as the game goes on, by their id: the ship, the company, a probe of our own. */
  own: readonly (FarMark & { ink: string; size: number; to_?: Vec3 })[];
  /** The ships of the company, each where it is. */
  fleet: readonly Vec3[];
  /** What is open on the card, and the star the work is about. */
  picked?: string;
  target?: string;
  /** The part of the screen that nothing covers, in pixels from each side. */
  clear: { top: number; right: number; bottom: number; left: number };
  /** Whether the orbits are drawn, and the ways of what is under way. */
  layers: { orbits: boolean; ways: boolean };
  /** How far the picture steps aside for an open card, in pixels. */
  aside: readonly [number, number];
}

const fold = `
  uniform mat3 turn; uniform vec3 home; uniform vec2 scale,centre; uniform float knee,span,lens;
  vec3 fold(vec3 p){ float r=length(p); return r<=knee?p:p*(knee*(1.+log(r/knee))/r); }
  vec4 seen(vec3 p){ vec3 q=turn*(fold(p)/span)-home; float w=max(.05,1.-lens*q.z); return vec4(q.xy*scale+centre*w,0.,w); }`;
// three only reads an include that has a line to itself.
const finish = '\n#include <colorspace_fragment>\n';

export interface StarStage extends Beyond {
  /** Names to lay out, by the id of their mark. */
  marks: Map<string, HTMLElement>;
  /** The elements that carry the distance on each ring. */
  rings: HTMLElement[];
  /** The window in the card where the thing itself is shown. */
  face?: { el: HTMLElement; id: string };
  /** What is under a place on the canvas. */
  under(x: number, y: number): string | undefined;
  dispose(): void;
}

export function starView(read: () => FarPicture, tell: (reach: number | undefined) => void): StarStage {
  const light = handheld(), scene = new Scene();
  let seed = 90_210;
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const gauss = () => (random() + random() + random() + random() - 2) * 1.0;
  const shared = {
    turn: { value: new Matrix3() }, home: { value: new Vector3() }, scale: { value: new Vector2() }, centre: { value: new Vector2() },
    knee: { value: 1 }, span: { value: 1 }, lens: { value: 0 }, px: { value: 1 }, time: { value: 0 }, mix_: { value: 0 }, reach: { value: 1 },
  };
  const own: { dispose(): void }[] = [];
  function material(vertexShader: string, fragmentShader: string, uniforms: Record<string, { value: unknown }> = {}, solid = false) {
    const m = new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, side: DoubleSide, blending: solid ? NormalBlending : AdditiveBlending,
      uniforms: { ...shared, ...uniforms }, vertexShader: fold + vertexShader, fragmentShader,
    });
    own.push(m);
    return m;
  }
  function shape(attributes: Record<string, [Float32Array, number]>) {
    const g = new BufferGeometry();
    for (const [name, [data, size]] of Object.entries(attributes)) g.setAttribute(name, new BufferAttribute(data, size));
    own.push(g);
    return g;
  }
  function add<T extends Points | LineSegments | Mesh>(part: T, order: number) {
    part.frustumCulled = false;
    part.renderOrder = order;
    scene.add(part);
    return part;
  }

  // ── Round distances on the plane of the planets ──
  const RINGS = 6, STEPS = 144;
  const ringAt = new Float32Array(RINGS * STEPS * 2 * 3);
  for (let r = 0, n = 0; r < RINGS; r++)
    for (let i = 0; i < STEPS; i++)
      for (const k of [i, i + 1]) ringAt.set([(k / STEPS) * TAU, r, (k / STEPS) * STEPS], n++ * 3);
  const ringRadii = { value: new Float32Array(RINGS) }, ringInk = { value: new Float32Array(RINGS) };
  add(new LineSegments(shape({ position: [ringAt, 3] }), material(`
    uniform float ringRadii[${RINGS}]; uniform float ringInk[${RINGS}]; varying float a;
    void main(){ int i=int(position.y+.5); float r=ringRadii[i]; a=ringInk[i];
      gl_Position=r<=0.?vec4(2.,2.,2.,1.):seen(vec3(cos(position.x),sin(position.x),0.)*r); }`,
  `varying float a; void main(){ gl_FragColor=vec4(.45,.62,.86,a); ${finish} }`, { ringRadii, ringInk })), 1);

  // ── Dust that has an orbit: the asteroids, the Kuiper belt, the Oort cloud ──
  const grains: number[] = [], grit: number[] = [];
  function grain(r: number, incl: number, tone: number, size: number) {
    const a = random() * TAU, z = incl * Math.sin(random() * TAU);
    grains.push(r * Math.cos(a) * Math.cos(z), r * Math.sin(a) * Math.cos(z), r * Math.sin(z));
    grit.push(tone, size, random());
  }
  const many = light ? 0.45 : 1;
  for (let i = 0; i < 700 * many; i++) grain(2.15 + 1.1 * random(), 0.09, 0, 0.9 + random() * 0.5);
  for (let i = 0; i < 3600 * many; i++) {
    // The cold heart of the belt, the Plutinos that keep time with Neptune, and those it threw outwards.
    const kind = random();
    if (kind < 0.55) grain(44.4 + gauss() * 2.4, random() < 0.55 ? 0.035 : 0.2, 1, 0.8 + random() ** 4 * 1.9);
    else if (kind < 0.73) grain(39.4 * (1 + gauss() * 0.2), 0.16, 1, 0.8 + random() ** 4 * 1.6);
    else grain(36 + 74 * random() ** 2.1, 0.27, 2, 0.8 + random() * 0.6);
  }
  const dusty = grains.length / 3;
  for (let i = 0; i < 8200 * many; i++) {
    const inner = random() < 0.3, r = inner ? 2400 * 12 ** random() : 24_000 + 80_000 * random() ** 0.62;
    const z = inner ? gauss() * 0.42 : random() * 2 - 1, a = random() * TAU, flat = Math.sqrt(1 - Math.min(1, z * z));
    grains.push(r * flat * Math.cos(a), r * flat * Math.sin(a), r * z);
    grit.push(inner ? 3 : 4, 0.8 + random() ** 5 * 1.9, random());
  }
  const dustInk = { value: [0, 0, 0, 0, 0] }, dustTone = { value: ['#c9bda2', '#a9c0d8', '#d09c86', '#9fd6e8', '#b7c9ff'].map((c) => new Color(c)) };
  const dust = add(new Points(shape({ position: [new Float32Array(grains), 3], grit: [new Float32Array(grit), 3] }), material(`
    attribute vec3 grit; uniform float dustInk[5]; uniform vec3 dustTone[5]; uniform float px,time; varying vec4 c;
    void main(){ int k=int(grit.x+.5); float a=dustInk[k]; c=vec4(dustTone[k],a*(.35+.65*fract(grit.z*7.3))*(.82+.18*sin(time*.6+grit.z*60.)));
      gl_PointSize=px*grit.y*1.55; gl_Position=a<.01?vec4(2.,2.,2.,1.):seen(position); }`,
  `varying vec4 c; void main(){ gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.2,length(gl_PointCoord-.5)*2.)); ${finish} }`, { dustInk, dustTone })), 2);

  // ── The wind of the Sun, and the bubble it blows ──
  const ball = new SphereGeometry(1, light ? 48 : 72, light ? 32 : 48), skin = ball.getAttribute('position') as BufferAttribute, v = new Vector3();
  for (let i = 0; i < skin.count; i++) {
    v.fromBufferAttribute(skin, i).normalize();
    v.multiplyScalar(bubbleAu([v.x, v.y, v.z]));
    skin.setXYZ(i, v.x, v.y, v.z);
  }
  ball.computeVertexNormals();
  own.push(ball);
  const bubbleInk = { value: 0 };
  const bubble = (size: number, tone: string, power: number) => add(new Mesh(ball, material(`
    uniform float size; varying vec3 n,p; void main(){ n=turn*normal; p=position; gl_Position=seen(position*size); }`,
  `varying vec3 n,p; uniform vec3 tone,nose; uniform float power,bubbleInk,time;
    void main(){
      float rim=pow(1.-abs(normalize(n).z),power), front=.55+.45*dot(normalize(p),nose);
      float stir=.86+.14*sin(p.x*.09+p.y*.13+time*.5)*sin(p.z*.11-time*.37);
      gl_FragColor=vec4(tone,(rim*.44+.012)*bubbleInk*(.35+.65*front)*stir); ${finish}
    }`, { size: { value: size }, tone: { value: new Color(tone) }, power: { value: power }, bubbleInk, nose: { value: new Vector3(...bubbleNose) } })), 3);
  bubble(1, '#7fa2ff', 3.1);
  bubble(0.74, '#ffb27a', 4.6).material.uniforms.bubbleInk = { value: 0 };
  const shock = scene.children.at(-1) as Mesh<SphereGeometry, ShaderMaterial>;
  const gusts = Math.round(900 * many), gust = new Float32Array(gusts * 4), ways = new Float32Array(gusts * 3);
  for (let i = 0; i < gusts; i++) {
    const z = random() * 2 - 1, a = random() * TAU, flat = Math.sqrt(1 - z * z), way: Vec3 = [flat * Math.cos(a), flat * Math.sin(a), z];
    ways.set(way, i * 3);
    gust.set([bubbleAu(way), random(), 0.7 + random() * 0.6, random()], i * 4);
  }
  const wind = add(new Points(shape({ position: [ways, 3], gust: [gust, 4] }), material(`
    attribute vec4 gust; uniform float px,time,bubbleInk; varying vec4 c;
    void main(){
      float f=fract(gust.y+time*.028*gust.z), r=f<.8?f*.925:.74+(f-.8)*1.25;
      c=vec4(mix(vec3(1.,.82,.55),vec3(.6,.7,1.),smoothstep(.55,.95,r)),bubbleInk*.5*smoothstep(0.,.14,f)*smoothstep(1.,.86,f));
      gl_PointSize=px*(1.1+gust.w*.9); gl_Position=c.a<.01?vec4(2.,2.,2.,1.):seen(position*gust.x*r);
    }`, `varying vec4 c; void main(){ gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.2,length(gl_PointCoord-.5)*2.)); ${finish} }`, { bubbleInk })), 4);

  // ── The ways round, and the ways out ──
  const TRACK = light ? 150 : 260;
  const turning = farBodies, lines = new Float32Array((turning.length * (TRACK - 1) + farProbes.length * 12) * 2 * 3), lineInk = new Float32Array((lines.length / 3) * 4);
  let laid = NaN;
  const trackGeometry = shape({ position: [lines, 3], ink: [lineInk, 4] });
  function lay(jd: number) {
    if (Math.abs(jd - laid) < 4) return;
    laid = jd;
    let n = 0;
    const tone = new Color();
    const put = (a: ArrayLike<number>, i: number, f: number, g: number) => {
      lines.set([a[i], a[i + 1], a[i + 2]], n * 3);
      // Bright behind the world itself, and nearly gone where it will be next.
      lineInk.set([tone.r, tone.g, tone.b, (0.09 + 0.55 * (1 - f) ** 2.2) * g], n++ * 4);
    };
    for (const body of turning) {
      const path = farPath(body, jd, TRACK), g = body.kind === 'planet' ? 0.95 : body.kind === 'inner' ? 0.6 : body.kind === 'comet' ? 0.62 : 0.55;
      tone.set(body.ink);
      for (let i = 0; i < TRACK - 1; i++) {
        put(path, i * 3, i / (TRACK - 1), g);
        put(path, (i + 1) * 3, (i + 1) / (TRACK - 1), g);
      }
    }
    tone.set('#8fffd8');
    for (const probe of farProbes) {
      const end = probeAt(probe, jd), far = Math.hypot(...end);
      for (let i = 0; i < 12; i++) for (const k of [i, i + 0.62]) {
        const r = far + (probe.from - far) * (k / 12);
        put([probe.way[0] * r, probe.way[1] * r, probe.way[2] * r], 0, k / 12, 0.7);
      }
    }
    for (const name of ['position', 'ink']) trackGeometry.getAttribute(name).needsUpdate = true;
  }
  const trackInk = { value: 0 };
  const tracks = add(new LineSegments(trackGeometry, material(
    'attribute vec4 ink; varying vec4 c; uniform float trackInk; void main(){ c=vec4(ink.rgb,ink.a*trackInk); gl_Position=seen(position); }',
    `varying vec4 c; void main(){ gl_FragColor=c; ${finish} }`, { trackInk })), 5);

  // ── The worlds: small globes with their day side towards the Sun ──
  const globes = farBodies.length, globeAt = new Float32Array(globes * 3), globeInk = new Float32Array(globes * 3), globeSize = new Float32Array(globes), globeRing = new Float32Array(globes * 4);
  farBodies.forEach((b, i) => {
    new Color(b.ink).toArray(globeInk, i * 3);
    const { rings, poleRaDec, rotationHours, radiusKm } = b.body;
    if (rings) globeRing.set([...spinAxis(poleRaDec, rotationHours), rings.outerKm / radiusKm], i * 4);
  });
  const globeGeometry = shape({ position: [globeAt, 3], tone: [globeInk, 3], size: [globeSize, 1], ring: [globeRing, 4] });
  const globeMix = { value: 0 };
  const worlds = add(new Points(globeGeometry, material(`
    attribute vec3 tone; attribute float size; attribute vec4 ring; uniform float px; varying vec3 c,sun,pole; varying float wide,small;
    void main(){ c=tone; sun=turn*normalize(-position); pole=turn*ring.xyz; wide=max(1.25,ring.w*1.04); small=smoothstep(2.6,1.2,size);
      gl_PointSize=px*size*2.*wide; gl_Position=size<.2?vec4(2.,2.,2.,1.):seen(position); }`,
  `varying vec3 c,sun,pole; varying float wide,small; uniform float globeMix;
    void main(){
      vec2 q=vec2(gl_PointCoord.x,1.-gl_PointCoord.y)*2.-1.; q*=wide; float d=length(q);
      vec4 o=vec4(0.);
      float edge=max(.04,fwidth(d));
      if(d<1.+edge){ vec3 n=vec3(q,sqrt(max(0.,1.-d*d)));
        float lit=.1+1.1*smoothstep(-.12,.95,dot(n,sun)); lit=mix(lit,1.,small);
        o=vec4(c*lit+vec3(.5,.65,1.)*pow(d,6.)*.1*lit,1.-smoothstep(1.-edge,1.+edge,d)); }
      if(wide>1.3&&abs(pole.z)>.02){ float z=-(pole.x*q.x+pole.y*q.y)/pole.z, r=length(vec3(q,z)), top=wide/1.04;
        if((z>0.||d>1.)&&r>1.26&&r<top){ float a=(.5+.4*smoothstep(1.5,1.7,r))*(1.-.8*smoothstep(.05,.0,abs(r-2.02)))*smoothstep(1.24,1.34,r)*smoothstep(top,top-.1,r);
          o=vec4(mix(o.rgb,c*.95,a),max(o.a,a*.9)); } }
      if(o.a<.01) discard;
      gl_FragColor=vec4(o.rgb,o.a*globeMix); ${finish}
    }`, { globeMix }, true)), 8);

  // ── The stars, the Sun among them, and our own lights ──
  const suns: { star?: NearStar; at: Vec3; color: string; power: number; shift?: [number, number] }[] = [{ at: [0, 0, 0], color: '#fff1d6', power: 4.83 }];
  for (const star of nearStars) {
    suns.push({ star, at: star.at, color: star.color, power: star.mag ?? 17.5 });
    star.mates.forEach((mate, i) => suns.push({
      star, at: star.at, color: mate.tempK > 9000 ? '#dce8ff' : mate.tempK > 5000 ? '#ffe9cf' : '#ffc08a', power: mate.radius < 0.05 || mate.tempK < 2000 ? 15.5 : mate.tempK > 4500 ? 6 : 12,
      shift: i ? [-7, 5] : [8, -6],
    }));
  }
  const LIGHTS = suns.length + 90, starAt = new Float32Array(LIGHTS * 3), starInk = new Float32Array(LIGHTS * 4), starShift = new Float32Array(LIGHTS * 3);
  const tint = new Color();
  suns.forEach((sun, i) => {
    tint.set(sun.color);
    // The colours of stars are pale. A little stronger, and one can tell them apart on a screen.
    const mean = (tint.r + tint.g + tint.b) / 3, far = i ? 1.7 : 1.1;
    starAt.set(sun.at, i * 3);
    starInk.set([clamp(mean + (tint.r - mean) * far), clamp(mean + (tint.g - mean) * far), clamp(mean + (tint.b - mean) * far), i ? 2.1 + 8.4 * clamp((17.5 - sun.power) / 15.7) ** 1.7 : 8], i * 4);
    starShift.set([...(sun.shift ?? [0, 0]), i ? 1 : 0], i * 3);
  });
  const starGeometry = shape({ position: [starAt, 3], ink: [starInk, 4], shift: [starShift, 3] });
  const starMix = { value: 0 };
  const lights = add(new Points(starGeometry, material(`
    attribute vec4 ink; attribute vec3 shift; uniform float px,starMix,mix_,time,reach; uniform vec2 view_; varying vec4 c; varying float own_;
    void main(){
      vec4 p=seen(position); float a=shift.z<.5?mix_:shift.z<1.5?starMix*smoothstep(2.5,1.5,length(position)/reach):mix_; own_=step(1.5,shift.z);
      float near=clamp(1./p.w,.6,1.9);
      c=vec4(ink.rgb,a*(own_>.5?1.:mix(.55,1.,clamp(near-.4,0.,1.))));
      p.xy+=shift.xy*2./view_*p.w; gl_PointSize=px*ink.w*(own_>.5?2.4:5.6)*mix(1.,near,step(.5,shift.z)); gl_Position=a<.01||ink.w<=0.?vec4(2.,2.,2.,1.):p;
    }`, `varying vec4 c; varying float own_;
    void main(){
      vec2 q=gl_PointCoord-.5; float d=length(q)*2.; if(d>1.) discard;
      float core=smoothstep(.2,.1,d), halo=pow(1.-d,3.4)*.62, ray=(1.-own_)*.24*pow(1.-d,2.)*(smoothstep(.035,.0,abs(q.x))+smoothstep(.035,.0,abs(q.y)));
      gl_FragColor=vec4(mix(c.rgb,vec3(1.),core*.72),c.a*min(1.,core+halo+ray)); ${finish}
    }`, { starMix, view_: { value: new Vector2(1, 1) } })), 9);
  // A stalk from each star down to the plane of the planets says how far above or below it stands.
  const stalks = new Float32Array(nearStars.length * 4 * 3), stalkInk = new Float32Array(nearStars.length * 4), stalkFar = new Float32Array(nearStars.length * 4);
  nearStars.forEach((star, i) => {
    const [x, y, z] = star.at, foot = LY_AU * 0.16;
    stalks.set([x, y, z, x, y, 0, x - foot, y, 0, x + foot, y, 0], i * 12);
    stalkInk.set([0.06, 0.34, 0.34, 0.34], i * 4);
    stalkFar.fill(star.ly * LY_AU, i * 4, i * 4 + 4);
  });
  const stalkGeometry = shape({ position: [stalks, 3], ink: [stalkInk, 1], far: [stalkFar, 1] });
  add(new LineSegments(stalkGeometry, material(
    'attribute float ink; attribute float far; uniform float starMix,reach; varying float a; void main(){ a=ink*starMix*smoothstep(1.5,1.05,far/reach); gl_Position=a<.005?vec4(2.,2.,2.,1.):seen(position); }',
    `varying float a; void main(){ gl_FragColor=vec4(.48,.66,.95,a); ${finish} }`, { starMix })), 6);
  // The line from the Sun to the star that the work is about, with the light of a word running along it.
  const WAY = 64, wayAt = new Float32Array(WAY * 2 * 3), wayInk = { value: 0 };
  for (let i = 0; i < WAY; i++) for (const k of [0, 1]) wayAt.set([(i + k * 0.55) / WAY, 0, 0], (i * 2 + k) * 3);
  const wayTo = { value: new Vector3() };
  const way = add(new LineSegments(shape({ position: [wayAt, 3] }), material(
    'uniform vec3 wayTo; uniform float time; varying float a; void main(){ a=.34+.66*pow(fract(position.x-time*.09),8.); gl_Position=seen(wayTo*position.x); }',
    `varying float a; uniform float wayInk; void main(){ gl_FragColor=vec4(1.,.82,.5,a*wayInk); ${finish} }`, { wayTo, wayInk })), 7);

  // ── Names ──
  const marks = new Map<string, HTMLElement>(), rings: HTMLElement[] = [], sizes = new Map<HTMLElement, [number, number]>();
  const standing: FarMark[] = [
    { id: 'sun', at: [0, 0, 0], from: 700, to: Infinity, rank: 60, gap: 10 },
    ...nearStars.map((star): FarMark => ({
      id: star.id, at: star.at, from: Math.max(1.2, star.ly * 0.52) * LY_AU, to: Infinity, gap: 9,
      rank: (star.planets.length ? 24 : 10) + (star.note ? 9 : 0) + clamp((16 - (star.mag ?? 18)) / 14) * 9 + clamp((12 - star.ly) / 8) * 7,
    })),
    ...farProbes.map((p): FarMark => ({ id: p.id, at: [0, 0, 0], from: 62, to: 1400, rank: p.id === 'voyager-1' ? 55 : p.heard ? 40 : 26, gap: 7 })),
    ...farBodies.filter((b) => b.kind !== 'inner').map((b): FarMark => ({
      id: b.id, at: [0, 0, 0], from: 40, to: b.kind === 'planet' ? 520 : b.kind === 'comet' ? 4200 : 420,
      rank: b.kind === 'planet' ? 46 : b.id === 'pluto' || b.id === 'halley' ? 34 : b.kind === 'comet' ? 24 : 28, gap: 9,
    })),
    // Each of these names a whole region: it lies where the region is seen best.
    { id: 'kuiper', at: [0, 0, 0], from: 50, to: 420, rank: 42, gap: 0 },
    { id: 'bubble', at: [0, 0, 0], from: 84, to: 1500, rank: 50, gap: 0 },
    { id: 'oort', at: [0, 0, 0], from: 3200, to: 6 * LY_AU, rank: 52, gap: 0 },
  ];
  const region: Record<string, [number, number]> = { kuiper: [47, 2.35], bubble: [122, 0.6], oort: [72_000, 2.2] };
  const spots = new Map<string, { x: number; y: number; on: boolean }>();

  let clock = 0, showing = false, told = 0, toldAt = 0, px = 1;
  const q = new Vector3(), home = new Vector3(), faces = starFaces(), aside: [number, number] = [0, 0];
  /** Where a place is on the canvas, and how much nearer than the middle. */
  let place: (at: Vec3) => { x: number; y: number; w: number } = () => ({ x: 0, y: 0, w: 1 });

  function aim(pose: BeyondPose) {
    const { reach, angle, polar, radius, width, height } = pose;
    const knee = kneeAt(reach), span = bend(reach, knee), c = Math.cos(angle), s = Math.sin(angle), t = Math.cos(polar), k = Math.sin(polar);
    shared.turn.value.set(c, s, 0, -s * t, c * t, k, s * k, -c * k, t);
    shared.knee.value = knee;
    shared.span.value = span;
    shared.reach.value = reach;
    // Flat like the chart at first, and with a lens once there is depth to see.
    shared.lens.value = 0.34 * open(reach, 180, 60_000);
    shared.scale.value.set((2 * radius) / width, (2 * radius) / height);
    shared.centre.value.set((2 * pose.x) / width - 1, 1 - (2 * pose.y) / height);
    (lights.material as ShaderMaterial).uniforms.view_.value.set(width, height);
    const folded = (at: Vec3, out: Vector3) => {
      const r = Math.hypot(...at);
      return out.set(...at).multiplyScalar((r > knee ? bend(r, knee) / r : 1) / span).applyMatrix3(shared.turn.value);
    };
    home.copy(folded(pose.ship, q));
    shared.home.value.copy(home);
    place = (at) => {
      folded(at, q).sub(home);
      const w = Math.max(0.05, 1 - shared.lens.value * q.z);
      return { x: pose.x + (q.x * radius) / w, y: pose.y - (q.y * radius) / w, w };
    };
  }

  function measure(el: HTMLElement): [number, number] {
    let size = sizes.get(el);
    if (!size || size[0] === 0) sizes.set(el, (size = [el.offsetWidth, el.offsetHeight]));
    return size;
  }
  /** Lay the names out, the weightiest first. One that had its place keeps it unless a weightier one needs it. */
  function letter(pose: BeyondPose, picture: FarPicture) {
    const { reach, width, height } = pose, { clear } = picture;
    const boxes: [number, number, number, number][] = [], angle = pose.angle;
    const plain = ease(clamp((pose.mix - INK_GONE) / (1 - INK_GONE)));
    // The far ring is named at its lower right, and the inner ones along the same bearing.
    const scale = rulerAt(reach);
    for (let i = 0; i < RINGS; i++) {
      const ring = scale[scale.length - 1 - i], el = rings[i];
      ringRadii.value[i] = ring?.au ?? 0;
      ringInk.value[i] = ring ? 0.2 * plain * (1 - 0.4 * i / RINGS) * (ring.share > 0.94 ? (1 - ring.share) / 0.06 : 1) : 0;
      if (!el) continue;
      if (!ring || ring.share > 0.985) { el.hidden = true; continue; }
      const turn = angle - 0.62, at = place([Math.cos(turn) * ring.au, Math.sin(turn) * ring.au, 0]);
      const free = at.x > clear.left + 24 && at.x < width - clear.right - 50 && at.y > clear.top + 10 && at.y < height - clear.bottom - 10;
      if (el.textContent !== ring.say) { el.hidden = false; el.textContent = ring.say; sizes.delete(el); }
      const [w, h] = measure(el), box: [number, number, number, number] = [at.x - w / 2 - 4, at.y - h / 2 - 1, at.x + w / 2 + 4, at.y + h / 2 + 1];
      const clash = boxes.some(([a, b, c, d]) => box[0] < c && box[2] > a && box[1] < d && box[3] > b);
      el.hidden = !free || clash;
      if (!free || clash) continue;
      el.style.opacity = String(0.75 * plain);
      el.style.transform = `translate(${at.x.toFixed(1)}px,${at.y.toFixed(1)}px) translate(-50%,-50%)`;
      boxes.push(box);
    }
    const all: FarMark[] = [...picture.own, ...standing];
    const weight = (m: FarMark) => m.rank + (spots.get(m.id)?.on ? 7 : 0) + (m.id === picture.picked ? 200 : 0) + (m.id === picture.target ? 120 : 0);
    const live: { mark: FarMark; x: number; y: number; w: number }[] = [];
    for (const mark of all) {
      const el = marks.get(mark.id);
      if (!el) continue;
      let at: { x: number; y: number; w: number } | undefined;
      if (pose.mix > INK_GONE && reach >= mark.from && reach <= mark.to || (mark.id === picture.picked && reach > 40)) {
        const spot = region[mark.id], turn = spot && angle - spot[1];
        at = place(spot ? [Math.cos(turn!) * spot[0], Math.sin(turn!) * spot[0], 0] : mark.at);
        if (at.x < 4 || at.x > width - 4 || at.y < 4 || at.y > height - 4) at = undefined;
      }
      if (at) live.push({ mark, ...at });
      else if (spots.get(mark.id)) {
        spots.delete(mark.id);
        el.dataset.on = 'no';
      }
    }
    live.sort((a, b) => weight(b.mark) - weight(a.mark));
    // The points themselves are in the way of names too, but only the large ones.
    for (const { mark, x, y } of live) if (mark.rank > 40 && mark.gap) boxes.push([x - 5, y - 5, x + 5, y + 5]);
    const most = Math.min(light ? 16 : 34, Math.round((width * height) / 17_000));
    let count = 0;
    for (const { mark, x, y, w } of live) {
      const el = marks.get(mark.id)!, [wide, tall] = measure(el), gap = mark.gap / Math.min(1.6, Math.max(0.7, w));
      let spot: [number, number] | undefined, side = '';
      const picked = mark.id === picture.picked;
      if (count < most || picked) for (const name of mark.gap ? picked ? ['r', 'l', 'b', 't', '!'] : ['r', 'l', 'b', 't'] : ['m']) {
        const left = name === 'r' || name === '!' ? x + gap : name === 'l' ? x - gap - wide : x - wide / 2;
        const top = name === 'b' ? y + gap : name === 't' ? y - gap - tall : y - tall / 2;
        if (left < clear.left + 4 || left + wide > width - clear.right - 4 || top < clear.top + 2 || top + tall > height - clear.bottom - 2) continue;
        if (name !== '!' && boxes.some(([a, b, c, d]) => left < c && left + wide > a && top < d && top + tall > b) &&
          // Its own point does not count.
          boxes.some(([a, b, c, d]) => left < c && left + wide > a && top < d && top + tall > b && !(a === x - 5 && b === y - 5))) continue;
        spot = [left, top];
        side = name;
        break;
      }
      spots.set(mark.id, { x, y, on: !!spot });
      if (!spot) { el.dataset.on = 'no'; continue; }
      count++;
      boxes.push([spot[0] - 3, spot[1] - 1, spot[0] + wide + 3, spot[1] + tall + 1]);
      if (el.dataset.on !== 'yes') el.dataset.on = 'yes';
      if (el.dataset.side !== side) el.dataset.side = side;
      el.style.transform = `translate(${spot[0].toFixed(1)}px,${spot[1].toFixed(1)}px)`;
    }
  }

  function draw(chart: BeyondPose): boolean {
    const picture = read(), step = chart.still || !showing ? 1 : 1 - Math.exp(-chart.dt * 7);
    // The chart stays where it is. Only once the far picture is alone may it step aside.
    const free = open(chart.reach, 84, 130);
    for (const i of [0, 1] as const) aside[i] += (picture.aside[i] - aside[i]) * step;
    const pose = { ...chart, x: chart.x + aside[0] * free, y: chart.y + aside[1] * free };
    const { reach, renderer, mix } = pose;
    showing = true;
    if (!pose.still) clock += pose.dt;
    px = renderer.getPixelRatio();
    shared.px.value = px;
    shared.time.value = clock;
    shared.mix_.value = mix;
    aim(pose);
    lay(pose.jd);
    const near = 1 - open(reach, 900, 9000);
    const into = ease(clamp(mix * 1.7));
    dustInk.value[0] = 0.5 * into * (1 - open(reach, 90, 500));
    dustInk.value[1] = 0.62 * into * (1 - open(reach, 500, 5000));
    dustInk.value[2] = 0.5 * into * (1 - open(reach, 700, 7000));
    dustInk.value[3] = 0.62 * open(reach, 500, 9000) * (1 - 0.72 * open(reach, 30_000, 2 * LY_AU)) * (1 - 0.6 * open(reach, LY_AU * 2, 9 * LY_AU));
    dustInk.value[4] = 0.8 * open(reach, 2500, 40_000) * (1 - 0.62 * open(reach, LY_AU * 1.5, 9 * LY_AU));
    dust.visible = true;
    // Only the grains that can be seen are sent: the near ones stand first in the list, and the cloud after them.
    const first = dustInk.value[1] + dustInk.value[2] + dustInk.value[0] > 0.01 ? 0 : dusty, last = dustInk.value[3] + dustInk.value[4] > 0.01 ? grains.length / 3 : dusty;
    dust.geometry.setDrawRange(first, Math.max(0, last - first));
    bubbleInk.value = open(reach, 52, 120) * (1 - open(reach, 1400, 9000));
    shock.material.uniforms.bubbleInk.value = bubbleInk.value * 0.5;
    for (const part of scene.children) if ((part as Mesh).geometry === ball) part.visible = bubbleInk.value > 0.01;
    wind.visible = bubbleInk.value > 0.01;
    trackInk.value = into * (1 - 0.92 * open(reach, 2600, 30_000)) * (reach > 60_000 ? 0 : 1);
    tracks.visible = picture.layers.orbits && trackInk.value > 0.01;
    globeMix.value = ease(clamp(mix * 2)) * near;
    worlds.visible = globeMix.value > 0.01;
    const shrink = (SOL_AU / Math.max(SOL_AU, reach)) ** 0.3;
    farBodies.forEach((body, i) => {
      const at = farAt(body, pose.jd), chart = pose.worlds.get(body.id);
      globeAt.set(at, i * 3);
      const size = chart ?? (body.kind === 'planet' ? 7 : body.kind === 'inner' ? 4 : body.kind === 'dwarf' ? 3.1 : 2.6);
      globeSize[i] = Math.max(body.kind === 'inner' ? 0.9 : 1.5, size * (chart || body.kind === 'planet' ? shrink : Math.sqrt(shrink)));
      const mark = named.get(body.id);
      if (mark) mark.at = at;
    });
    globeGeometry.getAttribute('position').needsUpdate = globeGeometry.getAttribute('size').needsUpdate = true;
    for (const probe of farProbes) named.get(probe.id)!.at = probeAt(probe, pose.jd);
    // The stars come in from the edge, where they stand long before they are in sight.
    starMix.value = open(reach, 0.9 * LY_AU, 3.4 * LY_AU);
    starInk[3] = mixOf((pose.sun * 2) / 5.6, 7.4, open(reach, SOL_AU, 900));
    let n = suns.length;
    const light_ = (at: Vec3, ink: string, size: number) => {
      if (n >= LIGHTS) return;
      tint.set(ink);
      starAt.set(at, n * 3);
      starInk.set([tint.r, tint.g, tint.b, size], n * 4);
      starShift.set([0, 0, 2], n++ * 3);
    };
    const company = near > 0.02;
    for (const mark of picture.own) light_(mark.at, mark.ink, mark.size);
    for (const probe of farProbes) if (reach < 3000) light_(named.get(probe.id)!.at, probe.heard ? '#8fffd8' : '#7fa9b8', probe.heard ? 3.6 : 2.8);
    if (company) for (const at of picture.fleet) light_(at, '#ffcf7a', 2.6);
    starGeometry.setDrawRange(0, n);
    for (const name of ['position', 'ink', 'shift']) starGeometry.getAttribute(name).needsUpdate = true;
    const star = picture.target ? nearStars.find((s) => s.id === picture.target) : undefined;
    // With a probe of ours under way its course is there from the first stop.
    const under = picture.own.some((m) => m.id === 'own-probe');
    wayInk.value = star ? Math.max(under ? 1.2 : 0, 0.75 * open(reach, 0.4 * LY_AU, 2 * LY_AU)) : 0;
    way.visible = picture.layers.ways && wayInk.value > 0.01;
    if (star) wayTo.value.set(...star.at);
    letter(pose, picture);
    if (mix === 1) {
      if (pose.sky.parent !== scene) scene.add(pose.sky);
      renderer.render(scene, pose.camera);
    } else {
      const clears = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(scene, pose.camera);
      renderer.autoClear = clears;
    }
    if (stage.face) faces.draw(renderer, stage.face.el, stage.face.id, pose, clock);
    // What the page writes changes with the range, but nobody reads sixty ranges a second.
    const now = performance.now();
    if (Math.abs(Math.log(reach / (told || 1))) > 1e-4 && (now - toldAt > 90 || !told)) {
      told = reach;
      toldAt = now;
      tell(reach);
    } else if (told !== reach) lateTell(reach);
    return !pose.still;
  }
  let late: ReturnType<typeof setTimeout> | undefined;
  function lateTell(reach: number) {
    clearTimeout(late);
    late = setTimeout(() => { if (showing) tell((told = reach)); }, 120);
  }
  const named = new Map(standing.map((mark) => [mark.id, mark]));
  const stage: StarStage = {
    farKm: FAR_AU * AU_KM,
    marks, rings,
    ready: () => true,
    draw,
    rest() {
      if (!showing) return;
      showing = false;
      told = 0;
      clearTimeout(late);
      for (const el of marks.values()) el.dataset.on = 'no';
      for (const el of rings) el.hidden = true;
      spots.clear();
      tell(undefined);
    },
    under(x, y) {
      let best: string | undefined, near = 24;
      for (const [id, spot] of spots) {
        const d = Math.hypot(spot.x - x, spot.y - y) - (spot.on ? 4 : 0);
        if (d < near && named.get(id)?.gap) { near = d; best = id; }
      }
      return best;
    },
    dispose() {
      clearTimeout(late);
      for (const thing of own) thing.dispose();
      faces.dispose();
    },
  };
  return stage;
}
const mixOf = (a: number, b: number, t: number) => a + (b - a) * t;
