import { DoubleSide, ShaderMaterial } from 'three';
import type { Vec3 } from '../lib/astro/kepler';
import { HullBuilder } from './aurora/mesh';

// Rings run from the mined entrance (-Y) to the back of the rock. The
// lower and upper shells share a seam, and each has a real inner wall.
const rock = 0x817870,
  basalt = 0x373743,
  cut = 0x544d4d;
const TAU = Math.PI * 2;
function deposits() {
  let seed = 127;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  return Array.from({ length: 104 }, (_, i) => {
    const a = TAU * rand(),
      p = 0.45 + 2.42 * rand();
    return {
      x: Math.cos(a) * Math.sin(p),
      y: -Math.cos(p),
      z: Math.sin(a) * Math.sin(p),
      r: i < 7 ? 0.16 + 0.12 * rand() : 0.026 + 0.113 * rand(),
    };
  });
}
const craters = deposits();
function exterior(p: number, a: number): Vec3 {
  const x = Math.cos(a) * Math.sin(p),
    y = -Math.cos(p),
    z = Math.sin(a) * Math.sin(p);
  let n =
    0.1 * Math.sin(x * 5 + y * 3 + z) +
    0.071 * Math.sin(x * 4 - y * 5 + z * 2) +
    0.052 * Math.cos(8 * z + 3 * y) +
    0.04 * Math.sin(z * 12 + x * 9 - y * 4);
  for (let i = 1; i <= 5; i++) {
    const f = 10 * 1.93 ** i;
    n += (0.055 / i ** 1.5) * Math.sin(f * x + 3 * y) * Math.sin(f * z + 1.3 * x) * Math.cos(0.8 * f * y + z);
  }
  for (const c of craters) {
    const d = ((x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2) / (c.r * c.r);
    if (d < 1.6) n += c.r * (0.13 * Math.exp(-14 * (d - 0.9) ** 2) - 0.45 * Math.max(0, 1 - d));
  }
  const k = Math.min(1, Math.max(0, (p - 0.215) / 0.49));
  const r = 1 + k * n;
  return [200 * x * r, 146 * y * r, 132 * z * r * (1 - 0.18 * x)];
}
function liner(p: number, a: number): Vec3 {
  const w = Math.min(1, Math.max(0, (p - 0.23) / 0.82));
  const t = Math.sin(p),
    v = Math.cos(p);
  const clamped = Math.max(0.0, Math.min(1, (p - 2.28) / (Math.PI - 2.28)));
  const rough = 1 + w * (0.026 * Math.sin(16 * a + 3 * p) + 0.04 * Math.cos(37 * p + 8 * a));
  const u = 1 - clamped ** 2;
  const width = (34 + w * 73) * u;
  return [width * Math.cos(a) * rough, -140 + (1 - v) * 121, Math.sin(a) * (22 + 53 * w * t) * u * rough];
}
export function karuzaraRock() {
  const crown = new HullBuilder(),
    keel = new HullBuilder(),
    lip = new HullBuilder();
  const rows = 96,
    columns = 176;
  const outer: Vec3[][] = [],
    inner: Vec3[][] = [];
  let xmin = 0,
    xmax = 0;
  for (let j = 0; j <= rows; j++) {
    const p = 0.215 + ((Math.PI - 0.215) * j) / rows;
    const band: Vec3[] = [],
      lining: Vec3[] = [];
    for (let i = 0; i <= columns; i++) {
      const a = (TAU * i) / columns;
      const pt = exterior(p, a);
      xmin = Math.min(xmin, pt[0]);
      xmax = Math.max(xmax, pt[0]);
      band.push(pt);
      lining.push(liner(p, a));
    }
    outer.push(band);
    inner.push(lining);
  }
  for (const row of outer) for (const v of row) v[0] *= 400 / (xmax - xmin);
  for (const [b, index] of [
    [keel, columns / 2],
    [crown, 0],
  ] as const) {
    const half = (row: Vec3[]) => row.slice(index, index + columns / 2 + 1);
    b.patch(outer.map(half), rock);
    b.patch(inner.map(half), basalt);
    b.patch([half(outer[0]), half(inner[0])], cut);
  }
  // The slice is an annulus between the two profiles, including the
  // bastion behind the docks. Neither cavern nor throat is filled in.
  for (const i of [0, columns / 2]) {
    lip.patch([outer.map((s) => s[i]), inner.map((s) => s[i])], cut);
  }
  // Sample the finished, scaled skin so array footings sit exactly on the rock.
  const sites = [14, 31, 51, 74].flatMap((row) =>
    Array.from({ length: 8 }, (_, i) => outer[row][((i + 0.5) * columns) / 8]),
  );
  // The finished skin is returned too, for anything laid along the surface.
  return { sites, grid: outer, crown: crown.geometry(), keel: keel.geometry(), lip: lip.geometry() };
}

// Mineral veins and fractured strata in object space. Combine face and
// vertex normals to keep chisel edges readable across a 60 km silhouette.
export function stoneMaterial() {
  return new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    vertexShader: `
    varying vec3 local,N,base,eye;
    void main(){
      vec4 v=modelViewMatrix*vec4(position,1.);
      N=normalMatrix*normal;local=position;eye=-v.xyz;base=color;
      gl_Position=projectionMatrix*v;
    }
   `,
    fragmentShader: `
    varying vec3 local,N,base,eye;
    float hash(vec3 p){
      p=fract(p*vec3(.1031,.11369,.13787));
      p+=dot(p,p.yzx+19.19);
      return fract((p.x+p.y)*p.z);
    }
    float noise(vec3 p){
      vec3 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      vec3 d=vec3(1.,0.,0.);
      return mix(
        mix(mix(hash(i),hash(i+d.xyy),f.x),mix(hash(i+d.yxy),hash(i+d.xxy),f.x),f.y),
        mix(mix(hash(i+d.yyx),hash(i+d.xyx),f.x),mix(hash(i+d.yxx),hash(i+1.),f.x),f.y),
        f.z);
    }
    void main(){
      vec3 n=normalize(N),v=normalize(eye);
      if(dot(n,v)<0.)n=-n;
      vec3 plane=normalize(cross(dFdx(eye),dFdy(eye)));
      vec3 p=local*.27;
      float fissure=noise(p*.27)+.49*noise(p*1.14)+.27*noise(p*3.1);
      float grit=noise(p*6.2)+.57*noise(p*13.8);
      float seam=sin(.52*local.z+.29*local.x+1.8*fissure+grit*.7);
      float dent=.42*grit+fissure;
      n=normalize(mix(n,plane,.42)+vec3(dFdx(dent),dFdy(dent),0.)*.63);
      float key=max(0.,dot(n,normalize(vec3(-.57,.76,.35))));
      float edge=pow(1.-abs(dot(n,v)),3.);
      vec3 mineral=mix(vec3(.48,.62,.85),vec3(1.45,1.03,.82),smoothstep(.48,1.3,fissure));
      vec3 light=vec3(.089,.136,.23)+vec3(1.54,1.44,1.28)*key;
      vec3 col=base*mineral*light*(.28+grit*.65+fissure*.31+seam*.11);
      col+=vec3(.11,.18,.27)*edge;
      col+=vec3(.022,.11,.14)*exp(-.05*length(vec3(local.x,local.y+145.,local.z)));
      gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }
   `,
  });
}
