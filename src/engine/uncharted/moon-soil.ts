import { BufferAttribute, BufferGeometry, Color, Mesh, MeshStandardMaterial, ShaderMaterial, Vector3 } from 'three';
import { TAU } from '~/lib/astro/constants';
import { LAKE, type MoonForm } from '~/lib/uncharted/moon-ground';
import { moonInks } from '~/lib/uncharted/moon-look';
import type { MoonSite } from '~/lib/uncharted/moon-sites';
import { moons, type MoonId } from '~/lib/uncharted/moons';
import { PAD } from '~/lib/uncharted/rock-form';
import { clamp, ease } from './rock-ground';

// The ground of a moon out to its horizon: rings round the rig, each as far
// from the last as its own corners are from each other. Metres by the rig and
// a kilometre at the end. It is made in turns, so nobody waits for it.

/** What the light does to it. `rim` is the sun on ground over `over`, where the floor itself never sees it. */
export const soilLight = () => ({ uSun: { value: new Vector3(0, 0, 1) }, uRim: { value: 0 }, uOver: { value: 900 } });
export type SoilLight = ReturnType<typeof soilLight>;

const PER_TURN = 700;
/** Corners in so many turns. What comes back at the end is the finished shape. */
export function* soilSteps(s: MoonSite, form: MoonForm, detail: number): Generator<void, BufferGeometry> {
  const round = Math.round(detail * 3.1), step = TAU / round, radii: number[] = [];
  for (let r = 4; r < form.reach; r *= 1 + step * 1.03) radii.push(r);
  radii.push(form.reach);
  const count = 1 + radii.length * round, xyz = new Float32Array(count * 3), rgb = new Float32Array(count * 3), index = new Uint32Array((1 + 2 * (radii.length - 1)) * round * 3);
  const ink = moonInks[s.moon], base = new Color(ink.rock), edge = new Color(ink.edge), dark = new Color(ink.inside), tone = new Color(), snow = new Color('#a8401c'), fresh = new Color('#f2ece0');
  const red = s.id.endsWith('pele'), bright = s.id.endsWith('lofn');
  const put = (at: number, x: number, y: number) => {
    const z = form.high(x, y), out = Math.hypot(x, y);
    xyz.set([x, y, z], at * 3);
    tone.copy(base).lerp(edge, 0.2 * (1 - ease(clamp((out - PAD * 0.7) / (PAD * 0.8), 0, 1))));
    if (red) tone.lerp(snow, 0.35 + 0.25 * Math.sin(x * 0.004 + 1) * Math.sin(y * 0.005));
    if (bright) tone.lerp(fresh, 0.5);
    // Wet by the lake, and burnt by the other kind.
    if (form.land.lake) tone.lerp(dark, 0.7 * clamp((form.into(x, y) + 6) / 26, 0, 1));
    tone.toArray(rgb, at * 3);
  };
  put(0, 0, 0);
  let since = 0, k = 0;
  for (const [n, r] of radii.entries())
    for (let i = 0; i < round; i++) {
      const t = (i + (n % 2) / 2) * step, at = 1 + n * round + i, next = 1 + n * round + ((i + 1) % round);
      put(at, r * Math.cos(t), r * Math.sin(t));
      const tri = !n ? [0, at, next] : n % 2 ? [at - round, at, next - round, next - round, at, next] : [at - round, at, next, at - round, next, next - round];
      for (const v of tri) index[k++] = v;
      if (++since % PER_TURN === 0) yield;
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(xyz, 3));
  geometry.setAttribute('color', new BufferAttribute(rgb, 3));
  geometry.setIndex(new BufferAttribute(index, 1));
  yield;
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

/** What the small ground is like: how deep it is pitted, what blotches and stains it has, and how it shines. */
const grain: Record<MoonId, { pits: number; blotch: string; stain?: string; spread: number; rough: number; grooves: number; lift: number }> = {
  moon: { pits: 1, blotch: '#3e3e40', spread: 0.3, rough: 1, grooves: 0, lift: 1.5 },
  phobos: { pits: 0.75, blotch: '#7d6a5c', spread: 0.34, rough: 1, grooves: 0.25, lift: 1.5 },
  deimos: { pits: 0.4, blotch: '#9b8468', spread: 0.4, rough: 1, grooves: 0, lift: 1.4 },
  callisto: { pits: 0.9, blotch: '#dcd2c0', stain: '#2e2620', spread: 0.34, rough: 0.9, grooves: 0, lift: 1.3 },
  ganymede: { pits: 0.7, blotch: '#cfc4b3', spread: 0.32, rough: 0.86, grooves: 0.5, lift: 1.25 },
  io: { pits: 0, blotch: '#f1e6bd', stain: '#a8481a', spread: 0.5, rough: 0.92, grooves: 0.12, lift: 1.1 },
  titan: { pits: 0, blotch: '#3a2410', stain: '#8c5a24', spread: 0.44, rough: 0.8, grooves: 0.3, lift: 1.3 },
  enceladus: { pits: 0.12, blotch: '#cfe6f2', spread: 0.4, rough: 0.66, grooves: 0.6, lift: 1 },
};
export function soil(s: MoonSite, light: SoilLight) {
  const own = grain[s.moon], inkOf = (hex: string) => new Color(hex).toArray().map((v) => v.toFixed(4)).join(), ink = inkOf(own.blotch);
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: own.rough, metalness: 0 });
  // No air takes any of the light: the grey of the Moon is as bright by day as a road in summer.
  material.color.setScalar(own.lift);
  material.customProgramCacheKey = () => 'soil ' + s.moon;
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, light);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoil,vUpright;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSoil=position; vUpright=normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSoil,vUpright; uniform vec3 uSun; uniform float uRim,uOver; uniform mat3 normalMatrix;
        float mHash(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float mNoise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(mHash(i),mHash(i+vec2(1.,0.)),f.x),mix(mHash(i+vec2(0.,1.)),mHash(i+1.),f.x),f.y); }
        // A bowl with a rim in most cells of a grid: which way its ground leans, and how deep one is in it.
        vec3 mBowl(vec2 at,float turn){
          float s=sin(turn),k=cos(turn); mat2 m=mat2(k,s,-s,k); vec2 p=m*at+turn*7.,i=floor(p); float a=mHash(i),b=mHash(i+17.3),c=mHash(i+41.7), r=.12+.26*a*a, on=step(.24,b);
          vec2 o=p-i-.5-(vec2(b,c)-.5)*.22; float l=max(length(o),1e-4), d=l/r, in1=1.-smoothstep(.95,1.03,d), rim=.15*exp(-24.*(d-1.05)*(d-1.05));
          return on*vec3((in1*.95*d-48.*(d-1.05)*rim)*((o/l)*m),in1*(1.-d*d));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // What is smaller than the picture can show is left out of it, or far hills would glitter.
        vec3 mStep=fwidth(vSoil); float mPixel=max(mStep.x,max(mStep.y,mStep.z));
        #define mSeen(L) (1.-smoothstep(L*.1,L*.42,mPixel))
        // On a wall the small ground is seen from the side: layers, and no bowls.
        float flat_=smoothstep(.42,.78,normalize(vUpright).z); vec2 side=vec2((vSoil.x+vSoil.y)*.17,vSoil.z*.2);
        float land=mNoise(vSoil.xy*.0021+5.), broad=mNoise(vSoil.xy*.013+9.), mid=mix(.5,mNoise(vSoil.xy*.071),mSeen(14.)), fine=mix(.5,mNoise(vSoil.xy*.44),mSeen(2.4)), grit=mix(.5,mNoise(vSoil.xy*2.6),mSeen(.5));
        // Where people have been at work with a plough there is no crater left.
        float wild=flat_*smoothstep(84.,118.,length(vSoil.xy));
        vec3 pit1=wild*mBowl(vSoil.xy/74.,.6)*mSeen(74.), pit2=wild*mBowl(vSoil.xy/23.,1.7)*mSeen(23.), pit3=wild*mBowl(vSoil.xy/7.,2.5)*mSeen(7.), pit4=(.35+.65*wild)*flat_*mBowl(vSoil.xy/2.1,.2)*mSeen(2.1);
        float layer=.5+(mNoise(side*vec2(.6,1.6))-.5)*.5*mSeen(5.)+(mNoise(side*vec2(2.6,3.4)+3.)-.5)*.4*mSeen(1.7)+(mNoise(side*8.+1.)-.5)*.24*mSeen(.7); fine=mix(layer,fine,flat_); grit=mix(.5,grit,flat_); mid=mix(.5,mid,flat_);
        float blotch=smoothstep(${(0.78 - own.spread * 0.6).toFixed(2)},${(0.98 - own.spread * 0.6).toFixed(2)},.45*land+.4*broad+.2*mid+.08*fine);
        diffuseColor.rgb*=.58+.34*broad+.28*mid+.26*fine+.22*grit;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${ink})*(.6+.3*mid+.3*fine),blotch*.72);
        ${own.stain ? `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(${inkOf(own.stain)})*(.7+.5*fine),.62*smoothstep(.52,.8,.6*mNoise(vSoil.xy*.0046+21.)+.3*mNoise(vSoil.xy*.03+4.)+.14*mid));` : ''}
        diffuseColor.rgb*=1.-${(0.34 * own.pits).toFixed(2)}*(pit1.z*.5+pit2.z*.6+pit3.z*.6);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // The edge of the light is never straight: it climbs and falls with the ridge, and some of it comes round the corner.
        float lit_=vSoil.z+520.*(mNoise(vSoil.xy*.0011+vSoil.z*.0009+31.)-.5)+160.*(broad-.5);
        totalEmissiveRadiance+=diffuseColor.rgb*uRim*smoothstep(uOver-160.,uOver+640.,lit_)*max(0.,.3+.7*dot(normalize(vUpright),uSun));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 lean=${own.pits.toFixed(2)}*(pit1.xy*.5+pit2.xy*.55+pit3.xy*.55+pit4.xy*.45);
          float e=.35; vec2 q=vSoil.xy*.44; lean+=flat_*.34*mSeen(2.4)*vec2(mNoise(q+vec2(e,0.))-fine,mNoise(q+vec2(0.,e))-fine);
          q=vSoil.xy*.071; lean+=flat_*.5*mSeen(14.)*vec2(mNoise(q+vec2(e,0.))-mid,mNoise(q+vec2(0.,e))-mid);
          q=vSoil.xy*2.6; lean+=flat_*.3*mSeen(.5)*vec2(mNoise(q+vec2(e,0.))-grit,mNoise(q+vec2(0.,e))-grit);
          float wave=vSoil.y*.21+3.*mNoise(vSoil.xy*.02); lean.y+=${(0.16 * own.grooves).toFixed(3)}*cos(wave)*mSeen(9.);
          float drop_=(1.-flat_)*.7*mSeen(3.); lean+=drop_*(vec2(mNoise(side*3.+.3),mNoise(side*7.+7.))-.5);
          normal=normalize(normal-normalMatrix*vec3(lean,drop_*.7*(layer-.5)));
        }`);
  };
  return material;
}
export const soilMesh = (geometry: BufferGeometry, material: MeshStandardMaterial) => { const mesh = new Mesh(geometry, material); mesh.name = 'Ground'; mesh.receiveShadow = mesh.castShadow = true; return mesh; };

// ── What lies in the edge, where it is the edge of a lake ──────────────

/** A sea of methane as flat as glass, or a lake of lava under a broken crust. It goes over the horizon as the ground does. */
export function makeLake(s: MoonSite, form: MoonForm, haze: Color) {
  if (!form.land.lake) return;
  const lava = form.land.lake === 'lava', R = moons[s.moon].km * 1_000, far = lava ? 15_000 : form.reach, round = 72, xyz: number[] = [0, -260, -LAKE], index: number[] = [];
  const radii: number[] = [];
  for (let r = 40; r < far; r *= 1.34) radii.push(r);
  radii.push(far);
  radii.forEach((r, n) => {
    for (let i = 0; i < round; i++) {
      const a = (TAU * i) / round, x = r * Math.cos(a), y = -260 + r * Math.sin(a), at = 1 + n * round + i, next = 1 + n * round + ((i + 1) % round);
      xyz.push(x, y, -LAKE - (x * x + y * y) / (2 * R));
      if (n) index.push(at - round, at, next, at - round, next, next - round);
      else index.push(0, at, next);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  geometry.setIndex(index);
  const uniforms = { time: { value: 0 }, haze: { value: haze }, day: { value: 1 }, lamps: { value: 0 } };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: 'varying vec3 at,eye; void main(){ at=position; vec4 w=modelMatrix*vec4(position,1.); eye=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: `
      varying vec3 at,eye; uniform float time,day,lamps; uniform vec3 haze;
      float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y); }
      void main(){
        float far=length(eye); vec3 look=eye/far;
        ${lava ? `
        // Plates of crust that drift, and what is under them in the cracks.
        vec2 p=at.xy*.011+vec2(time*.004,0.)+.5*vec2(n(at.xy*.006),n(at.xy*.006+9.)); vec2 i=floor(p),f=fract(p); float d1=9.,d2=9.;
        for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)),o=vec2(h(i+g),h(i+g+31.))*.8+.1; float d=length(g+o-f); if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d; }
        // Most of it has been cold for a year. Here and there it turns over, and there the cracks are open.
        float warm=smoothstep(.46,.78,.6*n(at.xy*.0017+3.)+.4*n(at.xy*.0052+time*.004)), near_=exp(-far*.00045);
        float crack=(1.-smoothstep(0.,.05+.05*n(at.xy*.02+time*.02),d2-d1))*near_*(.16+.84*warm)+(1.-near_)*.07*warm, edge=exp(-max(0.,-(at.y+168.))*.02)*step(at.y,-90.);
        float heat=max(crack,.6*edge*n(at.xy*.05+time*.05)), skin=.008+.03*n(at.xy*.04)*(.2+.8*day);
        vec3 ink=vec3(skin*1.1,skin,skin*.95)+heat*mix(vec3(.9,.13,.015),vec3(1.5,.7,.2),crack*crack)*(.7+.5*n(at.xy*.03-time*.06));` : `
        // A mirror with hardly a ripple on it: near by one looks in, and far off one sees the sky.
        vec2 wave=vec2(n(at.xy*.09+time*.07),n(at.xy*.09+7.-time*.05))-.5; float up=clamp(look.z+.05*wave.x,0.,1.), mirror=.05+.95*pow(1.-up,4.);
        vec3 ink=mix(vec3(.016,.008,.003),haze*(.3+.34*day),mirror)+vec3(1.,.62,.28)*lamps*.12*exp(-length(at.xy-vec2(0.,-210.))*.012)*(.6+wave.y);
        ink=mix(ink,haze*(.16+.84*day),1.-exp(-far*far*${(1 / (7_500 * 7_500)).toExponential(3)}));`}
        gl_FragColor=vec4(ink,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'Lake';
  return { mesh, uniforms, lava };
}
