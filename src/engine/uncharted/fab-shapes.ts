import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, MeshStandardMaterial, Uint32BufferAttribute, type WebGLProgramParametersWithUniforms } from 'three';
import { TAU } from '~/lib/astro/constants';
import type { PieceId } from '~/lib/uncharted/fab-types';
import { Parts, sides, type XYZ } from '../outposts/parts';
import { amber, cold, copper, dark, hull, mint, pale, red, slate, steel, warm, white, yellow } from './works-kit';

// What is laid down layer by layer: the pieces on the cradle of a base, and
// the things off the captain's own bench. Each stands on a bed seven metres
// wide, with the front to -Y and Z up, and none is taller than eight. They are
// one mesh each, and a shader leaves away what is not printed yet.

const titanium = 0xc3cbd6, burnt = [0x7fa6ff, 0xb48cf2, 0xffcf5e], blue = 0x28539a, board = 0x1f7a52;
const arch = (p: Parts, y: number, r: number, thick: number, tone: number, n = 9) => {
  let last: XYZ | undefined;
  for (let i = 0; i <= n; i++) {
    const a = (Math.PI * i) / n, next: XYZ = [Math.cos(a) * r, y, 0.5 + Math.sin(a) * r * 1.9];
    if (last) p.beam(last, next, thick, tone);
    last = next;
  }
};

const pieceShapes: Record<PieceId, (p: Parts) => void> = {
  // Two great rotors in their cases, and the house that keeps the cold off.
  pump(p) {
    p.box(0, 0, 0.3, 6.6, 6, 0.6, slate);
    for (const s of sides) {
      p.beam([s * 1.6, -2.7, 2.6], [s * 1.6, 0.4, 2.6], 1.35, copper, false, true);
      p.beam([s * 1.6, -3, 2.6], [s * 1.6, -2.7, 2.6], 0.8, steel, false, true);
      p.beam([s * 1.6, -1.6, 2.6], [s * 1.6, -1.2, 2.6], 1.5, yellow, false, true);
      p.beam([s * 1.6, -2, 3.6], [s * 1.6, -2, 5.6], 0.5, steel, false, true);
      p.disc(s * 1.6, -2, 5.7, 0.8, 0.3, slate);
    }
    p.box(0, 1.8, 3, 6.4, 2.2, 5, pale);
    p.box(0, 1.8, 5.7, 6.8, 2.6, 0.5, slate);
    for (let i = 0; i < 4; i++) p.box(-2.3 + i * 1.54, 0.66, 4.4, 1, 0.1, 0.9, i === 2 ? amber : warm, 0, true);
    p.disc(-1.8, 1.8, 6.5, 0.7, 1.2, steel);
  },
  // A bowl of tiles as wide as a ship, standing on its rim.
  shield(p) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * (Math.PI / 2), r = 3.4 * Math.cos(a), z = 0.5 + 4.6 * Math.sin(a), n = Math.max(3, Math.round(r * 5));
      p.disc(0, 0, z, r * 0.95, 0.55, 0x3a2a26);
      for (let k = 0; k < n; k++) p.radial(0, 0, z, r * 0.97, (TAU * (k + (i % 2) / 2)) / n, 0.34, ((TAU * r) / n) * 0.86, 0.46, (k * 3 + i) % 7 ? 0x4b3832 : 0x7a5140);
    }
    p.ring(0, 0, 0.45, 3.4, 0.2, yellow);
    p.disc(0, 0, 5.4, 0.5, 0.6, steel);
  },
  // Ribs of a hull with the stringers through them.
  frames(p) {
    for (const s of sides) p.box(s * 2.8, 0, 0.25, 0.8, 6.6, 0.5, slate);
    for (let i = 0; i < 5; i++) arch(p, -3 + i * 1.5, 2.9, 0.26, i % 2 ? pale : yellow);
    for (let i = 1; i < 8; i++) { const a = (Math.PI * i) / 8; p.beam([Math.cos(a) * 2.9, -3.2, 0.5 + Math.sin(a) * 5.5], [Math.cos(a) * 2.9, 3.2, 0.5 + Math.sin(a) * 5.5], 0.14, steel); }
  },
  // Six beds, one table, and a lock wide enough for a stretcher.
  clinic(p) {
    p.box(0, 0, 0.3, 6.6, 6.2, 0.6, slate);
    p.box(0, 0.3, 2.4, 6.2, 5.4, 3.6, white);
    p.box(0, 0.3, 4.4, 6.5, 5.7, 0.4, mint);
    p.box(0, 0.3, 5.1, 3.4, 3, 1, pale);
    for (const s of sides) { p.box(s * 2.1, -2.44, 2.7, 1.3, 0.1, 1, warm, 0, true); for (let i = 0; i < 3; i++) p.box(s * 3.14, -1.3 + i * 1.6, 2.7, 0.1, 1, 1, cold, 0, true); }
    p.box(0, -2.7, 1.9, 2, 0.8, 2.6, hull);
    p.box(0, -3.14, 1.9, 1.4, 0.1, 2.1, 0x9ff5cf, 0, true);
    // A green leaf over the door, which everybody reads the same way.
    p.sphere(0, -2.5, 3.8, 0.34, 0.1, 0.5, 0x49d08c, true);
    p.disc(1.1, 1, 6, 0.5, 0.8, steel);
  },
  // Wings of sheet, folded like a letter.
  array(p) {
    p.box(0, 0, 0.35, 6.2, 5, 0.7, slate);
    for (let i = 0; i < 8; i++) {
      const y = -2.1 + i * 0.6;
      p.box(0, y, 4, 5.8, 0.14, 6.2, i % 2 ? blue : 0x1f4585);
      for (const z of [1, 3, 5, 7]) p.box(0, y, z, 5.9, 0.22, 0.12, pale);
      for (const s of sides) p.box(s * 2.9, y, 4, 0.16, 0.26, 6.4, yellow);
    }
    for (const x of [-1.5, 0, 1.5]) p.box(x, -2.2, 4, 0.08, 0.08, 6, 0x9cc2ff);
    for (const s of sides) p.beam([s * 3.1, -2.4, 0.8], [s * 3.1, 2.4, 7.2], 0.16, steel);
  },
  // The head of a deep drill, teeth up.
  crown(p) {
    p.disc(0, 0, 0.5, 2.2, 1, steel);
    p.disc(0, 0, 1.6, 1.6, 1.4, slate);
    for (let i = 0; i < 5; i++) p.disc(0, 0, 2.6 + i * 0.7, 3.2 - i * 0.16, 0.74, i % 2 ? hull : steel);
    for (let k = 0; k < 12; k++) {
      const a = (TAU * k) / 12;
      p.beam([Math.cos(a) * 2.6, Math.sin(a) * 2.6, 5.4], [Math.cos(a + 0.2) * 2.9, Math.sin(a + 0.2) * 2.9, 6.9], 0.34, yellow);
      if (k % 2) p.beam([Math.cos(a) * 1.3, Math.sin(a) * 1.3, 5.6], [Math.cos(a + 0.2) * 1.5, Math.sin(a + 0.2) * 1.5, 7.3], 0.3, amber);
      p.radial(0, 0, 3.9, 3.1, a, 0.3, 0.34, 2.6, dark);
    }
  },
  // A rack of small eyes that will never come back.
  swarm(p) {
    for (const x of [-3, 0, 3]) for (const y of [-2, 2]) p.beam([x, y, 0], [x, y, 7.4], 0.16, yellow);
    for (let f = 0; f < 3; f++) {
      const z = 0.5 + f * 2.4;
      p.box(0, 0, z, 6.4, 4.4, 0.24, slate);
      for (const x of [-1.5, 1.5]) for (const y of [-1, 1]) {
        p.box(x, y, z + 0.9, 1.5, 1.1, 0.8, f % 2 ? pale : white);
        p.beam([x, y - 0.7, z + 0.9], [x, y - 0.5, z + 0.9], 0.34, 0x8fe3ff, true, true);
        for (const s of sides) p.box(x + s * 1.05, y, z + 1.1, 0.5, 1, 0.08, blue);
      }
    }
  },
  // Flight boards in their cabinet, every one the same as the one beside it.
  boards(p) {
    p.box(0, 0.2, 0.3, 5.8, 4.4, 0.6, slate);
    for (const s of sides) p.box(s * 2.7, 0.2, 3.6, 0.3, 4.2, 6, pale);
    p.box(0, 2.2, 3.6, 5.4, 0.3, 6, hull);
    p.box(0, 0.2, 6.8, 5.8, 4.4, 0.4, slate);
    for (let f = 0; f < 3; f++) for (let i = 0; i < 9; i++) {
      const x = -2.2 + i * 0.55, z = 1.6 + f * 1.9;
      p.box(x, -0.1, z, 0.14, 3.4, 1.5, board);
      p.box(x, -1.86, z + 0.4, 0.2, 0.1, 0.3, (i + f) % 4 ? 0x9dffd0 : amber, 0, true);
      p.box(x + 0.09, -0.6, z, 0.05, 1.6, 0.5, 0xe0b24a);
    }
  },
  // A skin of titanium, in the colors the heat leaves on it.
  skin(p) {
    for (const s of sides) p.box(s * 2.9, 0, 0.3, 0.9, 6.4, 0.6, slate);
    for (let k = 0; k < 4; k++) arch(p, -2.7 + k * 1.8, 2.7, 0.18, steel, 8);
    for (let i = 0; i < 14; i++) {
      const a = (Math.PI * (i + 0.5)) / 14, x = Math.cos(a) * 2.95, z = 0.5 + Math.sin(a) * 5.6;
      for (let k = 0; k < 3; k++) p.beam([x, -3 + k * 2.05, z], [x, -1.1 + k * 2.05, z], 0.46, (i + k) % 5 ? titanium : burnt[(i + k) % 3]);
    }
  },
};
/** Small things, off the bench in the engine room. */
const benchShapes: Record<string, (p: Parts) => void> = {
  patch(p) { for (let i = 0; i < 5; i++) p.box(0, 0, 0.4 + i * 0.5, 6 - i * 0.7, 5 - i * 0.6, 0.5, i % 2 ? pale : steel); for (const s of sides) for (const t of sides) p.disc(s * 2.4, t * 1.9, 0.9, 0.34, 0.7, yellow); },
  decoy(p) { for (let i = 0; i < 6; i++) { const x = -2 + (i % 3) * 2, y = i > 2 ? 1.2 : -1.2; p.disc(x, y, 2.2, 0.85, 4.4, i % 2 ? pale : hull); p.disc(x, y, 3.3, 0.9, 0.4, amber); p.sphere(x, y, 4.5, 0.84, 0.84, 0.8, red); } },
  belt(p) { p.box(0, 0.6, 1.4, 5.6, 3, 2.8, hull); p.box(0, 0.6, 2.9, 5.9, 3.3, 0.3, slate); for (let i = 0; i < 9; i++) p.beam([-2.4 + i * 0.6, -1.9, 0.6], [-2.4 + i * 0.6, -1.9, 2.4], 0.24, 0xd8a03a, false, true); for (let i = 0; i < 9; i++) p.beam([-2.4 + i * 0.6, -1.9, 2.4], [-2.4 + i * 0.6, -1.9, 3.1], 0.16, copper); },
  missiles(p) { p.box(0, 0, 0.3, 5.6, 5.6, 0.6, slate); for (const s of sides) for (const t of sides) { p.disc(s * 1.3, t * 1.3, 3.2, 0.8, 5.2, white); p.sphere(s * 1.3, t * 1.3, 5.8, 0.8, 0.8, 1.6, red); for (let i = 0; i < 4; i++) p.radial(s * 1.3, t * 1.3, 1.2, 0.9, (TAU * i) / 4, 0.7, 0.1, 1.2, steel); } },
  plating(p) { for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) p.box(-2.1 + k * 2.1, 0, 0.6 + i * 1.05, 1.96, 1.4 + 0.3 * ((i + k) % 2), 0.94, (i + k) % 4 ? hull : pale); },
  harvester(p) { p.box(0, 0, 3.4, 3.4, 3, 1.8, yellow); p.box(0, -1.6, 3.8, 2.4, 0.2, 0.8, cold, 0, true); for (const s of sides) for (const t of sides) { p.beam([s * 1.6, t * 1.3, 3], [s * 3, t * 2.6, 2.2], 0.26, steel); p.beam([s * 3, t * 2.6, 2.2], [s * 3.1, t * 2.8, 0.2], 0.24, pale); } p.disc(0, 0, 1.6, 0.9, 2, slate); p.disc(0, 0, 0.5, 1.3, 0.6, steel); p.disc(0, 0.4, 4.9, 0.8, 1.1, white); },
  crates(p) { for (const [x, z, tone] of [[-1.6, 1.3, yellow], [1.6, 1.3, hull], [0, 3.9, pale]] as const) { p.box(x, 0, z, 3, 4.6, 2.4, tone); for (const s of sides) { p.box(x + s * 1.3, 0, z, 0.3, 4.8, 2.6, slate); p.box(x, s * 1.5, z, 3.1, 0.3, 2.5, slate); } } for (const s of sides) p.beam([s * 0.9, -2, 5.5], [s * 0.9, 2.2, 5.5], 0.3, steel); },
  eyes(p) { p.disc(0, 0, 0.5, 1.5, 1, slate); p.disc(0, 0, 1.6, 0.4, 1.4, steel); p.sphere(0, 0, 3.8, 1.8, 1.8, 1.8, white); p.beam([0, -1.5, 3.9], [0, -2.1, 3.9], 1, dark, false, true); p.beam([0, -2, 3.9], [0, -2.2, 3.9], 0.6, 0x8fe3ff, true, true); for (const s of sides) { p.beam([s * 1.7, 0, 3.8], [s * 2.2, 0, 3.8], 0.18, steel); p.box(s * 2.9, 0, 3.8, 1.4, 0.14, 2.6, blue); } p.beam([0, 0, 5.4], [0.4, 0, 7], 0.1, steel); },
  boat(p) { p.beam([0, 2.6, 2.6], [0, -1.6, 2.6], 1.7, yellow, false, true); p.beam([0, -1.6, 2.6], [0, -2.9, 2.4], 1.2, pale, false, true); p.box(0, -2.4, 3.2, 1.9, 1, 0.9, cold, 0, true); for (const s of sides) { p.beam([s * 2.1, 2.9, 2], [s * 2.1, 0.4, 2], 0.7, slate, false, true); p.beam([s * 1.5, -1.4, 1.6], [s * 2.2, -1.8, 0.2], 0.2, steel); p.beam([s * 1.5, 1.6, 1.6], [s * 2.3, 2, 0.2], 0.2, steel); } },
  // A part for somebody else's ship: a rotor, whatever they call it.
  part(p) { p.disc(0, 0, 0.5, 2.7, 1, steel); p.disc(0, 0, 2.6, 1, 3.4, copper); for (let i = 0; i < 9; i++) p.radial(0, 0, 2, 1.8, (TAU * i) / 9, 1.7, 0.34, 2, i % 3 ? pale : hull); p.disc(0, 0, 4.6, 0.6, 1, steel); p.ring(0, 0, 3, 2.7, 0.18, yellow); },
};
export const benchItems = Object.keys(benchShapes);
export const shapeIds = [...Object.keys(pieceShapes), ...Object.keys(benchShapes)];

/** One mesh of finished parts: painted corners, and how much each shines by itself. */
export function welded(parts: Parts) {
  const xyz: number[] = [], normal: number[] = [], rgb: number[] = [], shine: number[] = [], index: number[] = [];
  for (const mesh of parts.build('').children as Mesh<BufferGeometry, MeshStandardMaterial | MeshBasicMaterial>[]) {
    const { position, normal: n, color } = mesh.geometry.attributes, off = xyz.length / 3, lit = mesh.material instanceof MeshBasicMaterial ? 1 : 0;
    for (let i = 0; i < position.count; i++) {
      xyz.push(position.getX(i), position.getY(i), position.getZ(i));
      normal.push(n.getX(i), n.getY(i), n.getZ(i));
      rgb.push(color.getX(i), color.getY(i), color.getZ(i));
      shine.push(lit);
    }
    for (const i of mesh.geometry.index!.array) index.push(off + i);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  g.setAttribute('normal', new Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new Float32BufferAttribute(rgb, 3));
  g.setAttribute('shine', new Float32BufferAttribute(shine, 1));
  g.setIndex(new Uint32BufferAttribute(index, 1));
  g.computeBoundingBox();
  return g;
}
/** What is laid down, as one mesh, and how high it stands when it is done. */
export function shapeOf(id: string) {
  const p = new Parts();
  (pieceShapes[id as PieceId] ?? benchShapes[id] ?? benchShapes.part)(p);
  const geometry = welded(p);
  return { geometry, height: geometry.boundingBox!.max.z };
}

/** Paint for something that is being laid down: nothing over `built`, and the last layers still hot. */
export function layerPaint() {
  const built = { value: 1e6 }, heat = { value: 1 };
  const paint = new MeshStandardMaterial({ vertexColors: true, metalness: 0.3, roughness: 0.55, side: DoubleSide });
  paint.customProgramCacheKey = () => 'laid in layers';
  paint.onBeforeCompile = (shader: WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, { uBuilt: built, uHeat: heat, uHot: { value: new Color(0xff8a3a) } });
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float shine; varying float vShine,vLaid;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine=shine; vLaid=position.z;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShine,vLaid; uniform float uBuilt,uHeat; uniform vec3 uHot;')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif(vLaid>uBuilt)discard;')
      // The lines of the layers stay on it until somebody paints it.
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.9+.1*step(.3,fract(vLaid*4.));')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat hot=uHeat*pow(clamp(1.-(uBuilt-vLaid)/.7,0.,1.),2.);\ntotalEmissiveRadiance+=vColor.rgb*vShine*step(vLaid,uBuilt-1.)+uHot*hot*1.5;');
  };
  return { paint, built, heat };
}
