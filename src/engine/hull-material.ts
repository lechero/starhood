import { BufferAttribute, BufferGeometry, Color, DoubleSide, ShaderMaterial } from 'three';
import type { HullMesh } from '../lib/flight/ship-model';
// The same flight triangles under a studio key, blue fill and rim. Panel
// seams and machining marks stay fixed in hull coordinates as it turns.
const metal = `
 #include <common>
 #include <logdepthbuf_pars_vertex>
 varying vec3 localPosition;
 varying vec3 viewPoint;
 varying vec3 paint;
 void main(){
   paint=color;
   localPosition=position;
   vec4 p=modelViewMatrix*vec4(position,1.);
   viewPoint=p.xyz;
   gl_Position=projectionMatrix*p;
   #include <logdepthbuf_vertex>
 }`;
const finish = `
 #include <logdepthbuf_pars_fragment>
 varying vec3 localPosition;
 varying vec3 viewPoint;
 varying vec3 paint;
 float noise2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
 void main(){
   #include <logdepthbuf_fragment>
   vec3 N=normalize(cross(dFdx(viewPoint),dFdy(viewPoint)));
   vec3 A=abs(normalize(cross(dFdx(localPosition),dFdy(localPosition))));
   vec2 surface=A.z>.62?localPosition.xy:A.y>.62?localPosition.xz:localPosition.yz;
   vec2 uv=surface/vec2(12.,6.5);
   uv.x+=floor(uv.y)*.37;
   float random=noise2(floor(uv));
   vec2 edge=min(fract(uv),1.-fract(uv))*vec2(12.,6.5);
   float d=min(edge.x,edge.y);
   float aa=clamp(fwidth(d),.03,.6);
   float seam=smoothstep(.04-aa,.11+aa,d);
   float bevel=1.-smoothstep(.0,.11+aa,abs(d-.21));
   float rivet=1.-smoothstep(.09,.24,length(edge-vec2(.58)));
   float matte=noise2(floor(surface*3.));
   float line=step(.90,random)*step(.18,fract(uv.x))*step(fract(uv.x),.44)*step(.35,fract(uv.y))*step(fract(uv.y),.46);
   vec3 key=normalize(vec3(.35,.88,.36));
   vec3 fill=normalize(vec3(-.9,-.35,.2));
   vec3 reflection=normalize(key+vec3(0.,0.,1.));
   float gloss=pow(max(0.,dot(N,reflection)),34.);
   float rim=pow(1.-abs(N.z),3.);
   vec3 light=vec3(.18,.26,.4)+max(0.,dot(N,key))*vec3(1.34,1.22,1.08)+
     vec3(.12,.32,.6)*max(0.,dot(N,fill));
   float panel=.77+.24*random+.07*matte;
   vec3 base=paint*panel*mix(.28,1.,seam)*(1.-.7*rivet)*(1.-.65*line);
   vec3 rgb=base*light+vec3(.72,.86,1.)*(gloss*.43+rim*.28+bevel*.09);
   if(paint.b>.82&&paint.g>.66&&paint.r<.44)rgb+=paint*.7;
   if(paint.r>.95&&paint.g<.1)rgb+=paint;
   gl_FragColor=vec4(rgb,1.);
   #include <colorspace_fragment>
 }`;

export function hullMaterial() {
  return new ShaderMaterial({ vertexColors: true, side: DoubleSide, vertexShader: metal, fragmentShader: finish });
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
  return geometry;
}
