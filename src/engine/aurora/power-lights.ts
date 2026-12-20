import type { ShaderMaterial } from 'three';
import type { Distribution } from '../../lib/flight/aurora/grid';
import { engines, mains } from '../../lib/flight/aurora/manifest';

// The exterior shell and the exposed engine room share one coordinate
// system. Only the illuminated insets in the relevant zone change color.
export const plantLights = `
 uniform vec4 reactors;
 uniform vec4 drives;
 void showPower(vec3 p,inout vec3 paint,inout float light) {
   if (light<=.1) return;
   float level=1.;
   if(abs(p.y)<15. && p.x>=-87. && p.x<=-56.){
     level=p.y>0. ? (p.x< -71.5 ? reactors.x : reactors.y)
                  : (p.x< -71.5 ? reactors.w : reactors.z);
   } else if(p.x<-90. && abs(p.z)<5. && abs(p.y)<21.5){
     level=p.y>0. ? (p.y>11. ? drives.x : drives.y)
                  : (p.y< -11. ? drives.w : drives.z);
   }
   if(level<.01){paint=vec3(.014,.028,.052); light=0.;}
   else if(level<1.){paint=vec3(1.,.28,.03);light*=level;}
 }`;
export const powerUniforms = () => ({ reactors: { value: [1, 1, 1, 1] }, drives: { value: [1, 1, 1, 1] } });
export function illuminate(material: ShaderMaterial, grid: Distribution) {
  for (let i = 0; i < 4; i++) {
    const reactor = grid.rows[mains[i]],
      drive = grid.rows[engines[i]];
    material.uniforms.reactors.value[i] = reactor.online ? reactor.power / 100 : 0;
    material.uniforms.drives.value[i] = drive.online ? drive.health / 100 : 0;
  }
}
