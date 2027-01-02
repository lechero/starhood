import {
  AdditiveBlending,
  BackSide,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  PerspectiveCamera,
  Quaternion,
  RepeatWrapping,
  RingGeometry,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TextureLoader,
  Color,
  Vector3,
} from 'three';
import { surfaceMaps, shapeSurface } from './planet-atlas';
import { sol } from '../data/sol';
import { J2000, TAU } from '../lib/astro/constants';
import { spinAxis } from '../lib/astro/frames';
import type { Body } from '../lib/astro/types';
import type { Vec3 } from '../lib/astro/kepler';
import { isLagrange } from '../lib/flight/lagrange';
import { balanceMarker } from './balance-marker';
import { makeCloudTexture, makeCorona, makeRingTexture, makeSurfaceTexture, makeThinRings } from './textures';

// A flat chart has no vanishing point, and its orbits are drawn to one scale
// wherever they lie. A sphere under a lens is not: off to the side it is
// smaller than that scale, and it bulges. With `plan` at one each point keeps
// its place across the view as if it lay as deep as the middle of the globe, so
// the limb is the circle the chart reckons with. What is left of the depth
// keeps the near side over the far side, clear of the camera.
const planView = `
  uniform float plan;
  vec3 onPlan(vec3 p) {
    vec3 middle = modelViewMatrix[3].xyz;
    float deep = .25 * abs(middle.z) / length(modelViewMatrix[0].xyz);
    float z = middle.z + (p.z - middle.z) * min(1., deep);
    return mix(p, vec3(p.xy * z / middle.z, z), plan);
  }`;

const vertexShader = `
  varying vec2 tex;
  varying vec3 n, eye;
  ${planView}
  void main() {
    vec3 p = (modelViewMatrix * vec4(position, 1.)).xyz;
    n = normalMatrix * normal;
    eye = mix(-p, vec3(0., 0., abs(modelViewMatrix[3].z)), plan);
    tex = uv;
    gl_Position = projectionMatrix * vec4(onPlan(p), 1.);
  }`;

const hazes: Record<string, [number, number]> = {
  earth: [0x3399ff, 0.075],
  mars: [0xff9a62, 0.027],
  venus: [0xffda96, 0.053],
  jupiter: [0xf8cfad, 0.021],
  saturn: [0xffda8c, 0.028],
  uranus: [0x80e6ed, 0.04],
  neptune: [0x6daaff, 0.045],
  // Smog three hundred km deep, and the thin blue that New Horizons saw against the Sun.
  titan: [0xffa94a, 0.085],
  triton: [0xbfd4ff, 0.012],
  pluto: [0x8fb8ff, 0.03],
};
// Without air to soften it, the line between day and night is sharp.
const airless = new Set(['mercury', 'callisto', 'titania', 'triton', 'charon']);

/** The globe of a world, or the buoy that stands for a place with none. */
export const planet = (body: Body, wake: () => void): Globe => (isLagrange(body) ? balanceMarker(body) : globe(body, wake));
type Globe = ReturnType<typeof globe> | ReturnType<typeof balanceMarker>;

function globe(body: Body, wake: () => void) {
  const earth = body.id === 'earth';
  const moon = body.id === 'moon';
  const sun = new Vector3(),
    earthDirection = new Vector3(),
    lunarPosition = new Vector3();
  const inverse = new Quaternion();
  const plan = { value: 0 };
  const maps = surfaceMaps(body.id, makeSurfaceTexture(body, 128), wake);
  const atmosphere = hazes[body.id];
  const haze = new Color(atmosphere?.[0] ?? 0);
  const ringSun = new Vector3();
  const ringMap = body.rings
    ? body.id === 'saturn'
      ? new TextureLoader().load('/worlds/saturn-ring.png', wake)
      : body.id === 'uranus'
        ? makeThinRings([0, 0.042, 0.078, 0.31, 0.413, 0.57, 0.62, 0.695, 1])
        : makeRingTexture(body.color)
    : null;
  if (ringMap) ringMap.colorSpace = SRGBColorSpace;
  const inner = body.rings ? body.rings.innerKm / body.radiusKm : 0;
  const outer = body.rings ? body.rings.outerKm / body.radiusKm : 0;
  const clouds = earth ? makeCloudTexture() : null;
  if (clouds) clouds.wrapS = clouds.wrapT = RepeatWrapping;
  const geometry = new SphereGeometry(1, 128, 80);
  shapeSurface(body, geometry);
  const material = new ShaderMaterial({
    uniforms: {
      surface: maps.surface,
      haze: { value: haze },
      rings: { value: ringMap },
      inner: { value: inner },
      outer: { value: outer },
      rugged: { value: body.kind === 'dwarf-planet' || airless.has(body.id) },
      clouds: { value: clouds },
      earth: { value: earth },
      moon: { value: moon },
      sun: { value: sun },
      earthDirection: { value: earthDirection },
      slopeMap: maps.slopeMap,
      relief: maps.relief,
      chart: { value: 0 },
      backdrop: { value: 0 },
      adapted: { value: 0 },
      plan,
    },
    vertexShader,
    fragmentShader: `
      varying vec2 tex;
      varying vec3 n, eye;
      uniform sampler2D surface, clouds;
      uniform bool earth, moon, relief, rugged;
      uniform vec3 haze;
      uniform sampler2D rings;
      uniform float inner, outer;
      uniform sampler2D slopeMap;
      uniform vec3 sun, earthDirection;
      uniform mat3 normalMatrix;
      uniform float chart, backdrop, adapted;
      void main() {
        vec3 N = normalize(n);
        float edge = 1. - clamp(dot(N, normalize(eye)),0.,1.);
        float solar = dot(N,sun);
        float light = smoothstep(-.04,.78,solar);
        vec3 c = texture2D(surface, tex).rgb;
        if (earth) {
          float cloud = texture2D(clouds, tex*vec2(2.,3.)).a;
          cloud *= .48 + texture2D(clouds, tex*vec2(9.,13.)).a;
          cloud += .22 * texture2D(clouds, tex*vec2(24.,31.)).a;
          c = mix(c*vec3(.85,1.1,1.4) + vec3(.003,.023,.08), vec3(.9,.95,1.), cloud);
          c += vec3(.018,.19,.72)*pow(edge, 2.) + vec3(.65,.94,1.)*pow(edge, 8.);
        }
        vec3 rgb = c*(.04+.05*adapted+1.12*light)+vec3(.001,.003,.008);
        vec3 pole = normalize(normalMatrix * vec3(0.,1.,0.));
        vec3 normal = N;
        // Slopes use an east/north tangent frame on the rotating body.
        if(relief) {
          vec2 slope = (texture2D(slopeMap,tex).rg*255.-128.)/240.;
          vec3 east = normalize(cross(pole,N));
          vec3 north = cross(N,east);
          normal = normalize(N - 1.65*(slope.x*east + slope.y*north));
        }
        float mu = max(0.,dot(normal,sun));
        if(moon) {
          float view = max(.01,dot(normal,normalize(eye)));
          float terrain = smoothstep(-.034,.065,solar);
          float lunar = terrain*(.54*mu + 1.12*mu/(mu+view+.035));
          float bounce = max(0.,dot(normal,earthDirection))*(.5-.5*dot(earthDirection,sun));
          vec3 night = vec3(.024,.037,.065)*(.53+1.3*bounce);
          rgb = c*(night*(1.+2.6*adapted)+vec3(1.09,1.04,.98)*lunar);
        }
        else if(!earth){
          float lit=smoothstep(-.055,.065,solar);
          float irradiance=lit*pow(mu,.68);
          float fill=(rugged?.043:.032)*(1.+1.6*adapted);
          rgb = c*(fill+1.29*irradiance)+vec3(.001,.002,.005);
          if(rugged){
            // Preserve contrast along a grazing, airless terminator.
            float view=max(.04,dot(normal,normalize(eye)));
            rgb=c*(.05*(1.+1.6*adapted)+lit*(.7*mu+1.1*mu/(mu+view+.06)));
          }
          if(outer>0.){
            // Ray from the surface to the Sun crossing the equatorial plane.
            float d=dot(sun,pole);
            float t=-dot(N,pole)/(abs(d)<.00001?.00001:d);
            float u=(length(N+t*sun)-inner)/(outer-inner);
            if(t>0. && u>0. && u<1.)rgb*=1.-.77*texture2D(rings,vec2(u,.5)).a;
          }
          float veil=smoothstep(-.23,.38,solar);
          rgb+=haze*veil*(.32*pow(edge,3.)+.48*pow(edge,10.));
        }
        // A little extra fill keeps small contacts legible on the dial.
        gl_FragColor = vec4(rgb*(1.-.73*backdrop)+chart*c*.17,1.);
        #include <colorspace_fragment>
      }`,
  });
  const sphere = new Mesh(geometry, material);
  const pole = new Group();
  pole.quaternion.setFromUnitVectors(
    new Vector3(0, 1, 0),
    new Vector3(...spinAxis(body.poleRaDec, body.rotationHours)),
  );
  pole.add(sphere);
  const air = atmosphere
    ? new ShaderMaterial({
        vertexShader,
        uniforms: { tint: { value: haze }, sun: { value: sun }, plan },
        transparent: true,
        depthWrite: false,
        side: BackSide,
        blending: AdditiveBlending,
        fragmentShader: `
      varying vec3 n, eye;
      uniform vec3 tint,sun;
      void main() {
        vec3 N=normalize(n);
        float a=clamp(-dot(N,normalize(eye))*${atmosphere[1] > 0.06 ? '2.7' : '4.0'},0.,1.);
        gl_FragColor=vec4(tint,.8*pow(a,6.)*smoothstep(-.45,.38,dot(N,sun)));
        #include <colorspace_fragment>
      }`,
      })
    : null;
  if (air && atmosphere) {
    const shell = new Mesh(geometry, air);
    shell.scale.setScalar(1 + atmosphere[1]);
    pole.add(shell);
  }
  let edge: Mesh | undefined;
  const rings =
    ringMap &&
    new Mesh(
      new RingGeometry(inner, outer, 192),
      new ShaderMaterial({
        uniforms: {
          map: { value: ringMap },
          sun: { value: ringSun },
          inner: { value: inner },
          outer: { value: outer },
          plan,
        },
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
        vertexShader: `
          varying vec3 local;
          ${planView}
          void main(){
            local=vec3(position.x,0.,position.y);
            gl_Position=projectionMatrix*vec4(onPlan((modelViewMatrix*vec4(position,1.)).xyz),1.);
          }`,
        fragmentShader: `
          varying vec3 local;
          uniform sampler2D map;
          uniform vec3 sun;
          uniform float inner,outer;
          void main(){
            float d=max(0.,-dot(local,sun));
            float light=smoothstep(.98,1.02,length(local+d*sun));
            vec4 bands=texture2D(map,vec2((length(local)-inner)/(outer-inner),.5));
            gl_FragColor=vec4(bands.rgb*(.12+light),bands.a);
            #include <colorspace_fragment>
          }`,
      }),
    );
  if (rings) {
    rings.rotation.x = Math.PI / 2;
    pole.add(rings);
    // Seen from a moon in their own plane they are one line, and a sheet without an edge would be nothing at all.
    if (body.rings?.line) {
      const line = new Mesh(new TorusGeometry(inner + body.rings.line * (outer - inner), 0.0045, 4, 192), rings.material);
      line.rotation.x = Math.PI / 2;
      pole.add(line);
      edge = line;
    }
  }
  // On a chart the globe is picked by the disc that is drawn there.
  for (const part of pole.children)
    if (part instanceof Mesh) {
      const solid = part.raycast;
      part.raycast = (ray, hits) => {
        if (plan.value < 0.5 || !ray.camera) return solid.call(part, ray, hits);
        if (part !== sphere) return;
        const middle = part.getWorldPosition(new Vector3()).applyMatrix4(ray.camera.matrixWorldInverse);
        const at = ray.ray.direction.clone().transformDirection(ray.camera.matrixWorldInverse);
        at.multiplyScalar(middle.z / at.z);
        if (Math.hypot(at.x - middle.x, at.y - middle.y) > part.getWorldScale(new Vector3()).x) return;
        const distance = at.length();
        hits.push({ distance, point: ray.ray.at(distance, new Vector3()), object: part });
      };
    }
  return {
    pole,
    /** How far the globe is drawn to the one scale of a flat chart: 0 as a lens sees it, 1 as the chart does. */
    lay(share: number) {
      plan.value = share;
    },
    hide() {
      pole.visible = false;
      maps.resolve(false);
    },
    rotate(
      jd: number,
      closeUp: boolean,
      position: Vec3,
      earthPosition: Vec3,
      camera: PerspectiveCamera,
      blend: number,
      backdrop = 0,
      adapted = 0,
    ) {
      sun.fromArray(position).negate().transformDirection(camera.matrixWorldInverse);
      if (rings)
        ringSun.fromArray(position).negate().normalize().applyQuaternion(inverse.copy(pole.quaternion).invert());
      maps.resolve(closeUp);
      material.uniforms.chart.value = blend;
      material.uniforms.backdrop.value = backdrop;
      material.uniforms.adapted.value = adapted;
      if (moon) {
        earthDirection.fromArray(earthPosition).sub(lunarPosition.fromArray(position)).normalize();
        earthDirection.applyQuaternion(inverse.copy(pole.quaternion).invert());
        sphere.rotation.y = Math.atan2(-earthDirection.z, earthDirection.x);
        earthDirection.applyQuaternion(pole.quaternion).transformDirection(camera.matrixWorldInverse);
        return;
      }
      // spinAxis already accounts for retrograde rotation.
      sphere.rotation.y = TAU * ((((jd - J2000) * 24) / Math.abs(body.rotationHours ?? 24)) % 1);
    },
    dispose() {
      maps.dispose();
      clouds?.dispose();
      material.dispose();
      geometry.dispose();
      air?.dispose();
      rings?.geometry.dispose();
      edge?.geometry.dispose();
      ringMap?.dispose();
      rings?.material.dispose();
    },
  };
}

// Use the explorer's emissive globe and corona at chart resolution.
export function makeSun(wake: () => void) {
  const maps = surfaceMaps(
    'sun',
    makeSurfaceTexture(
      sol.bodies.find((body) => body.id === 'sun')!,
      128,
    ),
    () => {
      sun.material.map = maps.surface.value;
      wake();
    },
  );
  const sun = new Mesh(new SphereGeometry(1, 48, 32), new MeshBasicMaterial({ map: maps.surface.value }));
  const glow = new Sprite(
    new SpriteMaterial({
      map: makeCorona(256),
      blending: AdditiveBlending,
      transparent: true,
      depthWrite: false,
    }),
  );
  glow.scale.setScalar(12);
  sun.add(glow);
  return {
    sun,
    dispose() {
      maps.dispose();
      sun.material.dispose();
      sun.geometry.dispose();
      glow.material.map?.dispose();
      glow.material.dispose();
    },
  };
}
