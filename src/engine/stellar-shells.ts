import {
  AdditiveBlending, BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry,
  MathUtils, Mesh, ShaderMaterial,
} from 'three';

import { stellarShells, WIND_ENLARGEMENT } from '../lib/astro/stellar-shells';
import type { StarField } from '../lib/astro/types';
import type { StarView } from './starfield';

/**
 * Project spherical shells in one draw. Each quad spans the cone of rays
 * tangent to its sphere. This gives a smooth limb even at oblique angles,
 * without tessellating thousands of spheres or intercepting star picks.
 */
export class StellarShellLayer {
  private readonly models: ReturnType<typeof stellarShells>[];
  readonly focus: ReturnType<typeof stellarShells>;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly spheres: InstancedBufferAttribute;
  private readonly styles: InstancedBufferAttribute;
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;

  constructor(field: StarField) {
    this.models = field.ids.map((id, i) => stellarShells(id, field.masses[i]));
    // The focus is absent from the field. Draw it once at the origin.
    this.focus = stellarShells(field.focus, field.focusMass);
    this.models.push(this.focus);
    const buffer = () =>
      new InstancedBufferAttribute(new Float32Array(this.models.length * 2 * 4), 4).setUsage(DynamicDrawUsage);
    this.spheres = buffer();
    this.styles = buffer();
    this.geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.geometry.setAttribute('position', new BufferAttribute(new Float32Array([
      -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0,
    ]), 3));
    this.geometry.setAttribute('aSphere', this.spheres);
    this.geometry.setAttribute('aStyle', this.styles);
    this.mesh = new Mesh(this.geometry, new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        attribute vec4 aSphere; // centre, radius
        attribute vec4 aStyle;  // wind, reference, emphasis, opacity
        varying vec4 vStyle;
        varying vec2 vDisk;
        void main() {
          vec3 centre = (modelViewMatrix * vec4(aSphere.xyz, 1.0)).xyz;
          float radius = length(modelViewMatrix[0].xyz) * aSphere.w;
          float d = length(centre);
          if (d <= radius || centre.z > radius) {
            gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
            return;
          }
          vec3 facing = -centre / d;
          vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), facing));
          vec3 up = cross(facing, right);
          vDisk = position.xy * 1.08;
          vStyle = aStyle;
          float tangent = radius * inversesqrt(1.0 - pow(radius / d, 2.0));
          vec3 point = centre + tangent * (vDisk.x * right + vDisk.y * up);
          gl_Position = projectionMatrix * vec4(point, 1.0);
          #include <logdepthbuf_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec4 vStyle;
        varying vec2 vDisk;
        void main() {
          float r = length(vDisk);
          float pixel = max(fwidth(r), 0.0001);
          if (r > 1.0 + pixel) discard;
          #include <logdepthbuf_fragment>
          float wind = vStyle.x, reference = vStyle.y, emphasis = vStyle.z;
          float edge = 1.0 - smoothstep(1.0 - pixel, 1.0 + pixel, r);
          float rim = 1.0 - smoothstep(0.0, pixel * (1.35 + emphasis), abs(1.0 - r));
          float dash = smoothstep(-0.2, 0.2, sin(atan(vDisk.y, vDisk.x) * mix(18.0, 7.0, wind)));
          float limb = pow(min(r, 1.0), 6.0);
          float light = 0.77 + dot(vDisk, vec2(-0.17, 0.16));
          float fill = (0.055 + 0.23 * limb) * light * edge;
          float alpha = fill * (1.0 - 0.64 * reference) + rim * mix(1.0, dash, reference) * 0.68;
          vec3 tint = mix(vec3(0.09, 0.51, 0.98), vec3(1.0, 0.44, 0.095), wind);
          tint += 0.25 * emphasis * rim;
          gl_FragColor = vec4(tint, alpha * vStyle.w);
          #include <colorspace_fragment>
        }
      `,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** Inside another system the two cloud edges follow the same radial transform as its orbits. */
  showLocal(display: (au: number) => number, distance: number, fade: number) {
    const model = this.focus;
    let count = 0;
    const shell = (au: number, wind: number, reference: boolean, brightness: number) => {
      const radius = display(au);
      const opacity = brightness * fade * (1 - MathUtils.smoothstep(radius / distance, 0.48, 0.8));
      if (opacity <= 0) return;
      this.spheres.setXYZW(count, 0, 0, 0, radius);
      this.styles.setXYZW(count++, wind, reference ? 1 : 0, 0.5, opacity);
    };
    shell(model.windAu, 1, model.windReference, 0.92);
    shell(model.innerAu, 0, model.cloudReference, 0.46);
    shell(model.outerAu, 0, model.cloudReference, 0.97);
    this.commit(count);
  }

  showMap(pos: Float32Array, unitsPerAu: number, view: StarView, reach: number, fade: number) {
    const { layers, selected, target, pixelsPerUnit } = view;
    this.mesh.visible = false;
    if (fade <= 0 || !(layers.mapClouds || layers.mapWind)) return;
    let count = 0;
    const focus = this.models.length - 1;
    const windScale = layers.mapWindEnlarged ? WIND_ENLARGEMENT : 1;
    for (let i = 0; i <= focus; i++) {
      const x = i === focus ? 0 : pos[3 * i];
      const y = i === focus ? 0 : pos[3 * i + 1];
      const z = i === focus ? 0 : pos[3 * i + 2];
      const distance = Math.hypot(x - target[0], y - target[1], z - target[2]) / reach;
      const emphasis = i === selected ? 1 : i === focus ? 0.65 : 0;
      const strength = emphasis ? 1 : 1 - MathUtils.smoothstep(distance, 0.42, 1.05);
      if (strength <= 0) continue;
      const model = this.models[i];
      for (let wind = 0; wind <= 1; wind++) {
        if (wind ? !layers.mapWind : !layers.mapClouds) continue;
        const radius = (wind ? model.windAu * windScale : model.outerAu) * unitsPerAu;
        const reference = wind ? model.windReference : model.cloudReference;
        const px = radius * pixelsPerUnit;
        const sizeFade = MathUtils.smoothstep(px, 1.5, emphasis ? 5 : wind ? 9 : 18);
        if (!sizeFade) continue;
        const opacity = fade * strength * sizeFade * (emphasis ? 1.2 : wind ? 0.8 : 0.58);
        this.spheres.setXYZW(count, x, y, z, radius);
        this.styles.setXYZW(count, wind, reference ? 1 : 0, emphasis, opacity);
        count++;
      }
    }
    this.commit(count);
  }

  private commit(count: number) {
    this.geometry.instanceCount = count;
    this.mesh.visible = count > 0;
    if (!count) return;
    for (const attr of [this.spheres, this.styles]) {
      attr.clearUpdateRanges();
      attr.addUpdateRange(0, count * 4);
      attr.needsUpdate = true;
    }
  }

  dispose() {
    this.geometry.dispose();
    this.mesh.material.dispose();
  }
}
