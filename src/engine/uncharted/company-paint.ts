import type { MeshStandardMaterial } from 'three';
import { hullMaterial } from '../hull-material';
import { paneLights } from '../station-kit';

// The paint of the class hulls, for ships that are drawn with the kit of the
// stations: where the kit asks for a wall of windows it lights them one by one.
// Off a rock the sun of the scene lights a ship, and her lamps are her own.

/** Puts something in the place of a line of a shader, and says so when that line is gone. */
export function swap(shader: string, lines: readonly (readonly [from: string, to: string])[]) {
  for (const [from, to] of lines) {
    if (!shader.includes(from)) throw new Error('The shader of the hulls has no line: ' + from);
    shader = shader.replace(from, to);
  }
  return shader;
}
const windows = paneLights.replaceAll('hash(', 'pick(');
export function companyPaint() {
  const material = hullMaterial();
  material.vertexShader = swap(material.vertexShader, [
    [' attribute float glow;', ' attribute float glow;\n attribute vec2 cell;\n varying vec2 grid;'],
    ['emissive=glow;', 'emissive=glow; grid=cell;'],
  ]);
  material.fragmentShader = swap(material.fragmentShader, [
    [' varying float emissive;', ' varying float emissive;\n varying vec2 grid;\n' + windows],
    ['   float metal=', '   vec3 wall=paint, lamps=paint*max(emissive,0.);\n   if(emissive<0.)lamps=panes(grid,-emissive,wall,panel);\n   float metal='],
    ['vec3 rgb=paint*light*panel;', 'vec3 rgb=wall*light*panel;'],
    ['rgb+=paint*emissive;', 'rgb+=lamps;'],
  ]);
  return material;
}
/** The same for a material that is lit by the lamps of a scene. `moves` is GLSL for the corners, as in live-gear.ts. */
export function sunlitPaint(paint: MeshStandardMaterial, moves?: { head: string; uniforms: Record<string, { value: unknown }> }) {
  const material = paint.clone();
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, moves?.uniforms);
    shader.vertexShader = swap(shader.vertexShader, [
      ['#include <common>', '#include <common>\nattribute float glow;\nattribute vec2 cell;\nvarying vec2 grid;\nvarying float shines;\n' + (moves?.head ?? '')],
      ['#include <color_vertex>', '#include <color_vertex>\nvec3 here=position,facing=normal;\ngrid=cell; shines=glow;' + (moves ? '\nvec3 tone=color;\nmoved(here,facing,tone,shines);\nvColor.rgb=tone;' : '')],
      ['#include <beginnormal_vertex>', 'vec3 objectNormal=facing;'],
      ['#include <begin_vertex>', 'vec3 transformed=here;'],
    ]);
    shader.fragmentShader = swap(shader.fragmentShader, [
      ['#include <common>', '#include <common>\nvarying vec2 grid;\nvarying float shines;\n' + windows],
      ['#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 wall=diffuseColor.rgb, lamps=wall*max(shines,0.);
        float plate=1.;
        if(shines<0.)lamps=panes(grid,-shines,wall,plate);
        diffuseColor.rgb=wall;
        totalEmissiveRadiance+=lamps;`],
    ]);
  };
  material.customProgramCacheKey = () => 'sunlit company' + Number(!!moves);
  return material;
}
