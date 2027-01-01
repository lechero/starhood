import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3, type Quaternion } from 'three';
import { lagrangePoint } from '../../lib/flight/lagrange';
import { BEAM_DEPTH, COLLIDER, LOOP_RADIUS } from './loop-place';

// The great ring of the collider on the far side of Earth: one pipe through all
// eight halls, in a circle of 136 km. It is thirty metres thick and forty-three
// kilometres wide, so from one hall the next is a speck and the pipe a thread.
// It is drawn as a ribbon that always faces the eye and never gets thinner than
// a line that can be seen, and the shading makes it round. Four bunches of light
// run each way round it, and where two of them meet there is a hall.

const LENGTH = 2 * Math.PI * LOOP_RADIUS;
/** So many magnets to the round, each with a joint behind it, and half the thickness of the pipe in metres. */
const MAGNETS = 1416,
  THICK = 14;
/** As thin as it is ever drawn, in pixels, and how long a bunch takes from hall to hall and round again, in seconds. */
const LINE = 1.7,
  LAP = 26;

function ribbon() {
  const steps = 2048;
  const arc: number[] = [],
    index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    for (const side of [-1, 1]) arc.push(i / steps, side);
    if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array((steps + 1) * 6), 3));
  geometry.setAttribute('arc', new Float32BufferAttribute(arc, 2));
  geometry.setIndex(index);
  return geometry;
}

const vertexShader = `
  attribute vec2 arc;
  uniform vec3 base, out0, on0, sunward;
  uniform float nearScale, lid, pixel;
  varying vec3 N, side, sunlight, eye;
  varying float along, edge, wide, thin, far;
  float depthAt(float away){
    float room=away*nearScale, knee=.7*lid;
    return room>knee?knee+(lid-knee)*(1.-knee/room):room;
  }
  void main(){
    float a=arc.x*${(2 * Math.PI).toFixed(8)}, c=cos(a), s=sin(a);
    vec3 at=base+${LOOP_RADIUS.toFixed(1)}*(c*out0+s*on0), on=c*on0-s*out0;
    float off=length(at), px=pixel*off;
    vec3 v=mat3(viewMatrix)*at, t=mat3(viewMatrix)*on;
    // Half of it and one pixel more, for an edge that does not crawl.
    wide=max(${THICK.toFixed(1)},${(LINE / 2).toFixed(2)}*px);
    thin=${THICK.toFixed(1)}/px;
    edge=arc.y*(1.+px/wide);
    side=normalize(cross(t,v)+vec3(0.,1e-5,0.));
    vec3 p=v+side*edge*wide;
    N=normalize(-v-dot(-v,t)*t+vec3(1e-6));
    sunlight=mat3(viewMatrix)*sunward; eye=-v;
    along=arc.x; far=px/wide;
    gl_Position=projectionMatrix*vec4(p*(depthAt(off)/off),1.);
  }`;
const fragmentShader = `
  varying vec3 N, side, sunlight, eye;
  varying float along, edge, wide, thin, far;
  uniform float opacity, clock;
  uniform vec3 tint;
  // A bunch is a bright head with a tail behind it, and every one is a quarter of the way from the next.
  float bunch(float at){
    float d=fract(at*4.)/4.*${LENGTH.toFixed(1)};
    return exp(-d/900.)+.9*exp(-d*d/8100.);
  }
  void main(){
    float s=along*${MAGNETS.toFixed(1)}, f=fract(s), id=floor(s), px=max(fwidth(s),1e-4);
    // A magnet fills most of its stretch. The joint behind it is slim, with a lamp on it.
    float body=smoothstep(.03-px,.03+px,f)*(1.-smoothstep(.87-px,.87+px,f));
    float blur=smoothstep(.12,.7,px);
    body=mix(body,.84,blur);
    float fit=mix(.62,1.,body);
    float e=edge/mix(fit,1.,clamp(far*2.,0.,1.));
    float whole=clamp((1.-abs(e))/max(far,1e-3)+.5,0.,1.);
    if(whole<=0.)discard;
    float r=clamp(e,-1.,1.);
    vec3 n=normalize(side*r+N*sqrt(max(0.,1.-r*r))), v=normalize(eye);
    // Every eighth is one that squeezes the beam and is white. The rest bend it.
    float squeeze=mix(step(mod(id,8.),.5),.125,blur);
    vec3 paint=mix(vec3(.13,.3,.56),vec3(.8,.85,.92),squeeze);
    paint=mix(vec3(.5,.56,.64),paint,body);
    paint=mix(paint,vec3(.85,.88,.93),(1.-blur)*(smoothstep(.37-px,.37+px,abs(f-.45))*body)*.8);
    float key=max(0.,dot(n,sunlight)), shine=pow(max(0.,dot(n,normalize(sunlight+v))),40.);
    vec3 c=paint*(vec3(.1,.13,.2)+vec3(1.05,.96,.85)*key+vec3(.12,.17,.26)*max(0.,n.y))+vec3(.5,.6,.7)*shine*.5;
    float lamp=(1.-body)*(1.-blur)*smoothstep(.5,.0,abs(r))+.05*blur;
    c+=tint*lamp*1.4;
    // Two beams, one each way.
    float there=bunch(clock-along), back=bunch(along+clock);
    float core=mix(1.-.6*r*r,1.,clamp(far,0.,1.));
    c+=(vec3(.35,.95,1.)*there+tint*back)*core*1.25;
    // Thinner than a pixel it should be fainter, but then nobody would see it.
    gl_FragColor=vec4(c*mix(1.25,1.,clamp(thin,0.,1.)),opacity*whole*mix(.62,1.,clamp(thin,0.,1.)));
    #include <colorspace_fragment>
  }`;

export interface LoopView {
  middle: readonly number[];
  hall: readonly number[];
  /** The station she is at, if it is one of the halls: where its berth is in the scene, in metres, and its turn. */
  berth?: Vector3;
  station?: Quaternion;
  ship: Vector3;
  scale: number;
  depth: number;
  /** From the Sun to the ship. */
  origin: Vector3;
  focal: number;
  opacity: number;
  dt: number;
}
export type ColliderLoop = ReturnType<typeof makeColliderLoop>;
export function makeColliderLoop() {
  const uniforms = {
    base: { value: new Vector3() },
    out0: { value: new Vector3(1, 0, 0) },
    on0: { value: new Vector3(0, 1, 0) },
    sunward: { value: new Vector3() },
    nearScale: { value: 1 },
    lid: { value: 12 },
    pixel: { value: 0.001 },
    opacity: { value: 1 },
    // They start a little way out of the halls, so that a still picture shows them too.
    clock: { value: 0.052 },
    tint: { value: new Color(lagrangePoint(COLLIDER)!.color) },
  };
  const material = new ShaderMaterial({ side: DoubleSide, uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false });
  const root = new Mesh(ribbon(), material);
  root.name = 'The collider';
  root.frustumCulled = false;
  root.visible = false;
  const middle = new Vector3(),
    ship = new Vector3(),
    eye = new Vector3(),
    north = new Vector3(0, 0, 1);
  let scale = 1;
  root.onBeforeRender = (_renderer, _scene, camera) => {
    uniforms.base.value.copy(middle).addScaledVector(eye.setFromMatrixPosition(camera.matrixWorld).sub(ship), -1 / scale);
    material.uniformsNeedUpdate = true;
  };
  return {
    root,
    /** Draw it from where she is. Says whether the beams are running. */
    show(view: LoopView) {
      root.visible = view.opacity > 0.004;
      if (!root.visible) return false;
      const { out0, on0 } = uniforms;
      middle.fromArray(view.middle as number[]);
      out0.value.fromArray(view.hall as number[]).setZ(0).normalize();
      if (view.berth && view.station) {
        // Here it has to run through the middle of the hall, whatever the chart says to the metre.
        out0.value.set(0, -1, 0).applyQuaternion(view.station);
        middle.copy(view.berth).addScaledVector(out0.value, -(BEAM_DEPTH + LOOP_RADIUS));
      }
      on0.value.crossVectors(north, out0.value).normalize();
      ship.copy(view.ship);
      scale = view.scale;
      uniforms.sunward.value.copy(view.origin).negate().normalize();
      uniforms.nearScale.value = scale;
      uniforms.lid.value = 0.8 * view.depth;
      uniforms.pixel.value = 1 / view.focal;
      uniforms.opacity.value = view.opacity;
      uniforms.clock.value = (uniforms.clock.value + view.dt / LAP) % 1;
      return view.dt > 0;
    },
    hide() {
      root.visible = false;
    },
    dispose() {
      root.geometry.dispose();
      material.dispose();
    },
  };
}
