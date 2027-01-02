import { Data3DTexture, DoubleSide, Matrix4, MeshPhysicalMaterial, RedFormat, Vector3, type Object3D } from 'three';
import type { Clutter } from './clutter';
import type { Hollows } from './hollows';
import { burned, flickering, hidden, markPars, markUniforms, type Marks } from './marks';

// The finish a ship wears in the encyclopedia: painted armor that takes light
// as metal does, with plating in its true size. A plate is as many meters on a
// frigate as on a dreadnought, so the eye can tell the two apart.

/** Lengths and widths of the plating in meters, large to small. */
const PLATES = [
  [310, 92],
  [84, 30],
  [23, 8.8],
  [6.2, 2.5],
  [1.7, 0.72],
] as const;

export type Finish = {
  metres: number;
  /** Modeling units to a meter. A hull spans 400 of them unless told otherwise. */
  unit?: number;
  /** Lamps on the plating: how many, 0 to 1, and their color in linear light. */
  lamps?: number;
  lampColor?: readonly [number, number, number];
  /** How much of the plating lies open to the machinery, 0 to 1. */
  open?: number;
  /** Dirt, streaks and worn edges, 0 to 1. At 0 no bare metal shows at all. */
  worn?: number;
  /** How plainly the plates show: 1 is armor in sheets, 0 a poured shell. */
  plated?: number;
  /** One machine and no hull: a few large panels, and none of the small plates that would look like bricks. */
  machine?: boolean;
  /** A shell that was grown. It has no plates and no seam. */
  grown?: boolean;
  /** How deep the seams and housings are cut: 1 is their true depth. */
  relief?: number;
  /** How much of a shine lies on the paint, 0 to 1. Black paint needs one, or nobody sees the ship. */
  gloss?: number;
  /** What stands on the plating. */
  clutter?: Clutter;
  /**
   * Her faces are wound either way, as a part and its mirror image often are.
   * A shadow is looked up a little way out from the skin, and for a face wound
   * inside out that is under it: a marking would lie in the shade of the hull.
   */
  loose?: boolean;
} & Marks;

/** How a fleet keeps its ships. */
export type Coat = Omit<Finish, 'metres' | 'unit' | keyof Marks>;
const glsl = (n: number) => (Number.isInteger(n) ? n.toFixed(1) : String(n));

export function finishMaterial({
  metres,
  unit = 400 / metres,
  lamps = 0.25,
  lampColor = [1, 0.86, 0.62],
  open = 0.5,
  worn = 0.5,
  plated = 1,
  machine = false,
  grown = false,
  gloss = 0,
  relief = 1,
  loose = false,
  scarred = false,
  hides = false,
  flickers = false,
}: Finish) {
  // A shuttle is a pressed shell. She has fine seams and no armor plate.
  const heavy = machine ? 0.45 : plated * Math.min(1, Math.max(0.22, (metres - 10) / 130));
  // The largest plates that still fit the ship a few times, and all below them.
  const first = PLATES.findIndex(([long]) => long < metres / 5.5),
    sizes = grown
      ? []
      : machine
        ? [[metres * 0.46, metres * 0.21]]
        : PLATES.slice(first < 0 ? PLATES.length - 1 : first);
  const material = new MeshPhysicalMaterial({
    vertexColors: true,
    side: DoubleSide,
    roughness: 0.5,
    metalness: 0.5,
    clearcoat: gloss,
    clearcoatRoughness: 0.3,
  });
  const blank = new Data3DTexture(new Uint8Array([0]), 1, 1, 1);
  blank.format = RedFormat;
  blank.unpackAlignment = 1;
  blank.needsUpdate = true;
  const uniforms = {
    hollow: { value: blank as Data3DTexture },
    hollowLo: { value: new Vector3() },
    hollowSize: { value: new Vector3(1, 1, 1) },
    hollowCell: { value: 0 },
    hollowHome: { value: new Matrix4() },
    ...markUniforms(),
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute float glow; uniform mat4 hollowHome; uniform float flicker;
        varying vec3 vPlace,vShip,vFace,vOut; varying float vGlow;`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          // The pattern stays with the part, and the shade with the ship.
          mat4 home=hollowHome*modelMatrix;
          #ifdef USE_INSTANCING
          home=home*instanceMatrix;
          vPlace=transformed*length(home[0].xyz)+home[3].xyz*.37;
          #else
          vPlace=transformed*length(home[0].xyz);
          #endif
          vFace=objectNormal; vShip=(home*vec4(transformed,1.)).xyz; vOut=mat3(home)*objectNormal; vGlow=glow;${flickers ? flickering : ''}
        }`,
      )
      .replace(
        '#include <shadowmap_vertex>',
        `${loose ? 'if(dot(transformedNormal,mvPosition.xyz)>0.)transformedNormal=-transformedNormal;' : ''}
        #include <shadowmap_vertex>`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vPlace,vShip,vFace,vOut; varying float vGlow;
        uniform highp sampler3D hollow; uniform vec3 hollowLo,hollowSize; uniform float hollowCell;${scarred || hides ? markPars : ''}
        float hash(vec2 p){ vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973)); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float hash(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
        float soft(vec3 p){
          vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
          return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
            mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
        }
        // One size of plating at a point: the number of its plate, the dark of the
        // seam, how far the seam is, the slope of the edge and the way from its middle.
        struct Plate{ float id,line,seam; vec2 slope,off; };
        Plate plating(vec2 st,vec2 size,float seed,float px){
          float row=floor(st.y/size.y+seed);
          vec2 p=vec2(st.x/size.x+hash(vec2(row,seed*7.))*3.,st.y/size.y+seed);
          float id=hash(vec2(floor(p.x),row)+seed*31.7);
          vec2 room=size;
          // Some plates are cut in two, one way or the other.
          if(id>.62){ p.x*=2.; room.x*=.5; id=hash(vec2(floor(p.x)+91.,row)+seed*13.); }
          else if(id>.42){ p.y*=2.; room.y*=.5; id=hash(vec2(floor(p.x),floor(p.y)+57.)+seed*17.); }
          vec2 f=fract(p)-.5,e=(.5-abs(f))*room;
          Plate one; one.id=id; one.off=f*room; one.seam=min(e.x,e.y);
          float wide=${machine ? '.006' : '.017'}*size.y,edge=max(wide*2.6,px*1.6);
          one.line=(1.-smoothstep(wide*.6,wide+px*1.2,one.seam))*min(1.,1.6*wide/px+.12);
          // The edge rolls down to the seam, and no two plates lie quite level.
          float t=min(1.,one.seam/edge);
          one.slope=(e.x<e.y?vec2(-sign(f.x),0.):vec2(0.,-sign(f.y)))*${machine ? '.02' : '.078'}*size.y/edge*t*(1.-t);
          one.slope+=(vec2(fract(id*57.3),fract(id*91.7))-.5)*.018;
          return one;
        }
        // Boxes, pipes and housings where the armor lies open.
        vec2 works(vec2 st,float px){
          float h=0.,shade=1.; vec2 size=vec2(3.4,1.5)*${glsl(unit)};
          for(int i=0;i<3;i++){
            float seen=1.-smoothstep(.12,.5,px/size.y);
            if(seen<=0.)break;
            float row=floor(st.y/size.y); vec2 p=vec2(st.x/size.x+hash(vec2(row,float(i)*3.7))*5.,st.y/size.y);
            float id=hash(floor(p)+float(i)*47.); vec2 f=abs(fract(p)-.5);
            float soft_=px/size.y,box=(1.-smoothstep(.36+.1*id-soft_,.36+.1*id+soft_,max(f.x,f.y*.94)))*step(.3,id);
            h+=seen*box*size.y*.22*id; shade*=mix(1.,.55+.75*id*box,seen*.8);
            size*=vec2(.38,.42); st=st.yx+3.1;
          }
          return vec2(h,shade);
        }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        const float unit=${glsl(unit)};
        bool stone=vGlow<-.5; float lit=max(0.,vGlow);
        vec3 paint=diffuseColor.rgb,face=abs(normalize(vFace));
        // Lay the pattern on from the side that a face looks to.
        vec2 st=face.z>.62?vPlace.xy:face.y>.5?vPlace.xz+vec2(17.,5.):vPlace.yz+vec2(3.,41.);
        float px=max(length(dFdx(vPlace)),length(dFdy(vPlace)))+1e-6;
        float bump=0.,tone=1.,rough=0.,wear=0.,works_=0.; vec2 slope=vec2(0.);
        bool glass=paint.b>.24&&paint.b>paint.r*2.7&&lit<.6;
        vec3 lampLight=vec3(0.);
        if(stone){
          float a=soft(vPlace*.16),b=soft(vPlace*.43),c=soft(vPlace*1.7),d=soft(vPlace*5.1);
          float near=1.-smoothstep(.2,2.,px);
          bump=1.5*a+.7*b+near*(.3*c+.1*d); tone=.55+.5*a+.3*b+near*.24*(c-.5); rough=.42;
        }else if(!glass){
          float dim=1.-smoothstep(.4,1.2,lit),seen; Plate plate;
          // A gun is one casting. It has a few fine seams and no armor belts.
          #ifdef USE_INSTANCING
          const float part=.45;
          #else
          const float part=1.;
          #endif
          ${sizes
            .map(
              ([long, wide], i) => `
          seen=dim*${long > 5 ? 'step(.9,part)*' : 'part*'}(1.-smoothstep(.1,.42,px/${glsl(wide * unit)}));
          if(seen>0.){
            plate=plating(st,vec2(${glsl(long)},${glsl(wide)})*unit,${glsl(i * 1.37 + 0.31)},px);
            tone*=1.+seen*${glsl(heavy)}*((plate.id-.5)*${glsl([0.3, 0.26, 0.24, 0.18, 0.13][Math.min(4, i)])}-${glsl([0.62, 0.62, 0.58, 0.46, 0.36][Math.min(4, i)])}*plate.line);
            rough+=seen*(plate.id-.5)*${glsl([0.2, 0.2, 0.18, 0.12, 0.08][Math.min(4, i)])};
            slope+=seen*${glsl(0.4 + 0.6 * heavy)}*plate.slope;
            wear=max(wear,seen*(1.-smoothstep(0.,${glsl(wide * unit * 0.07)}+px,plate.seam))*${glsl(1 - 0.12 * i)});
            ${
              i === Math.min(1, sizes.length - 2)
                ? `if(fract(plate.id*7.31)<${glsl(0.17 * open)}){
              float lid=smoothstep(${glsl(wide * unit * 0.05)},${glsl(wide * unit * 0.09)},plate.seam)*seen;
              vec2 w=works(st,px);
              works_=lid; bump+=lid*(w.x-${glsl(wide * unit * 0.05)}); tone*=mix(1.,.5*w.y,lid); rough+=.12*lid;
            }`
                : ''
            }
            ${
              long < 40 && long > 7
                ? `if(fract(plate.id*13.7)>${glsl(1 - 0.3 * lamps)}){
              float r=.24*unit,R=max(r,px*.8);
              lampLight+=vec3(${lampColor.map(glsl).join()})*(1.-smoothstep(R*.6,R,length(plate.off)))*min(1.,1.3*r/R)*dim;
            }`
                : ''
            }
          }`,
            )
            .join('')}
          // Streaks along the hull, and grime that gathers.
          float grime=soft(vPlace*vec3(.05,.34,.34))*.55+soft(vPlace*vec3(.022,.12,.12)+9.)*.45;
          float close=1.-smoothstep(.05,.9,px);
          grime=mix(grime,grime*.72+.28*soft(vPlace*vec3(.6,2.4,2.4)),close);
          tone*=1.-${glsl(0.62 * worn)}*smoothstep(.42,.86,grime)*dim;
          rough+=${glsl(0.3 * worn)}*(grime-.45);
          wear*=smoothstep(${glsl(0.86 - 0.34 * worn)},1.,soft(vPlace*vec3(.5,1.1,1.1)/max(.25,unit))+.18*grime)*dim${worn ? '' : '*0.'};
        }
        float metal_=smoothstep(.02,.3,paint.r+paint.g);
        diffuseColor.rgb=mix(paint*tone,vec3(.46,.48,.5),.55*wear);
        if(lit>.6)diffuseColor.rgb*=.3;${scarred ? burned : ''}`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor=glass?.06:clamp(.5+rough-.16*wear+(stone?.4:0.)${scarred ? '+.5*burnt' : ''},.16,1.);`,
      )
      .replace(
        '#include <metalnessmap_fragment>',
        `float metalnessFactor=stone||glass?0.:mix(.1,.42,metal_)+.5*wear-.1*works_;${scarred ? 'metalnessFactor*=1.-burnt;' : ''}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `{
          vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);
          vec3 r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1);
          vec3 rise=face.z>.62?vec3(slope,0.):face.y>.5?vec3(slope.x,0.,slope.y):vec3(0.,slope);
          vec3 grad=${relief === 1 ? '' : glsl(relief) + '*'}sign(det)*((dFdx(bump)+dot(rise,dFdx(vPlace)))*r1+(dFdy(bump)+dot(rise,dFdy(vPlace)))*r2);
          float most=.9*abs(det)/max(length(grad),1e-9);
          normal=normalize(abs(det)*normal-grad*min(1.,most));
          // Relief smaller than a pixel makes a face dull, not sparkling.
          vec3 turn=fwidth(normal); float spread=min(.35,.5*dot(turn,turn));
          roughnessFactor=sqrt(min(1.,roughnessFactor*roughnessFactor+spread));
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `totalEmissiveRadiance+=paint*lit*1.7+lampLight*2.2${scarred ? '+ember' : ''};`,
      )
      .replace(
        '#include <aomap_fragment>',
        `if(hollowCell>0.){
          vec3 out_=normalize(gl_FrontFacing?vOut:-vOut);
          vec3 side=normalize(abs(out_.z)<.9?vec3(out_.y,-out_.x,0.):vec3(0.,out_.z,-out_.y)),up=cross(out_,side);
          float shut=0.; vec3 at;
          for(int i=0;i<4;i++){
            float r=hollowCell*2.1*exp2(float(i)),lod=float(i)+.45;
            at=(vShip+out_*r*1.15-hollowLo)/hollowSize; shut+=.42*textureLod(hollow,at,lod).r;
            for(int j=0;j<4;j++){
              vec3 d=normalize(out_+1.05*(j<2?side:up)*((j&1)==0?1.:-1.));
              at=(vShip+d*r*1.35-hollowLo)/hollowSize; shut+=.2*max(0.,textureLod(hollow,at,lod).r-.05);
            }
          }
          float free=exp(-1.5*shut);
          reflectedLight.indirectDiffuse*=free; reflectedLight.indirectSpecular*=free*free;
          reflectedLight.directDiffuse*=mix(.62,1.,free); reflectedLight.directSpecular*=mix(.4,1.,free);
        }`,
      )
      .replace('#include <opaque_fragment>', `${hides ? hidden : ''}\n#include <opaque_fragment>`);
  };
  material.customProgramCacheKey = () =>
    ['finish', metres, unit, lamps, lampColor, open, worn, plated, machine, grown, relief, loose, scarred, hides, flickers].join();
  const free = material.dispose.bind(material);
  return Object.assign(material, {
    /** What a battle, a stealth skin or a bad lamp does to her. */
    uniforms,
    /** Lets the shade of the ship herself fall in her hollows. */
    shade({ map, lo, size, cell }: Hollows) {
      uniforms.hollow.value = map;
      uniforms.hollowLo.value.copy(lo);
      uniforms.hollowSize.value.copy(size);
      uniforms.hollowCell.value = cell;
    },
    /** Tells the finish where the root of the model stands. Without it the root is the world. */
    follow(root: Object3D) {
      root.updateMatrixWorld();
      uniforms.hollowHome.value.copy(root.matrixWorld).invert();
    },
    dispose() {
      uniforms.hollow.value.dispose();
      blank.dispose();
      free();
    },
  });
}
/** The finish on one ship. */
export type Skin = ReturnType<typeof finishMaterial>;
