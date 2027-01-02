/**
 * The one shape every star system takes, whether it is bundled (Sol) or read
 * from the database. Plain JSON: it crosses the server boundary as is.
 *
 * Frame: positions are in the system's reference frame, right-handed, with
 * +z along the reference plane's north. For Sol that is the J2000 ecliptic.
 */

/** `lagrange`: an empty balance point that moves with a world. Only the flight
 * games have them: see `lib/flight/lagrange.ts`. */
export type BodyKind = 'star' | 'planet' | 'dwarf-planet' | 'moon' | 'comet' | 'lagrange';

/** Drives the procedural surface; colours come from the body itself. */
export type BodyLook = 'star' | 'rocky' | 'cloudy' | 'terra' | 'banded' | 'icy';

/**
 * How much of an orbit is measured.
 * - `elements`: a published solution or ephemeris fit with a known epoch.
 * - `phase-illustrative`: position along the orbit is illustrative. See `Body.estimated` for other assumptions.
 * - `estimated`: one or more elements were derived or assumed (see `Body.estimated`).
 */
export type OrbitQuality = 'elements' | 'phase-illustrative' | 'estimated';

export interface Orbit {
  /** Epoch of the elements, Julian date. */
  epochJd: number;
  /** Semi-major axis, AU. */
  a: number;
  /** Eccentricity. */
  e: number;
  /** Inclination to the reference plane, degrees. */
  i: number;
  /** Longitude of the ascending node, degrees. */
  node: number;
  /** Argument of periapsis, degrees. */
  peri: number;
  /** Mean anomaly at epoch before any periodic corrections, degrees. */
  m0: number;
  /** Rate of mean anomaly (relative to periapsis), degrees per day. */
  n: number;
  /** Periodic corrections to mean anomaly, in degrees. */
  anomalyTerms?: { amplitude: number; phase: number; periodDays: number }[];
  /** Secular rates per Julian century (a in AU, angles in degrees). */
  rates?: { a?: number; e?: number; i?: number; node?: number; peri?: number };
  /** Reference plane, optionally a local Laplace plane specified by its J2000 pole. */
  plane: 'system' | 'parent-equator' | { poleRaDec: [number, number] };
  quality: OrbitQuality;
  /** Source and range for this orbit when more specific than the system credit. */
  source?: string;
}

export interface Body {
  /** Unique within the system, URL-safe. */
  id: string;
  name: string;
  kind: BodyKind;
  /** Body this one orbits; null for the primary. */
  parentId: string | null;
  radiusKm: number;
  massKg?: number;
  orbit?: Orbit;
  /** North pole, J2000 right ascension and declination in degrees (IAU convention). */
  poleRaDec?: [number, number];
  /** Sidereal rotation period in hours; negative for retrograde. */
  rotationHours?: number;
  look: BodyLook;
  color: string;
  /** Second surface colour (bands, mottling). */
  color2?: string;
  /** `line`: how far out between the two their edge shows as a line, for a place in their own plane.
   * `inside`: the stations circle outside them as it is, and are not moved out for them. */
  rings?: { innerKm: number; outerKm: number; line?: number; inside?: boolean };
  /** How far out the stations of a Lagrange point circle it, km. */
  haloKm?: number;
  /** Effective (stars) or equilibrium (planets) temperature, kelvin. */
  tempK?: number;
  spectralType?: string;
  note?: string;
  /** Names of fields that were derived or assumed rather than measured. */
  estimated?: string[];
  discovery?: { year?: number; method?: string; facility?: string };
}

/** A population too numerous to list body by body: a belt, a cloud, or a boundary. */
export interface Region {
  id: string;
  name: string;
  /** `belt`: flattened ring. `shell`: spherical cloud. `boundary`: a single radius. */
  kind: 'belt' | 'shell' | 'boundary';
  innerAu: number;
  outerAu: number;
  /** Belts: typical orbital inclination spread, degrees. */
  spreadDeg?: number;
  /** How many particles to draw. Purely visual. */
  particles: number;
  color: string;
  note?: string;
}

export interface SystemSource {
  /** Adapter id, e.g. `builtin` or `nasa-exoplanet-archive`. */
  id: string;
  name: string;
  url?: string;
}

export interface StarSystem {
  id: string;
  name: string;
  bodies: Body[];
  regions: Region[];
  /** Position on the sky and distance from Sol, where known. */
  raDeg?: number;
  decDeg?: number;
  distancePc?: number;
  /** Stars in the system, which can exceed the stars we have data to draw. */
  starCount?: number;
  source: SystemSource;
  note?: string;
}

/** A single star's mass in solar units, from the catalog or estimated from photometry. */
export interface StarMass {
  solar: number;
  derived: boolean;
}

/**
 * The star systems around one system, nearest first, as columns to stay small
 * on the wire. Positions are measured from that system, in parsecs, along the
 * axes of Sol's frame (the J2000 ecliptic): every system is drawn with the
 * same orientation, so the map does not turn when you travel between them.
 */
export interface StarField {
  /** The system these are measured from. */
  focus: string;
  focusMass: StarMass | null;
  ids: string[];
  names: string[];
  /** x, y, z per star. */
  positions: number[];
  colors: string[];
  /** Absolute magnitude of each system's brightest star, where known. Lower is brighter. */
  absMags: (number | null)[];
  /** Known planets per system. */
  planets: number[];
  /** Stars per system. */
  stars: number[];
  /** Null for unresolved multiples and stars without a usable mass. */
  masses: (StarMass | null)[];
  /** Systems with a known position in the whole catalog. */
  catalogued: number;
}
