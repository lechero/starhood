import { DoubleSide, ShaderMaterial } from 'three';
import { stuffs } from './sculpt';

// Skin, fur, scales and shell for the figures. The clay carries a number for
// what it is made of, and the grain of each is drawn here, in metres. Light
// from inside (the lure of an anglerfish, a cyborg's eye) is the glow.
const is = (name: (typeof stuffs)[number]) => `kind==${stuffs.indexOf(name)}`;

export function flesh() {
  return new ShaderMaterial({
    vertexColors: true,
    side: DoubleSide,
    vertexShader: `
      attribute float stuff,glow;
      varying vec3 at,N,eye,paint;
      varying float emissive;
      // One stuff to a triangle: halfway from fur to shell is not a third thing.
      flat varying float kindly;
      varying vec3 up;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        at=position;eye=-p.xyz;paint=color;emissive=glow;kindly=stuff;up=normal;
        N=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 at,N,eye,paint,up;
      varying float emissive;
      flat varying float kindly;
      float hash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float noise(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(
          mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
      }
      // Overlapping plates: x is the shade of the plate, y how near its rim.
      vec2 cells(vec3 p){
        vec3 i=floor(p),f=fract(p);
        float near=9.,next=9.,id=0.;
        for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
          vec3 g=vec3(x,y,z),c=i+g;
          vec3 o=.5+.38*(vec3(hash(c),hash(c+7.3),hash(c+13.1))-.5);
          float d=length(g+o-f);
          if(d<near){next=near;near=d;id=hash(c+3.7);}else next=min(next,d);
        }
        return vec2(id,next-near);
      }
      void main(){
        int kind=int(floor(kindly+.5));
        vec3 v=normalize(eye),n=normalize(N);
        if(dot(n,v)<0.)n=-n;
        vec3 base=paint;
        float gloss=.16,tight=22.,soft=.35,fuzz=0.;
        float far=clamp(length(fwidth(at))*260.,0.,1.);
        float bump=0.;
        if(${is('skin')}){
          base*=.93+.14*noise(at*55.);
          bump=noise(at*230.)*.35;
          gloss=.2;tight=18.;soft=.5;
        }else if(${is('fur')}){
          // Hairs lie down the body, so the grain is long that way.
          vec3 lie=at*vec3(420.,420.,70.)+4.*vec3(noise(at*14.),noise(at*14.+5.),noise(at*11.+9.));
          float hair=noise(lie)*.65+noise(lie*2.3)*.35;
          base*=mix(.62+.68*hair,.95,far);
          base*=.88+.22*noise(at*13.);
          bump=hair*.9;gloss=.07;tight=9.;soft=.6;fuzz=.55;
        }else if(${is('scales')}){
          vec2 c=cells(at*vec3(62.,62.,46.));
          base*=mix(.72+.42*c.x,.93,far);
          base*=mix(smoothstep(.0,.16,c.y)*.42+.6,.95,far);
          bump=smoothstep(0.,.3,c.y)*1.2;gloss=.42;tight=30.;soft=.25;
        }else if(${is('shell')}){
          base*=.9+.2*noise(at*34.);
          vec3 hue=.5+.5*cos(6.2832*(vec3(0.,.2,.42)+.9*(1.-abs(dot(n,v)))+at.z*.5));
          base=mix(base,base*.55+hue*.16,.45);
          bump=noise(at*120.)*.2;gloss=1.;tight=70.;soft=.12;
        }else if(${is('cloth')}){
          float weave=sin(at.z*1900.)*sin((at.x+at.y)*1900.);
          base*=mix(.93+.1*weave,.95,far)*(.88+.22*noise(at*vec3(19.,19.,7.)));
          bump=noise(at*vec3(26.,26.,8.))*1.;gloss=.05;tight=8.;soft=.4;
        }else if(${is('metal')}){
          base*=.86+.2*noise(at*vec3(30.,30.,260.));
          gloss=1.25;tight=48.;soft=.1;
        }else if(${is('eye')}){
          gloss=2.2;tight=160.;soft=.2;
        }else{
          base*=.8+.3*noise(at*vec3(90.,90.,22.));
          gloss=.5;tight=36.;soft=.25;
        }
        // The grain leans the normal a little: enough to catch the light.
        vec3 dx=dFdx(eye),dy=dFdy(eye);
        float hx=dFdx(bump),hy=dFdy(bump);
        vec3 r1=cross(dy,n),r2=cross(n,dx);
        float det=dot(dx,r1);
        vec3 lean=sign(det)*(hx*r1+hy*r2)*.0016*(1.-far);
        n=normalize(abs(det)*n+lean);
        vec3 key=normalize(vec3(.62,.62,.52)),fill=normalize(vec3(-.8,.1,.5)),back=normalize(vec3(-.35,.5,-.8));
        // Light runs a little way under the skin, so the edge of night is red.
        float wrap=(dot(n,key)+soft)/(1.+soft);
        vec3 lit=vec3(1.18,1.05,.9)*max(0.,wrap)+vec3(.09,.02,.01)*soft*smoothstep(-.3,.25,dot(n,key));
        lit+=vec3(.16,.24,.4)*max(0.,dot(n,fill)*.6+.4);
        lit+=vec3(.09,.105,.15)*(.6+.4*up.z);
        // Feet stand in their own shade.
        lit*=.62+.38*smoothstep(-.02,.42,at.z);
        float facing=max(0.,dot(n,v));
        float edge=pow(1.-facing,3.);
        vec3 rgb=base*lit;
        rgb+=vec3(1.,.93,.82)*gloss*.55*pow(max(0.,dot(reflect(-v,n),key)),tight);
        rgb+=vec3(.5,.66,.95)*gloss*.2*pow(max(0.,dot(reflect(-v,n),fill)),tight*.5);
        rgb+=(vec3(.42,.6,1.)*(.55*max(0.,dot(n,back))+.13)+base*fuzz)*edge;
        rgb+=paint*emissive;
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  });
}
