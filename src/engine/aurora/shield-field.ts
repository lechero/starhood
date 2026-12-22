import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
  Vector4,
} from 'three';
import { TAU } from '../../lib/astro/constants';

// The field follows the two lobes of the Explorer: the aft one swells over
// the reactor domes, where the hull is widest, and the fore one over the
// flight deck. A fourth-power taper leaves the outer thrust ports 6 units
// of clearance, the least anywhere.
export const fieldLength = 138;
export const fieldLobes = { aft: -54, fore: 63 };
export function fieldPoint(x: number, a: number, out = new Vector3()) {
  const k = Math.sqrt(Math.max(0, 1 - (x / fieldLength) ** 4));
  const lobe = (center: number, width: number) => Math.exp(-(((x - center) / width) ** 2));
  const w = 39 + 20 * lobe(fieldLobes.aft, 49) + 10 * lobe(fieldLobes.fore, 40);
  return out.set(x, -w * k * Math.cos(a), 32 * k * Math.sin(a));
}
export function interceptPoint(x: number, bearing: number, out = new Vector3()) {
  fieldPoint(x, bearing, out);
  out.y -= 35 * Math.cos(bearing);
  out.z += 35 * Math.sin(bearing);
  return out;
}

function envelope() {
  const n = 144,
    m = 80,
    xyz: number[] = [],
    uv: number[] = [],
    faces: number[] = [];
  const v = new Vector3();
  for (let i = 0; i <= n; i++) {
    const x = -fieldLength * Math.cos((Math.PI * i) / n);
    for (let j = 0; j <= m; j++) {
      const a = (TAU * j) / m;
      fieldPoint(x, a, v);
      xyz.push(v.x, v.y, v.z);
      uv.push(x / 8, (j / m) * 17 * Math.sqrt(3));
      if (i && j) {
        const end = i * (m + 1) + j,
          prev = end - m - 1;
        faces.push(prev - 1, end - 1, end, prev - 1, end, prev);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  g.setIndex(faces);
  g.computeVertexNormals();
  // Close the normal seam on the starboard side.
  const normal = g.attributes.normal;
  for (let i = 0; i <= n; i++) {
    const start = i * (m + 1);
    v.fromBufferAttribute(normal, start)
      .add(new Vector3().fromBufferAttribute(normal, start + m))
      .normalize();
    if (i === 0 || i === n) v.set(i === 0 ? -1 : 1, 0, 0);
    for (const j of [start, start + m]) normal.setXYZ(j, v.x, v.y, v.z);
  }
  return g;
}

export function makeField() {
  const hits = Array.from({ length: 5 }, () => new Vector4(0, 0, 0, -1));
  const uniforms = {
    hits: { value: hits },
    charge: { value: 1 },
    deploy: { value: 1 },
    emphasis: { value: 0 },
    clock: { value: 0 },
  };
  const mesh = new Mesh(
    envelope(),
    new ShaderMaterial({
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      uniforms,
      vertexShader: `
    varying vec3 local,eye,N;
    varying vec2 cells;
    void main(){
       vec4 v=modelViewMatrix*vec4(position,1.);
       eye=-v.xyz;local=position;N=normalMatrix*normal;cells=uv;
       gl_Position=projectionMatrix*v;
    }
   `,
      fragmentShader: `
    varying vec3 local,eye,N;
    varying vec2 cells;
    uniform vec4 hits[5];
    uniform float charge,deploy,emphasis,clock;

    // Distance to the nearest edge of a staggered hexagonal cell.
    vec2 cell(vec2 p){
       vec2 size=vec2(1.,1.73205081);
       vec2 u=mod(p,size)-size*.5;
       vec2 v=mod(p-size*.5,size)-size*.5;
       return dot(u,u)<dot(v,v)?u:v;
    }
    void main(){
       float rim=1.-clamp(dot(normalize(eye),normalize(N)),0.,1.);
       vec2 offset=cell(cells);
       vec2 q=abs(offset);
       float d=.5-max(q.x,dot(q,vec2(.5,.8660254)));
       float aa=max(.005,min(.15,length(fwidth(cells))*.42));
       float grid=1.-smoothstep(.0,.012+aa,d);
       float id=fract(sin(dot(floor((cells-offset)*100.+.5),vec2(12.73,78.2)))*7836.45);
       float edge=pow(rim,2.4);
       float front=deploy*334.-165.-local.x;
       float visible=smoothstep(-14.,8.,front);
       float ignition=exp(-abs(front)*.092);
       vec3 cold=mix(vec3(.94,.28,.09),vec3(.11,.64,1.),smoothstep(.04,.44,charge));
       vec3 hot=vec3(.42,.93,1.);
       float idle=.038+.82*edge+grid*(.08+.31*edge);
       float scan=pow(.5+.5*cos(.107*local.x+.18*local.z-3.7*clock),8.);
       float sheen=emphasis*(.047+.043*scan+.105*grid+.17*edge);
       float wave=0.,burn=0.,spark=0.;
       for(int i=0;i<5;i++){
          float age=hits[i].w;
          if(age<0.||age>2.65)continue;
          float span=distance(local,hits[i].xyz);
          float life=1.-smoothstep(.32,2.65,age);
          float rad=age*(90.-age*12.);
          float crest=exp(-abs(span-rad)*.22)+.63*exp(-abs(span-rad*.69)*.34);
          float heat=exp(-span*.037-age*1.48);
          wave+=crest*life;
          burn+=heat;
          spark+=step(id,.58)*heat*grid;
       }
       vec3 col=cold*(idle+sheen)*(.48+.52*charge);
       col+=hot*ignition*(.32+.67*grid);
       col+=vec3(.09,.49,1.)*wave*(.23+.82*grid);
       col+=hot*(wave*.05+burn*(.14+.24*id+.96*grid)+spark*.62);
       col+=vec3(.72,.37,.09)*pow(min(1.,burn),3.);
       gl_FragColor=vec4(col*visible,1.);
    }
   `,
    }),
  );
  mesh.name = 'Hybrid shield envelope';
  mesh.renderOrder = 3;
  return { mesh, uniforms, hits };
}
