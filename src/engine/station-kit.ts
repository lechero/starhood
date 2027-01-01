import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, ShaderMaterial } from 'three';
import { TAU } from '../lib/astro/constants';
import { severCut, severGlow, severPars, severUniforms } from './aurora/mesh';

export type P = [number, number, number];
export type Axis = 'x' | 'y' | 'z' | P;
// Window pitch in grid units, around the sweep and along the profile.
export type Cells = { u: number; v: number };
type Lathe = {
  glow?: number;
  steps?: number;
  start?: number;
  sweep?: number;
  crease?: number;
  cells?: Cells;
  closed?: boolean;
  caps?: boolean;
};
type Pod = { angle?: number; glow?: number; round?: number; bevel?: number; along?: 'x' | 'y' | 'z' };
type Tube = { glow?: number; sides?: number; r2?: number; caps?: boolean };

const sub = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a: P, b: P): P => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: P) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: P): P => {
  const l = length(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const offset = (p: P, u: P, a: number, v: P, b: number): P => [
  p[0] + u[0] * a + v[0] * b,
  p[1] + u[1] * a + v[1] * b,
  p[2] + u[2] * a + v[2] * b,
];

// Radial pair and sweep axis. The station turns around +Y, so a point at
// angle a sits at (r cos a, y, r sin a).
function basis(axis: Axis): [P, P, P] {
  if (axis === 'y') return [[1, 0, 0], [0, 0, 1], [0, 1, 0]];
  if (axis === 'x') return [[0, 1, 0], [0, 0, 1], [1, 0, 0]];
  if (axis === 'z') return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  const w = unit(axis);
  const u = unit(cross(Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], w));
  return [u, cross(w, u), w];
}

// Rounded rectangle in the XZ plane, counter-clockwise from the +X side.
export function roundRect(cx: number, y: number, cz: number, rx: number, rz: number, corner: number, n = 5): P[] {
  const points: P[] = [];
  for (let k = 0; k < 4; k++) {
    const sx = k === 0 || k === 3 ? 1 : -1,
      sz = k < 2 ? 1 : -1;
    for (let j = 0; j <= n; j++) {
      const a = (k + j / n) * (Math.PI / 2);
      points.push([cx + sx * (rx - corner) + corner * Math.cos(a), y, cz + sz * (rz - corner) + corner * Math.sin(a)]);
    }
  }
  return points;
}

// Fragment chunk for materials that light a kit's window bands. One pane
// per cell, and whole blocks of a deck are busy or dark. Panes too small to
// resolve merge into lit groups of two, four, eight and so on, so a distant
// facade keeps its sparkle instead of blurring to a flat wash. Groups only
// merge along a deck, which keeps a band one deck tall at full strength.
export const paneLights = `
  float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
  vec4 paneGroup(vec2 grid,float size,float px){
    vec2 id=floor(grid/size);
    float f=fract(grid.x/size), w=px/size;
    float gap=smoothstep(.15-w,.15+w,f)*(1.-smoothstep(.85-w,.85+w,f));
    float busy=mix(.16,.86,hash(floor(id*size/vec2(9.,3.))+3.7));
    float on=step(1.-busy,hash(id+size*.37));
    vec3 tint=mix(vec3(1.,.77,.48),vec3(.6,.9,1.),step(.74,hash(id+11.3)));
    return vec4(tint*on,1.)*gap;
  }
  vec3 panes(vec2 grid,float level,inout vec3 base,inout float panel){
    vec2 px=fwidth(grid);
    float lod=max(0.,log2(max(px.x,px.y)*5.)), size=exp2(floor(lod));
    float f=fract(grid.y);
    float deck=smoothstep(.22-px.y,.22+px.y,f)*(1.-smoothstep(.78-px.y,.78+px.y,f));
    deck=mix(deck,.56,smoothstep(.2,.75,px.y));
    vec4 lit=mix(paneGroup(grid,size,px.x),paneGroup(grid,size*2.,px.x),fract(lod))*deck;
    base*=1.-.6*(lit.a-max(lit.r,max(lit.g,lit.b)));
    panel=mix(panel,1.,lit.a);
    return lit.rgb*level*1.25;
  }`;

// Plating and lighting for kit geometry away from the stations: the works
// in the rock at Karuzara and the frigates. The lights match the hull
// material, so a ship in a slip sits in the same sun as the yard around it.
// `plate` is the size of the plating in grid units and `relief` its depth.
// Any glow at all, even one too faint to see, leaves a surface unplated:
// pressure vessels and radomes use that to stay smooth.
export function kitMaterial(plate = 1, relief = 1) {
  return new ShaderMaterial({
    side: DoubleSide,
    vertexColors: true,
    uniforms: { plate: { value: plate }, relief: { value: relief }, ...severUniforms() },
    vertexShader: `
      attribute float glow;
      attribute vec2 cell;
      varying vec3 paint,N,eye,local;
      varying vec2 grid;
      varying float emissive;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        local=position; paint=color; emissive=glow; grid=cell;
        eye=-p.xyz; N=normalMatrix*normal;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform float plate,relief;
      varying vec3 paint,N,eye,local;
      varying vec2 grid;
      varying float emissive;
      ${paneLights}
      ${severPars}
      // Staggered plates that fade out before they turn to noise.
      float plates(vec2 face,vec2 size,float depth){
        vec2 t=face/size, px=max(fwidth(t),vec2(1e-4));
        t.x+=floor(t.y)*.37;
        vec2 seam=abs(fract(t+.5)-.5);
        float fade=1.-smoothstep(.15,.7,max(px.x,px.y));
        vec2 lines=1.-smoothstep(vec2(0.),px+.02,seam);
        return fade*((hash(floor(t))-.5)*depth-1.6*depth*max(lines.x,lines.y));
      }
      void main(){${severCut}
        vec3 v=normalize(eye), n=normalize(N);
        if(dot(n,v)<0.)n=-n;
        vec3 key=normalize(vec3(.68,.76,.14)), fill=normalize(vec3(-.72,.24,.68));
        float sun=max(0.,dot(n,key)), sky=max(0.,dot(n,fill));
        float edge=pow(1.-abs(dot(n,v)),3.);
        vec3 ref=reflect(-v,n);
        float spec=max(0.,dot(ref,key));
        float blue=max(0.,dot(ref,normalize(vec3(-.35,-.84,-.43))));
        vec3 light=vec3(.068,.095,.16)+vec3(.92,.81,.67)*sun+vec3(.15,.26,.45)*sky;
        vec3 axis=abs(normalize(cross(dFdx(local),dFdy(local))));
        vec2 face=(axis.y>.64?local.xz:axis.z>.64?local.xy:local.yz)/plate;
        // Large plates from a distance, service panels up close.
        float panel=1.+relief*(plates(face,vec2(2.6,1.4),.15)+plates(face,vec2(.29,.16),.07));
        panel=mix(panel,1.,step(.004,emissive));
        vec3 base=paint, lamps=paint*max(emissive,0.);
        if(emissive<0.)lamps=panes(grid,-emissive,base,panel);
        float metal=smoothstep(.03,.32,paint.r+paint.g);
        vec3 rgb=base*light*panel+lamps;
        rgb+=mix(.035,1.,metal)*(vec3(1.,.88,.7)*(.3*pow(spec,12.)+.55*pow(spec,84.))
          +vec3(.07,.38,.82)*pow(blue,10.)*.6+vec3(.24,.47,.77)*edge*.7);${severGlow}
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  });
}

/** Seconds in which everything that turns or flashes on a station is back where it began. */
export const ROUND = 720;
const phase = (at: number) => ((at % 1) + 1) % 1 * 0.98;
/** A glow that flashes, as the lamps at the ends of things do. Lamps of another phase flash at another moment. */
export const strobe = (at: number) => 8.01 + phase(at);
/** A glow that spits now and then, as a torch does on steel. */
export const torch = (at: number) => 10.01 + phase(at);

// Curved station parts share vertices inside a patch, so one indexed draw
// carries round tanks, wheels and trusses next to hard-edged plating. The
// `cell` attribute maps window bands that the shader lights one by one.
export class StationKit {
  private pos: number[] = [];
  private col: number[] = [];
  private lit: number[] = [];
  private uv: number[] = [];
  private idx: number[] = [];
  private welds: number[] = [];
  private spun: number[] = [];
  private turns = 0;
  private color = new Color();

  /** What `draw` makes turns about the station's axis, so many whole times in a `ROUND`. */
  turning(turns: number, draw: () => void) {
    const before = this.turns;
    this.turns = turns;
    draw();
    this.turns = before;
  }

  // Scales the segment counts. The 2D chart fallback asks for less.
  constructor(public detail = 1) {}

  get count() {
    return this.pos.length / 3;
  }
  get triangles() {
    return this.idx.length / 3;
  }
  seg(n: number, min = 6) {
    return Math.max(min, Math.round(n * this.detail));
  }

  patch(
    rows: P[][],
    tone: number,
    glow = 0,
    wrapU = false,
    wrapV = false,
    cell?: (row: number, column: number) => [number, number],
  ) {
    const c = this.color.setHex(tone);
    const base = this.count,
      n = rows[0].length,
      m = rows.length;
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        const p = rows[j][i];
        this.pos.push(p[0], p[1], p[2]);
        this.col.push(c.r, c.g, c.b);
        this.lit.push(glow);
        this.spun.push(this.turns);
        if (cell) this.uv.push(...cell(j, i));
        else this.uv.push(0, 0);
      }
    const jm = wrapV ? m : m - 1,
      im = wrapU ? n : n - 1;
    for (let j = 0; j < jm; j++)
      for (let i = 0; i < im; i++) {
        const a = base + j * n + i,
          b = base + j * n + ((i + 1) % n),
          d = base + ((j + 1) % m) * n + i,
          e = base + ((j + 1) % m) * n + ((i + 1) % n);
        this.idx.push(a, b, e, a, e, d);
      }
    return base;
  }

  // Give two coincident vertices one normal, to hide the seam where two
  // patches of different paint meet on a smooth surface.
  weld(a: number, b: number) {
    this.welds.push(a, b);
  }

  quad(a: P, b: P, c: P, d: P, tone: number, glow = 0) {
    this.patch(
      [
        [a, b],
        [d, c],
      ],
      tone,
      glow,
    );
  }

  fan(ring: P[], tone: number, glow = 0) {
    const c = this.color.setHex(tone);
    const base = this.count;
    const centre: P = [0, 0, 0];
    for (const p of ring) for (let k = 0; k < 3; k++) centre[k] += p[k] / ring.length;
    for (const p of [centre, ...ring]) {
      this.pos.push(p[0], p[1], p[2]);
      this.col.push(c.r, c.g, c.b);
      this.lit.push(glow);
      this.spun.push(this.turns);
      this.uv.push(0, 0);
    }
    for (let i = 0; i < ring.length; i++) this.idx.push(base, base + 1 + i, base + 1 + ((i + 1) % ring.length));
  }

  // Width along X, depth along the station axis and height along Z, turned
  // about +Y so that `angle` points the width radially outward.
  box(x: number, y: number, z: number, w: number, d: number, h: number, tone: number, angle = 0, glow = 0) {
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const at = (i: number, j: number, k: number): P => {
      const lx = (i * w) / 2,
        lz = (k * h) / 2;
      return [x + lx * c - lz * s, y + (j * d) / 2, z + lx * s + lz * c];
    };
    for (const side of [-1, 1]) {
      this.quad(at(side, -1, -1), at(side, 1, -1), at(side, 1, 1), at(side, -1, 1), tone, glow);
      this.quad(at(-1, side, -1), at(1, side, -1), at(1, side, 1), at(-1, side, 1), tone, glow);
      this.quad(at(-1, -1, side), at(1, -1, side), at(1, 1, side), at(-1, 1, side), tone, glow);
    }
  }

  // A box with a rounded section and chamfered ends. `along` names the
  // local axis that the section is extruded on.
  pod(x: number, y: number, z: number, w: number, d: number, h: number, tone: number, o: Pod = {}) {
    const { angle = 0, glow = 0, along = 'y' } = o;
    const [a, b, run] = along === 'y' ? [w, h, d] : along === 'x' ? [d, h, w] : [w, d, h];
    const corner = Math.min(a, b) * 0.5 * (o.round ?? 0.4);
    const bevel = Math.min(o.bevel ?? corner * 0.6, run * 0.45, corner * 0.95);
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const n = this.seg(3, 2);
    const place = (p: number, q: number, e: number): P => {
      const [lx, ly, lz] = along === 'y' ? [p, e, q] : along === 'x' ? [e, p, q] : [p, q, e];
      return [x + lx * c - lz * s, y + ly, z + lx * s + lz * c];
    };
    const ring = (inset: number, e: number) =>
      roundRect(0, 0, 0, a / 2 - inset, b / 2 - inset, Math.max(corner - inset, 0.02), n).map(([p, , q]) =>
        place(p, q, e),
      );
    const rows = [ring(bevel, -run / 2), ring(0, -run / 2 + bevel), ring(0, run / 2 - bevel), ring(bevel, run / 2)];
    this.patch(rows, tone, glow, true);
    this.fan(rows[0], tone, glow);
    this.fan(rows[3], tone, glow);
  }

  // Sweep [radius, distance, tone?, glow?] points around an axis. A tone on
  // a point paints the segments that follow it. Sharp turns in the profile
  // become hard edges; a change of paint alone keeps the surface smooth.
  lathe(origin: P, axis: Axis, profile: number[][], tone: number, o: Lathe = {}) {
    const { start = 0, sweep = TAU, crease = 0.62, cells, closed = false } = o;
    const full = sweep > TAU - 1e-6;
    const points = closed ? [...profile, profile[0]] : profile;
    const reach = Math.max(...points.map((p) => Math.abs(p[0])));
    const steps = o.steps ?? Math.max(3, this.seg((Math.min(112, 14 + reach * 0.85) * sweep) / TAU, 3));
    const [u, v, w] = basis(axis);
    const columns = full && !cells ? steps : steps + 1;
    const ring = ([r, d]: number[]) =>
      Array.from({ length: columns }, (_, i): P => {
        const a = start + (sweep * i) / steps;
        return offset(offset(origin, u, r * Math.cos(a), v, r * Math.sin(a)), w, d, w, 0);
      });
    const turn = (a: number[], b: number[], c: number[]) => {
      const t = Math.abs(Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0]));
      return t > Math.PI ? TAU - t : t;
    };
    let paint = tone,
      glow = o.glow ?? 0;
    let run: number[][] = [],
      first = -1,
      last = -1,
      sharp = false;
    const emit = () => {
      if (run.length < 2) return;
      // A negative glow marks a window band, which needs its cell map.
      const windows = cells && glow < 0 ? cells : undefined;
      const lit = windows ? glow : Math.max(glow, 0);
      const across = windows ? Math.max(1, Math.round((sweep * Math.max(...run.map((p) => p[0]))) / windows.u)) : 0;
      const along = [0];
      for (let k = 1; k < run.length; k++)
        along.push(along[k - 1] + Math.hypot(run[k][0] - run[k - 1][0], run[k][1] - run[k - 1][1]));
      const base = this.patch(
        run.map(ring),
        paint,
        lit,
        columns === steps,
        false,
        windows ? (j, i) => [(across * i) / steps, along[j] / windows.v] : undefined,
      );
      // Keep one normal across a paint change and around a mapped seam.
      if (last >= 0 && !sharp) for (let i = 0; i < columns; i++) this.welds.push(last + i, base + i);
      if (columns > steps && full)
        for (let j = 0; j < run.length; j++) this.welds.push(base + j * columns, base + j * columns + steps);
      if (first < 0) first = base;
      last = base + (run.length - 1) * columns;
    };
    for (let k = 0; k < points.length; k++) {
      const p = points[k];
      if (k > 0) run.push(p);
      const edge = k > 0 && k < points.length - 1 && turn(points[k - 1], p, points[k + 1]) > crease;
      const repaint = (p[2] !== undefined && p[2] !== paint) || (p[3] !== undefined && p[3] !== glow);
      if (k === 0 || edge || repaint) {
        emit();
        sharp = edge;
        if (p[2] !== undefined) paint = p[2];
        if (p[3] !== undefined) glow = p[3];
        run = [p];
      }
    }
    emit();
    if (closed && first >= 0 && turn(points.at(-2)!, points[0], points[1]) <= crease)
      for (let i = 0; i < columns; i++) this.welds.push(last + i, first + i);
    if (o.caps && !full) for (const i of [0, columns - 1]) this.fan(points.map((p) => ring(p)[i]), paint, glow);
  }

  // The original primitives keep their signatures for the module recipes.
  barrel(x: number, y: number, z: number, r: number, d: number, tone: number, glow = 0) {
    const b = Math.min(r * 0.12, d * 0.25, 1.2);
    this.lathe(
      [x, y, z],
      'y',
      [
        [0, -d / 2],
        [r - b, -d / 2],
        [r, -d / 2 + b],
        [r, d / 2 - b],
        [r - b, d / 2],
        [0, d / 2],
      ],
      tone,
      { glow },
    );
  }

  hoop(r: number, y: number, t: number, tone: number, glow = 0, sides?: number) {
    const n = sides ?? this.seg(t < 2 ? 6 : t < 5 ? 8 : 12, 5);
    this.lathe(
      [0, y, 0],
      'y',
      Array.from({ length: n }, (_, i) => [r + t * Math.cos((TAU * i) / n), t * Math.sin((TAU * i) / n)]),
      tone,
      { glow, closed: true, crease: 4 },
    );
  }

  ball(x: number, y: number, z: number, r: number, tone: number, glow = 0, squash = 1) {
    const n = this.seg(r < 3 ? 6 : 10, 4);
    this.lathe(
      [x, y, z],
      'y',
      Array.from({ length: n + 1 }, (_, i) => [
        r * Math.sin((Math.PI * i) / n),
        -r * squash * Math.cos((Math.PI * i) / n),
      ]),
      tone,
      { glow, crease: 4, steps: this.seg(r < 3 ? 8 : 16, 6) },
    );
  }

  // A pressure vessel: a cylinder closed by two elliptical heads. With
  // `cells` the straight wall carries rows of windows.
  capsule(origin: P, axis: Axis, r: number, span: number, tone: number, o: Lathe & { head?: number } = {}) {
    const head = Math.min(r * (o.head ?? 0.62), span / 2 - 0.01);
    const n = this.seg(5, 3);
    const lit = o.cells ? -Math.abs(o.glow || 1) : (o.glow ?? 0);
    const profile: number[][] = [];
    for (let i = 0; i <= n; i++) {
      const a = (Math.PI / 2) * (i / n);
      profile.push([r * Math.sin(a), -span / 2 + head * (1 - Math.cos(a)), tone, i < n ? Math.max(lit, 0) : lit]);
    }
    for (let i = n; i >= 0; i--) {
      const a = (Math.PI / 2) * (i / n);
      profile.push([r * Math.sin(a), span / 2 - head * (1 - Math.cos(a)), tone, Math.max(lit, 0)]);
    }
    this.lathe(origin, axis, profile, tone, { ...o, crease: 4, glow: Math.max(lit, 0) });
  }

  // A raised band around a round part: straps, flanges and joint rings.
  collar(origin: P, axis: Axis, r: number, half: number, lift: number, tone: number, glow = 0) {
    this.lathe(
      origin,
      axis,
      [
        [r, -half],
        [r + lift, -half + lift * 0.7],
        [r + lift, half - lift * 0.7],
        [r, half],
      ],
      tone,
      { glow },
    );
  }

  tube(a: P, b: P, r: number, tone: number, o: Tube = {}) {
    const { glow = 0, r2 = r } = o;
    const sides = o.sides ?? this.seg(r < 1.5 ? 5 : r < 4 ? 8 : 14, 4);
    const [u, v] = basis(sub(b, a));
    const ring = (p: P, radius: number) =>
      Array.from({ length: sides }, (_, i): P => {
        const t = (TAU * i) / sides;
        return offset(p, u, radius * Math.cos(t), v, radius * Math.sin(t));
      });
    const rows = [ring(a, r), ring(b, r2)];
    this.patch(rows, tone, glow, true);
    if (o.caps) for (const row of rows) this.fan(row, tone, glow);
  }

  // A round pipe through several points, with elbows at the bends.
  pipe(path: P[], r: number, tone: number, o: Tube & { closed?: boolean } = {}) {
    const { glow = 0, closed = false } = o;
    const sides = o.sides ?? this.seg(r < 1.5 ? 5 : 8, 4);
    const n = path.length;
    let u: P = [0, 0, 0];
    const rows = path.map((p, i) => {
      const before = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)],
        after = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const t = unit(sub(after, before));
      // Carry the previous frame along the path to avoid twisting.
      u = i ? unit(cross(cross(t, u), t)) : basis(t)[0];
      const v = cross(t, u);
      return Array.from({ length: sides }, (_, k): P => {
        const a = (TAU * k) / sides;
        return offset(p, u, r * Math.cos(a), v, r * Math.sin(a));
      });
    });
    this.patch(rows, tone, glow, true, closed);
  }

  // A rectangular member following a flat path, such as a slip frame.
  // `w` lies in the plane of the path and `d` along its normal.
  rail(path: P[], normal: P, w: number, d: number, tone: number, o: { glow?: number; closed?: boolean } = {}) {
    const { glow = 0, closed = false } = o;
    const n = path.length,
      up = unit(normal);
    const corners = path.map((p, i) => {
      const before = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)],
        after = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const side = unit(cross(up, unit(sub(after, before))));
      return [
        offset(p, side, -w / 2, up, -d / 2),
        offset(p, side, w / 2, up, -d / 2),
        offset(p, side, w / 2, up, d / 2),
        offset(p, side, -w / 2, up, d / 2),
      ];
    });
    for (let k = 0; k < 4; k++)
      this.patch(
        corners.map((c) => [c[k], c[(k + 1) % 4]]),
        tone,
        glow,
        false,
        closed,
      );
    if (!closed) for (const c of [corners[0], corners[n - 1]]) this.quad(c[0], c[1], c[2], c[3], tone, glow);
  }

  // An open lattice girder: four longerons, battens and alternating braces.
  truss(a: P, b: P, size: number, tone: number, o: { bays?: number; rod?: number; glow?: number; up?: P } = {}) {
    const span = length(sub(b, a));
    const bays = o.bays ?? Math.max(1, Math.round(span / size / (this.detail < 1 ? 2 : 1)));
    const rod = o.rod ?? size * 0.075;
    const dir = unit(sub(b, a));
    const u = unit(cross(o.up ?? (Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]), dir)),
      v = cross(dir, u);
    const corner = (t: number, k: number) =>
      offset(mix(a, b, t), u, ((k === 0 || k === 3 ? 1 : -1) * size) / 2, v, ((k < 2 ? 1 : -1) * size) / 2);
    const thin = { sides: 3, glow: o.glow };
    for (let k = 0; k < 4; k++) this.tube(corner(0, k), corner(1, k), rod, tone, { sides: 4, glow: o.glow });
    for (let i = 0; i <= bays; i++)
      for (let k = 0; k < 4; k++) {
        const t = i / bays;
        this.tube(corner(t, k), corner(t, (k + 1) % 4), rod * 0.7, tone, thin);
        if (i < bays)
          this.tube(corner(t, (k + (i % 2)) % 4), corner(t + 1 / bays, (k + 1 - (i % 2)) % 4), rod * 0.7, tone, thin);
      }
  }

  // A flat panel centred on `origin`. `u` and `v` are its half extents.
  plate(origin: P, u: P, v: P, tone: number, glow = 0, cells?: Cells) {
    const across = cells ? Math.max(1, Math.round((2 * length(u)) / cells.u)) : 0,
      up = cells ? Math.max(1, Math.round((2 * length(v)) / cells.v)) : 0;
    const at = (i: number, j: number) => offset(origin, u, i, v, j);
    this.patch(
      [
        [at(-1, -1), at(1, -1)],
        [at(-1, 1), at(1, 1)],
      ],
      tone,
      cells ? -Math.abs(glow || 1) : glow,
      false,
      false,
      cells ? (j, i) => [i * across, j * up] : undefined,
    );
  }

  // A parabolic reflector opening along `axis`, with a rolled rim.
  dish(origin: P, axis: Axis, r: number, depth: number, tone: number, back = tone) {
    const n = this.seg(8, 4);
    const face: number[][] = [],
      shell: number[][] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      face.push([r * t, depth * t * t]);
      shell.push([r * (1 - t) * 1.01, depth * (1 - t) * (1 - t) - r * 0.035 - depth * 0.06 * t]);
    }
    this.lathe(origin, axis, face, tone, { crease: 4 });
    this.lathe(origin, axis, [[r, depth], [r * 1.03, depth + r * 0.012], [r * 1.03, depth - r * 0.03], ...shell], back, {
      crease: 4,
    });
  }

  // Move a range of vertices, for the station's flare and its second arm.
  warp(from: number, to: number, move: (x: number, y: number, z: number) => P) {
    for (let i = from * 3; i < to * 3; i += 3) {
      const p = move(this.pos[i], this.pos[i + 1], this.pos[i + 2]);
      this.pos[i] = p[0];
      this.pos[i + 1] = p[1];
      this.pos[i + 2] = p[2];
    }
  }

  geometry() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.col, 3));
    geometry.setAttribute('glow', new Float32BufferAttribute(this.lit, 1));
    geometry.setAttribute('cell', new Float32BufferAttribute(this.uv, 2));
    if (this.spun.some(Boolean)) geometry.setAttribute('turns', new Float32BufferAttribute(this.spun, 1));
    geometry.setIndex(this.idx);
    geometry.computeVertexNormals();
    const normal = geometry.attributes.normal;
    for (let i = 0; i < this.welds.length; i += 2) {
      const a = this.welds[i],
        b = this.welds[i + 1];
      const x = normal.getX(a) + normal.getX(b),
        y = normal.getY(a) + normal.getY(b),
        z = normal.getZ(a) + normal.getZ(b);
      const l = Math.hypot(x, y, z) || 1;
      normal.setXYZ(a, x / l, y / l, z / l);
      normal.setXYZ(b, x / l, y / l, z / l);
    }
    return geometry;
  }
}
