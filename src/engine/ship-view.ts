import { lightYearKm, type DistanceUnit } from '../lib/astro/admiral-distance';
import {
  AdditiveBlending,
  Matrix4,
  Mesh,
  Group,
  type Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  Sprite,
  SpriteMaterial,
  Vector3,
  WebGLRenderer,
} from 'three';
import { playhead } from '../lib/flight/playback';
import { AU_KM } from '../lib/astro/constants';
import type { Vec3 } from '../lib/astro/kepler';
import { subtract } from '../lib/flight/propagator';
import { isLagrange } from '../lib/flight/lagrange';
import { farCompanions } from './far-sky';
import { planet, makeSun } from './ship-worlds';
import type { AssistSettings } from './ship-assist';
import { earthFrame, norm, type Course } from '../lib/flight/navigation';
import type { Changes } from '../lib/fitting/locker';
import type { ProspectPicture } from '../lib/flight/ship-industry';
import {
  courseTrack,
  dialRadius,
  drawRangeScope,
  markerSize,
  localWorld,
  scopeContext,
  smooth,
  tacticalProjection,
  type ScopeTraffic,
  rings,
  toward,
} from './ship-tactical';
import { drawOperations, operationBounds } from './operations-chart';
import type { OperationsLayer } from './space-operations';
import { drawSolar, solarFrame, solarPlace, solarRadius, type ShipCamera } from './ship-solar';
import { EyeSwing, clearOf, globeEye, nightEye, voyageWorld, type Eye } from './voyage-eye';
import { ShotPlayer, acrossHer, type Shot } from './ship-shot';
import { OWN_SHIP, SUN, SUN_RADIUS_KM, lookBearing, lookHost, lookPlace, lookRange, lookSpan, type Look } from './chart-look';
import {
  ZoomGesture,
  zoomRange,
  zoomStops,
  stopPosition,
  zoomHint,
  zoomDestination,
  type ZoomHint,
  stopLabel,
  type ZoomSelection,
  type ZoomMode,
  berthZoom,
  TACTICAL_FIT,
  TACTICAL_MAX,
  NAV_LIMIT,
  crossingPose,
  returnStops,
  type ZoomPose,
  chartZoom,
  orbitReach,
  orbitZoom,
  type OrbitScale,
  LOCAL_RING,
  LOCAL_SYSTEM,
  CameraTravel,
  SHIP_MAX,
  tacticalZoom,
  SOLAR_FIT,
} from './ship-zoom';
import {
  admiralHullSize,
  hullMagnification,
  contactFit,
  focusLength,
  railPivot,
  engagementRange,
  formationBlend,
  theaterBlend,
  sceneUnitsPerMetre as auroraUnitsPerMetre,
  vesselFraming,
  type LocalLens,
} from './vessel-framing';
import { battleFleet, chaseBearing, type BattleLayer } from './vessel-battle-view';
import type { HullDamage } from './aurora/damage-effects';
import { battleOverlay, clearWindow, drawSpectator, sceneProjector } from './vessel-battle-overlay';
import type { TrackLayers } from './battle-tracks';
import { FleetPlot } from './fleet-plot';
import { AdmiralMap } from './admiral-map';
import { drawBlockGrid, drawGridCursor, sameGrid, type GridPin, type GridReading } from './admiral-local';
import { LocalBox } from './local-box';
import { drawBattleGrid, drawLocalOrders, localPointer, type LocalTools } from './local-plot';
import { admiralPicker, pickModel, pickShip } from './admiral-pick';
import {
  ADMIRAL_FORMATION,
  ADMIRAL_SECTOR,
  ADMIRAL_THEATER,
  admiralRange,
  admiralZoom,
  formationRange,
  smartBand,
  stepAdmiral,
  type ZoomPlace,
} from './admiral-zoom';
import {
  flagshipBadge,
  flagshipMark,
  fleetBearings,
  orbitalRanges,
  rangeInk,
  rangeProbe,
  rangeScale,
} from './admiral-mark';
import { overviewReach, battleReach, battleRings, battleEscort, fittedRings, contactBoxes, drawBattleLayer, tellsApart } from './battle-chart';
import { observed as deckOf } from './fleet-observer';
import { ramp } from './aurora/flight-physics';
import { vesselTrack } from './vessel-track';
import {
  admiralLens,
  landmarks,
  smartFit,
  stepToLandmark,
  vesselPosition,
  vesselStep,
  vesselStops,
} from './vessel-zoom';
import { flightLegs, routeExtent } from './ship-tracks';
import { beaconBand, beaconBlockAt, beaconEdge, type Block } from './ship-beacon';
import { hullInSight, stationInSight } from './ship-company';
import { formationInSight } from './task-force';
import { fleetCallout, fleetCompass, fleetMarkers } from './admiral-fleet';
import { capitalMarkers, DETAIL_BUDGET } from './capital-markers';
import { harbour, harbourAhead } from './harbour';
import { dialHarbour } from './harbour-chart';
import { harbourCraft } from './harbour-craft';
import { fleetKey, unitOf } from './capitals';
import { furthestWork } from './field-chart';
import type { FleetObserver } from './fleet-observer';
import { makeCapital } from './capital-model';
import type { Capital } from './capital-table';
import { atWorld, drawLocal, localFrame, localHost, orbitScale, type ChartLook } from './ship-local';
import { chartFlight, chartRuler, lensRange, lensAt, morphCharts, morphCourse, near, routeBlend } from './chart-glide';
import { mixScale } from './map-scale';
import { bearingDial, drawProximity, type ProximityMark } from './ship-navigation';
import { drawPlotCourse, drawPlotGlobe, drawPlotOrbit, drawPlotRings, drawTriangle, placeMark, plotGlobe, plotPlaces, plotProbe, plotShows, plotTarget, rangePlot, rimShare, FLAT_AT, FLAT_FROM, type PlotPlace } from './range-plot';
import { plotRuler } from './plot-ruler';
import { chartHull } from './chart-viewport';
import { OrbitInput, modelNear } from './camera';
import { shipFreeView } from './ship-free-view';
import { drawSkyNames, type SkyPlace } from './sky-names';
import { canPlotContact, mapHit, type MapHit } from './ship-rendezvous';
import { eclipticGrid, maneuverJets } from './ship-effects';
import { drawFlightVectors } from './ship-vectors';
import { CameraHandoff, flipShot, hullPose, shipOrbit, transitAngle, TransitCamera } from './ship-transit';
import { facilityKey } from './facilities';
import type { Plate } from './contact-plate';
import { labelGlide } from './label-glide';
import { courseAhead, plotBriefs } from './plot-brief';
import { aroundHer, plotFrame } from './plot-framing';
import { spell, tickTime } from './plot-motion';
import { strongRoom } from './plot-priority';
import { makeStation } from './orbital-station';
import { orbitStations } from './orbit-stations';
import { assignedDock, dockPose, stationScale, stationPerspective } from './docking';
import { COLLIDER, loopPlace } from './uncharted/loop-place';
import { FIELD_MARK } from '../lib/flight/chart-field';
import { RING_RADIUS, ringEye, ringPlace, underRing } from './uncharted/ring-place';
import type { InteriorFrame } from './aurora/interior/view';
import {
  flightCamera,
  weaponCamera,
  shieldCamera,
  type ShieldView,
  type WeaponView,
  type Watch,
} from './aurora/flight-camera';
import { securedFlights, type Flights } from './aurora/sortie';
import { illuminate } from './aurora/power-lights';
import type { Distribution } from '../lib/flight/aurora/grid';
import { makeAurora } from './aurora';
import { lengthM, apron, liftTop, slot, lift, launchTubes } from './aurora/airframes';
import { flightTracks } from './aurora/flight-tracks';
import { callSigns } from './aurora/squadrons';
import { metresPerUnit as auroraMetresPerUnit } from './aurora/shell';
import type { DriveLook, PlayerHull, PlayerHullSpec } from './player-hull';
import { createSky } from './sky';
import { beyondMix, INK_GONE, type Beyond, type BeyondPose } from './beyond';
import { kneeAt } from '../lib/uncharted/star-scale';
import type { RealSky } from './real-sky';
import { makeGlowTexture, picturesIn } from './textures';
import { handheld } from './turns';
import {
  courseTracks,
  courseFrame,
  flightZoom,
  settleZoom,
  routeViewport,
  courseBearing,
  transitBearing,
  transitEye,
  courseTilt,
  transitTilt,
  type CourseFrame,
  type CoursePoint,
  type CourseTarget,
} from './ship-course';
import { drawCourse, drawRouteTrace, type SidePath } from './course-ink';
import type { DeckStatus } from './ship-ports';

// Both charts use the same camera offset, ship mesh and textured worlds.
// Move coincident markers apart continuously as we leave the local frame.
function blendCharts(local: ReturnType<typeof localFrame>, solar: ReturnType<typeof solarFrame>, t: number) {
  const mix = (a: number, b: number) => a + (b - a) * t;
  const between = (p: { x: number; y: number }, q: typeof p) => ({ x: mix(p.x, q.x), y: mix(p.y, q.y) });
  const ship = between(local.ship, solar.ship);
  const axis = between(local.axis, solar.axis);
  const planets = solar.planets.map((p) => {
    const start = local.planets.find((q) => q.body === p.body && q.visible);
    const at = { x: mix(start?.x ?? p.x, p.x), y: mix(start?.y ?? p.y, p.y), size: mix(start?.size ?? 0, p.size) };
    // A world that one of them leaves off its view goes as the other comes.
    return { ...p, ...at, visible: p.visible || !!start };
  });
  for (const p of local.planets) {
    if (p.visible && !solar.planets.some((q) => q.body === p.body))
      planets.push({ ...p, size: p.size * (1 - t), color: p.body.color, au: 0, ships: 0 });
  }
  return { ship, axis, planets, size: mix(local.size, solar.size) };
}

/** The range a look opens at: round the place it is from, or with both of its ends on the view from above. */
export type LookFit = 'near' | 'span';
// How far above the middle of the view the place looked at stands, as a share of its height.
const LOOK_LIFT = 0.2;
// The least the Sun is drawn at in the sky of the flight scene, in pixels.
const SKY_SUN = 5;
// How much further off the worlds and the stars are hung where a station as
// large as the Ring stands before them. Each is as large to the eye as before.
const ROOM = 4;

/** What took the view off what it is about: a chart slid aside, a crossing that is
 * no longer watched from beside her, or a grid laid about something else than her. */
export type Astray = 'slid' | 'turned' | 'pinned';
export type ShipPerspective = 'free' | 'top' | 'angled' | 'side' | 'chase' | 'flight' | 'look' | 'voyage';

/** Keep the camera near the mesh. Project each body along its actual bearing
 * from the ship with radius/distance preserved, even at interplanetary range. */
// Within this range the scene draws what is there. Beyond it the plot does.
const PLOT_NEAR_KM = 8;
// On the way out the hulls and the plot take turns: the station beside her goes first, then
// what is built about a whole world, and only then do the ships of half a world away come in.
// Their names would lie across docking arms and lit windows, where nobody can read them.
const YARD_FROM = 7;
const YARD_GONE = 14;
const WORKS_FROM = 9;
const WORKS_GONE = 18;
const FAR_FROM = 15;
const FAR_IN = 26;
// The rings wait until the plot lies all but flat. Before that their near side is behind the eye.
const RINGS_FROM = 18.5;
const RINGS_IN = 26;

export function shipView(
  canvas: HTMLCanvasElement,
  frame: HTMLElement,
  beacon: HTMLElement,
  scope: HTMLCanvasElement,
  readout: HTMLElement,
  wake: () => void,
  changeCamera: (mode: ShipCamera) => void,
  select: (id: string, close?: boolean) => void,
  reportPerspective: (angle: ShipPerspective) => void,
  reportZoomHint: (hint?: ZoomHint) => void,
  reportScale: (selection: ZoomSelection) => void,
  reportFormation: (close: boolean) => void,
  leaveSurface: () => void,
  board: (bays: boolean) => void,
  unified = false,
  admiral = false,
  reportPan?: (free: boolean) => void,
  // A contact or a point of the fleet chart chosen for an order. True when taken.
  aimChart?: (aim: { id?: string; radius?: number }) => boolean,
  // Another hull than Aurora to fly. She is drawn in the same keel frame, and
  // the stations and ships about her to her own scale.
  other?: PlayerHullSpec,
  reportAstray?: (astray?: Astray) => void,
) {
  const metresPerUnit = other ? other.metres / 236 : auroraMetresPerUnit;
  const sceneUnitsPerMetre = other ? 1 / (360 * metresPerUnit) : auroraUnitsPerMetre;
  const halfBeam = other?.halfBeam;
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  const pixelRatio = Math.min(2, window.devicePixelRatio);
  renderer.setPixelRatio(pixelRatio);
  const scene = new Scene();
  const camera = new PerspectiveCamera(48, 1, 0.02, 100);
  const input = new OrbitInput(canvas, wake);
  let freeView: ReturnType<typeof shipFreeView> | undefined;
  let freeCanvas: HTMLCanvasElement | undefined;
  let freeHits: MapHit[] = [];
  let freeLabels = true;
  let skyInked = false;
  input.zoomFrequency = 14;
  input.minPolar = 0;
  // All four spatial scales share one free orbit. Only the units of zoom change.
  let mode: ShipCamera = 'ship';
  const handoff = new CameraHandoff();
  const travel = new CameraTravel();
  let cinemaTransition = 0;
  let tacticalFade = 0;
  let navigationFade = 0;
  let linearMix = 0;
  let heading = 0;
  let dockAzimuth = 0,
    dockPolar = 0,
    dockFit = 0;
  let autoFrame = true;
  let inspectingBays = false;
  const deckCenter = new Vector3();
  let lastAzimuth = 0,
    lastPolar = 0;
  const defaultCinema = { azimuth: 0, polar: Math.PI / 2, distance: 1 };
  const close = { azimuth: 0, polar: 0, distance: 1 };
  const cinema = { ...defaultCinema };
  let tacticalDistance = TACTICAL_FIT;
  let stationReturn: number | undefined;
  let following = false;
  let transferMix = 0;
  let navigationDistance = LOCAL_RING;
  let solarDistance = SOLAR_FIT;
  const remembered = new Map<ShipCamera, ZoomPose>();
  // Inspection stays in the same scene. Keep the ecliptic chart bearing
  // separate so orbiting a globe doesn't rotate the map on return.
  let surfaceId = '';
  const zoomMode = (): ZoomMode => (surfaceId ? 'surface' : following ? 'transfer' : mode);
  let surfaceMix = 0;
  const chartPose = { ...close };
  const inspection = new Quaternion();
  let inspectionDistance = 1;
  let daySide = 0;
  function restoreChart() {
    if (!surfaceId) return;
    surfaceId = '';
    setRuler(zoomMode());
    input.minDistance = Math.min(LOCAL_RING, scaleFits?.chartNear ?? LOCAL_RING);
    input.maxDistance = NAV_LIMIT;
    input.setAngles(chartPose.azimuth, chartPose.polar);
    input.setDistance(chartPose.distance);
    setPerspective(perspective);
  }
  let fitted: Course | undefined;
  let overview = LOCAL_SYSTEM;
  let orbitId = '';
  let orbitalScale: OrbitScale;
  let hostDistance = 0;
  let points: ReturnType<typeof landmarks> = [];
  let scaleFits: ReturnType<typeof admiralZoom> | undefined;
  // The widest range of the Fleet view, in km.
  let plotEdge = ADMIRAL_THEATER;
  /** The range the Fleet view opens on, where she has no formation to frame. */
  let plotKm = 0;
  // The chart has the view only for as long as the helm or a battle needs it.
  let plotLent = false;
  // How much the scene lies on the scale of the plot. A battle keeps it even.
  let plotMix = 1;
  // The plot is on screen, and the pointer can read it.
  let plotted = false;
  let blockView = false;
  let gridPin: GridPin | undefined;
  let gridReading: GridReading | undefined;
  let gridMix = 0;
  const localBox = new LocalBox(wake);
  let gridClick: ReturnType<typeof localPointer> | undefined;
  let localTools: LocalTools | undefined;
  function showGrid(show: boolean) {
    if (show === blockView) return;
    blockView = show;
    localBox.bind(undefined);
    gridClick = undefined;
    if (!show) gridPin = undefined;
    rulerDistance = 0;
  }
  let routeKm = 0;
  let courseKm = 0;
  let fitRequested = false;
  let fitFactor = 1;
  let chartPath: ReturnType<typeof courseTracks> | undefined;
  let chartTarget: CourseTarget | undefined;
  let flightBearing: { path: ReturnType<typeof courseTracks>; w: number; h: number; yaw: number } | undefined;
  let routePhase = 0;
  let followZoom = 1;
  let routeFocus: CourseTarget = 'Route';
  let routePose = { azimuth: 0, polar: 0, distance: 1 };
  let routeArea: ReturnType<typeof routeViewport> | undefined;
  let routeSource: 'navigation' | 'solar' = 'navigation';
  let routeOrbit = LOCAL_RING;
  // Borrow the bearing for a course fit. A manual rotation takes ownership.
  let routeEye: { azimuth: number; polar: number; rotation: number; size?: [number, number] } | undefined;
  let perspective: ShipPerspective = 'free';
  let rotation = 0;
  let chaseYaw = 0;
  let chaseTilt = 1.08;
  let fitEngagement = false;
  let fitOverview = false;
  const map = admiral
    ? new AdmiralMap(wake, (free) => {
        if (free) fitEngagement = false;
        reportPan?.(free);
      })
    : undefined;
  const orders = map ? new FleetPlot(map, wake) : undefined;
  const compassOffsets = new Map<string, { x: number; y: number }>();
  // What the Fleet plot said of its contacts, and the names on their way to their places.
  const briefs = plotBriefs();
  const plotMarks = labelGlide();
  const plotNames = labelGlide<{ plate: Plate; alpha: number }>();
  const chartNames = labelGlide<Plate>();
  // A zoom opens and closes about the middle of the view, wherever the pointer
  // or the fingers are: the followed ship, on the charts and in the scene alike.
  const middle = { x: 0, y: 0 };
  // The Admiral zooms in kilometres on every instrument. While one hands
  // over to the next both show the same range, at the pace it already had.
  let gliding = false;
  let ruler: ReturnType<typeof chartRuler> | undefined;
  const nearest = () => scaleFits?.nearKm ?? 1;
  // A view to return to. Its ship and its world are taken up by the next frame,
  // and the zoom only then, on the ruler drawn up for them.
  type KeptView = {
    place: ZoomPlace;
    grid: boolean;
    pin?: GridPin;
    perspective: ShipPerspective;
    azimuth: number;
    polar: number;
  };
  let recalled: KeptView | undefined;
  // The place the charts turn about, and how far the eye has yet to come to it
  // from the last one. The ship it follows is that place until another is chosen.
  let look: Look | undefined;
  let lookMix = 0;
  let lookAt: Vec3 | undefined;
  let lookSlip: { from: Vec3; pace: number; t: number } | undefined;
  let lookFit: LookFit | undefined;
  let lookRadius = 0;
  // How far a chart has been slid across the view, in pixels.
  const pan = { x: 0, y: 0 };
  let panHome = false;
  let shipAt: { x: number; y: number } = { x: 0, y: 0 };
  function slide(dx: number, dy: number) {
    const far = (v: number, size: number) => Math.max(-size, Math.min(size, v));
    panHome = false;
    pan.x = far(pan.x + dx, scope.clientWidth * 0.8);
    pan.y = far(pan.y + dy, scope.clientHeight * 0.8);
    wake();
  }
  const chartRange = () => (scaleFits ? scaleFits.range(scaleFits.read(zoomMode(), input.distance).position) : 0);
  /** The closest a chart about another place than the ship can come to it, on the ruler. */
  function nearLook() {
    if (!scaleFits || !look || look.from === OWN_SHIP) return -Infinity;
    return look.from === SUN ? scaleFits.at({ km: scaleFits.solarNear }) : scaleFits.localNear(lookRadius);
  }
  // Take up the place to look from, ease over to it and hold the bearing. Gives
  // the eye of the charts, or nothing while they are the ship's own flat ones.
  function takeLook(s: DeckStatus, next: Look | undefined, dt: number, instant: boolean): Omit<ChartLook, 'focal'> | undefined {
    const place = next && lookPlace(s, next.from);
    const at = place?.position ?? s.state.position;
    if (!place) next = undefined;
    if ((next?.from ?? OWN_SHIP) !== (look?.from ?? OWN_SHIP)) {
      panHome = true;
      rulerDistance = 0;
      const from = lookAt && subtract(lookAt, at);
      const km = Math.max(1, chartRange());
      lookSlip = from && !instant ? { from, pace: Math.max(0.001, Math.log1p(norm(from) / km)), t: 0 } : undefined;
    }
    look = next;
    lookRadius = place?.radius ?? 0;
    lookMix = toward(lookMix, next ? 1 : 0, instant ? 1 : dt / 0.7);
    if (lookSlip && (lookSlip.t += dt / 0.9) >= 1) lookSlip = undefined;
    // The way there is flown at one pace on the ruler, not in kilometres: far
    // worlds are crossed at once, and the last stretch is seen.
    const left = lookSlip ? Math.expm1(lookSlip.pace * (1 - smooth(lookSlip.t))) / Math.expm1(lookSlip.pace) : 0;
    lookAt = lookSlip ? (at.map((v, i) => v + lookSlip!.from[i] * left) as Vec3) : at;
    return lookMix || lookSlip
      ? { at: lookAt, from: next?.from, to: next?.to, toWorld: next?.to && lookHost(s, next.to), mix: smooth(lookMix) }
      : undefined;
  }
  // Open a look at the range that suits it: round the place it is from, with
  // both of its ends on a view from above, or at the nearest of the ruler's fits.
  function fitLook(s: DeckStatus, fit: LookFit) {
    if (!scaleFits) return;
    const reading = scaleFits.read(zoomMode(), input.requestedDistance);
    const { fits } = reading;
    const from = look && look.from !== OWN_SHIP ? lookPlace(s, look.from) : undefined;
    const to = look?.to ? lookPlace(s, look.to) : undefined;
    const far = to ? norm(subtract(to.position, from?.position ?? s.state.position)) : 0;
    if (fit === 'span' && far) return seekVessel(Math.max(nearLook(), scaleFits.at({ km: lookSpan(far) })));
    if (!look || !from) {
      const band = smartBand(reading, false);
      // The Fleet view has the thing on it at the range it is open to.
      if (band === 'Fleet') return seekVessel(reading.position);
      return seekVessel((fits.find((p) => p.name === band) ?? fits.find((p) => p.name === 'Orbit')!).position);
    }
    const host = s.bodies.find((p) => p.body.id === lookHost(s, look!.from));
    const about =
      look.from === SUN
        ? SOLAR_FIT
        : look.from === host?.body.id
          ? orbitalScale.stations
          : from.radius
            ? 6 * from.radius
            : 1.2 * norm(subtract(from.position, host?.position ?? s.state.position));
    const lift = 0.8 * scope.clientHeight * LOOK_LIFT;
    const clear = (from.radius * (chartRadius ?? Math.min(scope.clientWidth, scope.clientHeight) / 2 - 12)) / lift;
    seekVessel(Math.max(nearLook(), scaleFits.at({ km: lookRange(about, look.from === SUN ? 0 : far, clear) })));
  }
  // Turn to what is looked at, and stay on it as both ends move and the zoom changes.
  function holdLook(s: DeckStatus, focal: number) {
    if (perspective !== 'look') return;
    const from = look && lookPlace(s, look.from);
    const to = look?.to && look.to !== look.from ? lookPlace(s, look.to) : undefined;
    if (!from || !to) return;
    const solar = mode === 'solar';
    const [a, b] = solar ? [solarPlace(from.position), solarPlace(to.position)] : [from.position, to.position];
    const reach = Math.max(1, chartRange());
    const radius = chartRadius ?? Math.min(scope.clientWidth, scope.clientHeight) / 2 - 12;
    const way = subtract(b, a);
    const pixels = (norm(way) * radius) / (solar ? solarRadius(reach) : reach);
    const eye = lookBearing(way, pixels, focal, scope.clientHeight * LOOK_LIFT);
    const azimuth = eye.azimuth ?? input.azimuth;
    if (Math.abs(Math.sin((input.azimuth - azimuth) / 2)) > 1e-5 || Math.abs(input.polar - eye.polar) > 1e-5)
      input.turnTo(azimuth, eye.polar);
  }
  function setRuler(scale: ZoomMode) {
    input.setRuler(scale === 'navigation' ? ruler : undefined);
  }
  let localLens: LocalLens | undefined;
  let held: { radius?: number; distance?: number; lens?: LocalLens; width: number; height: number } | undefined;
  let chartRadius: number | undefined;
  let localDistance: number | undefined;
  let rebaseChase = false,
    chaseYawOffset = 0,
    chaseTiltOffset = 0;
  let formationBearing = NaN;
  // A crossing that is watched from beside her: which one, how the eye swings,
  // the side its world stands on, and the bearing the charts go back to.
  const swing = new EyeSwing();
  let voyaged: number | undefined;
  let voyageSide: 1 | -1 | undefined;
  let crossed = false;
  let astray: Astray | undefined;
  // How far she has moved aside for a card, in pixels.
  const moved = { x: 0, y: 0, moving: false };
  let chartRest: (Eye & { lent: boolean }) | undefined;
  // Nobody has chosen a bearing: the view may turn to what there is to see.
  const unposed = () => perspective === 'free' || perspective === 'voyage';
  let chasePitch = 1.08;
  function setPerspective(value: ShipPerspective) {
    // Chase rides behind the ship. The other bearings keep a panned view.
    if (value === 'chase') map?.follow();
    fitEngagement = false;
    perspective = value;
    rebaseChase = false;
    chaseYawOffset = chaseTiltOffset = 0;
    // The voyage eye is nobody's choice of a bearing. It is there until the captain turns the view.
    reportPerspective(value === 'voyage' ? 'free' : value);
    rotation = input.rotationGeneration;
    if (value !== 'free') autoFrame = false;
    if (value === 'top') input.turnTo(input.azimuth, 0);
    if (value === 'angled') input.turnTo(input.azimuth, 0.82);
    if (value === 'side') input.turnTo(heading, Math.PI / 2);
    if (value === 'chase') {
      chaseYaw = heading;
      chasePitch = chaseTilt;
      input.turnTo(heading - Math.PI / 2, chasePitch);
    }
    wake();
  }
  // The focal length in pixels of the lens every scene and chart is drawn with.
  const focalOf = (height: number) => height / 2 / Math.tan((camera.fov * Math.PI) / 360);
  const zoomControl = new ZoomGesture();
  let rulerMode: ZoomMode | undefined;
  let rulerOverview = 0;
  let rulerStops: number[] = [];
  let rulerDistance = 0;
  function updateRuler(scale: ZoomMode) {
    if (scale !== rulerMode || overview !== rulerOverview) {
      rulerMode = scale;
      rulerOverview = overview;
      rulerStops = zoomStops(scale, overview);
      rulerDistance = 0;
    }
    const distance = input.requestedDistance;
    if (distance === rulerDistance) return;
    rulerDistance = distance;
    const index = Math.round(stopPosition(rulerStops, distance));
    const stop = rulerStops[index];
    const exact = Math.abs(Math.log(distance / stop)) < 1e-6 ? stop : undefined;
    const global = unified && scale !== 'surface' && scale !== 'cinematic';
    if (global && scaleFits) {
      const reading = scaleFits.read(scale, distance, blockView);
      const nearest = Math.round(reading.position);
      reportScale({
        admiral: reading,
        grid: blockView ? gridReading : undefined,
        nextFit: scaleFits.nextFit(reading.position),
        following,
        count: reading.levels.length,
        index: nearest,
        exact,
        label: reading.current.name,
      });
      return;
    }
    const position = global ? vesselPosition(scale, distance, orbitalScale) : index;
    const tick = global
      ? points.reduce((a, b) => (Math.abs(a.index - position) <= Math.abs(b.index - position) ? a : b))
      : undefined;
    reportScale({
      landmarks: global ? points : undefined,
      nextFit: global ? smartFit(position, orbitalScale, hostDistance, points) : undefined,
      count: global ? points.length : rulerStops.length,
      following,
      index: tick ? points.indexOf(tick) : index,
      exact,
      label:
        tick && Math.abs(tick.index - position) < 1e-5
          ? tick.name
          : stopLabel(scale, exact ?? distance, fitted ? overview : 0, orbitalScale),
    });
  }
  function cancelZoom() {
    fitEngagement = false;
    zoomControl.reset();
    reportZoomHint();
  }
  function fitDistance(distance: number) {
    held = undefined;
    cancelZoom();
    stationReturn = undefined;
    input.zoomTo(distance);
  }
  // The ruler limits new input. A tab shortcut can start outside those
  // limits, so allow the lens to ease in from the last rendered radius.
  function moveLens(scale: ZoomMode, distance: number, start = distance, pace = 0) {
    const bounds = zoomRange(scale);
    setRuler(scale);
    // Admiral's ruler reaches metres on the scope and a close-up on the chart.
    const near =
      scale === 'solar' && scaleFits
        ? scaleFits.solarNear
        : scale === 'tactical' && scaleFits
          ? scaleFits.nearKm
          : scale === 'navigation' && scaleFits
            ? Math.min(bounds.min, scaleFits.chartNear)
            : bounds.min;
    input.minDistance = Math.min(start, near);
    input.maxDistance = Math.max(start, scaleFits && scale === 'solar' ? scaleFits.farKm || lightYearKm : bounds.max);
    input.setDistance(start);
    input.zoomVelocity = pace;
    if (start !== distance) input.zoomTo(distance);
  }
  function fitOrbit(distance: number) {
    showGrid(false);
    restoreChart();
    if (following) {
      // CameraTravel eases the dial into the chosen orbit. Never interpolate
      // the input itself between kilometres and the orbit ruler's units.
      tacticalDistance = input.distance;
      following = false;
      cancelZoom();
      moveLens('navigation', distance, travel.visible('navigation') ? navigationDistance : distance);
      wake();
      return;
    }
    fitDistance(distance);
  }
  function unifiedZoom() {
    return unified && mode !== 'cinematic' && !surfaceId && !!orbitalScale;
  }
  function seekVessel(position: number, fine = false, openGrid = false, onChart = false) {
    fitEngagement = false;
    // About another place than the ship there is no scene to zoom into.
    if (fine) position = Math.max(position, nearLook());
    if (chartTarget && scaleFits && fine) {
      // A nudge should enlarge the plotted course itself, including when
      // its physical range would normally put the camera on the solar chart.
      const km = scaleFits.range(position);
      const ratio = km / orbitReach(orbitalScale, overview);
      if (ratio >= 0.25 && ratio <= 2 && km <= orbitalScale.limit) {
        fitRequested = false;
        if (routeEye) routeEye.size = undefined;
        input.zoomTo(orbitZoom(orbitalScale, km));
        updateRuler(zoomMode());
        wake();
        return;
      }
    }
    const keepGrid = fine && blockView && gridReading && scaleFits?.localAt(position, gridReading.radius);
    // The Fleet view is about the ship. The grid and a look from another place have only the chart,
    // and a chart opened closer in than the Fleet view ends stays one while it is nudged.
    const charted = openGrid || onChart || !!keepGrid || (!!look && look.from !== OWN_SHIP) ||
      !!scaleFits && (fine
        ? mode === 'navigation' && !following && scaleFits.read(mode, input.requestedDistance).position <= scaleFits.edge
        : scaleFits.framed(position));
    const pose = scaleFits
      ? scaleFits.lens(position, charted)
      : admiralLens(position, orbitalScale, chartTarget ? 0 : hostDistance);
    // Small nudges after a single click keep the scale of the previous
    // contact. A preset or a close-up deliberately fits the new target.
    const local = pose.mode === 'ship' || (pose.mode === 'tactical' && pose.distance < ADMIRAL_FORMATION);
    const carry =
      fine && held && ((held.radius && pose.mode === mode) || (held.lens && local))
        ? { ...held, distance: undefined }
        : undefined;
    if (chartTarget && pose.mode === 'navigation' && (admiral || (!pose.following && pose.distance === LOCAL_RING))) {
      // The course projection has no fleet layer. Leave it at the station tick.
      chartTarget = undefined;
      changeCamera('navigation');
      fitRequested = false;
    }
    if (mode !== pose.mode) {
      switchCamera(pose.mode, true, pose, !fine);
      changeCamera(pose.mode);
    } else if (pose.following !== following) {
      // A focused orbital chart and the Aurora-centred transfer chart use
      // different units. Enter the latter at the requested physical range.
      navigationDistance = input.distance;
      following = pose.following;
      moveLens(zoomMode(), pose.distance);
    } else {
      if (mode === 'tactical' && scaleFits) input.minDistance = Math.min(input.distance, scaleFits.nearKm);
      if (mode === 'navigation' && !following && scaleFits)
        input.minDistance = Math.min(input.minDistance, scaleFits.chartNear);
      input.zoomTo(pose.distance);
    }
    showGrid(pose.mode === 'navigation' && (openGrid || !!keepGrid));
    held = carry;
    const preset = scaleFits?.levels[position]?.name;
    fitOverview = preset === 'Overview';
    if ((preset === 'Battle' || fitOverview) && !map?.pivot) fitEngagement = true;
    // Commit slider input before the next animation frame. A mode change
    // also updates the bound range element during this microtask.
    updateRuler(zoomMode());
    wake();
  }
  let chartHoldUntil = 0;
  let chartDirection = 0;
  let operations = false;
  function requestZoom(delta: number, fresh: boolean, discrete: boolean) {
    if (operations) return;
    if (tender?.root.visible && tender.zoom(discrete ? 1.25 ** delta : Math.exp(delta))) {
      wake();
      return;
    }
    if (blockView && localTools?.detail) return localTools.zoom(discrete ? 1.25 ** delta : Math.exp(delta));
    const scale = zoomMode();
    if (unifiedZoom()) {
      if (scaleFits) {
        const reading = scaleFits.read(scale, input.requestedDistance, blockView);
        const position = stepAdmiral(reading, delta, discrete);
        const step = blockView && gridReading
          ? scaleFits.localStep(reading.position, position, fresh, gridReading.radius)
          : scale === 'solar' ? scaleFits.solarStep(reading.position, position, fresh) : position;
        seekVessel(step, true);
        return;
      }
      const position = vesselPosition(scale, input.requestedDistance, orbitalScale);
      let target = discrete ? stepToLandmark(points, position, delta) : vesselStep(position, delta, false);
      // A single wheel notch must land on the local fleet before flying past it.
      const station = points.find((p) => p.name === 'Stations');
      if (station && !discrete) {
        const toRing = station.index - position;
        // Let the station map resolve before momentum from the same
        // gesture carries us past it. New gestures and reversals win.
        if (Math.abs(toRing) < 0.001) {
          if (!fresh && Math.sign(delta) === chartDirection && performance.now() < chartHoldUntil) return;
        } else if ((target - station.index) * toRing >= 0) {
          target = station.index;
          chartDirection = Math.sign(delta);
          chartHoldUntil = performance.now() + 450;
        }
      }
      // The hull lens and kilometre ruler have different units. A tiny
      // wheel event at their seam must still cross it in either direction.
      if (position === vesselStops.tactical - 1 && delta > 0) target = Math.max(target, vesselStops.tactical);
      if (position === vesselStops.tactical && delta < 0) target = Math.min(target, vesselStops.tactical - 1);
      seekVessel(target);
      return;
    }
    const ruler = scale === rulerMode ? rulerStops : zoomStops(scale, overview);
    const stops = stationReturn && delta > 0 ? returnStops(ruler, stationReturn) : ruler;
    const target = zoomControl.request(stops, input.requestedDistance, delta, fresh, discrete);
    if (delta < 0 && target !== input.requestedDistance) stationReturn = undefined;
    reportZoomHint(zoomHint(stops, target, delta, zoomDestination(scale, delta)));
    input.zoomTo(target);
  }
  input.onZoom = requestZoom;

  function switchCamera(next: ShipCamera, zoom = false, requested?: ZoomPose, preset = false) {
    if (mode === next) return;
    showGrid(false);
    held = undefined;
    if (!zoom) zoomControl.reset();
    restoreChart();
    if (!first && (mode === 'cinematic' || next === 'cinematic')) handoff.begin(camera.quaternion, 0.78);
    const previous = mode;
    const previousScale = zoomMode();
    const range = admiral && zoom && !first ? lensRange(previousScale, input.distance, orbitalScale, nearest()) : 0;
    const pace = input.zoomVelocity;
    // A tab returns to the last deliberate framing. Crossing a boundary
    // with the wheel should not pin the tab to that boundary forever.
    if (!unified && !zoom && !inspectingBays) {
      remembered.set(previous, { distance: input.requestedDistance, following });
    }
    const saved = previous === 'cinematic' ? cinema : close;
    saved.azimuth = input.azimuth;
    saved.polar = input.polar;
    if (previous === 'ship' || previous === 'cinematic') saved.distance = input.distance;
    if (previous === 'tactical' || following) tacticalDistance = input.distance;
    if (previous === 'navigation' && !following) navigationDistance = input.distance;
    if (previous === 'solar') solarDistance = input.distance;
    // The first deliberate Tactical shortcut opens a legible plan view.
    // Keep a pilot's chosen tilt, and never turn the camera on a zoom.
    if (!unified && !zoom && autoFrame && previous === 'ship' && next === 'tactical' && !remembered.has(next)) {
      setPerspective('top');
    }
    if (previous === 'ship' && next !== 'cinematic') autoFrame = false;
    inspectingBays = false;
    mode = next;
    // Leave the active turn alone, even halfway through a preset or drag.
    // Only the film director owns a separate orbit.
    if (next === 'cinematic') input.setAngles(cinema.azimuth, cinema.polar);
    else if (previous === 'cinematic') {
      input.setAngles(close.azimuth, close.polar);
      setPerspective(perspective);
    }
    const pose =
      requested ??
      (zoom
        ? crossingPose(previousScale, next, input.requestedDistance, orbitalScale)
        : unified
          ? undefined
          : remembered.get(next));
    const distance =
      pose?.distance ??
      {
        ship: 1,
        cinematic: cinema.distance,
        tactical: unified ? 4 : TACTICAL_FIT,
        navigation: LOCAL_RING,
        solar: SOLAR_FIT,
      }[next];
    following = pose?.following ?? false;
    // Open the orbital plane enough to separate neighbouring contacts.
    // Preserve all manual rotations and explicit perspective choices.
    if (
      unified &&
      !admiral &&
      next === 'navigation' &&
      !following &&
      perspective === 'free' &&
      !input.rotationGeneration
    )
      input.turnTo(input.azimuth, 0.42);
    stationReturn =
      zoom && previousScale === 'navigation' && next === 'tactical' && distance < TACTICAL_MAX ? distance : undefined;
    const physical = following ? 'tactical' : next;
    const scale = zoomMode();
    gliding = !!range && near(previousScale, scale, range, lensRange(scale, distance, orbitalScale, nearest()), preset);
    if (gliding) moveLens(scale, distance, lensAt(scale, range, orbitalScale, nearest()), pace);
    else if (previous !== 'cinematic' && physical !== 'cinematic' && travel.visible(physical)) {
      const current = {
        ship: close.distance,
        tactical: tacticalDistance,
        navigation: navigationDistance,
        solar: solarDistance,
      };
      moveLens(zoomMode(), distance, current[physical]);
    } else moveLens(zoomMode(), distance);
  }
  input.minDistance = 0.5;
  input.maxDistance = SHIP_MAX;
  function recenterShip() {
    // Choose a three-quarter view once. Subsequent heading changes leave
    // the camera fixed in the ecliptic until the pilot moves it.
    autoFrame = true;
    if (first) inspectingBays = false;
    lastAzimuth = dockFit > 0 ? dockAzimuth : heading - 0.62;
    lastPolar = dockFit > 0 ? dockPolar : 0.92;
    input.setAngles(lastAzimuth, lastPolar);
    if (first) input.setDistance(1);
    else input.zoomTo(1);
  }
  function reset() {
    held = undefined;
    cancelZoom();
    if (blockView) {
      gridPin = undefined;
      setPerspective('angled');
      rulerDistance = 0;
      return;
    }
    if (surfaceId) {
      input.turnTo(daySide, 1.22);
      input.zoomTo(1);
      return;
    }
    if (following) return fitOrbit(LOCAL_RING);
    if (mode === 'cinematic') {
      input.turnTo(0, Math.PI / 2);
      input.zoomTo(1);
    } else {
      setPerspective('free');
      if (mode === 'ship') {
        handoff.begin(camera.quaternion, 0.5);
        recenterShip();
        // On a crossing the voyage eye is the middle to go back to.
        voyaged = undefined;
      } else {
        input.turnTo(dockFit > 0 ? dockAzimuth : heading - 0.62, dockFit > 0 ? dockPolar : 0.92);
        input.zoomTo(mode === 'solar' ? SOLAR_FIT : mode === 'tactical' ? TACTICAL_FIT : LOCAL_RING);
      }
    }
    wake();
  }
  const dot = makeGlowTexture(0.05);
  const sky: ReturnType<typeof createSky> & Partial<Pick<RealSky, 'trace'>> = other?.sky?.(pixelRatio) ?? createSky(dot, pixelRatio);
  sky.setOpacity(1);
  scene.add(sky.group);
  let farScene: Beyond | undefined;
  function leaveFar() {
    farScene?.rest();
    farScene = undefined;
  }
  const aurora: PlayerHull = other ? other.make(dot) : makeAurora(dot);
  const tender = other?.tender?.(dot);
  if (tender) scene.add(tender.root);
  const ring = other?.ring?.();
  // Where it comes to lie another way, it is shown again by degrees.
  let ringShown = 0,
    ringLies: boolean | undefined;
  if (ring) scene.add(ring.root);
  const loop = other?.loop?.();
  if (loop) scene.add(loop.root);
  const { ship, engines, craft, drill } = aurora;
  // The deck adds a squadron's fighters to this list as it first draws them.
  const escorts = craft.tracked;
  let escortMarker: Object3D | undefined;
  const models = new Map<Object3D, string>();
  const places = new Map<Object3D, string>();
  const history = flightTracks(dot);
  let combat: ReturnType<typeof battleFleet> | undefined;
  // Metres in the keel frame, for instrument ink drawn without a battle.
  const frameVessel = vesselFraming();
  const tubeFocus = new Vector3();
  const trackOrigin = new Vector3();
  const tangent = vesselTrack();
  scene.add(tangent.line);
  ship.add(history.root);
  const station = makeStation({ twinArms: true, pier: other?.pier });
  // The Admiral's worlds keep working while the fleet holds orbit.
  const boats = admiral ? harbourCraft(dot) : undefined;
  if (boats) scene.add(boats.root);
  const berthing = new Quaternion(),
    portView = new Quaternion();
  const grid = eclipticGrid();
  const piers = orbitStations();
  const phone = handheld();
  const fleet = capitalMarkers(dot, DETAIL_BUDGET[phone ? 'coarse' : 'fine']);
  let hullsTurn = false;
  const shots = new ShotPlayer();
  const shotEye = new Quaternion(),
    shotAt = new Vector3();
  // What the captain's hands had done to the view when the shot began.
  let shotHands = 0;
  // The stylesheet fades the chart's edges under the instrument bands. Names
  // and hulls keep to the part it leaves clear.
  function scopeFade() {
    const style = getComputedStyle(scope);
    const px = (side: string) => parseFloat(style.getPropertyValue('--fade-' + side)) || 0;
    return { left: px('left'), top: px('top'), right: px('right'), bottom: px('bottom') };
  }
  let observed: ReturnType<typeof makeCapital> | undefined;
  // The ship Aurora has closed with, at her true size and range.
  let beside: ReturnType<typeof makeCapital> | undefined;
  // The ships of her task force that keep station on her, and where each is in
  // metres on her own axes. A new formation is taken up at a walk.
  const consorts = new Map<string, { ship: Capital; model: ReturnType<typeof makeCapital>; at: Vector3 }>();
  const REFORM_SECONDS = 2.4;
  const sightLeast = ring ? 80 * ROOM : 100;
  let sightFar = sightLeast;
  scene.add(station.mesh, fleet.root, piers.root);
  scene.add(grid);
  ship.scale.setScalar(1 / 360);
  scene.add(ship);
  const light = new SpriteMaterial({
    map: dot,
    color: 0x54dfff,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const lamps = engines.map((y) => {
    const lamp = new Sprite(light);
    lamp.position.set(-118.3, y, 0);
    ship.add(lamp);
    return lamp;
  });
  const jets = maneuverJets(ship, engines);
  // A hull that can change her engine says how the new one burns: its plume, and the glow in its bells.
  let burns: DriveLook | undefined,
    glowing = 1;
  function burnAsFitted() {
    const look = aurora.burns?.();
    if (look === burns) return;
    burns = look;
    jets.burnAs(look);
    light.color.setHex(look?.lamp ?? 0x54dfff);
    glowing = look?.size ?? 1;
    for (const [i, lamp] of lamps.entries()) {
      const y = look ? look.at[i] : engines[i];
      lamp.visible = y !== undefined;
      lamp.position.y = y ?? 0;
    }
  }
  const bodies = new Map<string, ReturnType<typeof planet>>();
  let star: ReturnType<typeof makeSun> | undefined;
  const director = new TransitCamera();
  const arrivalView = new Quaternion();
  let tracking: Course | undefined;

  // A new text node has the browser look at every rule about what is inside
  // what, all over the page. The same node with other words in it does not.
  function reword(element: HTMLElement, words: string) {
    const text = element.firstChild;
    if (!(text instanceof Text)) element.textContent = words;
    else if (text.data !== words) text.data = words;
  }
  // A style that is written has to be worked out again, also when it says the same.
  const written = new Map<HTMLElement, Map<string, string>>();
  function write(element: HTMLElement, name: string, value: string) {
    let known = written.get(element);
    if (!known) written.set(element, (known = new Map()));
    if (known.get(name) === value) return;
    known.set(name, value);
    element.style.setProperty(name, value);
  }

  const navPoint = new Vector3();
  const ringBerth = new Vector3();
  const anchor = new Vector3();
  // The docking arm is off centre. Reserve the projected yard itself,
  // including when it swings through the compass on a narrow phone.
  const yardProjection = new Matrix4();
  function yardBlock(): Block {
    const { mesh } = station;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    mesh.updateMatrixWorld();
    yardProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld);
    const { min, max } = mesh.geometry.boundingBox!.clone().applyMatrix4(yardProjection);
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    return {
      x: ((min.x + max.x + 2) * w) / 4 - frame.offsetLeft - scope.offsetLeft - scope.clientWidth / 2,
      y: ((2 - min.y - max.y) * h) / 4 - frame.offsetTop - scope.offsetTop - scope.clientHeight / 2,
      w: ((max.x - min.x) * w) / 2,
      h: ((max.y - min.y) * h) / 2,
    };
  }
  function closeContacts(s: DeckStatus, focal: number, docked?: (station: string) => number, followed?: string, limitKm = Infinity) {
    const tracks: ProximityMark[] = [];
    const project = (position: Vector3, mark: Omit<ProximityMark, 'x' | 'y'>, span?: number) => {
      const depth = span && -to.copy(position).applyMatrix4(camera.matrixWorldInverse).z;
      position.project(camera);
      // Objects behind the camera would project to mirrored screen positions.
      if (!(position.z > -1 && position.z < 1)) return;
      const track: ProximityMark = {
        ...mark,
        x: ((1 + position.x) * canvas.clientWidth - scope.clientWidth) / 2 - frame.offsetLeft - scope.offsetLeft,
        y: ((1 - position.y) * canvas.clientHeight - scope.clientHeight) / 2 - frame.offsetTop - scope.offsetTop,
      };
      if (admiral && span && depth && depth > 0) {
        const selected = !!mark.id && mark.id === picked;
        track.orbital = {
          fix: { x: track.x, y: track.y },
          size: Math.max(21, span * focal / depth),
          opacity: 1,
          picked: selected,
          color: selected ? '#ffce80' : '#81e5ff',
        };
      }
      // Reserve the selected craft's callout before placing the rest of the wing.
      if (mark.name === followed || track.orbital?.picked) tracks.unshift(track);
      else tracks.push(track);
    };
    if (s.local && station.mesh.visible && s.local.range <= limitKm) {
      const { range, port } = s.local;
      const others = docked?.(facilityKey(port));
      const away = range < 1 ? Math.round(range * 1000) + ' m' : range.toFixed(2) + ' km';
      project(anchor.copy(station.mesh.position), {
        name: port.name,
        station: true,
        distance: range === 0 ? 'Docked' + (others ? ' · ' + others + ' in port' : '') : away + (others ? ' · ' + others + ' docked' : ''),
      });
    }
    for (const { ship: hull, model, at } of consorts.values()) {
      const span = hull.span * model.root.scale.x / model.metresPerModelUnit;
      project(anchor.copy(model.root.position), {
        id: admiral ? fleetKey(hull) : undefined,
        name: hull.name,
        station: false,
        distance: (at.length() / 1000).toFixed(1) + ' km',
      }, span);
    }
    const mark = (root: { name: string; position: Vector3; visible: boolean }, title = root.name) => {
      if (!root.visible) return;
      // Flight-deck poses are local to the hull, in Aurora model units.
      anchor.copy(root.position).applyMatrix4(ship.matrixWorld);
      project(anchor, {
        id: admiral ? 'craft/' + root.name : undefined,
        name: title,
        station: false,
        distance: Math.round(root.position.length() * metresPerUnit) + ' m',
      });
    };
    ship.updateWorldMatrix(true, false);
    // A squadron in the air is one callout, on her lowest number aloft.
    // The fighter the camera follows keeps her own.
    const wings = new Map<number, { root: Group; number: number; count: number }>();
    for (const { flight, root } of escorts) {
      if (!flight.airborne || !root.visible) continue;
      const seat = flight.seat;
      if (!seat) {
        mark(root);
        continue;
      }
      const wing = wings.get(seat.squadron) ?? { root, number: Infinity, count: 0 };
      wings.set(seat.squadron, wing);
      wing.count++;
      if (root.name === followed) mark(root);
      else if (seat.number < wing.number) {
        wing.root = root;
        wing.number = seat.number;
      }
    }
    for (const [index, { root, number, count }] of wings)
      if (number < Infinity) mark(root, count > 1 ? callSigns[index] + ' × ' + count : root.name);
    return tracks;
  }
  const delta = new Vector3();
  const origin = new Vector3();
  const vertical = new Vector3(0, 0, 1);
  const horizon = new Quaternion();
  const turn = new Quaternion();
  const to = new Vector3();
  const from = new Vector3();
  const observer = new ResizeObserver(wake);
  observer.observe(canvas);
  observer.observe(frame);
  observer.observe(scope);
  const modes = frame.parentElement!.querySelector<HTMLElement>('.sd-modes')!;
  let controlBoxes: ReturnType<typeof measureOverlays> | undefined;
  let beaconBlock: Block | undefined;
  // Read the layout once a frame, before the frame writes any styles.
  function chartOverlays() {
    controlBoxes ??= measureOverlays();
    return beaconBlock ? [...controlBoxes, beaconBlock] : controlBoxes.slice();
  }
  // Finding them means asking every element of the deck. On a phone a list may
  // be a quarter of a second old, and half of that on a desk; where they are is read for every picture.
  // A deck that stands still after such a picture is drawn once more, or a card
  // that opened meanwhile would lie over the names of the chart.
  const listed = new Map<string, { at: number; controls: Element[] }>();
  let relist = 0;
  function controlsOf(selector: string) {
    const known = listed.get(selector);
    const now = performance.now();
    const keep = phone ? 250 : 120;
    if (known && now - known.at < keep) {
      clearTimeout(relist);
      relist = window.setTimeout(wake, keep + 10);
      return known.controls;
    }
    const controls = [...frame.parentElement!.querySelectorAll(selector)];
    listed.set(selector, { at: now, controls });
    return controls;
  }
  // Measure only the controls that overlap the map. Canvas coordinates
  // are CSS pixels relative to the centre, just like the tap targets.
  function measureOverlays(
    within: HTMLElement = scope,
    selector = '.sd-dynamics,.sd-vectors,.so-frame,.so-legend,.sn-assist, .sn-vector, .sn-legend, .sd-id, .sd-radii, .sd-zoom, .sd-modes, .am-watch, .am-courier, .am-pin, .ad-layers, .am-zoom, .am-zoom .ad-presets, .am-zoom .ad-back, .am-zoom .ad-views, .am-zoom .ad-views button:is(:first-of-type,:last-of-type), .am-dock, .am-leg, .am-fleet, .am-shortcuts, .am-battle, .hh, [data-hud] :is(.vc-sheet,.vc-board,.vc-notices,.sd-console,.ad-orders), [data-route-lens] :is(.vc-id,.am-tools,.am-scale), .sd-nav[data-open], .sd-open, .sn-heading, .sn-orbit, .sn-contact, .sd-time, .sd-tactical-key, .sd-rendezvous, .lt-panel, .am-pick, .vb-bar, .vb-event, .vb-command, .vb-current, .vb-readout, .vb-info .orbit-plot, .vb-pursuit, .vb-watch, .vb-recall, .am-local, .lb, .am-grid-scale, .am-command, .sb-track, .sb-notes li, .uc-bubble, .uc-sensors, [data-over-chart]',
  ) {
    const box = within.getBoundingClientRect();
    return Array.from(controlsOf(selector), (control) => {
      const rect = control.getBoundingClientRect();
      return {
        editor: control.hasAttribute('data-route-editor'),
        x: rect.left - box.left + (rect.width - box.width) / 2,
        y: rect.top - box.top + (rect.height - box.height) / 2,
        w: rect.width,
        h: rect.height,
      };
    }).filter(({ x, y, w, h }) => w && h && Math.abs(x) < (w + box.width) / 2 && Math.abs(y) < (h + box.height) / 2);
  }
  // Course shares the ship camera, texture cache, hull and station with the
  // other lenses. Place their centres on the chart's exact screen rays.
  // Marker sizes remain readable even at interplanetary distances.
  function renderCourse(
    s: DeckStatus,
    map: CourseFrame,
    w: number,
    h: number,
    systems: Distribution,
    flights: Flights,
    preview = false,
  ) {
    const box = scope.getBoundingClientRect(),
      base = canvas.getBoundingClientRect();
    const cx = box.left - base.left + box.width / 2,
      cy = box.top - base.top + box.height / 2;
    camera.near = 0.02;
    camera.zoom = 1;
    camera.setViewOffset(w, h, preview ? 0 : w / 2 - cx, preview ? 0 : h / 2 - cy, w, h);
    const focal = (h * camera.projectionMatrix.elements[5]) / 2;
    camera.position.set(0, 0, 0);
    shipOrbit(map.azimuth, map.polar, camera.quaternion);
    camera.updateMatrixWorld();
    function place(point: CoursePoint, depth: number, out: Vector3) {
      return out
        .set(point.x / focal, -point.y / focal, -1)
        .applyQuaternion(camera.quaternion)
        .multiplyScalar(depth);
    }
    sky.group.position.copy(camera.position);
    sky.setOpacity(0.84);
    grid.visible = false;
    tangent.line.visible = false;
    fleet.root.visible = false;
    piers.update(null, camera, focal);
    // The full-size hulls around the carrier belong to the local scene.
    // Leaving them visible on the route would project them at stale depths.
    for (const { model } of consorts.values()) model.root.visible = false;
    if (beside) beside.root.visible = false;
    // Harbour craft are in the berth camera's coordinates, not chart space.
    boats?.update(undefined, undefined);
    ship.visible = map.visible(map.ship, map.ship.r);
    place(map.ship, 6, ship.position);
    ship.scale.setScalar((6 * map.ship.r) / (118 * focal));
    if (map.bow) hullPose(map.bow.heading, map.bow.pitch, ship.quaternion);
    else ship.quaternion.copy(s.motion.pose);
    aurora.chart(false);
    illuminate(aurora.hull.material, systems);
    aurora.damage.hide();
    aurora.shields.root.visible = false;
    history.root.visible = false;
    drill.update(undefined, false, undefined);
    craft.update(flights, 0, systems.wing);
    burnAsFitted();
    jets.fire(s.motion, 1, 42 + 36 * s.burn, reduced.matches);
    for (const lamp of lamps) lamp.scale.setScalar(glowing * (9 + 22 * s.motion.drive) * (aurora.bells?.(s.motion.drive) ?? 1));

    station.mesh.visible = !map.combined && map.visible(map.station, map.station.r);
    if (station.mesh.visible) {
      const port = s.destination!.port;
      const berth = assignedDock(port, s.docks, s.merchantFleet);
      station.show(port, berth);
      const geometry = station.mesh.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      const bounds = geometry.boundingSphere!;
      const scale = (12 * map.station.r) / (bounds.radius * focal);
      station.mesh.scale.setScalar(scale);
      const tangent = map.path.course.ports?.capture?.tangent;
      const yaw = tangent ? Math.atan2(tangent[1], tangent[0]) : map.path.bearing;
      const pitch = tangent ? Math.atan2(tangent[2], Math.hypot(tangent[0], tangent[1])) : 0;
      hullPose(yaw, pitch, station.mesh.quaternion);
      if (dockPose(port, berth, halfBeam).angle) station.mesh.rotateZ(Math.PI);
      place(map.station, 12, station.mesh.position).addScaledVector(
        to.copy(bounds.center).applyQuaternion(station.mesh.quaternion),
        -scale,
      );
      station.sunlight.set(-0.3, 0.73, 0.6).normalize();
    }
    if (map.sun) {
      if (!star) {
        star = makeSun(wake);
        scene.add(star.sun);
      }
      star.sun.visible = true;
      place(map.sun, 28, star.sun.position);
      star.sun.scale.setScalar((28 * map.sun.r) / focal);
    } else if (star) star.sun.visible = false;
    const earth = s.bodies.find((site) => site.body.id === 'earth')!.position;
    for (const [id, world] of bodies) if (!map.planets.some((p) => p.site.body.id === id)) world.hide();
    for (const p of map.planets) {
      const { body, position } = p.site;
      let world = bodies.get(body.id);
      if (!world) {
        world = planet(body, wake);
        bodies.set(body.id, world);
        scene.add(world.pole);
      }
      world.pole.visible = true;
      place(p, 24, world.pole.position);
      // The route is laid flat as the charts are, so its globes are too.
      world.pole.scale.setScalar((24 * p.r) / focal);
      world.lay(1);
      world.rotate(s.jd, p.r > 54, position, earth, camera, 1);
    }
    renderer.render(scene, camera);
    ship.position.set(0, 0, 0);
    ship.scale.setScalar(1 / 360);
    ship.visible = fleet.root.visible = true;
  }

  let hits: MapHit[] = [];
  let trackHits: MapHit[] = [];
  // The orbital chart on screen, while it is clear enough to point at.
  let aimFrame: ReturnType<typeof localFrame> | undefined;
  // The battle's own point under the pointer, while the chart shows a fight.
  let chartPlace: ((left: number, top: number) => Vec3 | undefined) | undefined;
  // The next click on that chart aims an order, for screens with one button.
  let aimArmed = false;
  // A fight wider than the flight scene is watched on the orbital chart.
  let fightKm = 0;
  // The bridge of a ship that fights for herself, on the live charts.
  function bridge(s: DeckStatus, { space, flag, origin, intercept }: BattleLayer['game']): DeckStatus {
    const { status, ship: hers } = intercept!.observer;
    const at = space.state(flag, origin);
    const world = space.world(hers.id, space.elapsed);
    const deck = deckOf(s, hers, subtract(at.position, world.position), subtract(at.velocity, world.velocity)).status;
    // Her battle keeps the axes it was opened on.
    return { ...deck, motion: { ...deck.motion, ...status.motion }, heading: status.heading };
  }
  function hitAt(event: MouseEvent, context = false) {
    if (!hits.length && !trackHits.length) return;
    const box = scope.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2,
      y = event.clientY - box.top - box.height / 2;
    // Prioritise visible tracks over orbital targets beneath them.
    const track = mapHit(trackHits, x, y);
    const hit = track ?? pickShip(hits, x, y, picked);
    const attack = orders?.armed === 'Attack' || (context && !orders?.armed);
    return hit && orders && attack ? orders.attackHit(hit, track ? trackHits : hits, x, y) : hit;
  }
  // The ship picked on the Admiral's charts, by her chart key.
  let picked: string | undefined;
  const pickAdmiral = admiralPicker();
  function pickedId(event: MouseEvent, id?: string) {
    if ((id && id !== 'aurora') || (!models.size && !places.size)) return id;
    const rect = canvas.getBoundingClientRect();
    const x = (2 * (event.clientX - rect.left)) / rect.width - 1;
    const y = 1 - (2 * (event.clientY - rect.top)) / rect.height;
    // A real hull wins over Aurora's mark. Worlds behind it never do.
    return pickModel(models, camera, x, y) ?? id ?? (places.size ? pickModel(places, camera, x, y) : undefined);
  }
  // Point at the fleet chart: the contact under the pointer, and the orbit
  // through that point of the ring's plane.
  function aim(event: MouseEvent) {
    const chart = aimFrame;
    if (!chart || !aimChart) return false;
    const box = scope.getBoundingClientRect();
    const x = event.clientX - box.left - box.width / 2,
      y = event.clientY - box.top - box.height / 2;
    if (Math.abs(x) > box.width / 2 || Math.abs(y) > box.height / 2) return false;
    const { centre } = chart.view;
    return aimChart({ id: mapHit(hits, x, y)?.id, radius: chart.orbitAt({ x: x + centre.x, y: y + centre.y }) });
  }
  function command(event: MouseEvent) {
    if (gridClick?.(event, scope.getBoundingClientRect(), hitAt(event, true)?.id, true)) return event.preventDefault();
    if (aim(event)) {
      aimArmed = false;
      return event.preventDefault();
    }
    if (!orders?.enabled) return;
    event.preventDefault();
    orders.click(event, pickedId(event, hitAt(event, true)?.id), canvas.getBoundingClientRect(), true);
  }
  function pick(event: MouseEvent) {
    if (aimArmed) {
      aimArmed = false;
      if (aim(event)) return;
    }
    const hit = hitAt(event);
    if (gridClick?.(event, scope.getBoundingClientRect(), hit?.id)) return;
    if (operations) {
      if (hit?.id.startsWith('ops/')) select(hit.id);
      return;
    }
    if (!unified && models.size) {
      const craft = pickedId(event, hit?.id);
      if (craft?.startsWith('craft/')) return select(craft, true);
    }
    if (admiral) {
      const id = pickedId(event, hit?.id);
      if (orders?.click(event, id, canvas.getBoundingClientRect())) return;
      const contact = pickAdmiral(event, id);
      // Open space lets go of the ship picked before.
      if (contact || picked) select(contact?.id ?? '', contact?.close);
      return;
    }
    if (!hit) return;
    if (unified && hit.id === 'aurora' && !chartTarget) return changeCamera('ship');
    if (hit.id !== 'aurora' || chartTarget) return select(hit.id);
    const inward = zoomRange(mode).near;
    if (inward && inward !== 'board') changeCamera(inward);
  }
  // Where the mouse rests on the Admiral's chart, from the middle of the scope.
  let probe: { x: number; y: number } | undefined;
  function hover(event: PointerEvent) {
    if (admiral && event.pointerType === 'mouse') {
      const box = scope.getBoundingClientRect();
      const x = event.clientX - box.left - box.width / 2,
        y = event.clientY - box.top - box.height / 2;
      const on = !event.buttons && Math.abs(x) < box.width / 2 && Math.abs(y) < box.height / 2;
      if (on || probe) {
        probe = on ? { x, y } : undefined;
        if (aimFrame || blockView || plotted) wake();
      }
    }
    canvas.style.cursor = orders?.armed || (blockView && (localTools?.key || localTools?.boxing || event.shiftKey)) || (aimArmed && aimFrame)
      ? 'crosshair'
      : !event.buttons && hitAt(event)
        ? 'pointer'
        : (map?.ready || input.onShiftPan) && event.shiftKey
          ? 'grab'
          : map?.active
            ? event.altKey || event.buttons === 4
              ? 'grab'
              : 'crosshair'
            : '';
    if (orders?.armed) orders.hover(event, pickedId(event, hitAt(event)?.id), canvas.getBoundingClientRect());
    if (!map?.active || event.pointerType !== 'mouse') return;
    if (event.buttons) return map.edge();
    const edge = (v: number, size: number) => (v < 16 ? v / 16 - 1 : v > size - 16 ? 1 - (size - v) / 16 : 0);
    map.edge(edge(event.offsetX, canvas.clientWidth), edge(event.offsetY, canvas.clientHeight));
  }
  function stopEdge() {
    map?.edge();
    orders?.rest();
    if (!probe) return;
    probe = undefined;
    wake();
  }
  if (map || aimChart) canvas.addEventListener('contextmenu', command);
  if (map) {
    canvas.addEventListener('pointerleave', stopEdge);
    canvas.addEventListener('pointerdown', stopEdge);
  }
  canvas.addEventListener('click', pick);
  canvas.addEventListener('pointermove', hover);
  let first = true;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  return {
    map,
    reset,
    // Use Navigation's camera, hull, worlds and station in the clear area
    // of a modal chart. The usual render restores the deck's dimensions.
    previewRoute(ctx: CanvasRenderingContext2D, s: DeckStatus, map: CourseFrame, systems: Distribution) {
      const { width: w, height: h } = map;
      if (canvas.width !== Math.floor(w * pixelRatio) || canvas.height !== Math.floor(h * pixelRatio))
        renderer.setSize(w, h, false);
      renderCourse(s, map, w, h, systems, securedFlights, true);
      ctx.save();
      ctx.globalCompositeOperation = 'destination-over';
      ctx.drawImage(canvas, -w / 2, -h / 2, w, h);
      ctx.restore();
    },
    // Let the next click on the fleet chart aim an order instead of selecting.
    armAim(on: boolean) {
      aimArmed = on;
    },
    inspectShip(surface: HTMLCanvasElement, follow: (id: number) => void) {
      // Preserve a battle fit, including a detached top-down map.
      zoomControl.reset();
      reportZoomHint();
      freeCanvas = surface;
      freeLabels = true;
      const controls = shipFreeView(surface, camera, input, wake, (x, y) => {
        const hit = mapHit(freeHits, x, y);
        if (!hit) return false;
        follow(Number(hit.id));
        return true;
      });
      freeView = controls;
      wake();
      return {
        markers(show: boolean) {
          freeLabels = show;
          wake();
        },
        reset: controls.reset,
        pan: controls.pan,
        zoom: controls.zoom,
        look: controls.look,
        fly: controls.fly,
        chase: controls.chase,
        dispose() {
          controls.dispose();
          freeView = undefined;
          freeCanvas = undefined;
          freeHits = [];
          camera.zoom = 1;
          wake();
        },
      };
    },
    inspectDeck() {
      if (mode !== 'ship') return;
      autoFrame = false;
      setPerspective('free');
      inspectingBays = true;
      input.turnTo(heading - 0.22, 0.42);
      fitDistance(0.52);
    },
    resetFlight() {
      held = undefined;
      switchCamera('ship');
      first = true;
      handoff.begin(camera.quaternion, 0);
      travel.update('ship', 0, true);
      routePhase = 0;
      cinemaTransition = linearMix = surfaceMix = 0;
      tacticalDistance = TACTICAL_FIT;
      solarDistance = SOLAR_FIT;
      remembered.clear();
      transferMix = 0;
      stationReturn = undefined;
      cancelZoom();
      fitted = undefined;
      orbitId = '';
      overview = LOCAL_SYSTEM;
      navigationDistance = LOCAL_RING;
      fitRequested = false;
      setPerspective('free');
      Object.assign(cinema, defaultCinema);
      wake();
    },
    setPerspective,
    saveAngle() {
      const { azimuth, polar } = input;
      const previous = perspective;
      return () => {
        setPerspective(previous);
        input.turnTo(azimuth, polar);
      };
    },
    // The Admiral's zoom, angle and grid as they stand, with the way back to them.
    // A course fit borrows the bearing, so the one it borrowed is kept.
    keepView() {
      if (!unifiedZoom() || !scaleFits) return;
      const { place } = scaleFits.read(zoomMode(), input.requestedDistance, blockView);
      const { azimuth, polar } = routeEye ?? input;
      const kept: KeptView = { place, grid: blockView, pin: gridPin, perspective, azimuth, polar };
      return () => {
        recalled = kept;
        wake();
      };
    },
    cancelZoom,
    zoom(direction: 'in' | 'out', repeat = false) {
      requestZoom(direction === 'in' ? -1 : 1, !repeat, true);
    },
    /** The graphics chip has the materials, or takes too long for anyone to wait. */
    ready: () => Promise.race([renderer.compileAsync(scene, camera), new Promise((go) => setTimeout(go, 1500))]),
    /** Hands the pictures to the graphics chip one at a time, so that the first view does not do it all at once. */
    *upload(): Generator<void> {
      for (const picture of picturesIn(scene)) {
        renderer.initTexture(picture);
        yield;
      }
    },
    /** Films her for a while, from the camera the captain left and back to it. With nothing, the shot that plays lets go. */
    film(shot?: Shot) {
      shots.play(shot);
      shotHands = input.zoomGeneration + input.rotationGeneration;
      wake();
    },
    zoomStop(index: number, fine = !Number.isInteger(index)) {
      if (unifiedZoom()) return seekVessel(index, fine);
      if (rulerMode !== zoomMode() || rulerStops[index] === undefined) return;
      const target = rulerStops[index];
      zoomControl.seek(rulerStops, index);
      const delta = index === rulerStops.length - 1 ? 1 : target - input.requestedDistance;
      reportZoomHint(zoomHint(rulerStops, target, delta, zoomDestination(rulerMode, delta)));
      stationReturn = undefined;
      input.zoomTo(target);
    },
    /** Overlay the working grid without fitting a new view or turning the camera. */
    gridLayer(host?: string) {
      if (host && (mode !== 'navigation' || chartTarget)) return;
      showGrid(!!host);
      gridPin = host ? { key: 'aurora', host } : undefined;
      updateRuler(zoomMode());
      wake();
    },
    openLocal(position: number) {
      if (!scaleFits) return;
      const entering = !blockView;
      seekVessel(position, false, true);
      // Start with the Z axis visible even when entering from top-down Battle.
      if (entering && (Math.abs(Math.sin(input.polar)) < 0.18 || Math.abs(Math.cos(input.polar)) < 0.12))
        setPerspective('angled');
    },
    centerLocal(key: string) {
      if (!blockView || !gridReading) return;
      const { bodies, vessels, stations } = gridReading;
      gridPin = [...bodies, ...vessels, ...stations].find((item) => item.key === key);
      rulerDistance = 0;
      wake();
    },
    /** Take the view out or in to a range in km, as the ruler would. */
    zoomKm(km: number) {
      if (!scaleFits) return;
      seekVessel(scaleFits.at({ km }), true);
    },
    /** Open the look the next frame is given at the range that suits it. */
    fitLook(fit: LookFit = 'near') {
      lookFit = fit;
      panHome = true;
      wake();
    },
    /** Watch the crossing from beside her again, at the zoom it has. Says no when she is not on one. */
    watchVoyage() {
      if (!crossed || mode !== 'ship') return false;
      // From straight above, the charts would otherwise keep that bearing as the one to go back to.
      if (perspective === 'top') chartRest ??= { azimuth: input.azimuth, polar: 0.82, lent: false };
      voyaged = undefined;
      wake();
      return true;
    },
    /** Slide the chart back until what it turns about is in the middle. */
    slideBack() {
      panHome = true;
      wake();
    },
    localRange(limit: 'near' | 'far') {
      if (!blockView || !scaleFits || !gridReading) return;
      seekVessel(limit === 'near' ? scaleFits.localNear(gridReading.radius) : scaleFits.localFar, true);
    },
    holdView() {
      map?.follow();
      // Following can change the engagement fit and the displacement
      // used to fit a planetary orbit. Neither should resize this frame.
      autoFrame = fitEngagement = fitRequested = false;
      rebaseChase = perspective === 'chase';
      held = {
        radius: chartRadius,
        // On the plot the range is held by its rings. At the distance of the ship that
        // is left, which is drawn larger than life, the next hull would be out of sight.
        distance: plotted ? undefined : localDistance,
        lens: mode === 'ship' || (mode === 'tactical' && input.distance < ADMIRAL_FORMATION) ? localLens : undefined,
        width: canvas.clientWidth,
        height: canvas.clientHeight,
      };
      wake();
    },
    frameFighter(km: number) {
      if (!scaleFits) return;
      map?.follow();
      setPerspective('top');
      seekVessel(scaleFits.at({ km }));
      // Even if a preset happens to coincide with the current Battle
      // stop, keep this physical distance as the other ships move.
      fitEngagement = false;
    },
    frameContact(wide: boolean, overview = false) {
      fitOverview = overview;
      map?.follow();
      // The overview already uses the orbital chart. A detour through
      // tactical here races the camera signal on the contact frame and
      // leaves a distant raid at the default formation distance.
      if (admiral && wide && overview && mode === 'navigation' && !following) {
        showGrid(false);
        restoreChart();
        held = undefined;
        cancelZoom();
        inspectingBays = autoFrame = false;
        fitEngagement = true;
        wake();
        return;
      }
      const next = wide ? 'tactical' : 'ship';
      if (mode !== next) {
        switchCamera(next);
        changeCamera(next);
      }
      inspectingBays = autoFrame = false;
      fitDistance(wide ? 10 : 1);
      if (wide) {
        if (!admiral) setPerspective('top');
        fitEngagement = true;
        formationBearing = NaN;
      }
      wake();
    },
    tacticalOverview() {
      if (mode !== 'tactical') return;
      setPerspective('top');
      fitDistance(admiral ? ADMIRAL_SECTOR : TACTICAL_FIT);
    },
    localScale(wide: boolean) {
      if (mode === 'navigation') fitOrbit(wide ? LOCAL_SYSTEM : LOCAL_RING);
    },
    followShip() {
      if (mode !== 'navigation' || following) return;
      showGrid(false);
      restoreChart();
      cancelZoom();
      navigationDistance = input.distance;
      following = true;
      const { min, max } = zoomRange('transfer');
      const distance = Math.max(min, Math.min(max, orbitReach(orbitalScale, navigationDistance)));
      moveLens('transfer', distance, travel.visible('tactical') ? tacticalDistance : distance);
      wake();
    },
    // Pull back until what she has come to rest beside, this far off, is in
    // the frame with her. A chart shows it already, and so does a wider view.
    frameCompany(km: number) {
      if (!unifiedZoom() || !(km > 0) || (mode !== 'ship' && mode !== 'tactical')) return;
      // The range ring is drawn at this radius: she lies well inside it.
      const distance = km * 1.3;
      if (mode === 'tactical' && input.requestedDistance >= distance) return;
      fitEngagement = false;
      held = undefined;
      if (mode === 'tactical') input.zoomTo(distance);
      else {
        switchCamera('tactical', true, { distance, following: false });
        changeCamera('tactical');
      }
      wake();
    },
    fitRange(km: number) {
      if (mode === 'tactical') fitDistance(km);
    },
    fitRoute(factor = 1) {
      fitFactor = factor;
      fitRequested = true;
      wake();
    },
    render(
      s: DeckStatus,
      dt: number,
      cameraMode: ShipCamera,
      layers: {
        berthOrbit?: boolean;
        action?: import('./ship-local').OrbitalAction;
        tender?: { game: unknown; focus: boolean; cradle?: number };
        operations?: OperationsLayer;
        localTools?: LocalTools;
        host: string;
        /** The place the charts are drawn about in perspective, and what they are turned towards. */
        look?: Look;
        surface: boolean;
        linear: boolean;
        orbits: boolean;
        labels: boolean;
        belt: boolean;
        distantPorts: boolean;
        traffic?: ScopeTraffic;
        // The belt's fields and Aurora's craft among them, for the solar chart.
        prospects?: ProspectPicture;
        /** What a yard has put on Aurora and on the ships of her fleet. */
        fits?: Record<string, Changes>;
        // The rings where patrolled space ends and worse begins, and a mark on each world to be wary of.
        security?: boolean;
        // The worlds where the player holds a place of their own, flagged on the charts.
        flags?: import('./chart-flags').ChartFlags;
        /** How a game on the flight writes its figures. */
        figures?: import('../lib/flight/deck-figures').DeckFigures;
        // How many other ships lie docked at a station, for the orbital chart.
        docked?: (station: string) => number;
        // The loose rock a game draws round a world, and what is held there.
        field?: (world: string) => import('../lib/flight/chart-field').FieldPicture | undefined;
        // The player's ships between the worlds, for the solar chart.
        lanes?: readonly import('../lib/flight/chart-field').LaneShip[];
        /** What is drawn past the last planet, where the page goes on there. */
        beyond?: Beyond;
        // How many stages of the Ring are closed.
        ringStage?: number;
        // The Manage board's books, inked over the stations of the orbital chart.
        economy?: import('./economy-chart').EconomyInk;
        grid: boolean;
        stars: boolean;
        rendezvous: boolean;
        systems: Distribution;
        // Her scars, fires and open hull, for the plating to show.
        damage?: HullDamage;
        tracks: boolean;
        // Battle plot layers. Without them the plot follows `tracks`.
        units?: DistanceUnit;
        trackInk?: TrackLayers;
        armament?: Readonly<ReturnType<typeof fittedRings>>;
        orbitTrack?: import('./orbit-track').OrbitTrack;
        // The helm in hand: the way ahead of her, its marks and her target, for the orbital charts.
        helm?: import('./helm-chart').HelmInk;
        /** The helm is open, and not only its target marked. */
        helming?: boolean;
        reference: string;
        vectors: boolean;
        assist?: AssistSettings;
        /** Other flights to the place she is plotted to. */
        paths?: readonly SidePath[];
        flights: Flights;
        watch?: Watch;
        exercise?: WeaponView;
        shield: boolean;
        strike?: ShieldView;
        interior?: InteriorFrame;
        course?: CourseFrame;
        vesselTarget?: CourseTarget;
        smartZoom?: boolean;
        // Her crossings are there to be watched: the view beside her looks at the worlds she leaves and nears.
        // `card` is what may lie over her, as a selector.
        voyage?: { card?: string };
        observer?: FleetObserver;
        // The ship picked on the Admiral's charts, by her chart key.
        picked?: string;
        escort?: string;
        battle?: BattleLayer;
        // A fight in hand while its screen is closed.
        raid?: BattleLayer;
        mapInset?: HTMLCanvasElement;
        compactBattle?: boolean;
        tacticalInk: boolean;
        navigationInk: boolean;
        // Either switch has been set by hand, and no longer follows the zoom.
        inkChosen?: boolean;
      },
    ) {
      // Borrow the station chart for the skip. The ship, contacts and time
      // stay live, while the pilot's camera and layer settings stay intact.
      const berthOrbit = layers.berthOrbit;
      const action = layers.action;
      const borrowed = berthOrbit || !!action;
      if (borrowed) {
        layers = {
          ...layers, host: s.local?.port.id ?? s.reference,
          tender: undefined, observer: undefined, escort: undefined, vesselTarget: undefined,
          surface: false, orbits: true, labels: true, tracks: false, vectors: false, navigationInk: true, tacticalInk: !!action, inkChosen: true,
          ...(action && { watch: undefined, course: undefined, helm: undefined, operations: undefined, localTools: undefined }),
        };
      }
      const { linear, orbits, labels, watch } = layers;
      operations = !!layers.operations;
      localTools = layers.localTools;
      input.boxWhen = undefined;
      if (!localTools?.canBox) localBox.bind(undefined);
      gridClick = undefined;
      controlBoxes = beaconBlock = undefined;
      picked = layers.picked;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return false;
      if (held && (held.width !== w || held.height !== h)) held = undefined;
      if (canvas.width !== Math.floor(w * pixelRatio) || canvas.height !== Math.floor(h * pixelRatio))
        renderer.setSize(w, h, false);
      trackHits = [];
      models.clear();
      places.clear();
      if (escortMarker) escortMarker.visible = false;
      const fadeStep = admiral && !reduced.matches ? dt / 0.32 : 1;
      const tacticalGoal = Number(layers.tacticalInk),
        navigationGoal = Number(layers.navigationInk);
      tacticalFade = toward(tacticalFade, tacticalGoal, fadeStep);
      navigationFade = toward(navigationFade, navigationGoal, fadeStep);
      const tacticalInk = tacticalFade > 0;
      const navigationInk = navigationFade > 0;
      const showScope = tacticalInk || (admiral && navigationInk);
      const flightTracks = (navigationInk || (admiral && mode === 'ship')) && layers.tracks;
      const ink = {
        independent: admiral,
        tactical: smooth(tacticalFade),
        navigation: smooth(navigationFade),
        tracks: flightTracks,
      };
      const trackInk = layers.trackInk ?? { history: layers.tracks, forecast: false, possible: false, heat: false };
      const observer = layers.observer;
      const flag = observer && s;
      const battle = unified && !observer && layers.battle;
      // The remote hull and its opponent share a metre-scale battle frame
      // at the actual patrol fix. Keep Aurora's flight and berth untouched.
      const remote = battle ? battle.game.intercept?.observer : undefined;
      if (remote && battle) s = bridge(s, battle.game);
      else if (admiral && battle) {
        const escort = battleEscort(battle.game);
        if (escort) s = { ...s, ...escort };
      }
      const spectator = freeView && battle ? battle.spectator : undefined;
      if (observed && observed.root.name !== observer?.ship.name) {
        observed.dispose();
        observed = undefined;
      }
      if (observer) {
        s = observer.status;
        if (!observed) {
          observed = makeCapital(observer.ship, dot);
          scene.add(observed.root);
          autoFrame = false;
          inspectingBays = false;
          if (!admiral) {
            setPerspective('free');
            input.turnTo(s.heading - 0.62, 0.92);
            travel.update('ship', 0, true);
            transferMix = 0;
          }
        }
      }
      if (map && (layers.interior || layers.course)) {
        map.enable(false);
        orders?.bind();
        input.onBox = undefined;
        input.onPan = input.onShiftPan = undefined;
      }
      if (layers.interior) {
        leaveFar();
        return layers.interior(renderer, dt, reduced.matches);
      }
      if (combat) combat.root.visible = combat.effects.visible = combat.marker.visible = false;
      const enteringRoute = admiral && !chartTarget && layers.vesselTarget === 'Route';
      chartTarget = layers.vesselTarget;
      if (chartTarget !== 'Route') followZoom = 1;
      if (routeEye) {
        if (!unposed() || input.rotationGeneration !== routeEye.rotation) routeEye = undefined;
        else if (!chartTarget) {
          input.turnTo(routeEye.azimuth, routeEye.polar);
          routeEye = undefined;
        }
      }
      if (layers.course) {
        routePhase = 0;
        hits = [];
        renderCourse(s, layers.course, w, h, layers.systems, layers.flights);
        return false;
      }
      heading = s.heading;
      chaseTilt = 1.08;
      if (battle && (admiral || cameraMode === 'ship')) {
        ship.quaternion.copy(s.motion.pose);
        const bearing = chaseBearing(battle, ship);
        heading = bearing.yaw;
        chaseTilt = Math.PI / 2 + bearing.pitch - 0.16;
      }
      const berth = s.local;
      const dock = berth?.dock ?? 'arm-a';
      const mooring = berth && dockPose(berth.port, dock, halfBeam);
      // What lies close by is there to be seen: the ship she keeps company
      // with, and a station she stands off or passes with no berth at it.
      const alone = unified && !battle && !observer && !watch && !layers.exercise && !layers.strike;
      const company = alone ? hullInSight(s) : undefined;
      const standoff = alone && !berth ? stationInSight(s) : null;
      // A battle and a drill have the charts to themselves. A followed ship's chart
      // is the Admiral's own about another middle, and the worlds keep working on it.
      const working = admiral && !battle && !watch && !layers.exercise && !layers.strike ? harbour(s) : undefined;
      if (!battle && !layers.exercise && !layers.strike) harbourAhead(s);
      const previousFit = dockFit;
      // In an untimed formation the berth stays in place until Aurora actually burns away.
      dockFit = s.motion.dockFit;
      if (battle && !s.freeFlight) {
        const { game } = battle;
        const displacement = game.deck ? from.fromArray(game.origin).distanceTo(to.fromArray(game.flag.position)) : 0;
        dockFit *= 1 - Math.max(ramp(displacement, 0, 4000), game.patrolling ? 0 : ramp(game.battleTime, 0, 9));
      }
      if (berth) {
        const [x, y, z] = berth.towardBody;
        // On a phone, look along the docking arm so the far end of the
        // yard and the planet both fit behind the selected ship.
        const portraitTurn = admiral ? 0.34 * ramp(h / w, 1, 1.65) : 0;
        dockAzimuth = Math.atan2(y, x) - 2.1 + portraitTurn;
        dockPolar = Math.min(1.04, Math.max(0.76, 0.84 + Math.atan2(z, Math.hypot(x, y)) * 0.36));
        if (ring && berth.port.id === 'earth') ({ azimuth: dockAzimuth, polar: dockPolar } = ringEye(berth.towardBody));
        shipOrbit(dockAzimuth, dockPolar, portView);
        hullPose(s.motion.berthYaw, s.motion.berthPitch, berthing);
      }
      if (first) recenterShip();
      // Fit a course once, leaving manual zoom intact as the ship flies.
      // Tactical limits never depend on the length of an interplanetary leg.
      // A flight of several legs is fitted whole, on its first leg, so the
      // chart does not jump as she passes from one leg to the next.
      const flown = flightLegs(s);
      const course = flown[0];
      const center = localHost(s, remote?.ship.id ?? layers.host);
      const rotating = !!(course && s.merchantFleet && s.rotatingChart && !earthFrame(course) && !layers.assist);
      const changedCourse = fitted !== course || (chartPath?.course === course && !!chartPath && chartPath.rotating !== rotating);
      if (changedCourse) chartPath = undefined;
      if (changedCourse || center !== orbitId) {
        fitted = course;
        orbitId = center;
        const extent = Math.max(0, ...flown.map((leg) => routeExtent(leg, center)));
        routeKm = extent;
        // The course camera always fits relative to the departure world,
        // even while an instrument is inspecting another host.
        courseKm =
          admiral && course && center !== course.origin
            ? Math.max(...flown.map((leg) => routeExtent(leg, course.origin)))
            : extent;
        orbitalScale = orbitScale(s, center, extent);
        if (admiral) {
          ruler = chartRuler(orbitalScale);
          setRuler(zoomMode());
        }
        points = [];
        scaleFits = undefined;
        overview = extent ? orbitZoom(orbitalScale, extent) : LOCAL_SYSTEM;
        rulerMode = undefined;
        if (changedCourse) remembered.delete('navigation');
        if (changedCourse && cameraMode === 'navigation' && (layers.rendezvous || chartTarget)) fitRequested = true;
      }
      const selectedCraft = layers.escort ? escorts.find(({ root }) => root.name === layers.escort) : undefined;
      const escortLength = selectedCraft && lengthM[selectedCraft.fighter ? layers.systems.wing : 'petrel'];
      const sidePanels = battle && battle.game.fleet && !layers.compactBattle;
      const overviewKm = battle && admiral && battle.game.fighting ? overviewReach(battle.game) : 0;
      const battleOverview = fitEngagement && fitOverview && overviewKm > 0;
      fightKm = battle && orbitalScale ? battleReach(battle.game, orbitalScale.stations, fightKm > 0) : 0;
      const companyShips = alone && s.force ? formationInSight(s.force, s.state.elapsed) : [];
      const engagementKm = fightKm && admiral
        ? fightKm
        : map && battle
          ? perspective === 'top' || layers.compactBattle
            ? map.fit(
                battle,
                s.motion.pose,
                input.azimuth,
                // On desktop the orders panel and the sector plot flank
                // the scope. The lens itself spans the full camera frame.
                scope.clientWidth - (sidePanels ? Math.min(484, scope.clientWidth * 0.34) : 0),
                scope.clientHeight - (sidePanels ? 92 : 0),
                input.polar,
                Math.min(frame.clientWidth, frame.clientHeight),
              )
            : engagementRange(battle, scope.clientWidth, scope.clientHeight, true)
          : 0;
      if (unified) {
        const host = s.orbitFor(center);
        const distance = delta.fromArray(s.state.position).distanceTo(origin.fromArray(host.position));
        // A moving ship can enter or leave a local fit without any camera input.
        if (admiral) {
          const nearKm = held?.lens?.nearKm ?? Math.min(1, contactFit(battle || undefined, escortLength) || 1);
          const leg = s.freeFlight?.waypoint;
          const localKm = leg?.host === center ? Math.max(Math.hypot(...leg.from), Math.hypot(...leg.to)) : 0;
          // Fit the whole formation, including room for the lateral trim.
          // Use assigned posts so the tick stays still as the ships turn.
          const fleetKm = formationRange(companyShips);
          // With the helm open her way ahead is drawn on the chart, however close in. So is a
          // world that the chart is about while she is at another.
          const hers = localHost(s, '');
          const charted = (!!layers.helming && !!layers.helm?.path) || center !== hers;
          const adrift = !atWorld(s, hers);
          // An admiral's stop frames the ships in formation with her. A captain without one
          // opens the plot round what there is about her.
          const framed = (room: number) => !s.merchantFleet || !room || battle ? 0 : plotFrame({
            ...aroundHer(s, adrift ? undefined : hers, s.local && s.local.range <= PLOT_NEAR_KM ? facilityKey(s.local.port) : undefined),
            edge: room,
          }, plotKm || undefined);
          if (scaleFits) plotKm = framed(scaleFits.plotRoom);
          if (!scaleFits || scaleFits.units !== (layers.units ?? 'auto') || scaleFits.nearKm !== nearKm ||
              scaleFits.charted !== charted || scaleFits.adrift !== adrift || scaleFits.farKm !== (layers.beyond?.farKm ?? 0) ||
              scaleFits.needsUpdate(distance, engagementKm, localKm, fleetKm, overviewKm, plotKm)) {
            const plot = !!s.merchantFleet && !!course && !course.passage && !battle;
            const last = scaleFits;
            const was = plotEdge;
            const shown = !unifiedZoom() ? 0 : mode === 'tactical' ? input.requestedDistance
              : last ? lensRange(zoomMode(), input.requestedDistance, orbitalScale, last.nearKm) : 0;
            const ruled = () => admiralZoom(orbitalScale!, distance, routeKm, engagementKm, nearKm, courseKm, localKm, fleetKm, overviewKm, layers.units, plot, charted, adrift, plotKm, layers.beyond?.farKm);
            scaleFits = ruled();
            const opens = framed(scaleFits.plotRoom);
            if (opens !== plotKm) {
              plotKm = opens;
              scaleFits = ruled();
            }
            if (mode === 'solar') input.minDistance = scaleFits.solarNear;
            rulerDistance = 0;
            plotEdge = scaleFits.range(scaleFits.edge);
            // The Fleet view and the chart have shared out the ranges anew. The one
            // that has hers now takes the view over where it stands. A view the chart was
            // only lent goes back to the plot, and a chart she opened herself stays.
            const over = mode === 'tactical' && shown > plotEdge * 1.0001 && shown <= was * 1.0001;
            const back = plotLent && mode === 'navigation' && !blockView && !chartTarget && was < plotEdge;
            if (over || back) plotLent = over;
            if ((over || (back && shown < plotEdge)) && !fitEngagement && cameraMode === mode) {
              seekVessel(scaleFits.at({ km: shown }));
              cameraMode = mode;
            }
          }
        } else if (
          !points.length ||
          [orbitalScale.stations, orbitalScale.system, 400, 4000, routeKm].some(
            (km) => distance <= km !== hostDistance <= km,
          )
        ) {
          points = landmarks(orbitalScale, distance, routeKm);
          rulerDistance = 0;
        }
        hostDistance = distance;
      }
      const openingRoute =
        !unified &&
        cameraMode === 'navigation' &&
        mode !== cameraMode &&
        !remembered.has('navigation') &&
        course &&
        s.state.elapsed < course.arrival;
      if (enteringRoute) {
        // The worker can finish while the destination board is still
        // closing. Fit the solved leg as the camera actually enters Route.
        if (s.merchantFleet && course) fitRequested = true;
        routeSource = mode === 'solar' ? 'solar' : 'navigation';
        routeOrbit = mode === 'navigation' && !following ? input.distance : LOCAL_RING;
      }
      if (recalled && scaleFits) {
        const { place, grid, pin, perspective: angle, azimuth, polar } = recalled;
        recalled = undefined;
        if (unifiedZoom() && !layers.surface) {
          map?.follow();
          setPerspective(angle);
          input.turnTo(azimuth, polar);
          seekVessel(scaleFits.at(place), false, grid, place.chart);
          if (grid) gridPin = pin;
          cameraMode = mode;
        }
      }
      // A look is for the charts, and from her own bridge for the scene too. It
      // rests while another instrument has the view, and in a fight.
      const lookable = admiral && !battle && !watch && !layers.exercise && !layers.strike && !action && !berthOrbit &&
        !operations && !layers.surface && !chartTarget && !blockView && cameraMode !== 'cinematic';
      const wanted = lookable && layers.look &&
        (layers.look.from === OWN_SHIP || lookFit || cameraMode === 'navigation' || cameraMode === 'solar')
        ? layers.look
        : undefined;
      if (panHome && (pan.x || pan.y)) {
        const left = reduced.matches || Math.hypot(pan.x, pan.y) < 0.5 ? 0 : Math.exp(-dt * 9);
        pan.x *= left;
        pan.y *= left;
      }
      const eyeOf = takeLook(s, wanted, dt, reduced.matches || first);
      if (lookFit && scaleFits && unifiedZoom()) {
        const fit = lookFit;
        lookFit = undefined;
        held = undefined;
        map?.follow();
        fitLook(s, fit);
        cameraMode = mode;
      }
      // Another view was asked for. The fight no longer holds the camera.
      if (mode !== cameraMode) fitEngagement = false;
      switchCamera(cameraMode);
      if ((openingRoute || fitRequested) && cameraMode === 'navigation' && !layers.surface) {
        if (chartTarget && course) {
          const radius = orbitReach(orbitalScale, overview) * fitFactor;
          // The previous scale could be a berth only metres wide. Start
          // just outside the fitted transfer so both ends are visible
          // throughout the approach, even on an interplanetary flight.
          if (enteringRoute && !routePhase && !following) input.setDistance(orbitZoom(orbitalScale, radius * 1.18));
          fitOrbit(orbitZoom(orbitalScale, radius));
          if (chartPath?.course !== course) chartPath = courseTracks(course, rotating);
          if (unposed() && chartTarget === 'Route') {
            if (admiral) {
              // What the voyage eye made of the bearing is not for the charts to keep.
              const back = chartRest?.lent ? chartRest : input;
              if (chartRest) chartRest.lent = false;
              swing.stop();
              routeEye ??= {
                azimuth: back.azimuth,
                polar: back.polar,
                rotation: input.rotationGeneration,
              };
              routeEye.size = [0, 0];
            } else input.turnTo(courseBearing(chartPath, scope.clientWidth, scope.clientHeight), courseTilt);
          }
        } else fitOrbit(overview);
      }
      // Retain the fitted area on the way out. The next chart has
      // already put its own controls on screen by the first frame.
      if (chartTarget && admiral) {
        routeArea = routeViewport(scope.clientWidth, scope.clientHeight, chartOverlays(), {
          left: -scope.offsetLeft,
          top: -scope.offsetTop,
          width: frame.clientWidth,
          height: frame.clientHeight,
        });
      }
      if (routeEye?.size && chartTarget === 'Route' && chartPath && routeArea) {
        const { width, height } = routeArea;
        const [lastWidth, lastHeight] = routeEye.size;
        if (width && height && (width !== lastWidth || height !== lastHeight)) {
          routeEye.size = [width, height];
          input.turnTo(transitBearing(chartPath, width, height), transitTilt);
        }
      }
      if (following && layers.surface) fitOrbit(LOCAL_RING);
      if (layers.surface || chartTarget || operations) showGrid(false);
      fitRequested = false;
      fitFactor = 1;
      const crossing = zoomControl.take(input.distance, input.requestedDistance);
      const handoffMode = crossing && zoomRange(zoomMode())[crossing];
      if (handoffMode === 'board') {
        input.setDistance(inspectingBays ? 0.52 : 0.76);
        board(inspectingBays);
        return true;
      }
      const exitSurface = !!surfaceId && handoffMode === 'navigation';
      if (surfaceId && (!layers.surface || exitSurface)) {
        if (exitSurface) leaveSurface();
        else zoomControl.reset();
        reportZoomHint();
        restoreChart();
      }
      // Keep the regular close Battle stop available while inspecting Overview.
      const fitKm = battleOverview ? overviewKm : fightKm;
      // A fitted fight changes from the scene to the chart and back by itself.
      const view =
        fitEngagement && battle && (cameraMode === 'tactical' || cameraMode === 'navigation')
          ? fitKm
            ? 'navigation'
            : 'tactical'
          : undefined;
      const next = action ? 'navigation' : handoffMode ?? view ?? cameraMode;
      if (!action && next !== cameraMode) {
        const chart = next === 'navigation' && view;
        switchCamera(next, true, chart ? { distance: chartZoom(orbitalScale, fitKm), following: false } : undefined);
        changeCamera(next);
        // The switch was the fit's own. It goes on holding the camera.
        if (view && !handoffMode) fitEngagement = true;
      }
      if (view === 'navigation' && next === view && !following) {
        const distance = chartZoom(orbitalScale, fitKm);
        if (scaleFits) input.minDistance = Math.min(input.minDistance, scaleFits.chartNear);
        if (Math.abs(distance - input.requestedDistance) > 1e-4) input.zoomTo(distance);
      }
      if (fitEngagement && battle && next === 'tactical') {
        // Aim the approach along the long screen axis. Opening a drawer
        // changes the clear window but must not spin the tactical map.
        const portrait = battle.game.fleet ? w < h : frame.clientWidth < frame.clientHeight;
        const bearing = s.heading - (portrait ? Math.PI / 2 : 0);
        if ((!admiral || (battle.game.fleet && perspective === 'top')) && bearing !== formationBearing) {
          input.turnTo(bearing, 0);
          formationBearing = bearing;
        }
        const radius = engagementKm || engagementRange(battle, frame.clientWidth, frame.clientHeight);
        if (Math.abs(radius - input.requestedDistance) > 0.1) input.zoomTo(radius);
      }
      crossed = false;
      if (next !== 'cinematic' && !surfaceId) {
        if (rotation !== input.rotationGeneration) {
          setPerspective('free');
          chartRest = undefined;
        }
        const crossing = layers.voyage && !battle && !observer && !s.planning && course && !course.passage &&
          s.state.elapsed >= course.departure && s.state.elapsed < course.arrival ? course : undefined;
        crossed = !!crossing && next === 'ship';
        if (crossing && voyaged !== crossing.departure) {
          voyaged = crossing.departure;
          voyageSide = undefined;
          swing.stop();
          const back = routeEye ?? input;
          chartRest ??= { azimuth: back.azimuth, polar: back.polar, lent: false };
          setPerspective('voyage');
        }
        if (perspective === 'voyage' && !crossing && !(berth && swing.moving)) setPerspective('free');
        if (perspective === 'voyage' && next === 'ship') {
          const leaving = crossing && s.state.elapsed < crossing.cutoff;
          const world = crossing && s.bodies.find((site) => site.body.id === voyageWorld(crossing, s.state.elapsed));
          let goal: Eye | undefined;
          // The pier has a view of its own, with the planet behind it.
          if (berth && dockFit > (leaving ? 0.5 : 0)) goal = { azimuth: dockAzimuth, polar: dockPolar };
          else if (ring && world?.body.id === 'earth' && underRing(s)) goal = ringEye(subtract(world.position, s.state.position));
          else if (world) {
            const eye = globeEye(subtract(world.position, s.state.position), world.body.radiusKm, s.state.position,
              { width: frame.clientWidth, height: Math.max(1, frame.clientHeight), focal: focalOf(h) }, voyageSide);
            voyageSide = eye.side;
            goal = eye;
          }
          if (goal) {
            const eye = swing.step(input, goal, first || reduced.matches ? 1e3 : dt);
            input.setAngles(eye.azimuth, eye.polar);
            if (chartRest) chartRest.lent = true;
          }
        } else if (chartRest?.lent && next !== 'ship') {
          // A chart keeps the bearing it had, however the ship was looked at.
          input.turnTo(chartRest.azimuth, chartRest.polar);
          chartRest.lent = false;
          swing.stop();
        }
        // The Flight perspective aims along the transfer, independently of
        // Aurora's rotation. Range always belongs to the Admiral ruler.
        if (perspective === 'flight') {
          if (!course || course.passage || battle || observer) setPerspective('free');
          else {
            const width = scope.clientWidth, height = Math.max(1, scope.clientHeight);
            let eye;
            if (chartTarget && routeArea && chartPath) {
              const { width: w, height: h } = routeArea;
              if (flightBearing?.path !== chartPath || flightBearing.w !== w || flightBearing.h !== h)
                flightBearing = { path: chartPath, w, h, yaw: transitBearing(chartPath, w, h) };
              eye = transitEye(flightBearing.yaw, playhead(course, s.state.elapsed), 1, reduced.matches);
            } else eye = transitAngle(course, s.state.elapsed, width / height, next !== 'ship', reduced.matches);
            if (Math.abs(Math.sin((input.azimuth - eye.azimuth) / 2)) > 1e-5 || Math.abs(input.polar - eye.polar) > 1e-5)
              input.turnTo(eye.azimuth, eye.polar);
          }
        }
        holdLook(s, focalOf(h));
        if (rebaseChase) {
          chaseYawOffset = input.azimuth - heading + Math.PI / 2;
          chaseTiltOffset = input.polar - chaseTilt;
          rebaseChase = false;
        }
        if (perspective === 'chase' && (chaseYaw !== heading || chasePitch !== chaseTilt)) {
          chaseYaw = heading;
          chasePitch = chaseTilt;
          input.turnTo(heading - Math.PI / 2 + chaseYawOffset, chasePitch + chaseTiltOffset);
        }
      }
      const moving = input.update(reduced.matches ? 10 : dt);
      let displayed = zoomControl.display(input.distance, dt, reduced.matches);
      // A manual tilt or a scale change owns the camera until Recenter.
      if (next === 'ship' && autoFrame) {
        if (Math.abs(input.azimuth - lastAzimuth) > 1e-5 || Math.abs(input.polar - lastPolar) > 1e-5) autoFrame = false;
        else if (dockFit > 0 && dockFit >= previousFit) {
          const angle = Math.atan2(Math.sin(dockAzimuth - lastAzimuth), Math.cos(dockAzimuth - lastAzimuth));
          const f = previousFit === 1 ? 1 : (dockFit - previousFit) / (1 - previousFit);
          lastAzimuth += angle * f;
          lastPolar += (dockPolar - lastPolar) * f;
          input.setAngles(lastAzimuth, lastPolar);
        }
      }
      const fw = frame.clientWidth,
        fh = frame.clientHeight;
      if (!fw || !fh) return false;
      // Admiral's rail and bearings share the window with the destination marker.
      const beaconBox = admiral && !beacon.hidden ? beacon.getBoundingClientRect() : undefined;
      const beaconSize = { w: beaconBox?.width ?? 0, h: beaconBox?.height ?? 0 };
      const beaconBlocks = beaconSize.w
        ? measureOverlays(frame, '.am-zoom, .am-zoom .ad-presets, .am-zoom .ad-back, .am-zoom .ad-views, .ad-views button, .sn-heading, .sn-contact, .sn-orbit')
        : [];
      // A focused orbital fit blends into the same local camera as its range crosses the ring.
      const endpoint = s.destination || course?.approach;
      const onCourse = !action && !spectator && chartTarget && course && endpoint && next === 'navigation' && !following;
      const glide = admiral && alone && course && !course.passage && endpoint && !layers.surface && !layers.escort;
      // Preserve the chart behind the transfer until the whole track is in
      // view. Only then can another chart replace it without a visible cut.
      const lens = following ? 'tactical' : next;
      const backdrop =
        glide && !reduced.matches &&
        (onCourse || (routePhase && lens !== 'navigation' && lens !== 'solar'));
      const motion = travel.update(
        borrowed ? 'navigation' : backdrop ? routeSource : lens,
        dt,
        // The room itself shrinks away. Have the station ring ready behind it.
        borrowed || reduced.matches || (admiral && routePhase === 1),
        admiral && !gliding && !battle,
      );
      const hands = input.zoomGeneration + input.rotationGeneration;
      const shot = shots.step(dt, reduced.matches, hands !== shotHands || input.pressed, next !== 'ship');
      const route = routeBlend(routePhase, !!onCourse, motion.navigation === 1 ? dt : 0, !!action || !glide || reduced.matches);
      routePhase = route.phase;
      const { chartInk, courseInk, models: inFlight } = route;
      const transferGoal = following ? 1 : 0;
      transferMix = toward(transferMix, transferGoal, reduced.matches ? 1 : dt / 0.44);
      // Render live meshes even when entering from a chart. The underlying
      // ruler, travel state and battle focus stay on their original scale.
      const { tactical: proximity, navigation: chartWeight, solar: solarWeight } = spectator
        ? { tactical: 0, navigation: 0, solar: 0 }
        : motion;
      if (gliding && motion.moving && !surfaceId) {
        // The instrument on its way out keeps the range of the one coming in.
        const range = lensRange(zoomMode(), displayed, orbitalScale, nearest());
        if (next !== 'ship') close.distance = Math.min(SHIP_MAX, lensAt('ship', range, orbitalScale, nearest()));
        if (next !== 'tactical' && !following) tacticalDistance = Math.max(nearest(), Math.min(plotEdge, range));
        if (next !== 'navigation') navigationDistance = lensAt('navigation', range, orbitalScale, nearest());
        if (next !== 'solar') solarDistance = range;
      } else gliding = false;
      const km = next === 'tactical' || following ? displayed : tacticalDistance;
      const formation = tacticalZoom(km);
      // Keep local metre-scale contacts in the orbit scene through the
      // engagement. At sensor ranges use magnified tracks at Aurora's fix.
      if (unified) formation.blend = admiral ? theaterBlend(km, plotEdge) : formationBlend(km);
      const tacticalWeight = proximity - chartWeight;
      const blend = chartWeight + tacticalWeight * formation.blend;
      const locked = admiral && next !== 'cinematic' && !watch && !layers.exercise && !layers.strike && !inspectingBays;
      const pinned = locked && !battleOverview && battle && battle.focus !== battle.game.flag ? battle.focus : undefined;
      // In peace the scene about her and the plot of the ranges round it are on one scale.
      const scaled = locked && !battle && !following;
      const plotGoal = scaled ? 1 : 0;
      plotMix = toward(plotMix, plotGoal, reduced.matches || km <= ADMIRAL_FORMATION ? 1 : dt / 0.5);
      const plotShare = smooth(plotMix);
      const plotScale = plotShare ? plotRuler(km) : undefined;
      // Past the hulls about her the rim of the plot is the ring of the compass.
      const rimSpan = Math.min(fw, fh) / 2 / bearingDial(scope.clientWidth, scope.clientHeight, 0, 0).radius;
      const sceneKm = plotScale
        ? mixScale(km, plotScale.sceneKm * (1 + (rimSpan - 1) * ramp(km, FLAT_FROM, FLAT_AT)), plotShare)
        : km;
      // The close view of the ship is never on the scale of the plot, whatever range the plot was left at.
      const plotDepth = plotShare * proximity;
      const bend = (range: number) => (plotScale ? 1 + (plotScale.bend(range) - 1) * plotDepth : 1);
      // A station is drawn whole beside her. Farther off the plot has a mark for it.
      // She lets go of her station before the contacts far outside come in over it.
      const yardShare = 1 - ramp(km, YARD_FROM, YARD_GONE) * plotDepth;
      const worksShare = 1 - ramp(km, WORKS_FROM, WORKS_GONE) * plotDepth;
      const farShare = ramp(km, FAR_FROM, FAR_IN);
      const hullSize = admiralHullSize(Math.min(fw, fh));
      if (berthOrbit) controlBoxes = measureOverlays(scope, '[data-orbit-control]');
      const focus = locked
        ? {
            name: blockView && !observer && !remote ? undefined :
              observer?.ship.name ?? pinned?.name ?? remote?.ship.name ?? layers.escort,
            hull: observer?.ship.hull ?? remote?.ship.hull,
            unit: observer?.ship.unit ?? remote?.ship.unit,
            admiral,
            picked,
            hullSize,
            centerHost: berthOrbit,
            outKm: berthOrbit && layers.field ? furthestWork(layers.field(center)) : undefined,
            shipOrigin: !!action,
            portTraffic: !!layers.tender && navigationInk && !operations && !battle && !surfaceId && chartWeight === 1,
            radius: action ? Math.min(scope.clientWidth, scope.clientHeight) * 0.43 : battleOverview ? Math.min(fw, fh) * 0.39 : held?.radius,
            workArea: operations ? operationBounds(scope.clientWidth, scope.clientHeight) : undefined,
            fade: scopeFade(),
            controls: blend > 0 ? chartOverlays() : [],
            // An encounter has its own frame, wherever the chart was slid to before it.
            pan: !action && (pan.x || pan.y) ? pan : undefined,
            knee: AU_KM,
          }
        : undefined;
      const sight = eyeOf && locked && !surfaceId ? { ...eyeOf, focal: focalOf(h) } : undefined;
      if (admiral && focus && blend > 0 && !observer && !pinned && !layers.escort && !blockView && !berthOrbit)
        focus.controls.push(flagshipBadge(shipAt, chartHull(hullSize)));
      const engagement = battle && blend < 1 && next !== 'cinematic' ? battle : undefined;
      reportFormation(next === 'tactical' && formation.blend < 0.5);
      // The normalized shares preserve a logarithmic dolly even when a
      // shortcut skips levels or the pilot reverses before settling.
      const chartMix = blend ? chartWeight / blend : 0;
      const systemMix = chartWeight ? solarWeight / chartWeight : 0;
      const proximityScale = blend < 1 ? (proximity - blend) / (1 - blend) : 0;
      const cinemaGoal = next === 'cinematic' ? 1 : 0;
      cinemaTransition = toward(cinemaTransition, cinemaGoal, reduced.matches ? 1 : dt / 0.85);
      const film = smooth(cinemaTransition);
      const scaleGoal = linear ? 1 : 0;
      linearMix = toward(linearMix, scaleGoal, reduced.matches ? 1 : dt / 0.4);
      // A fitted route borrows the bearing. Hold the underlying chart
      // steady and turn the sky once, with the travel of the models.
      const chartEye = action ? { azimuth: 0, polar: 0.32 } : berthOrbit
        ? { azimuth: 0, polar: w < h ? 0.16 : 0.52 }
        : onCourse && routeEye && inFlight < 1 ? routeEye : input;
      const { azimuth, polar } = next === 'cinematic' ? close : surfaceId ? chartPose : chartEye;
      const rig = next === 'cinematic' ? input : cinema;
      const filmDistance = next === 'cinematic' ? displayed : cinema.distance;
      const dial = tacticalProjection(
        dialRadius(scope.clientWidth, scope.clientHeight),
        km,
        azimuth,
        smooth(linearMix),
        polar,
      );
      let reach = next === 'solar' ? displayed : solarDistance;
      let orbit = action ? chartZoom(orbitalScale, action.km) : berthOrbit ? LOCAL_RING : next === 'navigation' ? displayed : navigationDistance;
      if (glide && onCourse) orbit = routeOrbit;
      const behind = inFlight < 1;
      const flying = locked && !gliding && systemMix > 0 && systemMix < 1 && !surfaceId && behind;
      if (flying) ({ orbit, solar: reach } = chartFlight(orbitalScale, orbit, reach, systemMix, scaleFits?.solarNear));
      const gridGoal = Number(blockView && locked && !surfaceId);
      gridMix = toward(gridMix, gridGoal, reduced.matches ? 1 : dt / 0.38);
      const local =
        behind && chartMix > 0 && systemMix < 1
          ? localFrame(
              s,
              scope.clientWidth,
              scope.clientHeight,
              surfaceId ? chartPose.distance : orbit,
              dial.angle,
              center,
              polar,
              orbitalScale,
              focus,
              working,
              gridMix && !borrowed && !systemMix && !onCourse && !operations ? { pin: gridPin, mix: smooth(gridMix) } : undefined,
              sight,
            )
          : null;
      const reading = local?.grid?.reading;
      if (!sameGrid(reading, gridReading)) rulerDistance = 0;
      // Changing from a small moon to a larger world can put the old
      // near-orbit fit inside the new globe. Keep wider ranges untouched.
      if (blockView && scaleFits && reading && reading.radius !== gridReading?.radius) {
        const near = scaleFits.lens(scaleFits.localNear(reading.radius), true).distance;
        if (input.requestedDistance < near) input.setDistance(near);
      }
      if (reading && !reading.center.key) gridPin = undefined;
      gridReading = reading;
      const inspect = next === 'navigation' && !motion.moving && local && layers.surface && !exitSurface ? local : null;
      if (inspect && surfaceId !== inspect.id) {
        if (!surfaceId) Object.assign(chartPose, { azimuth: input.azimuth, polar, distance: input.distance });
        cancelZoom();
        surfaceId = inspect.id;
        setRuler('surface');
        const [x, y] = inspect.ring.position;
        // Look from the day side, offset to show relief at the terminator.
        daySide = Math.atan2(-y, -x) + 0.68;
        input.setAngles(daySide, 1.22);
        const bounds = zoomRange('surface');
        input.minDistance = bounds.min;
        input.maxDistance = bounds.max;
        input.setDistance(1);
        displayed = 1;
      }
      surfaceMix = toward(surfaceMix, inspect ? 1 : 0, reduced.matches ? 1 : dt / 0.48);
      const detail = smooth(surfaceMix) * (chartWeight - solarWeight);
      updateRuler(zoomMode());
      const progress = stopPosition(rulerStops, input.distance) / (rulerStops.length - 1);
      modes.style.setProperty('--zoom', Math.round(progress * 100) + '%');
      // Past the last planet the chart is handed to whoever draws on there.
      const beyond = layers.beyond?.ready() && locked && behind ? layers.beyond : undefined;
      if (focus && beyond) focus.knee = kneeAt(reach / AU_KM) * AU_KM;
      // Out there is one middle, and no lens: a chart that looked at another place has let go of it by then.
      if (sight && beyond && reach > 14 * AU_KM) sight.mix *= 1 - ramp(Math.log(reach / AU_KM), Math.log(14), Math.log(33));
      const solar =
        behind && systemMix > 0
          ? solarFrame(
              s,
              scope.clientWidth,
              scope.clientHeight,
              reach,
              dial.angle,
              layers.belt,
              polar,
              focus,
              scaleFits?.legKm,
              sight,
            )
          : null;
      if (focus && local && solar) morphCharts(local, solar, systemMix);
      chartRadius = (next === 'solar' ? solar : local)?.radius;
      const chartFrame = local && solar ? blendCharts(local, solar, systemMix) : (local ?? solar);
      // The WebGL camera places the followed hull on its chart fix. In
      // Local that fix can travel anywhere relative to the grid origin.
      // So can one on a chart about another place, or on one slid aside.
      const onView = (point: 'ship' | 'axis') => {
        const [a, b] = [local?.view.screen(local[point]), solar?.view.screen(solar[point])];
        if (!locked) return middle;
        return a && b ? { x: a.x + (b.x - a.x) * systemMix, y: a.y + (b.y - a.y) * systemMix } : (a ?? b ?? middle);
      };
      const chartShip = onView('ship');
      const chartAxis = onView('axis');
      shipAt = chartShip;
      if (course && inFlight > 0) {
        chartRadius = localDistance = localLens = undefined;
        if (chartPath?.course !== course) chartPath = courseTracks(course, rotating);
        if (onCourse && chartTarget) {
          routeFocus = chartTarget;
          routePose = {
            azimuth: input.azimuth,
            polar: input.polar,
            distance: orbitReach(orbitalScale, displayed) / orbitReach(orbitalScale, overview),
          };
        }
        // Manual range and tilt remain independent of the automatic framing.
        const goal = layers.smartZoom && chartTarget === 'Route' ? flightZoom(course, s.state.elapsed) : 1;
        followZoom = settleZoom(followZoom, goal, dt, reduced.matches);
        const map = courseFrame(
          s,
          chartPath,
          scope.clientWidth,
          scope.clientHeight,
          routePose,
          routeFocus,
          admiral,
          routeArea,
          followZoom,
        );
        if (chartFrame) {
          morphCourse(map, chartFrame, inFlight, chartEye, solar ? { ...solar.sun, r: solar.sunSize * solarWeight } : undefined);
        }
        write(scope, 'opacity', '1');
        const ctx = scopeContext(scope, pixelRatio);
        ctx.save();
        if (flightTracks && courseInk < 1) {
          ctx.globalAlpha = ink.navigation * inFlight * (1 - courseInk);
          drawRouteTrace(ctx, map, s.state.elapsed, inFlight);
        }
        ctx.globalAlpha = ink.navigation * courseInk;
        hits = navigationInk && courseInk > 0
          ? drawCourse(ctx, map, s, orbits, labels, true, {
              tracks: flightTracks,
              route: admiral,
              assist: layers.assist,
              flags: layers.flags,
              figures: layers.figures,
              paths: layers.paths,
              overlays: admiral ? [...chartOverlays(), flagshipBadge(map.ship, map.ship.r)] : [],
            })
          : [];
        if (admiral && tacticalInk && !battle && courseInk > 0) {
          ctx.globalAlpha = ink.tactical * courseInk;
          hits.push(...fleetBearings(ctx, dial, s, [...chartOverlays(), ...hits], undefined, map.ship, layers.units));
        }
        ctx.restore();
        if (admiral) {
          const pin = flagshipMark(ctx, map.ship, map.ship.r * (2 - inFlight));
          if (pin) hits.unshift(pin);
        }
        renderCourse(s, map, w, h, layers.systems, layers.flights);
        const label = (map.power / routePose.distance).toFixed(2) + '×';
        reword(readout, label);
        return (
          moving ||
          followZoom !== goal ||
          route.moving ||
          motion.moving ||
          transferMix !== transferGoal ||
          tacticalFade !== tacticalGoal ||
          navigationFade !== navigationGoal
        );
      }
      const gone = beyond && solar && systemMix === 1 ? beyondMix(reach / AU_KM) : 0;
      if (gone !== 1 && sky.group.parent !== scene) scene.add(sky.group);
      if (!gone) leaveFar();
      const farPose = (): BeyondPose => ({
        renderer, camera, sky: sky.group, reach: reach / AU_KM, radius: solar!.radius, angle: dial.angle, polar,
        x: frame.offsetLeft + scope.offsetLeft + scope.clientWidth / 2 + chartShip.x,
        y: frame.offsetTop + scope.offsetTop + scope.clientHeight / 2 + chartShip.y,
        width: w, height: h, mix: gone, jd: s.jd,
        ship: s.state.position.map((km) => km / AU_KM) as [number, number, number],
        sun: solar!.sunSize, worlds: new Map(solar!.planets.map((p) => [p.body.id, p.size])), dt, still: reduced.matches,
      });
      if (beyond && gone) farScene = beyond;
      if (beyond && gone === 1) {
        // The far picture is alone. Nothing of the chart is worked out or drawn.
        camera.position.set(0, 0, 0);
        shipOrbit(dial.angle, polar, camera.quaternion);
        camera.zoom = 1;
        camera.near = 0.02;
        camera.far = sightFar;
        camera.setViewOffset(w, h,
          w / 2 - (frame.offsetLeft + scope.offsetLeft + scope.clientWidth / 2) - chartAxis.x,
          h / 2 - (frame.offsetTop + scope.offsetTop + scope.clientHeight / 2) - chartAxis.y, w, h);
        camera.updateMatrixWorld();
        sky.group.position.copy(camera.position);
        sky.group.scale.setScalar(1);
        sky.setOpacity(layers.stars ? 0.84 : 0.5);
        const tracing = sky.trace?.(dt, input.pressed && moving, reduced.matches);
        hits = [];
        first = false;
        write(scope, 'opacity', '0');
        reword(readout, admiralRange(reach, layers.units));
        const alive = beyond.draw(farPose());
        return moving || zoomControl.moving || motion.moving || moved.moving || tracing || (panHome && !!(pan.x || pan.y)) || (alive && 'ambient');
      }
      const distance = next === 'ship' ? displayed : close.distance;
      const flight = s.planning && !s.preview ? s.route[s.legIndex]?.course : s.course;
      if (tracking !== (flight ?? undefined)) {
        tracking = flight ?? undefined;
        if (!first && next === 'cinematic' && film === 1 && blend === 0) handoff.begin(camera.quaternion, 0.7);
      }
      const fit = Math.max(0.84, (0.88 * h) / fw, (0.76 * h) / fh);
      let r = distance * fit;
      // Keep the hull's true pitch at every scale.
      const capture = dockFit * (1 - blend);
      ship.quaternion.copy(s.motion.pose);
      illuminate(aurora.hull.material, layers.systems);
      craft.update(
        engagement && !engagement.game.deck ? securedFlights : layers.flights,
        1 - blend,
        engagement?.game.wing ?? layers.systems.wing,
        admiral ? engagement?.game : undefined,
      );
      const live =
        selectedCraft &&
        layers.flights[selectedCraft.fighter ? 'eagles' : 'petrels'].live?.members.find(
          (u) => u.name === layers.escort,
        );
      const canFollow = locked || (!unified && next === 'ship' && !watch && !layers.exercise && !layers.strike);
      const aircraft =
        canFollow &&
        !battle &&
        !observer &&
        selectedCraft &&
        (live || selectedCraft.flight.airborne) &&
        (live || selectedCraft.root.visible || blend === 1)
          ? selectedCraft
          : undefined;
      const escort = aircraft && escortLength ? { position: aircraft.root.position, length: escortLength } : undefined;
      // The closed B-deck bays are opaque. Hold on the selected aperture
      // while a craft is behind the plating, then track its actual mesh.
      // A fighter under tow on the apron is in the open: follow her own mesh.
      if (escort && live?.fighter && live.stage !== 'Strike below' && (live.mechanical || live.stage === 'Secured')) {
        const tube = launchTubes[Number(live.second)];
        if (live.outbound) {
          // Follow the last part of the stroke so the camera is already
          // travelling with the fighter when the catapult releases it.
          const follow = ramp(live.phase, 0.35, 0.4);
          escort.position = tubeFocus.set(tube.x, live.side * tube.y, tube.z + 1).lerp(escort.position, follow);
          escort.length = 66 + (escort.length - 66) * follow;
        } else {
          escort.position = tubeFocus.set(lift.x, live.side * lift.y, liftTop);
          escort.length = 46;
        }
      }
      if (layers.escort && canFollow && !battle && !observer && !aircraft) select('flagship', next === 'ship');
      const exterior =
        !engagement && !watch && next === 'ship' && !layers.exercise && !layers.strike && !inspectingBays && !blend;
      const wide = watch?.shot === 'Deck' || watch?.shot === 'Wide';
      history.update(
        engagement ? securedFlights : layers.flights,
        layers.systems.wing,
        wide ? watch.craft : exterior && ((unified && !admiral) || layers.tracks) ? 'formation' : undefined,
      );
      drill.update(layers.exercise?.play, dockFit > 0, layers.strike?.play);
      const shieldMoving = aurora.shields.update(
        layers.systems.shield,
        !engagement && layers.shield && blend < 0.25 && !watch && !layers.exercise,
        layers.strike?.play,
        dt,
        reduced.matches,
      );
      const burning = aurora.damage.update(layers.damage, dt, canvas.height, reduced.matches);
      const exhaustLength = (42 + 36 * s.burn) * (1 + 0.3 * film);
      burnAsFitted();
      jets.fire(s.motion, 1 - 0.38 * blend, exhaustLength, reduced.matches);
      for (const lamp of lamps) lamp.scale.setScalar(glowing * (13 + 36 * s.motion.drive) * (aurora.bells?.(s.motion.drive) ?? 1));
      origin.fromArray(s.state.position);
      first = false;
      shipOrbit(azimuth, polar, camera.quaternion);
      if (surfaceId) {
        shipOrbit(input.azimuth, input.polar, inspection);
        inspectionDistance = displayed;
      }
      if (detail) camera.quaternion.slerp(inspection, detail);
      ship.visible = detail < 1 && !observer;
      ship.scale.setScalar(Math.max(0.001, 1 - detail) / 360);
      if (film > 0) {
        let framing = 1.1;
        if (flight) {
          // Aim at the predicted berth during braking. A pilot's saved orbit
          // has no influence on the cinematic approach.
          shipOrbit(flipShot(flight).capture - 1.96, 1.03, arrivalView);
          framing = director.frame(flight, s.state.elapsed, arrivalView, reduced.matches);
        } else shipOrbit(heading - 1.12, 1.12, director.orientation);
        if (dockFit) director.orientation.slerp(portView, dockFit);
        director.adjust(rig.azimuth, rig.polar);
        if (next === 'cinematic') camera.quaternion.copy(director.orientation);
        const shotFit = Math.max(0.96, (1.08 * h) / fw, (0.85 * h) / fh);
        r = mixScale(r, framing * shotFit * filmDistance, film);
      }
      // Frame the port and Aurora together. Both stay in the same
      // physical coordinate system through the last metres of capture.
      const approach = berth ? Math.sqrt(Math.min(1, berth.range)) : 0;
      const portrait = smooth(Math.max(0, Math.min(1, (1.12 - fw / h) * 1.8)));
      // Pull back and frame the midpoint of the berth and hull together.
      // Return the pivot to Aurora as the viewer zooms in.
      const yard = berth && dockFit ? stationScale(berth.port) : 0;
      const yardSize = dockFit * Math.min(1, yard / 5.6);
      const berthFrame = yardSize * smooth(Math.max(0, Math.min(1, (distance - 0.48) / 0.52)));
      // Wide, short displays leave little height above the controls.
      // Keep the entire docked pair visible at the standard zoom stop.
      const landscape = smooth(Math.max(0, Math.min(1, (600 - h) / 200))) * Math.min(1, fw / fh);
      const overheadMargin = unified ? 0.55 * Math.cos(polar) ** 4 : 0;
      // The end-on portrait view needs less horizontal room than the
      // oblique view. Keep the same hull scale when clear of the berth.
      // A small ship has neighbours on both sides. Leave room for them at
      // the normal zoom stop, while keeping close-ups centred on her keel.
      // A phone has the length for the pier one way or the other, so there it is she who fills the view.
      const yardMargin = other?.pier ? 1.46 + (layers.voyage ? -0.96 * Math.max(portrait, landscape) : 0.46 * portrait) : admiral ? 1.08 - 0.18 * portrait : 1.08 + 0.6 * portrait;
      const stationFit = (frame: number) =>
        fit *
        (1 + (0.14 + 0.13 * portrait) * approach + frame * (yardMargin + overheadMargin + (layers.voyage ? 0.1 : 1.35) * landscape));
      const zoom = berthZoom(distance, berthFrame) * (1 - film) + filmDistance * film;
      // Keep the docked pair in frame. Admiral stays over the selected
      // keel while the other decks can shift towards the docking arm.
      const tilt = unified ? 1 : smooth(Math.min(1, polar / 0.9));
      const compose = capture * (film + (1 - film) * tilt);
      r = mixScale(r, stationFit(berthFrame) * zoom, compose);
      const shiftX =
        (locked || mooring?.angle ? 0 : 1 - proximity) *
        compose *
        Math.min(fw * (0.027 + 0.05 * portrait * approach), h * 0.085);
      const shiftY = (locked || mooring?.angle ? 0 : 1 - proximity) * compose * Math.min(fh * 0.009, fw * 0.018);
      // Narrow the field for the time lapse. The off-axis globe stays round
      // and the starports align with the orthographic lanes as our ship moves.
      camera.zoom = berthOrbit ? 8 : 1;
      camera.near = watch || layers.exercise || layers.strike ? 0.001 : 0.02;
      camera.far = sightFar;
      if (layers.voyage || moved.x || moved.y) {
        // At a berth the pier has a frame of its own, but for the screen of a phone: a card takes half the picture there.
        const over = next !== 'ship' ? undefined : shot ? shots.clear : dockFit < 0.5 || portrait > 0.5 || landscape > 0.5 ? layers.voyage?.card : undefined;
        const card = over ? document.querySelector(over) : undefined;
        const goal = clearOf(card?.getBoundingClientRect(), (locked ? scope : frame).getBoundingClientRect());
        const ease = first || reduced.matches ? 1 : 1 - Math.exp(-4 * dt);
        moved.moving = Math.abs(goal.x - moved.x) + Math.abs(goal.y - moved.y) > 0.5;
        moved.x = moved.moving ? moved.x + (goal.x - moved.x) * ease : goal.x;
        moved.y = moved.moving ? moved.y + (goal.y - moved.y) * ease : goal.y;
      }
      // The Admiral's scene shares the chart's centre. That is the middle of
      // the canvas until a command sheet moves the chart clear of itself.
      camera.setViewOffset(
        w,
        h,
        locked
          ? w / 2 - (frame.offsetLeft + scope.offsetLeft + scope.clientWidth / 2) - chartWeight * chartAxis.x - moved.x * (1 - blend)
          : w / 2 - frame.offsetLeft - fw / 2 - shiftX - moved.x * (1 - blend) - blend * chartMix * (1 - detail) * (chartFrame?.ship.x ?? 0),
        locked
          ? h / 2 - (frame.offsetTop + scope.offsetTop + scope.clientHeight / 2) - chartWeight * chartAxis.y - moved.y * (1 - blend)
          : h / 2 -
              frame.offsetTop -
              fh / 2 -
              shiftY -
              moved.y * (1 - blend) -
              blend *
                (scope.offsetTop + (scope.clientHeight - fh) / 2 + chartMix * (1 - detail) * (chartFrame?.ship.y ?? 0)),
        w,
        h,
      );
      const focal = (h * camera.projectionMatrix.elements[5]) / 2;
      const localRig =
        !spectator &&
        (unified || !!escort) &&
        !watch &&
        !layers.exercise &&
        !layers.strike &&
        !inspectingBays &&
        !film &&
        blend < 1;
      const shipEdge = mixScale(fit * SHIP_MAX, stationFit(yardSize) * berthZoom(SHIP_MAX, yardSize), dockFit * tilt);
      if (proximityScale > 0 && !localRig) {
        const dialSize = bearingDial(scope.clientWidth, scope.clientHeight, azimuth, polar).radius;
        const size = Math.max(0.78 * dial.radius, dialSize * (0.87 - 0.08 * dockFit));
        const entry = Math.max(shipEdge, (focal * (236 / 360) * 0.8) / size);
        const limit = (focal * (236 / 360)) / dial.shipSize;
        r = mixScale(r, mixScale(entry, limit, formation.pullback), proximityScale);
      }
      const dialPixels = locked ? hullSize : dial.shipSize;
      const markerPixels = chartFrame ? mixScale(dialPixels, chartFrame.size, chartMix) : dialPixels;
      const chartDistance = (focal * (236 / 360)) / markerPixels;
      if (blend > 0) r = mixScale(r, chartDistance, blend);
      // Keep the selected model in front of chart contacts (depth 12)
      // and planets (depth 28) without changing its projected size.
      if (locked && !spectator && !detail && blend === 1 && r > 6) {
        ship.scale.multiplyScalar(6 / r);
        r = 6;
      }
      const turning = handoff.apply(camera.quaternion, dt, reduced.matches);
      camera.position.set(0, 0, r).applyQuaternion(camera.quaternion);
      if (!locked && berthFrame && proximity < 1 && mooring) {
        const center = mooring.angle ? 2210 : yard > 5 ? 940 : 420;
        deckCenter
          .set(-mooring.x, center - mooring.y, -mooring.z)
          .applyAxisAngle(vertical, mooring.angle * 2)
          .multiplyScalar((berthFrame * smooth(Math.max(0, Math.min(1, (distance - 0.62) / 0.38)))) / metresPerUnit)
          .applyQuaternion(berthing);
        camera.position.addScaledVector(deckCenter, (1 - proximity) / 360);
      }
      // Slide the orbit pivot to the flight deck for inspection. Dolly back
      // to the centre of mass as the pilot zooms out or recentres.
      if (inspectingBays && input.distance >= 0.96 && input.requestedDistance >= 0.96) inspectingBays = false;
      if (inspectingBays) {
        const amount = smooth(Math.max(0, Math.min(1, (0.96 - distance) / 0.44)));
        // Fill the clear frame from the apron to the lane doors. Pull back
        // for a grazing angle so orbiting through the stern never clips the
        // camera.
        const span = Math.max((92 * h) / fh, (100 * h) / fw);
        const limit = 178 - 86 * smooth(Math.min(1, Math.abs(Math.cos(polar)) / 0.38));
        camera.position.setLength(mixScale(r, Math.max(span, limit) / 360, amount));
        deckCenter.set((apron.aft + slot.fore) / 2, 0, liftTop / 2).applyQuaternion(ship.quaternion);
        camera.position.addScaledVector(deckCenter, amount / 360);
      }
      let trackingCraft = false;
      if (watch)
        trackingCraft = flightCamera(
          camera,
          ship.quaternion,
          watch,
          layers.flights[watch.craft],
          w,
          h,
          reduced.matches ? 10 : dt,
          layers.systems.wing,
        );
      if (layers.exercise)
        trackingCraft = weaponCamera(camera, ship.quaternion, layers.exercise, w, h, reduced.matches ? 10 : dt);
      if (layers.strike)
        trackingCraft = shieldCamera(camera, ship.quaternion, layers.strike, w, h, reduced.matches ? 10 : dt);
      if (map && !spectator) {
        const localOrders = !!(
          localRig &&
          locked &&
          engagement &&
          (next === 'ship' || (next === 'tactical' && formation.blend < 0.5))
        );
        const active = localOrders && perspective === 'top';
        if (active !== map.active || localOrders !== map.ready) {
          map.enable(active, localOrders);
          input.onPan = active ? map.drag : undefined;
          input.onShiftPan = localOrders ? map.drag : undefined;
          canvas.style.cursor = active ? 'crosshair' : '';
        }
        // A right-click projects onto the camera's focal plane. Only the
        // top-down map takes over the usual orbit drag for box selection.
        const charted = !localOrders && next === 'navigation' && chartPlace ? battle || undefined : undefined;
        orders?.bind(
          localOrders && (active || engagement?.game.patrolling) ? engagement : charted,
          charted && ((left, top) => chartPlace?.(left, top)),
        );
        input.onBox = active && engagement?.control ? orders?.drag : undefined;
        map.tick(dt);
      }
      // Shift and a drag slide a chart about. In Local that draws a box, and
      // the route has a frame of its own.
      const slides = locked && !spectator && (next === 'navigation' || next === 'solar') &&
        !blockView && !berthOrbit && !action && !operations && !surfaceId && !chartTarget;
      input.shiftKeysPan = slides;
      if (slides) input.onShiftPan = slide;
      else {
        if (input.onShiftPan === slide) input.onShiftPan = undefined;
        panHome = true;
      }
      // The grid opens about her, and another pick moves it off.
      const strayed = blockView ? (gridPin && gridPin.key !== OWN_SHIP ? 'pinned' : undefined)
        : !panHome && (pan.x || pan.y) ? 'slid'
        : crossed && perspective === 'free' ? 'turned' : undefined;
      if (strayed !== astray) reportAstray?.((astray = strayed));
      const framing = localRig
        ? frameVessel(camera, ship, {
            dt: reduced.matches ? 1 : dt,
            radius: r,
            shipEdge,
            zoom: distance,
            fit,
            km: sceneKm,
            proximity: proximityScale,
            blend,
            focal,
            span: Math.min(fw, fh),
            battle: engagement,
            mapCentre: map?.pivot,
            heldDistance: held?.distance,
            heldLens: held?.lens,
            escort,
            hullLength: observer?.ship.span,
            locked,
            chartDistance,
            // Keep measuring distances in the real foreground frame.
            trueScale: admiral && !observer && !escort,
          })
        : undefined;
      // A shot has the eye for a while. All that was worked out above goes on, so it comes back to where it would have been.
      if (shot && framing && !engagement) {
        const share = shots.weight * (1 - smooth(Math.min(1, 2 * blend)));
        const perMetre = sceneUnitsPerMetre * framing.scale;
        const span = fw < fh ? Math.max(shot.span, acrossHer(shot.round, shots.whole)) : shot.span;
        shipOrbit((shot.round * Math.PI) / 180 + Math.PI / 2, Math.PI / 2 - (shot.rise * Math.PI) / 180, shotEye).premultiply(ship.quaternion);
        shotAt.fromArray(shot.at).applyQuaternion(ship.quaternion).multiplyScalar(perMetre);
        camera.position.addScaledVector(from.set(0, 0, framing.depth).applyQuaternion(camera.quaternion), -1).lerp(shotAt, share);
        camera.quaternion.slerp(shotEye, share);
        framing.depth = mixScale(framing.depth, (span * perMetre * focal) / Math.min(fw, fh), share);
        camera.position.add(from.set(0, 0, framing.depth).applyQuaternion(camera.quaternion));
        camera.near = Math.min(camera.near, Math.max(0.00002, modelNear(framing.depth)));
        camera.updateProjectionMatrix();
      }
      if (map && (map.ready || orders?.enabled) && engagement && framing) {
        const metresPerPixel = framing.depth / (focal * framing.scale * sceneUnitsPerMetre);
        map.update(
          engagement.game,
          ship.quaternion,
          camera.quaternion,
          delta.copy(framing.pivot).multiplyScalar(1 / sceneUnitsPerMetre),
          metresPerPixel,
          Math.min(fw, fh),
        );
        if (layers.mapInset) map.draw(layers.mapInset, engagement, fw, fh);
      }
      // About another place than the ship, her hull goes to her own fix. It is
      // moved across the screen at the depth it has, so nothing else changes.
      const aside = locked && chartFrame && !local?.grid && !berthOrbit ? chartWeight * (1 - detail) : 0;
      const across = ((framing?.depth ?? r) * aside) / focal;
      ship.position
        .set((chartShip.x - chartAxis.x) * across, (chartAxis.y - chartShip.y) * across, 0)
        .applyQuaternion(camera.quaternion);
      observed?.root.position.copy(ship.position);
      if (!spectator) {
        localDistance = framing?.distance;
        localLens = framing?.lens;
      }
      // Change only Aurora's visible geometry. The ship group also owns
      // the metre-scale tracks and battle, so its transform must stay exact.
      const flagship = locked && !observer && !escort && !pinned && !spectator && !freeView && !detail;
      const hullUnits = remote && battle ? battle.game.flag.length / metresPerUnit : 236;
      const pixels = (hullUnits * ship.scale.x * focal) / (framing?.depth ?? r);
      // The charts draw her smaller, for the ships about her.
      const least = chartFrame ? mixScale(hullSize, chartFrame.size, blend * chartMix) : hullSize;
      const magnification = flagship ? hullMagnification(pixels, least) : 1;
      const small = !watch && !layers.exercise && !layers.strike && (blend > 0.5 || flagship) && pixels < 108;
      const hull = aurora.chart(small && blend > 0.5, magnification, flagship);
      if (remote) hull.visible = craft.root.visible = drill.battery.visible = aurora.shields.root.visible = false;
      let animatingHull = false;
      let wrecking = false;
      aurora.dress(layers.fits?.aurora);
      if (observed && observer) {
        observed.dress(layers.fits?.[observer.ship.hull]);
        const { root, metresPerModelUnit } = observed;
        root.quaternion.copy(ship.quaternion);
        // Fit any hull to the same fraction of the window as Aurora.
        // The local dolly compensates for that normalisation in metres.
        root.scale.setScalar((ship.scale.x * 236 * metresPerModelUnit) / observer.ship.span);
        animatingHull = observed.update('Hull', dt, reduced.matches);
      }
      const chartCraft = pinned?.deck ? escorts.find((e) => e.root.name === pinned.name) : aircraft;
      const markerLength = pinned?.deck ? pinned.length : escort?.length;
      if (chartCraft && markerLength && blend > 0) {
        // The wing shares Aurora's local transform. Give the followed craft
        // its own readable silhouette once that transform becomes a chart icon.
        const { root } = chartCraft;
        if (!escortMarker || escortMarker.name !== root.name) {
          escortMarker?.removeFromParent();
          escortMarker = root.clone();
          scene.add(escortMarker);
        }
        const depth = framing?.depth ?? 1.15;
        escortMarker.visible = true;
        escortMarker.position.set(0, 0, -depth).applyQuaternion(camera.quaternion).add(camera.position);
        escortMarker.quaternion.copy(ship.quaternion).multiply(root.quaternion);
        escortMarker.scale
          .copy(root.scale)
          .multiplyScalar((markerPixels * blend * depth * metresPerUnit) / (focal * markerLength));
        if (blend === 1) ship.visible = false;
      }
      if (battle && (engagement || pinned || remote)) {
        if (!combat) {
          combat = battleFleet(dot);
          ship.add(combat.root, combat.effects);
          scene.add(combat.marker);
        }
        combat.frame(dt, canvas.height, reduced.matches);
        combat.update(battle.game, magnification, (hullUnits * metresPerUnit) / pixels);
        wrecking = combat.moving;
        combat.root.visible = combat.effects.visible = !!engagement || !!remote;
        if (remote && blend === 1 && !pinned) {
          combat.mark(battle.game.flag, (least * 1.15) / focal);
          combat.marker.quaternion.copy(ship.quaternion);
          combat.marker.position.set(0, 0, -1.15).applyQuaternion(camera.quaternion).add(camera.position);
          combat.root.visible = combat.effects.visible = false;
        }
        if (pinned && !pinned.deck && blend > 0) {
          // Carry the actual contact's geometry and orientation through
          // chart magnification. Aurora remains the simulation origin.
          // Use the compressed camera depth even on a direct jump from
          // missile scale, where a fixed depth would shrink it instantly.
          const depth = framing?.depth ?? 1.15;
          const physical = pinned.length * sceneUnitsPerMetre * (framing?.scale ?? 0);
          const pixels = markerPixels * blend * (1 - detail);
          combat.mark(pinned, physical + (pixels * depth) / focal);
          combat.marker.quaternion.copy(ship.quaternion);
          combat.marker.position.set(0, 0, -depth).applyQuaternion(camera.quaternion).add(camera.position);
          if (!engagement) ship.visible = false;
        }
      }
      if (!unified && next === 'ship' && !watch && !detail) {
        for (const { root, flight } of escorts)
          if (flight.airborne && root.visible) models.set(root, 'craft/' + root.name);
      }
      if (locked && !detail) {
        if (observer && observed) models.set(observed.root, fleetKey(observer.ship));
        if (beside && company) models.set(beside.root, fleetKey(company.ship));
        for (const { ship: hull, model } of consorts.values()) models.set(model.root, fleetKey(hull));
        if (ship.visible) {
          if (!remote && (!battle || battle.game.flag.hp > 0)) models.set(hull, 'flagship');
          if (engagement && combat) {
            for (const unit of engagement.game.contacts) {
              const model = unit.deck ? escorts.find((e) => e.root.name === unit.name)?.root : combat.model(unit);
              if (model?.visible) models.set(model, 'battle/' + unit.id);
            }
          } else if (!battle && craft.root.visible) {
            for (const { root, flight } of escorts)
              if (flight.airborne && root.visible) models.set(root, 'craft/' + root.name);
          }
        }
        if (combat?.marker.visible && battle) models.set(combat.marker, 'battle/' + battle.focus.id);
        if (escortMarker?.visible)
          models.set(escortMarker, pinned?.deck ? 'battle/' + pinned.id : 'craft/' + escortMarker.name);
      }
      // Inspect the door or lift on the carrier while the selected Eagle
      // is below deck. Use the same moving target as the flight camera.
      let aperture = escort?.position === tubeFocus ? tubeFocus : undefined;
      if (spectator && battle && (spectator.lane !== undefined || spectator.deck)) {
        tubeFocus.fromArray(spectator.position).sub(delta.fromArray(battle.game.flag.position));
        if (railPivot(spectator, tubeFocus)) aperture = tubeFocus.multiplyScalar(1 / metresPerUnit);
      }
      // A craft from Aurora's own deck is drawn by the flight deck, not the battle.
      const watched =
        spectator &&
        (spectator.deck ? escorts.find((e) => e.root.name === spectator.name)?.root : combat?.model(spectator));
      const span = spectator ? focusLength(spectator) : escort?.length;
      const inspectionMoving = freeView?.update(
        reduced.matches ? 10 : dt,
        aperture ? ship : watched ?? aircraft?.root ?? observed?.root ?? ship,
        (span ? span / metresPerUnit : 236) * ship.scale.x,
        framing?.depth ?? r,
        aperture,
        spectator?.id,
        dt,
      );
      const gazing = freeView?.mode === 'look';
      const room = ring ? ROOM + (1 - ROOM) * blend : 1;
      sky.group.position.copy(camera.position);
      sky.group.scale.setScalar(0.9 * room + 0.1);
      sky.setOpacity((layers.stars ? 1 - 0.48 * blend : blend * 0.52) + 0.32 * chartWeight);
      // Turned by hand beside the ship or far out, the sky shows its figures. Over a chart they would be in the way.
      const tracing = !!sky.trace?.(dt, input.pressed && moving && !watch && !battle && ((next === 'ship' && blend < 0.1) || gone > 0.5), reduced.matches);
      // Attach the orbit to the selected mesh even when the map is panned.
      const trackScale = ship.scale.x / metresPerUnit;
      trackOrigin.set(0, 0, 0);
      if (engagement)
        trackOrigin
          .fromArray(engagement.focus.position)
          .sub(delta.fromArray(engagement.game.flag.position))
          .applyQuaternion(ship.quaternion)
          .multiplyScalar(trackScale);
      else if (aircraft)
        trackOrigin.copy(aircraft.root.position).applyQuaternion(ship.quaternion).multiplyScalar(ship.scale.x);
      const showTrack = !freeView && (layers.orbitTrack || (unified && !engagement && !aircraft));
      tangent.update(
        s,
        showTrack && flightTracks && !watch && !layers.exercise && !layers.strike && !layers.vectors && !inspectingBays
          ? (1 - blend) * (1 - film)
          : 0,
        camera.position,
        layers.orbitTrack,
        trackOrigin,
        trackScale,
      );
      grid.visible = !freeView && layers.grid && blend < 1;
      grid.material.uniforms.opacity.value = 0.76 * (1 - blend);
      camera.updateMatrixWorld();
      // Keep the full yard in Ship, compress its silhouette around the
      // docking arm in formation, then hand off to instrument contacts.
      let traffic = false;
      let harboured = false;
      // A station she stands off is drawn where it lies, about its own
      // middle. At a berth it is drawn about the arm she is moored to.
      const sited = berth ?? standoff;
      station.mesh.visible = !!sited && blend < 1 && !layers.strike;
      if (sited && station.mesh.visible) {
        if (locked && !battle) places.set(station.mesh, facilityKey(sited.port));
        const nearby = sited.range < 12 && !watch && !layers.exercise;
        station.show(sited.port, dock, nearby ? (reduced.matches ? 0 : s.state.elapsed) : undefined);
        if (nearby) traffic = station.advance(dt, reduced.matches);
        station.sunlight.copy(origin).negate().transformDirection(camera.matrixWorldInverse);
        if (berth) station.mesh.quaternion.copy(berthing);
        else {
          const [x, y, z] = sited.tangent;
          hullPose(Math.atan2(y, x), Math.atan2(z, Math.hypot(x, y)), station.mesh.quaternion);
        }
        if (mooring?.angle) station.mesh.rotateZ(Math.PI);
        station.face(to.copy(origin).negate());
        const metres = sited.range * 1000;
        const perspective = s.freeFlight ? { scale: 1, gap: metres } : stationPerspective(metres);
        const scale =
          perspective.scale *
          (1 - blend) *
          (unified ? 1 : 1 - proximity * 0.48) *
          (1 - smooth(Math.max(0, Math.min(1, (sited.range - 4) / 2996))));
        const unit = 1 / (360 * metresPerUnit);
        station.mesh.visible = yardShare > 0;
        station.mesh.scale.setScalar(scale * unit * yardShare);
        if (ring || loop) ringBerth.set(-(mooring?.x ?? 0), -(mooring?.y ?? 0), -(mooring?.z ?? 0)).applyQuaternion(station.mesh.quaternion);
        const position = station.mesh.position
          .set(-(mooring?.x ?? 0), -(mooring?.y ?? 0), -(mooring?.z ?? 0))
          .applyQuaternion(station.mesh.quaternion)
          .multiplyScalar(scale * unit);
        if (metres > 0) {
          const direction = to.fromArray(sited.offset).normalize();
          if (berth && !s.freeFlight && !flight?.ports && berth.range < 9) {
            const normal = from.set(0, 1, 0).applyQuaternion(berthing);
            turn.setFromUnitVectors(normal, direction);
            direction
              .copy(normal)
              .applyQuaternion(horizon.identity().slerp(turn, smooth(Math.max(0, (berth.range - 1) / 8))));
          }
          position.addScaledVector(direction, perspective.gap * unit);
          ringBerth.addScaledVector(direction, metres);
        }
        if (berth && mooring && boats && working && berth.range < 12 && yardShare > 0.4) {
          // The station's frame at true scale, whatever the model is drawn at.
          boats.root.quaternion.copy(station.mesh.quaternion);
          boats.root.scale.setScalar(unit);
          boats.root.position
            .set(-mooring.x, -mooring.y, -mooring.z)
            .applyQuaternion(station.mesh.quaternion)
            .multiplyScalar(unit);
          if (metres > 0) boats.root.position.addScaledVector(to.fromArray(berth.offset).normalize(), metres * unit);
          boats.root.position.multiplyScalar(framing?.scale ?? 1);
          boats.root.scale.multiplyScalar(framing?.scale ?? 1);
          if (boats.update(working, berth.port)) traffic = true;
          harboured = true;
        }
      }
      if (!harboured) boats?.update(undefined, undefined);
      if ((framing || spectator) && station.mesh.visible) {
        if (engagement && !s.freeFlight) {
          // Keep the yard at the launch point as Aurora leaves it in the exercise.
          const { origin, flag } = engagement.game;
          station.mesh.position.addScaledVector(
            from.fromArray(origin).sub(to.fromArray(flag.position)).applyQuaternion(ship.quaternion),
            sceneUnitsPerMetre,
          );
        }
        station.mesh.position.multiplyScalar((framing?.scale ?? 1) * bend(sited?.range ?? 0));
        station.mesh.scale.multiplyScalar(framing?.scale ?? 1);
      }
      // The ship beside her, in the frame the station is drawn in: metres
      // from Aurora, her bow along her own track.
      if (beside && (beside.root.name !== company?.ship.name || blend >= 1)) {
        beside.dispose();
        beside = undefined;
      }
      sightFar = sightLeast;
      if (company && blend < 1) {
        if (!beside) {
          beside = makeCapital(company.ship, dot);
          scene.add(beside.root);
        }
        beside.root.visible = true;
        beside.dress(layers.fits?.[company.ship.hull]);
        const { root, metresPerModelUnit } = beside;
        const perMetre = sceneUnitsPerMetre * (framing?.scale ?? 1);
        const [x, y, z] = company.tangent;
        hullPose(Math.atan2(y, x), Math.atan2(z, Math.hypot(x, y)), root.quaternion);
        root.position.fromArray(company.offset).multiplyScalar(1000 * perMetre * bend(company.range)).add(ship.position);
        root.scale.setScalar(metresPerModelUnit * perMetre * (1 - blend));
        if (beside.update('Hull', dt, reduced.matches)) wake();
        // A large hull a long way off still has to be inside the view.
        const reach = (company.range * 1000 + company.ship.span) * perMetre;
        sightFar = Math.max(sightLeast, 1.5 * reach + camera.position.length());
      }
      // A transfer has an inertial screen. Only a change of posting in
      // the local view needs wall-clock smoothing. Seeks must be exact.
      const formed = blend < 1 ? companyShips : [];
      for (const [unit, { model }] of consorts) {
        if (formed.some((p) => unitOf(p.ship) === unit)) continue;
        model.dispose();
        consorts.delete(unit);
      }
      for (const { ship: hull, post, flight } of formed) {
        let consort = consorts.get(unitOf(hull));
        if (!consort) {
          consort = { ship: hull, model: makeCapital(hull, dot), at: new Vector3(...post) };
          consorts.set(unitOf(hull), consort);
          scene.add(consort.model.root);
        }
        const { model, at } = consort;
        const perMetre = sceneUnitsPerMetre * (framing?.scale ?? 1);
        to.fromArray(post);
        if (flight) at.fromArray(flight.offset);
        else if (at.distanceTo(to) > 1) {
          at.lerp(to, reduced.matches ? 1 : 1 - Math.exp(-dt / REFORM_SECONDS));
          wake();
        }
        model.dress(layers.fits?.[hull.hull]);
        model.root.visible = true;
        model.root.quaternion.copy(flight?.pose ?? ship.quaternion);
        model.thrust(flight ? s.motion.drive : 0, reduced.matches ? 0 : s.motion.drivePhase * 12 + hull.phase);
        model.root.position.copy(at);
        if (!flight) model.root.position.applyQuaternion(ship.quaternion);
        model.root.position.multiplyScalar(perMetre * bend(at.length() / 1000)).add(ship.position);
        model.root.scale.setScalar(model.metresPerModelUnit * perMetre * (1 - blend));
        if (model.update('Hull', dt, reduced.matches)) wake();
        const reach = (at.length() + hull.span) * perMetre;
        sightFar = Math.max(sightFar, 1.5 * reach + camera.position.length());
      }
      if (tender) {
        tender.root.visible = false;
        if (alone && !freeView && layers.tender && (blend < 1 || layers.tender.focus)) {
          tender.root.position.copy(ship.position);
          tender.root.scale.setScalar(sceneUnitsPerMetre * (framing?.scale ?? 1));
          tender.update({
            status: s, ...layers.tender, ship, camera, origin, input, width: w, height: h, focal, dt,
            station: berth ? station.mesh : undefined, company: beside?.root,
          });
          if (tender.root.visible && layers.tender.focus) {
            sky.group.position.copy(camera.position);
            camera.updateMatrixWorld();
          }
        }
      }
      // Project the bearing, including targets behind us. Keep the off-screen
      // pointer inside the unobstructed part of the window as the camera turns.
      const target = s.bodies.find(({ body }) => body.id === s.target)!;
      const v = navPoint
        .fromArray(s.destination?.position ?? target.position)
        .sub(origin)
        .transformDirection(camera.matrixWorldInverse);
      const dx = shiftX + (v.x * focal) / Math.max(1e-6, -v.z),
        dy = shiftY - (v.y * focal) / Math.max(1e-6, -v.z);
      // Admiral's zoom rail runs down the right edge. Turn back before it.
      const side = admiral && dx > 0 ? Math.min(fw * 0.38, fw / 2 - 130) : fw * 0.38;
      let edge = Math.max(Math.abs(dx) / side, Math.abs(dy) / (fh * 0.32), 1);
      // On narrow screens the hull occupies almost the entire width.
      // Keep off-screen bearings above or below the flight deck.
      const clearHull = edge > 1 && (fw < fh * 1.55 || distance < 0.9);
      if (!clearHull) edge = beaconEdge(dx, dy, edge, beaconBlocks, beaconSize);
      const px = Math.max(58, Math.min(fw - 58, fw / 2 + dx / edge)),
        py = fh / 2 + dy / edge;
      const below = inspectingBays ? 0 : smooth(Math.max(0, Math.min(1, (py / fh - 0.51) / 0.22)));
      const offset = clearHull ? fh * (0.12 + 0.7 * below) : py;
      const top = Math.max(px < 270 && fw >= fh ? 135 : 52, Math.min(fh - 92, offset));
      const marker = beaconBand(px - fw / 2, top - fh / 2, beaconBlocks, beaconSize);
      // The chart's own names keep clear of the marker where it is about to be.
      if (beaconSize.w) beaconBlock = beaconBlockAt(marker.x, marker.y, beaconSize);
      // The same travel weights drive the 3D meshes and overlay handoff.
      const closeWeight = locked && !film ? (1 - blend) * (1 - ramp(chartWeight, 0.24, 0.54)) : proximity - blend;
      const rangeWeight = tacticalWeight * formation.blend;
      const orbital = chartWeight - solarWeight;
      const weight = Math.max(tacticalWeight, orbital, solarWeight) * (1 - detail);
      const opacity = locked ? (proximity > 0 ? 1 - detail : 0) : smooth(Math.max(0, (weight - 0.54) / 0.46));
      const vectors = layers.vectors && !detail && !watch && !layers.exercise;
      let inkSeen = String(vectors ? 1 : opacity);
      write(beacon, 'opacity', String(1 - smooth(Math.min(1, blend * 3))));
      hits = [];
      aimFrame = chartPlace = undefined;
      plotted = false;
      const plot = engagement && framing && combat && blend < (locked ? 0.8 : 0.5);
      const showFlag =
        !action && admiral &&
        !observer &&
        (!(pinned || escort) || blend === 0) &&
        (!battle || battle.game.flag.hp > 0) &&
        !motion.moving &&
        !detail &&
        !film &&
        !watch &&
        !layers.exercise &&
        !layers.strike &&
        !inspectingBays;
      // Keep local craft in metres. Only the distant command ships ride
      // the compass, using the same model cache and picks as Orbit.
      // Auto ink changes at the start of a preset. Keep the outgoing
      // formation until its hulls reach Orbit, respecting manual toggles.
      const closeInk =
        locked && !layers.inkChosen && chartWeight > 0 && tacticalWeight > 0 && !battle
          ? { ...ink, tactical: 1, navigation: 0 }
          : ink;
      const compassFade = ramp(km, 1.5, ADMIRAL_FORMATION);
      const compassStrength =
        locked && !battle && !escort && !film && !following
          ? tacticalWeight * (1 - formation.blend) * closeInk.tactical * compassFade
          : 0;
      // The compass is about the ship, so it goes by the world she is at or
      // nearest on her course, whatever world the chart is pinned to. Away from
      // it the worlds take the fleet's place, in the fleet's ink until the
      // layers are chosen by hand.
      const compassHost = localHost(s, '');
      const open =
        locked && !battle && !atWorld(s, compassHost)
          ? { ink: rangeInk(closeInk.navigation, closeInk.tactical, !!layers.inkChosen), flag }
          : undefined;
      const hullRoom = hullSize * 0.62;
      const perMetre = sceneUnitsPerMetre * (framing?.scale ?? 1);
      // The plot of the ranges about her, on the camera of the hulls beside her.
      // The page is asked for its sizes once: a picture puts some thousand points on this sheet.
      const sheet = { w: canvas.clientWidth / 2, h: canvas.clientHeight / 2, x: 0, y: 0 };
      sheet.x = sheet.w - scope.clientWidth / 2 - frame.offsetLeft - scope.offsetLeft;
      sheet.y = sheet.h - scope.clientHeight / 2 - frame.offsetTop - scope.offsetTop;
      const ranged = compassStrength && framing && plotScale
        ? rangePlot(km, scope.clientWidth, scope.clientHeight, azimuth, polar, observer ? undefined : ([x, y, z]) => {
            const p = anchor.set(x, y, z).multiplyScalar(1000 * perMetre).add(ship.position).project(camera);
            return { x: sheet.x + p.x * sheet.w, y: sheet.y - p.y * sheet.h };
          })
        : undefined;
      const clear = (ranged?.clear ?? 0) * plotDepth * closeInk.tactical;
      const berthed = s.local && s.local.range <= PLOT_NEAR_KM ? facilityKey(s.local.port) : undefined;
      const sites: PlotPlace[] = ranged ? plotPlaces(s, compassHost, ranged, { berth: observer ? undefined : berthed, picked }) : [];
      if (ranged && flag) {
        const at = subtract(flag.state.position, s.state.position);
        sites.unshift({
          id: 'flagship', key: 'flagship', kind: 'own', name: s.shipName ?? 'Aurora', color: '#ffdb91', at,
          velocity: subtract(flag.state.velocity, s.state.velocity), radius: 0,
          shown: rimShare(ranged.ruler.share(Math.hypot(...at))),
        });
      }
      // A captain reads the range of the world she is at, of the next station and of what is picked.
      // The others have their place on the rings, and only their names.
      const nextStation = sites.reduce<PlotPlace | undefined>((best, p) =>
        p.kind === 'station' && p.shown > 0.5 && (!best || Math.hypot(...p.at) < Math.hypot(...best.at)) ? p : best, undefined);
      const siteMarks = ranged
        ? sites.filter((p) => p.shown > 0).map((p) => placeMark(ranged, p, picked, layers.units,
            !!s.merchantFleet && p !== nextStation && p.key !== picked && p.key !== compassHost && p.kind !== 'own'))
        : [];
      const nearby = compassStrength && !observer
        ? closeContacts(s, focal, battle ? undefined : layers.docked, undefined, ranged ? PLOT_NEAR_KM : undefined)
            // On a wide plot the ships at her side are all under her own mark.
            .filter((p) => !ranged || p.station || p.orbital?.picked || Math.hypot(p.x - middle.x, p.y - middle.y) > hullRoom)
        : [];
      const rim = compassStrength ? chartOverlays() : [];
      // The yard fills the screen at Ship. Let the formation settle
      // before its docking arms can displace an entire side of the dial.
      if (compassStrength && proximity > 0.92 && station.mesh.visible) rim.push(yardBlock());
      const hurried = input.pressed || moving || zoomControl.moving || motion.moving;
      const compass =
        compassStrength > 0
          ? fleetCompass(
              s,
              compassHost,
              scope.clientWidth,
              scope.clientHeight,
              azimuth,
              polar,
              compassOffsets,
              rim,
              ranged ? [...nearby, ...siteMarks] : nearby,
              observer && unitOf(observer.ship),
              company ? unitOf(company.ship) : undefined,
              consorts.size > 0,
              hurried,
              ranged,
              ranged && working?.fleet(compassHost),
              ranged && s.merchantFleet
                ? {
                    past: farShare,
                    brief: (marks) => briefs.of(s, compassHost, marks, ranged, {
                      picked, dt, still: reduced.matches, open: !!open,
                      room: strongRoom(scope.clientWidth, scope.clientHeight),
                    }),
                  }
                : undefined,
            )
          : [];
      // A ship that has to make room, or comes in from the rim, goes there and is not put there.
      if (ranged && s.merchantFleet) {
        plotMarks.start(dt, reduced.matches);
        for (const p of compass) {
          const aside = p.set ? undefined : compassOffsets.get(p.key);
          const { x, y, ink: shape } = plotMarks.place(p.key, { x: p.x - (aside?.x ?? 0), y: p.y - (aside?.y ?? 0) }, p, undefined);
          p.x = x;
          p.y = y;
          p.shown *= shape;
        }
      }
      const reserved: Block[] = [];
      const markers =
        locked && (compass.length || motion.moving) ? fleetMarkers(compass, local, compassStrength, orbital) : local;
      const visibility =
        markers !== local
          ? 1
          : smooth(Math.max(0, (chartMix - 0.6) / 0.4)) * Math.max(0, 1 - systemMix / 0.4);
      piers.update(local, camera, focal);
      // On a phone the hulls wait until the fingers rest, and never come in two pictures running.
      hullsTurn = !hullsTurn && !hurried;
      fleet.update(
        markers,
        camera,
        focal,
        operations || detail > 0 ? 0 : visibility * chartInk,
        dt,
        reduced.matches,
        phone && !hullsTurn,
      );
      const closeScope = locked && !film && closeWeight > 0 && showScope;
      const drawScope = !freeView && (operations || opacity > 0 || vectors || plot || showFlag || closeScope);
      const ctx = drawScope ? scopeContext(scope, pixelRatio) : null;
      if (spectator && battle && combat && freeCanvas) {
        const overlay = scopeContext(freeCanvas, pixelRatio);
        const projection = sceneProjector(camera, canvas, freeCanvas, combat.root);
        freeHits = drawSpectator(overlay, battle.game, spectator, projection, freeLabels);
      } else if (freeCanvas && (gazing || skyInked)) {
        const overlay = scopeContext(freeCanvas, pixelRatio);
        skyInked = gazing && freeLabels;
        if (skyInked) {
          const places: SkyPlace[] = s.bodies
            .filter(({ body }) => body.kind !== 'lagrange')
            .map(({ body, position }) => ({ key: body.id, name: body.name, color: body.color, position, radiusKm: body.radiusKm }));
          places.unshift({ key: SUN, name: 'Sun', color: '#ffe6ad', position: [0, 0, 0], radiusKm: SUN_RADIUS_KM, least: SKY_SUN });
          if (s.destination) places.push({ key: 'bound', name: s.destination.port.name, color: '#ffdb91', position: s.destination.position, radiusKm: 0 });
          const { clientWidth: w, clientHeight: h } = freeCanvas;
          const sharp = (h * camera.projectionMatrix.elements[5]) / 2;
          drawSkyNames(overlay, places, {
            eye: s.state.position, focal: sharp, w, h, range: (km) => admiralRange(km, layers.units),
            aim(way) {
              const { x, y, z } = from.fromArray(way).transformDirection(camera.matrixWorldInverse);
              return z < -1e-3 ? { x: w / 2 - (x * sharp) / z, y: h / 2 + (y * sharp) / z } : undefined;
            },
          });
        }
      }
      if (ctx && local?.grid && !operations && !motion.moving && blockView && localTools?.detail && battle && orders) {
        inkSeen = '1';
        trackHits = [];
        const plot = drawBattleGrid(ctx, scope.getBoundingClientRect(), battle, localTools, local, orders, trackInk, probe);
        hits = plot.hits;
        if (localTools.canBox) localBox.bind(localTools, scope.getBoundingClientRect(), plot.targets);
        gridClick = localPointer(localTools, plot.plane, 'battle', middle);
      } else if (ctx && layers.operations) {
        inkSeen = '1';
        if (!motion.moving && !detail) hits = drawOperations(ctx, layers.operations, s, local, solar);
      } else if (ctx && plot && combat && engagement && framing) {
        inkSeen = locked ? String(1 - ramp(blend, 0.3, 0.8)) : '1';
        if (tacticalInk || orders?.enabled) {
          ctx.save();
          ctx.globalAlpha = ink.tactical;
          // The meshes move with this frame's camera. So must their ink.
          combat.root.updateWorldMatrix(true, false);
          hits = battleOverlay(
            ctx,
            camera,
            canvas,
            scope,
            combat.root,
            engagement,
            trackInk,
            framing.overview,
            orders?.enabled ? orders : undefined,
            flagship ? pixels * magnification : undefined,
            clearWindow(chartOverlays(), scope.clientWidth, scope.clientHeight),
          );
          ctx.restore();
        }
        if (locked && navigationInk && !layers.compactBattle) {
          const bearings = drawProximity(ctx, s, azimuth, polar, [...chartOverlays(), ...hits], true, [], !!vectors, {
            ...ink,
            tactical: 0,
          });
          hits.push(...bearings);
        }
      } else if (ctx && (opacity > 0 || closeScope)) {
        if (closeScope) inkSeen = '1';
        const overlays = chartOverlays();
        if (chartFrame && focus && showFlag) overlays.push(flagshipBadge(chartShip, chartFrame.size));
        ctx.save();
        // On the locked camera, ease markings across their shared range.
        // On other decks keep the original instrument handoff.
        const layerAlpha = (share: number) => (locked ? ramp(share, 0.48, 0.86) : Number(share > 0.5));
        const strength = vectors ? opacity : 1;
        const tacticalAlpha = layerAlpha(tacticalWeight) * strength;
        // Avoid flashing intermediate course and traffic labels during
        // a long flight. The textured worlds remain visible throughout.
        const localAlpha = layerAlpha(orbital) * strength * (flying ? 1 - ramp(systemMix, 0.05, 0.28) : 1);
        const solarAlpha = locked
          ? layerAlpha(solarWeight) * strength
          : Number(!tacticalAlpha && !localAlpha) * strength;
        const brevity = scope.clientWidth < 620;
        const callouts = compass.map((p) => fleetCallout(p, compassFade, picked, layers.units, ranged, brevity));
        let triangle: ReturnType<typeof drawTriangle> | undefined;
        let ringInk: ReturnType<typeof drawPlotRings> | undefined;
        if (ranged && closeScope) {
          plotted = true;
          const openSpace = ramp(km, RINGS_FROM, RINGS_IN) * tacticalWeight * plotShare;
          const marks = [...nearby, ...siteMarks, ...callouts];
          const boxes = [
            ...marks.map((p) => ({ x: p.x, y: p.y, w: (p.orbital?.size ?? 20) * 1.2, h: (p.orbital?.size ?? 20) * 1.2 })),
            { x: 0, y: 0, w: hullSize * 1.3, h: hullSize * 0.7 },
          ];
          ctx.save();
          ctx.globalAlpha = ink.tactical * openSpace;
          if (openSpace > 0) {
            for (const p of sites) if (p.kind === 'world') drawPlotGlobe(ctx, ranged, p);
            drawPlotOrbit(ctx, ranged, s.orbitFor(compassHost), s.state.position);
            if (s.merchantFleet) drawPlotCourse(ctx, ranged, courseAhead(s, compassHost));
          }
          const masks = s.bodies.filter(({ body }) => !isLagrange(body)).map(({ body, position }) => ({
            name: body.name, at: subtract(position, s.state.position), radius: body.radiusKm,
          }));
          const goal = picked && plotTarget(
            picked, ranged, sites,
            compass.map((p) => ({ ...p, id: fleetKey(p.ship), name: p.ship.name })),
            [
              ...(company ? [{ id: fleetKey(company.ship), name: company.ship.name, at: company.offset }] : []),
              ...[...consorts.values()].map(({ ship: hull, at }) => ({
                id: fleetKey(hull), name: hull.name, at: at.clone().applyQuaternion(ship.quaternion).multiplyScalar(0.001).toArray() as Vec3,
              })),
              ...(berthed && s.local ? [{ id: berthed, name: s.local.port.name, at: s.local.offset }] : []),
            ],
          );
          if (goal) {
            triangle = drawTriangle(ctx, ranged, goal, {
              near: hullRoom, units: layers.units, blocked: [...rim, ...boxes],
              // A world does not hide itself.
              masks: masks.filter((m) => m.name !== goal.name),
            });
            rim.push(...triangle.taken);
          }
          if (openSpace > 0) {
            ringInk = drawPlotRings(ctx, ranged, {
              near: hullRoom, units: layers.units, blocked: [...rim, ...boxes, flagshipBadge({ x: 0, y: 0 }, chartHull(hullSize))],
              bands: trackInk.ranges === false ? [] : layers.armament ?? (flag || s).watch?.fit.bands ?? rings,
              centre: flag ? subtract(flag.state.position, s.state.position) : undefined,
              masks: (flag || s).watch?.masks,
              // The lines ahead of the contacts all stand for one time, and it is written once.
              note: compass.some((p) => p.brief?.track && p.set) ? 'Lines ' + spell(tickTime(km)) + ' ahead' : undefined,
            });
            rim.push(...ringInk.taken);
          }
          ctx.restore();
        }
        // Keep close bearings through the hull/formation seam. Blend
        // into the range dial on the same axis the 3D meshes use.
        if (closeScope || (closeWeight > 0 && tacticalAlpha > 0 && showScope)) {
          ctx.globalAlpha = locked ? closeWeight : (1 - formation.blend) * tacticalAlpha;
          hits = drawProximity(
            ctx,
            s,
            azimuth,
            polar,
            compassStrength ? rim : overlays,
            next === 'ship' || labels,
            compassStrength > 0
              // The one picked has its name before all others.
              ? [...nearby, ...siteMarks, ...callouts].sort((a, b) => Number(!!b.orbital?.picked) - Number(!!a.orbital?.picked))
              : tacticalInk && !observer ? closeContacts(s, focal, battle ? undefined : layers.docked, aircraft?.root.name) : [],
            !!vectors,
            {
              ...closeInk,
              open,
              step: dt,
              still: reduced.matches,
              plot: ranged && {
                core: ranged.radius * 0.77 + (hullSize * 1.3 - ranged.radius * 0.77) * ranged.dome,
                shows: plotShows(sites),
              },
            },
            flagship && small ? least * 0.56 : 0,
            compass.length ? reserved : undefined,
            plotNames,
          );
          if (ranged) {
            ctx.globalAlpha = closeWeight * ink.tactical * ramp(km, RINGS_FROM, RINGS_IN) * plotShare;
            ringInk?.write();
            ctx.globalAlpha = closeWeight * ink.tactical * plotShare;
            triangle?.write();
            if (probe && !moving)
              plotProbe(ctx, ranged, probe, [
                ...compass.map((p) => ({ x: p.x, y: p.y, name: p.ship.name, at: p.at, size: p.size })),
                ...sites.filter((p) => p.shown > 0.5).map((p) => ({ ...ranged.at(p.at), name: p.name, at: p.at, size: 20 })),
              ], hullRoom, layers.units);
          }
        }
        if (tacticalAlpha > 0 && rangeWeight > 0) {
          ctx.globalAlpha = tacticalAlpha;
          if (!showScope && flightTracks) courseTrack(ctx, s, dial);
          if (showScope) {
            ctx.globalAlpha = formation.blend * tacticalAlpha;
            const markers = drawRangeScope(
              ctx,
              dial,
              s,
              overlays,
              layers.distantPorts,
              {
                ...ink,
                reference: layers.reference,
                vectors: !!vectors,
                assist: layers.assist,
              },
              smooth(transferMix),
              layers.traffic,
              observer ? fleetKey(observer.ship) : undefined,
            );
            if (formation.blend >= 0.5) hits = markers;
            if (working) dialHarbour(ctx, working, dial, s, overlays);
          }
        }
        // Reserve space for the local contacts before placing chart labels.
        // Keep their pick targets in screen coordinates across both charts.
        let bearings: MapHit[] = [];
        if (!action && locked && tacticalInk && !battle && !local?.grid && !sight && (localAlpha || solarAlpha)) {
          // At Sol the orbital fleet has a single, selectable census by
          // its world. Keep the compass when the planet layer is off.
          const weight =
            (solar?.overview && navigationInk && labels ? 0 : solarAlpha) +
            localAlpha * (local?.resolved ? 1 - local.resolve : 1) * (1 - ramp(systemMix, 0, 0.26));
          if (weight > 0) {
            ctx.globalAlpha = Math.min(1, weight) * ink.tactical;
            bearings = fleetBearings(ctx, dial, s, overlays, observer && fleetKey(observer.ship), pan.x || pan.y ? chartShip : undefined, layers.units);
            overlays.push(...bearings);
          }
        }
        if (localAlpha > 0 && local && (navigationInk || tacticalInk || local.grid)) {
          if (localAlpha > 0.6 && local.resolved) aimFrame = local;
          // The ranges are circles of the flat chart. They go while it is in perspective.
          const flat = sight ? 1 - sight.mix : 1;
          hits = local.view.paint(ctx, overlays, (blocked) => {
            const controls = blocked.slice();
            if (action) blocked.push(...action.reserve(local, scope.clientWidth, scope.clientHeight));
            if (local.grid) {
              ctx.globalAlpha = localAlpha * smooth(gridMix);
              drawBlockGrid(ctx, local, [
                ...local.fleet.filter((p) => local.resolved && p.shown > 0.2).map((p) => p.offset),
                local.offset,
              ]);
            }
            const ranges = admiral && !local.grid ? rangeInk(ink.tactical, ink.navigation, !!layers.inkChosen) : 0;
            ctx.globalAlpha = localAlpha * ranges * flat;
            if (ranges * flat > 0 && (action || trackInk.ranges !== false)) {
              const keepOff = battle ? [...blocked, ...contactBoxes(local, battle.game)] : blocked;
              const ship = battle && battle.game.shooters[0];
              const position = battle && ship ? battle.game.space.state(ship, battle.game.origin).position : undefined;
              blocked.push(...orbitalRanges(ctx, local, s, keepOff,
                battle ? battleRings(battle.game) : action?.bands ?? layers.armament, layers.units, position));
            }
            // The Admiral reads open space by its ranges: with the tactical
            // ink, and in any close-up, where little else gives the scale.
            const scale = admiral && !battle && !local.grid ? Math.max(ink.tactical, local.closeup > 1 ? ink.navigation : 0) : 0;
            ctx.globalAlpha = localAlpha * scale * local.resolve * flat;
            if (scale * flat > 0 && local.resolved) blocked.push(...rangeScale(ctx, local, blocked, layers.units));
            ctx.globalAlpha = localAlpha;
            // Keep navigation callouts and off-chart fleet bearings out of
            // the encounter. The tactical plot supplies its own contacts.
            if (action) {
              action.draw(ctx, local);
              return [];
            }
            chartNames.start(dt, reduced.matches);
            const marks = drawLocal(
              ctx,
              local,
              s,
              {
                ...ink,
                // In a fight every ship has her course drawn with the rest of it.
                orbitTrack: battle && tacticalInk ? undefined : layers.orbitTrack,
                helm: battle || observer ? undefined : layers.helm,
                engaged: admiral && !!battle,
                units: layers.units,
                harbour: local.grid && !local.resolved ? undefined : working,
                economy: layers.economy,
                docked: battle ? undefined : layers.docked,
                field: battle ? undefined : layers.field,
                assist: layers.assist,
                vectors: !!vectors,
                reference: layers.reference,
                glide: chartNames,
              },
              blocked,
            );
            if (battle && tacticalInk) {
              const { centre } = local.view;
              const { x, y } = centre;
              ctx.globalAlpha = localAlpha * ink.tactical;
              trackHits = drawBattleLayer(ctx, local, battle, trackInk, blocked, marks, controls).map((p) => ({
                ...p,
                x: p.x - x,
                y: p.y - y,
              }));
              chartPlace = (left, top) => {
                const box = scope.getBoundingClientRect();
                const at = local.planeAt({
                  x: left - box.left - box.width / 2 + x,
                  y: top - box.top - box.height / 2 + y,
                });
                return at && battle.game.space.from(local.id, at, battle.game.origin);
              };
            }
            // With either ink, unless the tactical one has been put away by hand.
            const raid = !battle && !observer && layers.raid;
            const raidInk = raid ? rangeInk(ink.tactical, ink.navigation, !!layers.inkChosen) : 0;
            if (raid && raidInk > 0 && localAlpha > 0.6 && tellsApart(local, raid.game)) {
              const { x, y } = local.view.centre;
              ctx.globalAlpha = localAlpha * raidInk;
              trackHits = drawBattleLayer(ctx, local, raid, { ...trackInk, history: false }, blocked, marks, controls).map((p) => ({
                ...p,
                x: p.x - x,
                y: p.y - y,
              }));
            }
            if (probe && admiral && tacticalInk && !local.grid && !sight && !battle && local.resolved && localAlpha > 0.6) {
              const { centre } = local.view;
              ctx.globalAlpha = localAlpha * ink.tactical;
              rangeProbe(ctx, local, { x: probe.x + centre.x, y: probe.y + centre.y }, layers.units);
            }
            return marks;
          });
        }
        if (solarAlpha > 0 && solar && navigationInk) {
          ctx.globalAlpha = solarAlpha * ink.navigation;
          hits = solar.view
            .paint(ctx, overlays, (blocked) =>
              drawSolar(
                ctx,
                solar,
                s,
                orbits,
                labels,
                layers.belt,
                blocked,
                !unified || flightTracks,
                working,
                layers.prospects,
                layers.security,
                layers.units,
                { name: s.shipName, flags: layers.flags, lanes: layers.lanes },
              ),
            )
            // A belt field is nothing to plot a course for. It stays pickable moored, under way and planning alike.
            .filter(({ id }) => id === 'host/sun' || id.startsWith('field/') || id.startsWith(FIELD_MARK) || id.startsWith('fleet-at/') || canPlotContact(s, id));
        }
        hits.push(...bearings);
        if (motion.moving || detail) hits = [];
        else if (opacity > 0) {
          // Picking the hull steps inward from its actual position, which
          // moves away from the screen centre on the orbital charts.
          const center = (!locked && chartFrame?.ship) || chartShip;
          if (!showScope && local && orbital > 0.5 && fleet.ringed) {
            for (const p of local.fleet) {
              if (p.shown <= 0.2) continue;
              hits.push(local.view.screen({ id: fleetKey(p.ship), x: p.x, y: p.y, w: p.size, h: p.size }));
            }
          }
          // A ship on a run is drawn clear of the ring too, and is picked as its hulls are.
          if (!showScope && local && orbital > 0.5 && admiral)
            for (const p of local.runs)
              if (p.shown > 0.2 && p.ink >= 0.5)
                hits.push(local.view.screen({ id: fleetKey(p.ship), x: p.x, y: p.y, w: p.size, h: p.size }));
          hits.push({ id: 'aurora', x: center.x, y: center.y, w: 44, h: 44 });
        }
        ctx.restore();
      }
      if (!gridClick && ctx && flagship && small && !map?.pivot) {
        // Clear only the projected hull from the instrument ink. The
        // leader, orbital rings and target brackets still meet its edge.
        const axis = to.set(1, 0, 0).applyQuaternion(ship.quaternion).transformDirection(camera.matrixWorldInverse);
        const length = pixels * magnification;
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'destination-out';
        ctx.beginPath();
        ctx.ellipse(
          chartShip.x, chartShip.y,
          length * Math.max(0.2, Math.hypot(axis.x, axis.y) * 0.54),
          length * 0.19,
          Math.atan2(-axis.y, axis.x), 0, 2 * Math.PI,
        );
        ctx.fill();
        ctx.restore();
      }
      if (!gridClick && ctx && showFlag) {
        if (!locked || !plot) inkSeen = '1';
        const p = anchor.copy(ship.position).project(camera);
        if (p.z > -1 && p.z < 1) {
          const fix = {
            x: ((p.x + 1) * w) / 2 - frame.offsetLeft - scope.offsetLeft - scope.clientWidth / 2,
            y: ((1 - p.y) * h) / 2 - frame.offsetTop - scope.offsetTop - scope.clientHeight / 2,
          };
          const radius = chartFrame?.size ?? (flagship ? hullSize * 0.62 : 24);
          const pin = flagshipMark(ctx, fix, radius, tacticalInk && next === 'ship' && !battle && !navigationInk);
          if (pin) hits.unshift(pin);
        }
        // Traffic keeps flying with both overlays off. Its labels belong
        // to the overlays so an unobstructed hull view stays possible.
        if (!operations && boats && working && (tacticalInk || navigationInk))
          boats.ink(
            ctx,
            (world) => {
              const q = anchor.copy(world).project(camera);
              if (q.z <= -1 || q.z >= 1) return;
              return {
                x: ((q.x + 1) * w) / 2 - frame.offsetLeft - scope.offsetLeft - scope.clientWidth / 2,
                y: ((1 - q.y) * h) / 2 - frame.offsetTop - scope.offsetTop - scope.clientHeight / 2,
              };
            },
            reserved,
          );
      }
      if (ctx && !operations && vectors && layers.vectors) {
        const origin = ship.position.clone().project(camera);
        const x = ((origin.x + 1) * w) / 2 - frame.offsetLeft - scope.offsetLeft - scope.clientWidth / 2;
        const y = ((1 - origin.y) * h) / 2 - frame.offsetTop - scope.offsetTop - scope.clientHeight / 2;
        const length = Math.min(scope.clientWidth, scope.clientHeight);
        drawFlightVectors(
          ctx,
          s,
          layers.reference,
          camera,
          x,
          y,
          Math.min(length * 0.34, Math.max(58, (145 * focal * ship.scale.x) / r)),
        );
      }
      if (!gridClick && ctx && local?.grid && !operations && !motion.moving) {
        const { centre } = local.view;
        const pointer = probe && { x: probe.x + centre.x, y: probe.y + centre.y };
        ctx.save();
        ctx.translate(-centre.x, -centre.y);
        ctx.globalAlpha = smooth(gridMix);
        drawGridCursor(ctx, local, localTools?.key ? undefined : pointer, layers.units);
        if (blockView && localTools) {
          const plot = drawLocalOrders(ctx, localTools, local, s.state.elapsed, pointer);
          hits.push(...plot.hits);
          if (localTools.canBox) localBox.bind(localTools, scope.getBoundingClientRect(), plot.targets);
          gridClick = localPointer(localTools, local, local.id, centre);
        }
        ctx.restore();
      }
      if (ctx && gridClick && localTools?.canBox) {
        input.onBox = localBox.drag;
        input.boxWhen = localBox.accepts;
        localBox.draw(ctx);
      } else localBox.bind(undefined);
      if (next === 'tactical' || next === 'navigation' || next === 'solar') {
        const radius =
          next === 'navigation' && !following
            ? (inspect?.ring.host.radiusKm ?? localTools?.detail ?? local?.reach)
            : next === 'solar'
              ? reach
              : km;
        const scale =
          radius === undefined
            ? ''
            : admiral && !inspect
              ? admiralRange(radius, layers.units)
              : radius >= AU_KM * 0.0999
                ? (radius / AU_KM).toFixed(2) + ' AU'
                : Math.round(radius).toLocaleString('en-US') + ' km';
        reword(readout, scale);
      }

      write(beacon, 'left', (fw / 2 + marker.x).toFixed(1) + 'px');
      write(beacon, 'top', (fh / 2 + marker.y).toFixed(1) + 'px');
      write(beacon, '--bearing', Math.atan2(dy, dx).toFixed(3) + 'rad');
      if (beacon.hasAttribute('data-edge') !== edge > 1) beacon.toggleAttribute('data-edge', edge > 1);
      // Spread the first generation of distant textures across the early
      // frames of the pullback, while the markers are still subpixel.
      let prepared = false;
      // From the bridge and on a chart in perspective the Sun is in the sky,
      // beyond every world. A flat chart of the orbits has only its name.
      const lowSun = sight && local?.sun?.visible && !local.grid ? local.sun : undefined;
      const chartSun = (lowSun?.size ?? 0) * (chartWeight - solarWeight) + (solar?.sunSize ?? 0) * solarWeight;
      const openSky = locked && !detail ? 1 - blend : 0;
      if (chartFrame && (chartSun || solar) && blend > 0 || openSky > 0) {
        if (!star) {
          star = makeSun(wake);
          scene.add(star.sun);
          prepared = true;
        }
        const { sun } = star;
        const about = (locked ? solar ?? local : chartFrame)?.axis;
        const at = solar?.sun ?? lowSun;
        // Under the real sky it shrinks on the way out, as it does for anybody who flies there.
        const au = origin.length() / AU_KM, least = other?.sky ? 1.7 + 3.3 / Math.max(0.6, au) ** 0.75 : SKY_SUN;
        const seen = openSky * Math.max(least, (SUN_RADIUS_KM * focal) / origin.length());
        sun.visible = chartSun + seen > 0;
        from.copy(origin).negate().normalize();
        if (at && about && chartSun) {
          to.set((at.x - about.x) / focal, (about.y - at.y) / focal, -1).applyQuaternion(camera.quaternion);
          if (openSky > 0) from.lerp(to.normalize(), blend).normalize();
          else from.copy(to);
        }
        const beyond = (sight || openSky > 0 ? 44 : 28) * room;
        sun.position.copy(camera.position).addScaledVector(from, beyond);
        sun.scale.setScalar((beyond * (chartSun + seen)) / focal);
      } else if (star) star.sun.visible = false;
      const earthPosition = s.bodies.find((site) => site.body.id === 'earth')!.position;
      // The globe the chart is about can fill the view. The worlds beyond it
      // stand further off than it does, and the nearer ones clear of its front.
      const globe = sight && local?.planets.find((p) => p.body.id === local.id);
      const orderOf = (p: { body: { id: string }; depth: number; size: number }) => {
        if (p.body.id === globe?.body.id) return 1;
        const beyond = Math.atan((p.depth - (globe?.depth ?? 0)) / focal);
        return beyond >= 0 ? 1 + 0.22 * beyond : Math.max(0.5, 1 + 0.1 * beyond - ((globe?.size ?? 0) + p.size) / focal);
      };
      const seats = new Map(ranged && clear ? sites.filter((p) => p.kind === 'world').map((p) => [p.key, p]) : []);
      const farMoons = farCompanions(s);
      for (const { body, position } of [...s.bodies, ...farMoons]) {
        delta.fromArray(position).sub(origin);
        const radius = body.radiusKm / delta.length();
        const seat = seats.get(body.id);
        let world = bodies.get(body.id);
        const marker = chartFrame?.planets.find((p) => p.body.id === body.id);
        // Through the closed lens of a free look a far world is more than a point.
        const distant = radius * (gazing ? camera.zoom : 1) < 0.0006;
        if (!marker && distant && !seat?.shown && (blend === 0 || delta.length() > dial.reach * 1.1)) {
          world?.hide();
          continue;
        }
        if (!world) {
          // One new world a frame. The rest follow on the next ones.
          if (prepared && marker && distant && (admiral || chartWeight < 0.12)) {
            wake();
            continue;
          }
          world = planet(body, wake);
          prepared = true;
          bodies.set(body.id, world);
          scene.add(world.pole);
        }
        world.pole.visible = true;
        let size = 28 * radius;
        from.copy(delta).normalize();
        // Nearby planets remain part of the flight scene. Their small
        // reticle on the instrument represents range, not apparent size.
        const backdrop = localWorld(radius) * blend * (1 - chartMix);
        // Settle the backdrop onto its chart fix before its name and
        // orbital paths appear. Reverse the same path on the way in.
        const chart = locked && chartMix === 1 ? ramp(blend, 0, 0.68) : blend - backdrop;
        // On a flat chart the globe is drawn to the scale of the orbits round
        // it, so that they meet at its limb. A look across it has a lens.
        const plan = marker ? chart * chartMix * (1 - detail) * (1 - (sight?.mix ?? 0)) : 0;
        world.lay(plan);
        if (clear) {
          // It shrinks from the sky into its mark on the plot, and goes on from there to its place on the chart.
          size *= 1 - clear;
          if (seat && ranged) {
            const p = ranged.at(seat.at);
            size += (clear * seat.shown * plotGlobe(body.radiusKm) * 28) / focal;
            to.set(p.x / focal, -p.y / focal, -1).applyQuaternion(camera.quaternion).normalize();
            turn.setFromUnitVectors(from, to);
            from.applyQuaternion(horizon.identity().slerp(turn, clear));
          }
        }
        if (chart > 0) {
          const p = dial.project(delta.toArray());
          // Place the original sphere behind Aurora at its projected bearing.
          // Keep the entire planet clear of the camera as the view rotates.
          const depth = 28;
          // A single camera projects both charts. Solar coordinates are
          // relative to the ship because the view offset already moves it.
          const cap = Math.min(1, (dial.radius * 1.25) / Math.max(1, p.r));
          const x =
            p.x * cap * (1 - chartMix) +
            (marker && chartFrame ? marker.x - chartFrame.axis.x * (1 - detail) : 0) * chartMix;
          const y =
            p.y * cap * (1 - chartMix) +
            (marker && chartFrame ? marker.y - chartFrame.axis.y * (1 - detail) : 0) * chartMix;
          to.set(x / focal, -y / focal, -1).applyQuaternion(camera.quaternion);
          const length = to.length();
          const scale = (markerSize(body.radiusKm, p, dial.radius) * depth) / focal;
          // Avoid stacking a full-size planet marker on Aurora at broad linear scales.
          const visible =
            smooth(Math.min(1, Math.hypot(p.x, p.y) / dial.inner)) *
            (1 - smooth(Math.max(0, Math.min(1, (p.r / dial.radius - 0.96) / 0.04))));
          const solarSize = marker?.visible
            ? (marker.size * depth) /
              ((local?.grid || local?.piers) && local.id === body.id ? Math.hypot(focal, marker.size * (1 - plan)) : focal)
            : 0;
          size += (scale * visible * (1 - chartMix) + solarSize * chartMix - size) * chart;
          turn.setFromUnitVectors(from, to.normalize());
          from.applyQuaternion(horizon.identity().slerp(turn, chart));
          const reach = Math.min(length, 1.55);
          from.multiplyScalar(1 + (reach + (length - reach) * plan - 1) * chart);
        }
        if (detail && local) {
          if (local.id === body.id) {
            // Correct for the apparent radius of a sphere in perspective.
            const extent = Math.max(
              body.rings ? body.rings.outerKm / body.radiusKm : 1,
              body.id === 'psyche' ? 1.25 : 1,
            );
            const pixels = (0.9 * local.radius) / (inspectionDistance * extent);
            const target = (28 * pixels) / Math.hypot(pixels, focal);
            size += (target - size) * detail;
          } else size *= 1 - detail;
        }
        // On a chart in perspective a world can pass in front of another, or behind it.
        const order = sight && marker ? 1 + (orderOf(marker) - 1) * chart * sight.mix : 1;
        world.pole.position.copy(camera.position).addScaledVector(from, 28 * order * room);
        world.pole.scale.setScalar(size * order * room);
        world.pole.visible = size > 1e-5;
        // A world can fill much more than its label's hit area. Keep chart
        // marks ahead of the backdrop and raycast only on an actual tap.
        if (locked && !battle && world.pole.visible && !farMoons.some((moon) => moon.body === body)) places.set(world.pole, 'host/' + body.id);
        const resolved = !!marker?.visible && (marker.size > 48 || (detail > 0 && body.id === local?.id));
        world.rotate(
          s.jd,
          resolved || (!distant && chart < 1 && radius > 0.025),
          position,
          earthPosition,
          camera,
          Math.max(chart * (1 - detail), clear),
          backdrop,
          // Out on a voyage the eye gets used to the night side of a world.
          layers.voyage && blend < 1 && !distant ? nightEye(delta.toArray(), origin.toArray()) * (1 - blend) : 0,
        );
      }
      let ringMoving = false;
      if (ring) {
        // It goes with the Earth of the view beside her. The charts have the orbit of its berths.
        const site = s.bodies.find(({ body }) => body.id === 'earth')!;
        const earthKm = delta.fromArray(site.position).sub(origin).length();
        const wide = (RING_RADIUS * focal) / (1000 * earthKm);
        const alight = worksShare * (1 - clear) * (1 - smooth(Math.min(1, blend * 2.5))) * smooth(Math.max(0, Math.min(1, (wide - 3) / 6))) * (1 - detail);
        if (alight > 0 && !battle && !watch && !layers.exercise && !layers.strike) {
          const here = station.mesh.visible ? sited : undefined;
          const place = ringPlace(s, here);
          if (ringLies === undefined) ringShown = 1;
          else if (ringLies !== place.yard) ringShown = 0;
          ringLies = place.yard;
          ringShown = reduced.matches ? 1 : Math.min(1, ringShown + dt / 1.2);
          const working = ring.show({
            place, berth: place.port && ringBerth, station: place.port && station.mesh.quaternion,
            ship: ship.position, scale: sceneUnitsPerMetre, depth: 28 * room, earthKm, origin, focal,
            opacity: alight * smooth(ringShown), dt: reduced.matches ? 0 : dt, stage: layers.ringStage,
          });
          if (working) traffic = true;
          ringMoving = ringShown < 1;
        } else ring.hide();
      }
      if (loop) {
        const lies = loopPlace(s);
        const alight = worksShare * (1 - smooth(Math.min(1, blend * 2.5))) * (1 - detail);
        if (lies && alight > 0 && !battle && !watch && !layers.exercise && !layers.strike) {
          const hall = station.mesh.visible && sited?.port.id === COLLIDER;
          if (loop.show({
            ...lies, ...(hall && { berth: ringBerth, station: station.mesh.quaternion }),
            ship: ship.position, scale: sceneUnitsPerMetre, depth: 28 * room, origin, focal, opacity: alight, dt: reduced.matches ? 0 : dt,
          })) traffic = true;
        } else loop.hide();
      }
      if (chartInk < 1) inkSeen = String(chartInk);
      if (gone) {
        // The ink goes first. The globes wait until the far picture has its own in their places.
        inkSeen = String(Math.max(0, 1 - gone / INK_GONE));
        const left = 1 - ramp(gone, 0.55, 1);
        ship.scale.multiplyScalar(Math.max(0.001, 1 - gone));
        for (const world of bodies.values()) world.pole.scale.multiplyScalar(Math.max(0.001, left));
        star?.sun.scale.multiplyScalar(Math.max(0.001, left));
        hits = [];
      }
      write(scope, 'opacity', inkSeen);
      renderer.render(scene, camera);
      if (beyond && gone) beyond.draw(farPose());
      // Whoever lies at the pier can be picked where she is, as the marks of the charts are.
      if (locked && station.mesh.visible && !motion.moving && blend < 0.3 && !watch && !battle)
        for (const spot of station.spots(camera, w, h))
          hits.push({ ...spot, y: spot.y + h / 2 - frame.offsetTop - scope.offsetTop - scope.clientHeight / 2 });
      const busy =
        route.moving ||
        ringMoving ||
        inspectionMoving ||
        animatingHull ||
        framing?.moving ||
        map?.moving ||
        shieldMoving ||
        wrecking ||
        trackingCraft ||
        moving ||
        tracing ||
        zoomControl.moving ||
        motion.moving ||
        gridMix !== gridGoal ||
        !!lookSlip ||
        (perspective === 'voyage' && next === 'ship' && swing.moving) ||
        moved.moving ||
        lookMix !== (look ? 1 : 0) ||
        (panHome && !!(pan.x || pan.y)) ||
        tacticalFade !== tacticalGoal ||
        navigationFade !== navigationGoal ||
        transferMix !== transferGoal ||
        surfaceMix !== (inspect ? 1 : 0) ||
        cinemaTransition !== cinemaGoal ||
        turning ||
        fleet.waiting ||
        (compassStrength > 0 && (briefs.moving || plotMarks.moving || plotNames.moving)) ||
        (orbital > 0 && chartNames.moving) ||
        // The compass is worked out in full once the finger is up.
        (input.pressed && compassStrength > 0) ||
        shots.moving ||
        linearMix !== scaleGoal;
      // Work about the pier and the glow of her radiators. Nothing the captain does waits for them.
      return busy || ((traffic || burning) && 'ambient');
    },
    dispose() {
      clearTimeout(relist);
      canvas.removeEventListener('contextmenu', command);
      canvas.removeEventListener('pointerleave', stopEdge);
      canvas.removeEventListener('pointerdown', stopEdge);
      canvas.removeEventListener('click', pick);
      canvas.removeEventListener('pointermove', hover);
      observer.disconnect();
      star?.dispose();
      boats?.dispose();
      station.dispose();
      piers.dispose();
      fleet.dispose();
      observed?.dispose();
      beside?.dispose();
      for (const { model } of consorts.values()) model.dispose();
      jets.dispose();
      history.dispose();
      combat?.dispose();
      tangent.dispose();
      tender?.dispose();
      ring?.dispose();
      loop?.dispose();
      aurora.dispose();
      grid.material.dispose();
      grid.geometry.dispose();
      freeView?.dispose();
      input.dispose();
      sky.dispose();
      dot.dispose();
      light.dispose();
      for (const lamp of lamps) lamp.removeFromParent();
      ship.traverse((part) => {
        if (part instanceof Mesh) {
          part.geometry.dispose();
          part.material.dispose();
        }
      });
      for (const world of bodies.values()) world.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
