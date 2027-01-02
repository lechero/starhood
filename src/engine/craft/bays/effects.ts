import {
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
  Vector4,
  type Camera,
  type Material,
  type WebGLRenderer,
} from 'three';
import type { Vec3 } from '../../../lib/astro/kepler';
import { random } from '../../../lib/world/random';
import { rangeDrone } from '../../aurora/range-effects';
import { TILT, arrives, lights, moveAt, roundAt, shine, type Action, type GlowKind } from './actions';

// The picture of what a module does, from the plan in actions.ts. Everything
// that repeats is one draw call: all trails are one mesh, and so are all
// lights, all rounds, all targets and all pieces. A volley of a whole swarm
// costs seven calls, whatever it lets go.

/** Places along one trail. */
const STEPS = 20;
const kinds: Record<GlowKind, number> = { glow: 0, wave: 1, ring: 2, mark: 3 };
/** In linear light, or a flame would come out nearly white. */
const rgb = (color: number): Vec3 => new Color(color).toArray() as Vec3;
const bow = new Vector3(1, 0, 0);
const additive = { transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide };

/** Keeps the thinnest line one pixel wide, however far away it is. */
function thin(mesh: Mesh, pixel: { value: number }) {
  const view = new Vector4();
  mesh.frustumCulled = false;
  mesh.onBeforeRender = (renderer: WebGLRenderer, _scene: unknown, camera: Camera) => {
    pixel.value = 2 / (camera.projectionMatrix.elements[5] * Math.max(1, renderer.getCurrentViewport(view).w));
  };
  return mesh;
}

function trailMesh(count: number, pixel: { value: number }) {
  const geometry = new BufferGeometry(),
    points = count * STEPS * 2;
  const sides = new Float32Array(points).map((_, i) => (i % 2 ? 1 : -1)),
    index: number[] = [];
  for (let n = 0; n < count; n++)
    for (let i = 0; i < STEPS - 1; i++) {
      const a = (n * STEPS + i) * 2;
      index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  geometry.setIndex(index);
  geometry.setAttribute('side', new BufferAttribute(sides, 1));
  const put = (name: string, size: number) => {
    const attribute = new Float32BufferAttribute(new Float32Array(points * size), size).setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  const at = put('position', 3),
    way = put('way', 3),
    look = put('look', 4),
    size = put('size', 2);
  const skin = new ShaderMaterial({
    ...additive,
    uniforms: { pixel },
    vertexShader: `
      attribute vec3 way;
      attribute vec4 look;
      attribute vec2 size;
      attribute float side;
      uniform float pixel;
      varying vec4 tint;
      varying float across,hot;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        vec3 s=cross((modelViewMatrix*vec4(way,0.)).xyz,v.xyz);
        s/=max(length(s),1e-12);
        float wide=size.x*length(modelViewMatrix[0].xyz),least=.9*pixel*-v.z;
        // A line thinner than a pixel stays one pixel wide and grows fainter.
        tint=vec4(look.rgb,look.a*min(1.,wide/least+.25)); across=side; hot=size.y;
        v.xyz+=s*side*max(wide,least);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec4 tint;
      varying float across,hot;
      void main(){
        float edge=1.-across*across,core=edge*edge;
        gl_FragColor=vec4(mix(tint.rgb,vec3(1.),hot*core*core),tint.a*core);
        #include <colorspace_fragment>
      }`,
  });
  return { mesh: thin(new Mesh(geometry, skin), pixel), at, way, look, size };
}

function glowMesh(count: number, pixel: { value: number }) {
  const plane = new PlaneGeometry(2, 2),
    geometry = new InstancedBufferGeometry();
  geometry.index = plane.index;
  geometry.setAttribute('position', plane.getAttribute('position'));
  const put = (name: string, size: number) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(count * size), size).setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  const place = put('place', 4),
    look = put('look', 4),
    kind = put('kind', 2);
  const skin = new ShaderMaterial({
    ...additive,
    uniforms: { pixel },
    vertexShader: `
      attribute vec4 place,look;
      attribute vec2 kind;
      uniform float pixel;
      varying vec4 tint;
      varying vec2 spot;
      varying float what,heart;
      void main(){
        tint=look; spot=position.xy; what=kind.x; heart=kind.y;
        float wide=.5*place.w;
        if(what>1.5&&what<2.5){
          // A ring stands across the line of fire, so it is seen from the side as an ellipse.
          gl_Position=projectionMatrix*modelViewMatrix*vec4(place.xyz+vec3(0.,position.xy)*wide,1.);
          return;
        }
        vec4 v=modelViewMatrix*vec4(place.xyz,1.);
        wide=max(wide*length(modelViewMatrix[0].xyz),2.*pixel*-v.z);
        // A little nearer to the eye along the same line, so that it does not cut into what it lights.
        v.xyz*=1.-min(.2,.5*wide/max(length(v.xyz),1e-12));
        v.xy+=position.xy*wide;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      varying vec4 tint;
      varying vec2 spot;
      varying float what,heart;
      void main(){
        float r=length(spot),a; vec3 c=tint.rgb;
        if(what<.5){
          float core=exp(-20.*r*r);
          a=(.6*core+.4*exp(-4.4*r*r))*(1.-smoothstep(.62,1.,r));
          c=mix(c*1.25,vec3(1.),core*heart);
        }else if(what<2.5)a=smoothstep(.66,.93,r)*(1.-smoothstep(.94,1.,r));
        else{
          // Four corners round a target.
          vec2 p=abs(spot); float d=max(p.x,p.y),w=fwidth(d)*1.3+.012;
          a=(1.-smoothstep(w,w*2.,abs(d-.9)))*step(.52,min(p.x,p.y));
        }
        a*=tint.a;
        if(a<.004)discard;
        gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
  });
  return { mesh: thin(new Mesh(geometry, skin), pixel), geometry, place, look, kind };
}

/** A beam: a white core in a colored sheath, and knots that run down it. */
function beamMesh(pixel: { value: number }) {
  const plane = new PlaneGeometry(2, 1, 1, 1).translate(0, 0.5, 0);
  const skin = new ShaderMaterial({
    ...additive,
    uniforms: {
      pixel,
      from: { value: new Vector3() },
      to: { value: new Vector3() },
      tint: { value: new Vector3() },
      look: { value: new Vector3() },
    },
    vertexShader: `
      uniform vec3 from,to,look;
      uniform float pixel;
      varying vec2 spot;
      void main(){
        spot=vec2(position.x,position.y);
        vec4 v=modelViewMatrix*vec4(mix(from,to,position.y),1.);
        vec3 s=cross((modelViewMatrix*vec4(to-from,0.)).xyz,v.xyz);
        s/=max(length(s),1e-12);
        v.xyz+=s*position.x*max(look.x*length(modelViewMatrix[0].xyz)*2.4,1.6*pixel*-v.z);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform vec3 tint,look,from,to;
      varying vec2 spot;
      void main(){
        float along=spot.y*length(to-from),t=look.z;
        float run=.5+.5*sin(along*1.9-t*46.),slow=.5+.5*sin(along*.47-t*17.+1.3);
        float r=abs(spot.x)*(1.16-.16*run*slow);
        float core=exp(-60.*r*r),sheath=exp(-5.5*r*r)*(1.-smoothstep(.7,1.,r));
        float a=look.y*(core+sheath*(.5+.4*run*slow));
        gl_FragColor=vec4(mix(tint,vec3(1.),min(1.,core*1.15)),min(1.,a));
        #include <colorspace_fragment>
      }`,
  });
  return { mesh: thin(new Mesh(plane, skin), pixel), skin };
}

/** The fan of a sensor pod: a bright edge where it looks now, and what it saw a moment ago behind it. */
function sweepMesh() {
  const wide = 0.5,
    rows = 20,
    place: number[] = [0, 0, 0],
    index: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const a = -wide * (i / rows);
    place.push(Math.cos(a), Math.sin(a), 0);
    if (i) index.push(0, i, i + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute('position', new Float32BufferAttribute(place, 3));
  const skin = new ShaderMaterial({
    ...additive,
    uniforms: { tint: { value: new Vector3() }, look: { value: new Vector3() } },
    vertexShader: `
      varying vec2 spot;
      void main(){ spot=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `
      uniform vec3 tint,look;
      varying vec2 spot;
      void main(){
        float r=length(spot),a=-atan(spot.y,spot.x)*look.z/${wide.toFixed(1)};
        if(r<.012||a<0.)discard;
        float rim=1.-smoothstep(.8,1.,r),edge=exp(-34.*a),wake=pow(max(0.,1.-a),2.2);
        // Rings at even ranges, which run outwards.
        float ring=abs(fract(r*6.-look.y*1.6)-.5)*2.,line=smoothstep(.86,1.,ring);
        float v=rim*(edge*.5+wake*(.1+.26*line))*look.x*smoothstep(.012,.06,r);
        if(v<.003)discard;
        gl_FragColor=vec4(tint,v);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(geometry, skin);
  mesh.frustumCulled = false;
  return { mesh, skin };
}

export type Bodies = { own?: BufferGeometry; hostile: BufferGeometry };

/**
 * The picture of one action, in the space of its bay. `skin` is the paint of
 * the hull and stays the caller's, and so do the bodies.
 */
export function bayEffects(id: string, action: Action, { own, hostile }: Bodies, skin: Material) {
  const root = new Group();
  root.name = 'Bay effects';
  const pixel = { value: 0.001 };
  const { rounds, trails, glows, beams, sweeps, targets, shards } = action;
  const tails = trailMesh(Math.max(1, trails.length), pixel),
    lamps = glowMesh(Math.max(1, glows.length), pixel);
  const rays = beams.map((beam) => ({ beam, ...beamMesh(pixel) })),
    fans = sweeps.map((sweep) => ({ sweep, ...sweepMesh() }));
  const light = [tails.mesh, lamps.mesh, ...rays.map((r) => r.mesh), ...fans.map((f) => f.mesh)];
  for (const mesh of light) {
    mesh.renderOrder = 3;
    root.add(mesh);
  }

  const solid = (geometry: BufferGeometry, count: number) => {
    const mesh = new InstancedMesh(geometry, skin, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    root.add(mesh);
    return mesh;
  };
  const flying = (['own', 'hostile'] as const).flatMap((body) => {
    const list = rounds.filter((r) => r.body === body),
      geometry = body === 'own' ? own : hostile;
    return list.length && geometry ? [{ list, mesh: solid(geometry, list.length) }] : [];
  });
  const drone = targets.length ? rangeDrone() : undefined,
    marks = drone && solid(drone, targets.length);
  // Torn plates, each with a way and a spin of its own.
  const roll = random(`shards:${id}`),
    near = () => 2 * roll() - 1;
  const plates = shards.flatMap((s) =>
    Array.from({ length: s.count }, () => {
      const way = new Vector3(near(), near(), near());
      if (way.lengthSq() < 0.02) way.set(1, 0, 0);
      return {
        s,
        way: way.normalize().multiplyScalar(s.speed * (0.35 + 0.65 * roll())),
        axis: new Vector3(near(), near(), 1).normalize(),
        spin: 9 * near(),
        size: new Vector3(0.4 + roll(), 0.3 + 0.6 * roll(), 0.08 + 0.16 * roll()).multiplyScalar(s.size),
      };
    }),
  );
  const plate = plates.length ? shardGeometry() : undefined,
    scrap = plate && solid(plate, plates.length);

  const at: Vec3 = [0, 0, 0],
    next: Vec3 = [0, 0, 0];
  const place = new Matrix4(),
    spot = new Vector3(),
    way = new Vector3(),
    turn = new Quaternion(),
    size = new Vector3(),
    crown = new Vector3(0, 0, 1);

  function drawTrails(t: number, bright: number) {
    let live = 0;
    for (const { round, linger, width, grow, color, power, hot } of trails) {
      const r = rounds[round],
        head = Math.min(t, arrives(r)),
        tail = Math.max(lights(r), t - linger);
      if (head <= tail) continue;
      const tint = rgb(color);
      for (let i = 0; i < STEPS; i++) {
        const s = tail + ((head - tail) * i) / (STEPS - 1),
          old = (t - s) / linger,
          p = (live * STEPS + i) * 2;
        roundAt(r, s, at);
        // The way of the line here, from a short step along it.
        roundAt(r, s + (head - tail) * (i < STEPS - 1 ? 0.03 : -0.03), next);
        const sign = i < STEPS - 1 ? 1 : -1,
          // The oldest end thins out to nothing.
          fade = bright * power * Math.max(0, 1 - old) ** 1.6 * Math.min(1, i / 4);
        for (let side = 0; side < 2; side++) {
          tails.at.setXYZ(p + side, at[0], at[1], at[2]);
          tails.way.setXYZ(p + side, sign * (next[0] - at[0]), sign * (next[1] - at[1]), sign * (next[2] - at[2]));
          tails.look.setXYZW(p + side, tint[0], tint[1], tint[2], fade);
          tails.size.setXY(p + side, width * (1 + grow * old), hot * (1 - old));
        }
      }
      live++;
    }
    tails.mesh.visible = live > 0;
    tails.mesh.geometry.setDrawRange(0, live * (STEPS - 1) * 6);
    if (live) for (const a of [tails.at, tails.way, tails.look, tails.size]) a.needsUpdate = true;
  }

  /** What lights the hull now: the sum of every flame near the bay, as one lamp. */
  const spark = { at: new Vector3(), color: new Color(), power: 0 };
  const NEAR = 9;
  function drawGlows(t: number, bright: number, calm: boolean) {
    let live = 0;
    spark.at.set(0, 0, 0);
    spark.color.setRGB(0, 0, 0);
    spark.power = 0;
    glows.forEach((g, n) => {
      let level = shine(g, t);
      if (!level) return;
      if (g.flicker && !calm) level *= 0.86 + 0.14 * Math.sin(t * 61 + n * 2.4) * Math.sin(t * 37 + n);
      const age = t - g.start,
        life = g.rise + g.hold + g.fall;
      if (g.round === undefined) for (let i = 0; i < 3; i++) at[i] = g.at[i] + (g.drift?.[i] ?? 0) * age;
      else {
        const r = rounds[g.round];
        roundAt(r, Math.min(t, arrives(r)), at);
        // At the tail of a round that has a body.
        if (r.body !== 'none') {
          roundAt(r, t - 0.02, next);
          const d = Math.hypot(at[0] - next[0], at[1] - next[1], at[2] - next[2]),
            back = reach(r.body) * r.size;
          if (d > 1e-5) for (let i = 0; i < 3; i++) at[i] -= ((at[i] - next[i]) / d) * back;
        }
      }
      const spread = g.kind === 'wave' || g.kind === 'ring',
        wide =
          g.size *
          (spread
            ? 0.08 + 0.92 * Math.sqrt(age / life)
            : g.kind === 'mark'
              ? 1.5 - 0.5 * Math.min(1, age / 0.25)
              : 0.55 + 0.45 * level);
      const tint = rgb(g.color);
      const force = g.kind === 'glow' ? level * g.power * wide * wide * Math.max(0, 1 - Math.hypot(...at) / NEAR) : 0;
      if (force > 0) {
        spark.power += force;
        spark.at.addScaledVector(spot.set(...at), force);
        spark.color.r += tint[0] * force;
        spark.color.g += tint[1] * force;
        spark.color.b += tint[2] * force;
      }
      lamps.place.setXYZW(live, at[0], at[1], at[2], wide);
      lamps.look.setXYZW(live, tint[0], tint[1], tint[2], level * g.power * bright);
      lamps.kind.setXY(live, kinds[g.kind], g.heart ?? 0.8);
      live++;
    });
    if (spark.power > 0) {
      spark.at.divideScalar(spark.power);
      spark.color.multiplyScalar(1 / spark.power);
      spark.power *= bright;
    }
    lamps.mesh.visible = live > 0;
    lamps.geometry.instanceCount = live;
    if (live) for (const a of [lamps.place, lamps.look, lamps.kind]) a.needsUpdate = true;
  }
  const lengths = { own: 0, hostile: 0 };
  function reach(body: 'own' | 'hostile') {
    const geometry = body === 'own' ? own : hostile;
    if (!lengths[body] && geometry) {
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      lengths[body] = -geometry.boundingBox!.min.x;
    }
    return lengths[body];
  }

  return {
    root,
    spark,
    /** Show it so many seconds after the order to fire. With `calm` nothing flickers and every light is softer. */
    update(t: number, calm: boolean) {
      const bright = calm ? 0.7 : 1;
      drawTrails(t, bright);
      drawGlows(t, bright, calm);
      for (const { list, mesh } of flying) {
        let live = 0;
        for (const r of list) {
          if (t < r.start || t >= arrives(r)) continue;
          roundAt(r, t, at);
          roundAt(r, t + 0.02, next);
          way.set(next[0] - at[0], next[1] - at[1], next[2] - at[2]).normalize();
          // It leaves the bay level, and looks where it goes once its motor burns.
          if (r.cold) way.lerp(bow, 1 - Math.min(1, Math.max(0, (t - lights(r)) / 0.45))).normalize();
          place.compose(spot.set(...at), turn.setFromUnitVectors(bow, way), size.setScalar(r.size));
          mesh.setMatrixAt(live++, place);
        }
        mesh.count = live;
        mesh.visible = live > 0;
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (marks) {
        targets.forEach((target, i) => {
          const from = target.found ?? -1.5,
            there = t < target.gone && t < action.seconds ? Math.min(1, Math.max(0, (t - from) / 0.4)) : 0;
          turn.setFromAxisAngle(crown, calm ? i : 0.7 * t + i);
          marks.setMatrixAt(i, place.compose(spot.set(...target.at), turn, size.setScalar(target.size * there)));
        });
        marks.instanceMatrix.needsUpdate = true;
      }
      if (scrap) {
        let live = 0;
        for (const { s, way: fly, axis, spin, size: wide } of plates) {
          const age = t - s.start;
          if (age <= 0 || age >= s.life) continue;
          // Nothing slows them but the eye, which loses what goes too fast.
          const gone = (1 - Math.exp(-1.1 * age)) / 1.1,
            small = Math.sqrt(1 - age / s.life);
          spot.set(...s.at).addScaledVector(fly, gone);
          place.compose(spot, turn.setFromAxisAngle(axis, spin * age), size.copy(wide).multiplyScalar(small));
          scrap.setMatrixAt(live++, place);
        }
        scrap.count = live;
        scrap.visible = live > 0;
        scrap.instanceMatrix.needsUpdate = true;
      }
      for (const { beam, mesh, skin: paint } of rays) {
        const level = shine(beam, t),
          { uniforms } = paint;
        mesh.visible = level > 0;
        uniforms.from.value.set(...beam.from);
        uniforms.to.value.set(...beam.to);
        uniforms.tint.value.set(...rgb(beam.color));
        uniforms.look.value.set(beam.width * (0.35 + 0.65 * level), level * bright, calm ? 0 : t);
      }
      for (const { sweep, mesh, skin: paint } of fans) {
        const level =
            Math.min(1, Math.max(0, (t - sweep.start) / 0.2)) * Math.min(1, Math.max(0, (sweep.end - t) / 0.3)),
          { uniforms } = paint;
        mesh.visible = level > 0;
        mesh.position.set(...sweep.at);
        mesh.rotation.set(0, -Math.atan(TILT), moveAt(id, t), 'YZX');
        mesh.scale.setScalar(sweep.radius);
        uniforms.tint.value.set(...rgb(sweep.color));
        uniforms.look.value.set(level * bright, calm ? 0 : t, 1);
      }
    },
    dispose() {
      root.removeFromParent();
      for (const mesh of light) {
        mesh.geometry.dispose();
        (mesh.material as Material).dispose();
      }
      for (const { mesh } of flying) mesh.dispose();
      marks?.dispose();
      drone?.dispose();
      scrap?.dispose();
      plate?.dispose();
    },
  };
}

/** A torn plate. It has what the paint of a hull asks of a shape: color and glow. */
function shardGeometry() {
  const box = new BoxGeometry(1, 1, 1),
    n = box.getAttribute('position').count;
  box.setAttribute('color', new Float32BufferAttribute(new Float32Array(n * 3).fill(0.3), 3));
  box.setAttribute('glow', new Float32BufferAttribute(new Float32Array(n), 1));
  return box;
}
