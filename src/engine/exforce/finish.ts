import { Color, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { finishMaterial, type Coat } from '../finish/finish';
import type { ShipModel, Skin } from './model';

// The hulls of Expeditionary Force in the finish that every ship of the
// encyclopedia wears: plating in its true size, under one sun. What differs
// from people to people stays: lacquer or chalk, a beetle's shifting colour, a
// hull that is only partly in this space, and drives that can go out.

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** How a people keeps its ships, read from the look of the hull. */
export function coatOf({ seams = 1, gloss = 1, sheen = 0xffffff }: Skin = {}): Coat {
  const plated = clamp(seams),
    // Whoever lacquers a hull also cleans it.
    worn = seams ? clamp(1.12 - 0.58 * gloss) : 0;
  const lamp = new Color(sheen).lerp(new Color(1, 0.92, 0.78), 0.55);
  return {
    plated,
    worn,
    open: plated * (0.12 + 0.75 * worn),
    lamps: seams < 0.1 ? 0 : 0.26,
    lampColor: [lamp.r, lamp.g, lamp.b],
    // Every edge catches as much light as the finish allows, so that the
    // plates of a dark hull show from afar.
    relief: 100,
  };
}

/** Puts a piece of shader before or after a line of the finish. The line has to be there. */
function weave(shader: string, line: string, by: (line: string) => string) {
  if (!shader.includes(line)) throw new Error('The finish has no line ' + line);
  return shader.replace(line, by);
}
const lit = 'float lit=max(0.,vGlow);',
  glass = 'bool glass=paint.b>.24&&paint.b>paint.r*2.7&&lit<.6;',
  worn = 'mix(paint*tone,vec3(.46,.48,.5),.55*wear)',
  rough = 'clamp(.5+rough',
  shine = '#include <emissivemap_fragment>',
  begin = '#include <clipping_planes_fragment>',
  common = '#include <common>';

/** `unit` is the number of units of the picture that go to a meter. */
export function exforceFinish(look: Skin = {}, metres: number, unit?: number) {
  const { gloss = 1, film = 0, phase = 0 } = look;
  const material = finishMaterial({ metres, unit, ...coatOf(look) });
  material.clearcoat = 0.8 * clamp((gloss - 1) * 0.9);
  material.clearcoatRoughness = 0.14;
  const live = { time: { value: 0 }, power: { value: 1 } };
  const finish = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms, renderer: WebGLRenderer) => {
    // Before the finish takes them, these lines are still where three.js put them.
    let { fragmentShader } = shader;
    if (film)
      fragmentShader = weave(
        fragmentShader,
        '#include <roughnessmap_fragment>',
        (line) => `{
          // The colour turns with the angle, as on a beetle or on oil.
          float facing=abs(dot(normalize(vNormal),normalize(vViewPosition)));
          vec3 hue=.5+.5*cos(6.2832*(vec3(0.,.17,.4)+1.15*(1.-facing)+.0019*vShip.x+.006*vShip.z));
          vec3 c=diffuseColor.rgb;
          diffuseColor.rgb=mix(c,c*.35+hue*(.16+.75*dot(c,vec3(.3,.5,.2))),${film.toFixed(3)}*step(vGlow,.3));
        }
        ${line}`,
      );
    if (phase) {
      fragmentShader = weave(
        fragmentShader,
        begin,
        (line) => `${line}
        float rim=0.;
        {
          // Patches drift out of this space and back. Their edges crawl.
          float there=soft(vShip*.021+vec3(time*.045,-time*.03,time*.02))+.35*soft(vShip*.09-vec3(time*.09));
          float gone=there/1.35-${(1 - phase * 0.62).toFixed(3)};
          if(gone>0.&&hash(gl_FragCoord.xy+floor(time*9.))<smoothstep(0.,.09,gone))discard;
          rim=smoothstep(-.1,0.,gone);
        }`,
      );
      fragmentShader = weave(fragmentShader, shine, (line) => `${line}\ntotalEmissiveRadiance+=vec3(.21,.1,.34)*rim;`);
    }
    shader.fragmentShader = weave(fragmentShader, common, (line) => `${line}\nuniform float time,power;`);
    finish(shader, renderer);
    Object.assign(shader.uniforms, live);
    const changes = [
      [lit, 'float lit=max(0.,vGlow)*(vGlow>1.?power:1.);'],
      // Every pane on these hulls is lit, and blue is only a paint.
      [glass, 'const bool glass=false;'],
      // These hulls are painted dark. Bare metal shows a shade lighter than the
      // paint round it, or the wear would drown every number and stripe.
      [worn, 'mix(paint*tone*1.3,min(vec3(.46,.48,.5),paint*2.1+.02),.5*wear)'],
      // Chalk is dull, and lacquer is smooth.
      [rough, `clamp(${(0.64 - 0.15 * gloss).toFixed(3)}+rough`],
    ];
    for (const [line, by] of changes) shader.fragmentShader = weave(shader.fragmentShader, line, () => by);
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => [key(), 'exforce', gloss, film, phase].join();
  return Object.assign(material, {
    /** `time` moves a hull that fades. `power` is 0 while the drives are out. */
    live,
  });
}
export type HullFinish = ReturnType<typeof exforceFinish>;
export const finishOf = (model: Pick<ShipModel, 'skin'>, metres: number, unit?: number) =>
  exforceFinish(model.skin, metres, unit);
