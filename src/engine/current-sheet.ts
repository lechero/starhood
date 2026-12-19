import {
  CustomBlending, DataTexture, DoubleSide, FloatType, Mesh, PlaneGeometry, Quaternion,
  RGBAFormat, ShaderMaterial, Vector3,
} from 'three';

import { AU_KM, TAU } from '../lib/astro/constants';
import type { SystemLayout } from '../lib/astro/layout';
import { logDistance } from '../lib/astro/scale';
import { fillSheetProfile } from '../lib/astro/solar-history';

// Draw through the planetary system. The outer fade is a display limit,
// especially where logarithmic compression piles many folds on top of one another.
const OUTER_AU = 40;
const RADIAL_STEPS = 448;

/**
 * A tilted magnetic equator carried out by a radial wind. At longitude
 * phi, in steady wind, the latitude satisfies tan(lat) = tan(tilt) sin(phi - omega * (t - r/v)),
 * where r is distance from the solar surface and omega is in radians per day.
 * The zero of phase is illustrative. See the tilted Parker field in
 * https://angeo.copernicus.org/articles/37/299/2019/
 */
export function createCurrentSheet(layout: SystemLayout, omega: number) {
  const sun = layout.nodes[0];
  const innerAu = sun.body.radiusKm / AU_KM;
  const north = new Vector3(0, 0, 1);
  const pole = new Quaternion().setFromUnitVectors(north, new Vector3(...sun.axis));

  // Use the plane's indexed grid, from outer edge inward. Sample more densely
  // near the Sun. Keep the two distance scales separate from the wind delay.
  const geometry = new PlaneGeometry(1, 1, 144, RADIAL_STEPS);
  geometry.deleteAttribute('normal');
  const { position, uv } = geometry.attributes;
  const radii = new Float64Array(RADIAL_STEPS + 1);
  const profile = new Float32Array(4 * radii.length);
  const texture = new DataTexture(profile, radii.length, 1, RGBAFormat, FloatType);
  for (let row = 0; row < radii.length; row++) {
    radii[row] = innerAu + (OUTER_AU - innerAu) * (row / RADIAL_STEPS) ** 2;
  }
  for (let i = 0; i < position.count; i++) {
    const phi = TAU * uv.getX(i);
    const row = Math.round(uv.getY(i) * RADIAL_STEPS);
    const au = radii[row];
    position.setXYZ(i, Math.cos(phi), Math.sin(phi), (row + 0.5) / radii.length);
    uv.setXY(i, au, logDistance(au, layout.d0));
  }

  const uniforms = {
    uBlend: { value: 0 },
    uProfile: { value: texture },
    uOpacity: { value: 0 },
    uDistance: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    // Blend in the opaque pass, between the sky dome and the body symbols.
    // Otherwise several superimposed folds can completely hide the Sun.
    blending: CustomBlending,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform sampler2D uProfile;
      uniform float uBlend, uDistance;
      varying float vWave, vFade, vSlope;
      void main() {
        float radius = mix(uv.x, uv.y, uBlend);
        vec3 profile = texture2D(uProfile, vec2(position.z, 0.5)).rgb;
        vWave = dot(position.xy, vec2(sin(profile.x), cos(profile.x)));
        vSlope = profile.y;
        vec3 direction = normalize(vec3(position.xy, vSlope * vWave));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(radius * direction, 1.0);
        #include <logdepthbuf_vertex>
        // Thin out overlapping folds between the camera and the Sun.
        float towardEye = normalize(mat3(modelViewMatrix) * direction).z;
        float foreground = smoothstep(0.55, 1.0, towardEye) * mix(0.25, 0.9, smoothstep(0.35, 0.9, vSlope));
        float closeUp = smoothstep(0.45, 0.95, radius / uDistance);
        float outer = smoothstep(4.0, ${OUTER_AU.toFixed(1)}, uv.x);
        float compressed = uBlend * smoothstep(4.0, 13.0, uv.x);
        vFade = profile.z * (1.0 - outer) * (1.0 - 0.88 * compressed) * (1.0 - closeUp) * (1.0 - foreground);
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uOpacity;
      varying float vWave, vFade, vSlope;
      void main() {
        if (vFade <= 0.0) discard;
        #include <logdepthbuf_fragment>
        // One sheet, two extrema per turn. Keep the signed wave for
        // latitude and colour, and light both folds without a seam at zero.
        float wave = vWave * smoothstep(0.0, 0.18, vSlope);
        float fold = wave * wave;
        float crest = exp(21.0 * (fold - 1.0));
        float glow = exp(4.5 * (fold - 1.0));
        vec3 rose = mix(vec3(0.57, 0.035, 0.54), vec3(0.8, 0.027, 0.24), 0.5 + 0.5 * wave);
        vec3 tint = mix(vec3(0.12, 0.003, 0.115), rose, fold);
        tint += vec3(0.19, 0.09, 0.16) * glow + vec3(0.08, 0.67, 0.5) * crest;
        // More folds overlap at solar maximum. Keep the crests visible.
        float shade = 1.0 - 0.45 * smoothstep(0.7, 2.5, vSlope);
        float alpha = shade * (0.18 + 0.17 * fold) + 0.15 * glow + 0.36 * crest;
        gl_FragColor = vec4(tint, uOpacity * vFade * alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  let lastJd: number | null | undefined;
  let lastTilt = NaN;
  return {
    mesh,
    update(spin: number, tiltDeg: number, distance: number, opacity: number, history: boolean) {
      mesh.quaternion.setFromAxisAngle(north, spin % TAU).premultiply(pole);
      uniforms.uBlend.value = layout.blend.distance;
      const jd = history ? layout.jd : null;
      if (jd !== lastJd || tiltDeg !== lastTilt) {
        fillSheetProfile(profile, radii, omega, jd, tiltDeg);
        texture.needsUpdate = true;
        lastTilt = tiltDeg;
        lastJd = jd;
      }
      uniforms.uDistance.value = distance;
      uniforms.uOpacity.value = opacity;
    },
    dispose() {
      texture.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
