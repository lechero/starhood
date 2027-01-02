import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, ShaderMaterial } from 'three';
import { magpieRadiator, onRadiator } from '../classes/magpie';
import type { EngineId } from '../../lib/uncharted/types';
import { mouthsOf, shutterIn } from './engine-bells';
import { warmed } from './live-gear';
import { windfallHeat } from './windfall-look';

// Heat on Windfall's radiators. A sheet of light over both faces of each panel
// takes its colour from how hot they run, brightest along the pipes. Louvres
// slide out over them from the root when she seals them, and then she is dark.

const sides = [-1, 1] as const;
const { aft, fore } = magpieRadiator;

/** Both faces of both panels as quads that know how far out along the panel, and how far forward, each corner lies. */
function sheets(lift: number) {
  const place: number[] = [], where: number[] = [], index: number[] = [];
  for (const side of sides) for (const face of sides) {
    const from = place.length / 3;
    for (const [out, along] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      // The tip is a little shorter than the root.
      const s = aft + 1 + 2 * out + along * (fore - aft - 2 - 3 * out);
      place.push(...onRadiator(side, 0.03 + 0.94 * out, s, face * lift));
      where.push(out, along);
    }
    index.push(from, from + 1, from + 2, from, from + 2, from + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
  g.setAttribute('where', new BufferAttribute(new Float32Array(where), 2));
  g.setIndex(index);
  return g;
}

export function radiatorHeat() {
  const material = new ShaderMaterial({
    uniforms: { glow: { value: 0 }, shut: { value: 0 }, time: { value: 0 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec2 where;
      varying vec2 at;
      void main(){
        at=where;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      uniform float glow,shut,time;
      varying vec2 at;
      void main(){
        #include <logdepthbuf_fragment>
        // Five pipes run out along each panel, and the heat thins on its way to the tip.
        float pipe=pow(abs(cos(at.y*15.70796)),6.);
        float flow=.86+.14*sin(at.x*9.-time*2.4+at.y*3.);
        float heat=glow*(.45+.75*pipe)*(1.-.45*at.x)*flow;
        vec3 ink=mix(vec3(.75,.06,.01),vec3(1.,.36,.06),smoothstep(.1,.55,heat));
        ink=mix(ink,vec3(1.,.86,.6),smoothstep(.6,1.15,heat));
        float open=smoothstep(shut-.02,shut+.02,at.x+.001);
        gl_FragColor=vec4(ink*heat*1.5*open,1.);
        #include <colorspace_fragment>
      }`,
  });
  const light = new Mesh(sheets(1.05), material);
  light.name = 'Radiator heat';
  light.renderOrder = 2;

  const slats = new ShaderMaterial({
    uniforms: { shut: material.uniforms.shut },
    side: DoubleSide,
    vertexShader: material.vertexShader,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      uniform float shut;
      varying vec2 at;
      void main(){
        #include <logdepthbuf_fragment>
        if(at.x>shut) discard;
        float slat=fract(at.x*14.);
        vec3 ink=mix(vec3(.006,.012,.026),vec3(.03,.055,.1),smoothstep(.0,.8,slat));
        // The leading edge carries a cold line while it travels, and a faint one when home.
        ink+=vec3(.12,.5,.62)*smoothstep(.05,0.,shut-at.x)*(shut<.99?1.:.35);
        gl_FragColor=vec4(ink,1.);
        #include <colorspace_fragment>
      }`,
  });
  const louvres = new Mesh(sheets(0.98), slats);
  louvres.name = 'Radiator louvres';
  louvres.visible = false;

  const root = new Group();
  root.name = 'Radiators';
  root.add(light, louvres);
  const { glow, shut, time } = material.uniforms;
  /** Ease to what the game says. True while anything about them moves. */
  function tick(dt: number, still = false) {
    const to = windfallHeat();
    const step = still ? 1 : 1 - Math.exp(-2.6 * dt);
    const lid = to.sealed ? 1 : 0;
    glow.value += (to.glow - glow.value) * step;
    shut.value = still ? lid : shut.value + Math.sign(lid - shut.value) * Math.min(Math.abs(lid - shut.value), dt * 1.4);
    if (!still && glow.value > 0.02) time.value += dt;
    light.visible = glow.value > 0.01 && shut.value < 1;
    louvres.visible = shut.value > 0;
    return !still && (light.visible || shut.value !== lid);
  }
  return {
    root, tick,
    dispose() {
      light.geometry.dispose();
      louvres.geometry.dispose();
      material.dispose();
      slats.dispose();
    },
  };
}

// When her drive stops the shutters close, and behind and round them her bells
// are still hot: bright at first, then red, then nothing.

/** The wall of every bell from its lip to the shutters, and the blades of those. Each corner knows how deep in it lies and where on the round. */
function throats(engine: EngineId, tier: number) {
  const place: number[] = [], where: number[] = [], index: number[] = [], n = 24;
  for (const mouth of mouthsOf(engine, tier)) {
    const { s, r } = shutterIn(mouth), first = place.length / 3;
    for (const [at, reach, deep] of [[mouth.lip + 0.14 * (s - mouth.lip), mouth.r * 0.87, 0], [mouth.lip + 0.6 * (s - mouth.lip), mouth.r * 0.745, 0.4], [s - 0.16, r - 0.1, 0.6], [s - 0.34, r * 0.26, 1]])
      for (let i = 0; i <= n; i++) {
        const a = (Math.PI * 2 * i) / n;
        place.push(at - 120, mouth.y + reach * Math.cos(a), mouth.z + reach * Math.sin(a));
        where.push(deep, i / n);
      }
    for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) {
      const a = first + j * (n + 1) + i, b = a + n + 1;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
  g.setAttribute('where', new BufferAttribute(new Float32Array(where), 2));
  g.setIndex(index);
  return g;
}
export function bellHeat() {
  const material = new ShaderMaterial({
    uniforms: { heat: { value: 0 } },
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec2 where;
      varying vec2 at;
      void main(){
        at=where;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `
      #include <logdepthbuf_pars_fragment>
      uniform float heat;
      varying vec2 at;
      void main(){
        #include <logdepthbuf_fragment>
        // The lip cools first, and the light of the throat comes through between the blades.
        float blades=.35+.65*pow(abs(cos(at.y*18.849556)),8.);
        float h=heat*(.3+.9*min(at.x,.6)/.6)*mix(1.,blades,step(.6,at.x));
        vec3 ink=mix(vec3(.62,.04,.006),vec3(1.,.34,.05),smoothstep(.12,.5,h));
        ink=mix(ink,vec3(1.,.84,.58),smoothstep(.6,1.1,h));
        gl_FragColor=vec4(ink*h*1.35,1.);
        #include <colorspace_fragment>
      }`,
  });
  const light = new Mesh(new BufferGeometry(), material);
  light.name = 'Bell heat';
  light.renderOrder = 2;
  light.visible = false;
  const { heat } = material.uniforms;
  return {
    light,
    /** Another engine hangs there. */
    hang(engine: EngineId, tier: number) {
      light.geometry.dispose();
      light.geometry = throats(engine, tier);
    },
    /** True while they glow. Nothing glows by itself for whoever wants it `still`. */
    tick(dt: number, drive: number, still = false) {
      heat.value = still ? 0 : warmed(heat.value, drive > 0.001 ? 1 : 0, dt);
      light.visible = heat.value > 0.015 && drive <= 0.001;
      return light.visible;
    },
    dispose() {
      light.geometry.dispose();
      material.dispose();
    },
  };
}
