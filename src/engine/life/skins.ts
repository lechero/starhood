import { Color, DoubleSide, Vector3, FrontSide, MeshPhysicalMaterial, type Material } from 'three';
import type { Layer, Surface } from './body';

// How each kind of surface takes light. Everything is worked out in the shader
// from the place on the resting body, so there is no picture to load and the
// pattern stays put when the body moves.

type Finish = {
  rough: number;
  metal: number;
  coat: number;
  sheen: number;
  bump: number;
  under: number;
  /** A thin film that colors the shine, as on a beetle. */
  film?: number;
};
const finishes: Record<Surface, Finish> = {
  skin: { rough: 0.52, metal: 0, coat: 0, sheen: 0.25, bump: 0.5, under: 1 },
  scales: { rough: 0.46, metal: 0, coat: 0.12, sheen: 0, bump: 1, under: 0.35 },
  hide: { rough: 0.62, metal: 0, coat: 0, sheen: 0.15, bump: 1, under: 0.6 },
  chitin: { rough: 0.3, metal: 0, coat: 0.7, sheen: 0, bump: 0.7, under: 0.15, film: 0.85 },
  fur: { rough: 0.9, metal: 0, coat: 0, sheen: 0, bump: 0.6, under: 0.35 },
  feathers: { rough: 0.72, metal: 0, coat: 0, sheen: 0.1, bump: 0.5, under: 0.2 },
  cloth: { rough: 0.95, metal: 0, coat: 0, sheen: 0.12, bump: 1, under: 0 },
  metal: { rough: 0.36, metal: 0.85, coat: 0, sheen: 0, bump: 0.5, under: 0 },
  horn: { rough: 0.38, metal: 0, coat: 0.25, sheen: 0, bump: 0.6, under: 0.2 },
  glass: { rough: 0.08, metal: 0.1, coat: 1, sheen: 0, bump: 0, under: 0 },
};

const noise = `
float hash3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
vec3 hash33(vec3 p){ p=fract(p*vec3(.1031,.1030,.0973)); p+=dot(p,p.yxz+33.33); return fract((p.xxy+p.yxx)*p.zyx); }
float soft(vec3 p){
  vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
    mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
}
// Distance to the nearest and the second cell, and a number for the nearest.
vec3 cells(vec3 p){
  vec3 i=floor(p),f=fract(p); vec3 o=vec3(9.,9.,0.);
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){
    vec3 g=vec3(a,b,c),h=hash33(i+g),r=g+.16+.68*h-f; float d=dot(r,r);
    if(d<o.x){o.y=o.x;o.x=d;o.z=h.x;}else if(d<o.y)o.y=d;
  }
  return vec3(sqrt(o.xy),o.z);
}`;

/** The height of the surface in meters at a place on the resting body, and what it does to the color. */
const relief: Record<Surface, string> = {
  skin: `
    float pores=soft(p*1500.),lines=soft(p*vec3(420.,170.,420.));
    float h=.00016*pores+.00022*lines+.0006*soft(p*90.);
    tone=.93+.1*soft(p*38.)+.05*pores;`,
  hide: `
    float r=soft(p*vec3(210.,120.,210.)),q=soft(p*520.);
    float h=.0011*abs(r-.5)+.0004*q;
    tone=.84+.3*abs(r-.5)+.1*q;`,
  scales: `
    vec3 c=cells(p/uGrain); float rim=smoothstep(.02,.34,c.y-c.x);
    float h=uGrain*(.17*rim*(1.-.5*c.x)+.05*soft(p*900.));
    tone=(.42+.58*rim)*(.8+.4*c.z);
    lustre=.22*rim-.1;`,
  chitin: `
    // Wax over scattered pits, with lines of growth across the grain.
    float along=dot(p,normalize(vFlow+1e-5));
    float pit=1.-smoothstep(.08,.24,cells(p*330.).x);
    float bands=soft(vec3(along/uGrain,p.x*9.,p.z*9.)),growth=soft(vec3(along*760.,p.x*16.,p.z*16.));
    float swell=soft(p*70.);
    float h=near*(.00006*growth-.0001*pit)+.0004*bands+.0005*swell;
    tone=.86+.16*bands+.05*growth-.2*pit*near;
    lustre=.1*bands+.12*(swell-.5)-.1*pit*near;`,
  fur: `
    float h=.0012*soft(p*vec3(560.,190.,560.));
    tone=.8+.3*soft(p*vec3(230.,60.,230.));`,
  feathers: `
    float h=.0009*soft(p*vec3(300.,110.,300.));
    tone=.8+.3*soft(p*110.);`,
  cloth: `
    vec3 w=p*4700.; float weave=(sin(w.x)*sin(w.y)+sin(w.z)*sin(w.y+1.6))*fine;
    float slub=soft(p*vec3(900.,2600.,900.)),fold=soft(p*vec3(23.,41.,23.)/uGrain);
    float h=.00007*weave+.00009*slub*near+.0016*uGrain*fold;
    tone=.88+.07*weave+.1*slub+.08*fold;`,
  metal: `
    float brushed=soft(p*vec3(2600.,120.,2600.)),worn=soft(p*46.);
    float h=.00004*brushed;
    tone=.9+.1*brushed+.12*(worn-.5);
    lustre=.25*(worn-.5);`,
  horn: `
    float along=dot(p,normalize(vFlow+1e-5));
    float rings=soft(vec3(along*240.,0.,0.)),grain=soft(p*vec3(700.,90.,700.));
    float h=.0003*rings+.00016*grain;
    tone=.78+.26*rings+.1*grain;`,
  glass: `
    float h=0.;`,
};

export type SkinOptions = {
  layer: Pick<Layer, 'surface' | 'grain' | 'gloss' | 'coat' | 'lie' | 'sag' | 'trim'>;
  /** Where the main light comes from, in the space of the camera. */
  key: { value: { x: number; y: number; z: number } };
  /** Loose hair or feathers rather than the skin itself. */
  loose?: boolean;
  /** For fur: how far out this shell sits, 0 to 1. */
  shell?: number;
};

export function skinMaterial({ layer, key, loose, shell }: SkinOptions): MeshPhysicalMaterial {
  const { surface, gloss = 0.5 } = layer,
    f = finishes[surface];
  const furry = surface === 'fur',
    hairs = shell !== undefined,
    // Loose hair takes no trim. A loose feather does, and knows itself by `vLeaf`.
    bare = hairs || (!!loose && surface !== 'feathers');
  const material = new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: Math.min(1, Math.max(0.05, f.rough + (0.5 - gloss) * 0.5)),
    metalness: f.metal,
    clearcoat: f.coat * (0.5 + gloss),
    clearcoatRoughness: 0.28,
    specularIntensity: furry ? 0.15 + 0.35 * gloss : 1,
    sheen: f.sheen,
    sheenRoughness: 0.5,
    sheenColor: new Color(0.55, 0.6, 0.68),
    iridescence: f.film ?? 0,
    iridescenceIOR: 1.7,
    iridescenceThicknessMaximum: 330,
    side: loose ? DoubleSide : FrontSide,
    alphaToCoverage: hairs || (!!loose && surface === 'feathers'),
  });
  material.defines = {
    ...material.defines,
    ...(loose ? { LOOSE: 1 } : {}),
    ...(hairs ? { SHELL: 1 } : {}),
    ...(furry ? { FUR: 1 } : {}),
  };
  const uniforms = {
    uGrain: { value: layer.grain ?? (surface === 'scales' ? 0.011 : surface === 'cloth' ? 1 : 0.02) },
    uCoat: { value: layer.coat ?? 0 },
    uShell: { value: shell ?? 0 },
    // Out from the skin, along it, and down.
    uLie: {
      value: new Vector3(0.08 + 0.8 * (1 - (layer.lie ?? 0.62)), 0.25 + 0.7 * (layer.lie ?? 0.62), layer.sag ?? 0),
    },
    uKey: key,
    uUnder: { value: f.under },
    uBump: { value: f.bump },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 feel; attribute vec3 flow;
        ${loose ? 'attribute vec3 leaf; varying vec3 vLeaf;' : ''}
        varying vec3 vRest,vFlow,vFeel;
        uniform float uShell,uCoat; uniform vec3 uLie;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vRest=position; vFlow=flow; vFeel=feel;
        ${loose ? 'vLeaf=leaf;' : ''}
        #ifdef SHELL
        float long_=uCoat*feel.y;
        transformed+=normal*long_*uLie.x*(uShell-.35*uShell*uShell)+flow*long_*uLie.y*(.25*uShell+.75*uShell*uShell);
        transformed.y-=long_*uLie.z*uShell*uShell;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vRest,vFlow,vFeel;
        ${loose ? 'varying vec3 vLeaf;' : ''}
        uniform float uGrain,uCoat,uShell,uUnder,uBump; uniform vec3 uKey;
        ${noise}
        float relief(vec3 p,float near,float fine,out float tone,out float lustre){
          tone=1.; lustre=0.;
          ${relief[surface]}
          return h;
        }
        float line(float d,float wide){ float w=fwidth(d); return 1.-smoothstep(wide*.5-w*.5,wide*.5+w*.7,abs(d)); }
        void trim(vec3 p,inout vec3 c,inout float shine,inout float raised){
          ${bare ? '' : (layer.trim ?? '')}
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec3 pdx=dFdx(vRest),pdy=dFdy(vRest);
        float pixel=length(pdx)+length(pdy);
        // Fine grain fades before it can shimmer.
        float near=1.-smoothstep(.0006,.0022,pixel);
        float fine=1.-smoothstep(.00012,.0005,pixel);
        float tone,lustre,t0,l0,shine=0.,raised=0.;
        float h0=relief(vRest,near,fine,tone,lustre);
        #if defined(SHELL)
        // Strands stand on a fixed place of the skin, so they line up from shell to shell.
        float thick=soft(vRest*vec3(820.,820.,820.))*.62+soft(vRest*vec3(1900.))*.38;
        float tuft=soft(vRest*85.);
        float cut=uShell*(.34+.5*(1.-tuft))+.3;
        // Strands thinner than a pixel would sparkle. From afar a layer covers
        // as much as its strands would on average, in locks wide enough to see.
        float far=smoothstep(.0007,.0024,pixel),lock=soft(vRest*vec3(230.,120.,230.));
        thick=mix(thick,.3+.3*lock,far);
        float wide=mix(.05+pixel*20.,.16,far);
        float strand=smoothstep(cut-wide,cut+wide+.02*(1.-far),thick);
        if(strand<.02||vFeel.y<.03)discard;
        diffuseColor.a=strand;
        // The gaps between them are dark, and from afar that darkness is part of the color.
        diffuseColor.rgb*=(.3+.72*uShell)*mix(.74+.44*soft(vRest*vec3(260.)),.34+.5*lock,far)*(.82+.3*tuft);
        #elif defined(LOOSE)
        #ifdef FUR
        diffuseColor.rgb*=mix(.42,1.02,vLeaf.y)*(.72+.4*vLeaf.z);
        #else
        // The vane ends in a round tip. Barbs run out and forward from the shaft.
        float x_=abs(vLeaf.x),y_=vLeaf.y,long_=uCoat*vFeel.y;
        float blunt=clamp(.055/max(long_,.02),.3,.5),t_=max(0.,(y_-1.+blunt)/blunt);
        float rim=1.-sqrt(x_*x_+t_*t_);
        float torn=.05*(soft(vec3(y_*9.,vLeaf.x*2.,vLeaf.z*91.))-.5);
        rim+=torn; float cut=fwidth(rim)+.001;
        diffuseColor.a=smoothstep(0.,cut,rim); if(diffuseColor.a<.03)discard;
        float barb=.5+.5*sin((y_*clamp(long_*1100.,9.,150.)-x_*clamp(long_*160.,3.,9.)+vLeaf.z*9.)*3.1416);
        float shaft=1.-smoothstep(.02,.02+max(.05,fwidth(vLeaf.x)),x_);
        // Dark where the feather above lies on it, and thin and pale at the rim.
        diffuseColor.rgb*=mix(.4,1.1,smoothstep(.12,.7,y_))*mix(1.,.9+.16*barb,near)*(1.+.3*shaft*near);
        float edge_=1.-smoothstep(.02,.16,min(rim,1.3*(1.-x_)));
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.3+.012,.55*edge_*smoothstep(.45,.8,y_));
        trim(vRest,diffuseColor.rgb,shine,raised);
        // Where the coat shines, its color turns with the light.
        float turn_=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),1.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*mix(vec3(.75,1.25,1.15),vec3(1.25,.8,1.6),turn_),clamp(vFeel.z,0.,1.));
        #endif
        #else
        diffuseColor.rgb*=tone;
        trim(vRest,diffuseColor.rgb,shine,raised);
        lustre+=.45*shine;
        #ifdef FUR
        diffuseColor.rgb*=mix(1.,.45,smoothstep(.02,.2,vFeel.y));
        #endif
        #endif`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor-lustre-.45*vFeel.z,.04,1.);`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        #ifdef LOOSE
        // A hair takes light like the skin it grows from, whichever side we see.
        normal=normalize(vNormal);
        #endif
        #if !defined(LOOSE)&&!defined(SHELL)
        {
          float dx=relief(vRest+pdx,near,fine,t0,l0)-h0+dFdx(raised),dy=relief(vRest+pdy,near,fine,t0,l0)-h0+dFdy(raised);
          vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
          vec3 r1=cross(sy,normal),r2=cross(normal,sx);
          float det=dot(sx,r1);
          vec3 grad=sign(det)*(dx*r1+dy*r2)*uBump*(1.-smoothstep(.002,.007,pixel)*.75);
          normal=normalize(abs(det)*normal-grad);
        }
        #endif`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        {
          // Light that comes back out of the skin: warm where the shade begins.
          float face=dot(normal,normalize(uKey));
          float wrap=smoothstep(-.55,.5,face)-max(face,0.);
          vec3 warm=diffuseColor.rgb*mix(vec3(1.),vec3(1.25,.62,.45),.75);
          reflectedLight.directDiffuse+=warm*max(wrap,0.)*uUnder*.32*vFeel.x;
        }`,
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        float open_=mix(.12,1.,vFeel.x);
        reflectedLight.indirectDiffuse*=open_; reflectedLight.indirectSpecular*=open_*open_;
        reflectedLight.directDiffuse*=mix(.55,1.,vFeel.x); reflectedLight.directSpecular*=mix(.3,1.,vFeel.x);`,
      );
  };
  material.customProgramCacheKey = () => [surface, !!loose, hairs, bare ? '' : layer.trim].join();
  return material;
}

/** Glossy eyes. The pattern is drawn about the local +Z of the ball. */
export function eyeMaterial(o: { iris: number; white: number; pupil: string; size: number }): Material {
  const material = new MeshPhysicalMaterial({ roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.03 });
  const kind = ['round', 'slit', 'bar', 'none', 'facets'].indexOf(o.pupil);
  const uniforms = {
    uIris: { value: new Color(o.iris) },
    uWhite: { value: new Color(o.white) },
    uSize: { value: o.size },
    uKind: { value: kind },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBall;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBall=normalize(position);');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vBall; uniform vec3 uIris,uWhite; uniform float uSize; uniform int uKind;
        ${noise}`,
      )
      .replace(
        '#include <color_fragment>',
        `
        vec3 b=normalize(vBall); float r=acos(clamp(b.z,-1.,1.))/(1.5708*uSize),a=atan(b.y,b.x);
        vec2 q=b.xy/sin(1.5708*uSize*.98);
        if(uKind==4){
          // Small six-sided lenses, each with a light of its own.
          vec3 c=cells(b*15.); float rim=smoothstep(.03,.2,c.y-c.x);
          diffuseColor.rgb=mix(uIris*.12,mix(uIris,uWhite,.35*c.z+.25*max(b.y,0.)),rim);
        }else{
          float fibre=.62+.5*soft(vec3(cos(a)*9.,sin(a)*9.,r*2.2))+.3*soft(vec3(cos(a)*26.,sin(a)*26.,r*3.));
          vec3 iris=uIris*fibre*mix(1.35,.55,smoothstep(.35,.96,r));
          float hole=uKind==0?length(q)/.36:uKind==1?length(q*vec2(5.6,1.12)):uKind==2?length(q*vec2(1.15,4.6)):9.;
          iris=mix(vec3(.004),iris,smoothstep(.92,1.06,hole));
          vec3 white=uWhite*(.94-.2*smoothstep(1.,2.2,r))*vec3(1.,.97,.95);
          diffuseColor.rgb=mix(iris,white,smoothstep(.95,1.05,r));
        }`,
      );
  };
  material.customProgramCacheKey = () => 'eye';
  return material;
}
