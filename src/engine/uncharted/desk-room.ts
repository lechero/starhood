import { AdditiveBlending, DoubleSide, Mesh, PlaneGeometry, ShaderMaterial } from 'three';

// The room of a desk that lies over the whole deck: the dark behind what is
// shown on it, and the table it hangs over.

/** The dark behind it all, a little lighter where the thing on the desk hangs. */
export function backdrop() {
  const wall = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { wide: { value: 1 } },
    vertexShader: 'varying vec2 q; void main(){ q=uv-.5; gl_Position=vec4(position.xy,1.,1.); }',
    fragmentShader: `
      varying vec2 q; uniform float wide;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
      void main(){
        vec2 p=q*vec2(wide,1.); float d=length(p-vec2(0.,.03));
        vec3 c=mix(vec3(.026,.027,.031),vec3(.0045,.005,.006),smoothstep(0.,.78,d));
        vec2 cell=floor(p*70.); float s=hash(cell); vec2 o=fract(p*70.)-.5-.6*(vec2(hash(cell+3.),hash(cell+7.))-.5);
        c+=vec3(.55,.75,1.)*step(.972,s)*smoothstep(.09,0.,length(o))*(.1+.7*hash(cell+11.));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  }));
  wall.frustumCulled = false;
  wall.renderOrder = -2;
  return wall;
}
/** The table it hangs over: rings and a line that goes round. */
export function table(size: number) {
  const disc = new Mesh(new PlaneGeometry(2 * size, 2 * size), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { time: { value: 0 } },
    vertexShader: 'varying vec2 q; void main(){ q=(uv-.5)*2.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `
      varying vec2 q; uniform float time;
      void main(){
        float r=length(q); if(r>1.)discard;
        float a=atan(q.y,q.x), w=fwidth(r)*1.2;
        float rings=smoothstep(w,0.,abs(fract(r*5.)-.5)/5.)*.34, rim=smoothstep(w*1.3,0.,abs(r-.965));
        float ticks=step(.94,r)*step(r,.965)*smoothstep(.09,.05,abs(fract(a/6.28318*72.)-.5));
        float cross_=(smoothstep(w,0.,abs(q.x))+smoothstep(w,0.,abs(q.y)))*.16*smoothstep(1.,.5,r);
        float sweep=pow(1.-fract((a-time*.5)/6.28318),9.)*.17*smoothstep(1.,.2,r);
        float v=(rings+cross_)*smoothstep(1.05,.35,r)+rim*.3+ticks*.45+sweep;
        gl_FragColor=vec4(vec3(.506,.491,.45)*v,1.);
        #include <colorspace_fragment>
      }`,
  }));
  return disc;
}
