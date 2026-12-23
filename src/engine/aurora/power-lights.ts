import type { ShaderMaterial } from 'three';
import type { Distribution } from '../../lib/flight/aurora/grid';
import { engines, mains } from '../../lib/flight/aurora/manifest';
import { fixtures, placed } from './canon';
import { plasmaPorts } from './launchers';
import { driveOffsets } from './profile';

// The exterior shell and the exposed engine room share one coordinate
// system. Only the illuminated insets in the relevant zone change color:
// around the four domes, across the thrust ports and at the plasma collars.
const [fore, aft] = fixtures.domes.map(placed),
  [port] = plasmaPorts.filter((p) => p.side > 0),
  [inner, outer] = driveOffsets.filter((y) => y > 0);
const f = (n: number) => n.toFixed(2);
const between = f((fore.x + aft.x) / 2),
  // Halfway between the inner port's outer lip and the outer port's inner one.
  lip = f((inner * 2 + outer - 5.1) / 2);
export const plantLights = `
 uniform vec4 reactors;
 uniform vec4 drives;
 uniform float plasmaPower;
 void showPower(vec3 p,inout vec3 paint,inout float light) {
   if (light<=.1) return;
   float level=1.;
   if(abs(p.y)<${f(fore.y + 8)} && p.x>=${f(aft.x - 8)} && p.x<=${f(fore.x + 8)}){
     level=p.y>0. ? (p.x< ${between} ? reactors.x : reactors.y)
                  : (p.x< ${between} ? reactors.w : reactors.z);
   } else if(p.x<-100. && abs(p.z)<3.2 && abs(p.y)<27.){
     level=p.y>0. ? (p.y>${lip} ? drives.x : drives.y)
                  : (p.y< -${lip} ? drives.w : drives.z);
   }
   else if(p.x>${f(port.pivot - 1)} && p.x<=${f(port.x + 0.5)} && abs(abs(p.y)-${f(port.y)})<1.8 && abs(p.z-(${f(port.z)}))<1.8){
     level=plasmaPower;
   }
   if(level<.01){paint=vec3(.014,.028,.052); light=0.;}
   else if(level<1.){paint=vec3(1.,.28,.03);light*=level;}
 }`;
export const powerUniforms = () => ({
  plasmaPower: { value: 1 },
  reactors: { value: [1, 1, 1, 1] },
  drives: { value: [1, 1, 1, 1] },
});
export function illuminate(material: ShaderMaterial, grid: Distribution) {
  const plasma = grid.rows.plasma;
  material.uniforms.plasmaPower.value = plasma.online ? plasma.health / 100 : 0;
  for (let i = 0; i < 4; i++) {
    const reactor = grid.rows[mains[i]],
      drive = grid.rows[engines[i]];
    material.uniforms.reactors.value[i] = reactor.online ? reactor.power / 100 : 0;
    material.uniforms.drives.value[i] = drive.online ? drive.health / 100 : 0;
  }
}
