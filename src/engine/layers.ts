export interface MapLayers {
  /** Shared with the system view, independent of linear/logarithmic projection. */
  lightTime: boolean;
  mapNames: boolean;
  mapRings: boolean;
  mapStalks: boolean;
  mapClouds: boolean;
  mapWind: boolean;
  mapWindEnlarged: boolean;
  mapSolLine: boolean;
}

export interface Layers extends MapLayers {
  orbits: boolean;
  labels: boolean;
  regions: boolean;
  /** Sol's modelled heliospheric current sheet and magnetic tilt. */
  currentSheet: boolean;
  sheetHistory: boolean;
  sheetTiltDeg: number;
  grid: boolean;
  minor: boolean;
  /** Neighbouring stars in the planetary sky. */
  stars: boolean;
}

/** Explorer defaults. Other views override only the layers they use. */
export const DEFAULT_LAYERS: Layers = {
  lightTime: false,
  orbits: true,
  labels: true,
  regions: true,
  grid: false,
  minor: false,
  stars: true,
  currentSheet: false,
  sheetHistory: true,
  sheetTiltDeg: 20,
  mapNames: true,
  mapRings: true,
  mapStalks: true,
  mapSolLine: true,
  mapClouds: true,
  mapWind: true,
  mapWindEnlarged: true,
};
