import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  IcosahedronGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Quaternion,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type Material,
} from 'three';
import { TAU } from '../../lib/astro/constants';

export type XYZ = [number, number, number];
export type Shot = { name: string; target: XYZ; az: number; polar: number; range: number; follow?: Group };
export const white = 0xe0e9f4,
  silver = 0x94a9c2,
  blue = 0x355376,
  hull = 0x536983,
  dark = 0x172639,
  black = 0x081523,
  gold = 0xffaa29,
  red = 0xf34331,
  cyan = 0x8bfaff,
  glass = 0x168aac,
  sun = 0xffdd97,
  green = 0x68bb67;
export const sides = [-1, 1];
const cube = new BoxGeometry(),
  disk = new CylinderGeometry(1, 1, 1, 20).rotateX(Math.PI / 2),
  tube = new CylinderGeometry(1, 1, 1, 6).rotateX(Math.PI / 2);
const ball = new SphereGeometry(1, 14, 9),
  rock = new IcosahedronGeometry(1, 0);
const up = new Vector3(0, 0, 1);
const hoops = new Map<number, BufferGeometry>();
const channel = () => ({ xyz: [] as number[], rgb: [] as number[], normal: [] as number[], indices: [] as number[] });

// Bake repeated structural parts into two draws per moving assembly. Thin
// lights use their own unlit surface. Coordinates are metres, Z is up.
export class Parts {
  private paint = channel();
  private light = channel();
  private vector = new Vector3();
  private matrix = new Matrix4();
  private quat = new Quaternion();
  private tint = new Color();
  private stamp(
    g: BufferGeometry,
    x: number,
    y: number,
    z: number,
    w: number,
    d: number,
    h: number,
    tone: number,
    lit: boolean,
    q: Quaternion,
  ) {
    const out = lit ? this.light : this.paint;
    const off = out.xyz.length / 3,
      p = g.attributes.position,
      n = g.attributes.normal;
    const v = this.vector;
    this.matrix
      .makeRotationFromQuaternion(q)
      .scale(v.set(w, d, h))
      .setPosition(x, y, z);
    const { r, g: green, b } = this.tint.setHex(tone);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(this.matrix);
      out.xyz.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i);
      v.set(v.x / w, v.y / d, v.z / h)
        .normalize()
        .applyQuaternion(q);
      out.normal.push(v.x, v.y, v.z);
      out.rgb.push(r, green, b);
    }
    if (g.index) for (const i of g.index.array) out.indices.push(off + i);
    else for (let i = 0; i < p.count; i++) out.indices.push(off + i);
  }
  box(x: number, y: number, z: number, w: number, d: number, h: number, tone: number, angle = 0, lit = false) {
    this.stamp(cube, x, y, z, w, d, h, tone, lit, this.quat.setFromAxisAngle(up, angle));
  }
  disc(x: number, y: number, z: number, r: number, h: number, tone: number, lit = false) {
    this.stamp(disk, x, y, z, r, r, h, tone, lit, this.quat.identity());
  }
  sphere(x: number, y: number, z: number, w: number, d: number, h: number, tone: number, lit = false) {
    this.stamp(ball, x, y, z, w, d, h, tone, lit, this.quat.identity());
  }
  stone(x: number, y: number, z: number, r: number, tone: number) {
    this.stamp(rock, x, y, z, r * 1.35, r, r * 0.75, tone, false, this.quat.setFromAxisAngle(up, x));
  }
  beam(a: XYZ, b: XYZ, r: number, tone: number, lit = false, round = false) {
    const dir = this.vector.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const length = dir.length();
    if (length < 0.0001) return;
    this.stamp(
      round ? disk : tube,
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      r,
      r,
      length,
      tone,
      lit,
      this.quat.setFromUnitVectors(up, dir.normalize()),
    );
  }
  ring(x: number, y: number, z: number, r: number, t: number, tone: number, lit = false) {
    const ratio = t / r;
    if (!hoops.has(ratio)) hoops.set(ratio, new TorusGeometry(1, ratio, 6, 56));
    this.stamp(hoops.get(ratio)!, x, y, z, r, r, r, tone, lit, this.quat.identity());
  }
  radial(
    x: number,
    y: number,
    z: number,
    r: number,
    a: number,
    l: number,
    w: number,
    h: number,
    tone: number,
    lit = false,
  ) {
    this.box(x + r * Math.cos(a), y + r * Math.sin(a), z, l, w, h, tone, a, lit);
  }
  build(name: string) {
    const group = new Group();
    group.name = name;
    for (const c of [this.paint, this.light]) {
      if (!c.xyz.length) continue;
      const g = new BufferGeometry();
      g.setAttribute('position', new Float32BufferAttribute(c.xyz, 3));
      g.setAttribute('normal', new Float32BufferAttribute(c.normal, 3));
      g.setAttribute('color', new Float32BufferAttribute(c.rgb, 3));
      g.setIndex(c.indices);
      const lit = c === this.light;
      const m = new Mesh(
        g,
        lit
          ? new MeshBasicMaterial({ vertexColors: true })
          : new MeshStandardMaterial({ vertexColors: true, metalness: 0.26, roughness: 0.64 }),
      );
      m.name = name + (lit ? ' lights' : ' structure');
      m.castShadow = m.receiveShadow = !lit;
      group.add(m);
    }
    return group;
  }
}

export function disposeModel(root: Group) {
  const meshes = new Set<BufferGeometry>(),
    paints = new Set<Material>();
  root.removeFromParent();
  root.traverse((m) => {
    if (m instanceof Mesh) {
      meshes.add(m.geometry);
      paints.add(m.material);
    }
  });
  for (const g of meshes) g.dispose();
  for (const m of paints) m.dispose();
}

export function windows(p: Parts, x: number, y: number, z: number, r: number, count: number, tone = cyan) {
  p.disc(x, y, z, r, 0.98, dark);
  for (let i = 0; i < count; i++) {
    const a = (TAU * i) / count;
    p.radial(x, y, z, r, a, 0.28, ((r * TAU) / count) * 0.65, 0.55, i % 7 === 1 ? glass : tone, true);
  }
}

export function tank(p: Parts, x: number, y: number, h: number, r: number, trim: number, z = 0) {
  p.disc(x, y, z + h * 0.5, r, h, white);
  p.sphere(x, y, z + h, r, r, 0.6 * r, silver);
  for (const height of [0.09, 0.27, 0.76, 0.9])
    p.disc(x, y, z + height * h, r + 0.13, h * 0.067, height === 0.76 ? trim : hull);
  p.disc(x, y, z + h + 0.55 * r, r * 0.37, 1, dark);
  p.box(x, y - r, z + h / 2, 0.67, 0.36, h * 0.51, dark);
  p.box(x, y - r - 0.2, z + h * 0.44, 0.4, 0.14, h * 0.36, cyan, 0, true);
}
export function solar(p: Parts, x: number, y: number, z: number, n: number) {
  for (let j = 0; j < n; j++) {
    const a = x + j * 8.6;
    p.box(a, y, z, 8.2, 17, 0.47, hull);
    p.box(a, y, z + 0.28, 7.85, 16.6, 0.18, 0x1b366e);
    for (let i = -3; i <= 3; i++) p.box(a, y + 2.18 * i, z + 0.38, 7.84, 0.045, 0.04, 0x789dd4);
    p.box(a, y, z + 0.4, 0.14, 16.6, 0.06, silver);
    p.disc(a, y, z / 2, 0.79, z, dark);
  }
}
