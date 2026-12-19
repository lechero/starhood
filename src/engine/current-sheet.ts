import { CustomBlending, DoubleSide, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';

import { AU_KM, DEG, SECONDS_PER_DAY, SOLAR_WIND_KM_S, TAU } from '../lib/astro/constants';
import type { SystemLayout } from '../lib/astro/layout';
import { logDistance } from '../lib/astro/scale';

// Draw through the planetary system. The outer fade is a display limit,
// especially where logarithmic compression piles many folds on top of one another.
const OUTER_AU = 40;
const WIND_AU_PER_DAY = (SOLAR_WIND_KM_S * SECONDS_PER_DAY) / AU_KM;

/**
 * A tilted magnetic equator carried out by a steady radial wind. At longitude
 * phi the latitude satisfies tan(lat) = tan(tilt) sin(phi - omega * (t - r/v)),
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
  const geometry = new PlaneGeometry(1, 1, 144, 448);
  geometry.deleteAttribute('normal');
  const { position, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i++) {
    const phi = TAU * uv.getX(i);
    const t = uv.getY(i);
    const au = innerAu + (OUTER_AU - innerAu) * t * t;
    const lag = (omega * (au - innerAu)) / WIND_AU_PER_DAY;
    position.setXYZ(i, Math.cos(phi), Math.sin(phi), Math.sin(phi + lag));
    uv.setXY(i, au, logDistance(au, layout.d0));
  }

  const uniforms = {
    uBlend: { value: 0 },
    uSlope: { value: 0 },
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
      uniform float uBlend, uSlope, uDistance;
      varying float vWave, vFade;
      void main() {
        float radius = mix(uv.x, uv.y, uBlend);
        vec3 direction = normalize(vec3(position.xy, uSlope * position.z));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(radius * direction, 1.0);
        #include <logdepthbuf_vertex>
        vWave = position.z;
        // Thin out overlapping folds between the camera and the Sun.
        float towardEye = normalize(mat3(modelViewMatrix) * direction).z;
        float foreground = smoothstep(0.55, 1.0, towardEye) * mix(0.25, 0.9, smoothstep(0.35, 0.9, uSlope));
        float closeUp = smoothstep(0.45, 0.95, radius / uDistance);
        float outer = smoothstep(4.0, ${OUTER_AU.toFixed(1)}, uv.x);
        float compressed = uBlend * smoothstep(4.0, 13.0, uv.x);
        vFade = (1.0 - outer) * (1.0 - 0.88 * compressed) * (1.0 - closeUp) * (1.0 - foreground);
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform float uOpacity, uSlope;
      varying float vWave, vFade;
      void main() {
        if (vFade <= 0.0) discard;
        #include <logdepthbuf_fragment>
        // Highlight the crests and leave the troughs translucent.
        float wave = vWave * smoothstep(0.0, 0.18, uSlope);
        float light = 0.5 + 0.5 * wave;
        float crest = exp(38.0 * (wave - 1.0));
        float glow = exp(6.0 * (wave - 1.0));
        vec3 tint = mix(vec3(0.065, 0.002, 0.105), vec3(0.79, 0.03, 0.28), light);
        tint += vec3(0.21, 0.10, 0.15) * glow + vec3(0.0, 0.65, 0.45) * crest;
        float alpha = 0.15 + 0.26 * light + 0.16 * glow + 0.32 * crest;
        gl_FragColor = vec4(tint, uOpacity * vFade * alpha);
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return {
    mesh,
    update(spin: number, tiltDeg: number, distance: number, opacity: number) {
      mesh.quaternion.setFromAxisAngle(north, spin % TAU).premultiply(pole);
      uniforms.uBlend.value = layout.blend.distance;
      uniforms.uSlope.value = Math.tan(tiltDeg * DEG);
      uniforms.uDistance.value = distance;
      uniforms.uOpacity.value = opacity;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
