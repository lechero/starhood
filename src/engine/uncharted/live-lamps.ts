import { MeshBasicMaterial } from 'three';

// Lamps with a life of their own. They blink, glow and spit in the shader, by a
// number that every corner of a lamp carries, so a hundred of them are one draw.

/** How a lamp burns. The part behind the point is where in its turn it begins. */
export const beats = { steady: 0, beacon: 1, ember: 2, spark: 3, sun: 4 } as const;
export type Beat = keyof typeof beats;
/** One material for every lamp of a base. `calm` holds them still, `day` is what the sun gives. */
export function liveLamps() {
  const uniforms = { clock: { value: 0 }, calm: { value: 0 }, day: { value: 1 } };
  const material = new MeshBasicMaterial({ vertexColors: true });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uClock: uniforms.clock, uCalm: uniforms.calm, uDay: uniforms.day });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float beat; uniform float uClock,uCalm,uDay; varying float vBurn;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float kind=floor(beat), turn=fract(beat);
        float flash=step(.84,fract(uClock*.55+turn)), slow=.76+.24*sin(uClock*1.6+turn*6.2832);
        float spit=step(.5,fract(uClock*.13+turn))*step(.45,fract(sin(floor(uClock*19.)*12.9898+turn*78.233)*43758.5453));
        vBurn=kind<.5?1.:kind<1.5?mix(.12+.88*flash,.75,uCalm):kind<2.5?mix(slow,.9,uCalm):kind<3.5?spit*(1.-uCalm):.12+.88*uDay;`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vBurn;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n// A torch that is off is not there, and no black spot before a window.\nif(vBurn<.01)discard;\ndiffuseColor.rgb*=vBurn;');
  };
  return { material, uniforms };
}
