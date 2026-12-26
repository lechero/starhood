/**
 * Everything beyond the Milky Way: the other galaxies, one by one out to a billion light years, the
 * quasars past them, and the microwave background behind it all.
 *
 * Everything here is in heliocentric galactic megaparsecs, +X toward the Galactic Centre and +Z
 * toward the north Galactic pole, at the distance each thing has today. The engine gives the group
 * its scale and puts its origin on the Sun.
 *
 * What is data and what is not (see docs/universe.md):
 * - Every galaxy, quasar and named place, with its size, kind and brightness: data. None is made up.
 * - The microwave background: data.
 * - The look of each galaxy up close, and the threads that show where galaxies are drifting: a model.
 */
import {
  AdditiveBlending,
  BackSide,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  FrontSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LineSegments,
  LinearFilter,
  Matrix4,
  Mesh,
  type Object3D,
  Points,
  type Side,
  ShaderMaterial,
  SphereGeometry,
  Texture,
  TextureLoader,
  Vector3,
} from 'three';

import { MILKY_WAY } from '../data/galaxy-arms';
import { PORTRAITS } from '../data/galaxy-portraits';
import { UNIVERSE_KIND, UNIVERSE_PLACES, UNIVERSE_WINDOW, universePlaceById } from '../data/universe-places';
import { DEG, TAU } from '../lib/astro/constants';
import { LAST_SCATTERING_MPC, MPC_LY } from '../lib/astro/cosmology';
import { formatBig } from '../lib/astro/format';
import { equatorialToEcliptic } from '../lib/astro/frames';
import { GALACTIC_AXES, eclipticToGalactic, galacticLonLat, galacticToEcliptic, mulberry32 } from '../lib/astro/galaxy';
import type { Vec3 } from '../lib/astro/kepler';
import {
  FLOW_STEPS,
  type GalaxyCloud,
  LOOK,
  readFlows,
  readGalaxies,
  readNear,
  readQuasars,
} from '../lib/astro/universe-pack';
import { LabelLayer, type LabelSpec } from './labels';
import type { MapLayers } from './layers';
import {
  BACKGROUND_FRAGMENT,
  BACKGROUND_VERTEX,
  DOT_FRAGMENT,
  FLOW_FRAGMENT,
  FLOW_VERTEX,
  GALAXY_FRAGMENT,
  GALAXY_VERTEX,
  PLACE_FRAGMENT,
  PLACE_VERTEX,
  PORTRAIT_FRAGMENT,
  PORTRAIT_VERTEX,
  QUASAR_VERTEX,
} from './universe-shaders';

/** North of the flat sheet most nearby galaxies lie in (de Vaucouleurs et al. 1991), galactic frame. */
export const SUPERGALACTIC_POLE = galacticLonLat(47.37, 6.32);
/** Farthest thing drawn, with room to spare, Mpc. */
export const UNIVERSE_MPC = LAST_SCATTERING_MPC * 1.02;

export interface UniverseView {
  /** How much of the layer shows, 0 to 1. */
  level: number;
  /** How far the names have passed from the Galaxy to what is around it. */
  names: number;
  /** How far the small picture of the Milky Way has taken over from the full model of it. */
  home: number;
  /** Cross-fade between the measured map and its illustrated look. */
  model: number;
  /** True radius of the view, light years. */
  ly: number;
  pixelRatio: number;
  /** Device pixels to a megaparsec, one unit in front of the camera. */
  pxPerMpc: number;
  layers: MapLayers;
  /** Seconds since the last frame. */
  dt: number;
}

/** Writes x, y and CSS pixels per megaparsec for a point in ecliptic Mpc; false if behind the camera. */
export type UniverseProjector = (x: number, y: number, z: number, out: number[]) => boolean;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const ease = (t: number) => t * t * (3 - 2 * t);
const rise = (x: number, lo: number, hi: number) => ease(clamp01(Math.log(x / lo) / Math.log(hi / lo)));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Where nothing is drawn because nobody can see in. */
const GUIDES = [
  { text: 'Hidden by the Milky Way’s dust', l: 52, b: 0, mpc: 95, from: 170e6, to: 1.2e9 },
  { text: 'Hidden by the Milky Way’s dust', l: 232, b: 0, mpc: 95, from: 170e6, to: 1.2e9 },
];

type Uniforms = Record<string, { value: number }>;
/** A part of the layer that fades in once its file has arrived. */
interface Part {
  objects: Object3D[];
  material: ShaderMaterial;
  arrival: number;
}

export class UniverseLayer {
  readonly group = new Group();
  private readonly disposables: { dispose(): void }[] = [];
  private readonly labels: LabelLayer;
  private readonly parts: Partial<Record<'near' | 'far' | 'glow' | 'quasars' | 'flows' | 'background' | 'backgroundNear', Part>> = {};
  private portraits: ShaderMaterial | null = null;
  private portraitMeshes: Mesh[] = [];
  private readonly places: ShaderMaterial;
  /** Ecliptic Mpc of each place, and where each is on screen in CSS pixels: NaN when not shown. */
  private readonly placeAt = new Float32Array(UNIVERSE_PLACES.length * 3);
  private readonly placeScreen = new Float32Array(UNIVERSE_PLACES.length * 2).fill(Number.NaN);
  private readonly homeSlot: number;
  private readonly guideSlot: number;
  private readonly guideAt = GUIDES.map((g) => galacticToEcliptic(galacticLonLat(g.l, g.b, g.mpc)));
  private readonly selectedTag: HTMLElement;
  private readonly hoverTag: HTMLElement;
  private readonly scratch = [0, 0, 0];
  private readonly still =
    typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  private selected = -1;
  private hovered = -1;
  private time = 0;
  private disposed = false;

  constructor(
    private readonly host: HTMLElement,
    onPick: (id: string) => void,
    private readonly wake: () => void,
  ) {
    const [x, y, z] = GALACTIC_AXES;
    this.group.quaternion.setFromRotationMatrix(
      new Matrix4().makeBasis(new Vector3(...x), new Vector3(...y), new Vector3(...z)),
    );
    this.group.visible = false;

    const count = UNIVERSE_PLACES.length;
    const at = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const windows = new Float32Array(count * 3);
    const color = new Color();
    const specs: LabelSpec[] = UNIVERSE_PLACES.map((place, i) => {
      const p = galacticLonLat(place.l, place.b, place.mpc);
      at.set(p, i * 3);
      this.placeAt.set(galacticToEcliptic(p), i * 3);
      colors.set(color.set(UNIVERSE_KIND[place.kind].color).toArray(), i * 3);
      // The galaxies themselves mark where they are, so only the rest get a ring or a dot.
      const ring = place.kind === 'cluster' || place.kind === 'supercluster' || place.kind === 'void' || place.kind === 'light';
      windows.set(place.kind === 'galaxy' ? [1e13, 1e14, 0] : [...UNIVERSE_WINDOW[place.tier], Number(ring)], i * 3);
      return {
        id: place.id,
        text: place.name,
        kind: 'cosmic-place',
        priority: 1 + place.rank,
        interactive: true,
        title: `Select ${place.name}`,
        group: 'cosmos',
        tint: UNIVERSE_KIND[place.kind].color,
      };
    });
    this.places = this.material(PLACE_VERTEX, PLACE_FRAGMENT, { uPixelRatio: 1, uReach: 1, uAlpha: 0 });
    const marks = this.track(new BufferGeometry());
    marks.setAttribute('position', new BufferAttribute(at, 3));
    marks.setAttribute('aColor', new BufferAttribute(colors, 3));
    marks.setAttribute('aWindow', new BufferAttribute(windows, 3));
    this.add(new Points(marks, this.places), 6);

    this.homeSlot = specs.push({
      id: 'milky-way', text: 'Milky Way · you are here', kind: 'cosmic-home', priority: 0, interactive: false,
    }) - 1;
    this.guideSlot = specs.length;
    for (const guide of GUIDES) {
      specs.push({ id: '', text: guide.text, kind: 'cosmic-guide', priority: 50, interactive: false, centred: true });
    }
    this.labels = new LabelLayer(host, specs, onPick);
    this.labels.enabled = false;

    const tag = (kind: string) => {
      const el = document.createElement('div');
      el.className = 'sh-tag';
      el.dataset.kind = kind;
      el.style.display = 'none';
      el.append(document.createElement('i'), document.createElement('span'));
      host.append(el);
      return el;
    };
    this.selectedTag = tag('selected');
    this.hoverTag = tag('hover');
    void this.load();
  }

  /** The nearest galaxies come first, since they are the first in view. Whatever fails to load is left out. */
  private async load(): Promise<void> {
    const file = async (name: string) => {
      const response = await fetch(`/universe/${name}.bin`);
      if (!response.ok) throw new Error(`${name}: ${response.status}`);
      return response.arrayBuffer();
    };
    const step = (name: string, adopt: (buffer: ArrayBuffer) => void) =>
      file(name).then(
        (buffer) => {
          if (this.disposed) return;
          adopt(buffer);
          this.wake();
        },
        (error: unknown) => console.warn('Universe map:', error),
      );
    await step('near', (buffer) => this.adoptNear(readNear(buffer)));
    await step('galaxies', (buffer) => this.adoptGalaxies('far', readGalaxies(buffer)));
    if (this.disposed) return;
    await Promise.all([
      step('quasars', (buffer) => this.adoptQuasars(buffer)),
      step('flows', (buffer) => this.adoptFlows(buffer)),
    ]);
    if (this.disposed) return;
    new TextureLoader().load('/universe/background.webp', (map) => {
      if (this.disposed) return map.dispose();
      this.adoptBackground(map);
      this.wake();
    });
  }

  private adoptNear(cloud: GalaxyCloud): void {
    // The Milky Way is not in anyone's catalogue of other galaxies.
    const n = cloud.count + 1;
    const positions = new Float32Array(n * 3);
    positions.set(cloud.positions);
    positions[n * 3 - 3] = MILKY_WAY.r0Kpc / 1000;
    const looks = new Uint8Array(n * 4);
    looks.set(cloud.looks);
    looks.set([Math.round(Math.log2(32) * LOOK.kpcSteps + LOOK.kpcZero), 255, 2, Math.round((LOOK.magZero + 24) * LOOK.magSteps)], n * 4 - 4);
    // The ones with a portrait of their own give way to it as they grow.
    const flagged = [n - 1];
    for (const portrait of PORTRAITS) {
      const p = galacticLonLat(portrait.l, portrait.b, portrait.mpc);
      let best = -1;
      let bestD = (portrait.mpc * 0.01) ** 2;
      for (let i = 0; i < cloud.count; i++) {
        const d = (positions[i * 3] - p[0]) ** 2 + (positions[i * 3 + 1] - p[1]) ** 2 + (positions[i * 3 + 2] - p[2]) ** 2;
        if (d < bestD) [best, bestD] = [i, d];
      }
      if (best >= 0) flagged.push(best);
    }
    for (const i of flagged) looks[i * 4 + 2] += 8;
    this.adoptGalaxies('near', { count: n, positions, looks });
    this.adoptPortraits();
  }

  private adoptGalaxies(which: 'near' | 'far', cloud: GalaxyCloud): void {
    const material = this.material(GALAXY_VERTEX, GALAXY_FRAGMENT, {
      uPxPerMpc: 1, uPixelRatio: 1, uAlpha: 0, uFaint: 0, uSpark: 1, uPictures: 1, uGlow: 0, uFew: 0,
    });
    const geometry = this.track(new BufferGeometry());
    geometry.setAttribute('position', new BufferAttribute(cloud.positions, 3));
    geometry.setAttribute('aLook', new BufferAttribute(cloud.looks, 4));
    this.parts[which] = { objects: [this.add(new Points(geometry, material), 3)], material, arrival: 0 };
    if (which === 'near') return;
    const glow = this.material(GALAXY_VERTEX, GALAXY_FRAGMENT, {
      uPxPerMpc: 1, uPixelRatio: 1, uAlpha: 0, uFaint: 0, uSpark: 1, uPictures: 0, uGlow: 1, uFew: 0,
    });
    this.parts.glow = { objects: [this.add(new Points(geometry, glow), 1)], material: glow, arrival: 0 };
  }

  private adoptPortraits(): void {
    const pole = eclipticToGalactic(equatorialToEcliptic([0, 0, 1]));
    const n = PORTRAITS.length + 1;
    const [at, long, short, style] = [3, 3, 3, 4].map((size) => new InstancedBufferAttribute(new Float32Array(n * size), size));
    PORTRAITS.forEach((g, i) => {
      const sight = galacticLonLat(g.l, g.b);
      const north = unit(pole.map((c, k) => c - dot(pole, sight) * sight[k]));
      const east = unit(cross(pole, sight));
      const [s, c] = [Math.sin(g.pa * DEG), Math.cos(g.pa * DEG)];
      const axis = north.map((v, k) => c * v + s * east[k]);
      const across = north.map((v, k) => -s * v + c * east[k]);
      // Tilted about its long axis, with the edge a quarter turn past the position angle the farther one.
      const deep = across.map((v, k) => Math.cos(g.incl * DEG) * v + Math.sin(g.incl * DEG) * sight[k]);
      const radius = g.kpc / 2000;
      at.set(sight.map((v) => v * g.mpc), i * 3);
      long.set(axis.map((v) => v * radius), i * 3);
      short.set(deep.map((v) => v * radius), i * 3);
      style.set([g.arms, g.bulge, g.young, 0.137 + ((i * 0.618) % 0.8)], i * 4);
    });
    const home = (n - 1) * 3;
    at.set([MILKY_WAY.r0Kpc / 1000, 0, 0], home);
    long.set([0.016, 0, 0], home);
    short.set([0, 0.016, 0], home);
    style.set([4, 0.3, 0.7, -0.31], (n - 1) * 4);
    const material = this.material(PORTRAIT_VERTEX, PORTRAIT_FRAGMENT, { uPxPerMpc: 1, uPixelRatio: 1, uAlpha: 0, uHome: 0 }, DoubleSide);
    // Two squares each: one in the plane of the disc, and one for the bulge that faces the camera.
    const geometry = this.track(new InstancedBufferGeometry());
    const square = (z: number) => [-1, -1, z, 1, -1, z, 1, 1, z, -1, -1, z, 1, 1, z, -1, 1, z];
    geometry.setAttribute('position', new BufferAttribute(new Float32Array([...square(0), ...square(1)]), 3));
    geometry.setAttribute('aAt', at);
    geometry.setAttribute('aLong', long);
    geometry.setAttribute('aShort', short);
    geometry.setAttribute('aStyle', style);
    geometry.instanceCount = n;
    this.portraits = material;
    this.portraitMeshes = [this.add(new Mesh(geometry, material), 4)];
    this.adoptPortraitStars(at.array as Float32Array, long.array as Float32Array, short.array as Float32Array, style.array as Float32Array);
  }

  /** Grains of light in the large nearby discs, with some thickness, so that one seen edge-on is still there. */
  private adoptPortraitStars(at: Float32Array, long: Float32Array, short: Float32Array, style: Float32Array): void {
    const rand = mulberry32(31_224);
    const gauss = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(TAU * rand());
    const positions: number[] = [];
    const looks: number[] = [];
    // The last one is the Milky Way, which has stars of its own in galaxy.ts.
    for (let i = 0; i < PORTRAITS.length; i++) {
      const u = [...long.subarray(i * 3, i * 3 + 3)];
      const v = [...short.subarray(i * 3, i * 3 + 3)];
      const up = unit(cross(u, v)).map((c) => c * Math.hypot(...u));
      const [arms, bulge, young] = style.subarray(i * 4);
      const count = i === 0 ? 9000 : i === 1 ? 4000 : 1100;
      for (let k = 0; k < count; k++) {
        const old = rand() < bulge * 0.6;
        const r = old ? Math.abs(gauss()) * 0.1 : Math.min(0.98, -0.23 * Math.log(1 - 0.985 * rand()));
        let turn = TAU * rand();
        if (!old && arms > 0 && rand() < 0.62) {
          turn = 3.3 * Math.log(r + 0.035) + (TAU * Math.floor(rand() * arms)) / arms + gauss() * 0.22;
        }
        const h = gauss() * (old ? 0.06 : 0.011);
        const [x, y] = [r * Math.cos(turn), r * Math.sin(turn)];
        for (let c = 0; c < 3; c++) positions.push(at[i * 3 + c] + x * u[c] + y * v[c] + h * up[c]);
        looks.push(old ? 0 : young * (0.4 + 0.6 * rand()), 0.25 + 0.75 * rand() ** 4, Math.hypot(...u));
      }
    }
    const material = this.material(PORTRAIT_STAR_VERTEX, DOT_FRAGMENT, { uPxPerMpc: 1, uPixelRatio: 1, uAlpha: 0 });
    const geometry = this.track(new BufferGeometry());
    geometry.setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3));
    geometry.setAttribute('aStar', new BufferAttribute(Float32Array.from(looks), 3));
    this.portraitStars = material;
    this.portraitMeshes.push(this.add(new Points(geometry, material), 5) as unknown as Mesh);
  }
  private portraitStars: ShaderMaterial | null = null;

  private adoptQuasars(buffer: ArrayBuffer): void {
    const cloud = readQuasars(buffer);
    const material = this.material(QUASAR_VERTEX, DOT_FRAGMENT, { uPixelRatio: 1, uAlpha: 0 });
    const geometry = this.track(new BufferGeometry());
    geometry.setAttribute('position', new BufferAttribute(cloud.positions, 3));
    geometry.setAttribute('aRedshift', new BufferAttribute(cloud.redshifts, 1));
    this.parts.quasars = { objects: [this.add(new Points(geometry, material), 2)], material, arrival: 0 };
  }

  private adoptFlows(buffer: ArrayBuffer): void {
    const flows = readFlows(buffer);
    const along = new Float32Array(flows.count * FLOW_STEPS * 2);
    const index: number[] = [];
    const p = flows.positions;
    for (let line = 0; line < flows.count; line++) {
      const first = line * FLOW_STEPS;
      // Those that arrive early wait at the end for the rest of their steps.
      let last = FLOW_STEPS - 1;
      while (last > 1 && [0, 1, 2].every((c) => p[(first + last) * 3 + c] === p[(first + last - 1) * 3 + c])) last--;
      for (let k = 0; k <= last; k++) {
        along[(first + k) * 2] = k / last;
        along[(first + k) * 2 + 1] = line === 0 ? -1 : (line * 0.618) % 1;
        if (k > 0) index.push(first + k - 1, first + k);
      }
    }
    const material = this.material(FLOW_VERTEX, FLOW_FRAGMENT, { uAlpha: 0, uTime: 0 });
    const geometry = this.track(new BufferGeometry());
    geometry.setAttribute('position', new BufferAttribute(p, 3));
    geometry.setAttribute('aAlong', new BufferAttribute(along, 2));
    geometry.setIndex(index);
    this.parts.flows = { objects: [this.add(new LineSegments(geometry, material), 2)], material, arrival: 0 };
  }

  private adoptBackground(map: Texture): void {
    map.generateMipmaps = false;
    map.minFilter = map.magFilter = LinearFilter;
    this.track(map);
    const geometry = this.track(new SphereGeometry(LAST_SCATTERING_MPC, 96, 64));
    // Seen from outside, the far half is the wall behind everything and the near half a film in front.
    const half = (side: Side, near: number) => {
      const material = this.material(BACKGROUND_VERTEX, BACKGROUND_FRAGMENT, { uAlpha: 0, uNear: near }, side);
      material.uniforms.uMap = { value: map };
      return { objects: [this.add(new Mesh(geometry, material), near ? 7 : 1)], material, arrival: 0 };
    };
    this.parts.background = half(BackSide, 0);
    this.parts.backgroundNear = half(FrontSide, 1);
  }

  /** Fade and size everything for a view. True while something is still changing on its own. */
  setView(view: UniverseView): boolean {
    const { level, model, ly, pixelRatio, pxPerMpc, layers } = view;
    this.group.visible = level > 0.003;
    if (!this.group.visible) return false;
    let busy = false;
    const show = (name: keyof typeof this.parts, brightness: number): Uniforms | null => {
      const part = this.parts[name];
      if (!part) return null;
      if (part.arrival < 1) {
        part.arrival = Math.min(1, part.arrival + view.dt / 1.1);
        busy = true;
      }
      const alpha = level * brightness * ease(part.arrival);
      for (const object of part.objects) object.visible = alpha > 0.004;
      const uniforms = part.material.uniforms as Uniforms;
      uniforms.uAlpha.value = alpha;
      if (uniforms.uPixelRatio) uniforms.uPixelRatio.value = pixelRatio;
      if (uniforms.uPxPerMpc) uniforms.uPxPerMpc.value = pxPerMpc;
      return uniforms;
    };

    // Out where the surveys end their galaxies shrink to a knot, and give way to the quasars.
    const shrunk = rise(ly, 2.5e9, 14e9);
    const galaxies = layers.universeGalaxies ? 1 : 0;
    const mpc = ly / MPC_LY;
    // A phone packs the same crowd into a fraction of the room, so there each one gives less light.
    const room = Math.max(0.3, Math.min(1.5, (mpc * pxPerMpc) / pixelRatio / 420));
    // The faintest galaxy the survey would still see halfway to the edge of the view, up to its own reach.
    const faint = 11.75 - 25 - 5 * Math.log10(Math.max(0.2, Math.min(190, mpc * 0.62)));
    for (const name of ['near', 'far'] as const) {
      // A crowd of dots adds up, so each is held down as more of them share a pixel.
      const uniforms = show(name, galaxies * mix(1, 0.5, rise(ly, 3e8, 2e9)) * mix(1, 0.02, shrunk) * mix(1, Math.min(1, room), rise(ly, 2e7, 1.5e8)));
      if (!uniforms) continue;
      uniforms.uFaint.value = faint;
      uniforms.uSpark.value = mix(2.1, 1.35, rise(ly, 3e7, 8e8)) * mix(1, Math.min(1, room ** 0.35), rise(ly, 2e7, 1.5e8));
      uniforms.uPictures.value = model;
      uniforms.uFew.value = 1 - rise(ly, 6e6, 2.4e7);
    }
    // Clusters and the walls between them stand out by the light of all their galaxies together.
    const glow = show('glow', galaxies * rise(ly, 2.5e7, 1.2e8) * (1 - rise(ly, 2.2e9, 7e9)) * mix(0.04, 0.03, rise(ly, 3e8, 1.5e9)));
    if (glow) {
      glow.uFaint.value = faint;
      glow.uGlow.value = mix(26, 13, rise(ly, 1e8, 1.4e9)) * room;
    }
    if (this.portraits) {
      const alpha = level * galaxies * model * (1 - rise(ly, 6e7, 3e8)) * ease(this.parts.near?.arrival ?? 0);
      const u = this.portraits.uniforms as Uniforms;
      u.uPxPerMpc.value = pxPerMpc;
      u.uPixelRatio.value = pixelRatio;
      u.uAlpha.value = alpha;
      u.uHome.value = view.home;
      if (this.portraitStars) {
        const s = this.portraitStars.uniforms as Uniforms;
        s.uPxPerMpc.value = pxPerMpc;
        s.uPixelRatio.value = pixelRatio;
        s.uAlpha.value = alpha;
      }
      for (const mesh of this.portraitMeshes) mesh.visible = alpha > 0.004;
    }
    show('quasars', (layers.universeQuasars ? 1 : 0) * rise(ly, 5e8, 3e9) * mix(1, 0.5, rise(ly, 1e10, 4e10)) * Math.min(1, room ** 1.5));
    const flows = show('flows', (layers.universeFlows ? model : 0) * rise(ly, 2.5e7, 1.1e8) * (1 - rise(ly, 7e8, 2e9)) * 0.5 * Math.min(1, room));
    if (flows && flows.uAlpha.value > 0.004 && !this.still) {
      this.time += Math.min(0.1, view.dt);
      flows.uTime.value = this.time;
    }
    const wall = layers.universeBackground ? 1 : 0;
    show('background', wall * rise(ly, 3e9, 2.6e10));
    show('backgroundNear', wall * rise(ly, 2.2e10, 4.6e10));
    const marks = this.places.uniforms as Uniforms;
    marks.uAlpha.value = layers.universePlaces ? level * view.names : 0;
    marks.uReach.value = ly;
    marks.uPixelRatio.value = pixelRatio;
    return busy;
  }

  /** Name what is in view. Call once a frame, after `setView`. */
  placeLabels(project: UniverseProjector, width: number, height: number, view: UniverseView, reserved: readonly number[] = []): void {
    const { layers, ly } = view;
    const live = view.level * view.names > 0.05;
    this.labels.enabled = live;
    const fade = (view.level * view.names).toFixed(2);
    if (this.host.style.getPropertyValue('--sh-cosmic') !== fade) this.host.style.setProperty('--sh-cosmic', fade);
    const out = this.scratch;
    const inView = () => out[0] > -20 && out[0] < width + 20 && out[1] > -10 && out[1] < height + 10;
    this.labels.cap('cosmos', Math.round(Math.min(24, Math.max(7, (width * height) / 52_000))));
    UNIVERSE_PLACES.forEach((place, i) => {
      const [from, to] = UNIVERSE_WINDOW[place.tier];
      const at = this.placeAt;
      const picked = i === this.selected;
      const shown = live && layers.universePlaces && (picked || (ly >= from * 0.9 && ly <= to * 1.1));
      const ok = shown && project(at[i * 3], at[i * 3 + 1], at[i * 3 + 2], out);
      this.placeScreen[i * 2] = ok ? out[0] : Number.NaN;
      this.placeScreen[i * 2 + 1] = out[1];
      // A name stands clear of a galaxy big enough to have a shape. A cluster's own galaxies are its picture.
      const radius = place.kind === 'galaxy' ? Math.min(120, ((place.sizeMpc ?? 0) / 2) * out[2] * 0.7) : 0;
      this.labels.place(i, out[0], out[1], Math.max(5, radius), ok && layers.mapNames && !picked && i !== this.hovered && inView());
    });
    const home = live && project(0, 0, 0, out);
    this.labels.place(this.homeSlot, out[0], out[1], Math.max(5, Math.min(60, 0.016 * out[2])), home && inView());
    GUIDES.forEach((guide, i) => {
      const ok = live && layers.mapNames && ly >= guide.from && ly <= guide.to &&
        layers.universeGalaxies &&
        project(this.guideAt[i][0], this.guideAt[i][1], this.guideAt[i][2], out);
      this.labels.place(this.guideSlot + i, out[0], out[1], 0, ok && inView());
    });
    this.labels.commit(width, reserved);
    this.placeTag(this.selectedTag, this.selected);
    this.placeTag(this.hoverTag, this.hovered === this.selected ? -1 : this.hovered);
  }

  /** The place drawn nearest a point of the view, within `radius` pixels. */
  placeNear(x: number, y: number, radius: number): string | null {
    let best = -1;
    let bestD = radius * radius;
    for (let i = 0; i < UNIVERSE_PLACES.length; i++) {
      const d = (this.placeScreen[i * 2] - x) ** 2 + (this.placeScreen[i * 2 + 1] - y) ** 2;
      if (d < bestD) [best, bestD] = [i, d]; // NaN for a place not shown, which never wins
    }
    return best >= 0 ? UNIVERSE_PLACES[best].id : null;
  }

  select(id: string | null): void {
    this.selected = id ? UNIVERSE_PLACES.findIndex((place) => place.id === id) : -1;
  }

  hover(id: string | null): boolean {
    const next = id ? UNIVERSE_PLACES.findIndex((place) => place.id === id) : -1;
    if (next === this.hovered) return false;
    this.hovered = next;
    return true;
  }

  hide(): void {
    this.group.visible = false;
    if (this.labels.enabled) {
      this.labels.enabled = false;
      this.labels.commit(0);
    }
    this.placeScreen.fill(Number.NaN);
    this.selectedTag.style.display = this.hoverTag.style.display = 'none';
  }

  dispose(): void {
    this.disposed = true;
    this.labels.dispose();
    this.selectedTag.remove();
    this.hoverTag.remove();
    this.host.style.removeProperty('--sh-cosmic');
    this.group.removeFromParent();
    for (const d of this.disposables) d.dispose();
  }

  private placeTag(el: HTMLElement, index: number): void {
    const x = index >= 0 ? this.placeScreen[index * 2] : Number.NaN;
    if (Number.isNaN(x)) {
      if (el.style.display !== 'none') el.style.display = 'none';
      return;
    }
    const place = UNIVERSE_PLACES[index];
    if (el.dataset.place !== place.id) {
      el.dataset.place = place.id;
      el.lastElementChild!.textContent = `${place.name} · ${formatBig(place.mpc * MPC_LY)} ly`;
    }
    el.style.display = '';
    el.style.transform = `translate(${x.toFixed(1)}px,${this.placeScreen[index * 2 + 1].toFixed(1)}px)`;
  }

  private material(vertexShader: string, fragmentShader: string, values: Record<string, number>, side: Side = FrontSide): ShaderMaterial {
    return this.track(
      new ShaderMaterial({
        vertexShader,
        fragmentShader,
        side,
        uniforms: Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value }])),
        transparent: true,
        blending: AdditiveBlending,
        depthTest: false,
        depthWrite: false,
      }),
    );
  }

  private track<T extends { dispose(): void }>(x: T): T {
    this.disposables.push(x);
    return x;
  }

  private add<T extends Object3D>(object: T, order: number): T {
    object.frustumCulled = false;
    object.renderOrder = order;
    this.group.add(object);
    return object;
  }
}

const PORTRAIT_STAR_VERTEX = /* glsl */ `
uniform float uPxPerMpc;
uniform float uPixelRatio;
uniform float uAlpha;
/** How blue, how bright, and the radius of the galaxy it is in, Mpc. */
attribute vec3 aStar;
varying vec3 vColor;
void main() {
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  float px = 2.0 * aStar.z * uPxPerMpc / gl_Position.w / uPixelRatio;
  float shown = smoothstep(26.0, 150.0, px);
  gl_PointSize = shown > 0.0 ? uPixelRatio * (1.0 + 1.1 * aStar.y) : 0.0;
  vColor = mix(vec3(1.0, 0.80, 0.56), vec3(0.62, 0.79, 1.0), aStar.x) * (0.12 + 0.55 * aStar.y) * shown * uAlpha
    * smoothstep(0.01, 0.1, gl_Position.w);
}
`;

/** Ecliptic parsecs from the Sun to a place beyond the Galaxy, or null if there is none by that name. */
export function universePosition(id: string): Vec3 | null {
  const place = universePlaceById(id);
  return place ? galacticToEcliptic(galacticLonLat(place.l, place.b, place.mpc * 1e6)) : null;
}

const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: ArrayLike<number>, b: ArrayLike<number>) => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
const unit = (v: number[]) => {
  const length = Math.hypot(...v) || 1;
  return v.map((c) => c / length);
};
