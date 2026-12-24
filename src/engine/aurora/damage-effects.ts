import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  Points,
  RingGeometry,
  ShaderMaterial,
  Sprite,
  SpriteMaterial,
  type Texture,
} from 'three';
import type { Vec3 } from '../../lib/astro/kepler';
import type { Grid } from '../../lib/flight/aurora/grid';
import { fireReach, outward } from './damage';
import { ramp } from './flight-physics';
import { maxBlazes, maxWounds } from './mesh';
import { fragments } from './range-effects';

// What battle damage looks like: sparks and venting gas from a wound, the
// flash of a hit, and the scars and fires on Aurora's own plating. How bad
// each of them is comes from engine/aurora/damage.ts and the battle. Nothing
// here changes either.

const fraction = (n: number) => n - Math.floor(n);

// One wound that throws sparks, or vents gas. Lengths are in the units of
// whatever the points hang from: hull units on Aurora, metres in a battle.
export interface Emitter {
  at: Vec3;
  aim: Vec3;
  // From 0 to 1: how far and how thickly it throws.
  power: number;
  // How far the furthest spark travels, and the size of one.
  reach: number;
  size: number;
  // Air and ice from an open hull, instead of burning metal.
  gas?: boolean;
}

// Every spark of every wound in one draw. A spark's whole flight is worked
// out on the card from the clock, so only a change to the wounds touches the
// buffers.
export function sparks(dot: Texture, capacity: number, per = 36) {
  const count = capacity * per;
  const geometry = new BufferGeometry();
  const at = new Float32BufferAttribute(new Float32Array(count * 3), 3),
    aim = new Float32BufferAttribute(new Float32Array(count * 3), 3),
    kind = new Float32BufferAttribute(new Float32Array(count * 4), 4);
  geometry.setAttribute('position', at);
  geometry.setAttribute('aim', aim);
  geometry.setAttribute('kind', kind);
  geometry.setAttribute(
    'seed',
    new Float32BufferAttribute(
      Float32Array.from({ length: count }, (_, i) => fraction(i * 0.61803398875 + 0.137)),
      1,
    ),
  );
  const material = new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    uniforms: { map: { value: dot }, time: { value: 0 }, viewport: { value: 800 } },
    vertexShader: `
      attribute vec3 aim;
      attribute vec4 kind;
      attribute float seed;
      uniform float time,viewport;
      varying float life,gas,power,dim;
      float h(float n){return fract(sin(n*91.3458)*47453.5453);}
      void main(){
        gas=kind.x; power=kind.y;
        float rate=mix(.5,.95,h(seed+.3))*(gas>.5?1.3:1.);
        float phase=time*rate+seed*31.7;
        life=fract(phase);
        float turn=floor(phase);
        vec3 jitter=vec3(h(seed*1.7+turn*.131),h(seed*2.9+turn*.173),h(seed*4.1+turn*.117))-.5;
        vec3 dir=normalize(aim+jitter*(gas>.5?.5:1.25));
        // Gas streams out evenly. Sparks leave fast and seem to hang.
        float travel=gas>.5?life:1.-(1.-life)*(1.-life);
        vec4 mv=modelViewMatrix*vec4(position+dir*kind.z*(.35+.65*power)*travel,1.);
        gl_Position=projectionMatrix*mv;
        float px=kind.w*(.55+1.5*life)*(.5+power)*length(modelViewMatrix[0].xyz)
          *projectionMatrix[1][1]*viewport*.5/max(1e-5,-mv.z);
        gl_PointSize=clamp(px,1.,72.);
        // A spark smaller than a pixel dims instead of shimmering.
        dim=clamp(px,.12,1.);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying float life,gas,power,dim;
      void main(){
        float a=texture2D(map,gl_PointCoord).a*smoothstep(0.,.07,life)*(1.-life)*step(.004,power)*dim;
        vec3 c=gas>.5?mix(vec3(.85,.94,1.),vec3(.4,.62,1.),life)
          :mix(vec3(1.,.94,.72),vec3(1.,.27,.04),smoothstep(0.,.55,life));
        gl_FragColor=vec4(c*(gas>.5?.5:1.3),a);
        #include <colorspace_fragment>
      }`,
  });
  const points = new Points(geometry, material);
  // The origins say nothing of how far the sparks fly.
  points.frustumCulled = false;
  points.visible = false;
  let last = '';
  return {
    points,
    set(list: readonly Emitter[]) {
      const used = list.slice(0, capacity);
      const key = JSON.stringify(used);
      points.visible = used.length > 0;
      if (key === last) return;
      last = key;
      for (let e = 0; e < capacity; e++) {
        const emitter = used[e];
        for (let i = e * per; i < (e + 1) * per; i++) {
          if (emitter) {
            at.setXYZ(i, ...emitter.at);
            aim.setXYZ(i, ...emitter.aim);
          }
          kind.setXYZW(i, +!!emitter?.gas, emitter?.power ?? 0, emitter?.reach ?? 0, emitter?.size ?? 0);
        }
      }
      at.needsUpdate = aim.needsUpdate = kind.needsUpdate = true;
    },
    tick(time: number, viewport: number) {
      material.uniforms.time.value = time;
      material.uniforms.viewport.value = viewport;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}

// A small pool of explosions: a white core, a wider flame, a shock ring and
// streaks of spall. The oldest gives way when all of them are burning.
export function blasts(glow: Texture, count = 6) {
  const root = new Group();
  const halo = (color: number) =>
    new SpriteMaterial({ map: glow, color, blending: AdditiveBlending, depthWrite: false });
  const whiteHot = halo(0xfff4ce),
    flame = halo(0xff8234);
  const wave = new RingGeometry(0.955, 1, 56),
    shard = fragments();
  const additive = { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide };
  const spall = new MeshBasicMaterial({ ...additive, vertexColors: true });
  const pool = Array.from({ length: count }, (_, i) => {
    const group = new Group();
    const core = new Sprite(whiteHot),
      flare = new Sprite(flame),
      ring = new Mesh(wave, new MeshBasicMaterial({ ...additive, color: 0xffb46a })),
      splinters = new Mesh(shard, spall);
    ring.rotation.set(1.1 + i * 0.9, i * 2.3, 0);
    splinters.rotation.set(i * 1.7, i * 0.6, i * 2.9);
    group.add(core, flare, ring, splinters);
    group.visible = false;
    root.add(group);
    return { group, core, flare, ring, splinters, age: Infinity, life: 1, size: 1 };
  });
  return {
    root,
    fire(at: Vec3, size: number, life = 0.9) {
      const blast = pool.reduce((a, b) => (b.age > a.age ? b : a));
      blast.group.position.fromArray(at);
      Object.assign(blast, { age: 0, life, size });
    },
    // True while any of them is still burning.
    update(dt: number) {
      let burning = false;
      for (const blast of pool) {
        blast.age += dt;
        const k = blast.age / blast.life;
        blast.group.visible = k < 1;
        if (k >= 1) continue;
        burning = true;
        const spread = 1 - Math.exp(-5 * k),
          fade = 1 - ramp(k, 0.2, 1);
        blast.core.scale.setScalar(blast.size * 1.1 * (0.5 + 0.5 * ramp(k, 0, 0.08)) * (1 - ramp(k, 0.05, 0.5)));
        blast.flare.scale.setScalar(blast.size * 2.6 * (0.45 + 0.55 * ramp(k, 0, 0.1)) * fade);
        blast.ring.scale.setScalar(blast.size * (0.4 + 2.2 * spread));
        blast.ring.material.opacity = 0.8 * fade;
        blast.splinters.scale.setScalar(blast.size * (0.15 + 1.9 * spread) * Math.sqrt(fade));
      }
      return burning;
    },
    dispose() {
      root.removeFromParent();
      wave.dispose();
      shard.dispose();
      for (const blast of pool) blast.ring.material.dispose();
      for (const material of [whiteHot, flame, spall]) material.dispose();
    },
  };
}

export type HullDamage = Pick<Grid, 'scars' | 'casualties'>;
type Hull = Mesh<BufferGeometry, ShaderMaterial>;

// Aurora's own damage, in hull units: the scars burned into her plating, the
// fires that show through them and the air going out of an open hull.
export function hullDamage(hull: Hull, dot: Texture, glow: Texture) {
  const root = new Group();
  root.name = 'Battle damage';
  const u = hull.material.uniforms;
  // Her craft are painted with the same material in their own coordinates.
  // Only the hull itself may be scarred.
  let marked = false;
  hull.onBeforeRender = () => {
    u.wounded.value = marked;
    hull.material.uniformsNeedUpdate = true;
  };
  hull.onAfterRender = () => {
    u.wounded.value = false;
    hull.material.uniformsNeedUpdate = true;
  };
  const plume = sparks(dot, 8, 44);
  const burst = blasts(glow, 4);
  const halo = (color: number) =>
    new SpriteMaterial({ map: glow, color, blending: AdditiveBlending, depthWrite: false });
  const ember = halo(0xff6a24),
    frost = halo(0x9fd4ff);
  const glows = Array.from({ length: 8 }, () => {
    const sprite = new Sprite(ember);
    sprite.visible = false;
    return sprite;
  });
  root.add(plume.points, burst.root, ...glows);
  // When each scar was first seen, on this view's own clock. A scar already
  // there when the view opens is cold.
  const seen = new Map<number, number>();
  let primed = false,
    clock = 0;

  return {
    root,
    // Draw the damage as it stands. True while something is still moving.
    update(damage: HullDamage | undefined, dt: number, viewport: number, still = false) {
      root.visible = !!damage && hull.visible;
      root.scale.copy(hull.scale);
      if (!damage) {
        marked = false;
        return false;
      }
      if (!still) clock += dt;
      const fires = damage.casualties.filter((c) => c.kind === 'fire');
      const scars = damage.scars.slice(-maxWounds);
      let cooling = false;
      for (let i = 0; i < maxWounds; i++) {
        const scar = scars[i];
        if (!scar) {
          u.wounds.value[i].set(0, 0, 0, 0);
          u.woundHeat.value[i] = 0;
          continue;
        }
        let born = seen.get(scar.id);
        if (born === undefined) {
          born = primed ? clock : -1e4;
          seen.set(scar.id, born);
          if (primed && !still) {
            const out = outward([scar.x, scar.y, scar.z]);
            burst.fire([scar.x, scar.y + out[1] * 1.5, scar.z + out[2] * 1.5], scar.size * 2.4);
          }
        }
        const fresh = Math.exp(-(clock - born) / 6);
        if (fresh > 0.02) cooling = true;
        // A fire behind the plating keeps the wound alight.
        let lit = 0;
        for (const c of fires)
          if (Math.hypot(c.x - scar.x, c.y - scar.y, c.z - scar.z) < fireReach(c.level) + scar.size)
            lit = Math.max(lit, 0.3 + 0.45 * (c.level / 100));
        const flicker = 0.8 + 0.2 * Math.sin(clock * 9.1 + i * 2.1) * Math.sin(clock * 5.3 + i);
        u.wounds.value[i].set(scar.x, scar.y, scar.z, scar.size);
        u.woundHeat.value[i] = Math.max(fresh, lit * flicker, 0.03);
      }
      primed = true;
      for (const id of seen.keys()) if (!scars.some((scar) => scar.id === id)) seen.delete(id);

      const emitters: Emitter[] = [];
      damage.casualties.slice(0, glows.length).forEach((c, i) => {
        const strength = c.level / 100;
        const out = outward([c.x, c.y, c.z]);
        const fire = c.kind === 'fire';
        const flicker = 0.82 + 0.18 * Math.sin(clock * 11.3 + i * 1.9) * Math.sin(clock * 7.1 + i * 3.3);
        const sprite = glows[i];
        sprite.material = fire ? ember : frost;
        sprite.position.set(c.x, c.y + out[1] * 1.6, c.z + out[2] * 1.6);
        sprite.scale.setScalar(fire ? (9 + 22 * strength) * flicker : 5 + 7 * strength);
        emitters.push({
          at: [c.x, c.y, c.z],
          aim: out,
          // Stepped, so a fire that grows a little does not rewrite the buffers each frame.
          power: Math.ceil(strength * 20) / 20,
          gas: !fire,
          reach: fire ? 24 : 42,
          size: fire ? 0.85 : 1.1,
        });
      });
      glows.forEach((sprite, i) => (sprite.visible = i < damage.casualties.length));
      for (let i = 0; i < maxBlazes; i++) {
        const c = fires[i];
        if (c) u.blazes.value[i].set(c.x, c.y, c.z, (c.level / 100) * (0.85 + 0.15 * Math.sin(clock * 8.7 + i * 2.3)));
        else u.blazes.value[i].set(0, 0, 0, 0);
      }
      plume.set(emitters);
      plume.tick(clock, viewport);
      const burning = burst.update(still ? 0 : dt);
      marked = scars.length > 0 || fires.length > 0;
      return !still && (cooling || burning || damage.casualties.length > 0);
    },
    // Scars stay in the paint. Everything that hangs off the hull is put away.
    hide() {
      root.visible = false;
    },
    dispose() {
      hull.onBeforeRender = hull.onAfterRender = () => {};
      plume.dispose();
      burst.dispose();
      ember.dispose();
      frost.dispose();
    },
  };
}
