import { BufferAttribute, BufferGeometry, Mesh, MeshStandardMaterial, Vector4, type Material } from 'three';
import { companyPaint, sunlitPaint, swap } from './company-paint';

// Everything that moves on the ships of the company, in one draw: cranes,
// loaders, radar bars, and the pipes and bells that glow while they are hot.
// Where a ship lies is a place and a size, how hot she is one number, and the
// card does the rest.

const head = (most: number) => `attribute float who;
 attribute vec4 turn;
 attribute vec3 hub,axle;
 uniform float clock;
 uniform vec4 lies[${most}];
 uniform float heats[${most}];
 vec3 spun(vec3 v,vec3 a,float t){ return v*cos(t)+cross(a,v)*sin(t)+a*dot(a,v)*(1.-cos(t)); }
 void moved(inout vec3 at,inout vec3 side,inout vec3 tone,inout float shine){
   int me=int(who+.5);
   float beat=clock*turn.y+turn.w*6.2832;
   if(turn.x<1.5){
     float t=turn.x<.5?beat:turn.z*sin(beat);
     at=hub+spun(at-hub,axle,t); side=spun(side,axle,t);
   } else if(turn.x<2.5){
     // It slows down well before the end of the rail.
     float s=sin(beat); at+=axle*turn.z*s*(1.5-.5*s*s);
   } else {
     // Plain iron when cold, then red, then orange, and only then the colour of the fire.
     float h=heats[me];
     vec3 warm=mix(mix(vec3(.13,.11,.11),vec3(.6,.03,.005),smoothstep(0.,.14,h)),vec3(1.,.3,.05),smoothstep(.14,.55,h));
     tone=mix(warm,tone,smoothstep(.55,.95,h));
     shine=.02+shine*h*(.35+.65*h);
   }
   at=at*lies[me].w+lies[me].xyz;
 }`;
export function gearMaterial(most: number, paint: Material, uniforms: Record<string, { value: unknown }>) {
  if (paint instanceof MeshStandardMaterial) return sunlitPaint(paint, { head: head(most), uniforms });
  const material = companyPaint();
  Object.assign(material.uniforms, uniforms);
  material.vertexShader = swap(material.vertexShader, [
    [' attribute float glow;', head(most) + '\n attribute float glow;'],
    ['emissive=glow; grid=cell;', 'emissive=glow; grid=cell;\n   vec3 at=position; moved(at,side,paint,emissive); place=vec4(at,1.);'],
  ]);
  return material;
}

/** The gear of up to `most` ships, lit as `paint` is. A hull has her bow along +y, and here it is along +x. */
export function liveGear(most: number, paint: Material) {
  const lies = Array.from({ length: most }, () => new Vector4(0, 0, 0, 1)), heats = new Float32Array(most), clock = { value: 0 };
  const material = gearMaterial(most, paint, { clock, lies: { value: lies }, heats: { value: heats } });
  const mesh = new Mesh(new BufferGeometry(), material);
  mesh.name = 'Gear of the company';
  mesh.frustumCulled = false;
  mesh.visible = false;
  const sizes: Record<string, number> = { who: 1 };
  return {
    mesh, lies, heats, clock,
    /** Somebody came or went. In the order of `lies`. */
    gather(list: readonly (BufferGeometry | undefined)[]) {
      const lists: Record<string, number[]> = {}, index: number[] = [], who: number[] = [];
      list.forEach((gear, n) => {
        if (!gear) return;
        const first = who.length;
        for (const [name, { array, itemSize }] of Object.entries(gear.attributes)) {
          const to = (lists[name] ??= []);
          // Places and directions turn with the hull, and nothing else does.
          if (['position', 'normal', 'hub', 'axle'].includes(name)) for (let i = 0; i < array.length; i += 3) to.push(array[i + 1], -array[i], array[i + 2]);
          else for (const v of array) to.push(v);
          sizes[name] = itemSize;
        }
        for (let i = 0; i < gear.getAttribute('position').count; i++) who.push(n);
        for (const i of gear.index!.array) index.push(first + i);
      });
      mesh.geometry.dispose();
      mesh.geometry = new BufferGeometry();
      for (const [name, from] of Object.entries({ ...lists, who })) mesh.geometry.setAttribute(name, new BufferAttribute(new Float32Array(from), sizes[name]));
      mesh.geometry.setIndex(index);
      mesh.visible = index.length > 0;
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
    },
  };
}
/** How hot she is a moment later: quick to glow while she burns, and half a minute to go dark. */
export const warmed = (heat: number, burn: number, dt: number) => burn > heat ? heat + (burn - heat) * (1 - Math.exp(-dt * 1.4)) : heat + (burn - heat) * (1 - Math.exp(-dt / 11));
