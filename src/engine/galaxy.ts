/**
 * The Milky Way, drawn around the star systems once the view has pulled back
 * past the stars that are catalogued one by one.
 *
 * Everything here is in heliocentric galactic parsecs: +X toward the Galactic
 * Centre, +Y the way the Sun is carried round, +Z toward the north Galactic
 * pole. The group's rotation turns that into the frame the systems are drawn
 * in; the engine gives it a scale and puts its origin on the Sun.
 *
 * What is data and what is not (see docs/galaxy.md):
 * - Arm lines, the Sun's place, the landmarks: data.
 * - The picture of the disc and every star particle: a model built around
 *   those arm lines (lib/astro/galaxy.ts). No particle is a real star.
 *
 * Nothing here hides anything else, so nothing tests or writes depth: light
 * only ever adds up.
 */
import {
  AdditiveBlending,
  BackSide,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  type Camera,
  Color,
  DataTexture,
  Group,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  LinearFilter,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  Points,
  RGBAFormat,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  Vector4,
} from 'three';

import { ARMS, MILKY_WAY, WARP } from '../data/galaxy-arms';
import {
  KIND_COLOR,
  LANDMARKS,
  LOCAL_BUBBLE_PC,
  RADCLIFFE_WAVE,
  TIER_WINDOW,
  type Landmark,
} from '../data/galaxy-landmarks';
import { DEG, PC_LY, TAU } from '../lib/astro/constants';
import { formatNumber } from '../lib/astro/format';
import {
  CORE,
  GAIN,
  GALACTIC_AXES,
  HEIGHTS,
  REDDENING,
  type StarCloud,
  TINT,
  armMeasured,
  armPath,
  armRadius,
  fromDisc,
  galacticLonLat,
  galacticToEcliptic,
  mulberry32,
  toDisc,
  warpHeight,
} from '../lib/astro/galaxy';
import type { Vec3 } from '../lib/astro/kepler';
import { type DiscPicture, type GalaxyBuild, LOCAL_KPC } from './galaxy-build';
import { LabelLayer, type LabelSpec } from './labels';
import type { MapLayers } from './layers';

export interface GalaxyView {
  /** How much of the layer shows, 0 to 1: it arrives as the view leaves the catalogued stars. */
  level: number;
  /** Cross-fade between the measured map and its illustrated surroundings. */
  model: number;
  /** True radius of the view, parsecs. */
  reachPc: number;
  pixelRatio: number;
  layers: MapLayers;
  /** Seconds since the last frame, for what fades in. */
  dt: number;
  /** Where the view is taken from, with its matrices up to date. */
  camera: Camera;
  /** 1 until its names and lines give way to those of the galaxies around it (see universe.ts), then 0. */
  names?: number;
  /** The same for the disc itself, much farther out, where it is only a speck. */
  disc?: number;
}

/** Writes where a point given in ecliptic parsecs from the Sun falls on screen; false if it is behind the camera. */
export type GalaxyProjector = (x: number, y: number, z: number, out: number[]) => boolean;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (t: number) => t * t * (3 - 2 * t);
/** 0 below `lo`, 1 above `hi`, smooth in the logarithm between: for quantities that span orders of magnitude. */
const rise = (x: number, lo: number, hi: number) => ease(clamp01(Math.log(x / lo) / Math.log(hi / lo)));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Height of the disc's midplane above the Sun at a point of the plane, parsecs: the warp, less the Sun's own height. */
function discHeight(p: ArrayLike<number>): number {
  const disc = toDisc(MILKY_WAY, p);
  return warpHeight(WARP, disc.r, disc.beta) * 1000 - MILKY_WAY.sunHeightPc;
}

/** A point of the disc, warp included: heliocentric galactic parsecs. */
function discPoint(rKpc: number, betaDeg: number): Vec3 {
  return fromDisc(MILKY_WAY, rKpc, betaDeg, warpHeight(WARP, rKpc, betaDeg) * 1000);
}

/** From the disc's own kiloparsecs, centre at the origin and the plane level, to parsecs measured from the Sun. */
function fromDiscKpc(): Matrix4 {
  const at = (x: number, y: number, z: number) =>
    new Vector3(...fromDisc(MILKY_WAY, Math.hypot(x, y), Math.atan2(y, x) / DEG, z * 1000));
  const origin = at(0, 0, 0);
  return new Matrix4()
    .makeBasis(at(1, 0, 0).sub(origin), at(0, 1, 0).sub(origin), at(0, 0, 1).sub(origin))
    .setPosition(origin);
}

/** The view radius, light years, between which a landmark is drawn and named. */
function landmarkWindow(landmark: Landmark): [number, number] {
  // What crowds round the black hole only comes apart from it in a close view of the centre.
  if (landmark.tier === 'centre' && landmark.rank > 0) return [0, 2600];
  return TIER_WINDOW[landmark.tier];
}

const STAR_VERTEX = /* glsl */ `
uniform float uPixelRatio;
uniform float uSize;
uniform float uAlpha;
attribute vec3 aColor;
attribute float aSize;
varying vec3 vColor;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  // The target is one camera unit away. Cull the far side of the
  // Galaxy through the local view, and ease points past the near plane.
  float depth = gl_Position.w;
  float visible = smoothstep(0.06, 0.35, depth) * (1.0 - smoothstep(2.2, 5.5, depth));
  float size = aSize * uSize;
  // Below the smallest dot that can be drawn, a star gets dimmer rather than smaller.
  float drawn = max(size, 1.5);
  vColor = aColor * visible * uAlpha * (size * size) / (drawn * drawn);
  gl_PointSize = drawn * uPixelRatio;
}
`;

const STAR_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float glow = pow(1.0 - r, 1.7);
  gl_FragColor = vec4(vColor * glow, 1.0);
  #include <colorspace_fragment>
}
`;

/** A number as GLSL wants a float written. */
const f = (x: number) => (Number.isInteger(x) ? x.toFixed(1) : String(x));
const vec3 = (v: readonly number[]) => `vec3(${v.map(f).join(', ')})`;

/** Half the height of the slab the disc is drawn in, kpc: room for the bulge, the thick disc and the warp. */
const SLAB_KPC = 3;
/** Half the height of the slab that holds all the dust there is, kpc: its thin layer, flared and warped. */
const VEIL_KPC = 1;
/** How strongly the dust of the map dims what lies behind it. */
const DUST_OPACITY = 3;
/**
 * A view along the plane looks through some fifty times the stars a view from above does, and drawn
 * at the same exposure the disc is one white bar with its dust lane lost in it. So the light is turned
 * down as the view flattens: from a steepness of `below`, the sine of 17°, to `exposure` along the plane.
 * The star points take `points` of that, which keeps the few of the halo in sight.
 */
const EDGE_ON = { exposure: 0.12, below: 0.3, points: 0.5 } as const;

// Where the layers of the disc lie, for the two shaders that need to know: the glow and the star
// points in front of and behind the dust. Places are in the disc's own kiloparsecs.
const LAYERS_GLSL = /* glsl */ `
const float SPREAD = 3.0;
const float SINH_SPREAD = 10.017875;
const float DUST_OPACITY = ${f(DUST_OPACITY)};

float sech2(float x) {
  float e = exp(-2.0 * abs(x));
  float d = 1.0 + e;
  return 4.0 * e / (d * d);
}

// How far the warp lifts the midplane at a place in it, R from the centre.
float warpLift(vec2 at, float R) {
  return ${f(WARP.amplitude)} * pow(max(R - ${f(WARP.onsetKpc)}, 0.0), ${f(WARP.power)})
    * (at.y * ${f(Math.cos(WARP.nodeDeg * DEG))} - at.x * ${f(Math.sin(WARP.nodeDeg * DEG))}) / max(R, 1e-3);
}

// How much taller the outer disc stands than the disc at the Sun.
float flareAt(float R) {
  return 1.0 + ${f(HEIGHTS.flare.by)} * smoothstep(${f(HEIGHTS.flare.from)}, ${f(HEIGHTS.flare.to)}, R);
}
`;

const VOLUME_VERTEX = /* glsl */ `
varying vec3 vAt;
void main() {
  vAt = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

// The disc is a slab of light and dust, not a sheet: each pixel adds up what its line of sight
// passes through. Stars of each kind stand off the midplane by their own scale, the bar and bulge
// swell out of it, and the dust in the middle hides what lies behind it. So the same model gives
// the face-on spiral, a bulge that rises from it in a tilted view, and a thin lens with a dark lane from the side.
// Coordinates here are the disc's own, kpc: x toward the Sun, y the way it turns, z to its north.
const VOLUME_FRAGMENT = /* glsl */ `
uniform sampler2D uMap;
uniform sampler2D uNearMap;
uniform vec4 uScale;
uniform vec4 uNearScale;
uniform vec3 uBox;
uniform vec3 uNearBox;
uniform vec2 uTexel;
uniform float uNear;
uniform float uNearRadius;
uniform float uOpacity;
uniform float uExposure;
uniform float uPixel;
uniform vec3 uEye;
varying vec3 vAt;

${LAYERS_GLSL}
void main() {
  if (uOpacity <= 0.0) discard;
  vec3 ray = normalize(vAt - uEye);
  vec3 safe = mix(ray, vec3(1e-6), lessThan(abs(ray), vec3(1e-6)));
  vec3 a = (-uBox - uEye) / safe;
  vec3 b = (uBox - uEye) / safe;
  vec3 lo = min(a, b);
  vec3 hi = max(a, b);
  float t0 = max(max(lo.x, lo.y), max(lo.z, 0.0));
  float t1 = min(min(hi.x, hi.y), hi.z);
  if (t1 <= t0) discard;

  // Steps crowd toward the midplane, where the young stars and the dust lie in a thin layer.
  float z0 = uEye.z + ray.z * t0;
  float z1 = uEye.z + ray.z * t1;
  float span = t1 - t0;
  float fall = z1 - z0;
  bool level = abs(fall) < 0.002;
  float u0 = asinh(z0 * SINH_SPREAD / uBox.z) / SPREAD;
  float u1 = asinh(z1 * SINH_SPREAD / uBox.z) / SPREAD;
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

  vec3 light = vec3(0.0);
  vec3 depth = vec3(0.0);
  for (int i = 0; i < STEPS; i++) {
    float along = (float(i) + jitter) / float(STEPS);
    float t;
    float dt;
    if (level) {
      t = t0 + along * span;
      dt = span / float(STEPS);
    } else {
      float u = mix(u0, u1, along);
      float z = uBox.z * sinh(SPREAD * u) / SINH_SPREAD;
      t = t0 + ((z - z0) / fall) * span;
      dt = (abs(u1 - u0) / float(STEPS)) * (uBox.z * SPREAD * cosh(SPREAD * u) / SINH_SPREAD) * (span / abs(fall));
    }
    vec3 p = uEye + ray * t;
    float R = length(p.xy);
    if (R > uBox.x) continue;

    // As coarse a level of the map as the pixel and the step call for, so nothing shimmers.
    float foot = max(t * uPixel, dt * length(ray.xy));
    vec4 c = textureLod(uMap, (p.xy + uBox.xy) / (2.0 * uBox.xy), log2(max(foot / uTexel.x, 1.0)));
    c = c * c * uScale;
    float inside = uNear * (1.0 - smoothstep(0.62 * uNearRadius, 0.96 * uNearRadius, distance(p.xy, uNearBox.xy)));
    if (inside > 0.002) {
      vec2 uv = (p.xy - uNearBox.xy + uNearBox.z) / (2.0 * uNearBox.z);
      vec4 n = textureLod(uNearMap, uv, log2(max(foot / uTexel.y, 1.0)));
      c = mix(c, n * n * uNearScale, inside);
    }

    float z = p.z - warpLift(p.xy, R);
    float flare = flareAt(R);
    float thin = sech2(z / (${f(HEIGHTS.thin)} * flare)) / (${f(2 * HEIGHTS.thin)} * flare);
    float thick = sech2(z / (${f(HEIGHTS.thick)} * flare)) / (${f(2 * HEIGHTS.thick)} * flare);
    float young = sech2(z / (${f(HEIGHTS.young)} * flare)) / (${f(2 * HEIGHTS.young)} * flare);
    float lane = sech2(z / (${f(HEIGHTS.dust)} * flare)) / (${f(2 * HEIGHTS.dust)} * flare);

    // The bar and bulge, worked out here so the centre stays sharp: see coreLight and coreHeight.
    vec2 bar = vec2(p.x * BAR.x + p.y * BAR.y, p.y * BAR.x - p.x * BAR.y);
    float au = abs(bar.x);
    float core = ${f(CORE.bar.light)} * exp(-(au * au) / ${f(CORE.bar.long ** 2)} - (bar.y * bar.y) / ${f(CORE.bar.wide ** 2)})
        * (1.0 - smoothstep(BAR.z * ${f(CORE.bar.endFrom)}, BAR.z * ${f(CORE.bar.endTo)}, au))
      + ${f(CORE.bulge.light)} * exp(-length(bar / vec2(${f(CORE.bulge.long)}, ${f(CORE.bulge.wide)})) / ${f(CORE.bulge.fall)});
    float lobes = mix(${f(HEIGHTS.core.centre)}, ${f(HEIGHTS.core.lobe)}, smoothstep(${f(HEIGHTS.core.lobeFrom)}, ${f(HEIGHTS.core.lobeTo)}, au));
    float tall = mix(lobes, ${f(HEIGHTS.core.bar)}, smoothstep(${f(HEIGHTS.core.barFrom)}, ${f(HEIGHTS.core.barTo)}, au));

    vec3 shine = ${vec3(TINT.old)} * (${f(GAIN.old)} * c.x * mix(thin, thick, ${f(HEIGHTS.thickShare)}))
      + ${vec3(TINT.core)} * (${f(GAIN.old)} * core * sech2(p.z / tall) / (2.0 * tall))
      + (${vec3(TINT.young)} * (${f(GAIN.young)} * c.y) + ${vec3(TINT.nebulae)} * (${f(GAIN.nebulae)} * c.z)) * young;
    vec3 veil = ${vec3(REDDENING)} * (DUST_OPACITY * c.w * lane * dt);
    light += shine * exp(-depth - 0.5 * veil) * dt;
    depth += veil;
  }
  gl_FragColor = vec4((1.0 - exp(-light * uExposure)) * uOpacity, 1.0);
  #include <colorspace_fragment>
}
`;

// A star of the disc is seen through whatever dust lies between it and the eye. The dust is a thin
// layer, so the sight line is cut into stretches that crowd toward the midplane; across each one the
// layer's profile is summed exactly, and the map says how much dust there is at its middle. Without
// this the points shine through the lanes the glow is hidden by, and an edge-on Galaxy has no dark lane.
const DISC_STAR_VERTEX = /* glsl */ `
uniform float uPixelRatio;
uniform float uSize;
uniform float uAlpha;
uniform sampler2D uMap;
uniform float uDust;
uniform float uTexel;
uniform float uExposure;
uniform vec3 uLayer;
uniform vec3 uEye;
uniform mat4 uToDisc;
attribute vec3 aColor;
attribute float aSize;
varying vec3 vColor;

${LAYERS_GLSL}
vec3 throughDust(vec3 star) {
  vec3 ray = star - uEye;
  float far = length(ray);
  if (far < 1e-5) return vec3(1.0);
  ray /= far;
  vec3 safe = mix(ray, vec3(1e-6), lessThan(abs(ray), vec3(1e-6)));
  vec3 a = (-uLayer - uEye) / safe;
  vec3 b = (uLayer - uEye) / safe;
  vec3 lo = min(a, b);
  vec3 hi = max(a, b);
  float t0 = max(max(lo.x, lo.y), max(lo.z, 0.0));
  float t1 = min(min(min(hi.x, hi.y), hi.z), far);
  if (t1 <= t0) return vec3(1.0);

  float span = t1 - t0;
  float z0 = uEye.z + ray.z * t0;
  float z1 = uEye.z + ray.z * t1;
  float fall = z1 - z0;
  bool level = abs(fall) < 0.002;
  float u0 = asinh(z0 * SINH_SPREAD / uLayer.z) / SPREAD;
  float u1 = asinh(z1 * SINH_SPREAD / uLayer.z) / SPREAD;

  float depth = 0.0;
  float tp = t0;
  vec3 p = uEye + ray * t0;
  float zp = p.z - warpLift(p.xy, length(p.xy));
  for (int i = 1; i <= VEIL_STEPS; i++) {
    float along = float(i) / float(VEIL_STEPS);
    float t = level
      ? t0 + along * span
      : t0 + ((uLayer.z * sinh(SPREAD * mix(u0, u1, along)) / SINH_SPREAD - z0) / fall) * span;
    vec3 q = uEye + ray * t;
    float zq = q.z - warpLift(q.xy, length(q.xy));
    vec3 mid = 0.5 * (p + q);
    float R = length(mid.xy);
    float h = ${f(HEIGHTS.dust)} * flareAt(R);
    float dz = zq - zp;
    // The layer's profile summed from one end of the stretch to the other, for each unit of its length.
    float across = abs(dz) > 1e-4
      ? abs(tanh(zq / h) - tanh(zp / h)) / (2.0 * abs(dz))
      : sech2(0.5 * (zp + zq) / h) / (2.0 * h);
    float dt = t - tp;
    if (R < uLayer.x) {
      float lod = log2(max(dt * length(ray.xy) / uTexel, 1.0));
      float w = textureLod(uMap, (mid.xy + uLayer.xy) / (2.0 * uLayer.xy), lod).a;
      depth += w * w * across * dt;
    }
    p = q;
    zp = zq;
    tp = t;
  }
  return exp(-${vec3(REDDENING)} * (DUST_OPACITY * uDust * depth));
}

void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float size = aSize * uSize;
  // Below the smallest dot that can be drawn, a star gets dimmer rather than smaller.
  float drawn = max(size, 1.5);
  float depth = gl_Position.w;
  float visible = smoothstep(0.06, 0.35, depth) * (1.0 - smoothstep(2.2, 5.5, depth));
  vec3 seen = throughDust((uToDisc * vec4(position, 1.0)).xyz);
  float exposure = mix(1.0, uExposure, ${f(EDGE_ON.points)});
  vColor = aColor * seen * (visible * uAlpha * exposure) * (size * size) / (drawn * drawn);
  gl_PointSize = drawn * uPixelRatio;
}
`;

const RIBBON_VERTEX = /* glsl */ `
attribute float aAcross;
attribute vec3 aColor;
varying float vAcross;
varying vec3 vColor;
void main() {
  vAcross = aAcross;
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const RIBBON_FRAGMENT = /* glsl */ `
uniform float uOpacity;
varying float vAcross;
varying vec3 vColor;
void main() {
  float a = vAcross * vAcross;
  gl_FragColor = vec4(vColor * uOpacity * exp(-3.4 * a) * (1.0 - a), 1.0);
  #include <colorspace_fragment>
}
`;

const LINE_VERTEX = /* glsl */ `
attribute float aAlong;
attribute float aSolid;
attribute vec3 aColor;
varying float vAlong;
varying float vSolid;
varying vec3 vColor;
void main() {
  vAlong = aAlong;
  vSolid = aSolid;
  vColor = aColor;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const LINE_FRAGMENT = /* glsl */ `
uniform float uOpacity;
uniform float uDash;
uniform float uModel;
varying float vAlong;
varying float vSolid;
varying vec3 vColor;
void main() {
  // Solid where the line is measured, dashed where it is not.
  if (vSolid < 0.5 && (uModel == 0.0 || fract(vAlong / uDash) > 0.5)) discard;
  gl_FragColor = vec4(vColor * uOpacity * mix(0.6 * uModel, 1.0, vSolid), 1.0);
  #include <colorspace_fragment>
}
`;

const PLACE_VERTEX = /* glsl */ `
uniform float uPixelRatio;
uniform float uOpacity;
uniform float uReach;
attribute vec3 aColor;
attribute float aSize;
attribute vec2 aWindow;
varying vec3 vColor;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float shown = (aWindow.x == 0.0 ? 1.0 : smoothstep(aWindow.x * 0.8, aWindow.x, uReach)) * (1.0 - smoothstep(aWindow.y, aWindow.y * 1.25, uReach));
  vColor = aColor * uOpacity * shown;
  gl_PointSize = aSize * uPixelRatio;
}
`;

const PLACE_FRAGMENT = /* glsl */ `
varying vec3 vColor;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float dot = smoothstep(0.42, 0.3, r);
  float ring = smoothstep(0.16, 0.0, abs(r - 0.8)) * 0.6;
  gl_FragColor = vec4(vColor * (dot + ring), 1.0);
  #include <colorspace_fragment>
}
`;

type StarPoints = Points<BufferGeometry, ShaderMaterial>;

interface ArmName {
  slot: number;
  /** Candidate label positions: ecliptic parsecs (x, y, z) and a measured flag. */
  candidates: Float32Array;
  chosen: number;
  /** The widest view the name is shown in, light years. */
  maxLy: number;
}

interface Guide {
  slot: number;
  at: Vec3;
  /** View radius, light years, between which it is named. */
  from: number;
  to: number;
}

/** The Sun's lap of the Galaxy, million years: 2π·8.15 kpc at 236 km/s (Reid et al. 2019). */
const GALACTIC_YEAR_MYR = 212;

const additive = { blending: AdditiveBlending, transparent: true, depthWrite: false, depthTest: false } as const;

export class GalaxyLayer {
  readonly group = new Group();
  /** Whether the star field and the picture have arrived. */
  built = false;

  private readonly disposables: { dispose(): void }[] = [];
  private readonly labels: LabelLayer;
  private readonly unitCircle: BufferGeometry;

  /** The disc drawn as a volume: its light and dust added up along each line of sight. */
  private volume: ShaderMaterial | null = null;
  /** From parsecs measured from the Sun to the disc's own kiloparsecs. */
  private readonly toDisc = fromDiscKpc().invert();
  private readonly fromView = new Matrix4();
  private readonly ahead = new Vector3();
  private stars: StarPoints | null = null;
  private local: StarPoints | null = null;
  private bubbleStars: StarPoints | null = null;
  private readonly satellites: ShaderMaterial;
  private readonly ribbons: ShaderMaterial;
  private readonly armLines: ShaderMaterial;
  private readonly armGroup = new Group();
  private readonly bubble: LineBasicMaterial;
  private readonly bubbleGroup = new Group();
  private readonly wave: Line;
  private readonly frameGroup = new Group();
  private readonly frameMaterials: LineBasicMaterial[] = [];
  private readonly places: Points;

  /** Landmark positions, ecliptic parsecs from the Sun. */
  private readonly placeAt: Float32Array;
  /** Where each landmark was on screen in the last frame, NaN when it is not shown. */
  private readonly placeScreen: Float32Array;
  private readonly armNames: ArmName[] = [];
  private readonly guides: Guide[] = [];
  private readonly selectedTag: HTMLElement;
  private readonly hoverTag: HTMLElement;
  /** A ring round the Sun, which is otherwise one dot among a quarter of a million. */
  private readonly homeTag: HTMLElement;
  private selected = -1;
  private hovered = -1;
  /** 0 to 1 as the star field and picture fade in after arriving. */
  private arrival = 0;
  private readonly scratch = [0, 0];

  constructor(
    private readonly host: HTMLElement,
    onPick: (id: string) => void,
  ) {
    const [x, y, z] = GALACTIC_AXES;
    this.group.quaternion.setFromRotationMatrix(
      new Matrix4().makeBasis(new Vector3(...x), new Vector3(...y), new Vector3(...z)),
    );
    this.group.visible = false;

    this.unitCircle = this.track(new BufferGeometry());
    {
      const n = 360;
      const points = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) {
        points[k * 3] = Math.cos((k / n) * TAU);
        points[k * 3 + 1] = Math.sin((k / n) * TAU);
      }
      this.unitCircle.setAttribute('position', new BufferAttribute(points, 3));
    }

    const specs: LabelSpec[] = [];

    // ── Landmarks ─────────────────────────────────────────────────────────
    const count = LANDMARKS.length;
    this.placeAt = new Float32Array(count * 3);
    this.placeScreen = new Float32Array(count * 2).fill(Number.NaN);
    {
      const position = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const sizes = new Float32Array(count);
      const windows = new Float32Array(count * 2);
      const color = new Color();
      LANDMARKS.forEach((landmark, i) => {
        const at = galacticLonLat(landmark.l, landmark.b, landmark.pc);
        position.set(at, i * 3);
        this.placeAt.set(galacticToEcliptic(at), i * 3);
        color.set(KIND_COLOR[landmark.kind]);
        colors.set([color.r, color.g, color.b], i * 3);
        sizes[i] = landmark.kind === 'star' ? 8 : landmark.kind === 'satellite' ? 9 : 10;
        const [from, to] = landmarkWindow(landmark);
        windows[i * 2] = from;
        // Infinity does not survive a float attribute on every driver.
        windows[i * 2 + 1] = Number.isFinite(to) ? to : 1e12;
        specs.push({
          id: landmark.id,
          text: landmark.name,
          kind: 'galaxy-place',
          priority: 4 + landmark.rank / 100,
          interactive: true,
          title: `Select ${landmark.name}`,
          tint: KIND_COLOR[landmark.kind],
          group: 'places',
        });
      });
      const geometry = this.track(new BufferGeometry());
      geometry.setAttribute('position', new BufferAttribute(position, 3));
      geometry.setAttribute('aColor', new BufferAttribute(colors, 3));
      geometry.setAttribute('aSize', new BufferAttribute(sizes, 1));
      geometry.setAttribute('aWindow', new BufferAttribute(windows, 2));
      this.places = new Points(
        geometry,
        this.track(
          new ShaderMaterial({
            vertexShader: PLACE_VERTEX,
            fragmentShader: PLACE_FRAGMENT,
            uniforms: { uPixelRatio: { value: 1 }, uOpacity: { value: 0 }, uReach: { value: 1 } },
            ...additive,
          }),
        ),
      );
      this.add(this.places, 4);
    }

    // ── Spiral arms: a soft band, and the line it was fitted along ────────
    {
      const ribbon = { position: [] as number[], across: [] as number[], color: [] as number[], index: [] as number[] };
      const line = { position: [] as number[], along: [] as number[], solid: [] as number[], color: [] as number[] };
      const color = new Color();
      for (const arm of ARMS) {
        const path = armPath(arm, MILKY_WAY, 1);
        const n = path.beta.length;
        const pts = path.points;
        for (let k = 0; k < n; k++) pts[k * 3 + 2] = discHeight(pts.subarray(k * 3, k * 3 + 3));
        color.set(arm.color);
        const base = ribbon.position.length / 3;
        let along = 0;
        for (let k = 0; k < n; k++) {
          const a = Math.max(0, k - 1) * 3;
          const b = Math.min(n - 1, k + 1) * 3;
          const tx = pts[b] - pts[a];
          const ty = pts[b + 1] - pts[a + 1];
          const length = Math.hypot(tx, ty) || 1;
          const half = 2.1 * path.width[k];
          const nx = (-ty / length) * half;
          const ny = (tx / length) * half;
          // Fade the ends, and show a stretch nobody has measured more faintly.
          const ends = ease(clamp01(k / 14)) * ease(clamp01((n - 1 - k) / 26));
          const f = ends * arm.strength * (path.measured[k] ? 1 : 0.55);
          const o = k * 3;
          ribbon.position.push(pts[o] + nx, pts[o + 1] + ny, pts[o + 2], pts[o] - nx, pts[o + 1] - ny, pts[o + 2]);
          ribbon.across.push(1, -1);
          ribbon.color.push(color.r * f, color.g * f, color.b * f, color.r * f, color.g * f, color.b * f);
          if (k < n - 1) {
            const v = base + k * 2;
            ribbon.index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
            const step = Math.hypot(pts[o + 3] - pts[o], pts[o + 4] - pts[o + 1], pts[o + 5] - pts[o + 2]);
            const tip = ease(clamp01(k / 8)) * ease(clamp01((n - 1 - k) / 14));
            line.position.push(pts[o], pts[o + 1], pts[o + 2], pts[o + 3], pts[o + 4], pts[o + 5]);
            line.along.push(along, along + step);
            line.solid.push(path.measured[k], path.measured[k]);
            for (let c = 0; c < 2; c++) line.color.push(color.r * tip, color.g * tip, color.b * tip);
            along += step;
          }
        }

        // Somewhere to write the arm's name, every few degrees along it.
        if (arm.labels.length === 0) continue;
        const names = new Map<string, number[]>();
        const first = arm.nodes[0].beta;
        const last = arm.nodes[arm.nodes.length - 1].beta;
        for (let beta = first - 8; beta > last + 14; beta -= 4) {
          const label = arm.labels.reduce((best, next) =>
            Math.abs(next.beta - beta) < Math.abs(best.beta - beta) ? next : best,
          );
          const at = galacticToEcliptic(discPoint(armRadius(arm, beta)!, beta));
          if (!names.has(label.text)) names.set(label.text, []);
          names.get(label.text)!.push(...at, Number(armMeasured(arm, beta)));
        }
        for (const [text, candidates] of names) {
          this.armNames.push({
            slot: specs.length,
            candidates: Float32Array.from(candidates),
            chosen: -1,
            // The two small arms by the bar are named only in a view close enough to tell them from it.
            maxLy: arm.id.endsWith('3kpc') ? 38_000 : Infinity,
          });
          specs.push({
            id: `arm:${arm.id}:${text}`,
            text,
            kind: 'galaxy-arm',
            priority: 3 + (arm.major ? 0 : 0.2),
            interactive: false,
            tint: arm.color,
            centred: true,
          });
        }
      }
      const ribbonGeometry = this.track(new BufferGeometry());
      ribbonGeometry.setAttribute('position', new BufferAttribute(Float32Array.from(ribbon.position), 3));
      ribbonGeometry.setAttribute('aAcross', new BufferAttribute(Float32Array.from(ribbon.across), 1));
      ribbonGeometry.setAttribute('aColor', new BufferAttribute(Float32Array.from(ribbon.color), 3));
      ribbonGeometry.setIndex(new BufferAttribute(Uint32Array.from(ribbon.index), 1));
      this.ribbons = this.track(
        new ShaderMaterial({
          vertexShader: RIBBON_VERTEX,
          fragmentShader: RIBBON_FRAGMENT,
          uniforms: { uOpacity: { value: 0 } },
          ...additive,
        }),
      );
      const ribbonMesh = new Mesh(ribbonGeometry, this.ribbons);
      ribbonMesh.frustumCulled = false;
      ribbonMesh.renderOrder = 1;

      const lineGeometry = this.track(new BufferGeometry());
      lineGeometry.setAttribute('position', new BufferAttribute(Float32Array.from(line.position), 3));
      lineGeometry.setAttribute('aAlong', new BufferAttribute(Float32Array.from(line.along), 1));
      lineGeometry.setAttribute('aSolid', new BufferAttribute(Float32Array.from(line.solid), 1));
      lineGeometry.setAttribute('aColor', new BufferAttribute(Float32Array.from(line.color), 3));
      this.armLines = this.track(
        new ShaderMaterial({
          vertexShader: LINE_VERTEX,
          fragmentShader: LINE_FRAGMENT,
          uniforms: { uOpacity: { value: 0 }, uDash: { value: 400 }, uModel: { value: 1 } },
          ...additive,
        }),
      );
      const lines = new LineSegments(lineGeometry, this.armLines);
      lines.frustumCulled = false;
      lines.renderOrder = 3;
      this.armGroup.add(ribbonMesh, lines);
      this.group.add(this.armGroup);
    }

    // ── The Local Bubble, as the sphere it is not ─────────────────────────
    this.bubble = this.track(new LineBasicMaterial({ color: '#7fd4ff', opacity: 0, ...additive }));
    for (let plane = 0; plane < 3; plane++) {
      const line = new LineLoop(this.unitCircle, this.bubble);
      // Two upright hoops, each turned so neither is edge-on from the Sun–centre line.
      if (plane > 0) line.rotation.set(Math.PI / 2, 0, plane === 1 ? Math.PI / 4 : -Math.PI / 4, 'ZYX');
      line.scale.setScalar(LOCAL_BUBBLE_PC);
      line.frustumCulled = false;
      line.renderOrder = 3;
      this.bubbleGroup.add(line);
    }
    this.group.add(this.bubbleGroup);
    const guide = (id: string, text: string, galactic: Vec3, from: number, to: number, priority = 6) => {
      this.guides.push({ slot: specs.length, at: galacticToEcliptic(galactic), from, to });
      specs.push({ id, text, kind: 'galaxy-guide', priority, interactive: false });
    };
    guide('local-bubble', 'Local Bubble', [0, 0, LOCAL_BUBBLE_PC], 260, 5200);

    // ── The Radcliffe Wave: a curve through its clouds ────────────────────
    {
      const spine = RADCLIFFE_WAVE.map(([l, b, pc]) => galacticLonLat(l, b, pc));
      const curve = spline(spine, 18);
      const geometry = this.track(new BufferGeometry());
      geometry.setAttribute('position', new BufferAttribute(curve, 3));
      this.wave = new Line(geometry, this.track(new LineBasicMaterial({ color: '#ffb27a', opacity: 0, ...additive })));
      this.add(this.wave, 3);
      const mid = Math.floor(curve.length / 6) * 3 + 3 * 18;
      guide('radcliffe-wave', 'Radcliffe Wave', [curve[mid], curve[mid + 1], curve[mid + 2]], 1500, 26_000);
    }

    // ── The frame: the Sun's orbit, the line to the centre, the bar ───────
    {
      const n = 720;
      const points = new Float32Array((n + 1) * 3);
      const colors = new Float32Array((n + 1) * 3);
      for (let k = 0; k <= n; k++) {
        // From the Sun backward round the orbit: brightest just behind it, like a planet's trail.
        const behind = (k / n) * 360;
        points.set(discPoint(MILKY_WAY.r0Kpc, -behind), k * 3);
        const f = 0.16 + 0.84 * Math.exp(-behind / 70);
        colors.set([0.55 * f, 0.78 * f, 1.0 * f], k * 3);
      }
      const geometry = this.track(new BufferGeometry());
      geometry.setAttribute('position', new BufferAttribute(points, 3));
      geometry.setAttribute('color', new BufferAttribute(colors, 3));
      const orbit = new Line(geometry, this.frameMaterial({ vertexColors: true }));
      const centre = fromDisc(MILKY_WAY, 0, 0);
      const toCentre = this.track(new BufferGeometry());
      toCentre.setAttribute('position', new BufferAttribute(Float32Array.from([0, 0, 0, ...centre]), 3));
      const line = new Line(toCentre, this.frameMaterial({ color: '#9fc4ff' }));
      for (const object of [orbit, line]) {
        object.frustumCulled = false;
        object.renderOrder = 3;
        this.frameGroup.add(object);
      }
      this.group.add(this.frameGroup);
      const centreLy = Number((MILKY_WAY.r0Kpc * 1000 * PC_LY).toPrecision(3));
      guide(
        'to-centre',
        `${formatNumber(centreLy)} ly to the centre`,
        [centre[0] * 0.55, 0, centre[2] * 0.55],
        9000,
        90_000,
      );
      guide(
        'sun-orbit',
        `Sun’s orbit · ${GALACTIC_YEAR_MYR} million years a lap`,
        discPoint(MILKY_WAY.r0Kpc, -52),
        16_000,
        160_000,
      );
      guide('bar', 'Bar', discPoint(MILKY_WAY.barHalfLengthKpc * 0.62, MILKY_WAY.barAngleDeg), 9000, 120_000, 3.5);
      guide(
        'bar-far',
        'Bar',
        discPoint(MILKY_WAY.barHalfLengthKpc * 0.62, MILKY_WAY.barAngleDeg + 180),
        9000,
        120_000,
        3.6,
      );
    }

    // ── Satellite galaxies: a puff of stars each ──────────────────────────
    this.satellites = this.starMaterial();
    this.add(this.starPoints(satelliteStars(), this.satellites), 2);

    this.labels = new LabelLayer(host, specs, onPick);
    this.labels.enabled = false;

    const makeTag = (kind: string) => {
      const el = document.createElement('div');
      el.className = 'sh-tag';
      el.dataset.kind = kind;
      el.style.display = 'none';
      el.append(document.createElement('i'), document.createElement('span'));
      host.append(el);
      return el;
    };
    this.selectedTag = makeTag('selected');
    this.hoverTag = makeTag('hover');
    this.homeTag = makeTag('home');
  }

  /** Take the star field and the pictures once they have been worked out. */
  adopt(build: GalaxyBuild, steps = 56): void {
    if (this.built) return;
    this.built = true;
    this.volume = this.makeVolume(build.disc, build.near, steps);
    // Fewer stretches where the glow takes fewer steps: on a phone.
    const veil = steps > 40 ? 8 : 5;
    this.stars = this.starPoints(build.stars, this.discStarMaterial(this.volume, build.disc, veil));
    this.add(this.stars, 2);
    this.local = this.starPoints(build.local, this.discStarMaterial(this.volume, build.disc, veil));
    this.bubbleStars = this.starPoints(build.bubble, this.discStarMaterial(this.volume, build.disc, veil));
    this.add(this.local, 2);
    this.add(this.bubbleStars, 2);
  }

  /** Fade and size everything for a view. True while something is still fading in. */
  setView(view: GalaxyView): boolean {
    const { level, model, reachPc, pixelRatio, layers } = view;
    this.group.visible = level > 0.003;
    if (!this.group.visible) return false;
    const ly = reachPc * PC_LY;
    const arriving = this.built && this.arrival < 1;
    if (arriving) this.arrival = Math.min(1, this.arrival + view.dt / 0.85);
    const { names = 1, disc = 1 } = view;
    const shown = level * model * ease(this.arrival) * disc;
    /** 0 in a view of the Sun's surroundings, 1 in a view of the whole disc. */
    const wide = rise(ly, 6000, 60_000);
    const near = 1 - rise(ly, 9000, 30_000);
    const steep = this.steepness(view.camera);
    /** 0 in a view along the plane of the disc, where whatever is drawn in that plane is a line across the lane. */
    const open = ease(clamp01((steep - 0.03) / 0.09));

    // The picture carries a view of the whole disc, where a quarter of a million points would
    // run together into white; close in it is only a glow behind them, and the points carry the view.
    const crowd = rise(ly, 2500, 30_000);
    const sparkle = mix(1, 0.045, crowd);
    const pointSize = mix(1.25, 0.7, crowd);
    if (this.volume) {
      // From inside the disc every line of sight runs through it on a slant, which lights the whole
      // view evenly. Close in that haze is held down, or it would wash out the stars it stands behind.
      const haze = mix(0.55, 1, rise(ly, 1800, 7000));
      // Only for a view from outside the disc: closer in the camera is among the stars it would be exposing for.
      const exposure = mix(EDGE_ON.exposure, 1, ease(clamp01(steep / EDGE_ON.below)));
      this.volume.uniforms.uExposure.value = mix(1, exposure, rise(ly, 8000, 30_000));
      this.volume.uniforms.uOpacity.value = shown * rise(ly, 480, 3500) * haze * mix(0.3, 1, rise(ly, 4000, 40_000));
      this.volume.uniforms.uNear.value = near;
    }
    const illuminate = (points: StarPoints | null, brightness: number, size: number) => {
      if (!points) return;
      points.visible = shown * brightness > 0;
      const u = points.material.uniforms;
      u.uAlpha.value = shown * brightness;
      u.uSize.value = size;
      u.uPixelRatio.value = pixelRatio;
    };
    // Once the disc is a speck its points would all fall on the same few pixels, and burn them white.
    const afar = 1 - rise(ly, 350_000, 1_600_000);
    illuminate(this.stars, sparkle * rise(ly, 500, 3000) * afar, pointSize);
    illuminate(this.local, sparkle * near, pointSize);
    illuminate(this.bubbleStars, 1 - rise(ly, 360, 2400), mix(1.8, 0.75, rise(ly, 200, 1900)));
    this.satellites.uniforms.uAlpha.value = model * level * disc * rise(ly, 16_000, 60_000) * 0.8 * afar;
    this.satellites.uniforms.uSize.value = 1;
    this.satellites.uniforms.uPixelRatio.value = pixelRatio;

    const arms = layers.galaxyArms ? level * names * rise(ly, 600, 2400) * open : 0;
    this.armGroup.visible = arms > 0.004;
    // From inside an arm its band is a fog over everything, so it waits for a view that takes in its width.
    this.ribbons.uniforms.uOpacity.value = model * arms * rise(ly, 1800, 9000) * mix(0.1, 0.03, wide);
    this.armLines.uniforms.uOpacity.value = arms * 0.85;
    this.armLines.uniforms.uModel.value = model;
    // Dashes that stay a readable length on screen, in steps so they do not crawl while zooming.
    this.armLines.uniforms.uDash.value = Math.pow(2, Math.round(Math.log2(reachPc / 28)));

    const guides = layers.galaxyGuides ? level * model * names : 0;
    this.bubble.opacity = guides * rise(ly, 170, 420) * (1 - rise(ly, 3600, 9000)) * 0.5;
    this.bubbleGroup.visible = this.bubble.opacity > 0.01;
    const wave = guides * rise(ly, 800, 2000) * (1 - rise(ly, 26_000, 60_000));
    this.wave.visible = wave > 0.01;
    (this.wave.material as LineBasicMaterial).opacity = wave * 0.95;
    const frame = guides * rise(ly, 4500, 14_000) * open;
    this.frameGroup.visible = frame > 0.01;
    for (const material of this.frameMaterials) material.opacity = frame * 0.6;

    const places = this.places.material as ShaderMaterial;
    this.places.visible = layers.galaxyPlaces && names > 0.004;
    places.uniforms.uOpacity.value = level * names;
    places.uniforms.uReach.value = ly;
    places.uniforms.uPixelRatio.value = pixelRatio;
    return arriving;
  }

  /**
   * Name what is in view. Call once a frame, after `setView`. `reserved` is
   * screen space other labels already hold, as flat [left, top, right, bottom] boxes.
   */
  placeLabels(
    project: GalaxyProjector,
    width: number,
    height: number,
    view: GalaxyView,
    reserved: readonly number[] = [],
  ): void {
    const { level, layers } = view;
    const ly = view.reachPc * PC_LY;
    const out = this.scratch;
    const { names = 1 } = view;
    const live = level > 0.5 && names > 0.02;
    this.labels.enabled = live;
    const fade = (level * names).toFixed(2);
    if (this.host.style.getPropertyValue('--sh-galaxy') !== fade) this.host.style.setProperty('--sh-galaxy', fade);

    const inView = (x: number, y: number, marginX: number, marginY: number) =>
      x > marginX && x < width - marginX && y > marginY && y < height - marginY;

    // Landmarks.
    const at = this.placeAt;
    // Fewer names in a view of the whole disc, where the arms' own names need the room.
    const room = (width * height) / mix(42_000, 78_000, rise(ly, 14_000, 50_000));
    this.labels.cap('places', Math.round(Math.min(30, Math.max(8, room))));
    for (let i = 0; i < LANDMARKS.length; i++) {
      const [from, to] = landmarkWindow(LANDMARKS[i]);
      // The selected landmark stays, however far the view has moved from the one it belongs to.
      const shown = live && layers.galaxyPlaces && (i === this.selected || (ly >= from * 0.9 && ly <= to * 1.1));
      const ok = shown && project(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], out);
      this.placeScreen[i * 2] = ok ? out[0] : Number.NaN;
      this.placeScreen[i * 2 + 1] = out[1];
      const named =
        ok && layers.mapNames && i !== this.selected && i !== this.hovered && inView(out[0], out[1], -20, -10);
      this.labels.place(i, out[0], out[1], 5, named);
    }

    // Arm names: one each, at whichever place along the arm is nearest the middle of the view.
    const namesOn = live && layers.galaxyArms && layers.mapNames && ly > 1400;
    for (const name of this.armNames) {
      let best = -1;
      let bestScore = Infinity;
      let keptScore = Infinity;
      if (namesOn && ly <= name.maxLy) {
        const c = name.candidates;
        for (let k = 0; k < c.length / 4; k++) {
          if (!layers.galaxyModel && !c[k * 4 + 3]) continue;
          if (!project(c[k * 4], c[k * 4 + 1], c[k * 4 + 2], out) || !inView(out[0], out[1], 70, 34)) continue;
          const score = Math.hypot(out[0] - width / 2, (out[1] - height / 2) * 1.3);
          if (k === name.chosen) keptScore = score;
          if (score < bestScore) {
            bestScore = score;
            best = k;
          }
        }
        // Stay put unless somewhere clearly better has come into view, so names do not hop about.
        if (keptScore < bestScore * 1.5 + 40) best = name.chosen;
      }
      name.chosen = best;
      if (best >= 0)
        project(name.candidates[best * 4], name.candidates[best * 4 + 1], name.candidates[best * 4 + 2], out);
      this.labels.place(name.slot, out[0], out[1], 0, best >= 0);
    }

    for (const guide of this.guides) {
      const ok =
        live &&
        layers.galaxyModel && layers.galaxyGuides &&
        ly >= guide.from &&
        ly <= guide.to &&
        project(guide.at[0], guide.at[1], guide.at[2], out);
      this.labels.place(guide.slot, out[0] + 6, out[1], 0, ok && inView(out[0], out[1], 0, 12));
    }
    this.labels.commit(width, reserved);
    this.placeTag(this.selectedTag, this.selected);
    this.placeTag(this.hoverTag, this.hovered === this.selected ? -1 : this.hovered);
    const home = live && ly > 700 && project(0, 0, 0, out);
    this.homeTag.style.display = home ? '' : 'none';
    if (home) this.homeTag.style.transform = `translate(${out[0].toFixed(1)}px,${out[1].toFixed(1)}px)`;
  }

  /** The landmark drawn nearest a point of the view, within `radius` pixels. */
  landmarkAt(x: number, y: number, radius: number): string | null {
    let best = -1;
    let bestD = radius * radius;
    for (let i = 0; i < LANDMARKS.length; i++) {
      const dx = this.placeScreen[i * 2] - x;
      const dy = this.placeScreen[i * 2 + 1] - y;
      const d = dx * dx + dy * dy; // NaN for a landmark not shown, which never wins
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best >= 0 ? LANDMARKS[best].id : null;
  }

  select(id: string | null): void {
    const next = id ? LANDMARKS.findIndex((landmark) => landmark.id === id) : -1;
    if (next === this.selected) return;
    // Its dot is drawn in every view while it is selected, and goes back to its own views after.
    const windows = this.places.geometry.getAttribute('aWindow') as BufferAttribute;
    if (this.selected >= 0) {
      const [from, to] = landmarkWindow(LANDMARKS[this.selected]);
      windows.setXY(this.selected, from, Number.isFinite(to) ? to : 1e12);
    }
    if (next >= 0) windows.setXY(next, 0, 1e12);
    windows.needsUpdate = true;
    this.selected = next;
  }

  hover(id: string | null): boolean {
    const next = id ? LANDMARKS.findIndex((landmark) => landmark.id === id) : -1;
    if (next === this.hovered) return false;
    this.hovered = next;
    return true;
  }

  /** Where a landmark is: ecliptic parsecs from the Sun. */
  position(id: string): Vec3 | null {
    const i = LANDMARKS.findIndex((landmark) => landmark.id === id);
    return i < 0 ? null : [this.placeAt[i * 3], this.placeAt[i * 3 + 1], this.placeAt[i * 3 + 2]];
  }

  /** Nothing of the layer is named or drawn until the next view. */
  hide(): void {
    this.group.visible = false;
    if (this.labels.enabled) {
      this.labels.enabled = false;
      this.labels.commit(0);
    }
    this.placeScreen.fill(Number.NaN);
    this.selectedTag.style.display = this.hoverTag.style.display = this.homeTag.style.display = 'none';
  }

  dispose(): void {
    this.labels.dispose();
    this.selectedTag.remove();
    this.hoverTag.remove();
    this.homeTag.remove();
    this.host.style.removeProperty('--sh-galaxy');
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }

  private placeTag(el: HTMLElement, index: number): void {
    const x = index >= 0 ? this.placeScreen[index * 2] : Number.NaN;
    if (Number.isNaN(x)) {
      if (el.style.display !== 'none') el.style.display = 'none';
      return;
    }
    const landmark = LANDMARKS[index];
    if (el.dataset.place !== landmark.id) {
      el.dataset.place = landmark.id;
      el.lastElementChild!.textContent = `${landmark.name} · ${formatNumber(Number((landmark.pc * PC_LY).toPrecision(3)))} ly`;
    }
    el.style.display = '';
    el.style.transform = `translate(${x.toFixed(1)}px,${this.placeScreen[index * 2 + 1].toFixed(1)}px)`;
  }

  /** How steeply a camera looks down on the disc: 1 from straight above or below, 0 along its plane. */
  private steepness(camera: Camera): number {
    this.group.updateWorldMatrix(true, false);
    this.fromView.copy(this.group.matrixWorld).invert().premultiply(this.toDisc);
    return Math.abs(camera.getWorldDirection(this.ahead).transformDirection(this.fromView).z);
  }

  private track<T extends { dispose(): void }>(x: T): T {
    this.disposables.push(x);
    return x;
  }

  private add(object: Points | Line | Mesh, order: number): void {
    object.frustumCulled = false;
    object.renderOrder = order;
    this.group.add(object);
  }

  private frameMaterial(options: { color?: string; vertexColors?: boolean }): LineBasicMaterial {
    const material = this.track(new LineBasicMaterial({ ...options, opacity: 0, ...additive }));
    this.frameMaterials.push(material);
    return material;
  }

  private starMaterial(): ShaderMaterial {
    return this.track(
      new ShaderMaterial({
        vertexShader: STAR_VERTEX,
        fragmentShader: STAR_FRAGMENT,
        uniforms: { uPixelRatio: { value: 1 }, uSize: { value: 1 }, uAlpha: { value: 0 } },
        ...additive,
      }),
    );
  }

  /** For the stars of the disc and its halo, which the disc's dust can stand in front of. */
  private discStarMaterial(volume: ShaderMaterial, disc: DiscPicture, steps: number): ShaderMaterial {
    return this.track(
      new ShaderMaterial({
        vertexShader: DISC_STAR_VERTEX,
        fragmentShader: STAR_FRAGMENT,
        defines: { VEIL_STEPS: steps },
        uniforms: {
          uPixelRatio: { value: 1 },
          uSize: { value: 1 },
          uAlpha: { value: 0 },
          // The glow's own map and eye, so points and glow are hidden by the same dust.
          uMap: volume.uniforms.uMap,
          uEye: volume.uniforms.uEye,
          uDust: { value: disc.scale[3] },
          uExposure: volume.uniforms.uExposure,
          uTexel: { value: (2 * disc.halfKpc) / disc.size },
          uLayer: { value: new Vector3(disc.halfKpc, disc.halfKpc, VEIL_KPC) },
          uToDisc: { value: this.toDisc },
        },
        ...additive,
      }),
    );
  }

  private starPoints(cloud: StarCloud, material: ShaderMaterial): StarPoints {
    const geometry = this.track(new BufferGeometry());
    geometry.setAttribute('position', new BufferAttribute(cloud.positions, 3));
    geometry.setAttribute('aColor', new BufferAttribute(cloud.colors, 3));
    geometry.setAttribute('aSize', new BufferAttribute(cloud.sizes, 1));
    geometry.setDrawRange(0, cloud.count);
    return new Points(geometry, material);
  }

  private discMap(picture: DiscPicture): DataTexture {
    const texture = this.track(new DataTexture(picture.data, picture.size, picture.size, RGBAFormat, UnsignedByteType));
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    return texture;
  }

  /** A box round the disc. What is drawn on it is worked out along each line of sight through it. */
  private makeVolume(disc: DiscPicture, near: DiscPicture, steps: number): ShaderMaterial {
    const material = this.track(
      new ShaderMaterial({
        vertexShader: VOLUME_VERTEX,
        fragmentShader: VOLUME_FRAGMENT,
        defines: {
          STEPS: steps,
          BAR: vec3([
            Math.cos(MILKY_WAY.barAngleDeg * DEG),
            Math.sin(MILKY_WAY.barAngleDeg * DEG),
            MILKY_WAY.barHalfLengthKpc,
          ]),
        },
        uniforms: {
          uMap: { value: this.discMap(disc) },
          uNearMap: { value: this.discMap(near) },
          uScale: { value: new Vector4(...disc.scale) },
          uNearScale: { value: new Vector4(...near.scale) },
          uBox: { value: new Vector3(disc.halfKpc, disc.halfKpc, SLAB_KPC) },
          uNearBox: { value: new Vector3(near.centre[0], near.centre[1], near.halfKpc) },
          uTexel: { value: new Vector2((2 * disc.halfKpc) / disc.size, (2 * near.halfKpc) / near.size) },
          uNear: { value: 0 },
          uNearRadius: { value: LOCAL_KPC },
          uOpacity: { value: 0 },
          uExposure: { value: 1 },
          uPixel: { value: 0.001 },
          uEye: { value: new Vector3() },
        },
        // The far faces, so the box is still drawn with the camera inside it.
        side: BackSide,
        ...additive,
      }),
    );
    const mesh = new Mesh(this.track(new BoxGeometry(2 * disc.halfKpc, 2 * disc.halfKpc, 2 * SLAB_KPC)), material);
    // The box is in the disc's own kiloparsecs; this puts it among the parsecs measured from the Sun.
    mesh.matrixAutoUpdate = false;
    mesh.matrix.copy(fromDiscKpc());
    const inverse = new Matrix4();
    const size = new Vector2();
    mesh.onBeforeRender = (renderer, _scene, camera) => {
      inverse.copy(mesh.matrixWorld).invert();
      (material.uniforms.uEye.value as Vector3).setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse);
      // The angle one pixel of the drawing takes up, from the camera's own projection.
      material.uniforms.uPixel.value =
        2 / (camera.projectionMatrix.elements[5] * renderer.getDrawingBufferSize(size).y);
    };
    this.add(mesh, 0);
    return material;
  }
}

/** A smooth curve through points (Catmull–Rom), `steps` samples to each stretch. */
function spline(points: Vec3[], steps: number): Float32Array {
  const out: number[] = [];
  const at = (k: number) => points[Math.min(points.length - 1, Math.max(0, k))];
  for (let k = 0; k < points.length - 1; k++) {
    const [p0, p1, p2, p3] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      for (let c = 0; c < 3; c++) {
        out.push(
          0.5 *
            (2 * p1[c] +
              (p2[c] - p0[c]) * t +
              (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t * t +
              (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t * t * t),
        );
      }
    }
  }
  out.push(...points[points.length - 1]);
  return Float32Array.from(out);
}

/**
 * Stand-in stars for the satellite galaxies: each a ball with the size that
 * holds half its light, the Large Magellanic Cloud flattened and given its
 * bar, the Sagittarius dwarf drawn out along its orbit. Shapes are sketches.
 */
function satelliteStars(): StarCloud {
  const rand = mulberry32(88_172_645);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(TAU * rand());
  const positions: number[] = [];
  const colors: number[] = [];
  const sizes: number[] = [];
  for (const galaxy of LANDMARKS) {
    if (galaxy.kind !== 'satellite' || !galaxy.sizePc) continue;
    const centre = galacticLonLat(galaxy.l, galaxy.b, galaxy.pc);
    const sight = centre.map((c) => c / galaxy.pc);
    // A Plummer sphere holds half its light, as seen on the sky, inside its scale radius.
    const scale = galaxy.sizePc / 2;
    const count =
      galaxy.id === 'lmc' ? 9000 : galaxy.id === 'smc' ? 3200 : galaxy.id === 'sagittarius-dwarf' ? 2600 : 260;
    // Two directions across the line of sight, for the Large Cloud's disc and bar.
    const across = normalise([sight[1], -sight[0], 0]);
    const normal = normalise([sight[0] + 0.7 * across[0], sight[1] + 0.7 * across[1], sight[2] + 0.7 * across[2]]);
    const bar = normalise(cross(normal, across));
    for (let n = 0; n < count; n++) {
      // Stop at the radius that holds 97% of it, or a few stars would land absurdly far out.
      const r = scale / Math.sqrt(Math.pow(0.97 * rand(), -2 / 3) - 1);
      const cosT = 2 * rand() - 1;
      const sinT = Math.sqrt(1 - cosT * cosT);
      const phi = TAU * rand();
      let p: Vec3 = [r * sinT * Math.cos(phi), r * sinT * Math.sin(phi), r * cosT];
      let young = rand() < 0.08;
      if (galaxy.id === 'lmc') {
        young = rand() < 0.3;
        if (rand() < 0.22) {
          const along = gauss() * scale * 0.5;
          p = [0, 1, 2].map((c) => bar[c] * along + gauss() * scale * 0.11) as Vec3;
          young = false;
        }
        const out = p[0] * normal[0] + p[1] * normal[1] + p[2] * normal[2];
        p = p.map((c, k) => c - 0.8 * out * normal[k]) as Vec3;
      } else if (galaxy.id === 'smc') {
        young = rand() < 0.4;
        const out = p[0] * sight[0] + p[1] * sight[1] + p[2] * sight[2];
        // The Small Cloud is several times deeper along the line of sight than it is wide.
        p = p.map((c, k) => c + 1.4 * out * sight[k]) as Vec3;
      } else if (galaxy.id === 'sagittarius-dwarf') {
        // Its orbit carries it almost straight over the Galaxy's poles.
        const axis = normalise([0.08, 0.2, 1]);
        const out = p[0] * axis[0] + p[1] * axis[1] + p[2] * axis[2];
        p = p.map((c, k) => c + 2.2 * out * axis[k]) as Vec3;
      }
      positions.push(centre[0] + p[0], centre[1] + p[1], centre[2] + p[2]);
      const bright = 0.2 + 0.6 * rand() ** 3;
      if (young && rand() < 0.06) colors.push(1 * bright, 0.34 * bright, 0.5 * bright);
      else if (young) colors.push(0.6 * bright, 0.76 * bright, 1 * bright);
      else colors.push(1 * bright, 0.88 * bright, 0.72 * bright);
      sizes.push(1.1 + 1.3 * rand() ** 2);
    }
  }
  return {
    count: sizes.length,
    positions: Float32Array.from(positions),
    colors: Float32Array.from(colors),
    sizes: Float32Array.from(sizes),
  };
}

function normalise(v: number[]): Vec3 {
  const length = Math.hypot(v[0], v[1], v[2]) || 1;
  return [v[0] / length, v[1] / length, v[2] / length];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
