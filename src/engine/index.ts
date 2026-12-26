/**
 * The 3D engine. Framework-free: it is handed DOM elements and a StarSystem,
 * runs its own frame loop, and reports back through two callbacks.
 *
 * Loaded with a dynamic import (see components/SystemViewer.tsx), so three.js
 * is never part of the initial bundle and never evaluated on the server.
 *
 * Rendering strategy, since the scene spans eleven orders of magnitude:
 * - Everything lives in "display space" (see lib/astro/scale.ts), computed in
 *   float64 by SystemLayout.
 * - The whole scene is re-centred on the camera target and scaled so the
 *   camera always sits one unit from it. Matrices are composed in float64 on
 *   the CPU, so what reaches the GPU as float32 is small near the camera.
 * - A logarithmic depth buffer covers what is left.
 */
import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  Group,
  Line,
  LineBasicMaterial,
  LineDashedMaterial,
  LineLoop,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  RingGeometry,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TextureLoader,
  Vector3,
  WebGLRenderer,
} from 'three';

import { MILKY_WAY } from '../data/galaxy-arms';
import { landmarkById } from '../data/galaxy-landmarks';
import { universePlaceById } from '../data/universe-places';
import {
  AU_KM,
  DAYS_PER_YEAR,
  DEG,
  J2000,
  LIGHT_SECOND_AU,
  LY_AU,
  PC_AU,
  PC_LY,
  SECONDS_PER_DAY,
  SUN_MASS_KG,
  TAU,
} from '../lib/astro/constants';
import { formatDistance, formatLightRange, formatLightTime, formatNumber } from '../lib/astro/format';
import { MPC_LY } from '../lib/astro/cosmology';
import { GALACTIC_AXES, fromDisc, galacticToEcliptic } from '../lib/astro/galaxy';
import type { Vec3 } from '../lib/astro/kepler';
import { lightRingName, lightRings, lightScaleStep } from '../lib/astro/light-time';
import { SystemLayout } from '../lib/astro/layout';
import { displayDistance, localScale, niceBelow, trueDistance } from '../lib/astro/scale';
import type { StarField, StarSystem } from '../lib/astro/types';
import { OrbitInput } from './camera';
import { createCurrentSheet } from './current-sheet';
import { FlightLayer, type FlightControls, type FlightSnapshot } from './flight';
import { ExplorerRings } from './explorer-rings';
import {
  type GalaxyPreset, UNIVERSE_VIEW_LY, WIDE_VIEWS, galaxyBlend, universeBlend, zoomProgress, type ZoomBounds,
} from './explorer-scale';
import { GalaxyLayer } from './galaxy';
import { SUPERGALACTIC_POLE, UNIVERSE_MPC, UniverseLayer, universePosition } from './universe';
import type { GalaxyBuild } from './galaxy-build';
import { LabelLayer, type LabelSpec } from './labels';
import type { Layers } from './layers';
import { regionParticles } from './regions';
import { StarFieldLayer } from './starfield';
import { createSky } from './sky';
import { planetMap } from '../lib/astro/planet-map';
import { surfaceMaps, prepareMap, shapeSurface } from './planet-atlas';
import { makeCloudTexture, makeCorona, makeGlowTexture, makeRingTexture, makeSurfaceTexture } from './textures';

export type DistanceMode = 'linear' | 'log';
export type SizeMode = 'true' | 'enlarged';

export type { Layers } from './layers';

/** A camera pose that one system's view can hand to the next. */
export interface CameraView {
  azimuth: number;
  polar: number;
  /** True distance from the camera target to the edge of the view, AU. */
  reachAu: number;
}

export type { GalaxyPreset };

export interface EngineSnapshot extends ZoomBounds {
  jd: number;
  /** On-screen scale near the focus, or null when no single scale applies (a wide logarithmic view). */
  scaleBar: { px: number; au: number } | null;
  /** True distance from the camera target to the edge of the view, AU, as near as the scale allows. */
  viewAu: number;
  /** 0 while the view is inside the system, rising to 1 once it is out among the neighbouring stars. */
  neighbourhood: number;
  mapActive: boolean;
  /** True once the view is out beyond the catalogued stars, in the Galaxy at large. */
  galaxyActive: boolean;
  /** True once it is out among the other galaxies. */
  universeActive: boolean;
  /** True while the view is centred on a place in the Galaxy or beyond rather than on the system. */
  anchored: boolean;
  /** Model wind age at the heliopause. Null when older wind data are missing. */
  windDays: number | null;
  parentAu?: Record<string, number>;
}

export interface EngineOptions {
  /** Receives pointer and keyboard input; contains the canvas and the label host. */
  viewport: HTMLElement;
  canvas: HTMLCanvasElement;
  labels: HTMLElement;
  system: StarSystem;
  jd: number;
  playing: boolean;
  /** Simulated seconds per real second. */
  rate: number;
  distance: DistanceMode;
  size: SizeMode;
  layers: Layers;
  focusId?: string;
  /** True radius the first view should take in, AU. Defaults to the planets. */
  frameAu?: number;
  /** The neighbouring stars, if they are already known. Otherwise hand them over with `setStarField`. */
  stars?: StarField | null;
  /** Start from this pose and zoom in from it, as when arriving from a neighbouring system. */
  arrive?: CameraView;
  onSnapshot(snapshot: EngineSnapshot): void;
  onSystems(): void;
  onCloseZoom?(bodyId: string): void;
  /** The user picked a body in the scene. */
  onPick(id: string): void;
  /** A body was picked as the one to measure to: with Shift held, or while {@link Engine.setAiming} is on. */
  onAim?(id: string): void;
  /** The user picked a neighbouring star, or clicked away from one. */
  onPickStar(id: string | null): void;
  /** Let the view pull back past the catalogued stars to the Galaxy (see galaxy.ts). */
  galaxy?: boolean;
  /** The user picked a landmark of the Galaxy, or clicked away from one. */
  onPickLandmark?(id: string | null): void;
}

/** Optional Sol traffic overlay. Its forward-only clock stops at the last
 * solved event, keeping ships, orbital positions and HUD on the same date. */
export interface TrafficLayer {
  advance(seconds: number): number | null;
  pick(x: number, y: number): boolean;
  draw(width: number, height: number, project: (km: number[]) => [number, number] | null, visible: boolean): void;
}

/** A drawing over the system map that leaves the clock alone. Any number can
 * share the view, beside one traffic layer; each is told the date it draws. */
export interface MapOverlay {
  /** Claims a click at viewport coordinates. */
  pick?(x: number, y: number): boolean;
  /** `project` maps heliocentric km to the viewport, or null off screen. Called every
   * frame drawn, with `visible` false when the map is not showing (in flight, or among the stars). */
  draw(width: number, height: number, project: (km: number[]) => [number, number] | null, visible: boolean, jd: number): void;
}

export interface Engine {
  setTraffic(layer: TrafficLayer | null): void;
  /** Adds an overlay; the function returned removes it. */
  addOverlay(overlay: MapOverlay): () => void;
  launch(id: string, report: (snapshot: FlightSnapshot) => void): FlightControls;
  setPlaying(playing: boolean): void;
  setRate(rate: number): void;
  setJd(jd: number): void;
  zoom(factor: number): void;
  /** Scrub the current view without moving its focus. */
  seekRadius(au: number): void;
  /** Keep names and scales clear of a control drawn over the view; an empty list gives the room back. */
  reserve(control: 'zoom' | 'caption', rects: DOMRect[]): void;
  resetView(): void;
  setFocus(id: string, reachAu?: number): void;
  setScale(distance: DistanceMode, size: SizeMode): void;
  setLayers(layers: Layers): void;
  /** Draw the line from the body in focus to another, with the distance between them; null takes it away. */
  setAim(id: string | null): void;
  /** While on, the next body picked is reported to `onAim` and the focus stays where it is. */
  setAiming(on: boolean): void;
  /** Centre on the primary and zoom so a true radius of `au` fills the view. */
  frameExtent(au: number, padding?: number): void;
  /** Upgrade the bundled nearby stars when the catalog arrives. */
  setStarField(field: StarField): void;
  /** Mark a neighbouring star as selected, or none. */
  selectStar(id: string | null): void;
  /**
   * Glide the camera over to a neighbouring star. Resolves with the view it
   * ends in, to hand to that system's own engine, or with null if interrupted.
   */
  travelTo(id: string): Promise<CameraView | null>;
  /** Pull back to one of the wide views of the Galaxy, or of what lies beyond it. */
  showGalaxy(view: GalaxyPreset): void;
  /** One slow, unbroken zoom: out to the edge of the observable universe, or all the way home again. */
  voyage(home: boolean): void;
  /** Mark a landmark of the Galaxy or a place beyond it as selected, or none. */
  selectLandmark(id: string | null): void;
  /** Glide the view over to one of them. */
  goToLandmark(id: string): void;
  dispose(): void;
}

/** How each wide view is turned: from the bearing that looks along the line to the Galactic Centre, and down from north. */
const UNIVERSE_BEARINGS = {
  group: [2.95, 1],
  virgo: [0.6, 0.95],
  laniakea: [0.5, 0.8],
  web: [0.4, 0.86],
  edge: [0.7, 1.08],
} as const;
const WIDE_BEARINGS: Record<GalaxyPreset, readonly [turn: number, polar: number]> = {
  bubble: [0, 0.95], arm: [0, 0.8], galaxy: [0, 0.74], ...UNIVERSE_BEARINGS,
};

const FOV = 45;
const HALF_FOV_TAN = Math.tan((FOV / 2) * DEG);

/** The part of a segment inside a rectangle, as the two fractions along it where it enters and leaves; null if none. */
function clipSegment(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  left: number,
  top: number,
  right: number,
  bottom: number,
): [number, number] | null {
  let t0 = 0;
  let t1 = 1;
  const edges = [
    [ax - bx, ax - left],
    [bx - ax, right - ax],
    [ay - by, ay - top],
    [by - ay, bottom - ay],
  ];
  for (const [p, q] of edges) {
    if (p === 0) {
      if (q < 0) return null;
    } else if (p < 0) t0 = Math.max(t0, q / p);
    else t1 = Math.min(t1, q / p);
  }
  return t0 < t1 ? [t0, t1] : null;
}
const ORBIT_SEGMENTS = 256;
const ECCENTRIC_SEGMENTS = 512;
const MOON_SEGMENTS = 128;
const BLEND_SECONDS = 0.9;
const FLY_SECONDS = 1.5;
const TRAVEL_SECONDS = 1.6;

const ease = (t: number) => t * t * (3 - 2 * t);
/** Gentler at both ends than `ease`: for moves that cross orders of magnitude. */
const glide = (t: number) => t * t * t * (t * (6 * t - 15) + 10);
const smoothstep = (lo: number, hi: number, x: number) => ease(Math.min(1, Math.max(0, (x - lo) / (hi - lo))));

const KIND_PRIORITY: Record<string, number> = {
  star: 1,
  planet: 2,
  'dwarf-planet': 3,
  moon: 4,
  comet: 5,
  region: 6,
};

interface BodyVisual {
  mesh: Mesh;
  /** Rotates the sphere's pole onto the spin axis. */
  tilt: Quaternion;
  spin: number;
  spinRate: number;
  textured: boolean;
  maps?: ReturnType<typeof surfaceMaps>;
  orbit: Line | null;
  orbitSegments: number;
  orbitBaseOpacity: number;
  /** Layout version the orbit polyline was last built for. */
  orbitVersion: number;
  /** On-screen radius in CSS pixels, from the last frame. */
  px: number;
  x: number;
  y: number;
}

interface RegionVisual {
  index: number;
  points: Points | null;
  /** True positions, AU. */
  source: Float32Array | null;
  /** Degrees per day of slow collective rotation, for belts. */
  drift: number;
  rings: { line: LineLoop; au: number }[];
  labelAu: number;
  /** Opacity of the particles when the region fills the view. */
  opacity: number;
}

export function createEngine(options: EngineOptions): Engine {
  const { viewport, canvas, system } = options;
  const disposables: { dispose(): void }[] = [];
  const track = <T extends { dispose(): void }>(x: T): T => {
    disposables.push(x);
    return x;
  };

  // ── Renderer, camera, scene graph ───────────────────────────────────────
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    logarithmicDepthBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 1);

  const scene = new Scene();
  const camera = new PerspectiveCamera(FOV, 1, 0.01, 1000);
  /** Scaled and re-centred every frame: camera target at the origin, camera one unit away. */
  const space = new Group();
  /** System frame (z north) to three's y-up. */
  const frame = new Group();
  frame.rotation.x = -Math.PI / 2;
  space.add(frame);
  scene.add(space);
  scene.add(new AmbientLight(0xd9e6ff, 0.65));

  // ── State ───────────────────────────────────────────────────────────────
  const layout = new SystemLayout(system);
  const blend = { distance: options.distance === 'log' ? 1 : 0, size: options.size === 'enlarged' ? 1 : 0 };
  const blendRaw = { ...blend };
  const blendTarget = { ...blend };
  let jd = options.jd;
  let traffic: TrafficLayer | null = null;
  const overlays: MapOverlay[] = [];
  let playing = options.playing;
  let rate = options.rate;
  let layers = { ...options.layers };
  let focus = Math.max(0, layout.indexOf(options.focusId ?? ''));
  layout.update(jd, blend);

  let width = 1;
  let height = 1;
  let awake = true;
  let layoutDirty = true;
  let layoutVersion = 0;
  let remapDirty = true;
  const wake = () => {
    awake = true;
  };
  const input = new OrbitInput(viewport, wake, () => {
    if (!flight && !anchor.at) options.onCloseZoom?.(layout.nodes[focus].body.id);
  });
  let flight: FlightLayer | null = null;
  let parked: FlightLayer | null = null;
  let reportFlight: ((snapshot: FlightSnapshot) => void) | null = null;

  // ── Neighbouring stars (see starfield.ts) ───────────────────────────────
  let stars: StarFieldLayer | null = null;
  let starLabelBase = 0;
  let shellLabelBase = 0;
  /** Fades the field in when it arrives after the first frame. */
  let starOpacity = 0;
  /** The stars need re-placing: the distance scale moved, or they have only just arrived. */
  let starsDirty = false;
  /** How far the stars are pushed out beyond their place on the distance scale (see the frame loop). */
  let starLift = 1;
  /** 0 inside the system, 1 out among its neighbours. */
  let neighbourhood = 0;
  let mapActive = false;
  let selectedStar = -1;
  let hoverStar = -1;
  /** Where each star was on screen in the last frame: x, y in CSS pixels, NaN when behind the camera. */
  let starScreen = new Float32Array(0);
  const viewProjection = new Matrix4();
  let labelFade = '';

  // ── The Galaxy beyond them (see galaxy.ts) ──────────────────────────────
  let galaxy: GalaxyLayer | null = null;
  let galaxyWorker: Worker | null = null;
  /** 0 among the catalogued stars, 1 once the view is well beyond them. */
  let galaxyLevel = 0;
  let model = Number(layers.galaxyModel);
  const centrePc = galacticToEcliptic(fromDisc(MILKY_WAY, 0, 0));
  const centreOffset = [0, 0, 0];
  let galaxyActive = false;
  /** How far the catalogued stars have given way to the model of the disc. */
  let catalogueFade = 0;
  /** Display units to a parsec, out beyond the system. */
  let galaxyUnits = 1;
  /** Where the Sun is drawn. */
  const sunAt = [0, 0, 0];
  let selectedPlace: string | null = null;
  /** The orbit camera's pole swings from the ecliptic's north to the Galaxy's on the way out. */
  const galacticPole = new Quaternion();
  const poleNow = new Quaternion();
  let galaxyAzimuth = 0;

  // ── And what lies beyond it (see universe.ts) ───────────────────────────
  let universe: UniverseLayer | null = null;
  let universeActive = false;
  /** 1 while the view is centred on somewhere outside the Galaxy, easing back once it lets go. */
  let abroad = 0;
  const supergalacticPole = new Quaternion();
  const superNorth = galacticToEcliptic(SUPERGALACTIC_POLE);
  {
    const toThree = ([x, y, z]: number[]) => new Vector3(x, z, -y);
    galacticPole.setFromUnitVectors(new Vector3(0, 1, 0), toThree(GALACTIC_AXES[2]));
    supergalacticPole.setFromUnitVectors(new Vector3(0, 1, 0), toThree(superNorth));
    // The bearing that looks from behind the Sun toward the Galactic Centre.
    const back = toThree(GALACTIC_AXES[0]).negate().applyQuaternion(galacticPole.clone().invert());
    galaxyAzimuth = Math.atan2(back.z, back.x);
  }
  /** Holds the camera target on a place in the Galaxy instead of on the system. */
  const anchor = {
    /** Ecliptic parsecs from the Sun, or null while the target is the system. */
    at: null as Vec3 | null,
    from: [0, 0, 0],
    t: 1,
    seconds: 1.6,
    distanceFrom: 1,
    distanceTo: 1,
    arrived: true,
    /** The closest view allowed while it holds, AU. */
    minReachAu: 0,
    /** Whether that place is outside the Galaxy. */
    outside: false,
  };

  /** A timed zoom, for jumps too large to ease through in a blink. */
  const dolly = { t: 1, from: 0, to: 0, seconds: 1, generation: 0, aim: null as (() => number) | null };
  // Preset turns run with the dolly. A manual rotation releases the bearing.
  let bearing: { azimuth: number; polar: number; turn: number; incline: number; generation: number } | null = null;
  /** Carries the camera target from this system to a neighbouring star. */
  const travel = {
    star: -1,
    t: 1,
    from: [0, 0, 0],
    done: null as ((view: CameraView | null) => void) | null,
  };

  /** Offset from the focus body to the camera target while flying between bodies. */
  const fly = {
    t: 1,
    offset: [0, 0, 0],
    logFrom: 0,
    logTo: 0,
    aim: null as (() => number) | null,
    bump: 0,
    zoomGeneration: 0,
    /** Coming back from far away: the offset shrinks with the view, so the way home stays on screen. */
    far: false,
    farDistance: 1,
  };
  /** How much of the fly offset is still to go. */
  const settleNow = () => (1 - ease(fly.t)) * (fly.far ? Math.min(1, input.distance / fly.farDistance) : 1);
  /** What the camera holds on to while the scale animates. */
  let keepDistance: { kind: 'reach' | 'local'; value: number } | null = null;
  let keepSize: { kind: 'radius' | 'moons'; value: number } | null = null;
  let keepGeneration = 0;

  // ── Bodies ──────────────────────────────────────────────────────────────
  const sphere = track(new SphereGeometry(1, 64, 32));
  const isSol = system.id === 'sol';
  const glowTexture = track(isSol ? makeCorona() : makeGlowTexture(0.08));
  const dotTexture = track(makeGlowTexture(0.35));
  const sky = track(createSky(dotTexture, renderer.getPixelRatio()));
  scene.add(sky.group);
  const up = new Vector3(0, 1, 0);
  const primaryColor = new Color(layout.nodes[0]?.body.color ?? '#ffffff');

  const light = new PointLight(primaryColor.clone().lerp(new Color(0xffffff), 0.6), 4.2, 0, 0);
  frame.add(light);

  const glow = new Sprite(
    track(
      new SpriteMaterial({
        map: glowTexture,
        color: isSol ? 0xffffff : primaryColor,
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    ),
  );
  frame.add(glow);

  const visuals: BodyVisual[] = layout.nodes.map((node) => {
    const { body } = node;
    const isStar = body.kind === 'star';
    const material = track(
      isStar
        ? new MeshBasicMaterial({ color: body.color })
        : new MeshStandardMaterial({ color: body.color, roughness: 1, metalness: 0 }),
    );
    if (isSol && body.id === 'earth') {
      // Blue atmospheric limb, strongest on grazing rays.
      material.onBeforeCompile = (shader) => {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          float limb = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
          outgoingLight += vec3(0.10, 0.38, 0.87) * pow(limb, 3.2);
          #include <opaque_fragment>
        `,
        );
      };
    }
    const surface = isSol && body.id === 'ceres' ? track(new SphereGeometry(1, 64, 32)) : sphere;
    if (surface !== sphere) shapeSurface(body, surface);
    const mesh = new Mesh(surface, material);
    frame.add(mesh);

    if (body.rings) {
      const inner = body.rings.innerKm / body.radiusKm;
      const outer = body.rings.outerKm / body.radiusKm;
      const geometry = track(new RingGeometry(inner, outer, 128, 1));
      // Map u across the ring's width, and lay it in the equatorial plane.
      const p = geometry.getAttribute('position');
      const uv = geometry.getAttribute('uv');
      for (let k = 0; k < p.count; k++) {
        uv.setXY(k, (Math.hypot(p.getX(k), p.getY(k)) - inner) / (outer - inner), 0.5);
      }
      geometry.rotateX(-Math.PI / 2);
      const ring = new Mesh(
        geometry,
        track(
          new MeshBasicMaterial({
            map: track(
              isSol && body.id === 'saturn'
                ? prepareMap(new TextureLoader().load('/worlds/saturn-ring.png', wake))
                : makeRingTexture(body.color2 ?? body.color),
            ),
            transparent: true,
            side: DoubleSide,
            depthWrite: false,
          }),
        ),
      );
      mesh.add(ring);
    }

    let orbit: Line | null = null;
    let orbitSegments = 0;
    let orbitBaseOpacity = 0;
    if (body.orbit && node.parent >= 0) {
      orbitSegments = node.depth >= 2 ? MOON_SEGMENTS : body.orbit.e > 0.3 ? ECCENTRIC_SEGMENTS : ORBIT_SEGMENTS;
      const geometry = track(new BufferGeometry());
      geometry.setAttribute('position', new BufferAttribute(new Float32Array((orbitSegments + 1) * 3), 3));
      // Brightest just behind the body, fading ahead of it: a trail that shows direction.
      const tint = new Color(body.color).lerp(new Color(0x9ab4de), 0.65);
      const colors = new Float32Array((orbitSegments + 1) * 3);
      for (let k = 0; k <= orbitSegments; k++) {
        const t = k / orbitSegments;
        const f = 0.38 + 0.62 * t * t;
        colors[k * 3] = tint.r * f;
        colors[k * 3 + 1] = tint.g * f;
        colors[k * 3 + 2] = tint.b * f;
      }
      geometry.setAttribute('color', new BufferAttribute(colors, 3));
      orbitBaseOpacity = body.kind === 'planet' ? 0.5 : body.kind === 'moon' ? 0.55 : 0.42;
      orbit = new Line(
        geometry,
        track(
          new LineBasicMaterial({
            vertexColors: true,
            transparent: true,
            opacity: orbitBaseOpacity,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
        ),
      );
      orbit.frustumCulled = false;
      frame.add(orbit);
    }

    const hours = body.rotationHours;
    return {
      mesh,
      tilt: new Quaternion().setFromUnitVectors(up, new Vector3(...node.axis)),
      spin: 0,
      // The axis is already the angular-momentum axis, so spin is always positive around it.
      spinRate: hours ? TAU / (Math.abs(hours) / 24) : 0,
      textured: isStar && !isSol,
      orbit,
      orbitSegments,
      orbitBaseOpacity,
      orbitVersion: -1,
      px: 0,
      x: 0,
      y: 0,
    };
  });

  // ── Regions: belts, clouds, boundaries ──────────────────────────────────
  const circle = track(new BufferGeometry());
  {
    const n = 256;
    const pts = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) {
      pts[k * 3] = Math.cos((k / n) * TAU);
      pts[k * 3 + 1] = Math.sin((k / n) * TAU);
    }
    circle.setAttribute('position', new BufferAttribute(pts, 3));
  }
  // The same circle closed on itself and measured round by angle, for rings drawn in dots.
  const DOT_SEGMENTS = 256;
  const dotted = track(new BufferGeometry());
  {
    const pts = new Float32Array((DOT_SEGMENTS + 1) * 3);
    const along = new Float32Array(DOT_SEGMENTS + 1);
    for (let k = 0; k <= DOT_SEGMENTS; k++) {
      along[k] = (k / DOT_SEGMENTS) * TAU;
      pts[k * 3] = Math.cos(along[k]);
      pts[k * 3 + 1] = Math.sin(along[k]);
    }
    dotted.setAttribute('position', new BufferAttribute(pts, 3));
    dotted.setAttribute('lineDistance', new BufferAttribute(along, 1));
  }
  const dots = (color: string, dash = 0.36) =>
    track(
      new LineDashedMaterial({
        color,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        dashSize: dash,
        gapSize: 1 - dash,
      }),
    );
  /** Space the dots of a line `px` long on screen `every` pixels apart, in steps so they do not crawl as it grows. */
  const spaceDots = (material: LineDashedMaterial, px: number, measured: number, every = 7) => {
    material.scale = Math.pow(2, Math.round(Math.log2(Math.max(8, px / every)))) / measured;
  };
  const regionGroup = new Group();
  frame.add(regionGroup);
  let sheet: ReturnType<typeof createCurrentSheet> | undefined;
  const starMass = (layout.nodes[0]?.body.massKg ?? SUN_MASS_KG) / SUN_MASS_KG;

  const makeRing = (au: number, color: string, opacity: number, plane: 0 | 1 | 2, parent: Group) => {
    const line = new LineLoop(
      circle,
      track(
        new LineBasicMaterial({
          color,
          transparent: true,
          opacity,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    if (plane === 1) line.rotation.x = Math.PI / 2;
    if (plane === 2) line.rotation.y = Math.PI / 2;
    line.frustumCulled = false;
    parent.add(line);
    return { line, au };
  };

  const regionVisuals: RegionVisual[] = system.regions.map((region, index) => {
    let points: Points | null = null;
    let source: Float32Array | null = null;
    if (region.particles > 0) {
      source = regionParticles(region, 0x5eed + index * 7919);
      const geometry = track(new BufferGeometry());
      geometry.setAttribute('position', new BufferAttribute(new Float32Array(source.length), 3));
      points = new Points(
        geometry,
        track(
          new PointsMaterial({
            color: region.color,
            size: region.kind === 'shell' ? 2.2 : 1.8,
            sizeAttenuation: false,
            map: dotTexture,
            transparent: true,
            opacity: region.kind === 'shell' ? 0.5 : 0.7,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
        ),
      );
      points.frustumCulled = false;
      regionGroup.add(points);
    }
    const rings: RegionVisual['rings'] = [];
    const edges = region.kind === 'boundary' ? [region.outerAu] : [region.innerAu, region.outerAu];
    for (const au of edges) {
      rings.push(makeRing(au, region.color, region.kind === 'belt' ? 0.08 : 0.19, 0, regionGroup));
      if (region.kind !== 'belt') {
        rings.push(makeRing(au, region.color, 0.16, 1, regionGroup));
        rings.push(makeRing(au, region.color, 0.16, 2, regionGroup));
      }
    }
    const mid = (region.innerAu + region.outerAu) / 2;
    return {
      index,
      points,
      source,
      // Belts turn slowly at the Keplerian rate of their middle; clouds do not.
      drift: region.kind === 'belt' ? (0.9856076686 * Math.sqrt(starMass)) / Math.pow(mid, 1.5) : 0,
      rings,
      labelAu: region.outerAu,
      opacity: region.kind === 'shell' ? 0.5 : 0.7,
    };
  });

  // Dotted light-time rings around the primary, alongside the body-specific
  // measurement rings. The Explorer ruler takes over on the interstellar map.
  const lightGroup = new Group();
  frame.add(lightGroup);
  const primaryRings = lightRings(Math.max(layout.extentAu, LY_AU))
    .filter((au) => au >= layout.nodes[0].body.radiusKm / AU_KM)
    .map((au) => {
      const line = new Line(dotted, dots('#8fe6ff', 0.42));
      line.frustumCulled = false;
      lightGroup.add(line);
      return { au, line };
    });

  // The same steps round whichever body is in focus. A ring within its moons is a circle at their
  // scale; a wider one is traced through the map of the system (see SystemLayout.surroundings).
  const aroundGroup = new Group();
  frame.add(aroundGroup);
  const aroundRings = lightRings(LY_AU)
    .filter((au) => au >= LIGHT_SECOND_AU)
    .map((au) => {
      const material = dots('#ffd9a0', 0.42);
      const geometry = track(new BufferGeometry());
      geometry.setAttribute('position', new BufferAttribute(new Float32Array((DOT_SEGMENTS + 1) * 3), 3));
      geometry.setAttribute('lineDistance', dotted.getAttribute('lineDistance'));
      const lines = { circle: new Line(dotted, material), curve: new Line(geometry, material) };
      for (const line of [lines.circle, lines.curve]) {
        line.frustumCulled = false;
        line.visible = false;
        aroundGroup.add(line);
      }
      return { au, material, ...lines };
    });

  // ── Labels ──────────────────────────────────────────────────────────────
  const specs: LabelSpec[] = [
    ...layout.nodes.map((node) => ({
      id: node.body.id,
      text: node.body.name,
      kind: node.body.kind,
      priority: KIND_PRIORITY[node.body.kind] ?? 5,
      interactive: true,
    })),
    ...system.regions.map((region) => ({
      id: region.id,
      text:
        region.kind === 'boundary'
          ? `${region.name} · ${formatNumber(region.outerAu)} AU`
          : `${region.name} · ${formatNumber(region.innerAu)}–${formatNumber(region.outerAu)} AU`,
      lightText: region.name + ' · ' + (region.kind === 'boundary'
        ? formatLightTime(region.outerAu) : formatLightRange(region.innerAu, region.outerAu)),
      kind: 'region',
      priority: KIND_PRIORITY.region,
      interactive: false,
    })),
    ...primaryRings.map((ring) => ({
      id: `grid-${ring.au}`,
      text: lightRingName(ring.au),
      kind: 'light-ring',
      priority: KIND_PRIORITY.region + 1,
      interactive: false,
    })),
    ...aroundRings.map((ring) => ({
      id: `around-${ring.au}`,
      text: lightRingName(ring.au),
      kind: 'body-ring',
      priority: KIND_PRIORITY.region,
      interactive: false,
    })),
  ];
  const regionLabelBase = layout.count;
  const controlBoxes: Record<'zoom' | 'caption', number[]> = { zoom: [], caption: [] };
  const primaryRingLabelBase = regionLabelBase + system.regions.length;
  const aroundLabelBase = primaryRingLabelBase + primaryRings.length;
  /** The body the focus is measured to, or -1; and whether the next pick chooses it. */
  let aim = -1;
  let aiming = false;
  /** Take a picked body as the focus, or as the one to measure to. */
  const pickBody = (id: string, measure: boolean) => {
    if (aiming || measure) {
      if (layout.indexOf(id) !== focus) options.onAim?.(id);
      return;
    }
    api.setFocus(id);
    options.onPick(id);
  };
  const labelLayer = new LabelLayer(options.labels, specs, (id, event) => {
    if (flight) return;
    if (id.startsWith('star:')) return pickStar(id.slice(5));
    pickBody(id, !!event?.shiftKey);
  });
  const rings = options.galaxy ? track(new ExplorerRings(circle, GALACTIC_AXES[2], labelLayer, superNorth)) : null;
  if (rings) frame.add(rings.group);
  labelLayer.setFocus(focus);
  labelLayer.setLightTime(layers.lightTime);

  /** A ring and a name that follow one star: the selected one, and the one under the pointer. */
  const makeTag = (kind: string) => {
    const el = document.createElement('div');
    el.className = 'sh-tag';
    el.dataset.kind = kind;
    el.style.display = 'none';
    el.append(document.createElement('i'), document.createElement('span'));
    options.labels.append(el);
    return el;
  };
  const selectedTag = makeTag('selected');
  const hoverTag = makeTag('hover');

  // The line from the body in focus to the one it is measured to, a ring on that one, and the distance halfway.
  const aimLine = new Line(track(new BufferGeometry()), dots('#ffe2b0', 0.55));
  aimLine.geometry.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
  aimLine.geometry.setAttribute('lineDistance', new BufferAttribute(new Float32Array([0, 1]), 1));
  aimLine.frustumCulled = false;
  aimLine.visible = false;
  frame.add(aimLine);
  const aimTag = makeTag('aim');
  const aimNote = makeTag('aim-note');
  let aimNoteAt = -Infinity;
  /** Half the size of the note's box, pixels, so it can stand clear of the line. */
  const aimNoteHalf = [150, 12];
  const placeTag = (el: HTMLElement, star: number) => {
    const x = star >= 0 ? starScreen[star * 2] : Number.NaN;
    if (!stars || !mapActive || Number.isNaN(x)) {
      if (el.style.display !== 'none') el.style.display = 'none';
      return;
    }
    if (el.dataset.star !== stars.ids[star]) {
      el.dataset.star = stars.ids[star];
      el.lastElementChild!.textContent = `${stars.names[star]} · ${formatDistance(stars.distAu[star], layers.lightTime)}`;
    }
    el.style.display = '';
    el.style.transform = `translate(${x.toFixed(1)}px,${starScreen[star * 2 + 1].toFixed(1)}px)`;
  };

  const pickStar = (id: string | null) => {
    selectedStar = id && stars ? stars.ids.indexOf(id) : -1;
    wake();
    options.onPickStar(selectedStar >= 0 ? id : null);
  };

  const pickPlace = (id: string | null) => {
    markPlace(id);
    options.onPickLandmark?.(id);
  };
  const markPlace = (id: string | null) => {
    selectedPlace = id;
    galaxy?.select(id);
    universe?.select(id);
    wake();
  };
  /** The landmark of the Galaxy, or the place beyond it, drawn nearest a point on screen; or null. */
  const placeAt = (clientX: number, clientY: number, radius: number): string | null => {
    if (flight || !galaxyActive) return null;
    const rect = viewport.getBoundingClientRect();
    const [x, y] = [clientX - rect.left, clientY - rect.top];
    return (universeActive ? universe?.placeNear(x, y, radius) : galaxy?.landmarkAt(x, y, radius)) ?? null;
  };
  /** Ecliptic parsecs from the Sun to either kind of place. */
  const placePosition = (id: string): Vec3 | null => universePosition(id) ?? galaxy?.position(id) ?? null;
  /** Shows which place the pointer is on; true if that changed anything. */
  const hoverPlace = (id: string | null) => {
    const inside = galaxy?.hover(universeActive ? null : id);
    return universe?.hover(universeActive ? id : null) || inside;
  };

  const cataloguePickable = () => mapActive && catalogueFade <= 0.6;
  /** The star drawn nearest a point on screen, within `radius` pixels, or -1. */
  const starAt = (clientX: number, clientY: number, radius: number): number => {
    if (flight || !stars || !cataloguePickable()) return -1;
    const rect = viewport.getBoundingClientRect();
    const px = clientX - rect.left;
    const py = clientY - rect.top;
    let best = -1;
    let bestD = radius * radius;
    for (let i = 0; i < stars.count; i++) {
      const dx = starScreen[i * 2] - px;
      const dy = starScreen[i * 2 + 1] - py;
      const d = dx * dx + dy * dy; // NaN for a star off screen, which never wins
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  };
  const setHover = (next: number) => {
    if (next === hoverStar) return;
    hoverStar = next;
    viewport.style.cursor = next >= 0 ? 'pointer' : aiming ? 'crosshair' : '';
    wake();
  };
  const pointing = new AbortController();
  viewport.addEventListener(
    'pointermove',
    (e) => {
      const free = e.pointerType === 'mouse' && !input.pressed && e.target === canvas;
      const place = free ? placeAt(e.clientX, e.clientY, 12) : null;
      if (hoverPlace(place)) wake();
      setHover(free && !place ? starAt(e.clientX, e.clientY, 11) : -1);
      viewport.style.cursor = place || hoverStar >= 0 ? 'pointer' : aiming ? 'crosshair' : '';
    },
    { signal: pointing.signal },
  );
  viewport.addEventListener(
    'pointerleave',
    () => {
      if (hoverPlace(null)) wake();
      setHover(-1);
    },
    { signal: pointing.signal },
  );
  // A drag never gets here: the camera swallows the click that ends one.
  viewport.addEventListener(
    'click',
    (e) => {
      if (flight || e.target !== canvas) return;
      const rect = viewport.getBoundingClientRect();
      const [px, py] = [e.clientX - rect.left, e.clientY - rect.top];
      if (overlays.some((overlay) => overlay.pick?.(px, py)) || traffic?.pick(px, py)) {
        wake();
        return;
      }
      let nearest = Infinity;
      let index = -1;
      for (let i = 0; i < visuals.length; i++) {
        const body = visuals[i];
        if (!body.mesh.visible) continue;
        const d = Math.hypot(body.x - (e.clientX - rect.left), body.y - (e.clientY - rect.top));
        if (d < Math.max(9, body.px) && d < nearest) {
          nearest = d;
          index = i;
        }
      }
      if (index >= 0) {
        pickBody(layout.nodes[index].body.id, e.shiftKey);
        return;
      }
      const reach = (e as PointerEvent).pointerType === 'touch' ? 24 : 14;
      const place = placeAt(e.clientX, e.clientY, reach);
      if (place) return pickPlace(place);
      if (selectedPlace) pickPlace(null);
      if (!stars) return;
      const hit = starAt(e.clientX, e.clientY, reach);
      if (hit >= 0) pickStar(stars.ids[hit]);
      else if (selectedStar >= 0) pickStar(null);
    },
    { signal: pointing.signal },
  );

  // ── Helpers ─────────────────────────────────────────────────────────────
  /** True distance from the primary that sets the local scale around a body. */
  const anchorDistance = (index: number): number => {
    let node = layout.nodes[index];
    while (node.depth > 1) node = layout.nodes[node.parent];
    return node.depth === 0 ? 0 : layout.trueDistanceOf(node.index);
  };

  const focusDistance = (index: number): number => {
    const node = layout.nodes[index];
    if (node.depth === 0) return 2.4 * layout.display(layout.planetExtentAu);
    const moons = layout.moonSystemRadius(index);
    return Math.max(moons * 2.8, layout.radius[index] * 4.5);
  };

  const remapRegions = () => {
    const d0 = layout.d0;
    for (const visual of regionVisuals) {
      if (visual.points && visual.source) {
        const attr = visual.points.geometry.getAttribute('position') as BufferAttribute;
        const out = attr.array as Float32Array;
        const src = visual.source;
        for (let k = 0; k < src.length; k += 3) {
          const d = Math.hypot(src[k], src[k + 1], src[k + 2]);
          const f = displayDistance(d, d0, blend.distance) / d;
          out[k] = src[k] * f;
          out[k + 1] = src[k + 1] * f;
          out[k + 2] = src[k + 2] * f;
        }
        attr.needsUpdate = true;
      }
      for (const ring of visual.rings) ring.line.scale.setScalar(layout.display(ring.au));
    }
    for (const ring of primaryRings) ring.line.scale.setScalar(layout.display(ring.au));
    starsDirty = true;
  };

  const screenFit = (w: number, h: number) => Math.min(1, w / h);
  const resize = () => {
    const w = Math.max(1, viewport.clientWidth);
    const h = Math.max(1, viewport.clientHeight);
    if (w === width && h === height) return;
    if (!flight && width > 1 && height > 1) {
      const ratio = screenFit(width, height) / screenFit(w, h);
      input.setDistance(input.distance * ratio);
      if (dolly.t < 1) dolly.from += Math.log(ratio);
    }
    width = w;
    height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    wake();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(viewport);
  resize();

  /**
   * Camera distance that takes in everything out to a true radius, with room
   * for the drawn size of whatever orbits near that edge (an enlarged hot
   * Jupiter is a fair fraction of its own orbit).
   */
  const frameDistance = (au: number): number => {
    let pad = 0;
    for (const node of layout.nodes) {
      const orbit = node.body.orbit;
      if (node.depth !== 1 || !orbit || orbit.a * (1 + orbit.e) > au) continue;
      pad = Math.max(pad, layout.radius[node.index]);
    }
    const overview = isSol && au === options.frameAu && width < 600 && layout.blend.distance === 1;
    const radius = overview ? layout.display(layout.planetExtentAu) * 1.09 : layout.display(au);
    return (2.4 * (radius + pad)) / screenFit(width, height);
  };

  // Compress the enormous empty stretches within the system. Outside its
  // last region, extend the radial map linearly so nearby stars retain their
  // relative distances instead of collapsing onto one thin shell.
  const systemEdge = () => {
    if (!stars) return Infinity;
    const extent = Math.max(layout.extentAu, stars.shells.focus.outerAu);
    return Math.min(stars.nearestAu * 0.55, Math.max(extent * 1.15, stars.nearestAu * 0.03));
  };
  const displayReach = (au: number) => displayDistance(au, layout.d0, layout.blend.distance, systemEdge());
  // Around a planet, use the same local scale as its moons until the
  // circles reach the primary. Beyond it they join the system's radial map.
  const focusScale = (df: number) => localScale(df, layout.d0, layout.blend.distance);
  const focusRadius = (au: number, df: number) => au < df ? au * focusScale(df) : displayReach(au);
  const viewReach = (D: number): number => {
    const halfView = D * HALF_FOV_TAN * screenFit(width, height);
    if (layout.blend.distance === 0) return halfView;
    const df = anchorDistance(focus);
    if (options.galaxy && !flight) {
      return halfView < layout.display(df)
        ? halfView / focusScale(df)
        : trueDistance(halfView, layout.d0, layout.blend.distance, systemEdge());
    }
    return Math.max(
      0,
      trueDistance(layout.display(df) + halfView, layout.d0, layout.blend.distance, systemEdge()) - df,
    );
  };
  const distanceForReach = (au: number) => displayReach(au) / (HALF_FOV_TAN * screenFit(width, height));

  /**
   * Zoom to a camera distance over a moment. The distance is asked for again
   * while the distance scale is animating, since it is measured in the scale's
   * own units: a view of the nearest stars is a different distance in each.
   */
  const dollyTo = (aim: () => number, delaySeconds = 0, maxSeconds = 3.2, pace = 0.32) => {
    bearing = null;
    dolly.aim = aim;
    dolly.from = Math.log(input.distance);
    dolly.to = Math.log(aim());
    const span = Math.abs(dolly.to - dolly.from);
    dolly.seconds = options.galaxy
      ? Math.min(maxSeconds, 0.55 + span * pace)
      : Math.min(maxSeconds, Math.max(0.45, 0.27 * span));
    dolly.t = -delaySeconds / dolly.seconds;
    dolly.generation = input.zoomGeneration;
    wake();
  };

  const turnWithZoom = (azimuth: number, polar: number) => {
    const delta = azimuth - input.azimuth;
    bearing = {
      azimuth: input.azimuth, polar: input.polar, generation: input.rotationGeneration,
      turn: Math.atan2(Math.sin(delta), Math.cos(delta)), incline: polar - input.polar,
    };
  };

  /** Hand the camera target back to the body in focus, gliding from wherever it is now. */
  const glideBack = () => {
    const f = focus * 3;
    fly.offset = target.map((value, i) => value - layout.pos[f + i] - centreOffset[i]);
    fly.aim = null;
    fly.logFrom = fly.logTo = Math.log(input.distance);
    fly.bump = 0;
    fly.t = 0;
    fly.far = true;
    fly.farDistance = input.distance;
    fly.zoomGeneration = input.zoomGeneration;
    wake();
  };

  /** Let go of a star or a place in the Galaxy the camera was carried to, and glide back to the body in focus. */
  const cancelTravel = () => {
    if (anchor.at) {
      anchor.at = null;
      glideBack();
    }
    if (travel.star < 0) return;
    travel.star = -1;
    travel.done?.(null);
    travel.done = null;
    glideBack();
  };

  /**
   * Carry the camera target to a place in the Galaxy (ecliptic parsecs from
   * the Sun) and zoom until a true radius of `reachAu` around it fills the view.
   */
  const anchorTo = (at: Vec3, reachAu: number, minReachAu: number, outside = false) => {
    cancelTravel();
    anchor.outside = outside;
    // The anchor has the target from here on; a glide back that had only just begun is dropped.
    fly.t = 1;
    anchor.at = at;
    anchor.from = [target[0], target[1], target[2]];
    anchor.arrived = false;
    anchor.minReachAu = minReachAu;
    anchor.distanceFrom = input.distance;
    anchor.distanceTo = distanceForReach(reachAu);
    dollyTo(() => distanceForReach(reachAu), 0, outside ? 7 : 5.4);
    // Between two places seen at the same size there is no zoom to set the time, but still a long way to go.
    if (outside) dolly.seconds = Math.max(2.4, dolly.seconds);
    anchor.seconds = dolly.seconds;
    anchor.t = 0;
  };

  /** Make the Galaxy's layer, and start working out its stars. */
  const openGalaxy = () => {
    if (galaxy || !options.galaxy) return;
    const layer = track(new GalaxyLayer(options.labels, pickPlace));
    galaxy = layer;
    layer.select(selectedPlace);
    frame.add(layer.group);
    try {
      // A million evaluations of the disc model: a second or two, off the main thread.
      const worker = new Worker(new URL('./galaxy.worker.ts', import.meta.url), { type: 'module' });
      galaxyWorker = worker;
      const done = () => {
        worker.terminate();
        if (galaxyWorker === worker) galaxyWorker = null;
      };
      // A phone gets half the stars, and fewer steps through the disc for each pixel.
      const small = Math.min(width, height) < 600;
      worker.onmessage = ({ data }: MessageEvent<GalaxyBuild>) => {
        done();
        if (galaxy !== layer) return;
        layer.adopt(data, small ? 32 : 56);
        wake();
      };
      worker.onerror = done;
      worker.postMessage({ detail: small ? 0.5 : 1 });
    } catch {
      // Without workers the arms, rings and landmarks still draw.
    }
  };

  const openUniverse = () => {
    if (universe || !options.galaxy) return;
    universe = track(new UniverseLayer(options.labels, pickPlace, wake));
    universe.select(selectedPlace);
    frame.add(universe.group);
  };

  const adoptStarField = (field: StarField, immediate: boolean) => {
    if (field.ids.length === 0) return;
    if (stars) {
      labelLayer.truncate(starLabelBase);
      stars.group.removeFromParent();
      stars.shells.mesh.removeFromParent();
      disposables.splice(disposables.indexOf(stars), 1);
      stars.dispose();
      setHover(-1);
      selectedStar = -1;
    }
    const layer = track(new StarFieldLayer(field));
    stars = layer;
    frame.add(layer.group, layer.shells.mesh);
    starScreen = new Float32Array(layer.count * 2).fill(Number.NaN);
    starLabelBase = labelLayer.add(
      layer.labels.map((label) => ({
        id: `star:${layer.ids[label.star]}`,
        text: label.text,
        kind: label.kind,
        priority: label.priority,
        interactive: true,
        title: `Select ${label.text}`,
        badge: label.badge,
        group: 'stars',
      })),
    );
    if (!isSol) {
      const { cloudReference, outerAu, windReference, windAu } = layer.shells.focus;
      const edge = (name: string, au: number, reference: boolean) => {
        const prefix = name + (reference ? ' · Solar reference · ' : ' · Estimate · ');
        return { text: prefix + formatNumber(Number(au.toPrecision(2))) + ' AU', lightText: prefix + formatLightTime(au, 2) };
      };
      shellLabelBase = labelLayer.add([
        { id: 'wind', ...edge('Astrosphere', windAu, windReference), kind: 'wind', priority: 6, interactive: false },
        { id: 'cloud', ...edge('Oort cloud', outerAu, cloudReference), kind: 'cloud', priority: 6, interactive: false },
      ]);
    }
    starOpacity = immediate ? 1 : 0;
    starsDirty = true;
    wake();
  };

  const home = options.frameAu ? frameDistance(options.frameAu) : focusDistance(focus);
  const resetAngles = () => input.setAngles(isSol ? 0.86 : -0.9, width < 600 ? 0.64 : isSol ? 0.98 : 1.05);
  resetAngles();
  if (options.stars) adoptStarField(options.stars, true);
  if (options.arrive) {
    // Arriving from a neighbour: open on the view that system's engine ended with, then come in.
    input.setAngles(options.arrive.azimuth, options.arrive.polar);
    input.setDistance(distanceForReach(options.arrive.reachAu));
    dollyTo(() => home, 0.2);
  } else {
    input.setDistance(home);
  }

  // ── Frame loop ──────────────────────────────────────────────────────────
  const target = [0, 0, 0];
  const cameraSys = [0, 0, 0];
  const v = new Vector3();
  const screenAt = [0, 0];
  const q = new Quaternion();
  let last = performance.now();
  let lastSnapshot = 0;
  let raf = 0;

  const stepBlend = (key: 'distance' | 'size', dt: number): boolean => {
    if (blendRaw[key] === blendTarget[key]) return false;
    const dir = Math.sign(blendTarget[key] - blendRaw[key]);
    blendRaw[key] = Math.min(1, Math.max(0, blendRaw[key] + (dir * dt) / BLEND_SECONDS));
    blend[key] = ease(blendRaw[key]);
    return true;
  };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;

    // Once even the lunar system has shrunk to a few pixels, continue
    // outward on the map. The suspended flight retains its own clock.
    if (flight && flight.camera !== 'map' && input.distance > 0.075 && stars) options.onSystems();
    if (flight) {
      const sim = flight.simulation;
      const clock = flight.fleet.clock;
      if (!clock.paused) {
        const previous = sim.reference.id;
        clock.advance(dt);
        const focusChanged = previous !== sim.reference.id || sim !== flight.simulation;
        if (focusChanged) {
          focus = layout.indexOf(flight.simulation.reference.id);
          // In chase view only the coordinate origin changes on capture.
          // Keep the pilot's zoom and orientation through the handoff.
          if (flight.camera !== 'chase' || sim !== flight.simulation) flight.setCamera(flight.camera);
        }
        if (clock.paused || focusChanged) {
          lastSnapshot = -Infinity;
          awake = true;
        }
        layoutDirty = true;
      }
      if (flight.camera === 'map') {
        // Paint motion on the display clock. Reactive HUD updates are slower,
        // except when a command, pause, or leg boundary needs an immediate report.
        const preview = flight.guidance.previewPlaying;
        if (preview) flight.guidance.advancePreview(dt);
        if (reportFlight && (awake || !clock.paused || preview)) {
          const status = flight.snapshot();
          if (!flight.mapFrame || awake || now - lastSnapshot >= 80 || (preview && !status.previewPlaying)) {
            lastSnapshot = now;
            reportFlight(status);
          } else flight.mapFrame(status);
          awake = false;
        }
        return;
      }
    } else if (traffic) {
      const next = traffic.advance(dt);
      if (next !== null) {
        jd = next;
        layoutDirty = true;
      }
    } else if (playing && rate !== 0) {
      jd += (dt * rate) / SECONDS_PER_DAY;
      layoutDirty = true;
    }
    const blendingDistance = !flight && stepBlend('distance', dt);
    const blendingSize = !flight && stepBlend('size', dt);
    if (blendingDistance || blendingSize) layoutDirty = true;
    if (blendingDistance) remapDirty = true;
    const focusing = fly.t < 1;
    if (focusing) {
      fly.t = Math.min(1, fly.t + dt / FLY_SECONDS);
      awake = true;
    }
    // A timed zoom that ends before the scale has settled keeps hold of the view until it has.
    const dollying = dolly.t < 1 || (dolly.aim !== null && blendingDistance);
    if (dolly.t < 1) {
      dolly.t = Math.min(1, dolly.t + dt / dolly.seconds);
      awake = true;
    }
    if (travel.star >= 0 && travel.t < 1) {
      travel.t = Math.min(1, travel.t + dt / TRAVEL_SECONDS);
      awake = true;
    }
    if (anchor.at && anchor.t < 1) {
      anchor.t = Math.min(1, anchor.t + dt / anchor.seconds);
      awake = true;
    }
    if (stars && starOpacity < 1) {
      starOpacity = Math.min(1, starOpacity + dt / 0.9);
      awake = true;
    }
    const modelTarget = Number(layers.galaxyModel);
    if (model !== modelTarget) {
      model += Math.sign(modelTarget - model) * Math.min(Math.abs(modelTarget - model), dt / 0.48);
      awake = true;
    }
    input.zoomFrequency = options.galaxy && !flight ? 18 : 0;
    const wasZooming = input.distance !== input.requestedDistance;
    const moving = input.update(dt);
    if (!(awake || layoutDirty || moving || wasZooming)) return;
    awake = false;

    // 1. Where everything is.
    if (layoutDirty) {
      if (flight) layout.update(flight.simulation.jd, { distance: 0, size: 0 });
      else layout.update(jd, blend);
      layoutVersion++;
    }
    if (remapDirty) {
      remapRegions();
      remapDirty = false;
    }

    // 2. Camera distance: hold the framing steady while scale animates or the camera flies.
    const userZoomed = input.zoomGeneration !== keepGeneration;
    if ((blendingDistance || blendingSize) && !userZoomed) {
      if (blendingDistance && keepDistance) {
        const df = anchorDistance(focus);
        input.setDistance(
          keepDistance.kind === 'reach'
            ? (options.galaxy ? focusRadius(keepDistance.value, df) : displayReach(df + keepDistance.value) - layout.display(df))
              / (HALF_FOV_TAN * screenFit(width, height))
            : keepDistance.value * localScale(df, layout.d0, blend.distance),
        );
      }
      if (blendingSize && keepSize) {
        const unit = keepSize.kind === 'moons' ? layout.moonSystemRadius(focus) : layout.radius[focus];
        input.setDistance(keepSize.value * unit);
      }
    }
    if (focusing && !dollying && input.zoomGeneration === fly.zoomGeneration) {
      // A layer change or resize can move the endpoint while in transit.
      if (fly.aim) fly.logTo = Math.log(fly.aim());
      const e = ease(fly.t);
      input.setDistance(Math.exp(fly.logFrom + (fly.logTo - fly.logFrom) * e + fly.bump * Math.sin(Math.PI * e)));
    }
    if (dollying) {
      // A wheel or pinch takes over from a timed zoom at once.
      if (input.zoomGeneration === dolly.generation && dolly.aim) {
        dolly.to = Math.log(dolly.aim());
        const t = options.galaxy ? zoomProgress(dolly.t) : glide(Math.max(0, dolly.t));
        input.setDistance(Math.exp(dolly.from + (dolly.to - dolly.from) * t));
        if (bearing && input.rotationGeneration === bearing.generation) {
          input.setAngles(bearing.azimuth + bearing.turn * t, bearing.polar + bearing.incline * t);
        }
      } else {
        dolly.t = 1;
        dolly.aim = null;
      }
    }
    if (dolly.t >= 1 && !blendingDistance) dolly.aim = null;
    input.minDistance = layout.radius[focus] * (flight?.camera === 'chase' ? 0.04 : 1.25);
    // Centred on a place in the Galaxy there is no system underneath to zoom into.
    if (anchor.at) input.minDistance = distanceForReach(anchor.minReachAu);
    input.maxDistance = Math.max(
      layout.display(layout.extentAu) * 4,
      stars ? distanceForReach(options.galaxy ? UNIVERSE_VIEW_LY * LY_AU : stars.extentAu * 1.2) : 0,
    );
    if (flight) input.maxDistance = 150;
    input.update(0);
    const routeFit = Math.min(1, screenFit(width, height));
    const D = flight ? flight.frameDistance(routeFit) : input.distance;
    const k = 1 / D;

    // How far out the view is: inside the system, or among its neighbours.
    const reachAu = viewReach(D);
    const reachLog = Math.log(Math.max(reachAu, 1e-12));
    if (flight) {
      neighbourhood = 0;
    } else if (stars) {
      // A framed outer region (particularly Sol's Oort cloud) is still
      // part of the system, even when it is a large fraction of a light year.
      const edge = systemEdge();
      neighbourhood = smoothstep(Math.log(edge), Math.log(stars.nearestAu), reachLog);
      // Between a compact system and its nearest neighbour lie orders of magnitude of nothing. Cross them faster.
      const from = Math.log(layout.extentAu * 3);
      const to = Math.log(stars.nearestAu * 0.02);
      input.zoomSpeed =
        to > from ? 1 + 1.8 * smoothstep(from, from + 1.2, reachLog) * (1 - smoothstep(to - 1.2, to, reachLog)) : 1;

      // A single wheel notch would cross several compressed orbits in the
      // outer system. Ease back to full speed as stellar distances turn linear.
      if (options.galaxy) {
        const compressed = smoothstep(0, 3, reachLog - Math.log(layout.d0)) * (1 - neighbourhood);
        input.zoomSpeed *= 1 - 0.56 * compressed * blend.distance;
      }

      // At close range keep neighbouring stars far enough away to read as sky.
      const lift = 1 + 8 * blend.distance * (1 - smoothstep(0, 0.6, neighbourhood)) ** 2;
      if (starsDirty || Math.abs(lift - starLift) > 1e-4) {
        starLift = lift;
        starsDirty = false;
        stars.remap((au) => displayReach(au) * lift);
      }
    }

    // Keep the map and its controls in sync without flickering around one zoom threshold.
    mapActive = neighbourhood > 0.6 || (mapActive && neighbourhood >= 0.35);

    // Warm up the worker while the catalogue still fills the screen. The
    // illustrated points then arrive behind the stars as their names fade.
    const blendGalaxy = !flight && stars && options.galaxy ? galaxyBlend(reachAu / LY_AU) : null;
    const tilt = blendGalaxy?.tilt ?? 0;
    const wide = blendGalaxy?.wide ?? 0;
    galaxyLevel = blendGalaxy?.level ?? 0;
    catalogueFade = blendGalaxy?.catalogueFade ?? 0;
    if (blendGalaxy && (reachAu >= 8 * LY_AU || anchor.at)) openGalaxy();
    // From one of them straight to the next, the view stays out there.
    const outside = !!anchor.at && anchor.outside && !flight;
    if (outside) abroad = Math.max(abroad, ease(anchor.t));
    else if (abroad > 0) {
      abroad = Math.max(0, abroad - dt / 0.9);
      awake = true;
    }
    const beyond = blendGalaxy ? universeBlend(reachAu / LY_AU) : null;
    const turn = beyond?.turn ?? 0;
    if (beyond) {
      beyond.level = Math.max(beyond.level, abroad);
      beyond.names = Math.max(beyond.names, abroad);
      beyond.disc = Math.max(beyond.disc, abroad);
      // Fetched while the Galaxy still fills the view, so the others are there as it shrinks.
      if (reachAu >= 90_000 * LY_AU || outside) openUniverse();
    }
    const names = beyond?.names ?? 0;
    universeActive = names > 0.6 || (universeActive && names >= 0.35);
    if (anchor.at && !flight) galaxyLevel = Math.max(galaxyLevel, ease(anchor.t));
    galaxyActive = wide > 0.6 || (galaxyActive && wide >= 0.35) || (!!anchor.at && galaxyLevel > 0.5);
    galaxyUnits = (displayReach(1e9) / 1e9) * PC_AU;
    for (let c = 0; c < 3; c++) sunAt[c] = stars && stars.solIndex >= 0 ? stars.pos[stars.solIndex * 3 + c] : 0;

    // 3. Re-centre and scale the scene around the camera target.
    const f3 = focus * 3;
    const settle = flight ? 1 - ease(fly.t) : settleNow();
    for (let c = 0; c < 3; c++) {
      centreOffset[c] = (blendGalaxy?.centre ?? 0) * (sunAt[c] + centrePc[c] * galaxyUnits - layout.pos[f3 + c]);
      target[c] = layout.pos[f3 + c] + centreOffset[c] + fly.offset[c] * settle;
    }
    if (travel.star >= 0 && stars) {
      const e = glide(travel.t);
      const s = travel.star * 3;
      for (let c = 0; c < 3; c++) target[c] = travel.from[c] + (stars.pos[s + c] - travel.from[c]) * e;
    }
    if (anchor.at) {
      let f = 1;
      if (!anchor.arrived) {
        // Follow the planned zoom even if a gesture takes over the dolly.
        // Pulling back, the start drifts off-centre as the view widens.
        // Closing in, the goal comes to the centre as the view narrows.
        const e = zoomProgress(anchor.t);
        f =
          anchor.distanceTo > anchor.distanceFrom
            ? e * Math.min(1, (anchor.distanceFrom / anchor.distanceTo) ** (1 - e))
            : 1 - (1 - e) * Math.min(1, (anchor.distanceTo / anchor.distanceFrom) ** e);
        if (anchor.t >= 1 || f > 0.9995) {
          f = 1;
          anchor.arrived = true;
        }
      }
      for (let c = 0; c < 3; c++) {
        const goal = sunAt[c] + anchor.at[c] * galaxyUnits;
        target[c] = anchor.from[c] + (goal - anchor.from[c]) * f;
      }
    }
    if (flight) {
      flight.group.position.fromArray(layout.pos, f3);
      flight.offsetTarget(target);
    }
    space.scale.setScalar(k);
    space.position.set(-k * target[0], -k * target[2], k * target[1]);

    if (flight?.camera === 'chase') {
      flight.chase(camera);
    } else {
      camera.up.set(0, 1, 0);
      const sinP = Math.sin(input.polar);
      camera.position.set(sinP * Math.cos(input.azimuth), Math.cos(input.polar), sinP * Math.sin(input.azimuth));
      if (tilt > 0) {
        poleNow.identity().slerp(galacticPole, tilt).slerp(supergalacticPole, turn);
        camera.position.applyQuaternion(poleNow);
        camera.up.applyQuaternion(poleNow);
      }
    }
    camera.lookAt(0, 0, 0);
    camera.far = Math.max(
      200,
      (flight ? 150 : displayReach(Math.max(layout.extentAu, stars?.extentAu ?? 0))) * starLift * k * 4,
      // Out to the farthest satellite galaxy, from wherever the view is centred.
      galaxyLevel > 0
        ? (Math.hypot(target[0] - sunAt[0], target[1] - sunAt[1], target[2] - sunAt[2]) + 160_000 * galaxyUnits) *
            k *
            1.3 +
            2
        : 0,
      beyond && beyond.level > 0
        ? (Math.hypot(target[0] - sunAt[0], target[1] - sunAt[1], target[2] - sunAt[2]) + UNIVERSE_MPC * 1e6 * galaxyUnits) *
            k *
            1.1 +
            2
        : 0,
    );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // Camera position in the system frame, display units.
    cameraSys[0] = target[0] + D * camera.position.x;
    cameraSys[1] = target[1] - D * camera.position.z;
    cameraSys[2] = target[2] + D * camera.position.y;
    const pxPerUnitAtOne = height / 2 / HALF_FOV_TAN;

    flight?.update(now, (D * AU_KM) / pxPerUnitAtOne, camera, width, height, D * AU_KM);
    sky.group.position.copy(camera.position);
    sky.setOpacity(flight ? 1 : layers.stars ? (1 - neighbourhood) * model : 0);

    // 4. Bodies, labels, orbits.
    const { pos, radius, nodes } = layout;
    const mapBoost =
      layout.blend.size *
      (1 - neighbourhood) *
      smoothstep(0.35, 1.8, (layout.display(layout.planetExtentAu) / (D * screenFit(width, height))) * 5);
    const iconScale = Math.min(1.3, Math.max(0.47, width / 1230), height / 790);
    const cx = -1e9;
    let primaryX = cx;
    let primaryY = cx;
    let textureBudget = 1;
    for (const node of nodes) {
      const i = node.index;
      const o = i * 3;
      const visual = visuals[i];
      visual.mesh.position.set(pos[o], pos[o + 1], pos[o + 2]);

      if (visual.spinRate && layoutDirty) {
        // Cap fast spins to avoid strobing. Use the signed clock rate for the
        // cap so reversing time takes effect immediately, even after a jump.
        const speed = (rate * visual.spinRate) / SECONDS_PER_DAY;
        visual.spin =
          playing && !flight && Math.abs(speed) > 2.5
            ? visual.spin + Math.sign(speed) * 2.5 * dt
            : (layout.jd - J2000) * visual.spinRate;
      }
      visual.mesh.quaternion.copy(visual.tilt).multiply(q.setFromAxisAngle(up, visual.spin % TAU));

      // Project.
      const dist = Math.hypot(pos[o] - cameraSys[0], pos[o + 1] - cameraSys[1], pos[o + 2] - cameraSys[2]);
      v.set((pos[o] - target[0]) * k, (pos[o + 2] - target[2]) * k, -(pos[o + 1] - target[1]) * k).project(camera);
      const sx = (v.x * 0.5 + 0.5) * width;
      const sy = (-v.y * 0.5 + 0.5) * height;
      // At overview scale, use the actual lit spheres as map symbols. Fade
      // back to layout radii before the moon system can be resolved.
      const unit = pxPerUnitAtOne / Math.max(dist, 1e-30);
      const naturalPx = radius[i] * unit;
      const symbol = isSol && node.depth <= 1 && (i === 0 || node.body.kind === 'planet');
      const mapSize = symbol ? (i === 0 ? 39 : 2 + node.rho ** 1.55 * 10) : 0;
      const boost = mapBoost * (1 - smoothstep(6, 22, naturalPx));
      const px = naturalPx + Math.max(0, mapSize * iconScale - naturalPx) * boost;
      visual.mesh.scale.setScalar(px / unit);
      visual.px = px;
      visual.x = sx;
      visual.y = sy;
      const host = node.depth > 1 ? nodes[node.parent] : node;
      const minor = host.body.kind === 'comet' || host.body.kind === 'dwarf-planet';
      const hidden =
        (mapActive && i !== 0) ||
        (!flight && minor && !layers.minor && host.index !== focus && !host.children.includes(focus));
      visual.mesh.visible = !hidden && v.z < 1;
      if (i === 0) {
        primaryX = sx;
        primaryY = sy;
      }

      const onScreen = v.z < 1 && sx > -40 && sx < width + 40 && sy > -20 && sy < height + 20;
      // Out among the galaxies the Milky Way's own name marks where we are.
      let wanted = onScreen && !hidden && !universeActive && (!mapActive || layers.mapNames);
      let moonsVisible = true;
      if (node.depth >= 2) {
        // Moons appear once their system has opened up on screen.
        const parent = visuals[node.parent];
        const reachPx = (layout.moonSystemRadius(node.parent) / Math.max(dist, 1e-30)) * pxPerUnitAtOne;
        moonsVisible = (reachPx > 38 && reachPx > parent.px * 1.7) || i === focus;
        visual.mesh.visible &&= !!flight || moonsVisible;
        wanted &&= moonsVisible && (px > 1.5 || reachPx > 60 || i === focus) && parent.px < Math.max(width, height);
      } else if (node.depth === 1 && i !== focus) {
        wanted &&= Math.hypot(sx - primaryX, sy - primaryY) > 9;
      }
      labelLayer.place(i, sx, sy, node.body.rings ? px * 2.2 : px, wanted);

      if (visual.orbit) {
        // An orbit that has shrunk to a few pixels would only be a hot spot on its parent.
        const p = node.parent * 3;
        const spanPx =
          (Math.hypot(pos[o] - pos[p], pos[o + 1] - pos[p + 1], pos[o + 2] - pos[p + 2]) / Math.max(dist, 1e-30)) *
          pxPerUnitAtOne;
        const fade = smoothstep(1.5, 9, spanPx);
        const show = !flight && !hidden && layers.orbits && (node.depth < 2 || moonsVisible) && fade > 0;
        visual.orbit.visible = show;
        if (show) {
          visual.orbit.position.set(pos[o], pos[o + 1], pos[o + 2]);
          if (visual.orbitVersion !== layoutVersion) {
            visual.orbitVersion = layoutVersion;
            const attr = visual.orbit.geometry.getAttribute('position') as BufferAttribute;
            layout.orbitPolyline(i, visual.orbitSegments, attr.array as Float32Array);
            attr.needsUpdate = true;
          }
          const material = visual.orbit.material as LineBasicMaterial;
          material.opacity = (i === focus ? 1 : visual.orbitBaseOpacity) * fade;
        }
      }

      if (!visual.textured && onScreen && visual.mesh.visible && px > 5 && textureBudget > 0) {
        textureBudget--;
        visual.textured = true;
        const material = visual.mesh.material as MeshStandardMaterial;
        if (isSol && planetMap(node.body.id)) {
          visual.maps = track(surfaceMaps(node.body.id, makeSurfaceTexture(node.body, 128), wake, false));
          material.map = visual.maps.surface.value;
          if (node.body.id === 'earth') {
            const cloudMaterial = track(
              new MeshStandardMaterial({ map: track(makeCloudTexture()), transparent: true, depthWrite: false }),
            );
            const clouds = new Mesh(sphere, cloudMaterial);
            clouds.scale.setScalar(1.007);
            visual.mesh.add(clouds);
          }
        } else material.map = track(makeSurfaceTexture(node.body));
        material.color.set(0xffffff);
        material.needsUpdate = true;
        awake = true;
      }
      if (visual.maps) {
        visual.maps.resolve(onScreen && visual.mesh.visible && px > 80);
        (visual.mesh.material as MeshStandardMaterial).map = visual.maps.surface.value;
      }
    }

    // Star glow: never smaller than a few pixels, so the primary can always be found.
    {
      const dist = Math.hypot(cameraSys[0], cameraSys[1], cameraSys[2]);
      // On the map of neighbours it is one star among many, so it is drawn nearer their size.
      const minUnits = ((22 - 11 * neighbourhood) / pxPerUnitAtOne) * dist;
      glow.scale.setScalar(Math.max(visuals[0].mesh.scale.x * (isSol ? 12 : 7), minUnits));
    }

    // 5. Regions and stellar boundaries.
    const showSheet = isSol && !flight && !mapActive && layers.currentSheet;
    if (showSheet && !sheet) {
      sheet = track(createCurrentSheet(layout, visuals[0].spinRate));
      frame.add(sheet.mesh);
    }
    if (sheet) {
      const opacity = showSheet ? smoothstep(0.03, 0.25, D / layout.display(1)) * (1 - neighbourhood) : 0;
      sheet.mesh.visible = opacity > 0;
      // Share the Sun's phase, including its anti-strobe cap at high time rates.
      if (sheet.mesh.visible) {
        sheet.update(visuals[0].spin, layers.sheetTiltDeg, D, opacity, layers.sheetHistory, reachAu);
      }
    }
    regionGroup.visible = !flight && !mapActive && layers.regions;
    lightGroup.visible = !flight && !mapActive && layers.lightTime && layers.mapRings;
    /** Pixels a display unit spans at the distance of the camera's target. */
    const pxPerUnit = k * pxPerUnitAtOne;
    const aroundOn = lightGroup.visible && focus !== 0;
    const placeRingLabel = (slot: number, r: number, azimuthDeg: number, enabled: boolean) => {
      const a = azimuthDeg * DEG;
      const x = r * Math.cos(a);
      const y = r * Math.sin(a);
      v.set((x - target[0]) * k, -target[2] * k, -(y - target[1]) * k).project(camera);
      const sx = (v.x * 0.5 + 0.5) * width;
      const sy = (-v.y * 0.5 + 0.5) * height;
      const dist = Math.hypot(x - cameraSys[0], y - cameraSys[1], cameraSys[2]);
      const ringPx = (r / Math.max(dist, 1e-30)) * pxPerUnitAtOne;
      const ok = enabled && v.z < 1 && ringPx > 34 && sx > 0 && sx < width - 40 && sy > 12 && sy < height - 12;
      labelLayer.place(slot, sx + 6, sy, 0, ok);
    };
    for (const visual of regionVisuals) {
      if (visual.points) {
        if (visual.drift) visual.points.rotation.z = ((jd - J2000) * visual.drift * DEG) % TAU;
        // A cloud of thousands of points shrunk to a few pixels would glare; let it thin out instead.
        const px = layout.display(visual.labelAu) * k * pxPerUnitAtOne;
        (visual.points.material as PointsMaterial).opacity = visual.opacity * (0.22 + 0.78 * smoothstep(24, 220, px));
      }
      placeRingLabel(
        regionLabelBase + visual.index,
        layout.display(visual.labelAu),
        305 - visual.index * 9,
        regionGroup.visible && reachAu > system.regions[visual.index].outerAu * 0.65,
      );
    }
    const lightExtent = Math.min(systemEdge(), Math.max(layout.extentAu, stars?.shells.focus.outerAu ?? 0));
    primaryRings.forEach((ring, n) => {
      ring.line.visible = ring.au <= lightExtent;
      const material = ring.line.material as LineDashedMaterial;
      const px = ring.line.scale.x * pxPerUnit;
      // The primary's rings step back while another body's are being read.
      material.opacity = (aroundOn ? 0.5 : 0.95) * smoothstep(8, 26, px);
      spaceDots(material, TAU * px, TAU);
      const shown = lightGroup.visible && ring.line.visible;
      placeRingLabel(primaryRingLabelBase + n, ring.line.scale.x, width < 600 ? 202 : 22, shown);
    });

    // 5b. Light-time rings round the body in focus.
    aroundGroup.visible = aroundOn;
    const onScreen = (x: number, y: number, z: number) => {
      v.set((x - target[0]) * k, (z - target[2]) * k, -(y - target[1]) * k).project(camera);
      screenAt[0] = (v.x * 0.5 + 0.5) * width;
      screenAt[1] = (-v.y * 0.5 + 0.5) * height;
      return v.z < 1;
    };
    if (aroundOn) {
      const f3 = focus * 3;
      const edge = systemEdge();
      const around = layout.surroundings(focus, edge);
      // Names run outward from the body like a ruler, on the side away from the primary.
      const turn = Math.atan2(layout.abs[f3 + 1], layout.abs[f3]) + (width < 600 ? 2.2 : 0.5);
      aroundRings.forEach((ring, n) => {
        const near = ring.au <= around.reachAu;
        let radius = Infinity;
        const out = (ring.curve.geometry.getAttribute('position') as BufferAttribute).array as Float32Array;
        if (near) {
          radius = around.near(ring.au);
          ring.circle.position.set(pos[f3], pos[f3 + 1], pos[f3 + 2]);
          ring.circle.scale.setScalar(radius);
        } else {
          const attr = ring.curve.geometry.getAttribute('position') as BufferAttribute;
          for (let step = 0; step <= DOT_SEGMENTS; step++) {
            const a = turn + (step / DOT_SEGMENTS) * TAU;
            around.far(ring.au * Math.cos(a), ring.au * Math.sin(a), 0, out, step * 3);
            radius = Math.min(radius, Math.hypot(out[step * 3], out[step * 3 + 1], out[step * 3 + 2]));
          }
          attr.needsUpdate = true;
          ring.curve.position.set(pos[f3], pos[f3 + 1], pos[f3 + 2]);
        }
        const px = radius * pxPerUnit;
        const fade = smoothstep(9, 28, px);
        // A wide ring that the enlarged moons would swallow says nothing true, so it is left out.
        const shown = ring.au <= edge && fade > 0 && (near || radius > 1.15 * around.extent);
        ring.circle.visible = shown && near;
        ring.curve.visible = shown && !near;
        ring.material.opacity = fade;
        spaceDots(ring.material, TAU * px, TAU);
        // The name goes where the ruler crosses the ring, or failing that at the nearest eighth of a
        // turn that leaves it room on screen.
        let room = false;
        for (let tried = 0; tried < 8 && shown && px > 34 && !room; tried++) {
          const eighth = ((tried % 2 ? -1 : 1) * Math.ceil(tried / 2) + 8) % 8;
          const o = ((eighth * DOT_SEGMENTS) / 8) * 3;
          const a = turn + (eighth / 8) * TAU;
          const front = near
            ? onScreen(pos[f3] + radius * Math.cos(a), pos[f3 + 1] + radius * Math.sin(a), pos[f3 + 2])
            : onScreen(pos[f3] + out[o], pos[f3 + 1] + out[o + 1], pos[f3 + 2] + out[o + 2]);
          const [sx, sy] = screenAt;
          room = front && sx > 8 && sx < width - 118 && sy > 72 && sy < height - 104;
        }
        labelLayer.place(aroundLabelBase + n, screenAt[0] + 6, screenAt[1], 0, room);
      });
    } else {
      for (let n = 0; n < aroundRings.length; n++) labelLayer.place(aroundLabelBase + n, 0, 0, 0, false);
    }

    // 5c. The line to the body the focus is measured to.
    const aimOn = !flight && !mapActive && aim >= 0 && aim !== focus;
    aimLine.visible = aimOn;
    let noteShown = false;
    let tagShown = false;
    if (aimOn) {
      const [a3, b3] = [focus * 3, aim * 3];
      aimLine.position.set(pos[a3], pos[a3 + 1], pos[a3 + 2]);
      const attr = aimLine.geometry.getAttribute('position') as BufferAttribute;
      attr.setXYZ(1, pos[b3] - pos[a3], pos[b3 + 1] - pos[a3 + 1], pos[b3 + 2] - pos[a3 + 2]);
      attr.needsUpdate = true;
      const fromFront = onScreen(pos[a3], pos[a3 + 1], pos[a3 + 2]);
      const [ax, ay] = screenAt;
      const toFront = onScreen(pos[b3], pos[b3 + 1], pos[b3 + 2]);
      const [bx, by] = screenAt;
      const material = aimLine.material as LineDashedMaterial;
      material.opacity = 0.9;
      const span = fromFront && toFront ? Math.hypot(bx - ax, by - ay) : 4096;
      spaceDots(material, span, 1, 11);
      // From far enough out the two are one point, and there is no line to mark or to label.
      if (toFront && span > 14 && bx > -20 && bx < width + 20 && by > -20 && by < height + 20) {
        tagShown = true;
        aimTag.style.transform = `translate(${bx.toFixed(1)}px,${by.toFixed(1)}px)`;
      }
      // The distance sits halfway along as much of the line as is on screen.
      const part = fromFront && toFront ? clipSegment(ax, ay, bx, by, 56, 64, width - 56, height - 96) : null;
      if (part && span > 44) {
        noteShown = true;
        const t = (part[0] + part[1]) / 2;
        // Beside the line rather than on it, on the side that faces the middle of the view: the edges
        // are where the panels sit.
        let noteX = ax + (bx - ax) * t;
        let noteY = ay + (by - ay) * t;
        const [dx, dy] = [Math.abs(bx - ax), Math.abs(by - ay)];
        const shown = (part[1] - part[0]) / 2;
        if (dx >= dy) {
          const clear = (dy / (dx || 1)) * Math.min(aimNoteHalf[0], dx * shown) + aimNoteHalf[1] + 8;
          noteY += noteY > height / 2 ? -clear : clear;
        } else {
          const clear = (dx / dy) * Math.min(aimNoteHalf[1], dy * shown) + aimNoteHalf[0] + 10;
          noteX += noteX > width / 2 ? -clear : clear;
        }
        // All of it stays on screen, whatever that does to its place by the line.
        noteX = Math.min(Math.max(noteX, aimNoteHalf[0] + 8), Math.max(width - aimNoteHalf[0] - 8, aimNoteHalf[0] + 8));
        aimNote.style.transform = `translate(${noteX.toFixed(1)}px,${noteY.toFixed(1)}px)`;
        if (now - aimNoteAt > 240) {
          aimNoteAt = now;
          const au = Math.hypot(
            layout.abs[b3] - layout.abs[a3],
            layout.abs[b3 + 1] - layout.abs[a3 + 1],
            layout.abs[b3 + 2] - layout.abs[a3 + 2],
          );
          // A phone has no room for the names, and the card and the marker give them anyway.
          const names = width < 600 ? '' : `${nodes[focus].body.name} → ${nodes[aim].body.name} · `;
          const text = `${names}${formatDistance(au, layers.lightTime)} · ${formatDistance(au, !layers.lightTime)}`;
          const box = aimNote.lastElementChild as HTMLElement;
          if (box.textContent !== text) {
            box.textContent = text;
            aimNoteHalf[0] = box.offsetWidth / 2 || aimNoteHalf[0];
            aimNoteHalf[1] = box.offsetHeight / 2 || aimNoteHalf[1];
          }
        }
      }
    }
    aimTag.style.display = tagShown ? '' : 'none';
    aimNote.style.display = noteShown ? '' : 'none';

    // 6. Neighbouring stars: where each is on screen, and which are named.
    if (stars && flight) {
      stars.group.visible = false;
      stars.shells.mesh.visible = false;
      selectedTag.style.display = hoverTag.style.display = 'none';
    } else if (stars) {
      const field = stars;
      const shown = (mapActive || layers.stars) && starOpacity > 0 && catalogueFade < 1;
      field.group.visible = shown;
      // The stretch of space in view: as far from the target as the screen's longer side shows.
      // The stretch of space the view is about: out to the screen's sides when it is wide. A tall
      // screen sees much farther up and down than across, and counting all of that would crowd it.
      const aspect = width / height;
      const span = D * HALF_FOV_TAN * (aspect >= 1 ? aspect : Math.sqrt(aspect));
      field.setView({
        map: neighbourhood, mapActive, opacity: starOpacity * (1 - catalogueFade), pixelRatio: renderer.getPixelRatio(),
        target, reach: span, layers, selected: selectedStar >= 0 ? selectedStar : hoverStar,
        pixelsPerUnit: k * pxPerUnitAtOne, galaxy: wide, model: ease(model),
      });
      if (!mapActive) {
        // Sol already has its own particle cloud and heliopause in the regions layer.
        if (isSol || !layers.regions) field.shells.mesh.visible = false;
        else field.shells.showLocal(displayReach, D, starOpacity * (1 - neighbourhood));
      }
      if (!isSol) {
        // Label the projected limb once the camera is centred on the system.
        const labelEdge = (slot: number, au: number, side: number) => {
          const ratio = displayReach(au) / D;
          const px = ratio < 0.75 ? pxPerUnitAtOne * ratio / Math.sqrt(1 - ratio * ratio) : 0;
          const y = primaryY + side * (px - 16);
          const ok = regionGroup.visible && focus === 0 && fly.t >= 1 && px > 85 && y > 85 && y < height - 90;
          labelLayer.place(slot, primaryX - 100, y, 0, ok);
        };
        labelEdge(shellLabelBase, field.shells.focus.windAu, 1);
        labelEdge(shellLabelBase + 1, field.shells.focus.outerAu, -1);
      }

      viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      const m = viewProjection.elements;
      const sp = field.pos;
      const projectStar = (i: number) => {
        const s = i * 3;
        // System frame to three's axes, relative to the camera target.
        const x = (sp[s] - target[0]) * k;
        const y = (sp[s + 2] - target[2]) * k;
        const z = -(sp[s + 1] - target[1]) * k;
        const w = m[3] * x + m[7] * y + m[11] * z + m[15];
        if (w <= 0) {
          starScreen[i * 2] = Number.NaN;
          return;
        }
        starScreen[i * 2] = (((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * 0.5 + 0.5) * width;
        starScreen[i * 2 + 1] = ((-(m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * 0.5 + 0.5) * height;
      };
      // Only the picked star needs a screen position after the catalogue
      // stops accepting clicks. The planetary sky needs none at all.
      const pickable = cataloguePickable();
      if (pickable) {
        for (let i = 0; i < field.count; i++) projectStar(i);
      } else if (mapActive && selectedStar >= 0) projectStar(selectedStar);

      const named = shown && pickable && layers.mapNames && wide < 0.95;
      // Enough names to read the map by, few enough to still see it. The rest are a hover away.
      const limit = Math.min(48, Math.max(12, (width * height) / 24_000));
      labelLayer.cap('stars', Math.round(limit * (1 - 0.86 * wide)));
      for (let n = 0; n < field.labels.length; n++) {
        const star = field.labels[n].star;
        const sx = starScreen[star * 2];
        const sy = starScreen[star * 2 + 1];
        // Named only if it is in the stretch of space in view, not merely in front of or behind it.
        const s = star * 3;
        const near = Math.hypot(sp[s] - target[0], sp[s + 1] - target[1], sp[s + 2] - target[2]) < span * 1.15;
        const wanted =
          named &&
          near &&
          sx > -20 &&
          sx < width + 20 &&
          sy > -10 &&
          sy < height + 10 &&
          star !== selectedStar &&
          star !== hoverStar;
        labelLayer.place(starLabelBase + n, sx, sy, field.mapPx[star] / 2 + 3, wanted);
      }
      // Names arrive with the map rather than popping in one by one.
      const arrived = Math.min(1, Math.max(0, (neighbourhood - 0.2) / 0.5) * starOpacity);
      const fadeNow = (arrived * (1 - wide)).toFixed(2);
      if (fadeNow !== labelFade) {
        labelFade = fadeNow;
        options.labels.style.setProperty('--sh-neighbours', fadeNow);
      }
      placeTag(selectedTag, selectedStar);
      placeTag(hoverTag, pickable && hoverStar !== selectedStar ? hoverStar : -1);

      if (travel.star >= 0 && travel.t >= 1 && travel.done) {
        const done = travel.done;
        travel.done = null;
        done({ azimuth: input.azimuth, polar: input.polar, reachAu: viewReach(D) });
      }
    }

    // Centre the scale on a pick even when the camera is still looking
    // at Sol. An explicitly centred landmark survives closing its card.
    if (rings) {
      const centre = rings.group.position;
      const place = selectedPlace && galaxyActive ? placePosition(selectedPlace) : null;
      if (place) {
        centre.fromArray(place).multiplyScalar(galaxyUnits);
        centre.x += sunAt[0];
        centre.y += sunAt[1];
        centre.z += sunAt[2];
      } else if (stars && selectedStar >= 0 && mapActive) centre.fromArray(stars.pos, selectedStar * 3);
      else if (anchor.at) centre.fromArray(target);
      else centre.fromArray(pos, f3);
      const df = anchorDistance(focus);
      const linear = galaxyUnits / PC_AU;
      rings.update({
        enabled: !flight && layers.mapRings && !lightGroup.visible, light: layers.lightTime,
        radius: au => focusRadius(au, df) * (1 - neighbourhood) + au * linear * neighbourhood,
        camera, target, distance: D, tilt, turn, azimuth: input.azimuth, width, height,
        halfView: D * HALF_FOV_TAN * screenFit(width, height),
        bodyPx: mapActive ? 0 : visuals[focus].px,
      });
    }
    labelLayer.enabled = !flight && (mapActive || layers.labels);
    const reserved = labelLayer.commit(width, [...controlBoxes.zoom, ...controlBoxes.caption]);

    // 6b. The Galaxy around them.
    if (galaxy) {
      if (galaxyLevel > 0 && !flight) {
        galaxy.group.scale.setScalar(galaxyUnits);
        galaxy.group.position.set(sunAt[0], sunAt[1], sunAt[2]);
        const view = {
          level: galaxyLevel,
          model: ease(model),
          reachPc: reachAu / PC_AU,
          pixelRatio: renderer.getPixelRatio(),
          layers,
          dt,
          camera,
          names: 1 - names,
          disc: 1 - (beyond?.disc ?? 0),
        };
        if (galaxy.setView(view)) awake = true;
        galaxy.placeLabels(
          (x, y, z, out) => {
            v.set(
              (sunAt[0] + x * galaxyUnits - target[0]) * k,
              (sunAt[2] + z * galaxyUnits - target[2]) * k,
              -(sunAt[1] + y * galaxyUnits - target[1]) * k,
            ).project(camera);
            out[0] = (v.x * 0.5 + 0.5) * width;
            out[1] = (-v.y * 0.5 + 0.5) * height;
            return v.z > -1 && v.z < 1;
          },
          width,
          height,
          view,
          reserved,
        );
      } else if (galaxy.group.visible) {
        galaxy.hide();
      }
    }
    if (universe) {
      const units = galaxyUnits * 1e6;
      if (beyond && beyond.level > 0) {
        universe.group.scale.setScalar(units);
        universe.group.position.set(sunAt[0], sunAt[1], sunAt[2]);
        const view = {
          level: beyond.level, names, home: beyond.disc, model: ease(model),
          ly: reachAu / LY_AU, pixelRatio: renderer.getPixelRatio(),
          pxPerMpc: units * k * pxPerUnitAtOne * renderer.getPixelRatio(), layers, dt,
        };
        if (universe.setView(view)) awake = true;
        universe.placeLabels(
          (x, y, z, out) => {
            v.set(
              (sunAt[0] + x * units - target[0]) * k,
              (sunAt[2] + z * units - target[2]) * k,
              -(sunAt[1] + y * units - target[1]) * k,
            );
            const depth = v.distanceTo(camera.position);
            v.project(camera);
            out[0] = (v.x * 0.5 + 0.5) * width;
            out[1] = (-v.y * 0.5 + 0.5) * height;
            out[2] = (units * k * pxPerUnitAtOne) / depth;
            return v.z > -1 && v.z < 1;
          },
          width, height, view, reserved,
        );
      } else if (universe.group.visible) {
        universe.hide();
      }
    }

    layoutDirty = false;

    renderer.render(scene, camera);
    if (traffic || overlays.length) {
      const project = ([x, y, z]: number[]): [number, number] | null => {
        const r = Math.hypot(x, y, z);
        const scale = r ? layout.display(r / AU_KM) / r : 0;
        v.set((x * scale - target[0]) * k, (z * scale - target[2]) * k, -(y * scale - target[1]) * k).project(camera);
        if (v.z < -1 || v.z > 1) return null;
        return [(v.x + 1) * width / 2, (1 - v.y) * height / 2];
      };
      if (!flight) traffic?.draw(width, height, project, neighbourhood < 0.45);
      for (const overlay of overlays) overlay.draw(width, height, project, !flight && neighbourhood < 0.45, jd);
    }

    // 7. Report back, a few times a second.
    // When paused, the last frame of a scale change may be the last one drawn.
    const scaleSettled = blendingDistance && blend.distance === blendTarget.distance;
    if (flight && reportFlight && now - lastSnapshot > 90) {
      lastSnapshot = now;
      reportFlight(flight.snapshot());
    } else if (!flight && (now - lastSnapshot > 120 || scaleSettled || (dollying && dolly.t >= 1) || (wasZooming && !moving))) {
      lastSnapshot = now;
      options.onSnapshot({
        minAu: viewReach(input.minDistance), maxAu: viewReach(input.maxDistance),
        jd, mapActive, neighbourhood: Math.round(neighbourhood * 100) / 100, galaxyActive, universeActive, anchored: !!anchor.at,
        windDays: sheet?.mesh.visible ? sheet.travelDays : null,
        parentAu: layers.lightTime && !mapActive ? layout.parentDistancesAu() : undefined,
        ...measureScale(D),
      });
    }
  };

  /** Work out the scale bar: a round true length and how many pixels it spans near the focus. */
  const measureScale = (D: number): Pick<EngineSnapshot, 'scaleBar' | 'viewAu'> => {
    const unitsPerPx = (2 * D * HALF_FOV_TAN) / height;
    const df = anchorDistance(focus);
    const yf = layout.display(df);
    // The shorter screen dimension: under a log scale the longer one reaches absurdly far.
    const halfView = D * HALF_FOV_TAN * Math.min(1, width / height);
    const viewAu = viewReach(D);
    // In log mode one scale only holds locally: near the star, or within a body's neighbourhood.
    const uniform =
      neighbourhood >= 1 || blend.distance === 0 || (df === 0 ? halfView < layout.d0 * 0.6 : halfView < yf * 0.35);
    if (!uniform) return { scaleBar: null, viewAu };
    const local =
      neighbourhood >= 1 ? layout.display(systemEdge()) / systemEdge() : localScale(df, layout.d0, blend.distance);
    // A round number in whichever unit the length will be shown in.
    const raw = (120 * unitsPerPx) / local;
    const au = layers.lightTime ? lightScaleStep(raw)
      : raw < 0.01 ? niceBelow(raw * AU_KM) / AU_KM : raw >= 20_000 ? niceBelow(raw / LY_AU) * LY_AU : niceBelow(raw);
    return { scaleBar: { px: (au * local) / unitsPerPx, au }, viewAu };
  };

  /** Centre on the primary and zoom until a true radius of `au` fills the view. */
  const pullBack = (au: number, padding: number, maxSeconds: number, pace?: number) => {
    cancelTravel();
    if (focus !== 0) api.setFocus(layout.nodes[0].body.id);
    // Inside the system, leave room for what is drawn large near the edge; out among the stars, fit the reach itself.
    const to = () => padding !== 1 || au > layout.extentAu * 1.5
      ? distanceForReach(au) * padding
      : frameDistance(au);
    if (options.galaxy) {
      // Preserve the current target glide, but give each new preset a
      // fresh zoom from the current frame, even when retargeted mid-trip.
      fly.aim = null;
      fly.zoomGeneration = -1;
      dollyTo(to, 0, maxSeconds, pace);
    } else if (fly.t < 1) {
      fly.aim = to;
      fly.logTo = Math.log(to());
      fly.bump = 0;
    } else {
      dollyTo(to);
    }
    wake();
  };

  // ── Public API ──────────────────────────────────────────────────────────
  const api: Engine = {
    launch(id, report) {
      const distance = fly.t < 1 && fly.aim ? fly.aim() : (dolly.aim?.() ?? input.distance);
      let saved = { focus, azimuth: input.azimuth, polar: input.polar, distance: distance * screenFit(width, height) };
      cancelTravel();
      setHover(-1);
      fly.t = dolly.t = 1;
      dolly.aim = null;
      reportFlight = report;

      flight?.dispose();
      flight = new FlightLayer(system, id, jd, input, options.labels, () => {
        lastSnapshot = -Infinity;
        wake();
      }, (key) => change(({ fleet }) => {
        if (key > 0) fleet.select(key);
        else fleet.targetHostile(-key);
      }));
      frame.add(flight.group);
      focus = layout.indexOf(id);
      layoutDirty = true;
      lastSnapshot = -Infinity;
      report(flight.snapshot());
      wake();

      const change = (apply: (layer: FlightLayer) => void) => {
        if (!flight) return;
        const previous = flight.simulation;
        apply(flight);
        if (flight.simulation !== previous) {
          focus = layout.indexOf(flight.simulation.reference.id);
          layoutDirty = true;
          flight.setCamera(flight.camera);
        }
        lastSnapshot = -Infinity;
        wake();
      };
      return {
        pause: () => change(({ fleet }) => fleet.togglePause()),
        setLayers: (options) => change((layer) => { layer.layers = options; }),
        watch: (run) => change(({ fleet }) => fleet.watch(run)),
        endWatch: () => change(({ fleet }) => fleet.endWatch()),
        setRate: (rate) => change(({ fleet }) => { fleet.clock.rate = rate; }),
        selectShip: (shipId) => change(({ fleet }) => fleet.select(shipId)),
        form: (...args) => change((layer) => {
          if (layer.fleet.form(...args)) layer.setCamera('map');
        }),
        reshape: (shape) => change(({ fleet }) => fleet.reshape(shape)),
        split: (disband) => change(({ fleet }) => fleet.split(disband)),
        addShip: (site) => change((layer) => {
          layer.fleet.add(site);
          layer.setCamera('map');
        }),
        camera: (mode) => change((layer) => layer.setCamera(mode)),
        plan: (target, drive, longCoast) => change((layer) => {
          if (layer.fleet.assembling) return;
          layer.guidance.plan(target, drive, longCoast);
          if (layer.camera !== 'map') layer.setCamera('map');
        }),
        scrub: (value) => change((layer) => layer.guidance.scrub(value)),
        togglePreview: () => change((layer) => layer.guidance.togglePreview()),
        onMapFrame: (render) => {
          const layer = flight;
          if (layer) layer.mapFrame = render;
          return () => {
            if (layer?.mapFrame === render) layer.mapFrame = undefined;
          };
        },
        execute: (hold = false) => change((layer) => layer.fleet.execute(hold)),
        discard: () => change((layer) => layer.guidance.discard()),
        refuel: () => change((layer) => layer.guidance.refuel()),
        append: () => change((layer) => {
          layer.guidance.append();
          layer.setCamera('map');
        }),
        toggleRefuel: () => change((layer) => layer.guidance.toggleRefuel()),
        setRefuel: (index, enabled) => {
          let accepted = false;
          change(({ fleet }) => { accepted = fleet.setRefuel(index, enabled); });
          return accepted;
        },
        removeLast: () => change(({ fleet }) => fleet.removeLast()),
        pulse: () => change(({ fleet }) => fleet.pulse()),
        prepareIntercept: (drive, separation) => change(({ fleet }) => fleet.prepareIntercept(drive, separation)),
        observeIntercept: () => change(({ fleet }) => fleet.observeIntercept()),
        cancelIntercept: () => change(({ fleet }) => fleet.cancelIntercept()),
        commitIntercept: () => change(({ fleet }) => fleet.commitIntercept()),
        targetHostile: (number) => change(({ fleet }) => fleet.targetHostile(number)),
        launchMissile: () => change(({ fleet }) => fleet.launchMissile()),
        fireBattery: () => change(({ fleet }) => fleet.fireBattery()),
        refit: (design) => change(({ fleet }) => fleet.refit(design)),
        silent: () => change(({ fleet }) => fleet.silent()),
        editSalvo: (...args) => change(({ fleet }) => fleet.editSalvo(...args)),
        launchSalvo: () => change(({ fleet }) => fleet.launchSalvo()),
        cancelSalvo: (number) => change(({ fleet }) => fleet.cancelSalvo(number)),
        toggleDefense: (mode) => change(({ fleet }) => fleet.toggleDefense(mode)),
        evade: () => change(({ fleet }) => fleet.evade()),
        service: () => change(({ fleet }) => fleet.service()),
        restart: (id) => change((layer) => {
          layer.fleet.restart(id);
          layer.setCamera('map');
        }),
        suspend() {
          if (!flight) return;
          flight.guidance.previewPlaying = false;
          flight.fleet.endWatch();
          parked = flight;
          parked.suspend();
          flight = null;
          focus = saved.focus;
          input.minDistance = 1e-12;
          input.maxDistance = 1e12;
          input.setAngles(saved.azimuth, saved.polar);
          input.setDistance(saved.distance / screenFit(width, height));
          layout.update(jd, blend);
          layoutDirty = true;
          lastSnapshot = -Infinity;
          wake();
        },
        resume() {
          if (!parked) return;
          cancelTravel();
          fly.t = dolly.t = 1;
          dolly.aim = null;
          saved = {
            focus,
            azimuth: input.azimuth,
            polar: input.polar,
            distance: input.distance * screenFit(width, height),
          };
          flight = parked;
          parked = null;
          frame.add(flight.group);
          focus = layout.indexOf(flight.simulation.reference.id);
          flight.setCamera(flight.camera);
          report(flight.snapshot());
          layoutDirty = true;
          lastSnapshot = -Infinity;
          wake();
        },
        exit() {
          flight?.dispose();
          flight = reportFlight = null;
          focus = saved.focus;
          input.minDistance = 1e-12;
          input.maxDistance = 1e12;
          input.setAngles(saved.azimuth, saved.polar);
          input.setDistance(saved.distance / screenFit(width, height));
          layoutDirty = true;
          lastSnapshot = -Infinity;
          wake();
        },
      };
    },
    zoom(factor) {
      input.zoomBy(options.galaxy && !flight ? factor ** input.zoomSpeed : factor);
    },
    seekRadius(au) {
      if (flight || !Number.isFinite(au) || au <= 0) return;
      input.zoomGeneration++;
      input.zoomTo(focusRadius(au, anchorDistance(focus)) / (HALF_FOV_TAN * screenFit(width, height)));
    },
    reserve(control, rects) {
      const { left, top } = viewport.getBoundingClientRect();
      controlBoxes[control] = rects.flatMap((rect) =>
        rect.width ? [rect.left - left - 6, rect.top - top - 6, rect.right - left + 6, rect.bottom - top + 6] : [],
      );
      wake();
    },
    resetView() {
      api.frameExtent(options.frameAu ?? layout.planetExtentAu);
      if (options.galaxy) turnWithZoom(isSol ? 0.86 : -0.9, width < 600 ? 0.64 : isSol ? 0.98 : 1.05);
      else resetAngles();
    },
    setTraffic(layer) {
      traffic = layer;
      wake();
    },
    addOverlay(overlay) {
      overlays.push(overlay);
      wake();
      return () => {
        const at = overlays.indexOf(overlay);
        if (at >= 0) overlays.splice(at, 1);
        wake();
      };
    },
    setPlaying(next) {
      playing = next;
      wake();
    },
    setRate(next) {
      rate = next;
      wake();
    },
    setJd(next) {
      jd = next;
      lastSnapshot = -Infinity;
      // Jumping in time should not send every body into a capped spin.
      for (const visual of visuals) visual.spin = (next - J2000) * visual.spinRate;
      layoutDirty = true;
    },
    setFocus(id, reachAu) {
      const next = layout.indexOf(id);
      if (next < 0) return;
      if (next === focus) {
        if (reachAu) dollyTo(() => distanceForReach(reachAu));
        return;
      }
      dolly.t = 1;
      dolly.aim = null;
      cancelTravel();
      const from = focus * 3;
      const to = next * 3;
      const settle = settleNow();
      if (fly.t >= 1) fly.far = false;
      // Start the flight from wherever the target currently is, mid-flight or not.
      const start = [
        layout.pos[from] + fly.offset[0] * settle,
        layout.pos[from + 1] + fly.offset[1] * settle,
        layout.pos[from + 2] + fly.offset[2] * settle,
      ];
      fly.offset = [start[0] - layout.pos[to], start[1] - layout.pos[to + 1], start[2] - layout.pos[to + 2]];
      const travel = Math.hypot(fly.offset[0], fly.offset[1], fly.offset[2]);
      const here = input.distance;
      const aim = () => reachAu ? distanceForReach(reachAu) : focusDistance(next);
      const there = aim();
      fly.logFrom = Math.log(here);
      fly.aim = aim;
      fly.logTo = Math.log(there);
      // Pull back mid-flight far enough to see both ends, then come in.
      fly.bump = Math.max(0, Math.log((travel * 0.9) / Math.max(here, there)));
      fly.t = 0;
      fly.zoomGeneration = input.zoomGeneration;
      focus = next;
      labelLayer.setFocus(next);
      wake();
    },
    setScale(distance, size) {
      const d = distance === 'log' ? 1 : 0;
      const s = size === 'enlarged' ? 1 : 0;
      const D = input.distance;
      if (d !== blendTarget.distance) {
        blendTarget.distance = d;
        const df = anchorDistance(focus);
        const yf = layout.display(df);
        keepDistance =
          focus === 0 || D > yf
            ? { kind: 'reach', value: viewReach(D) }
            : { kind: 'local', value: D / localScale(df, layout.d0, blend.distance) };
        keepGeneration = input.zoomGeneration;
      }
      if (s !== blendTarget.size) {
        blendTarget.size = s;
        const moons = layout.moonSystemRadius(focus);
        const perRadius = D / layout.radius[focus];
        // Close-ups keep the body, or its moon system, the same size on screen.
        if (focus !== 0 && moons > 0 && D > moons * 1.1 && D < moons * 30)
          keepSize = { kind: 'moons', value: D / moons };
        else if (perRadius < (focus === 0 ? 20 : 400)) keepSize = { kind: 'radius', value: perRadius };
        else keepSize = null;
        keepGeneration = input.zoomGeneration;
      }
      wake();
    },
    setAim(id) {
      const next = id === null ? -1 : layout.indexOf(id);
      if (next === aim) return;
      aim = next;
      aimNoteAt = -Infinity;
      wake();
    },
    setAiming(on) {
      aiming = on;
      viewport.style.cursor = on ? 'crosshair' : '';
    },
    setLayers(next) {
      if (next.lightTime !== layers.lightTime) {
        aimNoteAt = -Infinity;
        labelLayer.setLightTime(next.lightTime);
        delete selectedTag.dataset.star;
        delete hoverTag.dataset.star;
      }
      // A paused view may draw just once after a unit or wind model change.
      lastSnapshot = -Infinity;
      layers = { ...next };
      wake();
    },
    frameExtent(au, padding = 1) {
      pullBack(au, padding, 5.4);
    },
    setStarField(field) {
      adoptStarField(field, false);
    },
    selectStar(id) {
      const next = id && stars ? stars.ids.indexOf(id) : -1;
      if (next !== travel.star) cancelTravel();
      selectedStar = next;
      wake();
    },
    travelTo(id) {
      const star = stars ? stars.ids.indexOf(id) : -1;
      if (star < 0) return Promise.resolve(null);
      travel.done?.(null);
      travel.from = [target[0], target[1], target[2]];
      travel.star = star;
      travel.t = 0;
      selectedStar = star;
      // Come in close enough that the star is the clear centre of the view, but stay out among the stars.
      const reach = viewReach(input.distance);
      const want = Math.min(
        Math.max(reach, stars!.nearestAu * 0.6),
        Math.max(stars!.distAu[star] * 1.2, stars!.nearestAu * 0.6),
      );
      if (Math.abs(Math.log(want / Math.max(reach, 1e-12))) > 0.05) dollyTo(() => distanceForReach(want));
      wake();
      return new Promise((resolve) => {
        travel.done = resolve;
      });
    },
    showGalaxy(view) {
      if (!options.galaxy || !stars) return;
      openGalaxy();
      const [turnBy, polar] = WIDE_BEARINGS[view];
      if (view in UNIVERSE_BEARINGS) openUniverse();
      pullBack(WIDE_VIEWS[view] * LY_AU, 1, view in UNIVERSE_BEARINGS ? 9 : 5.4);
      turnWithZoom(galaxyAzimuth + turnBy, polar);
    },
    voyage(home) {
      if (!options.galaxy || !stars || flight) return;
      openGalaxy();
      openUniverse();
      const [turnBy, polar] = WIDE_BEARINGS.edge;
      if (home) {
        pullBack(options.frameAu ?? layout.planetExtentAu, 1, 60, 1.15);
        turnWithZoom(isSol ? 0.86 : -0.9, width < 600 ? 0.64 : 0.98);
      } else {
        pullBack(WIDE_VIEWS.edge * LY_AU, 1, 75, 1.45);
        turnWithZoom(galaxyAzimuth + turnBy, polar);
      }
    },
    selectLandmark: markPlace,
    goToLandmark(id) {
      if (!options.galaxy || !stars) return;
      openGalaxy();
      const far = universePlaceById(id);
      if (far) {
        openUniverse();
        const across = (far.sizeMpc ?? 1) * MPC_LY;
        return anchorTo(universePosition(id)!, far.viewLy * LY_AU, Math.min(far.viewLy * 0.5, across * 0.35) * LY_AU, true);
      }
      const landmark = landmarkById(id);
      const at = galaxy?.position(id);
      if (!landmark || !at) return;
      const ly = landmark.pc * PC_LY;
      // Near enough to see what is around it; for what lies outside the disc, far enough to see the disc as well.
      const reach =
        landmark.tier === 'satellite' || landmark.tier === 'halo'
          ? Math.max(ly * 1.15, 40_000)
          : landmark.tier === 'centre'
            ? landmark.rank ? 900 : 9000
            : Math.min(Math.max(ly * 0.5, 260), 9000);
      anchorTo(at, reach * LY_AU, 40 * LY_AU);
    },
    dispose() {
      cancelAnimationFrame(raf);
      galaxyWorker?.terminate();
      flight?.dispose();
      parked?.dispose();
      observer.disconnect();
      pointing.abort();
      travel.done?.(null);
      selectedTag.remove();
      hoverTag.remove();
      viewport.style.cursor = '';
      options.labels.style.removeProperty('--sh-neighbours');
      input.dispose();
      labelLayer.dispose();
      for (const d of disposables) d.dispose();
      renderer.dispose();
    },
  };

  raf = requestAnimationFrame(tick);
  return api;
}

export const YEAR_SECONDS = DAYS_PER_YEAR * SECONDS_PER_DAY;
