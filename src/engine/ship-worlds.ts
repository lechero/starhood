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
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TextureLoader,
  type Texture,
  Vector3,
} from 'three';
import { sol } from '../data/sol';
import { J2000, TAU } from '../lib/astro/constants';
import { spinAxis } from '../lib/astro/frames';
import type { Body } from '../lib/astro/types';
import type { Vec3 } from '../lib/astro/kepler';
import { makeCloudTexture, makeCorona, makeRingTexture, makeSurfaceTexture } from './textures';

const vertexShader = `
  varying vec2 tex;
  varying vec3 n, eye;
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.);
    n = normalMatrix * normal;
    eye = -p.xyz;
    tex = uv;
    gl_Position = projectionMatrix * p;
  }`;

export function planet(body: Body, wake: () => void, distant: boolean) {
  const earth = body.id === 'earth';
  const moon = body.id === 'moon';
  const sun = new Vector3(),
    earthDirection = new Vector3(),
    lunarPosition = new Vector3();
  const inverse = new Quaternion();
  let slopes: Texture | undefined;
  let disposed = false;
  let chartOnly = distant && !earth && body.id !== 'moon';
  let surface = earth
    ? new TextureLoader().load('/bluemarble-2048.png', wake)
    : moon
      ? new TextureLoader().load('/moon-overview.webp', wake)
      : makeSurfaceTexture(body, chartOnly ? 128 : undefined);
  surface.colorSpace = SRGBColorSpace;
  surface.wrapS = RepeatWrapping;
  const clouds = earth ? makeCloudTexture() : null;
  if (clouds) clouds.wrapS = clouds.wrapT = RepeatWrapping;
  const geometry = new SphereGeometry(1, 128, 80);
  const material = new ShaderMaterial({
    uniforms: {
      surface: { value: surface },
      clouds: { value: clouds },
      earth: { value: earth },
      moon: { value: moon },
      sun: { value: sun },
      earthDirection: { value: earthDirection },
      slopeMap: { value: null },
      relief: { value: false },
      chart: { value: 0 },
      backdrop: { value: 0 },
    },
    vertexShader,
    fragmentShader: `
      varying vec2 tex;
      varying vec3 n, eye;
      uniform sampler2D surface, clouds;
      uniform bool earth, moon, relief;
      uniform sampler2D slopeMap;
      uniform vec3 sun, earthDirection;
      uniform mat3 normalMatrix;
      uniform float chart, backdrop;
      void main() {
        vec3 N = normalize(n);
        float edge = 1. - max(0., dot(N, normalize(eye)));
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
        vec3 rgb = c*(.04+1.12*light)+vec3(.001,.003,.008);
        if (moon) {
          // LROC albedo has no baked terminator. Resolve the LOLA terrain
          // gradients in the local east/north basis at this point on the globe.
          vec3 normal = N;
          if(relief) {
            vec2 slope = (texture2D(slopeMap,tex).rg*255.-128.)/240.;
            vec3 pole = normalize(normalMatrix * vec3(0.,1.,0.));
            vec3 east = normalize(cross(pole,N));
            vec3 north = cross(N,east);
            normal = normalize(N - 1.65*(slope.x*east + slope.y*north));
          }
          float mu = max(0.,dot(normal,sun));
          float view = max(.01,dot(normal,normalize(eye)));
          float terrain = smoothstep(-.034,.065,solar);
          float lunar = terrain*(.54*mu + 1.12*mu/(mu+view+.035));
          float bounce = max(0.,dot(normal,earthDirection))*(.5-.5*dot(earthDirection,sun));
          vec3 night = vec3(.024,.037,.065)*(.53+1.3*bounce);
          rgb = c*(night+vec3(1.09,1.04,.98)*lunar);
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
  const air = earth
    ? new ShaderMaterial({
        vertexShader,
        transparent: true,
        depthWrite: false,
        side: BackSide,
        blending: AdditiveBlending,
        fragmentShader: `
      varying vec3 n, eye;
      void main() {
        float a = clamp(-dot(normalize(n), normalize(eye)) * 2.7, 0., 1.);
        gl_FragColor = vec4(.21,.6,1., .94*pow(a, 7.));
      }`,
      })
    : null;
  if (air) {
    const atmosphere = new Mesh(geometry, air);
    atmosphere.scale.setScalar(1.075);
    pole.add(atmosphere);
  }
  const rings =
    body.rings &&
    new Mesh(
      new RingGeometry(body.rings.innerKm / body.radiusKm, body.rings.outerKm / body.radiusKm, 160),
      new MeshBasicMaterial({
        map: makeRingTexture(body.color),
        transparent: true,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
  if (rings) {
    const { uv } = rings.geometry.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, i < uv.count / 2 ? 0 : 1);
    rings.rotation.x = Math.PI / 2;
    pole.add(rings);
  }
  return {
    pole,
    rotate(
      jd: number,
      closeUp: boolean,
      position: Vec3,
      earthPosition: Vec3,
      camera: PerspectiveCamera,
      blend: number,
      radius: number,
      backdrop = 0,
    ) {
      sun.fromArray(position).negate().transformDirection(camera.matrixWorldInverse);
      material.uniforms.chart.value = blend;
      material.uniforms.backdrop.value = backdrop;
      if (moon) {
        earthDirection.fromArray(earthPosition).sub(lunarPosition.fromArray(position)).normalize();
        earthDirection.applyQuaternion(inverse.copy(pole.quaternion).invert());
        sphere.rotation.y = Math.atan2(-earthDirection.z, earthDirection.x);
        earthDirection.applyQuaternion(pole.quaternion).transformDirection(camera.matrixWorldInverse);
        if (!slopes && closeUp && radius > 0.025) {
          const loader = new TextureLoader();
          loader.load('/moon-lroc.webp', (texture) => {
            if (disposed) {
              texture.dispose();
              return;
            }
            texture.colorSpace = SRGBColorSpace;
            texture.wrapS = RepeatWrapping;
            texture.anisotropy = 4;
            surface.dispose();
            material.uniforms.surface.value = surface = texture;
            wake();
          });
          slopes = loader.load('/moon-slopes.webp', (texture) => {
            if (disposed) {
              texture.dispose();
              return;
            }
            texture.wrapS = RepeatWrapping;
            texture.anisotropy = 4;
            material.uniforms.slopeMap.value = texture;
            material.uniforms.relief.value = true;
            wake();
          });
        }
        return;
      }
      // Build full surface detail only when a chart marker becomes a nearby world.
      if (chartOnly && closeUp) {
        surface.dispose();
        surface = makeSurfaceTexture(body);
        material.uniforms.surface.value = surface;
        chartOnly = false;
      }
      sphere.rotation.y = TAU * ((((jd - J2000) * 24) / (body.rotationHours ?? 24)) % 1);
    },
    dispose() {
      disposed = true;
      slopes?.dispose();
      surface.dispose();
      clouds?.dispose();
      material.dispose();
      geometry.dispose();
      air?.dispose();
      rings?.geometry.dispose();
      rings?.material.map?.dispose();
      rings?.material.dispose();
    },
  };
}

// Use the explorer's emissive globe and corona at chart resolution.
export function makeSun() {
  const surface = makeSurfaceTexture(
    sol.bodies.find((body) => body.id === 'sun')!,
    128,
  );
  surface.colorSpace = SRGBColorSpace;
  const sun = new Mesh(new SphereGeometry(1, 48, 32), new MeshBasicMaterial({ map: surface }));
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
      surface.dispose();
      sun.material.dispose();
      sun.geometry.dispose();
      glow.material.map?.dispose();
      glow.material.dispose();
    },
  };
}
