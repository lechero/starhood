import { AdditiveBlending, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, ShaderMaterial, Vector3 } from 'three';
import { TAU } from '~/lib/astro/constants';
import { groundUnder, type RockForm } from '~/lib/uncharted/rock-form';
import { oreInk } from '~/lib/uncharted/rock-look';
import type { Vein } from '~/lib/uncharted/rock-veins';
import { echoShader, type EchoUniforms } from './landers';

// A vein of ore as the echoes draw it, in metres: a thick strand and a few thin
// ones that wind about it, where the ground broke long ago. It is thickest in
// the middle and gone at both ends.

const LONG = 84,
  ROUND = 16;

/** The middle line of a vein through a rock. It lies under its own depth, so the top of the thick strand is where the map says. */
export function veinLine(form: Pick<RockForm, 'half' | 'at'>, vein: Pick<Vein, 'path' | 'thick'>) {
  const points = vein.path.map(({ way, k }) => {
    const p = new Vector3(...form.at(...way)).multiplyScalar(k);
    return p.addScaledVector(p.clone().normalize(), -Math.min(vein.thick / 2, p.length() * 0.4));
  });
  const line = new CatmullRomCurve3(points, false, 'centripetal'), p = new Vector3();
  // Over a dent in the rock the line between two points could come out of the ground. Then the whole vein lies deeper.
  for (let tries = 0; tries < 24; tries++) {
    let most = 0;
    for (let i = 0; i <= 40; i++) {
      line.getPoint(i / 40, p);
      most = Math.max(most, p.length() / groundUnder(form, p.x, p.y, p.z));
    }
    if (most < 0.985) break;
    for (const point of points) point.multiplyScalar(0.95);
  }
  return line;
}
/** Where along the line it lies highest, 0 to 1: under its sign, and where the drones hear it first. */
const heart = (vein: Pick<Vein, 'sign'>) => (vein.sign === undefined ? 0.5 : 3 / 8);

/** Which way is sideways all along a line. It is carried on from step to step, so it never flips where the vein dives straight down. */
function sideways(line: CatmullRomCurve3, from: number) {
  const all: Vector3[] = [], t = new Vector3(), middle = Math.round(from * LONG);
  all[middle] = new Vector3().crossVectors(line.getTangentAt(middle / LONG, t), line.getPointAt(middle / LONG)).normalize();
  for (const step of [1, -1])
    for (let i = middle + step; i >= 0 && i <= LONG; i += step) {
      line.getTangentAt(i / LONG, t);
      all[i] = all[i - step].clone().addScaledVector(t, -all[i - step].dot(t)).normalize();
    }
  return (u: number, out: Vector3) => {
    const at = u * LONG, i = Math.min(LONG - 1, Math.floor(at));
    return out.copy(all[i]).lerp(all[i + 1], at - i).normalize();
  };
}
/** The strands of a vein: the thick one in the middle, and thin ones that wind round it. How wide, how far out, where along it they begin and end, and how they turn. */
const strands = [
  { wide: 1, out: 0, from: 0, to: 1, turn: 0 },
  { wide: 0.36, out: 1.2, from: 0.06, to: 0.8, turn: 0.4 },
  { wide: 0.28, out: 1.5, from: 0.2, to: 0.98, turn: 2.7 },
  { wide: 0.2, out: 1.9, from: 0.3, to: 0.72, turn: 4.6 },
];
function ribbon(form: Pick<RockForm, 'half' | 'at'>, line: CatmullRomCurve3, vein: Pick<Vein, 'thick' | 'sign' | 'path'>) {
  const xyz: number[] = [], normal: number[] = [], along: number[] = [], index: number[] = [];
  const p = new Vector3(), t = new Vector3(), side = new Vector3(), up = new Vector3(), n = new Vector3(), q = new Vector3();
  const from = heart(vein), phase = vein.path[0].way[0] * 9, across = sideways(line, from);
  for (const strand of strands) {
    const first = xyz.length / 3;
    for (let i = 0; i <= LONG; i++) {
      const own = i / LONG, u = strand.from + (strand.to - strand.from) * own;
      line.getPointAt(u, p);
      line.getTangentAt(u, t);
      across(u, side);
      up.crossVectors(side, t).normalize();
      // A strand leaves the thick one, winds about it, and comes back to it.
      const away = strand.out * vein.thick * 0.8 * Math.sin(Math.PI * own), a0 = strand.turn + phase + 4.4 * u;
      p.addScaledVector(side, away * Math.cos(a0)).addScaledVector(up, 0.55 * away * Math.sin(a0));
      const taper = Math.max(0.015, 1 - Math.abs(2 * own - 1) ** 2.2), lump = 1 + 0.16 * Math.sin(u * 15 + phase + strand.turn) + 0.07 * Math.sin(u * 34 + 2 * phase);
      const wide = vein.thick * 0.86 * strand.wide * taper * lump, high = (vein.thick / 2) * (0.3 + 0.7 * strand.wide) * strand.wide ** 0.3 * taper * (1 + 0.1 * Math.sin(u * 21 + phase));
      for (let j = 0; j <= ROUND; j++) {
        const a = (TAU * j) / ROUND, c = Math.cos(a), s = Math.sin(a);
        q.copy(p).addScaledVector(side, c * wide).addScaledVector(up, s * high);
        // Where the rock has a dent the vein runs close under it, and never comes out.
        q.multiplyScalar(Math.min(1, (0.97 * groundUnder(form, q.x, q.y, q.z)) / q.length()));
        xyz.push(q.x, q.y, q.z);
        n.copy(side).multiplyScalar(c / wide).addScaledVector(up, s / high).normalize();
        normal.push(n.x, n.y, n.z);
        along.push(Math.abs(u - from) / Math.max(from, 1 - from));
        if (i && j) {
          const b = first + i * (ROUND + 1) + j, d = b - ROUND - 1;
          index.push(d - 1, d, b - 1, d, b, b - 1);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('along', new BufferAttribute(new Float32Array(along), 1));
  geometry.setIndex(index);
  return geometry;
}

const vertexShader = `
  attribute float along; uniform float puff; varying vec3 vScan, vN, vEye; varying float vAlong;
  void main(){
    vec3 p=position+normal*puff; vec4 v=modelViewMatrix*vec4(p,1.);
    vScan=p; vAlong=along; vN=normalMatrix*normal; vEye=-v.xyz;
    gl_Position=projectionMatrix*v;
  }`;

/** One vein: the ore itself, the glow round it, and the line the sound took down to it. */
export function makeVein(form: Pick<RockForm, 'half' | 'at'>, vein: Vein, echo: EchoUniforms) {
  const root = new Group(), line = veinLine(form, vein), geometry = ribbon(form, line, vein);
  const ink = { value: new Color(oreInk(vein.ore)) }, time = { value: 0 }, grown = { value: 0 }, lit = { value: 0 };
  const body = new ShaderMaterial({
    uniforms: { ...echo, ink, time, grown, lit, puff: { value: 0 }, grain: { value: 1 / vein.thick } },
    vertexShader,
    fragmentShader: `
      uniform vec3 ink; uniform float time,grown,lit,grain; varying vec3 vN,vEye; varying float vAlong;
      ${echoShader.head.replace('uniform vec3', 'varying vec3 vScan; uniform vec3')}
      float hash(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
      float noise(vec3 p){
        vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); vec2 d=vec2(1.,0.);
        return mix(mix(mix(hash(i),hash(i+d.xyy),f.x),mix(hash(i+d.yxy),hash(i+d.xxy),f.x),f.y),
          mix(mix(hash(i+d.yyx),hash(i+d.xyx),f.x),mix(hash(i+d.yxx),hash(i+1.),f.x),f.y),f.z);
      }
      void main(){
        float edge=grown*1.06-vAlong;
        if(edge<0.)discard;
        vec3 n=normalize(vN), e=normalize(vEye);
        float facing=max(0.,dot(n,e)), top=.5+.5*dot(n,normalize(vec3(-.35,.8,.5)));
        float broad=noise(vScan*grain*.9), fine=noise(vScan*grain*5.), spark=pow(noise(vScan*grain*11.+time*.25),9.)*5.;
        float pulse=smoothstep(.16,0.,abs(fract(vAlong*.8-time*.16)-.5));
        // Dark in its folds and bright on top, so its shape can be read, with grains of metal that catch the light.
        vec3 deep=ink*ink;
        vec3 c=mix(deep*.16,ink*.78,top*top)*(.62+.5*broad+.28*fine);
        c+=ink*(.34*pow(1.-facing,2.6)+.16*pulse+.3*lit)+vec3(1.,.97,.9)*spark*(.3+.4*lit);
        c+=ink*.6*echoes(vScan,reach*.03)+ink*1.6*smoothstep(.07,0.,edge)*step(grown,.999);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const halo = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending,
    uniforms: { ink, grown, lit, puff: { value: vein.thick * 0.55 } },
    vertexShader,
    fragmentShader: `
      uniform vec3 ink; uniform float grown,lit; varying vec3 vN,vEye; varying float vAlong;
      void main(){
        if(vAlong>grown*1.06)discard;
        float f=max(0.,dot(normalize(vN),normalize(vEye)));
        gl_FragColor=vec4(ink*pow(f,2.4)*(.085+.1*lit)*(1.-.75*vAlong),1.);
        #include <colorspace_fragment>
      }`,
  });
  const ore = new Mesh(geometry, body), glow = new Mesh(geometry, halo);
  ore.frustumCulled = glow.frustumCulled = false;
  root.add(ore, glow);
  const label = line.getPointAt(Math.min(1, heart(vein) + 0.09));
  return {
    root,
    /** Where its name goes. */
    label,
    /** How much of it has been drawn, 0 to 1, from where it was heard first. */
    set(share: number, clock: number, looked: boolean) {
      grown.value = share;
      time.value = clock;
      lit.value += ((looked ? 1 : 0) - lit.value) * 0.12;
    },
    dispose() {
      root.removeFromParent();
      geometry.dispose();
      body.dispose();
      halo.dispose();
    },
  };
}

/** The way a sound went down from a drone: to the vein, or into plain rock where it was lost. */
export function makeProbe(from: Vector3, to: Vector3, ink: string, wide: number) {
  const long = from.distanceTo(to), geometry = new CylinderGeometry(wide, wide, long, 6, 1, true), paint = new MeshBasicMaterial({ color: ink, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false });
  const mesh = new Mesh(geometry, paint);
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), to.clone().sub(from).normalize());
  return {
    mesh,
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      paint.dispose();
    },
  };
}
