/**
 * The star systems around the one being viewed.
 *
 * One set of points does two jobs. From inside a system the neighbours are so
 * far away that they are simply its sky: each in its true direction, as bright
 * as it really looks from there. Pull the camera back by light years and the
 * same points become a map, sized by how luminous each star actually is.
 * `setView` blends between the two, so nothing is swapped on the way out.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  Line,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Points,
  ShaderMaterial,
  Vector3,
} from 'three';

import { LY_AU, PC_AU } from '../lib/astro/constants';
import { apparentMag } from '../lib/astro/stars';
import type { StarField } from '../lib/astro/types';

/** Stars that can carry a label. The rest are named on hover. */
const MAX_LABELS = 420;
/** Nearest stars that get a stalk down to the reference plane. */
const MAX_STALKS = 140;
const RING_LY = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000];
/** Brightness assumed where a catalogue has no photometry: in practice a brown dwarf. */
const UNKNOWN_ABS_MAG = 17;

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** A name people use, as opposed to a catalogue number. */
const isProperName = (name: string) =>
  !/^(GJ|Gl|HD|HIP|HR|LHS|LP|LTT|NLTT|L|G|TOI|TIC|KOI|KIC|EPIC|2MASS|WISE|Gaia|TYC|BD|CD|SCR|UPM|PM)[\s+-]?\d/i.test(name);

const VERTEX = /* glsl */ `
uniform float uMix;
uniform float uOpacity;
uniform float uPixelRatio;
uniform vec3 uTarget;
uniform float uReach;
uniform float uRangeAu;
attribute float aDistanceAu;
uniform float uShrink;
uniform float uCompress;
attribute float aSky;
attribute float aMap;
attribute vec3 aColor;
varying vec3 vColor;
varying float vAlpha;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  float size = mix(aSky, aMap * uShrink, uMix);
  // Below the smallest dot that can be drawn, a star gets dimmer rather than smaller.
  float drawn = max(size, 1.7);
  vAlpha = uOpacity * min(1.0, (size * size) / (drawn * drawn) + 0.05);
  // On the map, faint stars step back, and so does everything well outside
  // the stretch of space being looked at: a perspective view would otherwise
  // pile the whole catalogue, near and far, onto the same patch of screen.
  float faint = 0.42 + 0.58 * clamp((aMap - 1.8) / 4.2, 0.0, 1.0);
  float outside = smoothstep(1.0, 2.3, distance(position, uTarget) / uReach);
  vAlpha *= mix(1.0, faint * mix(1.0, 0.14, outside), uMix);
  // A logarithmic scale folds every neighbour into one shell wrapped around the
  // system. The half of it on the camera's side would hide what it encloses,
  // so that half is drawn faintly. (The camera target is one unit away.)
  float inFront = smoothstep(-1.0, -0.78, mvPosition.z);
  vAlpha *= mix(1.0, 0.16, inFront * uCompress * uMix) * (1.0 - 0.3 * uCompress * uMix);
  // The sprite is wider than the star's disc, to leave room for a soft halo.
  float beyond = smoothstep(1.0, 1.8, aDistanceAu / uRangeAu);
  vAlpha *= 1.0 - 0.94 * beyond * uMix * uCompress;
  gl_PointSize = drawn * 2.6 * uPixelRatio;
  vColor = aColor;
  #include <logdepthbuf_vertex>
}
`;

const FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  #include <logdepthbuf_fragment>
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float core = smoothstep(0.42, 0.26, r);
  float halo = pow(1.0 - r, 2.4) * 0.38;
  gl_FragColor = vec4(vColor * (core + halo) * vAlpha, 1.0);
  #include <colorspace_fragment>
}
`;

export interface StarLabel {
  /** Index into the field. */
  star: number;
  text: string;
  kind: 'neighbour' | 'neighbour-host' | 'sol';
  /** Planet count, for systems that have any. */
  badge?: string;
  priority: number;
}

export class StarFieldLayer {
  readonly group = new Group();
  readonly count: number;
  readonly ids: string[];
  readonly names: string[];
  readonly planets: number[];
  /** True distance from the viewed system, AU. */
  readonly distAu: Float64Array;
  /** Display position in the system frame; rewritten by `remap`. */
  readonly pos: Float32Array;
  /** Drawn diameter on the map, CSS pixels. */
  readonly mapPx: Float32Array;
  /** Where Sol is in the field, or -1 when Sol is the system being viewed. */
  readonly solIndex: number;
  /** Distance to the nearest neighbour, AU. */
  readonly nearestAu: number;
  /** Distance to the farthest neighbour drawn, AU. Sol is always one of them, so the map always reaches home. */
  readonly extentAu: number;
  /** Stars that carry a label, most notable first. */
  readonly labels: StarLabel[];
  /** Range rings around the viewed system: true radius in AU and what to call it. */
  readonly rings: { line: LineLoop; au: number; text: string }[] = [];

  private readonly dir: Float32Array;
  private readonly material: ShaderMaterial;
  private readonly points: Points;
  private readonly stalks: LineSegments;
  private readonly stalkCount: number;
  /** Display distance of the farthest star that has a stalk: the size of the close neighbourhood. */
  private closeReach = 1;
  /** Stalk colours at full strength: top r, g, b then foot r, g, b. */
  private readonly stalkBase: Float32Array;
  private readonly solLine: Line | null = null;
  private readonly disposables: { dispose(): void }[] = [];

  /** `circle` is a unit circle in the reference plane, shared with the engine's other rings. */
  constructor(field: StarField, circle: BufferGeometry) {
    const n = field.ids.length;
    this.count = n;
    this.ids = field.ids;
    this.names = field.names;
    this.planets = field.planets;
    this.distAu = new Float64Array(n);
    this.dir = new Float32Array(n * 3);
    this.pos = new Float32Array(n * 3);
    this.mapPx = new Float32Array(n);
    this.solIndex = field.focus === 'sol' ? -1 : field.ids.indexOf('sol');

    const sky = new Float32Array(n);
    const colors = new Float32Array(n * 3);
    const color = new Color();
    let nearest = Infinity;
    let extent = 0;
    for (let i = 0; i < n; i++) {
      const x = field.positions[i * 3];
      const y = field.positions[i * 3 + 1];
      const z = field.positions[i * 3 + 2];
      const pc = Math.max(Math.hypot(x, y, z), 1e-9);
      this.distAu[i] = pc * PC_AU;
      this.dir[i * 3] = x / pc;
      this.dir[i * 3 + 1] = y / pc;
      this.dir[i * 3 + 2] = z / pc;
      nearest = Math.min(nearest, this.distAu[i]);
      extent = Math.max(extent, this.distAu[i]);

      const absMag = field.absMags[i] ?? UNKNOWN_ABS_MAG;
      sky[i] = clamp(5.4 - 0.52 * apparentMag(absMag, pc), 0.45, 7.5);
      this.mapPx[i] = clamp(8.8 - 0.52 * absMag, 1.8, 10.5);
      color.set(field.colors[i] || '#ffffff');
      colors[i * 3] = color.r;
      colors[i * 3 + 1] = color.g;
      colors[i * 3 + 2] = color.b;
    }
    this.nearestAu = Number.isFinite(nearest) ? nearest : PC_AU;
    this.extentAu = Math.max(extent, this.nearestAu);

    // ── Points ────────────────────────────────────────────────────────────
    const geometry = this.track(new BufferGeometry());
    geometry.setAttribute('position', new BufferAttribute(this.pos, 3));
    geometry.setAttribute('aDistanceAu', new BufferAttribute(new Float32Array(this.distAu), 1));
    geometry.setAttribute('aSky', new BufferAttribute(sky, 1));
    geometry.setAttribute('aMap', new BufferAttribute(this.mapPx, 1));
    geometry.setAttribute('aColor', new BufferAttribute(colors, 3));
    this.material = this.track(
      new ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          uMix: { value: 0 },
          uOpacity: { value: 0 },
          uPixelRatio: { value: 1 },
          uTarget: { value: new Vector3() },
          uReach: { value: 1 },
          uRangeAu: { value: 1 },
          uShrink: { value: 1 },
          uCompress: { value: 0 },
        },
        blending: AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.points = new Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.group.add(this.points);

    // ── Stalks: where each nearby star stands above or below the plane ────
    this.stalkCount = Math.min(n, MAX_STALKS);
    const stalkGeometry = this.track(new BufferGeometry());
    stalkGeometry.setAttribute('position', new BufferAttribute(new Float32Array(this.stalkCount * 6), 3));
    this.stalkBase = new Float32Array(this.stalkCount * 6);
    for (let i = 0; i < this.stalkCount; i++) {
      for (let c = 0; c < 3; c++) {
        this.stalkBase[i * 6 + c] = colors[i * 3 + c] * 0.75;
        this.stalkBase[i * 6 + 3 + c] = colors[i * 3 + c] * 0.12;
      }
    }
    stalkGeometry.setAttribute('color', new BufferAttribute(new Float32Array(this.stalkCount * 6), 3));
    this.stalks = new LineSegments(
      stalkGeometry,
      this.track(
        new LineBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0,
          blending: AdditiveBlending,
          depthWrite: false,
        }),
      ),
    );
    this.stalks.frustumCulled = false;
    this.group.add(this.stalks);

    // ── Range rings, in light years ───────────────────────────────────────
    for (const ly of RING_LY) {
      const au = ly * LY_AU;
      if (au < this.nearestAu * 0.3 || au > this.extentAu * 1.02) continue;
      const line = new LineLoop(
        circle,
        this.track(
          new LineBasicMaterial({
            color: '#8fa3bf',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
        ),
      );
      line.frustumCulled = false;
      this.group.add(line);
      this.rings.push({ line, au, text: `${ly.toLocaleString('en-US')} ly` });
    }

    // ── The way home ──────────────────────────────────────────────────────
    if (this.solIndex >= 0) {
      const lineGeometry = this.track(new BufferGeometry());
      lineGeometry.setAttribute('position', new BufferAttribute(new Float32Array(6), 3));
      this.solLine = new Line(
        lineGeometry,
        this.track(
          new LineBasicMaterial({
            color: '#52a8ff',
            transparent: true,
            opacity: 0,
            blending: AdditiveBlending,
            depthWrite: false,
          }),
        ),
      );
      this.solLine.frustumCulled = false;
      this.group.add(this.solLine);
    }

    this.labels = this.chooseLabels(field);
  }

  /**
   * Re-place everything for a distance scale: `display` maps a true distance
   * in AU to how far from the system's centre it is drawn.
   */
  remap(display: (au: number) => number): void {
    const { pos, dir, distAu } = this;
    for (let i = 0; i < this.count; i++) {
      const r = display(distAu[i]);
      pos[i * 3] = dir[i * 3] * r;
      pos[i * 3 + 1] = dir[i * 3 + 1] * r;
      pos[i * 3 + 2] = dir[i * 3 + 2] * r;
    }
    this.points.geometry.getAttribute('position').needsUpdate = true;
    this.closeReach = this.stalkCount > 0 ? display(distAu[this.stalkCount - 1]) : 1;

    const stalk = this.stalks.geometry.getAttribute('position') as BufferAttribute;
    const out = stalk.array as Float32Array;
    for (let i = 0; i < this.stalkCount; i++) {
      out[i * 6] = pos[i * 3];
      out[i * 6 + 1] = pos[i * 3 + 1];
      out[i * 6 + 2] = pos[i * 3 + 2];
      out[i * 6 + 3] = pos[i * 3];
      out[i * 6 + 4] = pos[i * 3 + 1];
      out[i * 6 + 5] = 0;
    }
    stalk.needsUpdate = true;

    for (const ring of this.rings) ring.line.scale.setScalar(display(ring.au));

    if (this.solLine) {
      const attr = this.solLine.geometry.getAttribute('position') as BufferAttribute;
      const s = this.solIndex * 3;
      attr.setXYZ(1, pos[s], pos[s + 1], pos[s + 2]);
      attr.needsUpdate = true;
    }
  }

  /**
   * @param map 0 inside the system (the neighbours are its sky) to 1 out among them (a map).
   * @param opacity overall fade, for arriving after the first frame.
   * @param target what the camera is looking at, display position in the system frame.
   * @param reach how far from the target the view extends, display units.
   * @param compress 0 with distances to scale, 1 with them logarithmic.
   */
  setView(
    map: number,
    opacity: number,
    pixelRatio: number,
    target: ArrayLike<number>,
    reach: number,
    compress: number,
    rangeAu: number,
  ): void {
    const u = this.material.uniforms;
    u.uMix.value = map;
    u.uOpacity.value = opacity;
    u.uPixelRatio.value = pixelRatio;
    (u.uTarget.value as Vector3).set(target[0], target[1], target[2]);
    u.uReach.value = reach;
    u.uRangeAu.value = rangeAu;
    // How much of the view the close neighbourhood fills. Pulled far back, thousands of
    // stars share the screen: each is drawn smaller, and the stalks, which only read
    // when they are spread out, bow out.
    const close = this.closeReach / reach;
    // Compressed, the whole catalogue is on screen at once, so it gets the same treatment.
    u.uShrink.value = Math.min(1, Math.max(0.6, Math.pow(close, 0.3))) * (1 - 0.32 * compress);
    u.uCompress.value = compress;
    // A stalk measures height above the plane, which a compressed scale no longer shows.
    const spread = Math.min(1, Math.max(0, (close - 0.3) / 0.4)) * (1 - compress);
    const aid = map * opacity;
    this.stalks.visible = aid * spread > 0.01;
    (this.stalks.material as LineBasicMaterial).opacity = aid * 0.55 * spread * spread * (3 - 2 * spread);
    if (this.stalks.visible) {
      // Stalks only for the stars in the stretch of space being looked at.
      const attr = this.stalks.geometry.getAttribute('color') as BufferAttribute;
      const out = attr.array as Float32Array;
      const { pos, stalkBase } = this;
      for (let i = 0; i < this.stalkCount; i++) {
        const d = Math.hypot(pos[i * 3] - target[0], pos[i * 3 + 1] - target[1], pos[i * 3 + 2] - target[2]) / reach;
        const t = Math.min(1, Math.max(0, (d - 0.62) / 0.36));
        const keep = 1 - t * t * (3 - 2 * t);
        for (let c = 0; c < 6; c++) out[i * 6 + c] = stalkBase[i * 6 + c] * keep;
      }
      attr.needsUpdate = true;
    }
    for (const ring of this.rings) {
      ring.line.visible = aid > 0.01;
      (ring.line.material as LineBasicMaterial).opacity = aid * 0.26;
    }
    if (this.solLine) {
      this.solLine.visible = aid > 0.01;
      (this.solLine.material as LineBasicMaterial).opacity = aid * 0.4;
    }
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }

  private track<T extends { dispose(): void }>(x: T): T {
    this.disposables.push(x);
    return x;
  }

  /**
   * Which stars get a label, and in what order they win space. The nearest
   * always do, and so do the brightest however far, since those are the
   * ones people know; names beat catalogue numbers, and systems with planets
   * are places to go.
   */
  private chooseLabels(field: StarField): StarLabel[] {
    const n = this.count;
    const byBrightness = Array.from({ length: n }, (_, i) => i).sort(
      (a, b) => (field.absMags[a] ?? UNKNOWN_ABS_MAG) - (field.absMags[b] ?? UNKNOWN_ABS_MAG),
    );
    const brightnessRank = new Int32Array(n);
    byBrightness.forEach((star, rank) => (brightnessRank[star] = rank));

    const scored = Array.from({ length: n }, (_, star) => {
      if (star === this.solIndex) return { star, score: -1 };
      let score = Math.min(star + 1, 2.5 * brightnessRank[star] + 8);
      if (isProperName(field.names[star])) score *= 0.45;
      if (field.planets[star] > 0) score *= 0.6;
      // Among near equals the more luminous star is the better known one.
      score *= clamp(0.4 + 0.05 * (field.absMags[star] ?? UNKNOWN_ABS_MAG), 0.35, 1.25);
      return { star, score };
    }).sort((a, b) => a.score - b.score);

    return scored.slice(0, MAX_LABELS).map(({ star }, rank) => ({
      star,
      text: field.names[star],
      kind: star === this.solIndex ? 'sol' : field.planets[star] > 0 ? 'neighbour-host' : 'neighbour',
      badge: field.planets[star] > 0 && star !== this.solIndex ? String(field.planets[star]) : undefined,
      priority: 10 + rank / MAX_LABELS,
    }));
  }
}
