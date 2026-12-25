import { Color, DoubleSide, ShaderMaterial, Vector2 } from 'three';
import type { Skin } from './model';

// The plating of the Expeditionary Force hulls. It is lit exactly as the rest
// of the fleet is (see auroraMaterial), so ships of all worlds can lie side by
// side. What differs from people to people is the skin itself: plates and
// seams, lacquer, a beetle's shifting colour, or a hull that is only partly
// in this space.
export function hullSkin(look: Skin = {}) {
  const [length, height] = look.plates ?? [8, 3.6];
  return new ShaderMaterial({
    vertexColors: true,
    side: DoubleSide,
    uniforms: {
      seams: { value: look.seams ?? 1 },
      plates: { value: new Vector2(length, height) },
      gloss: { value: look.gloss ?? 1 },
      sheen: { value: new Color(look.sheen ?? 0x6c94c8) },
      film: { value: look.film ?? 0 },
      phase: { value: look.phase ?? 0 },
      time: { value: 0 },
      // 0 while the drives are out, 1 while they burn.
      power: { value: 1 },
    },
    vertexShader: `
      attribute float glow;
      varying vec3 local,paint,N,eye;
      varying float emissive;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        local=position; eye=-p.xyz; paint=color; emissive=glow;
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 local,paint,N,eye;
      varying float emissive;
      uniform float seams,gloss,film,phase,time,power;
      uniform vec2 plates;
      uniform vec3 sheen;
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float hash3(vec3 p){return hash(p.xy+p.z*37.1);}
      float noise(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(
          mix(mix(hash3(i),hash3(i+vec3(1,0,0)),f.x),mix(hash3(i+vec3(0,1,0)),hash3(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hash3(i+vec3(0,0,1)),hash3(i+vec3(1,0,1)),f.x),mix(hash3(i+vec3(0,1,1)),hash3(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      void main(){
        float rim=0.;
        if(phase>0.){
          // Patches drift out of this space and back. Their edges crawl.
          float there=noise(local*.021+vec3(time*.045,-time*.03,time*.02))+.35*noise(local*.09-vec3(time*.09));
          float gone=there/1.35-(1.-phase*.62);
          if(gone>0.&&hash(gl_FragCoord.xy+floor(time*9.))<smoothstep(0.,.09,gone))discard;
          rim=smoothstep(-.1,0.,gone);
        }
        vec3 v=normalize(eye),n=normalize(N);
        if(dot(n,v)<0.)n=-n;
        vec3 key=normalize(vec3(.68,.76,.14)),fill=normalize(vec3(-.72,.24,.68));
        float facing=abs(dot(n,v));
        float sun=max(0.,dot(n,key)),sky=max(0.,dot(n,fill)),edge=pow(1.-facing,3.);
        vec3 ref=reflect(-v,n);
        float spec=max(0.,dot(ref,key));
        float under=max(0.,dot(ref,normalize(vec3(-.35,-.84,-.43))));
        vec3 light=vec3(.075,.1,.165)+vec3(.92,.82,.69)*sun+vec3(.15,.25,.43)*sky;
        // Plates in a running bond, each a shade of its own, with a bevel at
        // the seam. A finer set of hatches shows from close by.
        vec2 st=vec2(local.x+.21*abs(local.y),abs(local.y)-local.z*.82);
        float aa=clamp(length(fwidth(st)),.02,1.5)*8.5/max(plates.x,.5);
        vec2 p=st/plates;
        p.x+=floor(p.y)*.413;
        float id=hash(floor(p));
        vec2 e=(.5-abs(fract(p)-.5))*plates*(8.5/plates.x);
        float seam=min(e.x,e.y);
        float line=1.-smoothstep(0.,.07+.55*aa,seam);
        float bevel=1.-smoothstep(0.,.04+.48*aa,abs(seam-.15));
        float detail=(1.-smoothstep(.23,1.45,aa))*seams;
        float panel=1.+detail*((id-.5)*.3-.52*line+.17*bevel);
        vec2 tile=st*vec2(4.5,4.)/plates;
        tile.x+=floor(tile.y)*.37;
        vec2 inset=abs(fract(tile)-.5);
        float fine=(1.-smoothstep(.035,.48,aa))*seams;
        panel*=1.+fine*((hash(floor(tile))-.5)*.12-.14*smoothstep(.43,.49,max(inset.x,inset.y)));
        panel=mix(panel,1.,step(.3,emissive));
        vec3 base=paint;
        if(film>0.){
          // The colour turns with the angle, as on a beetle or on oil.
          vec3 hue=.5+.5*cos(6.2832*(vec3(0.,.17,.4)+1.15*(1.-facing)+.0019*local.x+.006*local.z));
          base=mix(paint,paint*.35+hue*(.16+.75*dot(paint,vec3(.3,.5,.2))),film*step(emissive,.3));
        }
        float metal=smoothstep(.02,.26,paint.r+paint.g+paint.b*.5);
        vec3 rgb=base*light*panel;
        rgb+=gloss*mix(.05,1.,metal)*(vec3(1.,.9,.74)*(.26*pow(spec,12.)+.6*pow(spec,80.))+sheen*.55*pow(under,10.));
        rgb+=sheen*edge*(.3+.45*gloss)*mix(.35,1.,metal);
        rgb+=paint*emissive*(emissive>1.?power:1.);
        rgb+=vec3(.21,.1,.34)*rim;
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  });
}
