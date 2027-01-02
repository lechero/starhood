import { Group, Mesh, ShaderMaterial, DoubleSide, type BufferGeometry } from 'three';
import { Parts, sides, type XYZ } from '../outposts/parts';
import { engineSpot } from './engine-parts';
import { shapeOf, welded } from './fab-shapes';
import { cold, dark, hull, mint, pale, slate, steel, white, yellow } from './works-kit';

// The bench in the engine room: a fabricator that lays a thing down layer by
// layer, and the arm beside it. What is done is lifted off the bed, carried
// over and let down in an open pod, where the next one goes too.

/** What is on it: which thing, and how much of it there is. */
export interface BenchWork { item: string; share: number }
const BED: XYZ = [-3.4, 0, 1.1], POD: XYZ = [5.6, 0, 0.5], MAST: XYZ = [1.5, 2.9, 0], HIGH = 11, WAY = 9;
/** Seconds from the bed to the pod. */
const LIFT = 5.5;
const ease = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const wave = (t: number) => Math.abs(((t % 2) + 2) % 2 - 1);

/** Lit by a lamp that goes with whoever looks, like all that stands in her. Nothing over `built` is there yet. */
const paint = () => new ShaderMaterial({
  vertexColors: true, side: DoubleSide,
  uniforms: { built: { value: 1e6 }, heat: { value: 0 }, dim: { value: 0 } },
  vertexShader: 'attribute float shine; varying vec3 N,eye,tone; varying float s,z; void main(){ vec4 p=modelViewMatrix*vec4(position,1.); N=normalMatrix*normal; eye=-p.xyz; tone=color; s=shine; z=position.z; gl_Position=projectionMatrix*p; }',
  fragmentShader: `
    uniform float built,heat,dim; varying vec3 N,eye,tone; varying float s,z;
    void main(){
      if(z>built)discard;
      vec3 v=normalize(eye), n=normalize(N); if(dot(n,v)<0.)n=-n;
      float sun=max(0.,dot(n,normalize(vec3(-.45,.7,.6)))), back=max(0.,dot(n,normalize(vec3(.8,-.1,.35)))), rim=pow(1.-max(0.,dot(n,v)),2.4);
      vec3 c=tone*(.18+1.05*sun+.3*back)*(.9+.1*step(.3,fract(z*4.)))+vec3(.55,.56,.58)*rim*.3;
      c=mix(c,tone*1.25,s*step(z,built-1.));
      float hot=heat*pow(clamp(1.-(built-z)/.8,0.,1.),2.);
      c+=vec3(1.,.52,.2)*hot*1.4;
      gl_FragColor=vec4(c*(1.-.72*dim),1.);
      #include <colorspace_fragment>
    }`,
});

export function makeBench() {
  const root = new Group(), fixed = paint(), moving = paint(), laid = paint(), made: BufferGeometry[] = [];
  const part = (draw: (p: Parts) => void, material: ShaderMaterial) => {
    const p = new Parts();
    draw(p);
    const g = welded(p), mesh = new Mesh(g, material);
    made.push(g);
    root.add(mesh);
    return mesh;
  };
  part((p) => {
    p.box(0.8, 0, -0.3, 17, 9, 0.6, slate);
    for (const s of sides) p.box(0.8, s * 4.4, 0.06, 17, 0.24, 0.2, yellow);
    // The fabricator: a bed in a frame, with its back and its roof.
    p.box(BED[0], 0, 0.5, 8, 8, 0.9, hull);
    for (const s of sides) { p.box(BED[0] + s * 3.9, 0, 0.98, 0.12, 7.6, 0.14, cold, 0, true); p.box(BED[0], s * 3.9, 0.98, 7.6, 0.12, 0.14, cold, 0, true); }
    for (const s of sides) for (const t of sides) p.beam([BED[0] + s * 4.1, t * 4.1, 0], [BED[0] + s * 4.1, t * 4.1, HIGH], 0.24, pale);
    for (const s of sides) { p.beam([BED[0] + s * 4.1, -4.1, HIGH], [BED[0] + s * 4.1, 4.1, HIGH], 0.24, yellow); p.beam([BED[0] - 4.1, s * 4.1, HIGH], [BED[0] + 4.1, s * 4.1, HIGH], 0.24, yellow); }
    p.box(BED[0], 4.2, 2.4, 7.6, 0.3, 2.6, white);
    for (let i = 0; i < 5; i++) p.disc(BED[0] - 3 + i * 1.5, 4.4, 4.7, 0.6, 1.7, [0xb8683c, steel, 0x4f7f73, pale, 0x8f6b3a][i]);
    p.box(BED[0] + 4.3, -3, 2.6, 0.2, 1.6, 1.2, mint, 0, true);
    // The pod, with its lid up, and the post the arm turns on.
    const [x, y] = POD;
    p.box(x, y, 0.3, 6.2, 7.4, 0.4, slate);
    for (const s of sides) { p.box(x + s * 3.1, y, 1.9, 0.24, 7.4, 3, white); p.box(x + s * 3.16, y, 2, 0.26, 7.6, 0.5, yellow); }
    p.box(x, y + 3.7, 1.9, 6.2, 0.24, 3, white);
    p.box(x, y - 3.7, 0.9, 6.2, 0.24, 1, white);
    p.box(x, y + 4, 5, 6.2, 0.24, 3.4, pale);
    p.disc(MAST[0], MAST[1], 1, 0.9, 2, slate);
  }, fixed);
  const beam = part((p) => { for (const s of sides) { p.box(s * 4.1, 0, 0, 0.9, 1, 0.9, slate); p.beam([-4.1, s * 0.3, 0], [4.1, s * 0.3, 0], 0.15, yellow); } }, moving);
  const head = part((p) => { p.box(0, 0, 0.1, 1.2, 1.5, 0.9, white); p.disc(0, 0, -0.6, 0.38, 0.7, dark); p.disc(0, 0, -1.05, 0.2, 0.36, 0xffd08a, true); }, moving);
  const arm = part((p) => {
    p.disc(0, 0, 5.4, 0.5, 7.2, yellow);
    p.disc(0, 0, WAY, 0.8, 0.9, slate);
    p.beam([0, 0, WAY], [0, -5.4, WAY], 0.34, yellow);
    p.disc(0, -5.4, WAY, 0.5, 0.7, slate);
  }, moving);
  const hook = part((p) => { p.beam([0, 0, 0], [0, 0, 12], 0.07, steel); p.box(0, 0, 0.1, 1.6, 0.4, 0.3, yellow); for (const s of sides) p.beam([s * 0.7, 0, 0], [s * 0.9, 0, -0.9], 0.12, steel); }, moving);
  arm.position.set(...MAST);
  const shapes = new Map<string, ReturnType<typeof shapeOf>>();
  const shape = (item: string) => {
    let found = shapes.get(item);
    if (!found) shapes.set(item, (found = shapeOf(item)));
    return found;
  };
  const piece = new Mesh(shape('part').geometry, laid);
  root.add(piece);
  let was: BenchWork | undefined, done: string | undefined, since = 0;
  /** The way the arm looks when its hook is over the bed, and over the pod. */
  const over = ([x, y]: XYZ) => Math.atan2(x - MAST[0], -(y - MAST[1]));
  return {
    root,
    /** Drawn over the glass of her hull, which would wash it out from near. */
    front(yes: boolean) { for (const mesh of root.children) mesh.renderOrder = yes ? 20 : 0; for (const m of [fixed, moving, laid]) m.transparent = yes; },
    /** `clock` stands still for who wants no movement. */
    turn(work: BenchWork | undefined, clock: number, calm: boolean, dim: number) {
      // What left the list was finished: the arm comes for it, unless nobody wants to see that.
      if (was && !calm && (was.item !== work?.item || work.share < was.share - 0.01)) [done, since] = [was.item, clock];
      was = work;
      const gone = done ? (clock - since) / LIFT : 2, lifts = gone < 1, item = lifts ? done! : work?.item;
      if (!lifts) done = undefined;
      for (const m of [fixed, moving, laid]) m.uniforms.dim.value = dim;
      piece.visible = !!item;
      let swing = (over(BED) + over(POD)) / 2, high = WAY - 1.2;
      if (item) {
        const { geometry, height } = shape(item);
        piece.geometry = geometry;
        if (lifts) {
          // Up, over, and down into the pod, where it grows small enough to go in.
          const up = ease(gone / 0.25) - ease((gone - 0.68) / 0.25), across = ease((gone - 0.25) / 0.42);
          swing = over(BED) + (over(POD) - over(BED)) * across;
          const far = Math.hypot(BED[0] - MAST[0], BED[1] - MAST[1]) + (Math.hypot(POD[0] - MAST[0], POD[1] - MAST[1]) - Math.hypot(BED[0] - MAST[0], BED[1] - MAST[1])) * across, size = 1 - 0.3 * across;
          piece.position.set(MAST[0] + Math.sin(swing) * far, MAST[1] - Math.cos(swing) * far, BED[2] + 2.6 * up - 0.5 * across);
          piece.scale.setScalar(size);
          high = piece.position.z + height * size + 0.6;
          laid.uniforms.built.value = 1e6;
          laid.uniforms.heat.value = 0;
        } else {
          piece.position.set(...BED);
          piece.scale.setScalar(1);
          const share = calm ? work!.share : Math.min(0.995, work!.share);
          laid.uniforms.built.value = 0.3 + (height - 0.3) * share;
          laid.uniforms.heat.value = 1;
        }
      }
      const works = !!work && !lifts, top = works ? BED[2] + laid.uniforms.built.value + 1.3 : HIGH - 1, t = calm ? 0.35 : clock;
      const along = works ? 3 * (2 * wave(t * 0.09) - 1) : 3.4, side = works ? 3 * (2 * wave(t * 0.7) - 1) : -3;
      beam.position.set(BED[0], along, top);
      head.position.set(BED[0] + side, along, top);
      arm.rotation.z = swing;
      const reach = lifts ? 5.4 : 4.9;
      hook.position.set(MAST[0] + Math.sin(swing) * reach, MAST[1] - Math.cos(swing) * reach, Math.min(high, WAY - 0.6));
    },
    dispose() {
      for (const g of made) g.dispose();
      for (const { geometry } of shapes.values()) geometry.dispose();
      for (const m of [fixed, moving, laid]) m.dispose();
    },
  };
}
/** Where it stands in her, in hull units, and how large. */
export const benchAt = () => engineSpot('bench');
