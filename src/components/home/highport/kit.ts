import { BufferGeometry, Float32BufferAttribute, Matrix4, ShapeUtils, Vector2, Vector3 } from 'three';

// Builds a machine from many small plates, drums and rods. The ink line round
// every piece is what draws it the way the painting draws its cranes.

export type RGB = readonly [number, number, number];
export type XYZ = readonly [number, number, number];
const ink = (hex: number): RGB => [(hex >> 16) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

export const paint = {
  ivory: ink(0xd6d1c8),
  pale: ink(0xaeb0b6),
  steel: ink(0x6b7482),
  dark: ink(0x3a4352),
  pitch: ink(0x20283a),
  orange: ink(0xc95731),
  rust: ink(0x9c4028),
  brass: ink(0xd3a45a),
  blue: ink(0x4c7396),
  rod: ink(0xe4e6ea),
  lamp: ink(0xffc65a),
  ice: ink(0x8be4ff),
} as const;

let parts = 0;

/** Collects plates, drums and rods into one mesh. Every piece gets a number, and the ink runs where numbers meet. */
export class Kit {
  private at: number[] = [];
  private facing: number[] = [];
  private tint: number[] = [];
  private mark: number[] = [];
  private frame = new Matrix4();

  constructor(private size: number) {}

  in(frame: Matrix4, draw: () => void) {
    const outer = this.frame;
    this.frame = outer.clone().multiply(frame);
    draw();
    this.frame = outer;
  }

  private tri(points: XYZ[], normals: XYZ[], color: RGB, part: number, glow: number) {
    const p = new Vector3(),
      n = new Vector3();
    for (let i = 0; i < 3; i++) {
      p.set(...points[i]).applyMatrix4(this.frame);
      n.set(...normals[i]).transformDirection(this.frame);
      this.at.push(p.x * this.size, p.y * this.size, p.z * this.size);
      this.facing.push(n.x, n.y, n.z);
      this.tint.push(...color);
      this.mark.push(part, glow, this.size);
    }
  }

  private quad(a: XYZ, b: XYZ, c: XYZ, d: XYZ, normals: XYZ | XYZ[], color: RGB, part: number, glow: number) {
    const n = (Array.isArray(normals[0]) ? normals : [normals, normals, normals, normals]) as XYZ[];
    this.tri([a, b, c], [n[0], n[1], n[2]], color, part, glow);
    this.tri([a, c, d], [n[0], n[2], n[3]], color, part, glow);
  }

  box([x, y, z]: XYZ, [w, h, d]: XYZ, color: RGB, glow = 0) {
    this.prism(
      [
        [x - w / 2, y - h / 2],
        [x + w / 2, y - h / 2],
        [x + w / 2, y + h / 2],
        [x - w / 2, y + h / 2],
      ],
      z - d / 2,
      z + d / 2,
      color,
      glow,
    );
  }

  /** A plate cut to an outline that runs against the clock, from z0 to z1. */
  prism(outline: [number, number][], z0: number, z1: number, color: RGB, glow = 0) {
    const part = ++parts;
    const flat = outline.map(([x, y]) => new Vector2(x, y));
    if (ShapeUtils.isClockWise(flat)) flat.reverse();
    for (const [a, b, c] of ShapeUtils.triangulateShape(flat, [])) {
      const at = (i: number, z: number): XYZ => [flat[i].x, flat[i].y, z];
      this.tri(
        [at(a, z1), at(b, z1), at(c, z1)],
        [
          [0, 0, 1],
          [0, 0, 1],
          [0, 0, 1],
        ],
        color,
        part,
        glow,
      );
      this.tri(
        [at(a, z0), at(c, z0), at(b, z0)],
        [
          [0, 0, -1],
          [0, 0, -1],
          [0, 0, -1],
        ],
        color,
        part,
        glow,
      );
    }
    for (let i = 0; i < flat.length; i++) {
      const p = flat[i],
        q = flat[(i + 1) % flat.length],
        long = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      this.quad(
        [p.x, p.y, z0],
        [q.x, q.y, z0],
        [q.x, q.y, z1],
        [p.x, p.y, z1],
        [(q.y - p.y) / long, (p.x - q.x) / long, 0],
        color,
        part,
        glow,
      );
    }
  }

  /** A drum along z, or along x or y when turned. */
  drum(center: XYZ, axis: 'x' | 'y' | 'z', r0: number, long: number, color: RGB, glow = 0, r1 = r0, sides = 22) {
    const part = ++parts;
    const turn = (x: number, y: number, z: number): XYZ =>
      axis === 'z' ? [x, y, z] : axis === 'x' ? [z, x, y] : [y, z, x];
    const place = (x: number, y: number, z: number): XYZ => {
      const p = turn(x, y, z);
      return [p[0] + center[0], p[1] + center[1], p[2] + center[2]];
    };
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2,
        b = ((i + 1) / sides) * Math.PI * 2;
      const [ca, sa, cb, sb] = [Math.cos(a), Math.sin(a), Math.cos(b), Math.sin(b)];
      const lo = -long / 2,
        hi = long / 2;
      this.quad(
        place(ca * r0, sa * r0, lo),
        place(cb * r0, sb * r0, lo),
        place(cb * r1, sb * r1, hi),
        place(ca * r1, sa * r1, hi),
        [turn(ca, sa, 0), turn(cb, sb, 0), turn(cb, sb, 0), turn(ca, sa, 0)],
        color,
        part,
        glow,
      );
      const up = turn(0, 0, 1),
        down = turn(0, 0, -1);
      this.tri(
        [place(0, 0, hi), place(ca * r1, sa * r1, hi), place(cb * r1, sb * r1, hi)],
        [up, up, up],
        color,
        part + 0.5,
        glow,
      );
      this.tri(
        [place(0, 0, lo), place(cb * r0, sb * r0, lo), place(ca * r0, sa * r0, lo)],
        [down, down, down],
        color,
        part + 0.5,
        glow,
      );
    }
  }

  rod(a: XYZ, b: XYZ, r: number, color: RGB, sides = 7, glow = 0) {
    const from = new Vector3(...a),
      along = new Vector3(...b).sub(from),
      long = along.length();
    const x = along.clone().normalize(),
      side = Math.abs(x.y) < 0.9 ? new Vector3(0, 1, 0) : new Vector3(1, 0, 0);
    const y = side.clone().cross(x).normalize(),
      z = x.clone().cross(y);
    this.in(new Matrix4().makeBasis(x, y, z).setPosition(from.addScaledVector(along, 0.5)), () =>
      this.drum([0, 0, 0], 'x', r, long, color, glow, r, sides),
    );
  }

  /** A hose or cable through some points. */
  hose(points: XYZ[], r: number, color: RGB) {
    for (let i = 1; i < points.length; i++) this.rod(points[i - 1], points[i], r, color, 6);
  }

  build() {
    const shape = new BufferGeometry();
    shape.setAttribute('position', new Float32BufferAttribute(this.at, 3));
    shape.setAttribute('normal', new Float32BufferAttribute(this.facing, 3));
    shape.setAttribute('tint', new Float32BufferAttribute(this.tint, 3));
    shape.setAttribute('mark', new Float32BufferAttribute(this.mark, 3));
    return shape;
  }
}
