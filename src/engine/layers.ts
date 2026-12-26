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
  /** Beyond the catalogued stars: the Galaxy's spiral arms, drawn and named. */
  galaxyArms: boolean;
  /** Include the illustrative sky, inferred arms and modelled light of the Galaxy. */
  galaxyModel: boolean;
  /** Nebulae, clusters and the other places worth finding in it. */
  galaxyPlaces: boolean;
  /** The Sun's orbit, the line to the centre, the Local Bubble and the Radcliffe Wave. */
  galaxyGuides: boolean;
  /** Beyond the Galaxy: other galaxies, quasars, and the microwave background behind them. */
  universeGalaxies: boolean;
  universeQuasars: boolean;
  universeBackground: boolean;
  /** Which way galaxies are drifting, worked out from the pull of the rest. */
  universeFlows: boolean;
  universePlaces: boolean;
}

export interface Layers extends MapLayers {
  orbits: boolean;
  labels: boolean;
  regions: boolean;
  /** Sol's modelled heliospheric current sheet and magnetic tilt. */
  currentSheet: boolean;
  sheetHistory: boolean;
  sheetTiltDeg: number;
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
  galaxyArms: true,
  galaxyModel: true,
  galaxyPlaces: true,
  galaxyGuides: true,
  universeGalaxies: true,
  universeQuasars: true,
  universeBackground: true,
  universeFlows: true,
  universePlaces: true,
};
