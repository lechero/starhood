import { Vector4 } from 'three';
import { maxWounds } from '../aurora/mesh';

// What can happen to a ship in the finish. A battle burns her plating, a
// stealth skin hums and hides her, and a bad lamp goes out now and then. A
// ship pays only for what she has: each of the three is left out of the
// material of a ship that asks for none.

export type Marks = {
  /** She shows the marks of a battle. */
  scarred?: boolean;
  /** She wears a stealth skin. */
  hides?: boolean;
  /** One orange lamp in five is bad. */
  flickers?: boolean;
};

export const markUniforms = () => ({
  wounded: { value: false },
  /** Place and size of each wound, in the space of the ship. */
  wounds: { value: Array.from({ length: maxWounds }, () => new Vector4(0, 0, 0, 0)) },
  woundHeat: { value: new Float32Array(maxWounds) },
  /** From 0 to 1, how far a ship that hides has gone dark. */
  quiet: { value: 0 },
  /** 1 while her skin hums, and the clock of the hum in seconds. */
  veil: { value: 0 },
  hum: { value: 0 },
  /** Seconds. At 0 every lamp burns. */
  flicker: { value: 0 },
});

/** What the vertex shader does to `vGlow`. */
export const flickering = `
          if(flicker>0.&&glow>.7&&color.r>2.5*color.b){
            float lamp=fract(sin(dot(floor(position/9.),vec3(12.99,78.23,37.72)))*43758.55);
            if(lamp<.2)vGlow*=mix(1.,.12,step(.62,fract(sin(floor(flicker*(5.+20.*lamp))*(3.1+lamp))*917.3)));
          }`;

export const markPars = `
        uniform bool wounded; uniform vec4 wounds[${maxWounds}]; uniform float woundHeat[${maxWounds}];
        uniform float quiet,veil,hum;`;

/** Chars the plating about each hole, down to the frames. Its rim glows while it is hot. */
export const burned = `
        float burnt=0.; vec3 ember=vec3(0.);
        if(wounded)for(int i=0;i<${maxWounds};i++){
          float radius=wounds[i].w,off=distance(vShip,wounds[i].xyz);
          if(radius<=0.||off>radius*1.8)continue;
          float grit=hash(floor(vPlace*3.1)+float(i)*5.),torn=soft(vPlace*9./radius+float(i)*7.);
          float scar=off/radius+.1*grit+.42*(torn-.5);
          float burn=1.-smoothstep(.62,1.3,scar),pit=1.-smoothstep(.16,.4,scar);
          float rim=1.-smoothstep(0.,.09,abs(scar-.38)),crack=1.-smoothstep(0.,.07,abs(scar-.8+.2*grit));
          float hot=woundHeat[i];
          diffuseColor.rgb=mix(mix(diffuseColor.rgb,vec3(.02,.016,.017)*(.5+grit),burn),vec3(.002),pit);
          ember+=burn*(1.-.7*pit)*vec3(1.,.24,.04)*(hot*.7+hot*(crack+2.*step(.94,grit)))+vec3(1.,.5,.14)*rim*hot*2.4;
          burnt=max(burnt,burn); bump-=pit*min(radius*.12,2.); lampLight*=1.-burn;
        }`;

/** Takes her light away, and leaves a hole in the stars with a rim that shimmers. */
export const hidden = `
        {
          float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
          outgoingLight=(outgoingLight-totalEmissiveRadiance)*(1.-(.86+.12*veil)*quiet)+totalEmissiveRadiance*(1.-quiet);
          if(veil>0.){
            // Lit, a thin violet line walks her from bow to stern and rests before it comes again.
            // At second 0 it stands ahead of the bow, so a still picture has none.
            float gone=290.-mod(hum*38.,640.)-vShip.x,thin=max(.55,1.5*fwidth(vShip.x));
            float walk=exp(-gone*gone/(thin*thin))+.05*exp(gone/16.)*step(gone,0.);
            outgoingLight+=veil*(1.-quiet)*vec3(.46,.33,1.)*walk*(.55+.45*hash(floor(vPlace*.3)));
            float ripple=.5+.5*sin(vShip.x*.055+vShip.z*.09-hum*1.1)*sin(vShip.x*.021+hum*.47);
            outgoingLight+=veil*quiet*vec3(.4,.4,1.)*pow(edge,1.6)*(.12+1.1*ripple*ripple);
          }
        }`;
