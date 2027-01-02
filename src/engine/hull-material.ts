import { BufferAttribute, BufferGeometry, Color, DoubleSide, ShaderMaterial } from 'three';
import type { HullMesh } from '../lib/flight/ship-model';
// The finish of the class hulls, which carry a normal and a glow at each
// corner. Lit like Aurora and the canon fleet: a warm grazing key, a cool
// fill, plate seams that stay fixed on the hull and fade as it draws away,
// and lamps, glass and drive beds that shine whatever the sun does.
const smoothVertex = `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 attribute float glow;
 varying vec3 local,paint,N,eye;
 varying float emissive;
 void main(){
   vec4 place=vec4(position,1.);
   vec3 side=normal;
   paint=color; emissive=glow;
   #ifdef USE_INSTANCING
   place=instanceMatrix*place;
   side=mat3(instanceMatrix)*side;
   #endif
   #ifdef USE_INSTANCING_COLOR
   paint*=instanceColor;
   #endif
   vec4 p=modelViewMatrix*place;
   local=position; eye=-p.xyz;
   N=normalMatrix*side;
   gl_Position=projectionMatrix*p;
   #include <logdepthbuf_vertex>
 }`;
const smoothFragment = `
 #include <logdepthbuf_pars_fragment>
 varying vec3 local,paint,N,eye;
 varying float emissive;
 float hash(vec2 p){
   vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
   p3+=dot(p3,p3.yzx+33.33);
   return fract((p3.x+p3.y)*p3.z);
 }
 void main(){
   #include <logdepthbuf_fragment>
   vec3 v=normalize(eye), n=normalize(N);
   if(dot(n,v)<0.)n=-n;
   vec3 key=normalize(vec3(.62,.74,.26)), fill=normalize(vec3(-.72,.24,.68));
   float sun=max(0.,dot(n,key)), sky=max(0.,dot(n,fill));
   float edge=pow(1.-abs(dot(n,v)),3.);
   vec3 ref=reflect(-v,n);
   float spec=max(0.,dot(ref,key));
   float blue=max(0.,dot(ref,normalize(vec3(-.35,-.84,-.43))));
   vec3 light=vec3(.085,.115,.185)+vec3(.95,.86,.74)*sun+vec3(.16,.27,.46)*sky;
   // Plates run fore and aft in staggered strakes round the girth.
   vec2 st=vec2(local.x+.21*abs(local.y),abs(local.y)-local.z*.82);
   vec2 p=st/vec2(9.,4.2);
   float aa=clamp(length(fwidth(st)),.025,1.5);
   p.x+=floor(p.y)*.413;
   float id=hash(floor(p));
   vec2 d=abs(fract(p)-.5);
   vec2 e=(.5-d)*vec2(9.,4.2);
   float seam=min(e.x,e.y);
   float line=1.-smoothstep(.0,.07+.55*aa,seam);
   float bevel=1.-smoothstep(0.,.04+.48*aa,abs(seam-.14));
   float detail=1.-smoothstep(.23,1.45,aa);
   float panel=1.+detail*((id-.5)*.2-.42*line+.14*bevel);
   // Fine inset service plates appear only in close views.
   vec2 tile=st*vec2(.53,1.08);
   tile.x+=floor(tile.y)*.37;
   vec2 inset=abs(fract(tile)-.5);
   float fine=1.-smoothstep(.035,.48,aa);
   float recess=smoothstep(.43,.49,max(inset.x,inset.y));
   panel*=1.+fine*((hash(floor(tile))-.5)*.09-.11*recess);
   // Lamps and glass stay clear of the seams.
   panel=mix(panel,1.,step(.3,emissive));
   float metal=smoothstep(.03,.32,paint.r+paint.g);
   vec3 rgb=paint*light*panel;
   rgb+=mix(.035,1.,metal)*(vec3(1.,.9,.74)*(.26*pow(spec,12.)+.55*pow(spec,84.))
     +vec3(.07,.38,.82)*pow(blue,10.)+vec3(.24,.47,.77)*edge*.8);
   float glass=step(.24,paint.b)*step(paint.r*2.7,paint.b)*step(emissive,.6);
   rgb+=glass*(vec3(.11,.47,.74)*edge+vec3(.04,.18,.32)*pow(sky,5.));
   rgb+=paint*emissive;
   gl_FragColor=vec4(rgb,1.);
   #include <colorspace_fragment>
 }`;
export function hullMaterial() {
  return new ShaderMaterial({
    vertexColors: true,
    side: DoubleSide,
    vertexShader: smoothVertex,
    fragmentShader: smoothFragment,
  });
}

// One draw call for every opaque panel and hardpoint. Geometry objects
// own their GPU lifetime while the cached CPU mesh can serve several views.
export function hullGeometry(model: HullMesh) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(model.vertices, 3));
  const colors = new Float32Array(model.vertices.length),
    color = new Color();
  model.colors.forEach((value, i) => {
    color.setHex(value);
    for (let j = 0; j < 3; j++) color.toArray(colors, 9 * i + 3 * j);
  });
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setAttribute('normal', new BufferAttribute(model.normals, 3));
  geometry.setAttribute('glow', new BufferAttribute(model.glow, 1));
  return geometry;
}
