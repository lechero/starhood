import {
  AdditiveBlending, CustomBlending, DataTexture, DoubleSide, FloatType, MathUtils, Mesh, PlaneGeometry, Quaternion,
  RGBAFormat, ShaderMaterial, SphereGeometry, Vector3,
} from 'three';

import { AU_KM, TAU } from '../lib/astro/constants';
import type { SystemLayout } from '../lib/astro/layout';
import { logDistance } from '../lib/astro/scale';
import { fillSheetProfile, TERMINATION_SHOCK_AU } from '../lib/astro/solar-history';
import { HELIOPAUSE_AU } from '../lib/astro/stellar-shells';

// Spend more samples per AU on the inner planets and on the tighter turns
// downstream. Include both boundaries as exact rows of the mesh.
const INNER_STEPS = 192;
const SHOCK_STEP = INNER_STEPS + 672;
const RADIAL_STEPS = SHOCK_STEP + 480;
const SECTORS = 112;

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
  const geometry = new PlaneGeometry(1, 1, SECTORS, RADIAL_STEPS);
  geometry.deleteAttribute('normal');
  const { position, uv } = geometry.attributes;
  const radii = new Float64Array(RADIAL_STEPS + 1);
  const profile = new Float32Array(4 * radii.length);
  const texture = new DataTexture(profile, radii.length, 1, RGBAFormat, FloatType);
  for (let row = 0; row < radii.length; row++) {
    if (row <= INNER_STEPS) {
      radii[row] = MathUtils.lerp(innerAu, 10, (row / INNER_STEPS) ** 2);
    } else if (row <= SHOCK_STEP) {
      radii[row] = MathUtils.lerp(10, TERMINATION_SHOCK_AU, (row - INNER_STEPS) / (SHOCK_STEP - INNER_STEPS));
    } else {
      const t = (row - SHOCK_STEP) / (RADIAL_STEPS - SHOCK_STEP);
      radii[row] = MathUtils.lerp(TERMINATION_SHOCK_AU, HELIOPAUSE_AU, t);
    }
  }
  const innerRows = radii.findIndex((au) => au >= 40);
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
    uOuter: { value: 0 },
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
      uniform float uBlend, uDistance, uOuter;
      varying float vWave, vFade, vSlope, vAu;
      void main() {
        float radius = mix(uv.x, uv.y, uBlend);
        vAu = uv.x;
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
        // Zooming out reveals the outer turns. In log space dozens of
        // folds share a few pixels, so expose them much more lightly.
        float compressed = uBlend * smoothstep(4.0, 13.0, vAu);
        float inner = (1.0 - smoothstep(4.0, 40.0, vAu)) * (1.0 - 0.88 * compressed);
        float outer = mix(1.0, 0.34, smoothstep(8.0, 70.0, vAu));
        outer *= 1.0 - 0.84 * compressed;
        outer *= 1.0 - 0.48 * smoothstep(0.6, 2.4, vSlope);
        vFade = profile.z * mix(inner, outer, uOuter) * (1.0 - closeUp) * (1.0 - foreground);
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uOpacity;
      varying float vWave, vFade, vSlope, vAu;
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
        // Cool from violet to ice blue through the modelled heliosheath.
        float shock = ${TERMINATION_SHOCK_AU.toFixed(1)};
        float edge = ${HELIOPAUSE_AU.toFixed(1)};
        float sheath = smoothstep(shock - 4.0, shock + 4.0, vAu);
        float depth = smoothstep(shock, edge, vAu);
        vec3 ice = mix(vec3(0.26, 0.08, 0.85), vec3(0.015, 0.72, 0.98), depth);
        tint = mix(tint, ice * (0.28 + 0.72 * fold) + vec3(0.54, 0.42, 0.3) * crest, sheath);
        float shockRim = exp(-abs(vAu - shock) * 1.45);
        float contact = exp(-max(0.0, edge - vAu) * 1.3);
        tint += vec3(0.55, 0.28, 0.38) * shockRim + vec3(0.2, 0.48, 0.65) * contact;
        // More folds overlap at solar maximum. Keep the crests visible.
        float shade = 1.0 - 0.45 * smoothstep(0.7, 2.5, vSlope);
        float alpha = shade * (0.18 + 0.17 * fold) + 0.15 * glow + 0.36 * crest;
        alpha += 0.4 * shockRim + 0.52 * contact;
        gl_FragColor = vec4(tint, uOpacity * vFade * alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  const boundary = createHeliopause();
  mesh.add(boundary);
  let travelDays: number | null = null;
  let lastJd: number | null | undefined;
  let lastTilt = NaN;
  return {
    mesh,
    get travelDays() { return travelDays; },
    update(spin: number, tiltDeg: number, distance: number, opacity: number, history: boolean, reachAu: number) {
      mesh.quaternion.setFromAxisAngle(north, spin % TAU).premultiply(pole);
      uniforms.uBlend.value = layout.blend.distance;
      const jd = history ? layout.jd : null;
      if (jd !== lastJd || tiltDeg !== lastTilt) {
        travelDays = fillSheetProfile(profile, radii, omega, jd, tiltDeg);
        texture.needsUpdate = true;
        lastTilt = tiltDeg;
        lastJd = jd;
      }
      uniforms.uDistance.value = distance;
      uniforms.uOpacity.value = opacity;
      const outer = MathUtils.smoothstep(reachAu, 15, HELIOPAUSE_AU);
      uniforms.uOuter.value = outer;
      // The indexed grid runs outside in. Skip the invisible outer triangles
      // entirely on close-ups, where they would otherwise fill the screen.
      const rows = outer === 0 ? innerRows : RADIAL_STEPS;
      geometry.setDrawRange((RADIAL_STEPS - rows) * SECTORS * 6, rows * SECTORS * 6);
      boundary.visible = outer > 0;
      boundary.scale.setScalar(layout.display(HELIOPAUSE_AU));
      boundary.material.uniforms.uOpacity.value = opacity * outer;
    },
    dispose() {
      texture.dispose();
      geometry.dispose();
      material.dispose();
      boundary.geometry.dispose();
      boundary.material.dispose();
    },
  };
}

/** A transparent reference surface. Only the limb catches much light. */
function createHeliopause() {
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { uOpacity: { value: 0 } },
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vNormal, vEye;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalMatrix * normal;
        vEye = -p.xyz;
        gl_Position = projectionMatrix * p;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vNormal, vEye;
      uniform float uOpacity;
      void main() {
        #include <logdepthbuf_fragment>
        float rim = max(0.0, 1.0 - abs(dot(normalize(vNormal), normalize(vEye))));
        float glow = 0.018 + 0.28 * pow(rim, 3.0) + 0.68 * pow(rim, 16.0);
        gl_FragColor = vec4(vec3(0.045, 0.66, 0.98), glow * uOpacity);
        #include <colorspace_fragment>
      }
    `,
  });
  return new Mesh(new SphereGeometry(1, 128, 80), material);
}
