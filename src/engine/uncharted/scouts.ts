import {
  AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, Group, Matrix4, Mesh, MeshBasicMaterial, Sprite, SpriteMaterial, Vector3, type Texture,
} from 'three';
import { TAU } from '~/lib/astro/constants';
import type { RockForm } from '~/lib/uncharted/rock-form';
import { Parts, sides } from '../outposts/parts';

// Her three scout drones, in metres. They live in a nest on her after deck,
// and while the captain looks at a rock they are out round it: each on a
// round of its own, belly to the rock, drawing a line of light over the
// ground. What the line has passed shows its contours for a moment.

export const SCOUTS = 3;
/** Seconds for one round of a rock, and for the way out to it. */
const ROUND = 52,
  OUT = 4.6;
/** How each round leans, where it crosses the level, and where on it a scout begins. None goes over the top, where a rig has its tower. */
const rounds = [
  [0.26, 0.3, 0],
  [0.7, 2.3, 2.2],
  [-0.64, 4.1, 4.4],
];
const ease = (t: number) => t * t * (3 - 2 * t);

/** The way out from the middle of the rock to a scout, so far along her round. */
function toward(i: number, a: number, out: Vector3) {
  const [lean, node] = rounds[i];
  const u = Math.cos(a),
    v = Math.sin(a) * Math.cos(lean);
  return out.set(u * Math.cos(node) - v * Math.sin(node), u * Math.sin(node) + v * Math.cos(node), Math.sin(a) * Math.sin(lean));
}
/**
 * The rounds of one rock: where each scout is after so many seconds, about its middle.
 * She keeps over the highest ground a little way ahead and behind, so she rises and
 * sinks gently and never skims a lump.
 */
export function scoutRounds(form: Pick<RockForm, 'at'>) {
  // Round one of some kilometres they take longer.
  const round = ROUND * Math.max(1, Math.hypot(...form.at(1, 0, 0)) / 500) ** 0.6;
  const p = new Vector3(), STEPS = 360, NEAR = 27;
  const about = Array.from({ length: 2 * NEAR + 1 }, (_, i) => i - NEAR);
  const heights = rounds.map((_, i) => {
    const ground = Array.from({ length: STEPS }, (_, k) => {
      toward(i, (TAU * k) / STEPS, p);
      return Math.hypot(...form.at(p.x, p.y, p.z));
    });
    const on = (all: number[], k: number) => all[(k + STEPS) % STEPS];
    // The highest ground near every step, and then the mean of those: never under the ground itself.
    const high = ground.map((_, k) => Math.max(...about.map((d) => on(ground, k + d))));
    const mean = high.map((_, k) => about.reduce((sum, d) => sum + on(high, k + d), 0) / about.length);
    // Beside a tall lump she comes down into the dip with the ground, or she could not see what she scans.
    return mean.map((h, k) => Math.max(high[k] * 0.9, Math.min(h, (ground[k] * 2.4 - 9) / 1.04)));
  });
  return (i: number, seconds: number, out = new Vector3()) => {
    const turn = rounds[i][2] / TAU + seconds / round, k = (turn - Math.floor(turn)) * STEPS, from = Math.floor(k) % STEPS;
    const ground = heights[i][from] + (heights[i][(from + 1) % STEPS] - heights[i][from]) * (k - Math.floor(k));
    return toward(i, turn * TAU, out).multiplyScalar(ground * 1.04 + 9);
  };
}

/** One of them: a white body with an eye in front, the scanner under it and a jet at the end of each arm. */
export function drone() {
  const p = new Parts();
  p.sphere(0, 0, 0, 1.05, 0.72, 0.5, 0xe6edf4);
  p.box(-0.1, 0, 0.42, 1.1, 0.62, 0.2, 0x219aa4);
  p.sphere(0.86, 0, 0.02, 0.34, 0.34, 0.34, 0x172639);
  p.sphere(1.03, 0, 0.02, 0.22, 0.22, 0.22, 0x8bfaff, true);
  p.box(0, 0, -0.5, 0.8, 1.3, 0.26, 0x33424f);
  p.box(0, 0, -0.66, 0.16, 1.2, 0.08, 0x8bfaff, 0, true);
  for (const x of sides)
    for (const y of sides) {
      p.beam([x * 0.5, y * 0.4, 0], [x * 1.25, y * 1.3, 0.1], 0.1, 0x94a9c2);
      p.disc(x * 1.25, y * 1.3, 0.1, 0.3, 0.5, 0x33424f);
      p.disc(x * 1.25, y * 1.3, 0.38, 0.22, 0.08, 0xffa53a);
      p.disc(x * 1.25, y * 1.3, -0.18, 0.2, 0.06, 0xbfeaff, true);
    }
  p.beam([-0.6, 0.2, 0.4], [-0.95, 0.2, 1.1], 0.04, 0x94a9c2);
  p.sphere(-0.96, 0.2, 1.14, 0.09, 0.09, 0.09, 0xff5140, true);
  return p.build('Scout');
}
/** The fan of light under her, from the scanner down: one metre long, to be stretched as far as the ground. */
function fan() {
  const n = 12,
    wide = 0.52,
    xyz = [0, 0, 0],
    rgb = [1, 1, 1],
    index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = wide * ((2 * i) / n - 1);
    xyz.push(0, Math.sin(a), -Math.cos(a));
    // Brightest in the middle, and nothing at its two edges.
    const edge = 0.5 * Math.cos((Math.PI / 2) * ((2 * i) / n - 1)) ** 2;
    rgb.push(edge, edge, edge);
    if (i) index.push(0, i, i + 1);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(xyz), 3));
  geometry.setAttribute('color', new BufferAttribute(new Float32Array(rgb), 3));
  geometry.setIndex(index);
  return geometry;
}

/** What the ground has to know to show where the light falls: given to its shader as it is. */
export const scanUniforms = () => ({
  scoutAt: { value: Array.from({ length: SCOUTS }, () => new Vector3()) },
  scoutWay: { value: Array.from({ length: SCOUTS }, () => new Vector3(1, 0, 0)) },
  /** 0 before they are on their rounds, 1 while they scan. */
  scouting: { value: 0 },
  /** How far behind the line the ground still glows, in metres. */
  sweep: { value: 20 },
});
export type ScanUniforms = ReturnType<typeof scanUniforms>;
/** For the vertex and the fragment shader of the ground, and the light to add there. Loose stones are placed one by one. */
export const scanShader = {
  vertexHead: 'varying vec3 vScan;',
  vertex: `
    #ifdef USE_INSTANCING
      vScan=(instanceMatrix*vec4(position,1.)).xyz;
    #else
      vScan=position;
    #endif`,
  head: `varying vec3 vScan; uniform vec3 scoutAt[${SCOUTS}], scoutWay[${SCOUTS}]; uniform float scouting, sweep;`,
  light: `
    if(scouting>0.){
      float wide=max(.3,length(vViewPosition)*.0019), iso=smoothstep(.8,.97,abs(fract(length(vScan)/max(5.,sweep*.14-7.6))-.5)*2.), seen=0.;
      for(int i=0;i<${SCOUTS};i++){
        float d=dot(scoutAt[i]-vScan,scoutWay[i]);
        float under=smoothstep(.5,.78,dot(normalize(vScan),normalize(scoutAt[i])));
        seen+=under*(1.3*smoothstep(wide,0.,abs(d))+step(0.,d)*exp(-d/sweep)*(.07+.42*iso));
      }
      totalEmissiveRadiance+=vec3(.2,.78,1.)*seen*scouting;
    }`,
};

export function makeScouts(form: Pick<RockForm, 'half' | 'at'>, dot: Texture) {
  const scoutAt = scoutRounds(form);
  const root = new Group();
  root.name = 'Scouts';
  const scan = scanUniforms();
  scan.sweep.value = 0.2 * Math.max(...form.half);
  const beam = new MeshBasicMaterial({
    vertexColors: true, color: 0x58d8ff, transparent: true, opacity: 0.24, blending: AdditiveBlending, depthWrite: false, side: DoubleSide,
  });
  const glow = new SpriteMaterial({ map: dot, color: 0x8be8ff, transparent: true, blending: AdditiveBlending, depthWrite: false });
  const light = fan();
  const craft = Array.from({ length: SCOUTS }, () => {
    const body = drone(),
      rays = new Mesh(light, beam),
      spark = new Sprite(glow);
    rays.position.z = -0.7;
    rays.frustumCulled = false;
    spark.position.z = -0.8;
    spark.scale.setScalar(3.4);
    body.add(rays, spark);
    root.add(body);
    return { body, rays, spark };
  });
  const at = new Vector3(), next = new Vector3(), up = new Vector3(), way = new Vector3(), across = new Vector3(), turn = new Matrix4();
  return {
    root,
    scan,
    /** Where the first of them is, for a camera that flies along. */
    first: craft[0].body.position,
    /** Put them where they are so many seconds after they left the ship. She lies the way `from` points. Without a clock they are on their rounds already. */
    fly(seconds: number, from: Vector3, still: boolean) {
      const there = still ? 1 : Math.min(1, seconds / OUT);
      scan.scouting.value = still ? 1 : Math.max(0, Math.min(1, (seconds - OUT) / 1.5));
      craft.forEach(({ body, rays }, i) => {
        const t = still ? 0 : seconds;
        scoutAt(i, t, at);
        scoutAt(i, t + 0.05, next);
        way.copy(next).sub(at).normalize();
        // Belly to the rock, nose along the round.
        up.copy(at).normalize();
        across.crossVectors(up, way).normalize();
        way.crossVectors(across, up);
        scan.scoutAt.value[i].copy(at);
        scan.scoutWay.value[i].copy(way);
        rays.scale.setScalar(at.length());
        rays.visible = there === 1;
        body.quaternion.setFromRotationMatrix(turn.makeBasis(way, across, up));
        body.position.copy(at).addScaledVector(from, (1 - ease(there)) * (260 + 24 * i));
      });
    },
    /** Seen from far off each of them is a light, and never less than a few pixels of one. `per` is what a pixel covers at a metre's distance. */
    shine(eye: Vector3, per: number) {
      for (const { body, spark } of craft) spark.scale.setScalar(Math.max(3.4, body.position.distanceTo(eye) * per * 15));
    },
    /** Geometry and paint go with the rock they fly round. */
    dispose() {
      light.dispose();
      beam.dispose();
      glow.dispose();
    },
  };
}
