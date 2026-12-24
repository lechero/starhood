import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Quaternion,
  TextureLoader,
  Vector2,
  WebGLRenderer,
  SRGBColorSpace,
  Texture,
  AdditiveBlending,
} from 'three';
import { Attitude } from '../lib/flight/attitude';
import type { Course } from '../lib/flight/navigation';
import { orient as turnShip } from '../lib/flight/simulation';
import { hullKey, shipModel, type VisibleDesign } from '../lib/flight/ship-model';

import { hullGeometry, hullMaterial } from './hull-material';

const backdrop = `
 uniform sampler2D earth;
 uniform float aspect;
 uniform float loaded;
 varying vec2 tex;
 float hash(vec2 p){
   vec3 a=fract(vec3(p.xyx)*.1031);
   a+=dot(a,a.yzx+33.33);
   return fract((a.x+a.y)*a.z);
 }
 float noise(vec2 p){
   vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
   return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
 }
 float cloud(vec2 p){
   float n=0.,scale=.5;
   for(int i=0;i<5;i++){n+=scale*noise(p);p=mat2(1.6,1.24,-1.24,1.6)*p;scale*=.54;}
   return n;
 }
 void main(){
   vec2 p=(tex-.5)*vec2(aspect,1.);
   float n=cloud(p*4.+15.);
   float band=exp(-abs(p.y-p.x*.26+.15+n*.15)*5.);
   vec3 sky=vec3(.0019,.004,.010)+vec3(.009,.028,.060)*n*n*(.26+band*2.);
   for(int i=0;i<3;i++){
     vec2 q=p*(i==0?32.:i==1?77.:158.);
     float seed=hash(floor(q));
     if(seed>.93)sky+=vec3(.65,.83,1.)*pow(seed,44.)*exp(-length(fract(q)-.5)*float(58-i*16))*.92;
   }
   vec2 centre=vec2(.55*aspect,-1.16);
   vec2 q=p-centre;
   float r=length(q);
   vec3 atmosphere=vec3(.12,.48,1.)*exp(-abs(r-1.)*38.)*(.25+.75*tex.x);
   sky+=atmosphere;
   if(r<1.){
     vec3 N=vec3(q,sqrt(1.-r*r));
     vec2 uv=vec2(.52+atan(N.x,N.z)/6.283,.5+asin(N.y)/3.14159);
     float sun=max(0.,dot(N,normalize(vec3(-.58,.4,-.78))));
     vec3 land=texture2D(earth,uv).rgb;
     float clouds=smoothstep(.49,.84,cloud(uv*155.));
     vec3 surface=mix(land,vec3(.80,.9,1.),clouds*.82)*sun;
     sky=vec3(.0016,.004,.012)+surface*loaded*.6+vec3(.019,.076,.2)*sun+atmosphere+.3*atmosphere*exp(-N.z*24.);
   }
   sky*=.28+.72*smoothstep(0.,.26,tex.y);
   gl_FragColor=vec4(sky,1.);
   #include <colorspace_fragment>
 }`;

// This renderer only redraws on interaction, resize or a change to the fit.
export function portrait(canvas: HTMLCanvasElement) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false });
  const camera = new OrthographicCamera(-160, 160, 100, -100, 1, 1600);
  const scene = new Scene();
  camera.up.set(0, 0, 1);
  const material = hullMaterial();
  const attitude = new Attitude(0);
  const departure = new Quaternion();
  const ship = new Mesh(new BufferGeometry(), material);
  scene.add(ship);
  // Exhaust quads share the flight mesh's engine axes. The drive is off
  // when docked, during coasts and while the ship turns.
  const jets = new Mesh(
    new BufferGeometry(),
    new ShaderMaterial({
      transparent: true,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthWrite: false,
      uniforms: { drive: { value: 0 } },
      vertexShader: `uniform float drive;varying vec2 v;void main(){v=uv;
     vec4 origin=modelViewMatrix*vec4(position,1.);
     vec4 offset=modelViewMatrix*vec4(-uv.x*(25.+27.*drive),0.,0.,0.);
     origin.y+=uv.y*13.;gl_Position=projectionMatrix*(origin+offset);}`,
      fragmentShader: `varying vec2 v;void main(){float a=exp(-abs(v.y)*5./(1.05-v.x))*pow(1.-v.x,2.);
     gl_FragColor=vec4(.28+a,.8,1.,a);}`,
    }),
  );
  jets.visible = false;
  jets.frustumCulled = false;
  scene.add(jets);
  const lights = new Mesh(
    new BufferGeometry(),
    new ShaderMaterial({
      transparent: true,
      blending: AdditiveBlending,
      side: DoubleSide,
      depthWrite: false,
      vertexColors: true,
      vertexShader: `varying vec3 tint;varying vec2 v;void main(){v=uv;tint=color;
     vec4 origin=modelViewMatrix*vec4(position,1.);
     origin.xy+=uv*16.;origin.z+=.4;
     gl_Position=projectionMatrix*origin;}`,
      fragmentShader: `varying vec3 tint;varying vec2 v;void main(){
     float d=length(v);
     gl_FragColor=vec4(tint,exp(-d*4.)*.88+exp(-(abs(v.y)*58.+d*2.))*.65);}`,
    }),
  );
  lights.frustumCulled = false;
  scene.add(lights);
  const skyMaterial = new ShaderMaterial({
    uniforms: { aspect: { value: 1 }, earth: { value: null as Texture | null }, loaded: { value: 0 } },
    depthTest: false,
    depthWrite: false,
    vertexShader: 'varying vec2 tex; void main(){tex=uv; gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: backdrop,
  });
  const sky = new Mesh(new PlaneGeometry(2, 2), skyMaterial);
  sky.frustumCulled = false;
  sky.renderOrder = -5;
  scene.add(sky);
  let frame = 0,
    dead = false,
    yaw = 0.65,
    tilt = 0.46,
    scale = 1,
    key = '';
  let aim = [yaw, tilt, scale];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const size = new Vector2();
  function draw() {
    frame = 0;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h || dead) return;
    renderer.getSize(size);
    if (w !== size.x || h !== size.y) renderer.setSize(w, h, false);
    const ratio = w / h;
    skyMaterial.uniforms.aspect.value = ratio;
    const step = reduce.matches ? 1 : 0.22;
    yaw += (aim[0] - yaw) * step;
    tilt += (aim[1] - tilt) * step;
    scale += (aim[2] - scale) * step;
    const span = Math.max(150, Math.min(168, ratio * 92)) / scale;
    camera.left = -span;
    camera.right = span;
    camera.top = span / ratio;
    camera.bottom = -span / ratio;
    camera.position.set(
      -500 * Math.sin(yaw) * Math.cos(tilt),
      -500 * Math.cos(yaw) * Math.cos(tilt),
      500 * Math.sin(tilt),
    );
    camera.lookAt(0, 0, 3);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    if (Math.abs(yaw - aim[0]) + Math.abs(tilt - aim[1]) + Math.abs(scale - aim[2]) > 0.002) invalidate();
  }
  function invalidate() {
    if (!dead && !frame) frame = requestAnimationFrame(draw);
  }
  const world = new TextureLoader().load('/bluemarble-2048.webp', () => {
    if (dead) return;
    skyMaterial.uniforms.loaded.value = 1;
    invalidate();
  });
  world.colorSpace = SRGBColorSpace;
  skyMaterial.uniforms.earth.value = world;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  const watch = new ResizeObserver(invalidate);
  watch.observe(canvas);
  const abort = new AbortController(),
    options = { signal: abort.signal };
  let drag: { x: number; y: number; yaw: number; tilt: number } | undefined;
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      canvas.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, yaw, tilt };
    },
    options,
  );
  const turn = (a: number, b: number, z = aim[2]) => {
    aim = [a, Math.max(-1.54, Math.min(1.569, b)), Math.min(1.65, Math.max(0.7, z))];
    invalidate();
  };
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (drag && canvas.hasPointerCapture(e.pointerId))
        turn(drag.yaw + (e.clientX - drag.x) * 0.012, drag.tilt - (e.clientY - drag.y) * 0.011);
    },
    options,
  );
  canvas.addEventListener(
    'keydown',
    (e) => {
      if (!e.key.startsWith('Arrow')) return;
      e.preventDefault();
      turn(
        aim[0] + (e.key === 'ArrowRight' ? 0.2 : e.key === 'ArrowLeft' ? -0.2 : 0),
        aim[1] + (e.key === 'ArrowUp' ? 0.15 : e.key === 'ArrowDown' ? -0.15 : 0),
      );
    },
    options,
  );
  return {
    view(mode: string) {
      if (mode === 'top') turn(0, Math.PI / 2, 1);
      else if (mode === 'side') turn(0, 0.01, 1);
      else if (mode === 'aft') turn(1.36, 0.15, 1.14);
      else if (mode === 'in' || mode === 'out') turn(aim[0], aim[1], aim[2] + (mode === 'in' ? 0.16 : -0.16));
      else turn(0.65, 0.46, 1);
    },
    orient(course: Course | null | undefined, t: number) {
      if (course) {
        turnShip(attitude, course, course.departure);
        departure.copy(attitude.orientation).invert();
        turnShip(attitude, course, t);
        departure.multiply(attitude.orientation);
      } else departure.identity();
      if (ship.quaternion.equals(departure)) return;
      for (const obj of [ship, jets, lights]) obj.quaternion.copy(departure);
      invalidate();
    },
    thrust(g: number) {
      const value = Math.round(g * 100) / 100;
      if (jets.material.uniforms.drive.value === value) return;
      jets.visible = value > 0;
      jets.material.uniforms.drive.value = value;
      invalidate();
    },
    set(design: VisibleDesign, tint: string) {
      const id = hullKey(design, tint, 'display');
      if (id === key) return;
      key = id;
      const model = shipModel(design, tint, 'display');
      const g = hullGeometry(model);
      const pos: number[] = [],
        uv: number[] = [];
      for (const y of model.engines)
        for (const [x, v] of [
          [0, -1],
          [0, 1],
          [1, 1],
          [1, 1],
          [1, -1],
          [0, -1],
        ]) {
          pos.push(-118, y, 0);
          uv.push(x, v);
        }
      jets.geometry.dispose();
      jets.geometry = new BufferGeometry();
      jets.geometry.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      jets.geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
      const emit: number[] = [],
        tints: number[] = [],
        quad: number[] = [];
      for (const [x, y, z] of [...model.lights, ...model.engines.map((y) => [-119, y, 0])]) {
        const light = x === -119 ? [0.11, 0.65, 1] : y < 0 ? [0.1, 1, 0.6] : [1, 0.12, 0.08];
        for (const [u, v] of [
          [-1, -1],
          [-1, 1],
          [1, 1],
          [1, 1],
          [1, -1],
          [-1, -1],
        ]) {
          emit.push(x, y, z);
          quad.push(u, v);
          tints.push(...light);
        }
      }
      lights.geometry.dispose();
      lights.geometry = new BufferGeometry();
      lights.geometry.setAttribute('position', new BufferAttribute(new Float32Array(emit), 3));
      lights.geometry.setAttribute('color', new BufferAttribute(new Float32Array(tints), 3));
      lights.geometry.setAttribute('uv', new BufferAttribute(new Float32Array(quad), 2));
      ship.geometry.dispose();
      ship.geometry = g;
      invalidate();
    },
    dispose() {
      dead = true;
      abort.abort();
      watch.disconnect();
      cancelAnimationFrame(frame);
      ship.geometry.dispose();
      material.dispose();
      world.dispose();
      sky.geometry.dispose();
      skyMaterial.dispose();
      jets.geometry.dispose();
      jets.material.dispose();
      lights.geometry.dispose();
      lights.material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
