import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, ShaderMaterial, Sprite, SpriteMaterial, Vector3, type Texture } from 'three';
import { roll } from '~/lib/uncharted/types';

// What a comet gives off. Ice near the Sun goes straight to gas and takes dust
// with it: as a jet where the ground is thin, as a haze round the whole of it,
// and as two tails. Gas is blown straight away from the Sun, and is blue. Dust
// falls behind on a path of its own, and is the colour of sunlight. Each of them
// is one ribbon that turns to the eye, so a comet costs a few hundred corners.

const STEPS = 26;
let strip: BufferGeometry | undefined;
/** One ribbon for all of them: how far along, and which side. */
function ribbon() {
  if (strip) return strip;
  const at = new Float32Array((STEPS + 1) * 2 * 3), index: number[] = [];
  for (let i = 0; i <= STEPS; i++) {
    at.set([i / STEPS, -1, 0, i / STEPS, 1, 0], i * 6);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
  }
  strip = new BufferGeometry();
  strip.setAttribute('position', new BufferAttribute(at, 3));
  strip.setIndex(index);
  return strip;
}
const kinds = { dust: 0, gas: 1, jet: 2 } as const;
/** A plume from where it stands, along `way`, bent towards `bend`. Its length and width are in the measure of its parent. */
export function makePlume(kind: keyof typeof kinds, ink: string) {
  const uniforms = {
    way: { value: new Vector3(0, 0, 1) }, bend: { value: new Vector3() }, len: { value: 1 }, root: { value: 0.02 }, wide: { value: 0.2 },
    ink: { value: new Color(ink) }, dim: { value: 1 }, time: { value: 0 }, own: { value: 0 },
  };
  const mesh = new Mesh(ribbon(), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms,
    vertexShader: `
      uniform vec3 way,bend; uniform float len,root,wide; varying vec2 at; varying float open;
      void main(){
        float s=position.x; at=position.xy;
        vec3 c=(way*s+bend*s*s)*len, t=normalize(way+2.*bend*s);
        vec4 v=modelViewMatrix*vec4(c,1.); vec3 on=normalize((modelViewMatrix*vec4(t,0.)).xyz);
        // Seen along its length there is no side to turn to the eye, and it fades.
        vec3 side=cross(on,normalize(v.xyz)); float l=length(side); side=l>.04?side/l:vec3(1.,0.,0.); open=smoothstep(.06,.5,l);
        v.xyz+=side*position.y*len*mix(root,wide,pow(s,.8));
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform vec3 ink; uniform float dim,time,own; varying vec2 at; varying float open;
      float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),f.x),f.y); }
      void main(){
        float s=at.x, y=at.y, a=exp(-y*y*${kind === 'gas' ? '3.2' : '4.2'})*smoothstep(1.,.72,abs(y));
        ${{
          dust: 'a*=pow(1.-s,1.5)*(.72+.4*n(vec2(y*3.+own,s*4.-time*.05)))*smoothstep(0.,.03,s);',
          gas: 'float rays=n(vec2(y*(5.-2.*s)*2.2+own,s*2.2-time*.35)), knots=n(vec2(y*2.+own*3.,s*9.-time*.9)); a*=pow(1.-s,1.9)*(.35+1.1*rays*rays+.35*knots)*smoothstep(0.,.02,s);',
          jet: 'float puff=n(vec2(y*2.6+own,s*5.-time*.55)), fine=n(vec2(y*7.-own,s*13.-time*1.1)); a*=pow(1.-s,2.1)*(.3+.9*puff+.35*fine)*smoothstep(0.,.015,s);',
        }[kind]}
        gl_FragColor=vec4(ink*a*dim*open,1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  return { mesh, uniforms, dispose() { mesh.removeFromParent(); mesh.material.dispose(); } };
}
export type Plume = ReturnType<typeof makePlume>;

/** How busy a comet is at a distance from the Sun, in AU: water ice begins to go at about three, and by one it pours. */
export const activity = (au: number, fresh: boolean) => Math.min(1.6, (fresh ? 1 : 0.45) * (1.9 / Math.max(0.35, au)) ** 1.5 * (au < 3.2 ? 1 : Math.max(0.25, (3.2 / au) ** 2)));
/** How far its tails reach, in AU. */
export const tailAu = (au: number, fresh: boolean) => 0.5 * Math.sqrt(activity(au, fresh));

/** A comet on a chart in AU: a light, its haze and the two tails. It is put where it is, and asked to look at the Sun from there. */
export function makeComet(dot: Texture, ink: string, fresh: boolean, key: string) {
  const root = new Group(), glow = (color: string) => new Sprite(new SpriteMaterial({ map: dot, color, blending: AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
  const core = glow('#ffffff'), haze = glow(ink), gas = makePlume('gas', '#6fb7ff'), dust = makePlume('dust', '#ffe2b4');
  gas.mesh.material.depthTest = dust.mesh.material.depthTest = false;
  gas.uniforms.own.value = dust.uniforms.own.value = 9 * roll(key, 'tail');
  root.add(dust.mesh, gas.mesh, haze, core);
  return {
    root,
    /** `at` and `going` from the Sun in AU, `pixel` what one of the screen covers there, and the clock of the picture. */
    set(at: readonly number[], going: readonly number[], pixel: number, clock: number, picked: boolean) {
      const au = Math.hypot(...at), act = activity(au, fresh), far = tailAu(au, fresh);
      // From far off a tail is still a few strokes of light, or nobody would know what it is.
      const len = Math.max(far, Math.min(act > 0.1 ? 34 : 15, 60 * act) * pixel);
      for (const tail of [gas, dust]) {
        tail.uniforms.way.value.set(at[0], at[1], at[2]).normalize();
        tail.uniforms.time.value = clock;
      }
      const speed = Math.hypot(...going) || 1;
      dust.uniforms.bend.value.set(-going[0] / speed, -going[1] / speed, -going[2] / speed).multiplyScalar(0.62);
      gas.uniforms.len.value = len * 1.25;
      gas.uniforms.wide.value = 0.085;
      gas.uniforms.dim.value = Math.min(1.2, 0.3 + act);
      dust.uniforms.len.value = len * 0.78;
      dust.uniforms.wide.value = 0.27;
      dust.uniforms.dim.value = Math.min(1, 0.22 + 0.8 * act);
      core.scale.setScalar(pixel * (picked ? 15 : 12));
      haze.scale.setScalar(Math.max(pixel * (22 + 16 * Math.min(1, act)), 0.02 * act));
      haze.material.opacity = 0.35 + 0.4 * Math.min(1, act);
    },
    dispose() {
      gas.dispose();
      dust.dispose();
      core.material.dispose();
      haze.material.dispose();
      root.removeFromParent();
    },
  };
}
export type CometModel = ReturnType<typeof makeComet>;
