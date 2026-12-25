import {
  BufferGeometry,
  type Matrix4,
  Vector3,
  Vector4,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  ShaderMaterial,
  type Texture,
} from 'three';
import { hullNumber, letterHeight, lettering, registry as registryText } from './paint';
import { plantLights, powerUniforms } from './power-lights';
import type { Vec3 } from '../../lib/astro/kepler';

export const pearl = 0xc3cfdd,
  silver = 0x94a9c1,
  steel = 0x607790,
  slate = 0x344962,
  navy = 0x152337,
  black = 0x070e1a,
  bronze = 0xca8037,
  gold = 0xffb74c,
  ice = 0x79edff,
  white = 0xe7fbff,
  blue = 0x248eff,
  red = 0xff473b,
  // Gunmetal, light on the crown and darkening to the keel.
  zinc = 0x818b98,
  gunmetal = 0x626c79,
  graphite = 0x474f5b,
  iron = 0x2d343e;

// The paint or the glow of one cell of a shell.
export type Tone = (j: number, i: number) => number;

// Each patch shares normals internally. Separate patches give the edges
// of the armor, deck and gun housings a hard crease in the same draw.
export class HullBuilder {
  private positions: number[] = [];
  private indices: number[] = [];
  private colors: number[] = [];
  private light: number[] = [];
  private color = new Color();

  patch(rows: Vec3[][], paint: number, glow = 0) {
    this.color.setHex(paint);
    const stride = rows[0].length;
    for (let j = 0; j < rows.length; j++) {
      for (let i = 0; i < stride; i++) {
        const n = this.light.length;
        this.positions.push(...rows[j][i]);
        this.colors.push(this.color.r, this.color.g, this.color.b);
        this.light.push(glow);
        if (j && i) this.indices.push(n - stride - 1, n - stride, n, n - stride - 1, n, n - 1);
      }
    }
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3, paint: number, glow = 0) {
    this.patch(
      [
        [a, b],
        [d, c],
      ],
      paint,
      glow,
    );
  }

  // Swept sections, also used for rectangular engine bells and swept wings.
  loft(rings: Vec3[][], paint: number, cap = paint) {
    const first = rings[0],
      last = rings.at(-1)!;
    for (let i = 0; i < first.length; i++) {
      const next = (i + 1) % first.length;
      this.patch(
        rings.map((r) => [r[i], r[next]]),
        paint,
      );
    }
    for (const ring of [first, last]) {
      for (let i = 1; i < ring.length - 1; i += 2)
        this.quad(ring[0], ring[i], ring[i + 1], ring[(i + 2) % ring.length], cap);
    }
  }

  // The same sections as one continuous surface, for rounded hulls, pods
  // and canopies. The ends stay flat and take their own paint.
  skin(rings: Vec3[][], paint: number, cap = paint, glow = 0) {
    this.color.setHex(paint);
    const stride = rings[0].length,
      base = this.light.length;
    for (const ring of rings)
      for (const point of ring) {
        this.positions.push(...point);
        this.colors.push(this.color.r, this.color.g, this.color.b);
        this.light.push(glow);
      }
    for (let j = 1; j < rings.length; j++)
      for (let i = 0; i < stride; i++) {
        const a = base + (j - 1) * stride + i,
          b = base + (j - 1) * stride + ((i + 1) % stride);
        this.indices.push(a, b, b + stride, a, b + stride, a + stride);
      }
    for (const ring of [rings[0], rings.at(-1)!])
      for (let i = 1; i < ring.length - 1; i += 2)
        this.quad(ring[0], ring[i], ring[i + 1], ring[(i + 2) % ring.length], cap, glow);
  }

  // Vertices that stand at one point of one smooth surface, where the paint
  // changes or a ring closes to a tip. They take one normal between them, so
  // the paint has an edge and the shading has none.
  private welds: number[][] = [];

  // A smooth surface through rings of equal length, painted cell by cell. A
  // cell lies between ring j and the next, and between point i and the next.
  // A closed ring joins its last point to its first. Two rings at the same
  // place leave a crease between them.
  shell(rings: Vec3[][], paint: number | Tone, o: { open?: boolean; glow?: number | Tone } = {}) {
    const stride = rings[0].length,
      cells = o.open ? stride - 1 : stride;
    const made = new Map<string, number>();
    const corners = Array.from({ length: rings.length * stride }, (): number[] => []);
    const vertex = (j: number, i: number, hex: number, glow: number) => {
      const id = `${j * stride + i}:${hex}:${glow}`;
      let n = made.get(id);
      if (n === undefined) {
        n = this.light.length;
        this.color.setHex(hex);
        this.positions.push(...rings[j][i]);
        this.colors.push(this.color.r, this.color.g, this.color.b);
        this.light.push(glow);
        made.set(id, n);
        corners[j * stride + i].push(n);
      }
      return n;
    };
    for (let j = 0; j + 1 < rings.length; j++)
      for (let i = 0; i < cells; i++) {
        const hex = typeof paint === 'number' ? paint : paint(j, i),
          glow = typeof o.glow === 'function' ? o.glow(j, i) : (o.glow ?? 0),
          k = (i + 1) % stride;
        const a = vertex(j, i, hex, glow),
          b = vertex(j, k, hex, glow),
          c = vertex(j + 1, k, hex, glow),
          d = vertex(j + 1, i, hex, glow);
        this.indices.push(a, b, c, a, c, d);
      }
    rings.forEach((ring, j) => {
      const all = corners.slice(j * stride, (j + 1) * stride);
      const tip = ring.every((p) => Math.hypot(p[0] - ring[0][0], p[1] - ring[0][1], p[2] - ring[0][2]) < 1e-6);
      if (tip) this.welds.push(all.flat());
      else for (const group of all) if (group.length > 1) this.welds.push(group);
    });
  }

  box(x: number, y: number, z: number, l: number, w: number, h: number, paint: number, glow = 0) {
    const lo = z - h / 2,
      hi = z + h / 2;
    const ring = (a: number): Vec3[] => [
      [a, y - w / 2, lo],
      [a, y + w / 2, lo],
      [a, y + w / 2, hi],
      [a, y - w / 2, hi],
    ];
    const a = ring(x - l / 2),
      b = ring(x + l / 2);
    this.quad(a[0], a[1], a[2], a[3], paint, glow);
    this.quad(b[0], b[1], b[2], b[3], paint, glow);
    for (let i = 0; i < 4; i++) {
      const n = (i + 1) % 4;
      this.quad(a[i], a[n], b[n], b[i], paint, glow);
    }
  }

  // Radius and axial position from the base to the lip or lens.
  lathe(
    x: number,
    y: number,
    z: number,
    profile: number[][],
    paint: number,
    glow = 0,
    axis: 'x' | 'z' = 'z',
    steps = 16,
  ) {
    this.patch(
      profile.map(([r, d]) =>
        Array.from({ length: steps + 1 }, (_, i): Vec3 => {
          const a = (i * Math.PI * 2) / steps,
            u = r * Math.cos(a),
            v = r * Math.sin(a);
          return axis === 'z' ? [x + u, y + v, z + d] : [x + d, y + u, z + v];
        }),
      ),
      paint,
      glow,
    );
  }

  // Lay another builder's work into this one, moved and turned as a whole.
  // For parts that stand round an axis, or are used on several hulls.
  graft(part: HullBuilder, place: Matrix4) {
    const base = this.light.length,
      point = new Vector3();
    for (let i = 0; i < part.positions.length; i += 3) {
      point.fromArray(part.positions, i).applyMatrix4(place);
      this.positions.push(point.x, point.y, point.z);
    }
    for (const v of part.colors) this.colors.push(v);
    for (const v of part.light) this.light.push(v);
    for (const i of part.indices) this.indices.push(base + i);
    for (const group of part.welds) this.welds.push(group.map((i) => base + i));
  }

  // The cut vertices inherit the normals of the unbroken plate. Computing
  // new normals from the clipped faces would leave a bright polygon around
  // each gun where the same surface suddenly has different smoothing.
  private cuts?: { original: number[]; end: number; first: number; mix: [number, number, number][] };

  // Cut an octagonal shaft into already laid plating. Keep the outside
  // fragments of each triangle, so the surrounding camber is unchanged.
  // Patches use one paint and glow throughout each triangle.
  cutShaft(x: number, y: number, radius: number, bottom: number) {
    const pos = this.positions;
    this.carve(
      Array.from({ length: 8 }, (_, j) => {
        const a = (j * Math.PI) / 4,
          u = Math.cos(a),
          v = Math.sin(a);
        return (i: number) => (pos[3 * i] - x) * u + (pos[3 * i + 1] - y) * v - radius;
      }),
      (face) => face.every((i) => pos[3 * i + 2] < bottom),
    );
  }

  // Cut a level bore along the keel through the plating between two
  // stations: a prism of so many sides about the axis at y and z.
  cutBore(y: number, z: number, radius: number, from: number, to: number, steps = 16) {
    const pos = this.positions;
    this.carve(
      Array.from({ length: steps }, (_, j) => {
        const a = (j * 2 * Math.PI) / steps,
          u = Math.cos(a),
          v = Math.sin(a);
        return (i: number) => (pos[3 * i + 1] - y) * u + (pos[3 * i + 2] - z) * v - radius;
      }),
      (face) => face.every((i) => pos[3 * i] < from) || face.every((i) => pos[3 * i] > to),
    );
  }

  // Cut an upright shaft of any convex plan through the plating above a
  // height. The corners run round the plan in either direction.
  cutWell(plan: [number, number][], bottom: number) {
    const pos = this.positions;
    const turn = Math.sign(
      plan.reduce((sum, [x, y], i) => {
        const [u, v] = plan[(i + 1) % plan.length];
        return sum + x * v - u * y;
      }, 0),
    );
    this.carve(
      plan.map(([x, y], j) => {
        const [u, v] = plan[(j + 1) % plan.length];
        const length = Math.hypot(u - x, v - y),
          nx = (turn * (v - y)) / length,
          ny = (-turn * (u - x)) / length;
        return (i: number) => (pos[3 * i] - x) * nx + (pos[3 * i + 1] - y) * ny;
      }),
      (face) => face.every((i) => pos[3 * i + 2] < bottom),
    );
  }

  // Cut a square room into the plating along any direction. The mouth is given
  // by its middle, the unit axes across, up and out of it, and its size. What
  // lies deeper than the room stays.
  cutRoom(middle: Vec3, across: Vec3, up: Vec3, out: Vec3, width: number, height: number, depth: number) {
    const pos = this.positions;
    const along = (i: number, axis: Vec3) => axis.reduce((sum, v, k) => sum + v * (pos[3 * i + k] - middle[k]), 0);
    this.carve(
      [
        (i) => -along(i, across) - width / 2,
        (i) => along(i, across) - width / 2,
        (i) => -along(i, up) - height / 2,
        (i) => along(i, up) - height / 2,
      ],
      (face) => face.every((i) => along(i, out) < -depth),
    );
  }

  // Remove what lies inside every plane from the faces laid so far, apart
  // from the faces spared. All cuts must come before any later geometry:
  // their new vertices are numbered in one run from the first.
  private carve(planes: ((i: number) => number)[], spared: (face: number[]) => boolean) {
    const source = this.indices;
    const cuts = (this.cuts ??= { original: source, end: 0, first: this.light.length, mix: [] });
    this.indices = [];
    const pos = this.positions;
    for (let t = 0; t < source.length; t += 3) {
      let face = source.slice(t, t + 3);
      if (spared(face) || planes.some((d) => face.every((i) => d(i) >= 0))) {
        this.indices.push(...face);
        continue;
      }
      for (const distance of planes) {
        const inside: number[] = [],
          outside: number[] = [];
        for (let j = 0; j < face.length; j++) {
          const a = face[j],
            b = face[(j + 1) % face.length];
          const da = distance(a),
            db = distance(b);
          if (da <= 0) inside.push(a);
          if (da >= 0) outside.push(a);
          if (da * db >= 0) continue;
          const i = this.light.length,
            u = da / (da - db);
          for (let k = 0; k < 3; k++) {
            pos.push(pos[3 * a + k] * (1 - u) + pos[3 * b + k] * u);
            this.colors.push(this.colors[3 * a + k]);
          }
          cuts.mix.push([a, b, u]);
          this.light.push(this.light[a]);
          inside.push(i);
          outside.push(i);
        }
        for (let j = 2; j < outside.length; j++) this.indices.push(outside[0], outside[j - 1], outside[j]);
        face = inside;
        if (face.length < 3) break;
      }
    }
    cuts.end = this.indices.length;
  }

  geometry() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.setAttribute('glow', new Float32BufferAttribute(this.light, 1));
    const cuts = this.cuts;
    geometry.setIndex(cuts ? cuts.original.concat(this.indices.slice(cuts.end)) : this.indices);
    geometry.computeVertexNormals();
    const shared = geometry.attributes.normal.array;
    for (const group of this.welds) {
      const sum = [0, 0, 0];
      for (const i of group) for (let k = 0; k < 3; k++) sum[k] += shared[i * 3 + k];
      const length = Math.hypot(...sum) || 1;
      for (const i of group) for (let k = 0; k < 3; k++) shared[i * 3 + k] = sum[k] / length;
    }
    if (cuts) {
      const normal = geometry.attributes.normal.array;
      cuts.mix.forEach(([a, b, u], i) => {
        for (let k = 0; k < 3; k++)
          normal[(cuts.first + i) * 3 + k] = normal[a * 3 + k] * (1 - u) + normal[b * 3 + k] * u;
      });
      geometry.setIndex(this.indices);
    }
    return geometry;
  }
}

// The registry texture is one row of equal cells. The aft run takes all of
// it and the forebody run only the hull number at its end.
const f = (n: number) => n.toFixed(4);
const run = lettering.registry,
  number = lettering.number,
  tail = hullNumber.length / registryText.length;
const letters = `
        float side=sign(local.y),off=abs(local.y);
        vec2 aft=vec2(.5-(local.x-(${f(run.x)}))*side/${f(run.length)},.5+(${f(run.y)}-off)/${f(letterHeight(run, registryText.length))});
        vec2 fore=vec2(.5-(local.x-(${f(number.x)}))*side/${f(number.length)},.5+(${f(number.y)}-off)/${f(letterHeight(number, hullNumber.length))});
        bool forward=local.x>0.;
        vec2 at=forward?fore:aft;
        vec2 uv=forward?vec2(${f(1 - tail)}+fore.x*${f(tail)},fore.y):aft;
        // Only the crown plating carries paint, not the keel below it.
        float on=step(0.,at.x)*step(at.x,1.)*step(0.,at.y)*step(at.y,1.)*step(forward?${f(number.above)}:${f(run.above)},local.z);`;

// A wreck is one hull drawn twice, each half cut away at a plane of its own
// space: everything past it is discarded. `severEdge` holds the heat of the
// torn edge, how ragged the tear is and the size of the plates it follows.
// The shader that includes these needs hash(vec2) and the local position.
export const severUniforms = () => ({
  sever: { value: new Vector4(0, 0, 0, 1e9) },
  severEdge: { value: new Vector3(0, 1, 1) },
});
export const severPars = `uniform vec4 sever;uniform vec3 severEdge;`;
export const severCut = `
        float torn=1e9;
        if(sever.w<1e8){
          vec3 plate=floor(local/severEdge.z);
          torn=sever.w-dot(local,sever.xyz)-severEdge.y*(hash(plate.xy+plate.z*19.7)-.5);
          if(torn<0.)discard;
        }`;
export const severGlow = `
        if(torn<1e8){
          vec3 ember=floor(local*3./severEdge.z);
          rgb+=vec3(1.,.34,.06)*severEdge.x*(1.-smoothstep(0.,severEdge.y*1.7,torn))*(.5+hash(ember.xy+ember.z*7.1));
        }`;
export const maxWounds = 12,
  maxBlazes = 8;

/** The glow of raw stone: rough and dull, without plates. */
export const STONE = -1;

// Cool bounce from below and a grazing warm key. The panel pattern stays
// fixed on the ship, fading out as the chart pulls away.
/** `scarred` lets a ship without Aurora's lettering show the marks of a battle. */
export function auroraMaterial(registry?: Texture, cutaway = false, scarred = false) {
  return new ShaderMaterial({
    vertexColors: true,
    side: DoubleSide,
    defines: {
      ...(registry ? { SHOW_REGISTRY: 1 } : {}),
      ...(cutaway ? { CUTAWAY: 1 } : {}),
      ...(registry || scarred ? { SCARS: 1 } : {}),
    },
    uniforms: {
      ...powerUniforms(),
      registry: { value: registry },
      damageVisible: { value: false },
      strikes: { value: Array.from({ length: 5 }, () => new Vector4(0, 0, 0, -1)) },
      severity: { value: new Float32Array(5) },
      // Battle damage on Aurora's own plating: each scar's place and size,
      // how hot it still is, and the fires that light the plating about
      // them. `wounded` is on only while the hull itself is drawn: her
      // craft share this material and their own coordinates.
      wounded: { value: false },
      wounds: { value: Array.from({ length: maxWounds }, () => new Vector4(0, 0, 0, 0)) },
      woundHeat: { value: new Float32Array(maxWounds) },
      blazes: { value: Array.from({ length: maxBlazes }, () => new Vector4(0, 0, 0, 0)) },
      ...severUniforms(),
      // From 0 to 1, how far a ship that hides has gone dark.
      quiet: { value: 0 },
      // How much of her wears a stealth skin, from 0 to 1, and the clock of its hum in seconds.
      veil: { value: 0 },
      hum: { value: 0 },
      // 1 for a hull that a yard gave such a skin. A ship born black keeps her own paint.
      dyed: { value: 0 },
      // Dark paint takes no shine. A black hull that hides gets some, or nobody sees her.
      gloss: { value: 0 },
      // 0 for a hull that was grown and has no plates.
      plates: { value: 1 },
      // Seconds, for a ship with a few bad lamps. At 0 every lamp burns.
      flicker: { value: 0 },
      ceiling: { value: 50 },
      openPanels: { value: false },
      flightSection: { value: false },
    },
    vertexShader: `
      ${plantLights}
      attribute float glow;
      uniform float flicker;
      varying vec3 local,paint,N,eye;
      varying float emissive;
      #include <morphtarget_pars_vertex>
      void main(){
        // Only a mesh with a second shape, such as a world that wakes, uses these.
        vec3 transformed=position,objectNormal=normal;
        #include <morphtarget_vertex>
        #include <morphnormal_vertex>
        vec4 place=vec4(transformed,1.);
        vec3 out_=objectNormal;
        // Parts on a hull are drawn many at a time, each at its own mount.
        #ifdef USE_INSTANCING
        place=instanceMatrix*place;
        out_=mat3(instanceMatrix)*normal;
        #endif
        vec4 p=modelViewMatrix*place;
        local=place.xyz; eye=-p.xyz;
        paint=color; emissive=glow;
        // One orange lamp in five, all of its points together, goes out now and then.
        if(flicker>0.&&glow>.7&&color.r>2.5*color.b){
          float lamp=fract(sin(dot(floor(position/9.),vec3(12.99,78.23,37.72)))*43758.55);
          if(lamp<.2)emissive*=mix(1.,.12,step(.62,fract(sin(floor(flicker*(5.+20.*lamp))*(3.1+lamp))*917.3)));
        }
        #ifdef USE_INSTANCING_COLOR
        // Parts wear the coat of their ship. What glows keeps its own color.
        paint*=mix(instanceColor,vec3(1.),step(.02,glow));
        #endif
        #ifdef SHOW_REGISTRY
        showPower(position,paint,emissive);
        #endif
        N=normalMatrix*out_;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      varying vec3 local,paint,N,eye;
      varying float emissive;
      uniform sampler2D registry;
      uniform float quiet,veil,hum,dyed;
      uniform float gloss;
      uniform float plates;
      #ifdef SHOW_REGISTRY
      uniform bool damageVisible;
      uniform vec4 strikes[5];
      uniform float severity[5];
      #endif
      #ifdef SCARS
      uniform bool wounded;
      uniform vec4 wounds[${maxWounds}];
      uniform float woundHeat[${maxWounds}];
      uniform vec4 blazes[${maxBlazes}];
      #endif
      ${severPars}
      #ifdef CUTAWAY
      uniform float ceiling;uniform bool openPanels;uniform bool flightSection;
      #endif
      float hash(vec2 p){
        vec3 p3=fract(p.xyx*vec3(.1031,.1030,.0973));
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      // Raw stone: lumps on lumps, for a hull that was never plated.
      float lumps(vec3 p){
        vec3 i=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        vec4 low=vec4(hash(i.xy+i.z*19.7),hash(i.xy+vec2(1.,0.)+i.z*19.7),hash(i.xy+vec2(0.,1.)+i.z*19.7),hash(i.xy+1.+i.z*19.7));
        i.z+=1.;
        vec4 high=vec4(hash(i.xy+i.z*19.7),hash(i.xy+vec2(1.,0.)+i.z*19.7),hash(i.xy+vec2(0.,1.)+i.z*19.7),hash(i.xy+1.+i.z*19.7));
        vec4 h=mix(low,high,f.z);
        return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
      }
      void main(){
        #ifdef CUTAWAY
        if(local.z>ceiling)discard;
        // The figures below are those of interior/cutaway.ts and layout.ts.
        if(flightSection){
          float x=local.x,w=abs(local.y);
          // Open the fighter bays and the hangar abaft the crown deck from
          // above. A bay view, cut at B deck, keeps only the forebody.
          if(local.z>.1&&x>40.7&&x<80.1&&((w>6.4&&w<16.4)||(w<6.4&&x>46.7&&x<63.)))discard;
          if(ceiling<1.&&x<24.2)discard;
        }
        if(openPanels){
          float x=local.x,w=abs(local.y);
          // Remove the plating over the plant down to the reactor hall and
          // the drive deck, and over the flight level down to B deck.
          if(x>-114.&&x<-40.5&&w<27.3&&local.z>(x<-91.?-5.05:-12.2))discard;
          if(x>40.6&&local.z>.2&&((x<80.2&&w<16.5)||(x<81.4&&w<3.)))discard;
        }
        #endif${severCut}
        vec3 v=normalize(eye), n=normalize(N);
        if(dot(n,v)<0.)n=-n;
        // A glow below nothing marks stone. It has no plates and no shine.
        bool stone=emissive<-.5;
        float grit=1.;
        if(stone){
          float near=1.-smoothstep(.25,2.5,length(fwidth(local)));
          float rough=lumps(local*.16)*.6+lumps(local*.43)*.3+near*lumps(local*1.7)*.16;
          vec3 dx=dFdx(eye),dy=dFdy(eye),r1=cross(dy,n),r2=cross(n,dx);
          float det=dot(dx,r1);
          vec3 slope=sign(det)*(dFdx(rough)*r1+dFdy(rough)*r2)*4.2;
          n=normalize(abs(det)*n+slope);
          grit=.72+.56*rough;
        }
        vec3 key=normalize(vec3(.68,.76,.14)), fill=normalize(vec3(-.72,.24,.68));
        float sun=max(0.,dot(n,key)), sky=max(0.,dot(n,fill));
        float edge=pow(1.-abs(dot(n,v)),3.);
        vec3 ref=reflect(-v,n);
        float spec=max(0.,dot(ref,key));
        float blue=max(0.,dot(ref,normalize(vec3(-.35,-.84,-.43))));
        vec3 light=vec3(.068,.095,.16)+vec3(.92,.81,.67)*sun+vec3(.15,.26,.45)*sky;
        vec2 st=vec2(local.x+.21*abs(local.y),abs(local.y)-local.z*.82);
        vec2 p=st/vec2(8.5,3.8);
        float aa=clamp(length(fwidth(st)),.025,1.5);
        p.x+=floor(p.y)*.413;
        float id=hash(floor(p));
        vec2 d=abs(fract(p)-.5);
        vec2 e=(.5-d)*vec2(8.5,3.8);
        float seam=min(e.x,e.y);
        float line=1.-smoothstep(.0,.07+.55*aa,seam);
        float bevel=1.-smoothstep(0.,.04+.48*aa,abs(seam-.14));
        float detail=1.-smoothstep(.23,1.45,aa);
        float panel=1.+detail*((id-.5)*.26-.50*line+.16*bevel);
        // Fine inset service plates appear only in close views.
        vec2 tile=st*vec2(.53,1.08);
        tile.x+=floor(tile.y)*.37;
        vec2 inset=abs(fract(tile)-.5);
        float fine=1.-smoothstep(.035,.48,aa);
        float recess=smoothstep(.43,.49,max(inset.x,inset.y));
        panel*=1.+fine*((hash(floor(tile))-.5)*.105-.13*recess);
        // Keep the glass on the reactor domes clear of armor seams.
        panel=stone?grit:mix(1.,panel,plates*step(emissive,.5));
        vec3 base=paint;
        #ifdef SHOW_REGISTRY
        // UES-AURORA-CV-01 along each aft shoulder and the hull number on
        // each shoulder of the forebody, both read from outboard.${letters}
        vec4 number=texture2D(registry,uv);
        base=mix(paint,number.rgb,number.a*on);
        #endif
        float metal=smoothstep(.03,.32,paint.r+paint.g);
        // The skin is near black, whatever the plates below it wear. Lamps shine through.
        if(dyed>0.&&emissive<.02){
          base*=mix(1.,min(1.,.045/max(.001,dot(base,vec3(.3,.59,.11)))),dyed);
          metal*=1.-.65*dyed;
        }
        vec3 rgb=base*light*panel;
        rgb+=(stone?.05:mix(.035,1.,max(metal,gloss)))*(vec3(1.,.88,.7)*(.30*pow(spec,12.)+.65*pow(spec,84.))
          +vec3(.07,.38,.82)*pow(blue,10.)+vec3(.24,.47,.77)*edge);
        // Grazing reflection on blue glass.
        float glass=step(.24,paint.b)*step(paint.r*2.7,paint.b)*step(emissive,.6);
        rgb+=glass*(vec3(.11,.47,.74)*edge+vec3(.04,.18,.32)*pow(sky,5.));
        rgb=rgb*(1.-(.72+.16*veil)*quiet)+paint*max(0.,emissive)*(1.-quiet);
        if(veil>0.){
          // Lit, a thin violet line walks her from bow to stern and rests before it comes again.
          // At second 0 it stands ahead of the bow, so a still picture has none.
          float gone=290.-mod(hum*38.,640.)-local.x;
          float thin=max(.55,1.5*fwidth(local.x));
          float walk=exp(-gone*gone/(thin*thin))+.16*exp(gone/16.)*step(gone,0.);
          rgb+=veil*(1.-quiet)*vec3(.46,.33,1.)*walk*(.55+.45*id);
          // Hidden, she is a hole in the stars with a rim that shimmers.
          float ripple=.5+.5*sin(local.x*.055+local.z*.09-hum*1.1)*sin(local.x*.021+hum*.47);
          rgb+=veil*quiet*vec3(.4,.4,1.)*pow(edge,1.6)*(.12+1.1*ripple*ripple);
        }
        #ifdef SHOW_REGISTRY
        // Burn a ragged contact patch into the existing plating. Hot
        // fracture lines follow the actual panel seams as they cool.
        if(damageVisible){
          for(int i=0;i<5;i++){
            float age=strikes[i].w;
            if(age<0.)continue;
            float radius=severity[i]*(1.-.72*exp(-age*9.));
            float dist=distance(local,strikes[i].xyz);
            if(dist>radius*1.72)continue;
            float grit=hash(floor(st*3.1));
            float scar=dist/radius+.12*grit+.18*id;
            float burn=1.-smoothstep(.66,1.31,scar);
            float glow=exp(-age*1.24);
            float crack=1.-smoothstep(.0,.11,abs(scar-.83));
            rgb=mix(rgb,vec3(.02,.012,.014)*(.46+grit),burn);
            rgb+=vec3(1.,.22,.034)*burn*(glow*1.8+(.31+glow)*(line*2.+crack+step(.94,grit)));
          }
        }
        #endif
        #ifdef SCARS
        // Battle scars stay: charred plating about a hole torn to the
        // frames, its rim and the seams round it glowing while it is hot.
        if(wounded){
          for(int i=0;i<${maxWounds};i++){
            float radius=wounds[i].w;
            if(radius<=0.)continue;
            float dist=distance(local,wounds[i].xyz);
            if(dist>radius*1.8)continue;
            float grit=hash(floor(st*3.1)+float(i)*5.);
            float scar=dist/radius+.14*grit+.2*id;
            float burn=1.-smoothstep(.62,1.3,scar);
            float pit=1.-smoothstep(.16,.4,scar);
            float crack=1.-smoothstep(0.,.11,abs(scar-.8));
            float rim=1.-smoothstep(0.,.09,abs(scar-.38));
            float hot=woundHeat[i];
            rgb=mix(rgb,vec3(.022,.014,.016)*(.4+grit),burn);
            rgb=mix(rgb,vec3(.004,.003,.004),pit);
            rgb+=vec3(1.,.24,.04)*burn*(1.-.7*pit)*(hot*1.5+(min(.1,hot*4.)+hot)*(line*1.7+crack+step(.94,grit)))
              +vec3(1.,.5,.14)*rim*hot*1.6;
          }
          // A fire lights the plating about it.
          for(int i=0;i<${maxBlazes};i++){
            float power=blazes[i].w;
            if(power<=0.)continue;
            float reach=10.+26.*power, dist=distance(local,blazes[i].xyz);
            rgb+=vec3(1.,.36,.08)*power*.8*exp(-5.*dist*dist/(reach*reach));
          }
        }
        #endif${severGlow}
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  });
}
