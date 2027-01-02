import { AU_KM, TAU } from './constants';
import { type Basis, fromBasis, orbitBasis, spinAxis } from './frames';
import { type Elements, type Vec3, elementsAt, perifocalBasis, pointAtE, solveKepler } from './kepler';
import {
  MOON_ENLARGED_FACTOR,
  displayDistance,
  enlargedMoonOrbit,
  enlargedUnits,
  geoLerp,
  localScale,
} from './scale';
import type { Body, StarSystem } from './types';

export interface LayoutNode {
  body: Body;
  index: number;
  /** Index of the body this one orbits, or -1 for the primary. */
  parent: number;
  /** 0 for the primary, 1 for what orbits it, 2 for moons. */
  depth: number;
  children: number[];
  /** Spin axis in the system frame. */
  axis: Vec3;
  /** Local reference frame, or null for elements already in the system frame. */
  basis: Basis | null;
  /** Radius on the enlarged scale, before the per-system fit. */
  rho: number;
}

/** How to draw rings round a body: see {@link SystemLayout.surroundings}. */
export interface Surroundings {
  /** True radius out to which a ring is drawn at the scale of the body's moons, AU. Zero when it has none. */
  reachAu: number;
  /** Display radius, about the body, of the space that scale takes up. */
  extent: number;
  /** Display radius of a ring of true radius `r`, for rings within `reachAu`. */
  near(r: number): number;
  /** Where the point at a true offset from the body is on the system's map, relative to where the body is drawn. */
  far(x: number, y: number, z: number, out: { [k: number]: number }, o?: number): void;
}

export interface ScaleBlend {
  /** 0 = linear distances, 1 = logarithmic. */
  distance: number;
  /** 0 = true sizes, 1 = enlarged. */
  size: number;
}

/**
 * Where everything is, at one instant and one scale setting.
 *
 * Pure numbers, no rendering: the engine reads the typed arrays after each
 * `update`. All vectors are in the system frame; display units are AU-like.
 */
export class SystemLayout {
  readonly nodes: LayoutNode[] = [];
  readonly byId = new Map<string, number>();
  /** Knee of the log distance scale, AU: a quarter of the innermost orbit. */
  readonly d0: number;
  /** Largest apoapsis of anything orbiting the primary, AU. */
  readonly extentAu: number;
  /** Largest apoapsis among the planets alone, AU. */
  readonly planetExtentAu: number;

  /** True position relative to the parent, AU. */
  readonly rel: Float64Array;
  /** True position relative to the primary, AU. */
  readonly abs: Float64Array;
  /** Display position relative to the primary. */
  readonly pos: Float64Array;
  /** Display radius. */
  readonly radius: Float64Array;
  /** Display units per AU applied to this body's vector from its parent (moons only). */
  readonly orbitScale: Float64Array;
  /** Eccentric anomaly, radians. */
  readonly ecc: Float64Array;

  jd = Number.NaN;
  blend: ScaleBlend = { distance: 0, size: 0 };
  /** Display units per enlarged-scale unit, fitted so neighbours do not overlap. */
  enlargement = 0;

  private readonly elements: Elements[];
  private readonly P: Vec3[];
  private readonly Q: Vec3[];
  private fitCache = { blend: -1, value: 0 };
  /** Room to work in for `positionOf`. */
  private readonly alone: { el: Elements; P: Vec3; Q: Vec3 } = { el: { a: 0, e: 0, i: 0, node: 0, peri: 0, M: 0 }, P: [1, 0, 0], Q: [0, 1, 0] };

  constructor(readonly system: StarSystem) {
    // Parents before children, so one forward pass resolves the hierarchy.
    const pending = [...system.bodies];
    const place = (body: Body, parent: number) => {
      const index = this.nodes.length;
      const parentNode = parent >= 0 ? this.nodes[parent] : undefined;
      const node: LayoutNode = {
        body,
        index,
        parent,
        depth: parentNode ? parentNode.depth + 1 : 0,
        children: [],
        axis: spinAxis(body.poleRaDec, body.rotationHours),
        basis: null,
        rho: enlargedUnits(body.radiusKm),
      };
      if (parentNode) {
        parentNode.children.push(index);
        if (body.orbit) node.basis = orbitBasis(body.orbit.plane, parentNode.axis);
      }
      this.nodes.push(node);
      this.byId.set(body.id, index);
      for (const child of pending.filter((b) => b.parentId === body.id)) place(child, index);
    };
    const primary = pending.find((b) => b.parentId === null) ?? pending[0];
    if (primary) place(primary, -1);
    // Anything whose parent is missing hangs off the primary rather than vanishing.
    for (const orphan of pending) if (!this.byId.has(orphan.id)) place(orphan, 0);

    const n = this.nodes.length;
    this.rel = new Float64Array(n * 3);
    this.abs = new Float64Array(n * 3);
    this.pos = new Float64Array(n * 3);
    this.radius = new Float64Array(n);
    this.orbitScale = new Float64Array(n).fill(1);
    this.ecc = new Float64Array(n);
    this.elements = this.nodes.map(() => ({ a: 0, e: 0, i: 0, node: 0, peri: 0, M: 0 }));
    this.P = this.nodes.map(() => [1, 0, 0]);
    this.Q = this.nodes.map(() => [0, 1, 0]);

    let inner = Infinity;
    let extent = 0;
    let planetExtent = 0;
    for (const node of this.nodes) {
      const o = node.body.orbit;
      if (node.depth !== 1 || !o) continue;
      inner = Math.min(inner, o.a * (1 - o.e));
      extent = Math.max(extent, o.a * (1 + o.e));
      if (node.body.kind === 'planet') planetExtent = Math.max(planetExtent, o.a * (1 + o.e));
    }
    for (const region of system.regions) extent = Math.max(extent, region.outerAu);
    this.d0 = Number.isFinite(inner) ? inner / 4 : 0.1;
    this.extentAu = extent || 1;
    this.planetExtentAu = planetExtent || this.extentAu;
  }

  get count(): number {
    return this.nodes.length;
  }

  indexOf(id: string): number {
    return this.byId.get(id) ?? -1;
  }

  /** Display distance for a true distance from the primary, at the current blend. */
  display(dAu: number): number {
    return displayDistance(dAu, this.d0, this.blend.distance);
  }

  /** True distance of a body from the primary, AU. */
  trueDistanceOf(index: number): number {
    const o = index * 3;
    return Math.hypot(this.abs[o], this.abs[o + 1], this.abs[o + 2]);
  }

  /** Instantaneous centre-to-centre distances from each body's own parent. */
  parentDistancesAu(): Record<string, number> {
    const distances: Record<string, number> = Object.create(null);
    for (const { body, index } of this.nodes) {
      if (!body.orbit) continue;
      const offset = index * 3;
      distances[body.id] = Math.hypot(this.rel[offset], this.rel[offset + 1], this.rel[offset + 2]);
    }
    return distances;
  }

  /** Evaluate only the ephemeris for physics substeps, without any visual scaling. */
  updatePositions(jd: number): void {
    this.jd = jd;
    const { nodes, rel, abs, ecc } = this;
    for (const node of nodes) {
      const o = node.index * 3;
      const orbit = node.body.orbit;
      if (orbit && node.parent >= 0) {
        const el = elementsAt(orbit, jd, this.elements[node.index]);
        perifocalBasis(el, this.P[node.index], this.Q[node.index]);
        const E = solveKepler(el.M, el.e);
        ecc[node.index] = E;
        pointAtE(el, this.P[node.index], this.Q[node.index], E, rel, o);
        if (node.basis) fromBasis(node.basis, rel, o);
      } else {
        rel[o] = rel[o + 1] = rel[o + 2] = 0;
      }
      const p = node.parent * 3;
      abs[o] = (node.parent >= 0 ? abs[p] : 0) + rel[o];
      abs[o + 1] = (node.parent >= 0 ? abs[p + 1] : 0) + rel[o + 1];
      abs[o + 2] = (node.parent >= 0 ? abs[p + 2] : 0) + rel[o + 2];
    }
  }

  /**
   * Where one body is at `jd`, AU from the primary: what `updatePositions` writes to `abs` for it, to the last bit.
   * It works out that body and what it goes round, and leaves the layout as it stands.
   */
  positionOf(index: number, jd: number): Vec3 {
    const node = this.nodes[index];
    const at: Vec3 = [0, 0, 0];
    if (node.parent < 0) return at;
    const orbit = node.body.orbit;
    if (orbit) {
      const { el, P, Q } = this.alone;
      elementsAt(orbit, jd, el);
      perifocalBasis(el, P, Q);
      pointAtE(el, P, Q, solveKepler(el.M, el.e), at);
      if (node.basis) fromBasis(node.basis, at);
    }
    const about = this.positionOf(node.parent, jd);
    return [about[0] + at[0], about[1] + at[1], about[2] + at[2]];
  }

  update(jd: number, blend: ScaleBlend): void {
    this.updatePositions(jd);
    this.blend = blend;
    const { nodes, rel, abs, pos, radius, orbitScale } = this;

    const s = (this.enlargement = this.fitEnlargement(blend.distance));
    // Distance from the primary of the depth-1 ancestor: sets the local scale for a whole moon system.
    const anchor = new Float64Array(nodes.length);
    for (const node of nodes) {
      const i = node.index;
      const o = i * 3;
      if (node.depth === 0) {
        pos[o] = pos[o + 1] = pos[o + 2] = 0;
        anchor[i] = 0;
      } else if (node.depth === 1) {
        const d = Math.hypot(abs[o], abs[o + 1], abs[o + 2]);
        const k = d > 0 ? displayDistance(d, this.d0, blend.distance) / d : 1;
        pos[o] = abs[o] * k;
        pos[o + 1] = abs[o + 1] * k;
        pos[o + 2] = abs[o + 2] * k;
        anchor[i] = d;
      } else {
        anchor[i] = anchor[node.parent];
      }

      const local = localScale(anchor[i], this.d0, blend.distance);
      const trueRadius = (node.body.radiusKm / AU_KM) * local;
      const enlarged = Math.max(trueRadius, node.rho * s * (node.depth >= 2 ? MOON_ENLARGED_FACTOR : 1));
      radius[i] = geoLerp(trueRadius, enlarged, blend.size);

      if (node.depth >= 2) {
        const parent = nodes[node.parent];
        const a = node.body.orbit?.a ?? 0;
        let scale = local;
        if (a > 0 && blend.size > 0) {
          const parentEnlarged = Math.max(
            (parent.body.radiusKm / AU_KM) * local,
            parent.rho * s * (parent.depth >= 2 ? MOON_ENLARGED_FACTOR : 1),
          );
          const enlargedScale =
            (parentEnlarged * enlargedMoonOrbit(a * AU_KM, parent.body.radiusKm)) / a;
          scale = geoLerp(local, Math.max(local, enlargedScale), blend.size);
        }
        orbitScale[i] = scale;
        const p = node.parent * 3;
        pos[o] = pos[p] + rel[o] * scale;
        pos[o + 1] = pos[p + 1] + rel[o + 1] * scale;
        pos[o + 2] = pos[p + 2] + rel[o + 2] * scale;
      }
    }
  }

  /**
   * How to draw rings of true radius round a body. Call after `update`.
   *
   * No one map serves every ring. A ring no wider than the body's own moon
   * system is drawn at the scale its moons are drawn at, so a ring at a
   * moon's distance passes through that moon, enlarged or not: `near` gives
   * its display radius, a circle about the body. A wider ring is traced
   * through the map of the whole system with `far`, so it passes through
   * whatever else lies that far away; on a logarithmic map it is no longer a
   * circle. With sizes enlarged the two disagree about the space just outside
   * the moons, so a wide ring that would fall inside `extent` should be left out.
   *
   * `edgeAu` is where the system's own map hands over to a linear one.
   */
  surroundings(index: number, edgeAu = Infinity): Surroundings {
    const { nodes, abs, pos, rel, d0 } = this;
    const { distance, size } = this.blend;
    const node = nodes[index];
    const i3 = index * 3;
    const far: Surroundings['far'] = (x, y, z, out, o = 0) => {
      const [px, py, pz] = [abs[i3] + x, abs[i3 + 1] + y, abs[i3 + 2] + z];
      const d = Math.hypot(px, py, pz);
      const f = d > 0 ? displayDistance(d, d0, distance, edgeAu) / d : 1;
      out[o] = px * f - pos[i3];
      out[o + 1] = py * f - pos[i3 + 1];
      out[o + 2] = pz * f - pos[i3 + 2];
    };
    /** How far the moons of a body reach from it, AU. */
    const moons = (of: LayoutNode) => {
      let reach = 0;
      for (const c of of.children) {
        const o = nodes[c].body.orbit;
        if (o) reach = Math.max(reach, o.a * (1 + o.e));
      }
      return reach;
    };
    const drawn = 1.3 * this.radius[index];

    if (node.depth >= 2) {
      // A moon's close surroundings are its planet's moon system, at the scale its own orbit is drawn at.
      const scale = this.orbitScale[index];
      const reachAu = 1.2 * (Math.hypot(rel[i3], rel[i3 + 1], rel[i3 + 2]) + moons(nodes[node.parent]));
      return { reachAu, extent: Math.max(drawn, reachAu * scale), near: (r) => r * scale, far };
    }

    const local =
      node.depth === 0 ? 1 : localScale(Math.hypot(abs[i3], abs[i3 + 1], abs[i3 + 2]), d0, distance);
    const radiusKm = node.body.radiusKm;
    const enlarged = Math.max((radiusKm / AU_KM) * local, node.rho * this.enlargement);
    // Display units per AU at a true distance from the body, the way its moons' orbits are scaled.
    const near = (r: number) =>
      r *
      (size > 0
        ? geoLerp(local, Math.max(local, (enlarged * enlargedMoonOrbit(r * AU_KM, radiusKm)) / r), size)
        : local);
    const reachAu = node.depth === 0 ? 0 : 1.2 * moons(node);
    return { reachAu, extent: Math.max(drawn, reachAu > 0 ? near(reachAu) : 0), near, far };
  }

  /**
   * One revolution of a body's orbit as a closed polyline in display space,
   * relative to the body's own display position. Vertex 0 is the body, so the
   * line passes exactly through it and stays precise in close-ups; later
   * vertices run ahead of it along the direction of motion.
   *
   * `out` needs `(segments + 1) * 3` entries. Call after `update`.
   */
  orbitPolyline(index: number, segments: number, out: Float32Array): void {
    const node = this.nodes[index];
    const el = this.elements[index];
    const P = this.P[index];
    const Q = this.Q[index];
    const o = index * 3;
    const E0 = this.ecc[index];
    const { rel, pos } = this;
    const tmp: Vec3 = [0, 0, 0];
    const scale = this.orbitScale[index];
    for (let k = 0; k <= segments; k++) {
      pointAtE(el, P, Q, E0 + (k / segments) * TAU, tmp);
      if (node.basis) fromBasis(node.basis, tmp);
      const w = k * 3;
      if (node.depth === 1) {
        const d = Math.hypot(tmp[0], tmp[1], tmp[2]);
        const f = d > 0 ? displayDistance(d, this.d0, this.blend.distance) / d : 1;
        out[w] = tmp[0] * f - pos[o];
        out[w + 1] = tmp[1] * f - pos[o + 1];
        out[w + 2] = tmp[2] * f - pos[o + 2];
      } else {
        out[w] = (tmp[0] - rel[o]) * scale;
        out[w + 1] = (tmp[1] - rel[o + 1]) * scale;
        out[w + 2] = (tmp[2] - rel[o + 2]) * scale;
      }
    }
  }

  /** How far a body's moon system reaches, in display units from the body's centre. */
  moonSystemRadius(index: number): number {
    const node = this.nodes[index];
    let reach = 0;
    for (const c of node.children) {
      const o = this.nodes[c].body.orbit;
      if (o) reach = Math.max(reach, o.a * (1 + o.e) * this.orbitScale[c] + this.radius[c]);
    }
    return reach;
  }

  /**
   * Fit of the enlarged size scale: the largest factor at which the primary
   * stays inside the first orbit and neighbouring planets, each with its
   * whole moon system, stay clear of one another.
   */
  private fitEnlargement(distanceBlend: number): number {
    if (this.fitCache.blend === distanceBlend) return this.fitCache.value;
    const primary = this.nodes[0];
    const D = (d: number) => displayDistance(d, this.d0, distanceBlend);

    const orbiting = this.nodes.filter((n) => n.depth === 1 && n.body.orbit);
    let planets = orbiting.filter((n) => n.body.kind === 'planet' && n.body.orbit!.e < 0.4);
    if (planets.length === 0) planets = orbiting;
    planets.sort((x, y) => x.body.orbit!.a - y.body.orbit!.a);

    let s: number;
    if (!primary || planets.length === 0) {
      // Nothing to collide with: five times true size reads well.
      s = primary ? (5 * primary.body.radiusKm) / AU_KM / Math.max(primary.rho, 1e-6) : 1;
    } else {
      const reach = (n: LayoutNode) => n.rho * this.moonReach(n);
      const first = planets[0].body.orbit!;
      s = (0.8 * D(first.a * (1 - first.e))) / (primary.rho + reach(planets[0]));
      for (let k = 0; k + 1 < planets.length; k++) {
        const inner = planets[k].body.orbit!;
        const outer = planets[k + 1].body.orbit!;
        const gap = D(outer.a * (1 - outer.e)) - D(inner.a * (1 + inner.e));
        if (gap > 0) s = Math.min(s, (0.9 * gap) / (reach(planets[k]) + reach(planets[k + 1])));
      }
    }
    this.fitCache = { blend: distanceBlend, value: s };
    return s;
  }

  /** Reach of a body's enlarged moon system, in units of the body's own enlarged radius. */
  private moonReach(node: LayoutNode): number {
    let reach = 1;
    for (const c of node.children) {
      const moon = this.nodes[c];
      const o = moon.body.orbit;
      if (!o) continue;
      const orbit = enlargedMoonOrbit(o.a * AU_KM, node.body.radiusKm) * (1 + o.e);
      reach = Math.max(reach, orbit + (MOON_ENLARGED_FACTOR * moon.rho) / Math.max(node.rho, 1e-6));
    }
    return reach;
  }
}
