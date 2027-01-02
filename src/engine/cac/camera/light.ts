import {
  AdditiveBlending,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  Vector4,
  type Camera,
  type WebGLRenderer,
} from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';

// Everything in the picture that shines, in two draw calls: lines of light for
// shots, flames and trails, and spots of light for flashes, fire and lamps. Each
// picture writes the list anew, so nothing has to be put away.

type Rgb = readonly [number, number, number];
/** A shot with a hot head, the flame of a drive, the trail of a round, or a spark. */
export const line = { shot: 0, flame: 1, trail: 2, spark: 3 } as const;
/** A soft glow, a thin ring, a cloud of fire, a star with rays, or the haze of a guess. */
export const spot = { glow: 0, ring: 1, fire: 2, star: 3, haze: 4 } as const;

const plane = () => {
  const from = new PlaneGeometry(2, 2),
    geometry = new InstancedBufferGeometry();
  geometry.index = from.index;
  geometry.setAttribute('position', from.getAttribute('position'));
  return geometry;
};
function lists(geometry: InstancedBufferGeometry, room: number, sizes: Record<string, number>) {
  return Object.fromEntries(
    Object.entries(sizes).map(([name, size]) => {
      const attribute = new InstancedBufferAttribute(new Float32Array(room * size), size).setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, attribute);
      return [name, attribute];
    }),
  );
}
const view = new Vector4();
function pixels(mesh: Mesh, pixel: { value: number }) {
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (renderer: WebGLRenderer, _: unknown, camera: Camera) => {
    pixel.value = 2 / (camera.projectionMatrix.elements[5] * Math.max(1, renderer.getCurrentViewport(view).w));
  };
}

export function lightLines(room: number, time: { value: number }) {
  const geometry = plane(),
    pixel = { value: 0.001 },
    { from, to, look, form } = lists(geometry, room, { from: 3, to: 3, look: 4, form: 4 });
  const skin = new ShaderMaterial({
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    uniforms: { pixel, time },
    vertexShader: `
      attribute vec3 from,to; attribute vec4 look,form;
      uniform float pixel;
      varying vec4 tint; varying vec2 at; varying float kind,seed,ratio;
      void main(){
        at=vec2(position.x,position.y*.5+.5); kind=form.z; seed=form.w; tint=look;
        vec3 a=(modelViewMatrix*vec4(from,1.)).xyz,b=(modelViewMatrix*vec4(to,1.)).xyz;
        // What lies behind the eye would fold over the whole picture.
        float n=-.3; if(a.z>n&&b.z<n)a=mix(a,b,(a.z-n)/(a.z-b.z)); if(b.z>n&&a.z<n)b=mix(b,a,(b.z-n)/(b.z-a.z));
        vec3 p=mix(a,b,at.y),s=cross(b-a,p);
        s/=max(length(s),1e-9);
        float wide=mix(form.x,form.y,at.y),least=.8*pixel*-p.z;
        tint.a*=min(1.,wide/max(least,1e-9)+.12);
        ratio=length(b-a)/max(wide,least);
        // A line that points at the eye is a dot, and no line at all.
        gl_Position=projectionMatrix*vec4(p+s*position.x*max(wide,least),1.);
      }`,
    fragmentShader: `
      uniform float time;
      varying vec4 tint; varying vec2 at; varying float kind,seed,ratio;
      void main(){
        float x=abs(at.x),y=at.y,a=0.; vec3 c=tint.rgb;
        if(kind<.5){
          // y runs from the tail to the head.
          float core=exp(-26.*x*x),sheath=exp(-4.*x*x)*(1.-x);
          float body=pow(y,1.3)*(1.-smoothstep(.97,1.,y));
          a=body*(core+.9*sheath); c=mix(c,vec3(1.,.98,.92),core*(.2+.7*y*y));
        }else if(kind<1.5){
          // y runs from the bell outwards. The knots stand still in the stream.
          float beat=.94+.06*sin(time*61.+seed*40.)*sin(time*37.+seed*11.);
          float knots=.5+.5*cos(y*ratio*1.15-.4),thin=mix(.52,.2,y);
          float core=exp(-pow(x/thin,2.)*3.)*(1.-smoothstep(.04,.82,y))*(.66+.34*knots*(1.-y));
          float sheath=exp(-4.6*x*x)*(1.-x)*pow(1.-y,1.7)*.7;
          a=beat*(core+sheath)*smoothstep(0.,.02,y); c=mix(c,vec3(.93,.99,1.),core*.86*(1.-.6*y));
        }else if(kind<2.5){
          a=exp(-4.*x*x)*(1.-x)*pow(y,1.3); c=mix(c,vec3(1.,.9,.75),pow(y,9.));
        }else{ a=(1.-x*x)*pow(y,.8)*(1.-smoothstep(.94,1.,y)); c=mix(c,vec3(1.,.95,.8),y*.6); }
        a*=tint.a; if(a<.003)discard;
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry, skin);
  pixels(mesh, pixel);
  mesh.renderOrder = 6;
  let live = 0;
  return {
    mesh,
    begin: () => void (live = 0),
    /** `wide` and `end` are half the width at the two ends, in metres. */
    add(kind: number, a: Vec3, b: Vec3, color: Rgb, alpha: number, wide: number, end = wide, seed = 0) {
      if (live >= room || alpha <= 0.002) return;
      from.setXYZ(live, a[0], a[1], a[2]);
      to.setXYZ(live, b[0], b[1], b[2]);
      look.setXYZW(live, color[0], color[1], color[2], alpha);
      form.setXYZW(live++, wide, end, kind, seed);
    },
    end() {
      geometry.instanceCount = live;
      mesh.visible = live > 0;
      for (const list of [from, to, look, form]) {
        list.clearUpdateRanges();
        list.addUpdateRange(0, live * list.itemSize);
        list.needsUpdate = true;
      }
    },
    dispose() {
      geometry.dispose();
      skin.dispose();
    },
  };
}

export function lightSpots(room: number) {
  const geometry = plane(),
    pixel = { value: 0.001 },
    { place, look, form } = lists(geometry, room, { place: 4, look: 4, form: 4 });
  const skin = new ShaderMaterial({
    transparent: true,
    // Light adds to what is behind it, and the dark of a cloud hides it. One blending does both.
    blending: CustomBlending,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    depthWrite: false,
    uniforms: { pixel },
    vertexShader: `
      attribute vec4 place,look,form;
      uniform float pixel;
      varying vec4 tint,shape; varying vec2 at;
      void main(){
        at=position.xy; tint=look; shape=form;
        vec4 v=modelViewMatrix*vec4(place.xyz,1.);
        float wide=max(place.w,1.5*pixel*-v.z);
        tint.a*=min(1.,place.w/max(1e-9,.7*pixel*-v.z)+.15);
        // A little nearer to the eye, so that it does not cut into what it lights.
        v.xyz*=1.-min(.25,form.w*wide/max(1e-6,length(v.xyz)));
        float s=sin(form.y*6.283),c=cos(form.y*6.283); vec2 p=form.x>2.5&&form.x<3.5?at:mat2(c,s,-s,c)*at;
        v.xy+=p*wide;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec4 tint,shape; varying vec2 at;
      float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
      float soft(vec3 p){
        vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      void main(){
        float r=length(at),kind=shape.x; vec3 c=tint.rgb; float a=0.,veil=0.;
        if(r>1.&&kind!=3.)discard;
        if(kind<.5){ float core=exp(-26.*r*r); a=.62*core+.38*exp(-4.6*r*r)*(1.-smoothstep(.6,1.,r)); c=mix(c,vec3(1.,.99,.95),core*.9); }
        else if(kind<1.5)a=smoothstep(.88,.97,r)*(1.-smoothstep(.972,1.,r));
        else if(kind<2.5){
          // A ball of burning gas that grows, tears open and goes dark. z is how old it is.
          float age=shape.z,z=sqrt(max(0.,1.-r*r)); vec3 p=vec3(at,z)*1.7+shape.y*41.;
          float n=.55*soft(p*1.3+vec3(0,0,age*1.4))+.3*soft(p*2.9-vec3(0,0,age*2.))+.15*soft(p*6.3);
          float body=smoothstep(age*.86-.12,age*.86+.2,n*.92+.42*(z-.35)-.12);
          float heat=clamp(1.15*n+.4*z-1.3*age-.04,0.,1.);
          vec3 fire=mix(vec3(.16,.012,.002),vec3(1.,.2,.02),smoothstep(0.,.38,heat));
          fire=mix(fire,vec3(1.,.66,.2),smoothstep(.34,.66,heat)); fire=mix(fire,vec3(1.,.97,.85),smoothstep(.66,.98,heat));
          body*=1.-smoothstep(.72,1.,r);
          a=body*tint.a; veil=a*.75;
          gl_FragColor=vec4(fire*tint.rgb*(1.+.6*heat),1.);
          #include <colorspace_fragment>
          gl_FragColor=vec4(gl_FragColor.rgb*a,veil);
          return;
        }else if(kind<3.5){
          // The rays that a lens draws round something very bright.
          vec2 q=abs(at); float ray=exp(-q.y*58.)*pow(max(0.,1.-q.x),2.5)+.5*exp(-q.x*64.)*pow(max(0.,1.-q.y*1.7),3.);
          a=ray+.8*exp(-60.*r*r); c=mix(c,vec3(1.),clamp(a,0.,1.)*.8);
        }else{
          // Somewhere in here. Nobody can say more.
          float n=soft(vec3(at*2.3,shape.z)); float rim=smoothstep(.8,.97,r)*(1.-smoothstep(.97,1.,r));
          a=.3*exp(-3.2*r*r)*(.6+.8*n)+.4*rim*step(.5,fract(atan(at.y,at.x)*3.8197));
        }
        a*=tint.a; if(a<.003)discard;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        gl_FragColor=vec4(gl_FragColor.rgb*a,0.);
      }`,
  });
  const mesh = new Mesh(geometry, skin);
  pixels(mesh, pixel);
  mesh.renderOrder = 7;
  let live = 0;
  return {
    mesh,
    begin: () => void (live = 0),
    /** `size` is half its width in metres, `turn` is from 0 to 1, and `age` from 0 to 1 for a cloud of fire. */
    add(kind: number, at: Vec3, size: number, color: Rgb, alpha: number, turn = 0, age = 0, near = 0.6) {
      if (live >= room || alpha <= 0.002 || size <= 0) return;
      place.setXYZW(live, at[0], at[1], at[2], size);
      look.setXYZW(live, color[0], color[1], color[2], alpha);
      form.setXYZW(live++, kind, turn, age, near);
    },
    end() {
      geometry.instanceCount = live;
      mesh.visible = live > 0;
      for (const list of [place, look, form]) {
        list.clearUpdateRanges();
        list.addUpdateRange(0, live * list.itemSize);
        list.needsUpdate = true;
      }
    },
    dispose() {
      geometry.dispose();
      skin.dispose();
    },
  };
}
export type Lines = ReturnType<typeof lightLines>;
export type Spots = ReturnType<typeof lightSpots>;
