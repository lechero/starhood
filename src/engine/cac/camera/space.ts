import {
  AdditiveBlending,
  BackSide,
  Mesh,
  PMREMGenerator,
  Quaternion,
  Scene,
  ShaderMaterial,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  Vector3,
  type PerspectiveCamera,
  type WebGLRenderer,
} from 'three';
import { livingSol } from '../../../lib/world/system';
import { planet } from '../../ship-worlds';
import { createSky } from '../../sky';
import { makeGlowTexture } from '../../textures';
import type { FilmSky } from '../types';
import { clamp, dot, long, unit } from './lens';

// What stands behind the fight: the stars, the Sun, and the worlds as large as
// they are from there. And the light that all of it throws on a hull.

/** The colour of the light a world gives back. */
const glows: Record<string, [number, number, number]> = {
  earth: [0.55, 0.72, 1],
  moon: [0.72, 0.7, 0.66],
  mars: [0.95, 0.5, 0.3],
};
const plain: [number, number, number] = [0.6, 0.62, 0.68];

export function makeSpace(renderer: WebGLRenderer, wake: () => void, phone: boolean) {
  const scene = new Scene(),
    dots = makeGlowTexture(0.06),
    sky = createSky(dots, renderer.getPixelRatio());
  sky.setOpacity(0.95);
  scene.add(sky.group);
  const globes = new Map<string, ReturnType<typeof planet>>();
  const poles = new Map<string, Quaternion>();
  const disc = new SpriteMaterial({
      map: dots,
      color: 0xfffaf0,
      blending: AdditiveBlending,
      depthWrite: false,
      depthTest: false,
    }),
    halo = new SpriteMaterial({
      map: dots,
      color: 0xffd9a0,
      blending: AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      opacity: 0.5,
    });
  const sun = [new Sprite(halo), new Sprite(disc)];
  sun[0].scale.setScalar(26);
  sun[1].scale.setScalar(7);
  for (const s of sun) {
    s.renderOrder = -5;
    scene.add(s);
  }

  // ── What a hull reflects ──
  const around = new Scene(),
    dome = new Mesh(
      new SphereGeometry(10, 48, 32),
      new ShaderMaterial({
        side: BackSide,
        uniforms: {
          sun: { value: new Vector3(0, 0, 1) },
          world: { value: new Vector3(0, 1, 0) },
          tint: { value: new Vector3() },
          wide: { value: 0 },
          lit: { value: 1 },
        },
        vertexShader:
          'varying vec3 d; void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `
          varying vec3 d; uniform vec3 sun,world,tint; uniform float wide,lit;
          void main(){
            vec3 n=normalize(d),c=vec3(.052,.06,.08);
            // The band of stars, which keeps an edge on a hull in the dark.
            c+=vec3(.2,.22,.3)*exp(-pow((n.z-.35*n.x)*2.6,2.))*.5;
            float off=acos(clamp(dot(n,world),-1.,1.));
            float face=1.-smoothstep(wide*.82,wide*1.1+.05,off);
            // The day side of the world is bright, and its night side is nearly black.
            float day=smoothstep(-.35,.75,dot(normalize(n-world*.75),sun)+.25);
            c+=tint*(face*(.12+1.7*day)+.34*exp(-3.*max(0.,off-wide))*step(.001,wide));
            float s=max(0.,dot(n,sun));
            c+=lit*vec3(1.,.93,.82)*(10.*smoothstep(.985,.995,s)+.6*pow(s,14.));
            gl_FragColor=vec4(c,1.);
          }`,
      }),
    );
  around.add(dome);
  const maker = new PMREMGenerator(renderer);
  let light: ReturnType<PMREMGenerator['fromScene']> | undefined,
    lightKey = '';
  const inverse = new Quaternion();

  return {
    scene,
    /** The way to the brightest world, its colour and how much of the sky it fills, for the lamp that stands for it. */
    shine: { way: [0, 1, 0] as [number, number, number], tint: plain, power: 0 },
    /** Puts everything in its place. `camera` only turns. Gives back a new light when the old one is wrong by now. */
    set(film: FilmSky, camera: PerspectiveCamera) {
      const u = dome.material.uniforms;
      inverse.set(...film.axes).invert();
      sky.group.quaternion.copy(inverse);
      for (const s of sun) s.position.set(...film.sun).multiplyScalar(50);
      const earth = film.worlds.find((w) => w.id === 'earth')?.fromSun ?? [1, 0, 0];
      const here = new Set<string>();
      let best = 0,
        bright = film.worlds[0],
        covered = false;
      for (const world of film.worlds) {
        const far = long(world.at),
          half = Math.asin(clamp(world.radius / Math.max(far, world.radius * 1.001)));
        if (half < 0.0012) continue;
        let globe = globes.get(world.id);
        if (!globe) {
          const body = livingSol.bodies.find((b) => b.id === world.id);
          if (!body) continue;
          globe = planet(body, wake);
          globes.set(world.id, globe);
          poles.set(world.id, globe.pole.quaternion.clone());
          scene.add(globe.pole);
        }
        here.add(world.id);
        globe.pole.visible = true;
        globe.pole.quaternion.copy(inverse).multiply(poles.get(world.id)!);
        // Nearer worlds stand before farther ones.
        const stand = 30 + 12 * clamp(Math.log10(far / 1e6) / 4);
        globe.pole.position.set(...unit(world.at)).multiplyScalar(stand);
        globe.pole.scale.setScalar(stand * Math.sin(half));
        globe.rotate(film.jd, !phone && half > 0.05, world.fromSun, earth, camera, 0);
        if (half > best) [best, bright] = [half, world];
        covered ||= dot(unit(world.at), film.sun) > Math.cos(half);
      }
      for (const [id, globe] of globes) if (!here.has(id)) globe.pole.visible = false;
      for (const s of sun) s.visible = !covered;

      const near = best > 0.01 ? unit(bright.at) : ([0, 1, 0] as const),
        tint = best > 0.01 ? (glows[bright.id] ?? plain) : plain;
      // How much of the day side looks this way.
      const day = best > 0.01 ? clamp(0.5 - 0.62 * dot([...near], film.sun) + 0.12) : 0;
      this.shine = { way: [...near], tint, power: day * clamp(best / 0.5) };
      const key = [...film.sun, ...near, best].map((v) => Math.round(v * 12)).join() + film.lit;
      if (key === lightKey && light) return undefined;
      lightKey = key;
      u.sun.value.set(...film.sun);
      u.world.value.set(...near);
      u.tint.value.set(...tint);
      u.wide.value = best > 0.01 ? best : 0;
      u.lit.value = film.lit ? 1 : 0;
      const old = light;
      light = maker.fromScene(around, 0.012);
      old?.dispose();
      return light.texture;
    },
    dispose() {
      sky.dispose();
      for (const globe of globes.values()) globe.dispose();
      disc.dispose();
      halo.dispose();
      dots.dispose();
      dome.geometry.dispose();
      dome.material.dispose();
      light?.dispose();
      maker.dispose();
    },
  };
}
