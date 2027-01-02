// Which rule wins depends on the order of the style sheets, also of the boards that are loaded later (desks.ts).
import './orbit-plot.css';
import './vessel-battle.css';
import { approachNames } from '~/lib/flight/approach';
import { Title } from '@solidjs/meta';
import { admiralRange, distanceKey, distanceUnit, type DistanceUnit } from '~/lib/astro/admiral-distance';
import { orbitTrack } from '~/engine/orbit-track';
import { OrbitPlot } from './OrbitPlot';
import { FreeView } from './FreeView';
import {
  For,
  Loading,
  Show,
  lazy,
  createEffect,
  createMemo,
  createSignal,
  createStore,
  onSettled,
  useContext,
} from 'solid-js';
import { BrandName, BrandStar } from '~/components/ui/brand';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { ZoomButton, ZoomNotice, ZoomRuler } from './ZoomNotice';
import { PracticeOrbit } from '~/engine/practice-orbit';
import { AdmiralOrbit } from '~/engine/admiral-orbit';
import { OrbitField } from '~/engine/orbit-field';
import { localField } from '~/engine/battle-field';
import { ADMIRAL_FORMATION, LOCAL_LIMIT_KM, kmAt, nearOrbitKm, reachOf, chartCloseup, scaleAt, smartBand, type RailStop, type SmartFit } from '~/engine/admiral-zoom';
import { voyageHistory } from './voyage-history';
import { lastView, leaveView, type ViewMark } from '~/engine/view-history';
import { lookAhead, lookHost, lookName, lookPlace, lookPlaces, OWN_SHIP, SUN, type Look } from '~/engine/chart-look';
import { LookBar } from './LookBar';
import { Dynamic, type JSX } from '@solidjs/web';
import { CourierCue } from './CourierCue';
import { AdmiralDock, admiralBoards, type AdmiralBoard, type AdmiralSheet, type AdmiralStation, type AdmiralTray } from './AdmiralDock';
import { AdmiralRuler, viewIcon } from './AdmiralRuler';
import { viewKeys, type ViewDesk, type ViewTools } from './view-tools';
import { tabThroughFan } from './fan-tabs';
import { AngleIcon, DeckIcon, PanelMark } from './deck-icons';
import { viewKey } from './view-key';
import './admiral-local.css';
import { createLocalOrders } from './local-orders';
import { dispatchLocal, localShip } from '~/engine/local-command';
import { ShipCard, PlaceCard } from './ShipCard';
import { canPlotContact } from '~/engine/ship-rendezvous';
import { covered, drawn, handheld, inTurns } from '~/engine/turns';
import { away, onDeck, podKg, durationOf, type Freight, type TradeRoute } from '~/lib/flight/ship-freight';
import { haulFix, worldOf, type HaulOrder } from '~/lib/flight/ship-hauls';
import {
  callSign,
  emptyFleet,
  inventory,
  petrels as shuttleIds,
  replaceShuttle,
  type Petrel,
  type Fleet,
  type Request,
} from '~/lib/flight/ship-dispatch';
import { account, shieldRate, signContract, type Contract } from '~/lib/flight/ship-economy';
import { purchase, type Asset, type Purchase } from '~/lib/flight/ship-upgrades';
import './exchange.css';
import type { IndustryTab } from './IndustryBoard';
import { openFleetBook, useFleetBook } from '~/lib/vessel/fleet-book';
import { FIELD_MARK, type FieldPicture } from '~/lib/flight/chart-field';
import { profileFor, type DeckGame, type DeckProfile } from '~/lib/flight/deck-profile';
import type { PlayerHullSpec } from '~/engine/player-hull';
import { dispatchIntercept, escortRoster, interceptCommand, type Patrol } from '~/engine/fleet-intercepts';
import { operationsLayer, type SpaceMode } from '~/engine/space-operations';
import type { SpaceTab } from './SpaceOperations';
import './space-operations.css';
import './operations-board.css';
import { RiskTrack } from './RiskTrack';
import type { ManagePick, ManageStart } from './ManageBoard';
import './threat-board.css';
import { Destinations, type CoursePick, type PlaceKind, type Stop, type WorldRow } from './Destinations';
import { placesAt } from '~/engine/places';
import type { PassageOffer } from '~/lib/flight/passage';
import { HelmHud, burnKeys, type HelmEye, type HelmView } from './HelmHud';
import { helmDistance, helmHeight, helmTime, spoken } from '~/engine/helm-chart';
import { courseLines } from '~/engine/helm-course';
import { swingCard, type SwingAsk, type SwingPicture } from '~/engine/helm-swing';
import { HELM_HORIZON_KM, PLANE_SAME } from '~/lib/flight/nav-plot';
import { HELM_BURN_RATE, burnAxes, burnNames, burnNotes, helmThrottles, type BurnAxis } from '~/lib/flight/hand-helm';
import type { PassageQuote } from '~/engine/ship-session';
import { BoardSwitch, type BoardTab } from './BoardSwitch';
import './admiral-boards.css';
import {
  StoryBoard,
  StoryBriefing,
  StoryTrack,
  storyInk,
  storyWord,
  type StoryDoes,
  type StoryNotice,
  type StoryPage,
} from './StoryBoard';
import { formations } from '~/lib/story/formations';
import { squadron, type ForceId } from '~/lib/story/script';
import type { Go, StoryAction, StoryView } from '~/lib/story/story';
import { huntPicture, huntWord, type HuntCard, type HuntPicture } from '~/engine/hunt-picture';
import type { VesselBattle } from '~/engine/vessel-battle';
import type { BattleLayer } from '~/engine/vessel-battle-view';
import { FACTIONS } from '~/lib/world/factions';
import { huntWorld } from '~/engine/battle-mission';
import { exerciseById, exercises } from '~/engine/battle-scenarios';
import { raidReports, worldWork, type WorldWork } from '~/engine/raid-watch';
import { operationsPicture, operationsWord, whereabouts, type Deed } from '~/engine/operations-picture';
import { threatPicture, threatShip, type ThreatPicture } from '~/engine/threat-picture';
import type { EconomyInk } from '~/engine/economy-chart';
import { conditions, type ThreatGroup } from '~/lib/vessel/threat';
import { wingStands } from '~/lib/flight/ship-assembly';
import {
  battleKit,
  fieldOf,
  holdOre,
  prospectPicture,
  ready,
  stored,
  type GatherOrder,
  type LaunchOrder,
  type RecipeId,
} from '~/lib/flight/ship-industry';
import { cr, type ShuttleControls } from './FreightPanel';
import { stopSite } from '~/engine/outposts/route';
import { sites, type Site } from '~/engine/outposts/catalog';
import { shiftViews, type ShiftView } from '~/engine/mining-shift';
import { assignedDock } from '~/engine/docking';
import { berthNames, enclosed, type Berth } from '~/lib/flight/ship-docking';
import { facilityKey, facilitiesFor, stationOf } from '~/engine/facilities';
import { localHost, pinLapsed } from '~/engine/ship-local';
import { fleetObserver, leadAt, tracked } from '~/engine/fleet-observer';
import { harbour } from '~/engine/harbour';
import { inferredLength } from '~/engine/canon-fleet';
import {
  fighters,
  wingName,
  fleetKey,
  fleetFor,
  orbitalFleet,
  plies,
  shipOf,
  unitOf,
  type Capital,
  type OrbitalContact,
} from '~/engine/capitals';
import { orbitalPort, type Port } from '~/engine/ship-ports';
import { voyageJob } from '~/engine/voyage-job';
import { assignment, posting, type Offer } from '~/lib/flight/ship-jobs';
import { JobBoard } from './JobBoard';
import { TrafficPanel } from './TrafficPanel';
import './battle.css';
import './battle-command.css';
import './admiral-orders.css';
import './battle-bridge.css';
import { AdmiralClock } from '~/engine/admiral-clock';
import {
  admiralRates,
  BattleContacts,
  createBattleControls,
  ChooseScenario,
  NextRaid,
  TrackMenu,
  VesselBattlePanel,
} from './VesselBattle';
import { type Hub, localHub, manifest, rescued } from '~/lib/flight/ship-traffic';
import type { ShipSession } from '~/engine/ship-session';
import type { ShipCamera } from '~/engine/ship-solar';
import { arrowFrame, motionAt, referenceFrame, referenceName, speedReading } from '~/engine/ship-speed';
import { rings } from '~/engine/ship-tactical';
import { fittedRings } from '~/engine/battle-chart';
import { batteryFor } from '~/engine/battle-loadout';
import { defaultAssist, type AssistSettings } from '~/engine/ship-assist';
import {
  FORMATION_FIT,
  TACTICAL_FIT,
  LOCAL_RING,
  LOCAL_SYSTEM,
  type ZoomHint,
  type ZoomSelection,
} from '~/engine/ship-zoom';
import { SlingshotPanel, TransferTelemetry } from './TransferPanel';
import { dockingCue, flipCue, flipProgress, flipShot, turnProfile } from '~/engine/ship-transit';
import { routePreview } from '~/engine/route-preview';
import type { CourseTarget } from '~/engine/ship-course';
import type { shipView, Astray, ShipPerspective } from '~/engine/ship-view';
import { AU_KM, SECONDS_PER_DAY } from '~/lib/astro/constants';
import { formatDistance } from '~/lib/astro/format';
import { plainFigures, type DeckFigures } from '~/lib/flight/deck-figures';
import { availableDeltaV, burnDeltaV, TANK_CAPACITY } from '~/lib/flight/fuel';
import { burnLabel } from '~/lib/flight/maneuvers';
import { norm, type Course, type Order } from '~/lib/flight/navigation';
import { subtract } from '~/lib/flight/propagator';
import { routePlayhead } from '~/lib/flight/playback';
import { shipRates, stepRate } from '~/lib/flight/ship-playback';
import { destinations, passagesInReach } from '~/lib/flight/reach';
import { reserve } from '~/lib/flight/route';
import { phaseAt, type Phase } from '~/lib/flight/simulation';
import type { InteriorFrame } from '~/engine/aurora/interior/view';
import type { Action } from '~/engine/aurora/interior/layout';
import type { InteriorFocus } from '~/engine/aurora/interior/navigation';
import {
  atBerth,
  duration as flightDuration,
  securedFlights,
  readyToDepart,
  recoverFlight,
  secured,
  advanceFlight,
  initialFlights,
  dispatchFlight,
  flightLabel,
  type Craft,
  type Flight,
} from '~/engine/aurora/sortie';
import { Sortie } from '~/engine/aurora/live-sortie';
import { mannedStands, musterRoll } from '~/engine/aurora/squadrons';
import { pilotReserve, type Stick } from '~/engine/aurora/helm';
import { LiveDeck } from './LiveDeck';
import { craftDrive, reelSeconds, timeCompression } from '~/engine/aurora/flight-physics';
import type { Shot } from '~/engine/aurora/flight-camera';
import type { OrbitInput } from '~/engine/camera';
import { training, drillDuration, type Exercise } from '~/engine/aurora/exercise';
import './systems.css';
import './damage-control.css';
import {
  check,
  departureHold,
  distribute,
  event,
  initialGrid,
  integrity,
  type Grid,
  type Strike,
  type Distribution,
  switchShield,
  type Hold,
} from '~/lib/flight/aurora/grid';
import { engines, type SystemId } from '~/lib/flight/aurora/manifest';
import { activeLoads, flightHold, weaponHold } from '~/engine/aurora/systems';
import { advanceShip, strike as strikeHull } from '~/engine/aurora/damage';
import { metresPerUnit } from '~/engine/aurora/profile';
import { type Weapon } from '~/engine/aurora/exercise';
import { shieldDuration, shieldRun, type ShieldRun } from '~/engine/aurora/shield-run';
import { LocalOrbits, OrbitalPicker } from './LocalOrbits';
import { CoursePlot, type CourseOverlay } from './CoursePlot';
import { NavigationTelemetry, StationOrbit } from './NavigationTelemetry';
import { SpeedView } from './SpeedView';
import { VesselInstruments, VelocityPanel } from './VesselInstruments';
import type { DeckOrder, VesselDeck } from './VesselCommand';
import './vessel-command.css';
import type { ChartAim } from '~/lib/vessel/draft';
import { encounters, watchAt } from '~/lib/vessel/security';
import { withBridge } from '~/lib/flight/bridge-link';
import { entryLink } from '~/engine/encyclopedia-links';
import { authorityFor, type StationKey } from '~/engine/vessel-roster';
import { FlightTime, RateSelect } from './FlightTime';
import { FlightLeg, StationOrbits } from './FlightLeg';
import { FlightDynamics } from './FlightDynamics';
import { beltSite } from '~/lib/flight/ship-belt';
import { helmApproachOrder } from '~/lib/flight/helm-approach';
import type { MiningAction } from '~/lib/flight/ship-mining';
import { MiningPanel } from './MiningPanel';
import { ShipStore, storeShip } from './ship-store';
import { createDeckWords, DeckWords, Says } from './deck-words';
import type { CoursePickerProps, CourseReviewProps, DeckFrame, HelmApproachProps, VisitCamera } from './deck-frame';
import type { SidePath } from '~/engine/course-ink';
import { fetchDesks, FleetDesks, laterDesks } from './later-desks';
import './ship.css';
import './speed.css';
import './ship-mobile.css';
import './rendezvous.css';
import './viewport.css';
import './navigation.css';
import './local.css';
import './flight-deck.css';
import './mining.css';
import './interior.css';
import './zoom.css';
import './vessel.css';
import './admiral.css';
import './dynamics.css';
import './freight.css';
import './jobs.css';
import './free-view.css';
import './admiral-hud.css';
import './admiral-console.css';
import './admiral-panels.css';
import './admiral-battle.css';

// Both forms of Economy share one desk. Defer the yard, ledgers and
// assembly planner until a captain actually opens them.
const IndustryBoard = lazy(() => import('./IndustryBoard'), { export: 'IndustryBoard' });
const ManageBoard = lazy(() => import('./ManageBoard'), { export: 'ManageBoard' });
const loadingBoard = () => <div class="am-board tb" role="status">Opening the ship’s books…</div>;

type DeckStatus = ReturnType<ShipSession['snapshot']>;

const phases = {
  parked: 'In orbit',
  waiting: 'Waiting',
  accelerating: 'Departure burn',
  coasting: 'Coasting',
  flipping: 'Flipping',
  braking: 'Braking',
  arrived: 'Docked',
};
const layerNames = [
  ['grid', 'Ecliptic grid'],
  ['destination', 'Destination marker'],
  ['stars', 'Star field'],
  ['shield', 'Shield envelope'],
] as const;
const initialLayers = () => ({
  ship: { shield: true, grid: false, destination: true, stars: true },
  tactical: { shield: false, grid: false, destination: true, stars: true },
  cinematic: { shield: true, grid: false, destination: false, stars: true },
});
function nextEvent(course: Course, phase: Phase, now: number, left: DeckFigures['left'], last = true) {
  if (phase === 'arrived') return 'Velocity matched';
  if (now >= course.cutoff) {
    const next = course.burns?.find(b => b.end > now);
    if (next) return now < next.start ? 'Burn in ' + left(next.start - now) : 'Coast in ' + left(next.end - now);
  }
  const event = {
    parked: ['Departure', course.departure],
    waiting: ['Departure', course.departure],
    accelerating: ['Coast', course.cutoff],
    coasting: ['Flip', course.flip],
    flipping: ['Brake', course.brake],
    // A leg that ends on a hold ends at no dock: on a turn, or on station.
    braking: [course.intercept ? (last ? 'On station' : 'Turn') : 'Dock', course.arrival],
  } as const;
  const [name, time] = event[phase];
  return name + ' in ' + left(time - now);
}

function Planet(props: { id: string }) {
  return <i class="sd-planet" data-id={props.id} aria-hidden="true" />;
}
// A ship or a station where a world's disc would stand, in her own colour.
function Mark(props: { to: string; color?: number }) {
  return (
    <i
      class="sd-craft"
      aria-hidden="true"
      style={{ '--tint': props.color === undefined ? undefined : '#' + props.color.toString(16).padStart(6, '0') }}
    >
      <Glyph name={props.to.startsWith('station/') ? 'station' : 'ship'} size={15} />
    </i>
  );
}
// Standing off a station, astern of a ship.
const beside = (passage: { to: string; name: string }) =>
  (passage.to.startsWith('station/') ? 'Off ' : 'Astern of ') + passage.name;

/** The count of one reading of the game. The chart asks on every frame, so each station is counted once. */
function dockedCount(docked: (state: unknown, station: string) => number, state: unknown) {
  const counts = new Map<string, number>();
  return (station: string) => {
    let count = counts.get(station);
    if (count === undefined) counts.set(station, (count = docked(state, station)));
    return count;
  };
}

/** The marks of one reading of the game, made once for each world and not on every frame. */
function fieldOnce(field: NonNullable<DeckGame['field']>, state: unknown) {
  const worlds = new Map<string, FieldPicture | undefined>();
  return (world: string) => {
    if (!worlds.has(world)) worlds.set(world, field(state, world));
    return worlds.get(world);
  };
}

export function ShipDeck(props: {
  unified?: boolean;
  admiral?: boolean;
  // Another ship than Aurora, with her own save. Without one the deck is Aurora's, as it always was.
  profile?: DeckProfile;
  // Only docked panels reserve part of the camera's viewport.
  panelLayout?: 'docked' | 'overlay';
  // Her own dock and boards, drawn where Admiral's are.
  frame?: (props: { deck: DeckFrame }) => JSX.Element;
  review?: (props: CourseReviewProps) => JSX.Element;
  /** Her own list of places to fly to, in the room of Aurora's. */
  picker?: (props: CoursePickerProps) => JSX.Element;
  approach?: (props: HelmApproachProps) => JSX.Element;
  boards?: (props: { deck: DeckFrame }) => JSX.Element;
  frameBoard?: string;
  /** Her own View menu, and what her settings keep about the view. */
  viewDesk?: ViewDesk;
  // Her own hull for the main view.
  hull?: () => Promise<PlayerHullSpec>;
  // What stands on the screen until the deck does, and until her ship is drawn.
  // It says when the camera may leave her side.
  opening?: (props: { ready: boolean; seen: boolean; film: DeckFrame['film']; opened: () => void }) => JSX.Element;
}) {
  const desks = useContext(FleetDesks);
  const profile = () => props.profile ?? profileFor(props.unified, props.admiral);
  // The fleets, the story and the threat boards are Aurora's. A ship on her own has none of them.
  const navy = () => !!props.admiral && profile().fleet === 'navy';
  const her = () => (played(), (session && profile().game?.name?.(session.extra)) || profile().ship.name);
  // A game may rename her. The session and the charts are told, so every caption follows.
  const christen = () => {
    const rides = profile().game;
    if (rides && session) session.name = rides.name?.(session.extra) || profile().ship.name;
  };
  // Aurora's rigs are hers: another ship's list of places has no Mining tab.
  const otherKinds = ['All', 'Stations', 'Ships'] as const;
  // The deck's own word for the player's ship is a key in its code. On screen it is her name.
  const shown = (name: string) => (name === 'Aurora' ? her() : name);
  let deck!: HTMLElement;
  const putWord = createDeckWords(() => deck);
  let canvas!: HTMLCanvasElement;
  let scope!: HTMLCanvasElement;
  let readout!: HTMLSpanElement;
  let frame!: HTMLDivElement;
  let beacon!: HTMLButtonElement;
  let mapInset: HTMLCanvasElement | undefined;
  const [panning, setPanning] = createSignal(false);
  const [astray, setAstray] = createSignal<Astray>();
  let resetDialog!: HTMLDialogElement;
  let session!: ShipSession;
  let view: ReturnType<typeof shipView> | undefined;
  let interiorFrame: InteriorFrame | undefined;
  let courseOverlay: CourseOverlay | undefined;
  function mountCourse(overlay?: CourseOverlay) {
    courseOverlay = overlay;
    wake();
  }
  function mountInterior(frame?: InteriorFrame) {
    interiorFrame = frame;
    wake();
  }
  /** A place her own game shows in the main view. */
  const [visiting, setVisiting] = createSignal(false);
  /** The camera of that place, where it has one: the zoom rail, the key under it and the View menu are its own then. */
  const [visitCamera, setVisitCamera] = createSignal<VisitCamera>();
  const [frameStops, setFrameStops] = createSignal<readonly RailStop[]>([]);
  const fromAbove = () => visitCamera()?.above() ?? perspective() === 'top';
  const [snapshot, setSnapshot] = createSignal<DeckStatus>();
  const [saveError, setSaveError] = createSignal('');
  // The ship the store keeps: Aurora's own, unless the deck was given another.
  const kept = () => storeShip(props.profile);
  /** What the frame draws past the last planet. */
  let beyond: import('~/engine/beyond').Beyond | undefined;
  const store = new ShipStore(setSaveError, undefined, kept);
  // What her game keeps, as the deck last read it.
  const [played, setPlayed] = createSignal<unknown>();
  const figures = () => profile().figures ?? plainFigures;
  const zone = () => figures().zone && ' · ' + figures().zone;
  // The worlds the game flags on the charts: where the player holds a place of their own.
  const chartFlags = createMemo(() => {
    const state = played();
    return state === undefined ? undefined : profile().game?.flags?.(state);
  });
  // The ships docked at each station, for the number the orbital chart writes on it.
  const chartDocked = createMemo(() => {
    const state = played(), game = profile().game;
    return state === undefined || !game?.docked ? undefined : dockedCount(game.docked, state);
  });
  // The loose rock round the worlds, for the marks the orbital chart puts there.
  const chartField = createMemo(() => {
    const state = played(), game = profile().game;
    return state === undefined || !game?.field ? undefined : fieldOnce(game.field, state);
  });
  const chartLanes = createMemo(() => {
    const state = played();
    return state === undefined ? undefined : profile().game?.lanes?.(state);
  });
  // What falls through the system, for the same chart.
  const chartComets = createMemo(() => {
    const state = played();
    return state === undefined ? undefined : profile().game?.comets?.(state);
  });
  const ringStage = createMemo(() => {
    const state = played();
    return state === undefined ? undefined : profile().game?.ring?.(state);
  });
  const tank = () => (profile().game ? session.ship.tank : TANK_CAPACITY);
  const percent = (kg: number) => ((100 * kg) / tank()).toFixed(1).replace(/\.0$/, '') + '%';
  const drives = () => (played(), profile().game?.drives(session.extra, !!s().plot) ?? profile().ship.drives);
  const panels = voyageHistory();
  const [mode, setMode] = createSignal<ShipCamera | 'course' | 'speed'>('ship');
  const [instrument, setInstrument] = createSignal<'Speed' | 'Δv'>();
  const [vesselTarget, setVesselTarget] = createSignal<CourseTarget>();
  const [followFlight, setFollowFlight] = createSignal(true);
  const [reference, setReference] = createSignal<string>();
  const [dynamics, setDynamics] = createSignal(false);
  const [formation, setFormation] = createSignal(false);
  const [tracks, setTracks] = createSignal(true);
  // Battle plot layers beyond the history that `tracks` already switches.
  const [plotLayers, setPlotLayers] = createSignal({ forecast: true, possible: true, heat: true, ranges: true, sources: true, coverage: true });
  const fitted = createMemo(() => snapshot()?.industry.locker.fits);
  const armament = createMemo(() => {
    if (profile().game?.instruments) return snapshot()?.watch?.fit.bands ?? [];
    return props.admiral && !profile().ship.hull ? fittedRings(batteryFor('aurora', fitted())) : rings;
  });
  const trackInk = () => ({ history: tracks(), ...plotLayers() });
  // Start with scale-aware defaults. The first manual change pins the pair
  // so zoom and follow commands can't silently change either switch.
  const [tacticalSetting, setTacticalInk] = createSignal<boolean>();
  const [navigationSetting, setNavigationInk] = createSignal<boolean>();
  const tacticalInk = () => tacticalSetting() ?? (!props.admiral || tactical() || encounter.enabled());
  const navigationInk = () =>
    navigationSetting() ?? (!props.admiral || ((navigating() || solar()) && !(showOrders() && watchCrew() && crewStation())));
  function toggleOverlay(layer: 'tactical' | 'navigation') {
    setTacticalInk(layer === 'tactical' ? !tacticalInk() : tacticalInk());
    setNavigationInk(layer === 'navigation' ? !navigationInk() : navigationInk());
    if (!props.admiral) setPanel(false);
    wake();
  }
  const [followingShip, setFollowingShip] = createSignal<Capital>();
  const [escort, setEscort] = createSignal<string>();
  const observer = createMemo(() => {
    const ship = followingShip();
    const status = snapshot();
    if (ship && status && !tracked(status, ship)) return;
    return ship && status && fleetObserver(status, ship);
  });
  // A ship followed on a run of her own lies at one world, then at the other.
  // The traffic's timetable says which, and her chart and her arrow go by it.
  const sailingFrom = () => {
    const contact = observer();
    return contact && plies(contact.ship) ? contact.ship.id : undefined;
  };
  // The ship picked on the Admiral's chart. Picking her leaves the chart where
  // it is; her card offers to fly to her or to follow her.
  const [pickedShip, setPickedShip] = createSignal<Capital>();
  const [pickedPlace, setPickedPlace] = createSignal<string>();
  const [tray, setTray] = createSignal<AdmiralTray>();
  function letGo() {
    setPickedPlace(undefined);
    setPickedShip(undefined);
    wake();
  }
  // The helm in the captain's own hand, over the main view: whether it is
  // open, the ship or station she is flown at, and how the drive is set.
  const [helmOpen, setHelmOpen] = createSignal(false);
  const [approachOrder, setApproachOrder] = createSignal<Order>();
  // A contact belongs to the chart, independently of follow, weapons and orders.
  const [helmAim, setHelmAim] = createSignal<string>();
  const bearing = (degrees?: number) => degrees === undefined ? undefined : String(degrees).padStart(3, '0') + '°';
  const pin = createMemo(() => {
    const id = helmAim();
    if (!id || !snapshot() || preview() || encounter.hud()?.practice) return;
    const target = session.helmTarget(id);
    return {
      id, target,
      name: target?.name ?? stationOf(id)?.name ?? shipOf(id)?.name ?? id,
      detail: target ? [helmDistance(target.range), bearing(target.bearing)].filter(Boolean).join(' · ')
        : 'No track · occluded or out of range',
    };
  });
  function pinContact(id?: string) {
    setHelmAim(id);
    setHelmQuote(undefined);
    sayHelm();
  }
  function framePin() {
    const target = pin()?.target;
    if (!target) return;
    leaving();
    setHost('');
    setVesselTarget(undefined);
    setNavigationInk(true);
    const orbit = scale()?.admiral?.fits.find(f => f.name === 'Orbit');
    if (!target.far && !target.traffic && orbit) view?.zoomStop(orbit.position, false);
    else view?.zoomKm(Math.min(HELM_HORIZON_KM * 1.08, Math.max(s().orbitFor(target.host).radius * 2, target.range * 1.25)));
    wake();
  }
  const [helmThrottle, setHelmThrottle] = createSignal(1);
  const [helmLatch, setHelmLatch] = createSignal(false);
  // The burn looked at on the card and not lit: the chart draws where it would take her.
  const [helmConsiders, setHelmConsiders] = createSignal<BurnAxis>();
  const considered = () => {
    const axis = helmConsiders();
    return axis && { axis, g: helmThrottles[helmThrottle()].g };
  };
  const [helmSays, setHelmSays] = createSignal<string>();
  // The slingshot she plans or flies, as it stood when the last frame was drawn.
  const [swinging, setSwinging] = createSignal<SwingPicture>();
  const [helmTargets, setHelmTargets] = createSignal<HelmView['targets']>([]);
  const [helmQuote, setHelmQuote] = createSignal<PassageQuote>();
  // It keeps to the main view. A board, a sheet or another screen puts it by.
  const helmShown = () =>
    !!props.admiral &&
    helmOpen() &&
    hasDock() &&
    !focused() &&
    !sheet() &&
    !panel() &&
    !preview() &&
    !spaceLayer() &&
    !surface() &&
    !inside() &&
    !departure() &&
    !cinematic() &&
    !showOrders() &&
    !observer() &&
    // A practice theatre is another place: the helm waits for the voyage.
    !encounter.hud()?.practice;
  function aimAtContact(close: boolean) {
    if (!props.admiral) return camera('ship');
    leaving();
    setVesselTarget(undefined);
    setRendezvous(false);
    setSurface(false);
    if (close) view?.frameContact(false);
    else view?.holdView();
    wake();
  }
  function followFleet(ship: Capital, close = false) {
    const status = snapshot();
    // Without a track there is no fix to draw her at: the chart would show another ship under her name.
    if (status && !tracked(status, ship)) return tell(ship.name + ' · No sensor track');
    leaving();
    setPickedShip(undefined);
    if (sheet() === 'course') setSheet(undefined);
    if (!close && localGrid() && !gridOrders.detail()) return centerLocal(fleetKey(ship));
    const live =
      props.admiral &&
      encounter.enabled() &&
      ship.hull === 'vigil' &&
      encounter.game()?.units.find((u) => u.model === 'vigil' && u.friendly);
    if (live) {
      setFollowingShip(undefined);
      setPanel(false);
      encounter.focus(live.id, false, close ? 'close' : 'follow');
      return;
    }
    setEscort(undefined);
    setOpen(false);
    setDetailsOpen(false);
    setFacility(undefined);
    setFolded(true);
    setDynamics(false);
    const found = status && plies(ship) ? fleetObserver(status, ship) : undefined;
    setHost(ship.hull === 'vigil' ? (status?.escortHost ?? ship.id) : (found?.ship.id ?? ship.id));
    aimAtContact(close);
    setFollowingShip(ship);
    canvas.focus({ preventScroll: true });
  }
  function showOrbits() {
    leaving();
    if (props.admiral) setNavigationInk(true);
    setVesselTarget(undefined);
    camera('navigation');
    view?.localScale(false);
  }
  function flagship(close = true) {
    if (encounter.remote() && !encounter.hud().health) return leaveIntercept();
    leaving();
    setEscort(undefined);
    setFollowingShip(undefined);
    setOpen(false);
    setDetailsOpen(false);
    setPanel(false);
    setHost('');
    setVesselTarget(undefined);
    setSurface(false);
    if (encounter.enabled() && encounter.hud().health) encounter.home(close);
    else {
      if (encounter.enabled()) hideBattle();
      aimAtContact(close);
    }
    canvas.focus({ preventScroll: true });
  }
  function frameView(target: SmartFit) {
    visitCamera()?.leave();
    leaving();
    view?.map?.follow();
    if (target.name === 'Route') {
      if (canFrameRoute() || s().course?.passage) camera('course');
      return;
    }
    // The orbits and the system are read from wherever the chart is about. The rest is about a ship.
    if (lookingAway() && target.name !== 'Orbit' && target.name !== 'Sol') setHost('');
    setPanel(false);
    setVesselTarget(undefined);
    setRendezvous(false);
    if (target.name === 'Local') {
      // Local centers on a pin. Keep the voyage snapshot as the flagship
      // so following another hull cannot rename Aurora in the roster.
      setFollowingShip(undefined);
      if (encounter.enabled() && !localGrid()) gridOrders.fit();
      view?.openLocal(target.position);
    } else view?.zoomStop(target.position, false);
  }
  function smartZoom() {
    const fit = scale()?.nextFit;
    if (!fit) return;
    if (fit.name === 'Flagship') return flagship();
    if (
      (fit.name === 'Formation' || fit.name === (props.admiral ? 'Battle' : 'Engagement')) &&
      encounter.enabled() &&
      !observer()
    )
      return tacticalMode();
    setPanel(false);
    setVesselTarget(undefined);
    view?.zoomStop(fit.index);
  }
  const [assist, setAssist] = createSignal(defaultAssist);
  function adjustAssist(change: Partial<AssistSettings>) {
    setAssist((settings) => ({ ...settings, ...change }));
    if (change.body && navigating() && !routeLens()) {
      setHost(change.body);
      view?.localScale(false);
    }
    wake();
  }
  const [linear, setLinear] = createSignal(false);
  const [perspective, setPerspective] = createSignal<ShipPerspective>('free');
  const angles = [
    { key: 'top', name: 'Top down', icon: 'above' },
    { key: 'angled', name: 'Angled', icon: 'tilted' },
    { key: 'side', name: 'Side', icon: 'edge' },
    { key: 'chase', name: 'Chase', icon: 'ship' },
  ] as const;
  function orient(key: ShipPerspective) {
    leaving();
    if (routeLens() && key === 'chase') focusRoute('Aurora');
    view?.setPerspective(key);
  }
  // A frame with settings of its own keeps these layers as the captain left them.
  const layer = (key: 'orbits' | 'names' | 'belt') => () => !props.viewDesk?.off.includes(key);
  const [orbits, setOrbits] = createSignal(layer('orbits'));
  const [labels, setLabels] = createSignal(layer('names'));
  const [distantPorts, setDistantPorts] = createSignal(false);
  const [zoomHint, setZoomHint] = createSignal<ZoomHint>();
  // Something the captain should be told once, over whatever is on screen.
  const [news, setNews] = createSignal('');
  let newsFade: ReturnType<typeof setTimeout> | undefined;
  function tell(text: string) {
    clearTimeout(newsFade);
    setNews(text);
    newsFade = setTimeout(() => setNews(''), 12_000);
  }
  const [scale, setScale] = createSignal<ZoomSelection>();
  /** The same, for a moment that does not follow it. */
  let measured: ZoomSelection | undefined;
  const [wideGrid, setWideGrid] = createSignal(false);
  const localGrid = () => (navigating() && !routeLens() && !surface() ? scale()?.grid : undefined);
  function gridHost() {
    return observer()?.ship.id ?? localHost(s(), host());
  }
  const gridHold = () => {
    const reading = scale()?.admiral;
    if (localGrid()) return;
    if (routeLens() || spaceLayer()) return 'Leave the fitted map to use Grid';
    if (!reading || reading.place.km > LOCAL_LIMIT_KM) return 'Zoom in to 2 million km for Grid';
    const about = s().bodies.find(p => p.body.id === gridHost())?.body;
    const radius = about && reachOf(about);
    if (!radius || reading.current.zone !== 'navigation' || reading.place.km < nearOrbitKm(radius))
      return 'Zoom out to Orbit for Grid';
  };
  function toggleGrid() {
    const hold = gridHold();
    if (hold) return tell(hold);
    leaving();
    view?.gridLayer(localGrid() ? undefined : gridHost());
    setTray(undefined);
    wake();
  }
  function centerLocal(key: string) {
    leaving();
    letGo();
    view?.centerLocal(key);
  }
  const selectedStop = () => scale()?.exact;
  const closeup = () => {
    const reading = scale()?.admiral;
    return !!reading && chartCloseup(reading);
  };
  const [belt, setBelt] = createSignal(layer('belt'));
  const [focused, setFocused] = createSignal(false);
  const [freeView, setFreeView] = createSignal(false);
  // A free look from a chart is taken at the ship's side, and ends on the chart.
  const [freeLook, setFreeLook] = createSignal(false);
  let lookedFromChart = false;
  const inactiveCanvas = () =>
    freeView() ||
    (!!snapshot() && courseView()) ||
    strike() ||
    exercise() ||
    outpost() ||
    facility() ||
    inside() ||
    visiting() ||
    watching();
  let freeButton: HTMLButtonElement | undefined;
  function openFreeLook() {
    if (!view) return;
    const ship = scale()?.admiral?.fits.find((fit) => fit.name === 'Ship');
    lookedFromChart = !cinematic() && mode() !== 'ship' && !!ship;
    if (lookedFromChart) frameView(ship!);
    else if (mode() !== 'ship') camera('ship');
    openFreeView();
    setFreeLook(true);
  }
  function openFreeView() {
    if (!view) return;
    setFreeLook(false);
    setBattlePane(undefined);
    setPanel(false);
    setOpen(false);
    setMenuOpen(false);
    if (engaged()) {
      view.map?.stop();
      encounter.watch(encounter.hud().focus.id);
    }
    setFreeView(true);
  }
  function closeFreeView() {
    if (flown()) releaseControl();
    encounter.watch(undefined);
    setFreeView(false);
    if (freeLook() && lookedFromChart) goBack();
    // A frame with a View menu keeps the button out of sight.
    requestAnimationFrame(() => (freeButton?.checkVisibility({ visibilityProperty: true }) ? freeButton : canvas).focus({ preventScroll: true }));
  }
  const [folded, setFolded] = createSignal(false);
  const [panel, setPanel] = createSignal<false | 'view' | 'deck' | 'assist' | 'ranges'>(false);
  function referencePage(id: string) {
    const params = new URLSearchParams();
    const ship = followingShip();
    if (ship) params.set('follow', fleetKey(ship));
    const zoom = scale()?.admiral?.position;
    if (zoom !== undefined) params.set('zoom', zoom.toFixed(4));
    if (sheet() === 'operations') params.set('board', 'operations');
    return withBridge(entryLink(id), (profile().page ?? (props.admiral ? '/admiral' : props.unified ? '/vessel' : '/ship')) + '?' + params);
  }
  const earthFleet = fleetFor('earth');
  // The ships a followed hull lies with. The escort keeps the Earth list wherever she goes.
  const squadronOf = (ship: Capital) => {
    const here = fleetFor(ship.id, profile().fleet === 'none');
    // A ship on a run is no world's own. She is listed with the ships she lies among.
    if (plies(ship)) return [...here, shipOf(fleetKey(ship)) ?? ship];
    return here.some((c) => c.hull === ship.hull) ? here : earthFleet;
  };
  const [refit, setRefit] = createSignal<OrbitalContact>();
  const [facility, setFacility] = createSignal<OrbitalContact>();
  const [outpost, setOutpost] = createSignal<Site>();
  const [traffic, setTraffic] = createSignal(emptyFleet());
  const [selected, selectPetrel] = createSignal<Petrel>(0);
  const [piloting, setPiloting] = createSignal(false);
  const [holdView, setHoldView] = createSignal(false);
  const [rates, setRates] = createSignal([1, 1]);
  const [standaloneRate, setFlightRate] = createSignal<number>(timeCompression);
  const flightRate = (): number => (props.admiral ? encounter.speed() : standaloneRate());
  let carrierClock = new AdmiralClock();
  const [cargoSpeeds, setCargoSpeeds] = createSignal<Partial<Record<Petrel, number>>>({});
  const cargoRate = (id: Petrel) => cargoSpeeds()[id] ?? flightRate();
  function setSortieSpeed(speed: number) {
    if (props.admiral) encounter.setSpeed(speed);
    else setFlightRate(speed);
    setCargoSpeeds({});
    wake();
  }
  const [dispatchOpen, setDispatchOpen] = createSignal(false);
  const [jobsAt, setJobsAt] = createSignal<Port>();
  const [trafficTime, setTrafficTime] = createSignal(Date.now());
  const [showTraffic, setShowTraffic] = createSignal(true);
  const [battleMap, setBattleMap] = createSignal(false);
  // The space round any ship, with the same gravity the voyage flies in.
  const orbitAt = (at: Pick<typeof current, 'state' | 'motion'>) =>
    new OrbitField(
      session.ship.gravity.layout.system,
      session.ship.epoch,
      at.state,
      at.motion.pose,
      session.ship.references,
    );
  let contactPending = false;
  const encounter = createBattleControls(
    wake,
    (wide, overview) => {
      if (overview) view?.setPerspective('top');
      view?.frameContact(wide, overview);
    },
    () => plant().wing,
    () => aimAtContact(false),
    () => (props.admiral ? new AdmiralOrbit(current, session.ship) : orbitAt(current)),
    (craft) => {
      if (!props.admiral) return;
      if (inYard() || departure() || preview()) return 'Clear the hangar and finish manoeuvres before launching.';
      if (craft === 'petrels' && assigned()) return 'Recover cargo shuttles first.';
      return flightHold(plant(), loads(), craft)?.reason;
    },
    {
      kit: () => battleKit(session.industry),
      fits: () => session.industry.locker.fits,
      recon: { count: () => session.industry.drones, change: (recover) => session.reconDrone(recover) },
      spend: (round) => session.expendRound(round === 'Missiles' ? 'missiles' : 'torpedoes'),
      wing: () => session.industry.wings[session.systems.wing],
      lose: () => session.loseFighter(),
    },
    {
      // A battle step can land two hits before the signals settle, so the
      // hull is always read from the session and never from a signal.
      armor: {
        strike(hit) {
          const now = session.systems;
          const before = integrity(now, 'armor');
          const { grid: next, report } = strikeHull(now, powerOf(now), {
            ...hit,
            from: hit.from.map((v) => v / metresPerUnit) as [number, number, number],
          });
          updatePlant(next);
          const marks = (report.fire ? ' · fire' : '') + (report.breach ? ' · hull open' : '');
          return {
            hull: report.hull,
            note:
              report.through > 0.01
                ? report.place + ' −' + Math.max(1, Math.round(before - report.hull)) + '%' + marks
                : 'Field held',
            point: report.point.map((v) => v * metresPerUnit) as [number, number, number],
          };
        },
      },
      status() {
        const now = session.systems;
        const rows = powerOf(now).rows;
        return {
          hull: integrity(now, 'armor'),
          missiles: rows.missiles.online,
          tubes: rows.tubes.online,
          pointDefense: rows.pd.online,
          // One drive out leaves the others to manoeuvre on.
          thrust: engines.reduce((sum, id) => sum + (rows[id].online ? rows[id].health / 100 : 0), 0) / engines.length,
        };
      },
      muster() {
        const now = session.systems;
        if (integrity(now, 'armor') >= 20) return;
        updatePlant(event({ ...now, health: { ...now.health, armor: 20 } }, 'Emergency plating rigged. Hull at 20%.'));
      },
    },
    // A raid on the claims brings its own ships, and the task force fights
    // beside her wherever she is.
    () => {
      if (!props.admiral) return;
      const cast = session.storyBattle;
      if (cast && session.story?.raid?.engaged) return {
        tag: cast.tag, hostiles: cast.hostiles, allies: cast.allies,
        pickets: cast.pickets, message: cast.message, start: cast.ambush ? 'Close pass' : undefined,
      };
      const fixed = hunts()?.cards.find(card => card.stage === 'fixed');
      return { tag: fixed ? 'hunt:' + fixed.world : 'exercise:standard', allies: cast?.allies };
    },
    (brief) => {
      contactPending = true;
      if (!brief) return;
      setFollowingShip(undefined);
      setEscort(undefined);
      setSurface(false);
      setFocused(false);
      setFreeView(false);
      setOpen(false);
      setDetailsOpen(false);
      setPanel(false);
      setSheet(undefined);
      setOrdersOpen(false);
      setSystemsOpen(undefined);
      setDamageOpen(false);
      letGo();
      prepareOverview();
    },
  );
  function prepareOverview() {
    setCircular(undefined);
    setBattlePane(undefined);
    setTacticalInk(true);
    setNavigationInk(false);
    setDynamics(false);
    canvas.focus({ preventScroll: true });
    wake();
  }
  function overview() {
    prepareOverview();
    encounter.overview();
  }
  const [smallScreen, setSmallScreen] = createSignal(false);
  // The damage control plot stands beside the view, in or out of a fight.
  const [damageOpen, setDamageOpen] = createSignal(false);
  // The plot takes the place of whatever else is open beside the ship.
  function showDamage() {
    encounter.open(undefined);
    setSystemsOpen(undefined);
    setSheet(undefined);
    setDamageOpen(true);
  }
  function toggleDamage() {
    if (damageOpen()) setDamageOpen(false);
    else showDamage();
  }
  const [battlePane, setBattlePane] = createSignal<'view' | 'orders'>();
  const [circular, setCircular] = createSignal<'Circular' | 'Fighters'>();
  function frameFighter(id: number, km: number) {
    setBattlePane(undefined);
    if (gridOrders.detail()) gridOrders.center(id, km);
    else view?.frameFighter(km);
    wake();
  }
  function projection(mode: 'Fighters' | 'Circular' | 'Grid' | 'Fleet', pilot?: { id: number; km: number }) {
    setBattlePane(undefined);
    encounter.open(undefined);
    setCircular(mode === 'Circular' || mode === 'Fighters' ? mode : undefined);
    const follow = pilot && encounter.followFlight(pilot.id);
    if (mode === 'Fleet') {
      if (follow) view?.frameFighter(pilot.km);
      else fitFleet();
    }
    if (mode === 'Grid') {
      const fit = scale()?.admiral?.localFit;
      gridOrders.fit();
      if (fit) frameView(fit);
      if (follow) gridOrders.center(pilot.id, pilot.km);
    }
    wake();
  }
  const compactBattle = () => props.admiral && smallScreen() && engaged();
  const showBattleTools = () =>
    compactBattle() && battlePane() === 'view' && !focused() && !encounter.drawer() && !encounter.hud().result;
  function closeBattleTools(action: () => void) {
    setBattlePane(undefined);
    action();
  }
  const [ordersOpen, setOrdersOpen] = createSignal(false);
  // The fleet as meshes in the flight scene, from the hull out to the
  // theater: fighting, or under local orders outside a battle.
  const localFleet = () =>
    !followingShip() && encounter.enabled() && (mode() === 'ship' || (tactical() && formation()));
  const localBattle = () => localFleet() && !encounter.patrol();
  // Admiral keeps the battle and its controls at every scale. On a chart
  // the same contacts are plotted at the flagship's fix.
  const engaged = () =>
    !!encounter.remote() ||
    localBattle() ||
    (!!props.admiral &&
      !followingShip() &&
      encounter.enabled() &&
      !encounter.patrol() &&
      overhead() &&
      !surface());
  const showOrders = () =>
    encounter.patrol() &&
    ordersOpen() &&
    !observer() &&
    !inside() &&
    !facility() &&
    !outpost() &&
    !consoleClock() &&
    !preview();
  const liveDeck = () => !props.unified || !!props.admiral;
  const picked = createMemo(() => {
    const ship = pickedShip();
    const status = snapshot();
    const following = followingShip();
    if (!props.admiral || !ship || !status || engaged() || (following && fleetKey(following) === fleetKey(ship)))
      return;
    if (!tracked(status, ship)) return;
    if (authorityFor(ship) === 'hostile' && !session.helmTarget(fleetKey(ship))) return;
    return fleetObserver(status, ship);
  });
  const [flights, setFlights] = createSignal(initialFlights());
  const currentOrbit = createMemo(() => {
    const status = snapshot();
    if (!liveDeck() || !status || !tracks()) return;
    const contact = observer();
    // A ship under way on her run is under drive: the orbit she would coast on is not her track.
    if (contact?.underWay) return;
    if (status.preview) return orbitTrack(localField(status, session.ship.gravity));
    if (!contact && encounter.enabled() && (encounter.sharedClock() || encounter.remote())) return encounter.hud()?.orbit;
    if (!contact && encounter.sharedClock()) {
      const game = encounter.game();
      if (game)
        return orbitTrack(game.space, game.units.find((u) => u.deck && u.name === escort()) ?? game.flag, game.origin);
    }
    if (!contact && escort()) {
      for (const craft of ['eagles', 'petrels'] as const) {
        const flight = flights()[craft].live;
        const unit = flight?.members.find((u) => u.name === escort());
        if (flight && unit) return orbitTrack(flight.field, unit.airborne ? unit : undefined);
      }
    }
    return orbitTrack(localField(contact?.status ?? status, session.ship.gravity));
  });
  const topMap = () => props.admiral && localFleet() && perspective() === 'top';
  const showInset = () => topMap() && (engaged() || showOrders());
  function moveOnMap(event: PointerEvent & { currentTarget: HTMLCanvasElement }) {
    const inset = event.currentTarget;
    if (event.type === 'pointerdown') inset.setPointerCapture(event.pointerId);
    if (!inset.hasPointerCapture(event.pointerId)) return;
    const rect = inset.getBoundingClientRect();
    const relative = (n: number) => Math.min(1, Math.max(0, n));
    view?.map?.locate(
      relative((event.clientX - rect.left) / rect.width),
      relative((event.clientY - rect.top) / rect.height),
    );
  }
  const followedContact = () =>
    followingShip()?.name ?? (encounter.enabled() ? encounter.hud().focus.name : escort()) ?? 'Aurora';
  const followingAuxiliary = () =>
    (props.admiral || (!!escort() && liveDeck())) && !observer() && followedContact() !== 'Aurora';
  function contactHeading() {
    return (
      <button
        class="ad-contact"
        aria-label={'Close-up on ' + followedContact()}
        title="Zoom to followed contact"
        onClick={() => (!props.admiral && escort() ? followCraft(escort()) : aimAtContact(true))}
      >
        <span>{followedContact()}</span>
        <Glyph name="focus" size={15} />
      </button>
    );
  }
  const [watchCrew, setWatchCrew] = createSignal(false);
  const [crewStation, setCrewStation] = createSignal<'CAC' | 'Tactical'>();
  let idleWatch: (() => boolean) | undefined;
  function dismissOrders() {
    const release = idleWatch?.();
    idleWatch = undefined;
    if (release) standDown();
    else {
      encounter.arm();
      setOrdersOpen(false);
    }
  }
  function openCrew(station?: 'CAC' | 'Tactical') {
    setCrewStation(station);
    if (encounter.hud()?.fighting) {
      if (!engaged()) toggleBattle();
      overview();
    } else {
      if (!showOrders()) toggleOrders(!!station);
      setWatchCrew(true);
    }
    setBattlePane('orders');
  }
  function toggleOrders(visit = false) {
    setWatchCrew(false);
    if (!visit) setCrewStation(undefined);
    if (session.ship.state.impact) return;
    if (showOrders() && panels.last()) return goBack();
    if (!showOrders()) rememberPanel();
    setSheet(undefined);
    if (showOrders()) dismissOrders();
    else {
      if (preview()) cancel();
      setFollowingShip(undefined);
      setPanel(false);
      setOpen(false);
      setDetailsOpen(false);
      setDynamics(false);
      navigation(false);
      if (visit) idleWatch = encounter.visitStation(escort());
      else {
        idleWatch = undefined;
        encounter.command(escort());
      }
      setEscort(undefined);
      setOrdersOpen(true);
    }
    canvas.focus({ preventScroll: true });
    wake();
  }
  function fitFleet() {
    view?.setPerspective('top');
    view?.frameContact(true);
    canvas.focus({ preventScroll: true });
    wake();
  }
  function standDown() {
    if (!encounter.standDown()) return;
    idleWatch = undefined;
    setOrdersOpen(false);
    carrierClock.release(session);
    refresh();
  }
  function hideBattle() {
    const practice = encounter.game()?.orbit instanceof PracticeOrbit;
    encounter.hide();
    if (practice) {
      carrierClock.release(session);
      refresh();
    }
  }
  function toggleBattle() {
    changeBattle(false);
  }
  function changeBattle(onGrid: boolean) {
    // The exercise is fought with Aurora and her fleet. Another ship has none to call, by button or by key.
    if (profile().ship.hull) return;
    forgetViews();
    setCircular(undefined);
    if (encounter.remote()) return leaveIntercept();
    if (session.ship.state.impact) return;
    setBattlePane(undefined);
    setSheet(undefined);
    setOrdersOpen(false);
    const tracked = escort();
    const focus = encounter.enabled() ? encounter.hud().focus : undefined;
    const practice = encounter.game()?.orbit instanceof PracticeOrbit;
    setEscort(engaged() && !practice && focus?.deck ? focus.name : undefined);
    setFollowingShip(undefined);
    setOpen(false);
    setDetailsOpen(false);
    setPanel(false);
    if (engaged()) {
      view?.cancelZoom();
      if (props.admiral && encounter.running()) encounter.toggle();
      hideBattle();
      if (!practice && props.admiral) store.write(session, atMs);
      // A hunt that ended in this fight is told on its own board.
      if (props.admiral && huntDebrief) {
        setSheet('contracts');
        sayHunt(huntDebrief);
        huntDebrief = '';
      } else if (props.admiral && storyDebrief) {
        // And a raid on the claims on the story's.
        setSheet('story');
        sayStory(storyDebrief);
      }
      else if (props.admiral && encounter.game()?.result) {
        setSheet(encounter.hud().report.destination);
      }
      storyDebrief = '';
    } else {
      if (localGrid()) {
        letGo();
        if (onGrid) gridOrders.fit();
      }
      setDynamics(false);
      if (!props.admiral && !encounter.enabled()) setTacticalInk(true);
      if (props.admiral && preview()) cancel();
      // Start a phone engagement with the combatants in frame, even from
      // a system chart. Keep following a craft the user is already watching.
      const fitOnEntry = props.admiral && !tracked;
      // A fight joined at Ceres while a raid is called is that raid.
      if (props.admiral && encounter.game()?.result && !encounter.fresh()) tell('Recover the remaining craft first');
      const fought = encounter.game();
      if (props.admiral && (!fought || (!fought.fighting && !fought.result)) && session.storyOrder({ kind: 'engage' }))
        store.write(session, atMs);
      encounter.show(tracked);
      if (fought?.patrolling && fought.commands.warning) tell(fought.commands.warning);
      const local = !encounter.patrol() && (props.admiral ? !overhead() : mode() !== 'ship');
      // Entering on Local keeps its current projection and grid controls.
      if (fitOnEntry && !onGrid) {
        setTacticalInk(true);
        setNavigationInk(false);
        fitFleet();
      } else if (!onGrid && !tracked && local) view?.frameContact(true);
    }
    canvas.focus({ preventScroll: true });
  }
  function tacticalMode() {
    if (encounter.enabled() && !observer()) view?.frameContact(true);
    else camera('tactical');
  }
  const hub = createMemo(() => localHub(snapshot()?.orbit?.host.id ?? ''));
  const ledger = createMemo(() => snapshot()?.jobs);
  const mission = createMemo(() => ledger() && assignment(ledger()!));
  // A deck with a game of its own riding on the flight carries that game's jobs, not the station's courier runs.
  const job = createMemo(() => (profile().game ? undefined : voyageJob(s().jobs, s().berth, s().planning ? s().course?.target : undefined)));
  // A deck with its own game works its own ground: Aurora's rig is not hers to run.
  const rig = () => (profile().game ? undefined : s().mine);
  const [postingKind, setPostingKind] = createSignal<Offer['kind']>();
  const jobLabel = () => (!mission() ? 'Jobs' : !mission()!.next ? 'Claim' : 'Mission');
  const assignedCall = () =>
    mission()?.kind === 'distress' && mission()?.issuer.id === hub()?.world ? mission()?.revision : undefined;
  function showCall() {
    const network = hub();
    if (!network) return;
    const port = facilitiesFor(network.world).find((p) => p.slot === network.slot);
    if (assignedCall() === undefined && rescued(traffic().exchange, network.port)) return inspect(port);
    showJobs(port);
  }
  function incoming(network: Hub | undefined = hub()) {
    if (network)
      openTrade(undefined, { port: network.port, source: manifest(network.port, traffic().exchange.shift).source });
  }
  function showJobs(port?: Port, kind?: Offer['kind']) {
    setPostingKind(kind);
    setTrafficTime(Date.now());
    setPanel(false);
    setOpen(false);
    setJobsAt(port ?? s().berth ?? s().destination?.port ?? facilitiesFor(s().reference)[0]);
  }
  function showSiteJobs(site?: Site) {
    if (!site) return showJobs();
    const ports = facilitiesFor(site.world);
    const berth = s().berth;
    const home = berth?.id === site.world ? berth : ports[beltSite(site.world)?.slot ?? 0];
    // Surface sites share an orbital network. Prefer a live order that
    // actually calls at the site the player is inspecting.
    const match = [home, ...ports].find((port) => {
      const step = posting(s().jobs, port, 'supply').steps[0];
      return step.kind === 'trade' && (step.source === site.id || step.port === site.id);
    });
    showJobs(match ?? home);
  }
  function jobAction(action: Offer | 'claim' | 'abandon') {
    settle();
    session.syncMarkets(Date.now());
    let ok = true;
    if (action === 'claim') ok = session.claim();
    else if (action === 'abandon') session.abandon();
    else ok = !preview() && !departure() && session.accept(action);
    commitFreight();
    return ok;
  }
  function leaveBoard() {
    setJobsAt(undefined);
    if (outpost()) visit();
    if (facility()) inspect();
    if (inside()) board();
    setDetailsOpen(false);
    setFocused(false);
  }
  function jobCourse(id: string, port: Port, kind: Offer['kind']) {
    if (!canLaunch() || !session.berth || id === session.berth.id) return;
    rememberPanel({port, kind});
    leaveBoard();
    settle();
    if (!hasDock()) camera('navigation');
    setRendezvous(true);
    setKinds('All');
    setFolded(true);
    setTracks(true);
    setHost(session.berth.id);
    plan(id);
    if (hasDock()) changeSheet('course');
    else view?.fitRoute();
  }
  function jobMine() {
    leaveBoard();
    if (session.nav.planning) session.nav.discard();
    refresh();
    setMineOpen(true);
  }
  function jobFlight(id: Petrel, route?: TradeRoute) {
    if (route && !sendShuttle(route, id)) return;
    setJobsAt(undefined);
    selectPetrel(id);
    watchShuttle(false, id);
  }
  const onRun = () => traffic().shuttles.some(away);
  const assigned = () => traffic().shuttles.some((f) => away(f) || f.cargo);
  const firstActive = (): Petrel => {
    const [a, b] = traffic().shuttles;
    const trading = (f: Freight) => away(f) && !f.haul;
    return trading(a) ? 0 : trading(b) ? 1 : a.cargo ? 0 : b.cargo ? 1 : away(a) ? 0 : away(b) ? 1 : selected();
  };
  function withCargo(fleet: ReturnType<typeof initialFlights>) {
    const [a, b] = traffic().shuttles;
    return assigned()
      ? { ...fleet, petrelAway: !onDeck(a), secondAway: !onDeck(b), pods: a.cargo?.pods, secondPods: b.cargo?.pods }
      : fleet;
  }
  // Every Petrel that is out is on a local cargo job, which has no flight to
  // watch. The Manage board keeps them.
  const hauling = () => {
    const out = traffic().shuttles.filter(away);
    return out.length > 0 && out.every((f) => f.haul);
  };
  function openShuttle() {
    if (hauling() && props.admiral) return openManage({ tab: 'Cargo jobs' });
    selectPetrel(firstActive());
    watchShuttle(false, firstActive());
  }
  function watchShuttle(hold: boolean, id = selected()) {
    if (preview()) cancel();
    if (mode() === 'speed' || mode() === 'course') camera('ship');
    setHoldView(hold);
    visit(stopSite(traffic().shuttles[id].at) ?? sites[0], true);
  }
  function visit(site?: Site, fly = false) {
    if (piloting() && onRun()) store.write(session, atMs);
    setPiloting(fly);
    if (!fly) setHoldView(false);
    setOutpost(site);
    setPanel(false);
    if (!site && !facility() && !inside()) canvas.focus({ preventScroll: true });
    wake();
  }
  const [inside, setInside] = createSignal<InteriorFocus>();
  type Recovery = { course: Course } | { port: Port; dock: Berth } | { returnTo: NonNullable<Course['passage']>; drive: number };
  const [departure, setDeparture] = createSignal<Recovery & { view: ReturnType<typeof mode> }>();
  const recoveryTarget = () => {
    const hold = departure();
    if (hold && 'returnTo' in hold) return hold.returnTo.name;
    if (hold) return 'course' in hold ? name(hold.course.target) : berthNames[hold.dock];
  };
  const [strike, setStrike] = createSignal<ShieldRun>();
  const [exercise, setExercise] = createSignal<Exercise>();
  const [plant, setPlant] = createSignal(initialGrid());
  const [systemsOpen, setSystemsOpen] = createSignal<{ id: SystemId; notice?: string }>();
  const [watching, setWatching] = createSignal<Craft>();
  const [shot, setShot] = createSignal<Shot>('Track');
  const [rate, setPlaybackRate] = createSignal(1);
  let tracker: OrbitInput | undefined;
  const [detailsOpen, setDetailsOpen] = createSignal(false);
  const [sheet, setSheet] = createSignal<AdmiralSheet>();
  const [spaceMap, setSpaceMap] = createSignal<{
    tab: SpaceTab;
    mode: SpaceMode;
    resources?: string;
    threats?: string;
    contact?: string;
    choosing?: boolean;
  }>();
  // Signals in the fleet's log that nobody has read, for the dock: how many
  // count, and whether there is anything new at all.
  const [unreadSignals, setUnreadSignals] = createSignal({ count: 0, any: false });
  const hasDock = () => props.admiral && !fallback() && !engaged() && !consoleClock();
  // A board is docked beside the chart and stays while the chart is worked.
  const deckBoard = (): AdmiralBoard | undefined => {
    const current = sheet();
    return hasDock() ? admiralBoards.find((board) => board === current) : undefined;
  };
  const commandSection = () => {
    const current = sheet();
    return current === 'view' || current === 'fire' || current === 'air' || current === 'course' || admiralBoards.some((board) => board === current)
      ? undefined
      : (current as Exclude<AdmiralSheet, AdmiralBoard | 'course' | 'view' | 'fire' | 'air'> | undefined);
  };
  // Every armed party that is no friend of hers, by how soon it could arrive.
  const [reported, setThreats] = createSignal<ThreatPicture>();
  const threats = createMemo(() => {
    const picture = reported();
    const raid = snapshot()?.story?.raid;
    if (!picture || !raid || picture.condition === 'contact') return picture;
    return { ...picture, condition: raid.engaged ? 'contact' as const : 'warning' as const };
  });
  let threatsDue = 0;
  let boardsAt: { ground?: string; paused?: boolean; fight?: object } = {};
  // The fight in hand, if there is one. The boards are read again when it
  // starts, ends or comes back from a save, though the clock may be held.
  const fight = () => {
    const game = encounter.game();
    return game?.fighting && !game.result ? game : undefined;
  };
  // The same fight while its screen is closed, for the chart to keep in view.
  function raidAside(shown: unknown): BattleLayer | undefined {
    const game = !shown && props.admiral ? fight() : undefined;
    return game && !game.intercept ? { game, focus: game.flag, aside: true } : undefined;
  }
  // What the local forces report of the raiders, the bounty on each world's
  // crews and where a contract in hand stands. Read with the threat picture.
  const [hunts, setHunts] = createSignal<HuntPicture>();
  // What else each world offers, read only while the contracts are up and
  // as often as they are: the sites, cargo and stations a hunter can turn to.
  const huntWork = createMemo((): Record<string, WorldWork | undefined> => {
    const picture = hunts();
    if (sheet() !== 'contracts' || !picture) return {};
    return Object.fromEntries(
      picture.cards
        .filter((card) => card.state !== 'quiet')
        .map((card) => [
          card.world,
          worldWork(card.world, session.industry, session.fleet, session.ship.clock.elapsed),
        ]),
    );
  });
  const [huntFocus, setHuntFocus] = createSignal<string>();
  const [huntNotice, setHuntNotice] = createSignal('');
  let huntFade: ReturnType<typeof setTimeout> | undefined;
  // The story: what it shows, what it has just said, and the chapter card.
  const story = (): StoryView | undefined => (props.admiral ? snapshot()?.story : undefined);
  const [storyNotice, setStoryNotice] = createSignal('');
  const [storyNotes, setStoryNotes] = createSignal<StoryNotice[]>([]);
  const [rereading, setRereading] = createSignal(false);
  const [storyPage, setStoryPage] = createSignal<StoryPage>('Orders');
  let storyFade: ReturnType<typeof setTimeout> | undefined;
  let storySeen: number | undefined;
  let storyDebrief = '';
  const noteFades = new Map<number, ReturnType<typeof setTimeout>>();
  // Said at the head of the Story board when it is up, and over the chart
  // when it is not.
  let ownNotes = 0;
  // What the battle is called while it is a raid out of the story.
  const [raidFight, setRaidFight] = createSignal('');
  function sayStory(text: string) {
    if (!text) return;
    if (deckBoard() === 'story') {
      clearTimeout(storyFade);
      setStoryNotice(text);
      storyFade = setTimeout(() => setStoryNotice(''), 9000);
      return;
    }
    const n = --ownNotes;
    noteFades.set(
      n,
      setTimeout(() => dropNote(n), 10000),
    );
    setStoryNotes((notes) => [...notes, { n, text, tone: 'info' as const }].slice(-3));
  }
  function dropNote(n: number) {
    clearTimeout(noteFades.get(n));
    noteFades.delete(n);
    setStoryNotes((notes) => notes.filter((note) => note.n !== n));
  }
  // What the story logged since it was last read comes up over the chart.
  // A story found in a save says nothing it said before.
  function readStory(view?: StoryView) {
    if (!view) {
      storySeen = undefined;
      return;
    }
    const seen = storySeen;
    storySeen = view.serial;
    if (seen === undefined || view.serial <= seen) return;
    const fresh = view.log.filter((entry) => entry.n > seen).reverse();
    for (const entry of fresh)
      noteFades.set(
        entry.n,
        setTimeout(() => dropNote(entry.n), entry.tone === 'alarm' ? 16000 : 10000),
      );
    setStoryNotes((notes) => [...notes, ...fresh.map(({ n, text, tone }) => ({ n, text, tone }))].slice(-3));
  }
  // The chapter's orders are read over the deck, never over a fight.
  const briefing = () => {
    const view = story();
    return view && hasDock() && !inside() && (!view.chapter.briefed || rereading()) ? view : undefined;
  };
  function storyOrder(action: StoryAction) {
    settle();
    const hold = session.story && session.storyIssue(action);
    if (!session.storyOrder(action)) {
      if (hold) sayStory(hold);
      return false;
    }
    refresh();
    return true;
  }
  function openStory() {
    changeSheet('story');
    refresh(false);
  }
  // Why an order's place in the game cannot be opened now.
  function goHold(where: Go) {
    if (where === 'resources' && departure()) return 'Recovering craft before departure to ' + recoveryTarget();
    if (where === 'moon' || where === 'ceres')
      return s().here === where
        ? her() + ' is there.'
        : !planning() && !parked() && !docked() && !free() && s().target === where
          ? her() + ' is on her way there.'
          : courseHold(true);
    if (where === 'resources')
      return s().here || adrift() ? undefined : 'Her craft fly from a berth. Bring ' + her() + ' in first.';
    if (where !== 'battle') return;
    const view = story();
    if (s().state.impact) return her() + ' is lost.';
    if (encounter.remote()) return 'Leave the intercept first.';
    if (!view?.raid) return 'No raid is called.';
    if (view.raid.engaged) return;
    return view.raid.hold;
  }
  function go(where: Go) {
    if (goHold(where)) return;
    if (where === 'moon' || where === 'ceres') return huntCourse(where);
    if (where === 'resources') {
      if (!adrift()) return openManage({ tab: 'Resources' });
      // A fight takes her off her berth, and her craft fly only from one.
      const ground = session.huntGround;
      const berth = ground ? session.quotePassage('station/' + ground + '/0') : undefined;
      sayStory(her() + ' left her berth for the fight. Berth her again and her craft can work.');
      if (!berth?.ok) return plot();
      plotTo(berth.to);
      return changeSheet('course');
    }
    if (where === 'fabricate') return openIndustry('Fabrication');
    if (where === 'fleet' || where === 'operations') {
      setStoryPage(where === 'fleet' ? 'Task force' : 'Assignments');
      return openStory();
    }
    if (where === 'formation') return watchThemIn();
    meetRaid();
  }
  // Stand back far enough to see the ships take their stations, with the clock
  // at ten minutes a second while they do. The longest run takes two hours.
  const WATCH_RATE = 600;
  function watchThemIn() {
    setStoryPage('Task force');
    openStory();
    const fleet = story()?.fleet;
    if (!fleet) return;
    const posts = Object.values(formations[fleet.formation].posts);
    view?.frameCompany(Math.max(9, (1.15 * Math.max(...posts.map((post) => Math.hypot(...post)))) / 1000));
    if (encounter.sharedClock() || preview() || fleet.formed) return;
    setRate(WATCH_RATE);
    if (session.ship.clock.paused) toggleOrbit();
  }
  // Battle stations. A fight already decided is cleared away first, so the
  // raiders are met by a battle of their own.
  function meetRaid() {
    if (engaged()) return;
    const game = encounter.game();
    if (game?.fighting && !game.result && !game.cast.startsWith('exercise:')) {
      if (game.cast !== session.storyBattle?.tag) sayStory('Finish the fight in hand first.');
      return toggleBattle();
    }
    if (game?.cast.startsWith('exercise:')) encounter.endExercise();
    if (!encounter.fresh()) return sayStory('Recover the craft still out, then call battle stations again.');
    toggleBattle();
  }
  // Off her berth and free to lay a course back to one.
  const adrift = () => !s().here && !courseHold() && free();
  // The ships of the story, for the Fleet panel to lead to.
  const taskForce = () => {
    const view = story();
    if (!view || view.complete) return;
    const joined = view.fleet.ships.filter((ship) => ship.state === 'joined').length;
    return {
      note: joined
        ? joined + (joined === 1 ? ' ship · ' : ' ships · ') + formations[view.fleet.formation].name
        : 'Choose ships',
      open: () => {
        setStoryPage('Task force');
        openStory();
      },
    };
  };
  const storyDoes: StoryDoes = {
    goWord(where) {
      if (where === 'formation') return story()?.fleet.formed ? 'Formation' : 'Watch them in';
      if (where !== 'resources') return;
      return departure() ? 'Recovering craft' : adrift() ? 'Return to berth' : undefined;
    },
    begin() {
      settle();
      if (!session.beginStory()) return;
      refresh();
    },
    leave() {
      if (!session.abandonStory()) return;
      if (storyHeld) {
        storyHeld = false;
        atMs = Date.now();
        session.ship.clock.paused = false;
      }
      setRaidFight('');
      setRereading(false);
      for (const fade of noteFades.values()) clearTimeout(fade);
      noteFades.clear();
      setStoryNotes([]);
      refresh();
    },
    order: storyOrder,
    go,
    goHold,
    orders: () => setRereading(true),
  };
  // A chapter's orders are read with the voyage clock held, and the clock
  // runs on again once they are taken, if it was the orders that held it.
  let storyHeld = false;
  function holdForOrders() {
    // A flight reset or another deck's save can take the story away under a card.
    if (!session.story) storyHeld = false;
    if (
      !session.story ||
      session.story.briefed ||
      storyHeld ||
      !hasDock() ||
      session.ship.clock.paused ||
      encounter.sharedClock() ||
      preview() ||
      patrolRun()
    )
      return;
    settle();
    session.ship.clock.paused = true;
    storyHeld = true;
    refresh();
  }
  function takeOrders() {
    setRereading(false);
    if (storyHeld) {
      storyHeld = false;
      atMs = Date.now();
      session.ship.clock.paused = false;
    }
    if (story() && !story()!.chapter.briefed) storyOrder({ kind: 'brief' });
    else refresh();
    // What the orders ask for first is the first thing on the Operations board.
    if (!sheet() && !showOrders()) startHere();
    canvas.focus({ preventScroll: true });
  }
  // A raid's fight is settled the moment it is decided, whoever is watching.
  function settleStoryFight(game?: VesselBattle) {
    session.fighting = !!game && game.fighting && !game.result && !game.intercept;
    const raid = session.story?.raid;
    // The fight keeps the raid's name after it is settled, until another is joined.
    if (!raid) {
      if (raidFight() && !game?.cast.startsWith('raid:')) setRaidFight('');
      return;
    }
    const tag = session.storyBattle?.tag;
    const mine = !!game && !game.intercept && !!tag?.startsWith('raid:') && game.cast === tag;
    const name = mine ? (session.storyBattle?.title ?? '') : '';
    if (name !== raidFight()) setRaidFight(name);
    if (!raid.engaged) {
      // A fight found already joined, as after a reload, is still this raid's.
      if (mine && game!.fighting && !game!.result && session.storyOrder({ kind: 'engage' })) refresh();
      return;
    }
    if (!mine) {
      // The fight never opened, or the deck came back without it.
      if (session.storyOrder({ kind: 'disengage' })) refresh();
      return;
    }
    if (!game!.result) return;
    const won = game!.result !== 'Aurora disabled';
    // Each ship goes back to the story as the fight left her.
    const hulls: Partial<Record<ForceId, number>> = {};
    for (const { id, name } of squadron) {
      const left = game!.standing(name);
      if (left !== undefined) hulls[id] = Math.round(100 * left);
    }
    if (!session.storyOrder({ kind: 'battle', result: won ? 'won' : 'lost', hulls })) return;
    storyDebrief = session.story?.log[0]?.text ?? '';
    setTraffic(session.fleet);
    refresh();
  }
  function sayHunt(text: string) {
    clearTimeout(huntFade);
    setHuntNotice(text);
    if (text) huntFade = setTimeout(() => setHuntNotice(''), 9000);
  }
  // One panel turned into another in the same frame, which does not slide in again.
  const [swapped, setSwapped] = createSignal(false);
  function rememberPanel(job?: { port: Port; kind: Offer['kind'] }) {
    if (!hasDock() || viewsHeld || !snapshot()) return;
    const board = sheet();
    const port = job?.port ?? jobsAt();
    const helm = !!helmShown();
    if (!board && !port && !helm) return;
    const old = keepView();
    const past = pastViews();
    const order = storyPage();
    const manage = managePick() ?? manageStart();
    const selectedJob = job?.kind ?? postingKind();
    const inks = [tacticalSetting(), navigationSetting()];
    const scroll = frame.parentElement?.querySelector<HTMLElement>('.am-board .tb-body, .am-board .mg-body')?.scrollTop ?? 0;
    const offset = document.querySelector('dialog.jb-board')?.scrollTop ?? 0;
    const title = port ? 'station job' : helm ? 'Helm' : board === 'fire' ? 'Fire control' : board === 'air' ? 'Air wing' : board!;
    panels.keep(title, () => {
      setPastViews(past);
      if (old) returnTo(old);
      setSheet(board);
      setHelmOpen(helm);
      if (helm) readHelm();
      setOrdersOpen(false);
      setOpen(false);
      setStoryPage(order);
      setManageStart(manage);
      setTacticalInk(inks[0]);
      setNavigationInk(inks[1]);
      if (port) showJobs(port, selectedJob);
      requestAnimationFrame(() => {
        const panel = frame.parentElement?.querySelector<HTMLElement>('.am-board .tb-body, .am-board .mg-body');
        if (panel) panel.scrollTop = scroll;
        const dialog = document.querySelector('dialog.jb-board');
        if (dialog) dialog.scrollTop = offset;
      });
      wake();
    });
    holdViews();
  }
  // Her own frame answers for the boards that are Aurora's.
  let frameMark: ((id: string) => void) | undefined;
  let frameBoard: ((asked: AdmiralSheet, toggle: boolean) => void) | undefined;
  function changeSheet(next?: AdmiralSheet) {
    if (next && frameBoard && next !== 'course' && next !== 'view') return frameBoard(next, false);
    setTray(undefined);
    if (next) letGo();
    if (next && sheet() !== next) rememberPanel();
    setSwapped(!!deckBoard() || (open() && sheet() === 'course'));
    setOpen(false);
    setPanel(false);
    if (next) {
      setDynamics(false);
      if (showOrders()) dismissOrders();
    }
    setSheet(next);
    wake();
  }
  // Bring the next task back after a briefing or arrival on a wide display.
  function startHere() {
    if (hasDock() && mission()?.kind !== 'courier' && window.matchMedia('(min-width:951px) and (min-height:601px)').matches) changeSheet('operations');
  }
  // The tap on the chart that puts a menu away does nothing else: View, and on her own frame the fan and the
  // places to fly to. The pick under it would move the camera. Keys have no pointer to forgive.
  let dismissing = false;
  function shieldChart(event: MouseEvent) {
    if (dismissing && event.detail) event.stopPropagation();
    dismissing = false;
  }
  function toggleTray(next: AdmiralTray) {
    if (tray() === next) return setTray(undefined);
    if (next === 'ship' && helmOpen()) helmBurn();
    setTray(next);
    wake();
  }
  function clearInstruments() {
    changeSheet();
    letGo();
    if (helmOpen()) closeHelm();
    if (showOrders()) dismissOrders();
  }
  function toggleTacticalView() {
    clearInstruments();
    const back = tactical() && tacticalInk();
    const fit = scale()?.admiral?.fits.find(item => item.name === (back ? 'Ship' : 'Fleet'));
    if (fit) frameView(fit);
    setTacticalInk(undefined);
    setNavigationInk(undefined);
    orient(back ? 'angled' : 'top');
  }
  function takeStation(station: AdmiralStation) {
    rememberPanel();
    clearInstruments();
    if (station === 'Economy') return openManage();
    if (station === 'Helm') {
      openHelm();
      // Give a first-time pilot an orbital view. Respect every subsequent choice.
      if (!helmAim() && !pastViews().length && scale()?.admiral?.current.name === 'Ship') helmChart();
      return;
    }
    // Reading the watch must never assemble one, pause the voyage or launch a wing.
    changeSheet(station === 'CAC' ? 'air' : 'fire');
  }
  function commandWatch() {
    const station = sheet() === 'air' ? 'CAC' : 'Tactical';
    changeSheet();
    openCrew(station);
  }
  const clockOwner = () => preview() ? 'Preview' : encounter.remote() ? 'Remote'
    : encounter.hud()?.practice ? 'Practice' : encounter.patrol() ? 'Fleet' : 'Flight';
  const expandedCourse = () => (hasDock() ? sheet() === 'course' : detailsOpen());
  const [menuOpen, setMenuOpen] = createSignal(false);
  const [rendezvous, setRendezvous] = createSignal(false);
  const [layers, setLayers] = createStore(initialLayers());
  const cinematic = () => mode() === 'cinematic' && !fallback();
  const closeMode = () => (cinematic() ? 'cinematic' : tactical() ? 'tactical' : 'ship');
  const [open, setOpen] = createSignal(false);
  const [fallback, setFallback] = createSignal(false);
  // The first picture of her ship is on the screen, or there will be none.
  const [seen, setSeen] = createSignal(false);
  const s = () => snapshot()!;
  const [preview, setPreview] = createSignal(false);
  const canLaunch = () => !preview() && !departure() && atBerth(s().phase);
  const dockAt = (port: Port) => assignedDock(port, s().docks, s().merchantFleet);
  const inYard = () => !!s().berth && enclosed(dockAt(s().berth!));
  const canFly = () =>
    (canLaunch() || (!!props.admiral && !!s().freeFlight && !s().state.impact && !preview() && !departure())) &&
    !inYard();
  const [hiddenJob, setHiddenJob] = createSignal('');
  const courseMark = createMemo(() => {
    const status = snapshot();
    if (!status || (!status.course && !status.planning)) return;
    const stop = status.plot?.to || status.call || status.onward?.to || status.course?.passage?.to;
    const label = stop && (shipOf(stop)?.name ?? stationOf(stop)?.name);
    const world = status.course?.target ?? status.target;
    if (!stop && !name(world)) return;
    return { stop, name: label || status.plot?.name || name(world), world };
  });
  const destinationPort = () => {
    const target = s().destination?.port;
    if (target && (!s().berth || facilityKey(target) !== facilityKey(s().berth!))) return target;
  };
  const loads = createMemo(
    () => ({
      ...activeLoads(
        flights(),
        snapshot()?.preview ? 0 : (snapshot()?.burn ?? 0),
        exercise() && exercise()!.time < drillDuration ? exercise()!.weapon : undefined,
      ),
      // The locks also work while a fighter on the apron is struck below.
      ...(traffic().shuttles.some((f) => !!f.job) || flights().eagles.wing?.spots.some((spot) => spot.craft)
        ? { petrels: true }
        : {}),
    }),
    {
      equals: (a, b) => a.burn === b.burn && a.weapon === b.weapon && a.eagles === b.eagles && a.petrels === b.petrels,
    },
  );
  function shuttleHold() {
    if (preview()) return 'Exit course preview to fly.';
    if (!canLaunch()) return her() + ' must be at berth.';
    if (inYard()) return 'Move to a transfer arm to launch.';
    if (!secured(flights(), 'petrels')) return 'Recover both shuttles on the flight deck first.';
    return (
      flightHold(plant(), loads(), 'petrels')?.reason ??
      check(distribute(plant(), { ...loads(), petrels: true }), ['cargo'])?.reason
    );
  }
  function commitFreight() {
    setTraffic(session.fleet);
    refresh();
  }
  type Bid = Pick<TradeRoute, 'port' | 'source'>;
  const [exchangeOpen, setExchangeOpen] = createSignal<{ asset?: Asset; bid?: Bid }>();
  function openTrade(asset?: Asset, bid?: Bid) {
    setPanel(false);
    setMineOpen(false);
    setExchangeOpen({ asset, bid });
  }
  // Prospecting, the fabricator bays and the bunkers, as one board.
  const [industryOpen, setIndustryOpen] = createSignal<{ tab?: IndustryTab; field?: number }>();
  function openIndustry(tab?: IndustryTab, field?: number) {
    setPanel(false);
    setMineOpen(false);
    setIndustryOpen({ tab, field });
  }
  // Sites, local cargo jobs and stations of the world she circles.
  const [manageOpen, setManageOpen] = createSignal<ManageStart>();
  // The same board docked beside the chart: where it opens, and what it has
  // in hand for the chart to draw.
  const [manageStart, setManageStart] = createSignal<ManageStart>({});
  const [managePick, setManagePick] = createSignal<ManagePick>();
  // The books on the chart without the board: a switch among the overlays.
  const [economyPinned, setEconomyPinned] = createSignal(false);
  const economyInk = () => hasDock() && (deckBoard() === 'economy' || economyPinned());
  // The chart shows the stations of the world she circles.
  const economyCharted = () =>
    !!snapshot()?.here && navigating() && !routeLens() && localHost(s(), host()) === s().here;
  function chartEconomy() {
    if (!s().here || economyCharted()) return;
    setHost('');
    setNavigationInk(undefined);
    const orbit = scale()?.admiral?.fits.find((fit) => fit.name === 'Orbit');
    if (orbit) frameView(orbit);
    else showOrbits();
  }
  function openManage(start: ManageStart = {}) {
    setPanel(false);
    setMineOpen(false);
    if (hasDock()) {
      setManageStart(start);
      changeSheet('economy');
      // The board offers a station fit explicitly. A visit never moves the camera.
      return;
    }
    setSheet(undefined);
    setManageOpen(start);
    wake();
  }
  function toggleBoard(next: AdmiralBoard) {
    if (frameBoard) return frameBoard(next, true);
    if (deckBoard() === next) return changeSheet();
    if (next === 'economy') return openManage();
    if (next === 'contracts') return openContracts();
    if (next === 'story') return openStory();
    changeSheet(next);
  }
  // The bounties, opened at the world asked for.
  function openContracts(world?: string) {
    setHuntFocus(world);
    changeSheet('contracts');
    // What a ship of the fleet settled while the board was down is said now.
    if (huntDebrief) {
      sayHunt(huntDebrief);
      huntDebrief = '';
    }
    threatsDue = 0;
    refresh(false);
  }
  // An order on a contract. The boards are read again at once, whatever the clock does.
  function huntOrder(run: () => boolean) {
    settle();
    const ok = run();
    setTraffic(session.fleet);
    threatsDue = 0;
    refresh();
    return ok;
  }
  const huntCard = (world: string) => hunts()?.cards.find((card) => card.world === world);
  function signHunt(card: HuntCard) {
    if (!huntOrder(() => session.signHunt(card.report))) return;
    sayHunt(
      'Signed with ' +
        FACTIONS[card.report.reporter.faction].name +
        '. ' +
        cr(card.bounty) +
        ' when the last crew at ' +
        card.name +
        ' is brought in.',
    );
  }
  function dropHunt(world: string) {
    if (huntOrder(() => session.dropHunt(world))) sayHunt('Contract given up. Nothing is owed.');
  }
  function sweepHunt(world: string) {
    const card = huntCard(world);
    if (!huntOrder(() => session.sweep(world, card?.report.cutters.length ?? 0))) return;
    sayHunt('Sweep begun. It keeps the voyage clock: her craft can mine and haul while it runs.');
    // A held clock would never bring the fix.
    if (session.ship.clock.paused && !encounter.sharedClock()) toggleOrbit();
  }
  // A sweep that gets its fix holds a running clock, so a fast one does not
  // run on for days past it: the next move is hers. Fixes found already made
  // when the deck opens are old news.
  let sweepsSeen: Set<string> | undefined;
  function watchSweeps() {
    const now = session.ship.clock.elapsed;
    const fixed = session.fleet.hunts.open.filter((hunt) => hunt.sweep && hunt.sweep.until <= now);
    const fresh = fixed.filter((hunt) => !sweepsSeen?.has(hunt.world + '@' + hunt.sweep!.until));
    const first = !sweepsSeen;
    sweepsSeen = new Set(fixed.map((hunt) => hunt.world + '@' + hunt.sweep!.until));
    if (first || !fresh.length) return;
    const held = !session.ship.clock.paused && !encounter.sharedClock();
    if (held) toggleOrbit();
    threatsDue = 0;
    sayHunt('Sweep complete at ' + fresh[0].place + '.' + (held ? ' The clock is held.' : ''));
    const up = sheet();
    if (!spaceMap() && (!up || up === 'threats' || up === 'economy')) openContracts(fresh[0].world);
  }
  // Why Aurora's course cannot be laid from a contract.
  const courseHold = (next = false) =>
    observer()
      ? 'Return to ' + her() + ' to lay her course.'
      : preview()
        ? 'Leave the course preview first.'
        : s().state.impact
          ? her() + ' is lost.'
          : !next && !(parked() || docked() || planning() || free())
            ? her() + ' is under way. Plan her next leg from Operations.'
            : undefined;
  function huntCourse(world: string) {
    if (courseHold()) return;
    setFocused(false);
    settle();
    plan(world);
    changeSheet('course');
    if (navigating()) {
      setRendezvous(true);
      if (!hasDock()) fitCourse();
    }
  }
  function huntShow(world: string) {
    const group = threats()?.groups.find((item) => item.world === world && item.force === 'pirate');
    if (group) showThreat(group);
    else systemWatch();
  }
  function huntIntercepts(world: string) {
    const target = huntCard(world)?.crews.find((crew) => !crew.by)?.id;
    showMap('threats', target ? { world, target } : undefined);
  }
  // A raider a ship of the fleet brought in. A contract there counts her.
  function broughtIn(world: string, target: string, by: string) {
    if (!target.startsWith('raider/')) return;
    const before = session.fleet.hunts.done;
    const card = huntCard(world);
    if (!huntOrder(() => session.subdueRaiders(world, [target], by))) return;
    if (session.fleet.hunts.done > before && card)
      huntDebrief = 'Bounty paid: ' + cr(card.bounty) + '. ' + by + ' brought in the last crew at ' + card.name + '.';
  }
  // The fight a hunt ends in. A contract whose crews are fixed where Aurora
  // lies is settled by her own battle there: won, the crews are brought in
  // and the bounty is paid. Otherwise they go to ground and are found again.
  let huntGame: VesselBattle | undefined;
  let huntFight: { world?: string; result: string } = { result: '' };
  let huntDebrief = '';
  function settleHuntFight(game: VesselBattle) {
    if (game !== huntGame) {
      // A battle found already decided was settled before this deck opened.
      huntGame = game;
      huntFight = { result: game.result };
    }
    if (game.fighting && !game.result) {
      if (huntFight.world === undefined) {
        const card = hunts()?.cards.find((item) => item.stage === 'fixed' && item.world === huntWorld(game.cast));
        huntFight.world = card?.world ?? '';
        // The contacts are the crews of the contract, by name.
        const names = card?.crews.filter((crew) => !crew.by).map((crew) => crew.name) ?? [];
        const foes = game.hostiles.filter((unit) => unit.kind === 'Ship');
        foes.forEach((unit, i) => {
          if (names[i]) unit.name = names[i];
        });
      }
      huntFight.result = '';
      return;
    }
    if (!game.result) {
      huntFight = { result: '' };
      return;
    }
    if (huntFight.result === game.result) return;
    const world = huntFight.world;
    huntFight = { result: game.result };
    const card = world ? huntCard(world) : undefined;
    if (!world || !card) return;
    if (game.result === 'Sector clear') {
      if (huntOrder(() => session.subdueRaiders(world, 'all', 'Aurora')))
        huntDebrief =
          'Bounty paid: ' + cr(card.bounty) + ' from ' + FACTIONS[card.hunt?.issuer ?? 'independents'].name + '. ' +
          (card.report.haven ?? card.name) + ' lies empty.';
    } else if (huntOrder(() => session.loseFix(world)))
      huntDebrief = 'The crews at ' + card.name + ' broke off and went to ground. Sweep for them again.';
  }
  function showThreat(group: ThreatGroup) {
    if (group.engaged) return toggleBattle();
    if (!group.world) return;
    letGo();
    // The chart is drawn round a hull. One of the formation's own gives it
    // a place to stand at her world. Raiders show only on the system chart
    // until a ship of the fleet is there to see them.
    const ships = orbitalFleet(group.world, s());
    const status = observer()?.status ?? s();
    const ring = status.orbitFor(group.world);
    const there = norm(subtract(status.state.position, ring.position)) <= 2 * ring.radius;
    if (!there && !ships.length) return systemWatch();
    if (!there) followFleet(ships.find((ship) => ship.hull !== 'vigil') ?? ships[0]);
    setHost(group.world);
    setNavigationInk(true);
    setTacticalInk(true);
    const orbit = scale()?.admiral?.fits.find((fit) => fit.name === 'Orbit');
    if (orbit) frameView(orbit);
    else showOrbits();
  }
  function systemWatch() {
    letGo();
    // The picture is Aurora's own: ranges and reach are read from her.
    if (followingShip()) flagship(false);
    setNavigationInk(true);
    const sol = scale()?.admiral?.fits.find((fit) => fit.name === 'Sol');
    if (sol) frameView(sol);
    else camera('solar');
  }
  // What the chart inks for the books: her holdings, and the cargo runs out.
  const economyPicture = (): EconomyInk | undefined => {
    if (!economyInk()) return;
    const now = Date.now();
    const pick = deckBoard() === 'economy' ? managePick() : undefined;
    return {
      holdings: traffic().exchange.holdings,
      hauls: traffic().haulage.runs.map((run) => {
        const fix = haulFix(run, now);
        return {
          world: worldOf(run.id),
          from: run.terms.from,
          to: run.terms.to,
          at: fix.at,
          loaded: fix.phase === 'Carrying',
        };
      }),
      station: pick?.station,
      route: pick?.route,
    };
  };
  const localWork = () => s().industry.local.runs.length + traffic().haulage.runs.length;
  function industryOrder(run: () => boolean) {
    settle();
    if (!run()) return false;
    commitFreight();
    return true;
  }
  // Craft launch through the freight locks, and the bays need their circuit.
  function launchCraft(order: LaunchOrder) {
    if (check(grid(), ['cargo'])) return false;
    return industryOrder(() => session.prospect(order));
  }
  function collect(order: GatherOrder) {
    if (check(grid(), ['cargo'])) return false;
    return industryOrder(() => session.collect(order));
  }
  // Orders that go through the account. The shift is settled first, so that
  // a price or a posting is never older than the one on the board.
  function estateOrder(run: (now: number) => boolean) {
    const now = Date.now();
    session.syncMarkets(now);
    const ok = industryOrder(() => run(now));
    if (ok) store.write(session, atMs);
    else setTraffic(session.fleet);
    return ok;
  }
  function sendCargo(order: HaulOrder) {
    if (shuttleHold() && order.crew.some((id) => id.startsWith('petrel/'))) return false;
    return estateOrder((now) => session.sendCargo(order, now));
  }
  function orderJob(id: RecipeId, times?: number) {
    if (check(grid(), ['fab'])) return false;
    return industryOrder(() => session.fabricate(id, times));
  }
  // Her own rigs' ore in the hold that no shuttle has booked.
  const ownOre = createMemo(() =>
    inventory(traffic())
      .filter((lot) => lot.own && holdOre[lot.source] && lot.available > 0)
      .map((lot) => ({ source: lot.source, pods: lot.available })),
  );
  // What the Admiral's economy board needs of her bays.
  const works = () => ({
    wing: plant().wing,
    hold: ownOre(),
    bayHold: check(grid(), ['fab'])?.reason,
    order: orderJob,
    bunker: (source: TradeRoute['source'], pods: number) => industryOrder(() => session.bunker(source, pods)),
  });
  function tradeAction(action: (fleet: Fleet) => Fleet) {
    settle();
    session.syncMarkets(Date.now());
    const before = session.fleet;
    session.fleet = action(before);
    commitFreight();
    return session.fleet !== before;
  }
  function install(request: Purchase) {
    return tradeAction((fleet) => purchase(fleet, session.mining, session.ship.clock.elapsed, request));
  }
  function sign(offer: Contract, accept: boolean) {
    return tradeAction((fleet) => signContract(fleet, offer, accept));
  }
  function sendShuttle(order: Request | TradeRoute, id = selected()) {
    if (shuttleHold()) return false;
    settle();
    if (!session.dispatchFreight(order, id)) return false;
    const job = session.fleet.shuttles[id].job;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches && job) job.paused = true;
    if (outpost()) {
      setPiloting(true);
      if ('mode' in order || order.kind === 'fly') setHoldView(false);
    }
    commitFreight();
    return true;
  }
  function shuttlePlayback(action: 'toggle' | 'finish' | 'clearance' | 'recall' | 'stop') {
    const id = selected(),
      f = session.fleet.shuttles[id];
    if (!f.job || shuttleHold()) return;
    settle();
    const job = { ...f.job };
    let route = f.route,
      recall = f.recall;
    if (action === 'stop' || action === 'recall') {
      route = undefined;
      recall = action === 'recall';
    } else if (action === 'clearance') job.manual = !job.manual;
    else if (action === 'toggle') job.paused = !job.paused;
    else {
      job.paused = false;
      job.manual = false;
    }
    session.fleet = replaceShuttle(session.fleet, id, { ...f, route, recall, job });
    if (action === 'finish') {
      session.advanceShuttle(durationOf(job.order), id);
      const next = session.fleet.shuttles[id].job;
      if (next && f.job.paused) next.paused = true;
    }
    commitFreight();
  }
  const shuttle = (): ShuttleControls => ({
    jobs: showSiteJobs,
    cargo: props.admiral
      ? () => {
          if (outpost()) visit();
          openManage({ tab: 'Cargo jobs' });
        }
      : undefined,
    mission: mission() ? jobLabel() : undefined,
    fleet: traffic(),
    id: selected(),
    state: traffic().shuttles[selected()],
    mining: session.mining,
    piloting: piloting(),
    secured: secured(flights(), 'petrels'),
    holdView: holdView(),
    rate: encounter.sharedClock()
      ? encounter.speed()
      : traffic().shuttles[selected()].job?.order.kind === 'fly'
        ? cargoRate(selected())
        : rates()[selected()],
    hold: shuttleHold(),
    order: sendShuttle,
    exchange: openTrade,
    playback: shuttlePlayback,
    speed: (n) => {
      if (encounter.sharedClock()) return setSortieSpeed(n);
      if (traffic().shuttles[selected()].job?.order.kind === 'fly')
        setCargoSpeeds({ ...cargoSpeeds(), [selected()]: n });
      else setRates(rates().map((old, i) => (i === selected() ? n : old)));
      wake();
    },
    select: (id) => {
      selectPetrel(id);
      wake();
    },
    show: (value) => {
      setPiloting(value);
      setHoldView(false);
      wake();
    },
    inspect: (hold) => {
      if (outpost()) {
        setHoldView(hold);
        wake();
      } else watchShuttle(hold);
    },
  });
  const grid = createMemo(() => distribute(plant(), loads()));
  // What the fighter lifts and the shuttle locks would get if the wing came
  // home now. The Admiral deck recovers on whichever of them has power.
  const recoveryPower = createMemo(
    () => {
      const rows = distribute(plant(), { ...loads(), eagles: true, petrels: true }).rows;
      return { lifts: rows.eagles.online, locks: rows.petrels.online };
    },
    { equals: (a, b) => a.lifts === b.lifts && a.locks === b.locks },
  );
  // The fighters she has for the wing she carries, spares and all, and how
  // many of them stand in the bays. New ones take their stands between fights.
  const strength = createMemo(() => snapshot()?.industry.wings[plant().wing] ?? wingStands[plant().wing]);
  const manned = () => Math.min(strength(), wingStands[plant().wing]);
  const muster = createMemo(() => strength() + (encounter.hud()?.fighting ? ' in action' : ' aboard'));
  createEffect(muster, () => encounter.provision());
  // The hangar draws her wing by stand. There is no deck to ask before the
  // first launch or fight, nor for a preview, so every flight takes the list along.
  const stands = createMemo(() => mannedStands(plant().wing, manned()), {
    equals: (a, b) => a.length === b.length && a.every((has, i) => has === b[i]),
  });
  const onStands = (fleet: ReturnType<typeof initialFlights>) => ({ ...fleet, stands: stands() });
  // Each squadron as Flight ops lists it, before and after the first launch.
  const squadronRoll = () => flights().eagles.wing?.squadrons ?? musterRoll(plant().wing, strength());
  type SquadronRow = ReturnType<typeof squadronRoll>[number];
  const squadronOrder = (sq: SquadronRow) =>
    (sq.out > sq.returning ? 'Recall ' : sq.out ? 'Recovering ' : 'Launch ') + sq.name;
  const squadronNote = (sq: SquadronRow) =>
    sq.out ? sq.out + ' out' : sq.ready ? sq.ready + ' ready' : sq.lost === sq.total ? 'Lost' : 'Refuel required';
  function showSystems(id: SystemId = 'r1', notice?: string) {
    setPanel(false);
    setMineOpen(false);
    setSystemsOpen({ id, notice });
  }
  function blocked(hold?: Hold) {
    if (!hold) return false;
    if (watching() || exercise()) exitWatch();
    showSystems(hold.id, hold.reason);
    return true;
  }
  function updatePlant(next: Grid, persist = true) {
    session.systems = next;
    setPlant(next);
    if (persist) store.write(session, atMs);
    wake();
  }
  // The grid's power picture for a state the signals may not have caught up
  // with: a hit and the next equipment step can fall inside one frame.
  function powerOf(state: Grid) {
    return state === plant() ? grid() : distribute(state, loads());
  }
  function advanceEquipment(seconds: number) {
    const old = session.systems;
    const next = advanceShip(old, powerOf(old), seconds, shieldRate(session.fleet.exchange.upgrades.shield));
    if (next !== old)
      updatePlant(
        next,
        old.charging !== next.charging ||
          old.log !== next.log ||
          old.casualties.length !== next.casualties.length ||
          Math.floor(old.shield / 10) !== Math.floor(next.shield / 10) ||
          Math.floor(old.oxygen / 10) !== Math.floor(next.oxygen / 10),
      );
  }
  function preflight(burn: number) {
    const hold = departureHold(plant(), burn);
    if (hold) return hold;
    const recover = { eagles: !secured(flights(), 'eagles'), petrels: !secured(flights(), 'petrels') };
    if (recover.eagles || recover.petrels) return flightHold(plant(), recover, recover.eagles ? 'eagles' : 'petrels');
  }
  const planning = () => s().planning && !preview();
  const docked = () => !s().planning && s().phase === 'arrived';
  const free = () => !s().planning && !!s().freeFlight;
  const flightPath = createMemo(() => {
    const status = snapshot();
    if (!status?.freeFlight || status.planning) return;
    const field = localField(status, session.ship.gravity);
    return { ...field.reading, orbit: orbitTrack(field) };
  });
  const parked = () => !s().planning && s().phase === 'parked';
  const tactical = () => mode() === 'tactical' && !fallback();
  const navigating = () => mode() === 'navigation' && !fallback();
  const following = () => navigating() && !!scale()?.following;
  // The course lens charts a transfer between worlds, from one dock to the
  // next. A passage never leaves her world: the orbital chart is its chart.
  const transfer = () => {
    const course = snapshot()?.course;
    return !!course && !course.passage;
  };
  const canFrameRoute = () =>
    !!hasDock() && transfer() && !!(snapshot()?.destination || snapshot()?.course?.approach) && !docked() && !observer() && !escort() &&
    !departure() && !encounter.sharedClock() && !encounter.remote();
  // Admiral opens close up without navigation tracks, and her open space
  // plots no worlds. Under way she still shows the port she is bound for.
  const boundForPort = () => !!props.admiral && !planning() && !!snapshot()?.destination;
  const routeLens = () => navigating() && transfer() && !!vesselTarget();
  const inspecting = () => navigating() && !routeLens() && rendezvous() && !!snapshot()?.planning;
  const radial = createMemo(() => snapshot()?.destination?.radial ?? 0);
  const rangeLabel = (km: number) => encounter.units() === 'auto' ? formatDistance(km / AU_KM) : admiralRange(km, encounter.units());
  const targetRange = () => rangeLabel(s().destination?.range ?? s().meeting?.range ?? s().range);
  const solar = () => mode() === 'solar' && !fallback();
  const [surface, setSurface] = createSignal(false);
  const [host, pinHost] = createSignal('');
  // The world Aurora lay at when the chart was pinned: `publish` lets the pin go once she has left it behind.
  let pinnedAt = '';
  // The place the charts are looked from. Without one they are about her ship.
  const [look, takeLook] = createSignal<Look>();
  const lookingAway = () => (look()?.from ?? OWN_SHIP) !== OWN_SHIP;
  function setHost(id: string) {
    takeLook(undefined);
    pinnedAt = id ? (snapshot()?.reference ?? '') : '';
    pinHost(id);
  }
  // The views the captain jumped away from, for the way back. A battle has a
  // camera of its own, and the threat map returns to the view it was opened on.
  type PastView = ViewMark & {
    range: string;
    /** What the chart is centred on, by name. */
    about?: string;
    host: string;
    looked?: Look;
    follow?: Capital;
    escort?: string;
    unit?: number;
    tacticalInk?: boolean;
    navigationInk?: boolean;
    recall: () => void;
  };
  const [pastViews, setPastViews] = createSignal<PastView[]>([]);
  const viewNow = () => {
    const ruler = scale()?.admiral;
    const status = snapshot();
    if (!ruler || !status || !hasDock() || spaceMap() || surface()) return;
    const follow = followingShip();
    const focus = !follow && encounter.enabled() && !encounter.hud().focus.flagship ? encounter.hud().focus : undefined;
    const route = routeLens() ? vesselTarget() : undefined;
    const world = localHost(status, host());
    const center = localGrid()?.center;
    return {
      name: smartBand(ruler, !!route),
      range: ruler.current.range,
      place: ruler.place,
      world,
      about: center?.name ?? (lookingAway() ? lookName(look()!.from, her()) : status.bodies.find((p) => p.body.id === world)?.body.name),
      ship: (follow && fleetKey(follow)) ?? escort() ?? focus?.name,
      unit: focus?.id,
      route,
      center: center?.key,
      look: look() && look()!.from + ' to ' + (look()!.to ?? ''),
      perspective: perspective(),
    };
  };
  // One jump can call several of the functions that change the view. The first
  // of them still has the view she is leaving, so the others are not kept.
  let viewsHeld = false;
  function holdViews() {
    viewsHeld = true;
    queueMicrotask(() => (viewsHeld = false));
  }
  function keepView(): PastView | undefined {
    const now = viewNow();
    const recall = now && view?.keepView();
    return recall && { ...now, host: host(), looked: look(), follow: followingShip(), escort: escort(), tacticalInk: tacticalSetting(), navigationInk: navigationSetting(), recall };
  }
  function leaving() {
    if (viewsHeld || beforeMap) return;
    const left = keepView();
    if (!left) return;
    holdViews();
    const past = pastViews();
    const overlays = [tacticalSetting(), navigationSetting()];
    setPastViews(leaveView(past, left));
    // Keep a chart visited after a job above that job in the same Back trail.
    if (panels.last()) panels.keep(left.follow?.name ?? left.name, () => {
      setPastViews(past);
      returnTo(left);
      setTacticalInk(overlays[0]);
      setNavigationInk(overlays[1]);
      canvas.focus({ preventScroll: true });
    });
  }
  function forgetViews() {
    panels.clear();
    setPastViews([]);
  }
  const previousView = createMemo(() => {
    const now = viewNow();
    const past = pastViews();
    if (!now || !past.length) return;
    // A view about wherever Aurora lies moves on with her.
    const marks = past.map((left) => ({ ...left, world: localHost(snapshot()!, left.host) }));
    return past[lastView(marks, now)];
  });
  const backLabel = () => {
    if (panels.last()) return 'Back to ' + panels.last();
    const left = previousView();
    const now = viewNow();
    if (!left || !now) return;
    // Say whose view it is when that is what changes.
    const whose =
      left.ship !== now.ship
        ? (left.follow?.name ?? left.ship ?? her())
        : left.name === now.name && left.about !== now.about && left.about;
    return ['Back to ' + (whose || left.name), whose && left.name, left.range].filter(Boolean).join(' · ');
  };
  function goBack() {
    if (panels.back()) return;
    const left = previousView();
    if (!left) return;
    setPastViews((past) => past.slice(0, past.indexOf(left)));
    returnTo(left);
    canvas.focus({ preventScroll: true });
  }
  // Only the view goes back. The clock, the orders and the plotted course stay.
  function returnTo(left: PastView) {
    holdViews();
    letGo();
    setPanel(false);
    setSurface(false);
    setRendezvous(false);
    const follow = left.follow && fleetObserver(s(), left.follow) ? left.follow : undefined;
    const { live } = flights().eagles;
    const { live: boats } = flights().petrels;
    const out = [...(live?.members ?? []), ...(boats?.members ?? [])].some((unit) => unit.name === left.escort);
    setFollowingShip(follow);
    setEscort(!follow && out ? left.escort : undefined);
    if (!follow && encounter.enabled()) {
      const unit = (left.unit && encounter.game()!.get(left.unit)?.hp ? left.unit : encounter.game()!.flag.id);
      if (unit !== encounter.hud().focus.id) encounter.focus(unit, false, 'follow');
    }
    setHost(left.host);
    takeLook(left.looked);
    setTacticalInk(left.tacticalInk);
    setNavigationInk(left.navigationInk);
    if (left.route && canFrameRoute()) {
      if (!navigating()) camera('navigation');
      focusRoute(left.route as CourseTarget);
    } else {
      setVesselTarget(undefined);
      left.recall();
    }
    wake();
  }
  // Field controls share the existing camera and clock. Leave the course
  // and its destination alone while inspecting an orbit.
  function interceptAt(ship: Capital) {
    const key = fleetKey(ship);
    const matches = s().patrols.filter((p) => p.order.target === key || fleetKey(p.ship) === key);
    const assigned = matches.find((p) => p.station) ?? matches[0];
    if (assigned) return { order: assigned.order, assigned: true, ready: !!assigned.station, patrol: assigned };
    if (authorityFor(ship) === 'hostile')
      return { order: { world: ship.id, target: key }, assigned: false };
  }
  const pickedIntercept = createMemo(() => {
    const contact = picked();
    return contact && interceptAt(contact.ship);
  });
  const canMap = (fromOrbit = false) =>
    hasDock() && !!scale()?.admiral && (!observer() || fromOrbit) && !escort() && !preview() && !focused() &&
    !surface() && !cinematic() && !showOrders() && !inside() && !departure();
  function layerFor(status: DeckStatus) {
    const map = spaceMap();
    if (!map || !canMap()) return;
    return operationsLayer(status, map.mode, map[map.mode], map.contact, map.choosing && map.tab === 'threats');
  }
  const spaceLayer = createMemo(() => layerFor(s()));
  // Fast forward only a held, settled orbit. Keep the saved clock held at
  // its original rate, including if this page goes away during the run.
  const [patrolRun, setPatrolRun] = createSignal<{
    order: Patrol['order'];
    start: number;
    startedAt: number;
    end: number;
    rate: number;
    draft?: { target: string; drive: number; longCoast: boolean; passage: string };
  }>();
  const canRunPatrol = () =>
    s().paused && atBerth(s().phase) && !s().state.impact && !session.nav.forecasting && !encounter.sharedClock();
  function endPatrolRun() {
    const run = patrolRun();
    if (!run) return;
    setPatrolRun(undefined);
    // Departure solutions were for a different date. Replot the same
    // destination at the new hour, also if the player stopped mid-run.
    const d = run.draft;
    if (d && !session.nav.planning && session.ship.clock.paused && atBerth(session.ship.phase)) {
      if (d.passage) session.nav.plot(d.passage, d.drive);
      else session.nav.plan(d.target, d.drive, d.longCoast);
    }
    refresh();
  }
  function runPatrol(patrol: Patrol) {
    if (patrolRun()) return endPatrolRun();
    if (!canRunPatrol() || patrol.remaining <= 0) return;
    setSpaceMap((map) => map && { ...map, threats: patrol.order.world, contact: patrol.order.target });
    const nav = session.nav;
    const draft = nav.planning
      ? { target: nav.target, drive: nav.drive, longCoast: nav.longCoast, passage: nav.passage }
      : undefined;
    if (draft) nav.discard();
    const order = patrol.order;
    setPatrolRun({
      order, draft,
      start: session.ship.clock.elapsed,
      startedAt: performance.now(),
      end: order.returnLeg?.home ?? order.arrive,
      rate: Math.max(1, Math.min(50 * SECONDS_PER_DAY, patrol.remaining / 7)),
    });
    wake();
  }
  let beforeMap: { view?: PastView; opener: Element | null } | undefined;
  function showMap(tab: SpaceTab, order?: Pick<Patrol['order'], 'world' | 'target'>, choosing = false) {
    const ruler = scale()?.admiral;
    if (!canMap(tab === 'threats') || !ruler) return;
    const map = spaceMap();
    // Fabrication works over either chart. Keep the point of interest
    // selected while the order is placed and when changing maps.
    const mode = tab === 'build' && map ? map.mode : tab === 'resources' && s().here ? 'resources' : 'threats';
    const fit = ruler.fits.find((f) => f.name === (mode === 'resources' ? 'Orbit' : 'Sol'));
    if (!fit) return;
    const follow = followingShip();
    const mission = order ?? (follow && interceptAt(follow)?.order);
    if (!map) {
      beforeMap = { view: keepView(), opener: document.activeElement };
      if (follow) setFollowingShip(undefined);
      changeSheet();
      setDynamics(false);
      letGo();
      canvas.focus({ preventScroll: true });
    }
    if (map?.mode !== mode) {
      setHost(mode === 'resources' ? s().here! : '');
      frameView(fit);
    }
    setSpaceMap({
      ...map, mode, tab, choosing,
      ...(mission && { threats: mission.world, contact: mission.target }),
    });
    wake();
  }
  function closeMap(restore = true) {
    endPatrolRun();
    setSpaceMap(undefined);
    const previous = beforeMap;
    beforeMap = undefined;
    if (previous && restore) {
      if (previous.view) returnTo(previous.view);
      const opener = previous.opener;
      if (opener instanceof HTMLElement) queueMicrotask(() => opener.focus({ preventScroll: true }));
    }
    wake();
  }
  function threatReport() {
    if (spaceMap()) closeMap();
    changeSheet('threats');
  }
  function selectPin(id: string) {
    const map = spaceMap();
    if (!map) return;
    setSpaceMap({
      ...map, [map.mode]: id, tab: map.mode, choosing: false,
      ...(map.mode === 'threats' && { contact: undefined }),
    });
    wake();
  }
  function dispatchShip(hull: string[]) {
    const layer = spaceLayer();
    if (layer?.mode !== 'threats' || !layer.contact || !layer.choosing) return false;
    settle();
    const contact = layer.contact.id;
    const ok = dispatchIntercept(session.snapshot(true), layer.current.id, contact, hull);
    if (ok) setSpaceMap((map) => map && { ...map, threats: layer.current.id, contact, choosing: false });
    refresh();
    return ok;
  }
  // An intercept uses the same camera and orders as the local fleet. The
  // threat board stays underneath, including its original return view.
  const readyPatrol = createMemo(() => {
    const patrols = snapshot()?.patrols;
    if (!patrols?.length || !canMap(true)) return;
    return patrols.find((p) => p.station && p.ship.hull === followingShip()?.hull) ?? patrols.find((p) => p.station);
  });
  let beforeIntercept: {
    restoreAngle?: () => void;
    tactical?: boolean;
    navigation?: boolean;
  } | undefined;
  function joinIntercept(patrol: Patrol) {
    if (!canMap(true) || encounter.remote() || patrolRun()) return false;
    settle();
    const mission = interceptCommand(session.snapshot(true), patrol.order);
    if (!mission) {
      refresh(false);
      return false;
    }
    forgetViews();
    beforeIntercept = {
      restoreAngle: view?.saveAngle(),
      tactical: tacticalSetting(),
      navigation: navigationSetting(),
    };
    if (!spaceMap()) showMap('threats', patrol.order);
    else setSpaceMap({ tab: 'threats', mode: 'threats', threats: patrol.order.world, contact: patrol.order.target });
    setBattlePane(undefined);
    setOrdersOpen(false);
    setTacticalInk(true);
    setNavigationInk(false);
    setFollowingShip(undefined);
    setEscort(undefined);
    setHost('');
    encounter.takeCommand(mission, orbitAt(mission.observer.status));
    fitFleet();
    return true;
  }
  function leaveIntercept() {
    const previous = beforeIntercept;
    beforeIntercept = undefined;
    forgetViews();
    encounter.leaveCommand();
    if (!encounter.sharedClock()) carrierClock.release(session);
    setBattlePane(undefined);
    setFocused(false);
    setFreeView(false);
    setTacticalInk(previous?.tactical);
    setNavigationInk(previous?.navigation);
    view?.cancelZoom();
    const sol = scale()?.admiral?.fits.find((f) => f.name === 'Sol');
    if (sol) frameView(sol);
    else camera('solar');
    previous?.restoreAngle?.();
    refresh();
    canvas.focus({ preventScroll: true });
  }
  function recallShip(patrol: Patrol) {
    if (!spaceLayer()) return;
    endPatrolRun();
    settle();
    const book = openFleetBook();
    const now = session.ship.clock.elapsed;
    if (book.intercept(patrol.ship.hull, now) === patrol.order) book.recall(patrol.ship.hull, now);
    refresh();
  }
  const centerLabel = () => {
    if (panning()) return 'Resume following ' + followedContact();
    if (localFleet())
      return tactical() ? (encounter.patrol() ? 'Fit fleet' : 'Fit engagement') : 'Follow selected contact';
    if (routeLens()) return 'Fit course';
    if (tactical()) return 'Tactical overview';
    if (surface()) return 'Fit globe';
    if (gridOrders.detail()) return 'Fit fleet';
    if (localGrid()) return 'Center heaviest body';
    if (lookingAway()) return 'Center ' + lookName(look()!.from, her());
    if (navigating()) return 'Fit station ring';
    return solar() ? 'Fit inner planets' : 'Recenter ship';
  };
  function recenter() {
    if (gridOrders.detail()) return gridOrders.fit();
    if (panning()) return view?.map?.follow();
    if (localFleet()) return tactical() ? tacticalMode() : encounter.refocus();
    if (routeLens()) return focusRoute('Route');
    if (lookingAway() && !localGrid()) return openLook(look()!);
    if (tactical()) {
      setLinear(false);
      setPanel(false);
      view?.tacticalOverview();
    } else {
      view?.slideBack();
      view?.reset();
      if (look()) view?.setPerspective('look');
    }
  }
  // A chart can be looked at from another place than her ship, and turned
  // towards a third. The place in the middle is the one it turns and zooms about.
  const canLook = () =>
    !!props.frame && hasDock() && !!scale()?.admiral && !engaged() && !spaceLayer() && !preview() && !surface() &&
    !inside() && !departure() && !cinematic() && !encounter.hud()?.practice;
  /** The world she is on her way to. */
  const boundFor = () => {
    const course = !s().planning && s().course;
    return course && !course.passage && course.target !== s().reference ? course.target : undefined;
  };
  function openLook(next: Look, above = false) {
    view?.setPerspective(next.to ? 'look' : above ? 'top' : 'angled');
    view?.fitLook('near');
    wake();
  }
  function lookFrom(from: string, to?: string) {
    leaving();
    letGo();
    if (sheet()) changeSheet();
    if (from !== OWN_SHIP && (observer() || escort())) flagship(false);
    if (localGrid()) view?.gridLayer();
    setPanel(false);
    setVesselTarget(undefined);
    setRendezvous(false);
    // The charts draw their orbits by themselves. Asked for, they would come up over the ship as well.
    if (navigationSetting() === false) setNavigationInk(undefined);
    setHost(lookHost(s(), from) ?? '');
    const next = { from, to };
    takeLook(next);
    openLook(next, perspective() === 'top');
  }
  function lookBack() {
    leaving();
    setHost('');
    view?.setPerspective('angled');
    view?.slideBack();
    // The bar and its close key are gone.
    canvas.focus({ preventScroll: true });
    wake();
  }
  // What a picked place is looked at from: where the chart already is, unless that is the place itself.
  const lookTowards = (key: string) => lookFrom(look() && look()!.from !== key ? look()!.from : OWN_SHIP, key);
  const lookOut = (key: string) =>
    lookFrom(key, look()?.to && look()!.to !== key ? look()!.to : lookAhead(key, boundFor()));
  // From above and back. A chart takes the range that suits the view it goes to:
  // both ends of a look from above, and the place looked from on the way back.
  function toggleView() {
    leaving();
    const above = perspective() === 'top';
    const charted = canLook() && (navigating() || solar()) && !routeLens() && !localGrid();
    if (above && view?.watchVoyage()) return;
    if (!charted) return view?.setPerspective(above ? 'angled' : 'top');
    if (above) {
      const next = look() ?? { from: OWN_SHIP, to: lookAhead(OWN_SHIP, boundFor()) };
      takeLook(next);
      return openLook(next);
    }
    // Her own chart from above is the flat one, at the range it already suits.
    const away = lookingAway();
    if (!away) takeLook(undefined);
    view?.setPerspective('top');
    view?.fitLook(away && look()!.to ? 'span' : 'near');
    wake();
  }
  const viewNext = () => viewKey(visitCamera() ? { above: fromAbove(), middle: '' } : {
    above: fromAbove(),
    astray: astray(),
    following: panning() ? followedContact() : undefined,
    coursePart: routeLens() && vesselTarget() !== 'Route',
    middle: (lookingAway() && !localGrid() && lookName(look()!.from, her())) || her(),
  });
  /** The key under the zoom rail of another ship than Aurora. */
  function pressViewKey() {
    const { does } = viewNext(), camera = visitCamera();
    if (camera) return camera.lie(!camera.above());
    if (does === 'top' || does === 'angled') return toggleView();
    leaving();
    if (does === 'follow') view?.map?.follow();
    else if (does === 'course') focusRoute('Route');
    else if (does === 'grid') view?.centerLocal(OWN_SHIP);
    else if (does === 'center') view?.slideBack();
    else view?.watchVoyage();
  }
  const overhead = () => (tactical() && !formation()) || navigating() || solar();
  const chartBattle = () => !observer() && tacticalInk() && encounter.enabled() && overhead() && !surface();
  const consoleClock = () => speedView() || courseView();
  const speedView = () => mode() === 'speed';
  const canShowDynamics = () =>
    !followingShip() &&
    !engaged() &&
    !showOrders() &&
    !consoleClock() &&
    !routeLens() &&
    !focused() &&
    !surface() &&
    !fallback() &&
    !watching() &&
    !exercise() &&
    !strike() &&
    !outpost() &&
    !inside() &&
    !facility();
  const vectors = () => dynamics() && canShowDynamics();
  const toggleDynamics = () => {
    setDynamics(!dynamics());
    wake();
  };
  // The chosen velocity frame belongs to the pilot, independently of map
  // projection, camera centre, track visibility and the Dynamics panel.
  const speedReference = () => referenceFrame(s(), reference());
  // The frame of the arrow on the chart, and of the reading beside it.
  const arrowReference = () => arrowFrame(s(), reference(), localHost(s(), host()));
  const frameName = () => referenceName(s(), speedReference());
  const speed = () => speedReading(motionAt(s(), speedReference()).speed);
  const courseView = () => (mode() === 'course' || (fallback() && !speedView())) && transfer();
  const name = (id: string) => s().bodies.find((item) => item.body.id === id)?.body.name;
  const list = createMemo(() => {
    const status = snapshot();
    return status?.planning && !preview() ? destinations(status.bodies, status.reference, status.options) : undefined;
  });
  const targets = () => list()!.reachable;
  const [mineOpen, setMineOpen] = createSignal(false);
  // Which of the list shows: everything, the stations or the ships of each
  // world alone, or the worlds with ore.
  const [kinds, setKinds] = createSignal<PlaceKind>('All');
  // The ships and stations round that world, ranked like the transfers.
  const fleetList = createMemo(() => {
    const status = snapshot();
    if (!props.unified || !status?.planning || preview() || !status.offers.length) return undefined;
    return passagesInReach(status.offers, status.flights);
  });
  // The ship or station a course is plotted to, and how far off she is now.
  const plotted = () => {
    const plot = s().plot;
    return plot ? s().offers.find((offer) => offer.to === plot.to) : undefined;
  };
  const plotRange = () => {
    const offer = plotted();
    return offer && 'order' in offer
      ? Math.hypot(...offer.target.position.map((x, i) => x - offer.order.start.position[i]))
      : (s().meeting?.range ?? 0);
  };
  // The rows of the list: the world she circles with the flights round it,
  // then every world in reach with the stations and the ships there.
  const worldRows = createMemo((): WorldRow[] => {
    const all = list();
    const status = snapshot();
    if (!all || !status) return [];
    // A game on the flight has its own word for a world: its port town, a claim held there, a delivery due.
    const game = (played(), profile().game);
    const told = (world: string) => game?.place?.(session.extra, world);
    const rows = all.reachable.map(({ body, course }): WorldRow => ({
      id: body.id,
      name: body.name,
      note: told(body.id)?.note ?? beltSite(body.id)?.ore ?? orbitalPort(body.id, course.slot).name,
      mine: !game && !!beltSite(body.id),
      mission: told(body.id)?.wanted ?? mission()?.next?.world === body.id,
      time: figures().span(course.arrival - status.now),
      fuel: percent(course.fuelUsed),
      trip: { seconds: course.arrival - status.now, fuelKg: course.fuelUsed },
      stops: props.unified ? placesAt(body.id, status) : [],
    }));
    const near = fleetList();
    if (!near) return rows;
    const known = new Map(placesAt(status.reference, status).map((place) => [place.to, place]));
    const stop = (offer: PassageOffer, flight: Partial<Stop>): Stop[] => {
      const place = known.get(offer.to);
      return place ? [{ ...place, ...flight }] : [];
    };
    rows.unshift({
      id: status.reference,
      name: name(status.reference) ?? '',
      here: true,
      note: '',
      mine: false,
      mission: false,
      stops: [
        ...near.reachable.flatMap((row) =>
          stop(row.offer, {
            time: figures().span(row.arrival - status.now),
            fuel: percent(row.fuelUsed),
            trip: { seconds: row.arrival - status.now, fuelKg: row.fuelUsed },
            legs: row.legs.length,
          }),
        ),
        ...near.pending.flatMap((offer) => stop(offer, { checking: true })),
        ...near.blocked.flatMap((row) => stop(row.offer, { hold: row.reason })),
      ],
    });
    return rows;
  });
  // What the course in hand is, for the foot of the list.
  const coursePick = (): CoursePick | undefined => {
    if (!props.unified || !planning()) return;
    const { course, plot, call, onward, target } = s();
    const world = name(target) ?? '';
    const flight = course && trip(course);
    const berth = course?.approach ? approachNames[course.approach.kind]
      : course && !course.passage ? orbitalPort(course.target, course.slot).name : '';
    return {
      title: plot ? plot.name : onward ? onward.name + ' · ' + world : world + (berth && ' · ' + berth),
      via: plot
        ? plot.legs.length > 1
          ? plot.legs.length + ' legs round ' + name(s().reference)
          : undefined
        : onward
          ? 'Docks ' + (berth ? 'at ' + berth : 'there') + ' first. The last leg is plotted from the berth.'
          : call
            ? undefined
            : 'The nearest berth. Pick a station or a ship above to end there.',
      time: flight ? figures().span(flight.arrival - flight.start) : undefined,
      arrival: flight ? figures().moment(session.ship.epoch + flight.arrival / SECONDS_PER_DAY) : undefined,
      fuel: flight ? percent(flight.left) : undefined,
      trip: flight ? { seconds: flight.arrival - flight.start, fuelKg: flight.fuelUsed, left: flight.left } : undefined,
      error: course ? undefined : s().error,
      warning: course ? gameWarning() : undefined,
      ready: !!course,
      word: onRun() ? 'Recover Petrel' : 'Execute course',
      review: reviewCourse,
      preview: pause,
      execute,
      refuel:
        !course && canRefuel() && s().error.startsWith('Insufficient fuel')
          ? { word: 'Refuel at ' + (s().local?.port.name ?? name(s().reference)), run: refuel }
          : undefined,
    };
  };
  // Every leg of the flight a course belongs to: a passage plotted or under
  // way has several, and its numbers are those of them all.
  const tripLegs = (course: Course) => {
    const plot = s().plot;
    if (plot?.legs.includes(course)) return plot.legs;
    const flown = course.passage ? s().route.map((leg) => leg.course).filter((c) => c.passage?.to === course.passage!.to) : [];
    return flown.includes(course) ? flown : [course];
  };
  const trip = (course: Course) => {
    const legs = tripLegs(course);
    const last = legs.at(-1)!;
    return {
      legs,
      start: legs[0].samples[0].elapsed,
      departure: legs[0].departure,
      arrival: last.arrival,
      deltaV: legs.reduce((sum, leg) => sum + leg.deltaV, 0),
      fuelUsed: legs[0].startFuel - reserve(last),
      left: reserve(last),
    };
  };
  // Her flight to a ship or a station of the world she circles, while it lasts.
  const underway = () => (!s().planning && s().passage?.state === 'underway' ? s().passage : undefined);
  // The circle she holds about a world, from how she moves: her berth's
  // ring where she has one, and her own orbit in company with a ship.
  const circled = () => {
    const ring = s().orbit;
    if (!ring) return;
    const radius = Math.hypot(...s().state.position.map((x, i) => x - ring.position[i]));
    const speed = Math.hypot(...s().state.velocity.map((v, i) => v - ring.velocity[i]));
    return { host: ring.host, radius, speed, period: (2 * Math.PI * radius) / speed };
  };
  const station = () => {
    const { course, destination, drive, meeting, plot } = s();
    if (course?.approach?.kind === 'match') return 'Pace ' + orbitalPort(course.target, course.slot).name;
    if (course?.approach) return (course.approach.kind === 'orbit' ? 'Orbit' : 'Slingshot') +
      ' · ' + Math.round(course.approach.altitude).toLocaleString('en-US') + ' km';
    // A plotted passage says how she gets there: straight, or round the world.
    if (plot) {
      const how = plot.legs.length > 1 ? plot.legs.length + ' legs round ' + name(s().reference) : plotted()?.note;
      return (how ? how + ' · ' : '') + drive + ' G';
    }
    if (underway() && meeting)
      return rangeLabel(meeting.range) + ' to ' + (s().legIndex < s().route.length - 1 ? 'the turn' : 'her station');
    if (!course || !destination) return targetRange() + ' away';
    if (docked()) return 'Docked · ' + Math.round(course.altitude).toLocaleString('en-US') + ' km altitude';
    const then = s().onward ? ', then ' + s().onward!.name : '';
    return destination.port.name + then + ' · ' + (courseView() ? targetRange() : drive + ' G');
  };
  const phase = () => (preview() && s().course ? phaseAt(s().course!, s().state.elapsed) : s().phase);
  const canRefuel = () => profile().freeFuel && s().phase === 'arrived' && s().liveFuel < tank();

  let request = 0,
    resting = 0,
    last = 0,
    dead = false;
  let forgetDesks: (() => void) | undefined;
  let current: DeckStatus;
  // The phase of the last reading, to know the moment she comes in.
  let lastPhase: DeckStatus['phase'] | undefined;
  let atMs = 0;
  let fleetSave = 0;
  let updated = false;
  const trim = () => Math.hypot(s().motion.yawTorque, s().motion.pitchTorque) > 0.005;
  const flightPhase = () => {
    const course = s().course;
    if (course?.burns && phase() === 'accelerating') {
      const t = s().state.elapsed;
      const index = course.burns.findIndex(b => b.start <= t && t < b.end);
      if (index >= 0) return burnLabel(course, index);
    }
    const now = phase() === 'parked' && profile().game?.berthed?.(played()) ? 'arrived' : phase();
    return now === 'arrived' && !preview() && profile().game?.berth?.(played()) || phases[now];
  };
  const phaseLabel = () => {
    // Outside preview, the draft may be overlaid on a real docked ship.
    const arrival = preview() && s().course?.approach;
    if (arrival && phase() === 'arrived')
      return arrival.kind === 'match' ? 'Orbit matched' : arrival.kind === 'orbit' ? 'In orbit' : 'Flyby entry';
    const local = free() && s().freeFlight?.waypoint;
    if (local) return local.returning ? 'Returning to yard' : s().state.elapsed >= local.end ? 'Holding position' : 'Local transfer';
    if (free()) return s().state.impact ? 'Impact' : s().burn > 0 ? 'Under thrust' : 'Coasting';
    if (s().motion.jets) return phase() === 'accelerating' ? 'Undocking' : 'Docking';
    // She docks at a berth. Off a ship or a named station she holds station.
    const held = phase() === 'arrived' && s().course?.intercept ? s().course!.passage : undefined;
    return held ? (held.to.startsWith('station/') ? 'Standing off' : 'In company') : flightPhase();
  };
  const maneuver = createMemo(() => {
    const status = snapshot();
    const c = status?.course;
    if (!status || !c || planning() || phase() === 'waiting' || phase() === 'arrived') return;
    if (phase() === 'flipping') {
      const turn = turnProfile(flipProgress(c, status.state.elapsed));
      return {
        label: turn.torque === 0 ? 'Free rotation' : turn.torque > 0 ? 'RCS · Turn' : 'RCS · Arrest',
        value: Math.round(flipShot(c).angle * turn.fraction) + '°',
      };
    }
    if (status.motion.jets && status.local)
      return {
        label: phase() === 'accelerating' ? 'RCS · Release' : 'RCS · Dock',
        value: (status.local.speed * 1000).toFixed(1) + ' m/s',
      };
    const spent = burnDeltaV(c, status.state.elapsed);
    const braking = phase() === 'braking';
    return {
      label:
        phase() === 'coasting'
          ? trim()
            ? 'Trim · Δv used'
            : 'Coast · Δv used'
          : status.burn.toFixed(2) + ' G · Δv' + (braking ? ' left' : ''),
      value: (braking ? c.deltaV - spent : spent).toFixed(2) + ' km/s',
    };
  });
  function shotLabel(course: Course) {
    const { local, burn, state } = s();
    if (local && local.range < 10 && phase() !== 'waiting') {
      const gap = Math.round(local.range * 1000).toLocaleString('en-US') + ' m';
      const speed = (local.speed * 1000).toFixed(local.speed < 0.01 ? 1 : 0) + ' m/s';
      return (
        local.port.name +
        ' · ' +
        berthNames[local.dock ?? 'arm-a'] +
        ' · ' +
        (phase() === 'arrived' ? 'Clamped' : gap + ' · ' + speed)
      );
    }
    if (phase() === 'coasting' && trim()) return 'Cold gas · Track trim';
    return burn > 0 ? burn.toFixed(2) + ' G' : nextEvent(course, phase(), state.elapsed, figures().left);
  }
  let shuttleView: Parameters<DeckFrame['watchBerth']>[0];
  let orbitAction: Parameters<DeckFrame['watchAction']>[0];
  let orbitLive: Parameters<DeckFrame['watchAction']>[1];
  let heldView: ReturnType<typeof mode> | undefined;
  let shuttleSave = 0;
  let saveBerth = false;
  let frameShuttle = false;
  function publish() {
    // The deck's grid carries the loads of the moment. Its reading of the
    // fabrication circuit is the one the bays work by.
    session.baysLive = grid().rows.fab.online;
    current = session.snapshot(navy());
    const rides = profile().game;
    if (rides) {
      const { ship } = session;
      const next = rides.tick && !preview()
        ? rides.tick(session.extra, {
            elapsed: ship.clock.elapsed,
            world: ship.reference.id,
            phase: ship.phase,
            station: session.berth ? facilityKey(session.berth) : session.company?.to,
            withShip: (ship.course?.passage ?? session.company)?.to.startsWith('fleet/'),
            transfer: ship.course && !ship.course.passage ? {
              origin: ship.course.origin, target: ship.course.target, drive: ship.course.drive,
              start: ship.course.samples[0].elapsed, arrival: ship.course.arrival, course: ship.course,
            } : undefined,
            leaves: ship.phase === 'waiting' ? ship.course?.departure : undefined,
            fuel: ship.fuel,
            au: Math.hypot(...ship.state.position) / AU_KM,
            jd: ship.epoch + ship.clock.elapsed / 86400,
          })
        : session.extra;
      if (next !== session.extra) {
        session.extra = next;
        christen();
        if (!preview() && (!shuttleView || ship.clock.elapsed >= shuttleView.until || atMs >= shuttleSave)) {
          store.write(session, atMs);
          if (shuttleView) shuttleSave = atMs + 1000;
        }
      }
      setPlayed(session.extra);
    }
    if (carrierClock.active && !preview()) {
      current = { ...current, paused: !encounter.running(), rate: encounter.speed(), effectiveRate: encounter.speed() };
    }
    const following = followingShip();
    if (following && !tracked(current, following)) {
      setFollowingShip(undefined);
      setHost('');
    }
    setSnapshot(current);
    if (props.admiral) readStory(current.story);
    // The story moves on the voyage clock, with nobody giving an order.
    if (current.storyMoved && !preview()) store.write(session, atMs);
    if (current.onward && current.phase === 'arrived') queueMicrotask(flyOnward);
    else if (atBerth(current.phase) && lastPhase && !atBerth(lastPhase)) queueMicrotask(askNext);
    lastPhase = current.phase;
    if (lookingAway() ? !lookPlace(current, look()!.from) : pinLapsed(current, host(), pinnedAt)) setHost('');
    updated = false;
    // The boards are read a few times a second, and at once when she arrives
    // somewhere or the clock stops: a held clock publishes nothing more.
    const ground = session.huntGround;
    const game = fight();
    const moved = ground !== boardsAt.ground || current.paused !== boardsAt.paused || game !== boardsAt.fight;
    if (navy() && (moved || Date.now() >= threatsDue)) {
      boardsAt = { ground, paused: current.paused, fight: game };
      threatsDue = Date.now() + 400;
      const zone = encounters[watchAt(Math.hypot(...current.state.position) / AU_KM).zone];
      const reports = raidReports(current, session.fleet);
      setThreats(
        threatPicture(
          current,
          game
            ? {
                ...zone,
                flag: game.flag,
                units: game.contacts,
                source: (unit) => game.tracks.of(unit)?.source,
                plot: (unit) => {
                  const { position, velocity } = game.tracks.estimate(unit);
                  const range = Math.hypot(...position.map((x, i) => x - game.flag.position[i]));
                  return { position, velocity, clear: game.tracks.stage(unit, range) === 'Solution' };
                },
              }
            : undefined,
          reports,
        ),
      );
      const picture = huntPicture(reports, session.fleet.hunts, session.huntGround, session.ship.clock.elapsed);
      setHunts(picture);
    }
  }
  function wake() {
    clearTimeout(resting);
    resting = 0;
    if (!request && !dead) request = requestAnimationFrame(tick);
  }
  // Only work about the pier moves. On a phone that is worth every second
  // frame, and four a second under a page that hides it. A touch ends the rest.
  const easy = () => !!props.hull && handheld();
  let coverDue = 0,
    hidden = false;
  function rest(time: number) {
    if (dead || request || resting) return;
    if (time >= coverDue) {
      coverDue = time + 500;
      hidden = covered(canvas);
    }
    resting = window.setTimeout(wake, hidden ? 250 : 20);
  }
  function board(target?: InteriorFocus) {
    // The decks that can be walked are Aurora's. Another ship has a plan to read.
    if (target && profile().ship.hull) return tell('Her deck plan is on the Ship board.');
    setPanel(false);
    setDetailsOpen(false);
    setOpen(false);
    setMenuOpen(false);
    view?.cancelZoom();
    setInside(target);
    setDispatchOpen(false);
    if (!target) canvas.focus({ preventScroll: true });
    wake();
  }
  const [workboat, setWorkboat] = createSignal<ShiftView>('Yard');
  const [dockOpen, setDockOpen] = createSignal(false);
  function dockHold() {
    if (!canLaunch()) return 'Finish the current manoeuvre before changing berths.';
    if (onRun()) return 'Recover cargo shuttles before changing berths.';
    if (flights().eagles.time < flightDuration.eagles || flights().petrels.time < flightDuration.petrels)
      return 'Finish the launch or recovery before changing berths.';
  }
  function reserveDock(port: Port, berth: Berth) {
    const currentPort = session.berth;
    const here = currentPort && facilityKey(port) === facilityKey(currentPort);
    if (here && dockHold()) return;
    if (here && enclosed(berth) && !readyToDepart(flights())) {
      if (!fallback() && (liveDeck() || !matchMedia('(prefers-reduced-motion: reduce)').matches)) {
        inspect();
        beginRecovery({ port, dock: berth });
        return;
      }
      setFlights(securedFlights);
    }
    settle();
    if (session.reserveDock(port, berth)) refresh();
  }
  function inspect(port?: OrbitalContact, shift: ShiftView = 'Yard', docking = false) {
    setDockOpen(docking);
    setWorkboat(shift);
    setPanel(false);
    setFacility(port);
    if (!port) (courseView() ? scope : canvas).focus({ preventScroll: true });
    wake();
  }
  function changeFlight(craft: Craft, flight: Flight) {
    setFlights((previous) => ({ ...previous, [craft]: flight }));
    wake();
  }
  function beginSortie(craft: Craft, outbound: boolean, previous?: Sortie) {
    return new Sortie(
      craft,
      plant().wing,
      outbound,
      previous?.field ?? localField(current, session.ship.gravity),
      previous,
    ).advance(0);
  }
  function followCraft(name?: string) {
    setPanel(false);
    navigation(false);
    if (encounter.patrol()) {
      const unit = encounter.game()?.units.find((u) => u.name === name);
      if (unit) encounter.focus(unit.id, false);
      else encounter.home();
      return;
    }
    setEscort(name);
    if (name) view?.setPerspective('angled');
    view?.frameContact(false);
    canvas.focus({ preventScroll: true });
    wake();
  }
  // A fighter the player flies by hand, by name. Her helm lives on the craft.
  const [flown, setFlown] = createSignal<string>();
  const fighter = (name?: string) =>
    name ? flights().eagles.live?.members.find((unit) => unit.name === name) : undefined;
  const canTake = () => !props.admiral && !!fighter(escort())?.takeable;
  function takeControl(name: string) {
    const live = flights().eagles.live;
    const unit = fighter(name);
    if (!view || props.admiral || !(live instanceof Sortie) || !unit?.take()) return;
    if (escort() !== name) followCraft(name);
    // The stick is flown in real time, whatever the reel was running at.
    setSortieSpeed(1);
    setFlown(name);
    // With all four on station the sortie had stopped. Start it again.
    changeFlight('eagles', live.advance(0));
    setPanel(false);
    setOpen(false);
    setMenuOpen(false);
    setFreeView(true);
  }
  function releaseControl() {
    fighter(flown())?.release();
    setFlown(undefined);
    wake();
  }
  // What her instruments show, read on every frame she flies.
  function telemetry() {
    const unit = fighter(flown());
    const speed = unit ? Math.hypot(...unit.velocity) : 0;
    return {
      speed,
      range: unit ? Math.hypot(...unit.position) : 0,
      load: unit?.load ?? 0,
      deltaV: unit?.deltaV ?? 0,
      reserve: pilotReserve(speed),
    };
  }
  function steer(stick: Stick) {
    const helm = fighter(flown())?.helm;
    if (helm) helm.stick = stick;
    wake();
  }
  const seat = createMemo(() => {
    const name = flown();
    return name ? { name, telemetry, steer, release: releaseControl } : undefined;
  });
  function complement(craft: Craft) {
    const flight = flights()[craft];
    if (flight.live && flight.shared) return flight.live.members.length + ' out';
    const fighters = craft === 'eagles';
    const count = flight.ready ?? (fighters ? (props.admiral ? manned() : 4) : 2);
    if (!count) return flight.lost?.length ? flight.lost.length + ' lost' : 'Refuel required';
    return (
      count +
      ' ' +
      (fighters ? wingName[plant().wing] : 'Petrel') +
      (count !== 1 && (!fighters || plant().wing === 'eagle') ? 's' : '')
    );
  }
  // One squadron of the Admiral's wing: recall her if she is out, else launch her.
  function dispatchSquadron(index: number) {
    if (!canFly()) return;
    const squadron = squadronRoll()[index];
    const recalling = squadron.out > squadron.returning;
    if (!recalling && blocked(flightHold(plant(), loads(), 'eagles'))) return;
    setPanel(false);
    navigation(false);
    if (recalling) encounter.recall({ squadron: index });
    else encounter.deploy('eagles', true, index);
  }
  function dispatch(craft: Craft) {
    if (!canFly()) return;
    if (craft === 'petrels' && assigned()) return openShuttle();
    const flight = flights()[craft];
    // A squadron can come home with her lifts dark: the apron takes her.
    const apronRecall = props.admiral && craft === 'eagles' && !!flight.live;
    if (!apronRecall && blocked(flightHold(plant(), loads(), craft))) return;
    setPanel(false);
    if (props.admiral) {
      navigation(false);
      if (flight.live) encounter.recall(craft);
      else encounter.deploy(craft);
      return;
    }
    if (liveDeck()) {
      if (flight.time < flightDuration[craft]) {
        const unit = flight.live?.members.find((u) => !u.done);
        if (unit) followCraft(unit.name);
        return;
      }
      navigation(false);
      changeFlight(
        craft,
        beginSortie(craft, !flight.outbound, flight.live instanceof Sortie ? flight.live : undefined),
      );
      return;
    }
    setEscort(undefined);
    if (!watching()) setShot('Track');
    setWatching(craft);
    changeFlight(craft, dispatchFlight(flight, craft, matchMedia('(prefers-reduced-motion: reduce)').matches));
  }
  function changeExercise(play: Exercise) {
    if (blocked(weaponHold(plant(), loads(), play.weapon))) return;
    setExercise(play);
    wake();
  }
  function drill(weapon: Weapon = 'Railguns') {
    setPlaybackRate(1);
    setPanel(false);
    changeExercise(training(weapon, matchMedia('(prefers-reduced-motion: reduce)').matches));
  }
  function toggleField() {
    if (preview() || loads().eagles || loads().petrels) return;
    const raise = plant().off.includes('shield');
    const next = switchShield(plant(), raise);
    const hold = raise ? check(distribute(next, loads()), ['shield']) : undefined;
    if (blocked(hold)) return;
    if (!atBerth(s().phase) && blocked(departureHold(next, s().route[s().legIndex]?.course.drive ?? s().drive))) return;
    updatePlant(next);
    if (raise) {
      const key = closeMode();
      setLayers((d) => {
        d[key].shield = true;
      });
    }
    setPanel(false);
  }
  function showStrike(kind: Strike, before: Distribution, review = false) {
    setSystemsOpen(undefined);
    board();
    setFocused(false);
    if (mode() !== 'ship') camera('ship');
    setPlaybackRate(1);
    changeStrike(shieldRun(before, kind, { reduced: matchMedia('(prefers-reduced-motion: reduce)').matches, review }));
  }
  function changeStrike(play: ShieldRun) {
    setStrike(play);
    wake();
  }
  function mountTracker(input?: OrbitInput) {
    tracker = input;
    wake();
  }
  function exitWatch() {
    setExercise(undefined);
    setStrike(undefined);
    const hold = departure();
    if (hold) {
      setDeparture(undefined);
      setMode(hold.view);
    }
    setWatching(undefined);
    setRefit(undefined);
    canvas.focus({ preventScroll: true });
    wake();
  }
  function operate(action: Action, weapon?: Weapon) {
    if (action === 'preview') {
      if (s().planning && s().course) pause();
      return;
    }
    board();
    setFocused(false);
    if (action === 'bays') view?.inspectDeck();
    else if (action === 'wing' || action === 'shuttle') dispatch(action === 'wing' ? 'eagles' : 'petrels');
    else if (action === 'drill') drill(weapon);
    else camera(action);
  }
  let returnView: ShipCamera = 'ship';
  function camera(next: ShipCamera | 'course' | 'speed') {
    const chart = props.admiral && (next === 'navigation' || next === 'solar');
    if (!chart && lookingAway()) setHost('');
    if (!chart && next !== 'ship' && next !== 'tactical') setFollowingShip(undefined);
    if (props.unified && !fallback()) {
      if (next === 'speed') {
        setInstrument('Speed');
        return;
      }
      if (next === 'course') {
        setSheet(undefined);
        // The default already draws the chart. Don't pin the overlay on
        // the close-up camera just because the pilot inspected a transfer.
        if (navigationSetting() === false) setNavigationInk(true);
        if (!navigating()) camera('navigation');
        setOpen(false);
        setDetailsOpen(false);
        if (transfer()) focusRoute('Route');
        else {
          // A passage round her world is fitted on the orbital chart itself.
          setVesselTarget(undefined);
          setRendezvous(true);
          fitCourse();
        }
        return;
      }
    }
    setVesselTarget(undefined);
    // Velocity and Course are instruments. Closing either returns to the
    // chart and zoom where the pilot opened it, including after a swap.
    const current = mode();
    if (next === 'speed' || next === 'course') {
      if (current === next && !fallback()) next = returnView;
      else if (current !== 'speed' && current !== 'course') returnView = current;
    }
    if (mode() === next && next !== 'course' && next !== 'speed') {
      if (!routeLens()) recenter();
    }
    if (next !== 'navigation' && next !== 'speed' && next !== 'course') setRendezvous(false);
    if (session.cinematic !== (next === 'cinematic')) {
      settle();
      session.cinematic = next === 'cinematic';
      if (!session.nav.planning) refresh();
    }
    setSurface(false);
    view?.cancelZoom();
    if (next === 'tactical') setTrafficTime(Date.now());
    setMode(next);
    setPanel(false);
    setDetailsOpen(false);
    wake();
  }
  function toggleFocus() {
    setSheet(undefined);
    setOpen(false);
    setMenuOpen(false);
    setDetailsOpen(false);
    setPanel(false);
    setFocused(!focused());
    wake();
  }
  function reviewCourse() {
    // Open the trajectory from a close-up only on an explicit review. Browsing
    // destinations or closing the picker must leave manual framing intact.
    if (!hasDock()) return navigation(false);
    if (!navigating() && !solar() && (canFrameRoute() || s().course?.passage)) {
      leaving();
      camera('course');
    }
    changeSheet('course');
  }
  function navigation(show: boolean) {
    if (hasDock()) {
      if (show) changeSheet('course');
      setOpen(show);
      return;
    }
    const inline = !speedView() && window.matchMedia('(min-width:951px) and (min-height:601px)').matches;
    if (inline) setFolded(!show);
    setOpen(!inline && show);
  }
  const gridOrders = createLocalOrders(
    localGrid, s, encounter, wake,
    (keys) => {
      letGo();
      setFollowingShip(undefined);
      gridOrders.fit();
      if (!encounter.enabled()) encounter.command();
      const game = encounter.game();
      const units = game?.units.filter((u) => u.friendly && u.hp > 0 && (
        (keys.includes('aurora') && u === game.flag) || (keys.includes('fleet/vigil') && u.model === 'vigil')
      )) ?? [];
      if (units.length) encounter.select(units.map((u) => u.id));
      if (units.length === 1) gridOrders.center(units[0].id);
      setOrdersOpen(!!game?.patrolling);
    },
    (key) => setPickedShip(shipOf(key)),
    () => !sheet() && !panel() && !focused() && !battlePane() && !encounter.drawer() && !preview() && !pickedShip(),
    () => onRun() ? 'Recover cargo shuttles first' : undefined,
    (keys, cell, layout) => {
      if (encounter.hud()?.practice) return 'Return to the voyage to move the local fleet.';
      const error = dispatchLocal(s(), keys, cell, layout, session.ship);
      if (error) return error;
      if (keys.includes('aurora') || keys.includes('fleet/vigil')) {
        if (encounter.patrol() && encounter.standDown()) {
          setOrdersOpen(false);
          carrierClock.release(session);
        }
        if (keys.includes('aurora') && session.nav.planning) session.nav.discard();
        refresh();
      }
    },
  );
  let routeInspection: ReturnType<typeof routePreview> | undefined;
  let sidePaths: readonly SidePath[] = [];
  let windowInspection: { plotted: Course; candidate: Course } | undefined;
  let moment: ReturnType<ShipSession['inspectCourse']> | undefined;
  function tick(time: number) {
    request = 0;
    if (document.hidden) return;
    if (routeInspection) {
      // Hold all clocks, including accelerated berth work and shuttle returns.
      const systems = grid();
      const renderer = view;
      routeInspection.paint(renderer && ((ctx, sky, map) => renderer.previewRoute(ctx, sky, map, systems)));
      return;
    }
    const frameSeconds = last ? Math.max(0, (time - last) / 1000) : 1 / 60;
    const dt = Math.min(frameSeconds, 0.1);
    last = time;
    // A camera drag needs a new frame but no new ephemeris or HUD snapshot.
    const game = encounter.game();
    const simulator = game?.orbit instanceof PracticeOrbit ? game.orbit : undefined;
    const practice = simulator?.session;
    const shared = !!game?.deck && game.operating;
    const before = game?.now ?? 0;
    if (game?.deck && !practice) {
      // The deck recovers on what the grid can power, and keeps fighters
      // off a Petrel stand the freight desk is using.
      game.deck.power = recoveryPower();
      game.deck.freight = traffic().shuttles.map((f) => away(f) || !!f.cargo);
    }
    const mission = game?.intercept;
    const clock = session.ship.clock;
    if (mission && !game.result && openFleetBook().intercept(mission.order.hull, clock.elapsed) !== mission.order) {
      // Recalled or superseded by another bridge. Never finish a stale order.
      leaveIntercept();
      return;
    }
    const resolving = mission && !game.result;
    // A sighting can arrive halfway through painting a voyage frame. Fit
    // again on the first frame with the new camera and battle layers.
    if (contactPending) {
      contactPending = false;
      if (encounter.enabled() && encounter.alert()) view?.frameContact(true, true);
    }
    const engagement = encounter.tick(time, frameSeconds, localFleet() && !panning());
    if (resolving && game.outcome) {
      const finished = openFleetBook().finishIntercept(mission.order, clock.elapsed, game.outcome, game.lost);
      if (finished && game.outcome === 'cleared') broughtIn(mission.order.world, mission.order.target, game.flag.name);
      refresh();
    }
    // A raid on the claims is the story's fight, never a contract's.
    if (props.admiral && !mission) {
      settleStoryFight(practice ? undefined : game);
      holdForOrders();
    }
    if (props.admiral && game && !mission && huntWorld(game.cast)) settleHuntFight(game);
    if (props.admiral && !preview() && !practice) watchSweeps();
    // Location drills own a separate clock. Hold the voyage at its original fix.
    const elapsed = !practice && (shared || mission) ? game!.now - before : 0;
    const run = patrolRun();
    if (run) {
      const layer = spaceLayer();
      if (
        !shared && canRunPatrol() && spaceMap()?.tab === 'threats' &&
        layer?.mode === 'threats' && layer.group.some((p) => p.order === run.order) &&
        openFleetBook().intercept(run.order.hull, session.ship.clock.elapsed) === run.order
      ) {
        const elapsed = Math.max(0, time - run.startedAt) / 1000;
        clock.elapsed = Math.min(run.end, run.start + elapsed * run.rate);
        session.ship.sync();
        atMs = Date.now();
        if (clock.elapsed < run.end) publish();
        else endPatrolRun();
      } else endPatrolRun();
    }
    if (practice) {
      carrierClock.step(session, 0);
      atMs = Date.now();
      if (updated || current.paused === encounter.running() || current.rate !== encounter.speed()) publish();
    } else if (mission) {
      // Aurora and the rest of the fleet live through a distant fight too.
      if (elapsed && !preview()) {
        carrierClock.step(session, elapsed);
        advanceEquipment(elapsed);
      }
      if (game.result) carrierClock.release(session);
      atMs = Date.now();
      if (!game.result && atMs >= fleetSave) {
        store.write(session, atMs);
        fleetSave = atMs + 2000;
      }
    } else if (shared && !preview()) {
      carrierClock.step(session, elapsed);
      advanceEquipment(elapsed);
      if (!game!.operating) carrierClock.release(session);
      if (session.ship.state.impact) {
        encounter.reset();
        setOrdersOpen(false);
      }
      atMs = Date.now();
      if (elapsed && (atMs >= fleetSave || (!!current.course && !session.ship.course) || !game!.operating)) {
        store.write(session, atMs);
        fleetSave = atMs + 2000;
      }
      if (elapsed || updated || current.paused === encounter.running() || current.rate !== encounter.speed()) publish();
    } else if (orbitAction && !orbitLive) {
      // The first encounter frame also checkpoints the pause, just as
      // the normal flight tick does. Combat has a separate local clock.
      atMs = Date.now();
      if (updated) {
        const running = !current.paused;
        publish();
        if (running && current.paused) store.write(session, atMs);
      }
    } else if (shuttleView && !preview()) {
      if (frameShuttle) {
        frameShuttle = false;
        flagship();
      }
      // Like a bounded wait, with the ship still at her berth. A hidden tab
      // must never skip a transfer or run past the return of the shuttle.
      atMs = Date.now();
      if (shuttleView.speed && clock.elapsed < shuttleView.until) {
        clock.elapsed = Math.min(shuttleView.until, clock.elapsed + Math.min(frameSeconds, 0.25) * shuttleView.speed);
        session.ship.sync();
        publish();
      } else if (updated) publish();
      if (clock.elapsed >= shuttleView.until) shuttleView.finishSkip?.();
    } else if (updated || current.previewPlaying || !current.paused) {
      // Only camera easing and previews use frame time. A suspended tab
      // and a reopened page must cover the same distance at the same rate.
      const now = Math.max(atMs, Date.now());
      const running = !current.paused;
      session.advance(running ? (now - atMs) / 1000 : frameSeconds);
      atMs = now;
      publish();
      if (running && current.paused) store.write(session, atMs);
      if (running && session.rested) tell('A quiet day at the berth. The clock is paused.');
    }
    // Checkpoint on the deck tick, alongside the other clock saves. This
    // also captures partial skips paused between game ticks.
    if (saveBerth) {
      saveBerth = false;
      store.write(session, atMs);
    }
    if (props.admiral && fight() !== boardsAt.fight) publish();
    const active = mode();
    const craft = watching();
    let play = exercise();
    if (play && !play.paused && play.time < drillDuration) {
      play = { ...play, time: Math.min(drillDuration, play.time + dt * rate()) };
      setExercise(play);
    }
    let defense = strike();
    if (defense && !defense.paused && defense.time < shieldDuration) {
      defense = { ...defense, time: Math.min(shieldDuration, defense.time + dt * rate()) };
      setStrike(defense);
    }
    const old = flights();
    // Account for long frames at real speed. Visibility changes reset last.
    const delta = reelSeconds(frameSeconds, flightRate());
    const hold = departure();
    const advance = (f: Flight, c: Craft, elapsed: number) => {
      if (!(f.live instanceof Sortie)) return (hold ? recoverFlight : advanceFlight)(f, c, elapsed);
      if (f.paused && !hold) return f;
      if (f.time >= flightDuration[c]) return hold && f.outbound ? beginSortie(c, false, f.live) : f;
      return f.live.advance(frameSeconds * flightRate());
    };
    const deck = game?.deck?.flights(!encounter.running() || !game.operating);
    const eagles = mission || practice ? old.eagles : deck?.eagles ?? advance(old.eagles, 'eagles', delta);
    const petrels = mission || practice ? old.petrels : deck?.petrels ?? advance(old.petrels, 'petrels', delta);
    const flying = eagles !== old.eagles || petrels !== old.petrels;
    const fleet = flying ? { eagles, petrels } : old;
    // The autopilot takes her back on the fuel reserve, and a recall replaces the sortie.
    const hers = flown();
    if (hers && !eagles.live?.members.find((unit) => unit.name === hers)?.helm) setFlown(undefined);
    if (flying) {
      setFlights(fleet);
      if (
        escort() &&
        !eagles.live?.members.some((u) => u.name === escort()) &&
        !petrels.live?.members.some((u) => u.name === escort())
      )
        setEscort(undefined);
    }
    if (hold) {
      if ('course' in hold && !session.nav.holds(hold.course)) exitWatch();
      else if (readyToDepart(fleet)) {
        finishRecovery(hold, fleet);
        return;
      } else if (craft && secured(fleet, craft)) setWatching(craft === 'eagles' ? 'petrels' : 'eagles');
    }
    // Both craft keep flying while the bridge, decks or sister ship are in view.
    const runningShuttle = !mission && !practice && session.fleet.shuttles.some((f) => f.job && !f.job.paused) && !shuttleHold();
    if (runningShuttle) {
      let checkpoint = false;
      for (const id of shuttleIds) {
        const job = session.fleet.shuttles[id].job;
        if (!job || job.paused) continue;
        const step = shared
          ? job.order.kind === 'fly'
            ? reelSeconds(elapsed, 1)
            : elapsed
          : job.order.kind === 'fly'
            ? reelSeconds(frameSeconds, cargoRate(id))
            : dt * rates()[id];
        session.advanceShuttle(step, id);
        const next = session.fleet.shuttles[id].job;
        checkpoint ||= !next || next.paused || next.order !== job.order;
      }
      if (checkpoint) commitFreight();
      else setTraffic(session.fleet);
    }
    // The drive is never left lit behind a board. Refresh the list less often than the selected fix.
    const helming = helmShown();
    if (!helming && session.ship.freeFlight?.burn) helmBurn();
    if (helming && !practice && !preview() && time >= helmDue) {
      helmDue = time + 1500;
      readHelm();
    }
    const action = orbitAction?.(time);
    // Only the rendered route changes while browsing departure windows. An
    // inspection never becomes the navigation order, save or live playhead.
    const inspectingMoment = moment && current.planning && !current.preview && current.course === moment.course;
    const shown = inspectingMoment ? { ...current, ...moment }
      : windowInspection && current.planning && !current.preview && current.course === windowInspection.plotted
      ? { ...current, course: windowInspection.candidate } : current;
    const chart = !action && !practice && !battleMap() && !interiorFrame && courseView() ? courseOverlay?.(shown, dt) : undefined;
    // Admiral fades chart annotations in the renderer. The underlying
    // projection (including belt bodies) must not depend on either switch.
    const chartLayers = props.admiral || navigationInk();
    const scene = simulator?.chart ?? shown;
    const moving =
      (action || active !== 'speed') &&
      !battleMap() &&
      view?.render(scene, facility() && interiorFrame ? frameSeconds : dt, active === 'course' || active === 'speed' ? 'ship' : active, {
        action,
        berthOrbit: !!shuttleView?.finishSkip && !shuttleView.filmed && !preview(),
        tender: props.hull && !preview() ? {
          game: session.extra, focus: shuttleView?.focus !== undefined, cradle: shuttleView?.focus,
        } : undefined,
        // Signals settle after this frame. Paint the same instant as the
        // live clock, even when it advances days in a single frame.
        operations: practice ? undefined : current === snapshot() ? spaceLayer() : layerFor(current),
        course: chart?.frame,
        battle: engagement,
        raid: raidAside(engagement),
        localTools: !practice || gridOrders.detail() ? gridOrders.layer() : undefined,
        orbitTrack: currentOrbit(),
        helm: (helming || helmAim()) && !practice && !preview() && !spaceLayer() && !observer()
          ? session.helmInk(helmAim(), undefined, helming && !underway() ? helmQuote() : undefined, !!helming,
              helming ? considered() : undefined)
          : undefined,
        helming,
        mapInset: showInset() ? mapInset : undefined,
        compactBattle: compactBattle(),
        observer: observer(),
        picked:
          gridOrders.key() ||
          pickedPlace() ||
          (picked() ? fleetKey(picked()!.ship) : helmAim()),
        escort: escort(),
        tacticalInk: tacticalInk(),
        navigationInk: navigationInk(),
        inkChosen: tacticalSetting() !== undefined,
        vesselTarget: routeLens() ? vesselTarget() : undefined,
        smartZoom: current.merchantFleet && (!planning() || inspectingMoment) && followFlight(),
        voyage: props.profile?.game?.step && !practice && !preview() ? { card: props.profile.game.card } : undefined,
        host: practice ? scene.reference : (lookingAway() ? lookHost(scene, look()!.from) : undefined) ?? sailingFrom() ?? host(),
        look: practice || preview() ? undefined : look(),
        surface: surface(),
        linear: linear(),
        orbits: chartLayers && orbits(),
        labels: tactical() ? layers.tactical.destination : chartLayers && labels(),
        belt: chartLayers && belt(),
        distantPorts: distantPorts(),
        traffic:
          !practice && !observer() && showTraffic() && !preview() && tactical()
            ? { exchange: traffic().exchange, now: trafficTime(), assigned: assignedCall() !== undefined }
            : undefined,
        grid: layers[closeMode()].grid,
        stars: layers[closeMode()].stars,
        rendezvous: inspecting(),
        tracks: tracks(),
        units: encounter.units(),
        armament: props.admiral ? armament() : undefined,
        trackInk: props.admiral ? trackInk() : undefined,
        reference: practice
          ? scene.reference
          : sailingFrom() ?? followingShip()?.id ?? arrowFrame(current, reference(), localHost(current, host())),
        vectors: vectors(),
        assist: panel() === 'assist' ? assist() : undefined,
        // The rehearsal uses a clear range without changing the live deck.
        systems: practice ? distribute(practice.systems) : grid(),
        damage: practice ? practice.systems : session.systems,
        shield: layers[closeMode()].shield,
        strike: defense && tracker ? { play: defense, input: tracker } : undefined,
        flights: practice && deck ? deck : onStands(
          defense || play || preview() || (!shared && !atBerth(current.phase)) ? securedFlights : withCargo(fleet),
        ),
        exercise: play && tracker ? { play, input: tracker } : undefined,
        watch: craft && tracker ? { craft, shot: shot(), input: tracker } : undefined,
        interior: interiorFrame,
        fits: scene.industry.locker.fits,
        // The belt's fields and her craft working them, for the solar chart.
        prospects: practice ? undefined : { ...prospectPicture(
          current.industry,
          current.voyage.epoch,
          current.voyage.elapsed,
          current.voyage.position,
        ), comets: chartComets() },
        security: !practice,
        flags: chartFlags(),
        figures: profile().figures,
        paths: current.planning && !current.preview && !practice ? sidePaths : undefined,
        docked: practice ? undefined : chartDocked(),
        field: practice ? undefined : chartField(),
        lanes: practice ? undefined : chartLanes(),
        beyond: practice ? undefined : beyond,
        ringStage: ringStage(),
        economy: practice ? undefined : economyPicture(),
      });
    // After the frame is drawn, so the camera this asks for is the one the
    // next frame is given.
    showCompany(current);
    const swing = readSwing();
    let ambient = false;
    if (
      (defense && !defense.paused && defense.time < shieldDuration) ||
      (play && !play.paused && play.time < drillDuration) ||
      (!game?.deck && flying) ||
      (!shared && runningShuttle) ||
      encounter.running() ||
      action?.moving ||
      chart?.moving ||
      patrolRun() ||
      (moving && !(ambient = moving === 'ambient' && easy())) ||
      // A cargo run inked on the chart moves on the market's clock.
      (economyInk() && traffic().haulage.runs.length > 0) ||
      current.previewPlaying ||
      // It is worked out a little on every frame, with the clock held too.
      swing?.seeking ||
      (shuttleView ? shuttleView.speed > 0 && clock.elapsed < shuttleView.until : !mission && !current.paused)
    )
      wake();
    else if (ambient) rest(time);
    else last = 0;
  }
  function refresh(persist = true) {
    atMs = Date.now();
    publish();
    if (persist) store.write(session, atMs);
    wake();
  }
  // Charge the fractional frame to the old rate before changing clocks.
  function settle() {
    if (shuttleView || carrierClock.active || session.ship.clock.paused || encounter.remote()) return;
    const now = Math.max(atMs, Date.now());
    session.advance((now - atMs) / 1000);
    atMs = now;
  }
  function setRate(rate: number) {
    endPatrolRun();
    if (encounter.sharedClock() && !preview()) return setSortieSpeed(rate);
    if (preview()) session.previewRate = rate;
    else {
      settle();
      session.ship.clock.rate = rate;
    }
    refresh(!preview());
  }
  // A step along the rates the clock in charge offers. The battle keeps its own.
  function stepClock(direction: 1 | -1) {
    if ((engaged() || encounter.sharedClock()) && !preview()) {
      const rate = stepRate(admiralRates, encounter.speed(), direction);
      if (rate !== undefined) setSortieSpeed(rate);
      return;
    }
    const rate = preview() ? s().previewRate : s().rate;
    const next = stepRate(shipRates, rate, direction, s().effectiveRate);
    if (next !== undefined) setRate(next);
  }
  function toggleOrbit() {
    if (patrolRun()) return endPatrolRun();
    if (encounter.sharedClock()) return encounter.toggle();
    settle();
    session.toggleOrbit();
    setOpen(false);
    setRendezvous(false);
    refresh();
  }
  function plan(target: string, drive = s().drive, coast = s().longCoast, call?: string) {
    if (encounter.sharedClock() && encounter.running()) encounter.toggle();
    session.nav.plan(target, drive, coast, call);
    refresh();
  }
  // A pick in the list. The list stays up: the course is read and flown from its foot.
  function chooseWorld(id: string, drive = s().drive) {
    setFocused(false);
    if (navigating()) {
      setRendezvous(true);
      if (!hasDock()) fitCourse();
    }
    plan(id, drive);
    if (props.unified) return;
    setOpen(false);
    setDetailsOpen(false);
  }
  function chooseStop(world: string, to: string, drive = s().drive) {
    if (world === s().reference) return plotTo(to, s().drive, true);
    setFocused(false);
    if (navigating()) {
      setRendezvous(true);
      if (!hasDock()) fitCourse();
    }
    plan(world, drive, s().longCoast, to);
  }
  // A closer look at a station or a ship before the course is given.
  function lookAt(stop: Stop) {
    if (stop.port) return inspect(stop.port, 'Yard', true);
    if (!stop.ship) return;
    followFleet(stop.ship);
    if (tracked(s(), stop.ship)) tell('Following ' + stop.name + ' · ' + her() + '’s course is still plotted');
  }
  // Docked, with a ship or a named station still to go to: the last leg is
  // plotted from the berth and waits for the word.
  function flyOnward() {
    if (!props.unified || planning() || preview() || observer() || departure() || encounter.sharedClock()) return;
    if (props.admiral && (!hasDock() || briefing())) return;
    const next = session.takeOnward();
    if (!next) return;
    if (next.hold) return tell('Docked · No last leg to ' + next.name + ': ' + next.hold);
    plotTo(next.to);
    // Operations has it at its head already.
    if (hasDock() && deckBoard() !== 'operations') changeSheet('course');
    tell('Docked · The last leg to ' + next.name + ' is plotted');
  }
  // Come in with nothing else on the deck: what there is to do here.
  function askNext() {
    if (dead || !hasDock() || sheet() || panel() || open() || planning() || preview() || observer()) return;
    if (focused() || spaceMap() || inside() || briefing() || showOrders() || cinematic() || encounter.sharedClock())
      return;
    // With the helm open she is asked nothing: it says where she is, and offers to cast off again.
    if (helmOpen()) return readHelm();
    // Ships with their own frame handle the welcome at the berth.
    if (!props.frame) startHere();
  }
  // Plot a ship or a station of the world she circles, as a world is plotted.
  function plotTo(to: string, drive = s().drive, keep = false) {
    if (encounter.sharedClock() && encounter.running()) encounter.toggle();
    setFocused(false);
    settle();
    if (!session.plotPassage(to, drive)) return;
    if (navigating()) {
      setRendezvous(true);
      if (!hasDock()) fitCourse();
    }
    if (!keep) setOpen(false);
    setDetailsOpen(false);
    refresh();
  }
  // The drive setting belongs to whatever is plotted.
  function redrive(drive: number) {
    const plot = s().plot;
    if (!plot) return plan(s().target, drive, s().longCoast, s().call);
    session.plotPassage(plot.to, drive);
    refresh();
  }
  function toggleTracks() {
    setTracks(!tracks());
    wake();
  }
  function focusRoute(target: CourseTarget) {
    leaving();
    setVesselTarget(target);
    setRendezvous(false);
    fitCourse(target === 'Route' ? 1 : target === 'Aurora' ? 0.55 : 0.35);
  }
  function fitCourse(factor = 1) {
    setTracks(true);
    setSurface(false);
    setPanel(false);
    const c = s().course;
    // Pin the origin while the clock runs, even across the halfway point.
    setHost(c?.origin ?? s().reference);
    view?.fitRoute(factor);
  }
  function toggleAssist() {
    const show = panel() !== 'assist';
    if (show) setSheet(undefined);
    setPanel(show ? 'assist' : false);
    if (show) {
      const body = localHost(s(), host());
      if (!beltSite(body)) setAssist((settings) => ({ ...settings, body }));
    }
    wake();
  }
  function focusHost(id: string) {
    // A world chosen for the chart is the one it turns about.
    if (id && id !== OWN_SHIP && canLook()) return lookFrom(id);
    if (id === SUN) return;
    leaving();
    if (panel() === 'assist') setPanel(false);
    if (id === 'aurora') {
      setSurface(false);
      setHost('');
      view?.followShip();
      return;
    }
    setHost(id);
    if (!surface()) view?.localScale(false);
    wake();
  }
  function pickContact(id: string, close = !props.admiral) {
    if (id.startsWith('ops/')) {
      if (spaceLayer()) selectPin(id.slice(4));
      return;
    }
    if (spaceLayer()) return;
    // A mark her own game put on the chart: the game answers for it.
    if (id.startsWith(FIELD_MARK)) return frameMark?.(id.slice(FIELD_MARK.length));
    // With the helm in hand, a ship or a station picked in the view is what
    // she is flown at. One of another world needs a course, not the helm.
    if ((helmShown() || (hasDock() && sheet() === 'course' && !preview() && !observer())) &&
      (id.startsWith('fleet/') || id.startsWith('station/'))) {
      if (!helmShown() && session.helmTarget(id)) {
        rememberPanel();
        return openHelm(id);
      }
      if (session.helmTarget(id)) return aimHelm(id);
      if (id.startsWith('fleet/'))
        return sayHelm((shipOf(id)?.name ?? 'She') + ' circles another world. Plot a course to reach her');
    }
    if (!id.startsWith('fleet/')) letGo();
    else setPickedPlace(undefined);
    if (!id) return;
    // Keep chart picks available for plotting when a sheet is open.
    const grid = localGrid();
    if (grid && id.startsWith('grid/')) return centerLocal(id.slice(5));
    if (grid && !sheet() && !panel()) {
      if (!close && gridOrders.key() && localShip(id) && !gridOrders.detail()) {
        letGo();
        return gridOrders.choose(id);
      }
      if (!close && gridOrders.key() && (id === 'aurora' || id === 'flagship') && !gridOrders.detail() && !observer())
        return gridOrders.choose('aurora');
      const key = id.startsWith('host/') ? id.slice(5) : id;
      if (key !== grid.center.key && (key === 'aurora' || [...grid.bodies, ...grid.stations].some((item) => item.key === key)))
        return centerLocal(key);
    }
    // With the books open, a station of her world picked on the chart is the
    // one the board turns to. It plots no course and opens no inspector.
    if (deckBoard() === 'economy' && id.startsWith('station/') && stationOf(id)?.id === s().here) {
      setManageStart({ tab: 'Stations', station: id });
      return wake();
    }
    // Ordinary taps inspect first. A helm, course, grid or orders tool
    // already has a specific use for the same pick.
    if (hasDock() && !close && !focused() && !sheet() && !panel() && !showOrders() &&
        !helmShown() && !grid && !preview() && !surface() && !encounter.armed()) {
      if (id === 'flagship' || id === 'aurora') return toggleTray('ship');
      const place = id.startsWith('host/') ? id.slice(5) : id;
      if ((place.startsWith('station/') && stationOf(place)) || name(place) || (place === SUN && canLook())) {
        pinContact(place.startsWith('station/') ? place : undefined);
        setPickedPlace(place);
        return wake();
      }
    }
    const field = fieldOf(id);
    if (field !== undefined) return openIndustry('Prospecting', field);
    if (id === 'flagship' || (!props.admiral && id === 'aurora' && observer())) return flagship(close);
    // While a course is being plotted, a ship or a station picked on the
    // chart is the destination, as a world picked there is. At a berth the
    // Admiral is always planning, so there a ship is only picked, and her
    // card offers the flight, unless the course itself is open.
    const plots = !props.admiral || !id.startsWith('fleet/') || sheet() === 'course';
    if (props.unified && plots && planning() && s().offers.some((offer) => offer.to === id)) return plotTo(id);
    if (liveDeck() && id.startsWith('craft/')) {
      if (!props.admiral) return followCraft(id.slice(6));
      if (encounter.enabled()) {
        const unit = encounter.game()?.units.find((u) => u.name === id.slice(6));
        if (unit) return encounter.focus(unit.id, false, close ? 'close' : 'follow');
      }
      setEscort(id.slice(6));
      return aimAtContact(close);
    }
    if (props.admiral && id === 'aurora') {
      if (encounter.patrol()) return flagship(close);
      if (routeLens()) {
        // The course draws Aurora even if the battle has another focus.
        if (close || encounter.enabled() || escort()) return flagship(close);
        setVesselTarget('Aurora');
        view?.holdView();
      } else if (close) aimAtContact(true);
      return;
    }
    if (id.startsWith('fleet-at/')) {
      const world = id.slice('fleet-at/'.length);
      // The group opens the station ring, even if a different world is
      // currently being followed or a voyage is being plotted.
      const ships = orbitalFleet(world, s());
      if (!ships.length) return;
      const status = observer()?.status ?? s();
      const ring = status.orbitFor(world);
      if (norm(subtract(status.state.position, ring.position)) > 2 * ring.radius) {
        const lead = leadAt(s(), world);
        if (!lead) {
          // None of them is on her sensors. The chart is about the world itself, and draws no ship there.
          if (canLook()) lookFrom(world);
          return tell(ring.host.name + ' · No sensor track of the ships there');
        }
        followFleet(lead);
      }
      setHost(world);
      setNavigationInk(true);
      const orbit = scale()?.admiral?.fits.find((fit) => fit.name === 'Orbit');
      if (orbit) frameView(orbit);
      return;
    }
    if (id.startsWith('fleet/')) {
      const ship = shipOf(id);
      if (ship && props.admiral && !close && !engaged()) {
        pinContact(id);
        setPickedShip(ship);
        return wake();
      }
      if (ship && props.unified) return followFleet(ship, close);
      if (ship) inspect(ship);
      return;
    }
    if (id.startsWith('battle/') && !encounter.enabled()) {
      // A raider seen on the chart with the Battle screen closed. It opens
      // on the whole fight, with her as the target.
      changeBattle(false);
      return encounter.lock(Number(id.slice(7)));
    }
    if (id.startsWith('battle/'))
      return encounter.focus(Number(id.slice(7)), localBattle(), close ? 'close' : 'follow');
    if (routeLens() && id === 'aurora') return focusRoute('Aurora');
    if (id === 'distress') return showCall();
    if (id === 'freighter') return incoming();
    if (id.startsWith('host/')) return focusHost(id.slice(5));
    if (navigating() && panel() === 'assist') {
      if (!beltSite(id)) adjustAssist({ body: id });
      return;
    }
    if (id.startsWith('mine/')) {
      const [, host, boat] = id.split('/');
      const site = beltSite(host),
        view = shiftViews.find((v) => v === boat);
      if (site && view) inspect(orbitalPort(site.id, site.slot), view);
      return;
    }
    if (id.startsWith('station/'))
      return inspect(
        facilitiesFor(id.split('/')[1]).find((p) => facilityKey(p) === id),
        'Yard',
        courseView() || routeLens(),
      );
    select(id);
    if (tactical() && !hasDock()) {
      // A solved target opens its departure system with both tracks fitted.
      fitCourse();
      setRendezvous(true);
      camera('navigation');
    }
  }
  // World and yard actions use the same camera and pilot as the course sheet.
  function lookAtWorld(id: string) {
    if (canLook()) return lookFrom(id);
    letGo();
    if (observer() || escort()) flagship(false);
    setHost(id);
    showOrbits();
  }
  function chartPassage(id: string) {
    letGo();
    if (observer() || escort()) flagship(false);
    if (id.startsWith('station/')) plotTo(id);
    else {
      settle();
      plan(id);
    }
    changeSheet('course');
    setRendezvous(true);
    if (!navigating() && !pastViews().length) helmChart();
  }
  function select(id: string) {
    if ((tactical() || navigating() || solar() || courseView()) && (parked() || docked()) && id !== s().reference) {
      setFocused(false);
      setRendezvous(navigating());
      if (navigating() && !hasDock()) fitCourse();
      settle();
      plan(id);
      return;
    }
    if (!planning() || !targets().some((row) => row.body.id === id)) return;
    if (hasDock() && open() && !smallScreen()) return chooseWorld(id);
    setFocused(false);
    if (navigating()) {
      setRendezvous(true);
      if (!hasDock()) fitCourse();
    }
    plan(id);
    setOpen(false);
    setDetailsOpen(false);
  }
  function dismissRendezvous() {
    setRendezvous(false);
    wake();
  }
  // What the game that rides on her flight says of a course, or of casting off at all.
  function gameAsk(course?: Course | null) {
    const here = session.ship.reference.id;
    return course
      ? {
          from: course.origin, to: course.target, seconds: course.arrival - course.departure,
          fuelKg: course.fuelUsed, start: course.samples[0].elapsed, drive: course.drive,
          wait: course.schedule ? course.departure - course.samples[0].elapsed : undefined, burn: course.departure,
        }
      : { from: here, to: here, seconds: 0, fuelKg: 0 };
  }
  const gameHold = (course?: Course | null) =>
    session.company?.hardDock && current?.passage?.hardDock
      ? 'Undock before setting a course'
      : profile().game?.hold(session.extra, gameAsk(course));
  const gameWarning = () => (played(), s().course ? profile().game?.warn?.(session.extra, gameAsk(s().course)) : undefined);
  function execute() {
    if (onRun()) return openShuttle();
    const course = s().course;
    if (departure() || !course || !session.nav.holds(course)) return;
    const refusal = gameHold(course);
    if (refusal) return tell(refusal);
    if (blocked(preflight(course.drive))) return;
    if (
      readyToDepart(flights()) ||
      fallback() ||
      (!liveDeck() && matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      depart(course, securedFlights);
      return;
    }
    // Return to the live departure point before recovering the wing.
    session.nav.scrub(0);
    setPreview(false);
    // During post-battle recovery the carrier keeps moving, so its first
    // tick invalidates the frozen solution. Keep only the chosen destination.
    if (course.passage && encounter.sharedClock() && encounter.game()?.result && session.ship.freeFlight) {
      session.nav.discard();
      beginRecovery({ returnTo: course.passage, drive: course.drive });
    } else beginRecovery({ course });
  }
  function beginRecovery(order: Recovery) {
    setSheet(undefined);
    setOpen(false);
    setPanel(false);
    setDetailsOpen(false);
    if (liveDeck()) navigation(false);
    if (encounter.sharedClock()) {
      encounter.recall();
      if (!encounter.running()) encounter.toggle();
    }
    setDeparture({ ...order, view: mode() });
    setMode('ship');
    if (!liveDeck()) setWatching(secured(flights(), 'eagles') ? 'petrels' : 'eagles');
    setShot('Track');
    refresh(false);
  }
  function finishRecovery(hold: Recovery, fleet: ReturnType<typeof initialFlights>) {
    if ('course' in hold) return depart(hold.course, fleet);
    setFlights(fleet);
    exitWatch();
    if ('returnTo' in hold) {
      if (session.nav.planning || session.ship.state.impact || session.nav.drive !== hold.drive) return refresh();
      if (blocked(departureHold(plant(), hold.drive))) return;
      const reason = sendPassage(hold.returnTo.to);
      if (reason) {
        sayStory(reason);
        refresh();
      }
      return;
    }
    if (session.berth && facilityKey(session.berth) === facilityKey(hold.port))
      session.reserveDock(hold.port, hold.dock);
    refresh();
  }
  function depart(course: Course, fleet: ReturnType<typeof initialFlights>) {
    if (onRun() || !readyToDepart(fleet)) return;
    setFlights(fleet);
    if (departure()) exitWatch();
    // Never execute a different worker solution after a recovery.
    if (!session.nav.holds(course)) return;
    carrierClock.release(session);
    if (!session.nav.execute()) return;
    panels.clear();
    if (props.admiral) encounter.reset();
    setOrdersOpen(false);
    setRendezvous(false);
    setOpen(false);
    setPreview(false);
    setSheet(undefined);
    refresh();
  }
  function pause() {
    if (approachOrder()) setApproachOrder(undefined);
    if (encounter.sharedClock() && !s().planning) return encounter.toggle();
    if (s().planning) {
      if (!preview()) {
        session.previewRate = s().rate;
        setSheet(undefined);
      }
      setOpen(false);
      setPreview(true);
      session.nav.togglePreview();
    } else {
      const paused = session.ship.clock.paused;
      settle();
      session.ship.clock.paused = !paused;
    }
    refresh(!s().planning);
  }
  // Transit is a shortcut on the Admiral chart. Only a plotted leg needs
  // a preview clock. Further changes of scale never restart playback.
  function showTransfer() {
    if (!canFrameRoute()) return;
    rememberPanel();
    letGo();
    changeSheet();
    setOrdersOpen(false);
    setDynamics(false);
    if (planning()) {
      session.previewRate = 0;
      setPreview(true);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) session.nav.togglePreview();
      refresh(false);
    }
    view?.map?.follow();
    camera('course');
    canvas.focus({ preventScroll: true });
  }
  function framePhase(target: 'Route' | 'Ship' | 'Arrival') {
    letGo();
    if (target === 'Arrival') {
      if (!routeLens()) camera('course');
      focusRoute('Arrival');
      return;
    }
    const fit = scale()?.admiral?.fits.find((item) => item.name === target);
    if (fit) frameView(fit);
  }
  function rehearse(cue: (course: Course) => number) {
    const c = session.nav.course;
    if (!session.nav.planning || !c) return;
    view?.reset();
    // The maneuver shortcuts always start at cinematic pace, even when
    // the live clock is set to days per second.
    session.previewRate = 0;
    setOpen(false);
    setPreview(true);
    session.seek(cue(c));
    session.nav.togglePreview();
    refresh(false);
  }
  function seekPreview(fraction: number) {
    if (!session.nav.planning || !session.nav.course) return;
    setOpen(false);
    setPreview(true);
    session.seek(fraction);
    refresh(false);
  }
  function cancel() {
    if (preview()) {
      setPreview(false);
      session.nav.scrub(0);
      if (props.review && session.nav.course?.plan) setSheet('course');
      refresh(false);
      return;
    }
    session.nav.discard();
    setRendezvous(false);
    setOpen(false);
    refresh();
  }
  function plot() {
    if (encounter.sharedClock() && encounter.running()) encounter.toggle();
    settle();
    session.plot();
    setKinds('All');
    navigation(true);
    refresh();
  }
  function operateRig(action: MiningAction) {
    settle();
    if (blocked(check(grid(), ['cargo']))) return;
    session.mine(action);
    commitFreight();
  }
  function refuel() {
    if (blocked(check(grid(), ['dock', 'feed']))) return;
    session.nav.refuel();
    refresh();
  }
  function resetFlight() {
    setOrdersOpen(false);
    setEscort(undefined);
    setFollowingShip(undefined);
    resetDialog.close();
    const now = Date.now();
    const fresh = store.reset(navigationUpdated, now);
    if (fresh) panels.clear();
    if (!fresh) return;
    session.nav.stopWorker();
    carrierClock = new AdmiralClock();
    session = fresh;
    session.nav.compareAll(comparing());
    encounter.clearBattles();
    if (!props.unified) session.nav.offers = undefined;
    encounter.reset();
    setJobsAt(undefined);
    setTraffic(session.fleet);
    setRates([1, 1]);
    setSortieSpeed(liveDeck() ? 1 : timeCompression);
    selectPetrel(0);
    setPlant(session.systems);
    atMs = now;
    last = 0;
    setReference(undefined);
    setDynamics(false);
    setHost('');
    setSurface(false);
    setRendezvous(false);
    setLinear(false);
    setTracks(true);
    setNavigationInk(undefined);
    setTacticalInk(undefined);
    setAssist(defaultAssist);
    setOrbits(layer('orbits'));
    setLabels(layer('names'));
    pinContact();
    setHelmOpen(false);
    setBelt(layer('belt'));
    setDistantPorts(false);
    setKinds('All');
    setFolded(!!props.unified);
    setSheet(undefined);
    setVesselTarget(undefined);
    setFocused(false);
    setFlights(liveDeck() ? securedFlights : initialFlights());
    setLayers((draft) => {
      const defaults = initialLayers();
      Object.assign(draft.ship, defaults.ship);
      Object.assign(draft.tactical, defaults.tactical);
      Object.assign(draft.cinematic, defaults.cinematic);
    });
    setOpen(false);
    setPreview(false);
    setIndustryOpen(undefined);
    setManageOpen(undefined);
    camera('ship');
    view?.resetFlight();
    publish();
  }
  function navigationUpdated() {
    updated = true;
    wake();
  }
  // What Aurora last came to rest beside. The view pulls back once to show
  // it with her: a ship she has closed with, or a station she stands off.
  // Nothing is known on the first status, so a reload leaves the view alone.
  let restedLive: string | null | undefined;
  let restedPreview = false;
  function showCompany(status: DeckStatus) {
    if (!props.unified) return;
    const plot = status.plot;
    const shown = status.preview === 'arrived' && !!plot?.legs.at(-1)?.intercept;
    if (shown && !restedPreview) {
      const offer = status.offers.find((item) => item.to === plot!.to);
      view?.frameCompany((offer && 'order' in offer && offer.order.separation) || 0);
    }
    restedPreview = shown;
    if (status.preview) return;
    const kept = status.passage?.state === 'keeping' ? status.passage : undefined;
    if (restedLive !== undefined && kept && kept.to !== restedLive) view?.frameCompany(kept.range ?? 0);
    restedLive = kept?.to ?? null;
  }
  const flightLeg = () => (
    <Show when={canFrameRoute() && !planning() && !sheet() && !panel() && !open() &&
      !spaceLayer() && !localGrid() && !surface() && !cinematic() && !showOrders()}>
      <FlightLeg
        status={s()}
        figures={profile().figures}
        preview={preview()}
        seek={seekPreview}
        exit={cancel}
        frame={framePhase}
        smartZoom={followFlight() && (courseView() || vesselTarget() === 'Route')}
        toggleZoom={s().merchantFleet && (courseView() || routeLens()) ? () => {
          setFollowFlight(!followFlight() || (!courseView() && vesselTarget() !== 'Route'));
          if (!courseView()) focusRoute('Route');
          wake();
        } : undefined}
      />
    </Show>
  );
  // Every way of looking at the chart: how it stands, and the press of its key.
  const viewTools = createMemo((): ViewTools => {
    const close = !observer() && !engaged() && !overhead() && !tactical();
    const layerTool = (key: 'orbits' | 'names' | 'belt', on: boolean) => ({ on, press: () => { props.viewDesk?.keep(key, !on); wake(); } });
    const tools: ViewTools = {
      look: {
        on: !!look(),
        hold: look() || canLook() ? undefined : 'There is no chart here to look across',
        press() {
          // The key goes away with the menu. From the keyboard, go on to the bar it opens.
          const keyed = !!document.activeElement?.matches('[data-view=look]:focus-visible');
          setTray(undefined);
          if (look()) return lookBack();
          if (keyed) requestAnimationFrame(() => document.querySelector<HTMLElement>('.lb select')?.focus());
          else canvas.focus({ preventScroll: true });
          const place = pickedPlace() ?? (picked() && fleetKey(picked()!.ship));
          if (place) lookOut(place);
          else lookFrom(OWN_SHIP, lookAhead(OWN_SHIP, boundFor()));
        },
      },
      free: {
        on: false,
        press() {
          setTray(undefined);
          openFreeLook();
        },
      },
      angle: { on: perspective() === 'top', hold: cinematic() ? 'The camera finds its own angles' : undefined, press: toggleView },
      grid: { on: !!localGrid(), hold: gridHold(), press: toggleGrid },
      paths: { on: navigationInk(), press: () => toggleOverlay('navigation') },
      ranges: { on: tacticalInk(), press: () => toggleOverlay('tactical') },
      orbits: layerTool('orbits', orbits()),
      names: layerTool('names', labels()),
      belt: layerTool('belt', belt()),
      route: {
        on: routeLens(),
        hold: canFrameRoute() || s().course?.passage ? undefined : 'There is no course to show',
        press() {
          setTray(undefined);
          leaving();
          view?.map?.follow();
          camera('course');
        },
      },
      inspect: {
        on: false,
        hold: mode() === 'ship' ? undefined : 'Zoom in to the ship first',
        press() {
          setTray(undefined);
          openFreeView();
        },
      },
      cinema: {
        on: cinematic(),
        hold: close || cinematic() ? undefined : 'Zoom in to the ship first',
        press() {
          changeSheet();
          camera(cinematic() ? 'ship' : 'cinematic');
        },
      },
    };
    const place = visitCamera();
    if (place) {
      // The chart's own tools wait until she is back at it.
      for (const key of ['look', 'free', 'grid', 'ranges', 'inspect'] as const) tools[key] = { ...tools[key], on: false, hold: 'Go back to the ship for that' };
      tools.angle = { on: place.above(), press: () => place.lie(!place.above()) };
      tools.cinema = { on: place.drifting(), press: () => place.drift(!place.drifting()) };
      tools.route = {
        on: false,
        hold: place.course ? undefined : 'There is no course to show',
        press() {
          setTray(undefined);
          place.course?.();
        },
      };
    }
    // A key that cannot be used from here says why.
    for (const key of viewKeys) {
      const { hold } = tools[key];
      if (hold) tools[key].press = () => tell(hold);
    }
    return tools;
  });
  const measure = (unit: DistanceUnit) => {
    encounter.setUnits(unit);
    try { localStorage.setItem(distanceKey, unit); }
    catch { /* Keep the in-session choice. */ }
    wake();
  };
  const viewMore = () => {
    changeSheet();
    props.viewDesk?.more();
  };
  // Where the captain likes the chart to open, once the opening lets go of the view and the scale is known.
  // Her side is where it stands by itself.
  const [openings, setOpenings] = createSignal(0);
  const chartOpened = createMemo(() => scale()?.admiral ? openings() : 0);
  createEffect(chartOpened, (opening) => {
    const start = opening && props.viewDesk?.start();
    if (!start || !view) return;
    const fit = start.place !== 'Ship' && measured?.admiral?.fits.find((item) => item.name === start.place);
    if (fit) view.zoomStop(fit.position, false);
    if (start.above) view.setPerspective('top');
  });
  const deckFrame: DeckFrame = {
    view: {
      tools: viewTools,
      units: () => encounter.units(),
      measure,
      place: () => visitCamera() ? undefined : routeLens() ? 'Route' : scale()?.admiral && smartBand(scale()!.admiral!, false),
      show(place) {
        const fit = scale()?.admiral?.fits.find((item) => item.name === place);
        if (fit) frameView(fit);
      },
      lie(above) {
        const camera = visitCamera();
        if (camera) return camera.lie(above);
        if ((perspective() === 'top') !== above) toggleView();
      },
    },
    helm: {
      ready: () =>
        !!(!observer() && !preview() && !surface() && !departure() && !cinematic() &&
        !encounter.hud()?.practice && !inactiveCanvas() && !s().state.impact),
      shown: () => !!helmShown(),
      inHand: () => !!s().freeFlight,
      take: () => takeStation('Helm'),
    },
    fan: { open: () => tray() === 'ship', toggle: () => toggleTray('ship') },
    camera: {
      open: () => tray() === 'zoom',
      toggle() {
        if (!scale()?.admiral || courseView() || speedView() || focused()) return viewMore();
        if (sheet() || panel()) changeSheet();
        toggleTray('zoom');
      },
    },
    mark: courseMark,
    status: s,
    orbitView: () => navigating() && !observer() && !localGrid() && !routeLens() && !surface() &&
      !preview() && !focused() && !sheet() && !panel() && !tray() && !engaged() && !spaceLayer(),
    pickTrack: (key) => pickContact(key, false),
    railStops(stops) {
      setFrameStops(stops ?? []);
    },
    beyond(scene) {
      beyond = scene;
      wake();
    },
    lookOut(km) {
      leaving();
      setHost('');
      setVesselTarget(undefined);
      view?.zoomKm(km);
      wake();
    },
    fitBand(km) {
      leaving();
      setHost('');
      setVesselTarget(undefined);
      setPlotLayers(now => ({ ...now, ranges: true }));
      setTacticalInk(true);
      setNavigationInk(true);
      view?.zoomKm(km * 1.2);
      wake();
    },
    session: () => session,
    berthing: {
      hold: dockHold,
      move(arm) {
        if (session.berth) reserveDock(session.berth, arm);
      },
    },
    played,
    play(move) {
      const rides = profile().game;
      const before = rides?.mass(session.extra);
      session.extra = move(session.extra);
      christen();
      // What she carries changed what she weighs: a course laid for the old load is solved again.
      const after = rides?.mass(session.extra);
      if (before && after && (before.dryKg !== after.dryKg || before.tankKg !== after.tankKg || before.cargoKg !== after.cargoKg || before.trim !== after.trim || before.pace !== after.pace))
        session.nav.replan();
      refresh();
    },
    bunker(kg) {
      settle();
      const taken = session.ship.bunker(kg);
      if (taken) session.nav.replan();
      return taken;
    },
    flyTo,
    inspectShip: (ship) => inspect(ship),
    hardDock(to) {
      const hold = passageHold();
      if (hold) return hold;
      settle();
      const reason = session.hardDock(to, profile().ship.lengthM);
      if (reason) return reason;
      setOpen(false);
      refresh();
    },
    undock(to) {
      if (session.undock(to)) refresh();
    },
    hold: () => (played(), gameHold(s().planning ? s().course : undefined)),
    warning: gameWarning,
    pause(on) {
      if (session.ship.clock.paused === on || session.nav.planning) return;
      session.ship.clock.paused = on;
      // A story card or encounter can stop the clock in response to a
      // published tick. Let the next frame publish and save that pause
      // without re-entering the deck from the game effect.
      if (on) navigationUpdated();
      else refresh();
    },
    toggleOrbit,
    watchAction(draw, live) {
      // A flight that goes on under the chart is owed the time since its last frame.
      if (!live || !orbitLive) atMs = Date.now();
      orbitAction = draw;
      orbitLive = live;
      wake();
    },
    closeUp(on) {
      if (on === !!heldView) return;
      const back = heldView;
      heldView = on ? mode() : undefined;
      if (on && mode() !== 'ship') camera('ship');
      else if (back && back !== mode()) camera(back);
    },
    full: { on: focused, toggle: toggleFocus },
    visit(frame, camera) {
      mountInterior(frame);
      setVisiting(!!frame);
      setVisitCamera(frame && camera);
      if (!frame || !camera) setTray((now) => now === 'zoom' ? undefined : now);
    },
    wake,
    watchBerth(next) {
      // The watch sends orders from an effect. Frame the camera and
      // publish the new deck state on the same tick as the shuttle.
      if (!next && !shuttleView) return;
      if (!next?.watching) frameShuttle = false;
      else if (!shuttleView?.watching) frameShuttle = true;
      if (shuttleView?.finishSkip && !next?.finishSkip) saveBerth = true;
      // A clock that stops under a laid course has moved on since it was laid.
      const stopped = !!shuttleView?.speed && !next?.speed;
      shuttleView = next;
      if (!next || stopped) session.nav.replan();
      navigationUpdated();
    },
    wait(seconds) {
      const { clock, course } = session.ship;
      if (seconds <= 0 || preview() || (course && clock.elapsed < course.arrival)) return;
      settle();
      clock.elapsed += seconds;
      session.ship.sync();
      // A course laid but not begun leaves later now.
      session.nav.replan();
      refresh();
    },
    sheet,
    change: changeSheet,
    boards(answer) {
      frameBoard = answer;
    },
    marks(answer) {
      frameMark = answer;
    },
    course(to, stop, drive) {
      // The picker's filter may hide worlds: a course asked for by name shows them all.
      setKinds('All');
      if (stop) {
        chooseStop(to, stop, drive);
        // A named destination is already selected. Show the course review
        // directly, keeping the full picker accessible from the review.
        if (hasDock()) return reviewCourse();
        setFolded(false);
        setOpen(false);
      } else {
        chooseWorld(to, drive);
        // With its thrust settled there is nothing left to pick.
        if (drive && hasDock()) return reviewCourse();
        navigation(true);
      }
    },
    inspectWindow(plotted, candidate) {
      windowInspection = { plotted, candidate };
      wake();
      return () => { windowInspection = undefined; wake(); };
    },
    inspectMoment(plotted, elapsed) {
      if (session.nav.course !== plotted) return () => {};
      moment = session.inspectCourse(elapsed);
      wake();
      return () => { moment = undefined; wake(); };
    },
    previewRoute(canvas, course, layout) {
      routeInspection = routePreview(canvas, course, session.ship.epoch, session.name, wake, layout, profile().figures);
      wake();
      return () => {
        routeInspection?.dispose();
        routeInspection = undefined;
        last = 0;
        atMs = Date.now();
        wake();
      };
    },
    showPaths(paths) {
      sidePaths = paths;
      wake();
    },
    destinations() {
      // The flight itself knows of a plan dropped a moment ago. The view hears of it a little later.
      if (!planning() || !session.nav.planning) {
        if (!['parked', 'arrived'].includes(s().phase)) return changeSheet('course');
        plot();
      }
      navigation(true);
    },
    picking: () => planning() && open(),
    redrive,
    transit: () => (canFrameRoute() ? showTransfer : undefined),
    watchArrival: () => { if (canFrameRoute() && !planning() && !preview()) framePhase('Arrival'); },
    redraw: () => wake(),
    watchShip: () => { if (!planning() && !preview()) framePhase('Ship'); },
    film: (shot) => view?.film(shot),
    onRoute: routeLens,
    onShip: () => mode() === 'ship' && !routeLens(),
    preview,
    phaseLabel,
    leg: flightLeg,
    tell,
    reset: resetFlight,
  };
  const resetButton = () => (
    <button class="sd-reset" aria-haspopup="dialog" onClick={() => resetDialog.showModal()}>
      <Glyph name="reset" size={14} /> Reset flight
    </button>
  );

  onSettled(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) setFollowFlight(false);
    if (props.admiral) {
      try { encounter.setUnits(distanceUnit(localStorage.getItem(distanceKey))); }
      catch { /* Storage is optional for private sessions. */ }
    }
    atMs = Date.now();
    // Each ship keeps her own orders book. Aurora's is the one there always was.
    useFleetBook(profile().ordersKey);
    session = store.open(navigationUpdated, atMs);
    session.nav.compareAll(comparing());
    // Ships and stations are plotted from the command decks only.
    if (!props.unified) session.nav.offers = undefined;
    setTraffic(session.fleet);
    setPlant(session.systems);
    // The local physics step owns equipment time during Admiral operations.
    const updateMarkets = () => {
      const now = Date.now();
      if (session.syncMarkets(now)) {
        setTraffic(session.fleet);
        store.write(session, atMs);
      }
      if (jobsAt() || tactical()) setTrafficTime(now);
      if (
        tactical() &&
        hub() &&
        showTraffic() &&
        !formation() &&
        !preview() &&
        !facility() &&
        !outpost() &&
        !jobsAt() &&
        !exchangeOpen()
      )
        wake();
    };
    const stopOrders = openFleetBook().subscribe(() => {
      updated = true;
      wake();
    });
    const watch = window.setInterval(() => {
      if (document.hidden) return;
      updateMarkets();
      // A deployed ship's battle runs on its own clock, and a paused
      // exercise holds the parties and the fires with it.
      if (!carrierClock.active && !encounter.remote() && !encounter.held()) advanceEquipment(0.25);
    }, 250);
    const compact = matchMedia('(max-width: 950px), (max-height: 600px)');
    const updateSize = () => {
      setSmallScreen(compact.matches);
      setBattlePane(undefined);
    };
    updateSize();
    compact.addEventListener('change', updateSize);
    if (liveDeck()) setSortieSpeed(1);
    if (
      liveDeck() ||
      session.ship.phase !== 'parked' ||
      (session.berth && enclosed(session.dockAt(session.berth)))
    )
      setFlights(securedFlights);
    if (props.unified) {
      session.cinematic = false;
      setFolded(true);
    } else if (session.cinematic) setMode('cinematic');
    publish();
    if (props.admiral) {
      store.checkpointBattles = () => encounter.checkpoint(openFleetBook().intercepts(session.ship.clock.elapsed));
      // Let the restored grid and wing settle before rebuilding flight rigs.
      queueMicrotask(() => {
        if (dead) return;
        encounter.restore(store.battles);
        if (encounter.wasRetired()) tell('A saved engagement could not be restored · Your flight is safe');
        // A direct visit opens on the ship. Keep explicit Operations links.
        if (hasDock() && new URLSearchParams(location.search).get('board') === 'operations')
          changeSheet('operations');
      });
    }
    wake();
    const checkpoint = () => {
      if (patrolRun()) endPatrolRun();
      else store.write(session, routeInspection || encounter.remote() ? Date.now() : atMs);
    };
    const visibility = () => {
      last = 0;
      // A hidden page is caught up in one step when it returns. Not with the drive lit.
      if (document.hidden) helmBurn();
      if (document.hidden) checkpoint();
      else {
        updateMarkets();
        wake();
      }
    };
    // The words on the deck come first. The view is built behind them in small parts, so that a tap is answered.
    const engine = Promise.all([import('~/engine/ship-view'), import('~/engine/ship-view-parts'), props.hull?.()]);
    drawn()
      .then(() => engine)
      .then(async ([{ shipView }, { shipViewParts }, hull]) => {
        await inTurns(shipViewParts(hull, snapshot()?.local), () => dead);
        if (dead) return;
        view = shipView(
          canvas,
          frame,
          beacon,
          scope,
          readout,
          wake,
          camera,
          pickContact,
          setPerspective,
          setZoomHint,
          (next) => {
            measured = next;
            setScale(next);
          },
          setFormation,
          () => setSurface(false),
          (bays) => board(bays ? { level: 'deck', deck: 1 } : { level: 'stack' }),
          props.unified,
          props.admiral,
          setPanning,
          props.unified ? aimOnChart : undefined,
          hull,
          setAstray,
        );
        const params = new URLSearchParams(location.search);
        const follow = params.get('follow');
        const ship = props.unified && follow && (shipOf(follow) ?? earthFleet.find((c) => c.hull === follow));
        if (ship && fleetObserver(s(), ship)) followFleet(ship, true);
        // The address may carry the range she was read at: back from an article, the chart is as it was left.
        if (props.admiral && params.has('zoom')) {
          const zoom = Number(params.get('zoom'));
          requestAnimationFrame(() => {
            const levels = scale()?.admiral?.levels;
            if (!dead && levels && zoom >= 0 && zoom <= levels.length - 1) view?.zoomStop(zoom, false);
          });
        }
        // A phone would stand still while its first picture is prepared.
        if (props.opening) {
          await view.ready();
          await inTurns(view.upload(), () => dead);
        }
        if (dead) return;
        wake();
        await drawn();
      })
      .catch(() => {
        if (!dead) {
          setFallback(true);
          wake();
        }
      })
      .then(() => {
        setSeen(true);
        if (!dead && desks === laterDesks) forgetDesks = fetchDesks();
      });
    const key = (event: KeyboardEvent) => {
      if (orbitAction) return;
      if (event.target instanceof Element && event.target.closest('dialog.bc')) return;
      if (engaged() && (event.code === 'Comma' || event.code === 'Period')) return clockKey(event);
      if (freeView()) {
        if (event.code === 'Space' && engaged() && event.target instanceof HTMLCanvasElement) {
          event.preventDefault();
          if (!event.repeat) encounter.toggle();
        }
        if (event.key === 'Escape') closeFreeView();
        return;
      }
      if (
        instrument() ||
        battleMap() ||
        jobsAt() ||
        exchangeOpen() ||
        industryOpen() ||
        manageOpen() ||
        systemsOpen() ||
        resetDialog?.open ||
        mineOpen() ||
        outpost() ||
        facility() ||
        inside() ||
        visiting() ||
        watching() ||
        exercise() ||
        strike()
      ) {
        if (!visitCamera() || event.code !== 'Tab' || tray() !== 'zoom') return;
      }
      if (event.code === 'Tab' && props.frame && tray() === 'zoom')
        return tabThroughFan(event, frame.parentElement?.querySelector<HTMLElement>('[data-tool=view]'), frame.parentElement?.querySelector<HTMLElement>('.ad-options'));
      if (event.code === 'Escape' && tray()) {
        const opener = tray() === 'ship' ? '.am-ship' : tray() === 'clock' ? '.am-clock' : props.frame ? '[data-tool=view]' : '.am-scale';
        setTray(undefined);
        frame.parentElement?.querySelector<HTMLButtonElement>(opener)?.focus();
        return;
      }
      if (event.code === 'Escape' && (pickedPlace() || picked())) {
        pinContact();
        return letGo();
      }
      if (spaceLayer()) {
        if (event.code === 'Escape') closeMap();
        return;
      }
      if (hasDock() && event.code === 'Escape' && (open() || sheet() || panel())) {
        if (open()) setOpen(false);
        else if (panel()) setPanel(false);
        else if (panels.last()) goBack();
        else {
          frame.parentElement?.querySelector<HTMLButtonElement>('.sd > [data-tool][aria-expanded=true], .am-tools [aria-expanded=true], .am-shortcuts [aria-expanded=true], .am-ship')?.focus();
          changeSheet();
        }
        wake();
        return;
      }
      if (event.code === 'Escape' && battlePane()) {
        setBattlePane(undefined);
        return;
      }
      if (event.code === 'Escape' && gridOrders.editing()) return gridOrders.editGroup();
      if (event.code === 'Escape' && gridOrders.boxing()) return gridOrders.box();
      if (event.code === 'Escape' && (gridOrders.draft() || gridOrders.key())) {
        if (gridOrders.draft()) gridOrders.clear();
        else gridOrders.cancel();
        return;
      }
      if (event.code === 'Escape' && encounter.armed()) {
        encounter.arm();
        return;
      }
      if (event.code === 'Escape' && encounter.drawer()) {
        encounter.open(undefined);
        return;
      }
      if (
        props.admiral &&
        !fallback() &&
        !event.altKey &&
        !event.metaKey &&
        !event.ctrlKey &&
        !(event.target instanceof HTMLElement && event.target.closest('input,select,textarea,[contenteditable]'))
      ) {
        if (event.code === 'KeyH' && hasDock() && !event.shiftKey) {
          event.preventDefault();
          if (!event.repeat) toggleHelm();
          return;
        }
        // In hand, the burn keys are hers before they are the chart's or a board's.
        if (helmShown() && helmKey(event)) return;
        if (localFleet() && !encounter.drawer() && view?.map?.key(event.code, true, event.shiftKey)) {
          event.preventDefault();
          return;
        }
        if (!event.repeat && (event.code === 'KeyN' || event.code === 'KeyT')) {
          event.preventDefault();
          toggleOverlay(event.code === 'KeyN' ? 'navigation' : 'tactical');
          return;
        }
        if ((event.code === 'Backspace' || (event.code === 'Escape' && panels.last())) && (panels.last() || previousView())) {
          event.preventDefault();
          if (!event.repeat) goBack();
          return;
        }
        if (!event.repeat && hasDock() && !focused() && ['KeyG', 'KeyB', 'KeyC', 'KeyE', 'KeyM'].includes(event.code)) {
          event.preventDefault();
          toggleBoard(
            event.code === 'KeyG'
              ? 'operations'
              : event.code === 'KeyB'
                ? 'threats'
                : event.code === 'KeyC'
                  ? 'contracts'
                  : event.code === 'KeyE'
                    ? 'economy'
                    : 'story',
          );
          return;
        }
      }
      if (showOrders() && event.code === 'Escape' && !focused()) return toggleOrders();
      if ((engaged() || topMap()) && !focused()) {
        if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
        const el = event.target instanceof HTMLElement ? event.target : undefined;
        if (event.code === 'Escape') {
          toggleBattle();
          return;
        }
        if (el?.closest('input,select,textarea')) return;
        if (event.code === 'KeyT') tacticalMode();
        else if (event.code === 'KeyF') {
          if (panning()) view?.map?.follow();
          else encounter.refocus();
        } else if (event.code === 'Space' && !el?.closest('button,a')) {
          event.preventDefault();
          encounter.toggle();
        }
        return;
      }
      if (
        (event.code === 'KeyF' || (event.code === 'KeyD' && canShowDynamics())) &&
        !event.repeat &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !(event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable]'))
      ) {
        event.preventDefault();
        if (event.code === 'KeyD') toggleDynamics();
        else toggleFocus();
      }
      if (event.key === 'Escape') {
        if (helmShown()) {
          // One thing at a time: the drive, then the target, then the helm itself.
          if (session.ship.freeFlight?.burn) helmBurn();
          else if (backLabel()) goBack();
          else if (helmAim()) aimHelm();
          else if (swinging()) putSwingBy();
          else closeHelm();
        } else if (picked()) letGo();
        else if (hasDock() && !focused() && !preview() && backLabel()) goBack();
        else if (focused()) toggleFocus();
        else if (menuOpen()) setMenuOpen(false);
        else if (open()) setOpen(false);
        else if (panel()) {
          setPanel(false);
          wake();
        } else if (detailsOpen()) setDetailsOpen(false);
        else if (consoleClock() && !fallback()) camera(returnView);
        else if (followingShip() || escort()) flagship();
        else if (routeLens()) camera('navigation');
        else if (vectors()) toggleDynamics();
        else if (surface()) {
          setSurface(false);
          wake();
        } else if (cinematic()) camera('ship');
        else if (inspecting() && !preview()) dismissRendezvous();
        else if (preview() || (planning() && s().phase !== 'parked')) cancel();
        else camera(solar() ? 'navigation' : navigating() ? 'tactical' : 'ship');
      }
      if (
        event.code === 'Space' &&
        !event.repeat &&
        (!planning() || encounter.sharedClock()) &&
        !(event.target instanceof HTMLElement && event.target.closest('button, input, select, a'))
      ) {
        event.preventDefault();
        if (parked() || docked()) toggleOrbit();
        else pause();
      }
      clockKey(event);
    };
    // Comma and full stop step the clock slower and faster, wherever it shows.
    const clockKey = (event: KeyboardEvent) => {
      if (event.code !== 'Comma' && event.code !== 'Period') return;
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return;
      if (event.target instanceof HTMLElement && event.target.closest('input, select, textarea, [contenteditable]'))
        return;
      event.preventDefault();
      stepClock(event.code === 'Period' ? 1 : -1);
    };
    const release = (event: KeyboardEvent) => {
      helmKeyUp(event);
      view?.map?.key(event.code, false);
    };
    // A window that loses the keyboard never hears the key come up.
    const stopMap = () => {
      helmBurn();
      view?.map?.stop();
    };
    if (props.admiral) {
      window.addEventListener('keyup', release);
      window.addEventListener('blur', stopMap);
    }
    window.addEventListener('keydown', key);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', checkpoint);
    window.addEventListener('pageshow', wake);
    return () => {
      dead = true;
      forgetDesks?.();
      clearTimeout(huntFade);
      clearTimeout(newsFade);
      clearTimeout(helmFade);
      stopOrders();
      window.clearInterval(watch);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', checkpoint);
      window.removeEventListener('pageshow', wake);
      compact.removeEventListener('change', updateSize);
      checkpoint();
      window.removeEventListener('keyup', release);
      window.removeEventListener('blur', stopMap);
      window.removeEventListener('keydown', key);
      cancelAnimationFrame(request);
      clearTimeout(resting);
      session.nav.stopWorker();
      view?.dispose();
    };
  });

  const focusedUnit = () =>
    props.admiral && encounter.enabled() && encounter.sharedClock() && !encounter.hud().focus.flagship && !s().planning
      ? encounter.hud().focus
      : undefined;
  const instrumentState = createMemo(() => {
    const status = snapshot();
    if (!status || !instrument()) return status;
    const unit = focusedUnit();
    if (!unit?.track) return status;
    const { state, reference, acceleration } = unit.track;
    return {
      ...status,
      state,
      reference,
      burn: unit.load,
      phase: 'coasting' as const,
      motion: { ...status.motion, acceleration },
      freeFlight: undefined,
      course: null,
      local: null,
      departure: null,
      destination: null,
    };
  });
  const instrumentFrame = () => referenceFrame(instrumentState()!, reference());
  const speedInstrument = () => (
    <SpeedView
      initialMode={instrument()}
      status={instrumentState()!}
      live={
        focusedUnit()
          ? { name: focusedUnit()!.name, remaining: (focusedUnit()!.dv ?? 0) / 1000, orbit: encounter.hud().orbit }
          : free()
            ? {
                name: her(),
                remaining: availableDeltaV(s().fuel, s().mass),
                orbit: flightPath()?.orbit,
                spent: availableDeltaV(s().freeFlight!.startFuel, s().mass) - availableDeltaV(s().fuel, s().mass),
              }
            : undefined
      }
      epoch={session.ship.epoch}
      reference={instrumentFrame()}
      automatic={!reference() || reference() === 'auto' || reference() !== instrumentFrame()}
      select={(id) => {
        setReference(id);
        wake();
      }}
      seek={seekPreview}
    />
  );
  // What the command column on /vessel may ask of the deck. The column decides
  // what to offer. The deck keeps the session, the camera and Aurora's actions.
  const some = (when: unknown, ...orders: DeckOrder[]) => (when ? orders : []);
  const stationOrders: Record<StationKey, () => DeckOrder[]> = {
    helm() {
      const course = s().course;
      const goal = s().destination?.port.name;
      const atPort = s().phase === 'parked' || s().phase === 'arrived';
      const go: DeckOrder = {
        name: onRun() ? 'Recover Petrel' : 'Execute course',
        glyph: 'right',
        state: goal,
        hold: course ? undefined : s().error || 'Calculating transfer',
        run: execute,
      };
      return [
        ...some(props.admiral, {
          name: 'Take the helm',
          glyph: 'compass' as const,
          state: session.ship.freeFlight ? 'In hand' : 'Cast off, burn, dock',
          on: helmOpen(),
          leaves: true,
          run: () => openHelm(),
        }),
        ...some(
          planning(),
          go,
          { name: 'Preview course', glyph: 'forward', hold: course ? undefined : 'No course yet', leaves: true, run: pause },
          { name: 'Choose destination', glyph: 'radar', state: goal, run: () => navigation(true) },
          ...some(s().phase !== 'parked', { name: 'Cancel plan', glyph: 'close', run: cancel }),
        ),
        ...some(preview(), go, { name: 'Exit preview', glyph: 'close', run: cancel }),
        ...some(!s().planning, {
          name: docked() ? 'Plot next course' : atPort ? 'Plot course' : 'Replan',
          glyph: 'route',
          state: atPort ? undefined : goal,
          run: plot,
        }),
        ...some(atPort && !preview(), {
          name: 'Orbit clock',
          glyph: 'clockwise',
          state: s().paused ? 'Held' : 'Running',
          on: !s().paused,
          run: toggleOrbit,
        }),
        ...some(!atPort && !s().planning, {
          name: s().paused ? 'Resume flight' : 'Pause flight',
          glyph: 'clockwise',
          state: s().paused ? 'Paused' : phaseLabel(),
          run: pause,
        }),
        ...some(docked() && profile().freeFuel, {
          name: 'Refuel',
          glyph: 'industry',
          state: percent(s().fuel),
          hold: canRefuel() ? undefined : 'Tank full',
          run: refuel,
        }),
        {
          name: 'Flight dynamics',
          glyph: 'evade',
          state: 'Bow, thrust, velocity',
          on: vectors(),
          hold: canShowDynamics() ? undefined : 'Ship view only',
          leaves: true,
          run: toggleDynamics,
        },
        { name: 'Velocity frames', glyph: 'trends', state: speed().value + ' ' + speed().unit, run: () => camera('speed') },
        { name: 'Course chart', glyph: 'route', hold: course ? undefined : 'No course', run: () => camera('course') },
        { name: 'Reset flight', glyph: 'reset', state: 'Start over', run: () => resetDialog.showModal() },
      ];
    },
    tactical: () => [
      {
        name: engaged() ? 'Hide battle' : encounter.inBattle() ? 'Return to battle' : 'Battle stations',
        glyph: 'focus',
        state: encounter.inBattle() ? encounter.hud().result || encounter.status() : 'Drill',
        on: engaged(),
        leaves: true,
        run: toggleBattle,
      },
      {
        name: plant().off.includes('shield') ? 'Raise shields' : 'Lower shields',
        glyph: 'shield',
        state: grid().rows.shield.online
          ? Math.floor(grid().shield) + '% · ' + grid().rows.shield.power + ' PU'
          : grid().rows.shield.status,
        hold: preview() ? 'Course preview' : loads().eagles || loads().petrels ? 'Flight in progress' : undefined,
        run: toggleField,
      },
      { name: 'Shield drill', glyph: 'shield', state: 'Simulation', run: () => showStrike('Plasma hit', grid()) },
      { name: 'Weapons drill', glyph: 'radar', state: 'Simulation', run: () => drill() },
      {
        name: 'Fleet in orbit',
        glyph: 'orbit',
        state: earthFleet.length + ' contacts',
        leaves: true,
        run() {
          setHost('earth');
          showOrbits();
        },
      },
    ],
    flight() {
      const hold = canFly()
        ? undefined
        : inYard()
          ? 'Move to Arm A or Arm B'
          : preview()
            ? 'Course preview'
            : 'Secured for transit';
      return [
        // The Admiral flies the wing by squadron. The pilot's deck keeps its four duty fighters.
        ...(props.admiral
          ? squadronRoll().map((sq): DeckOrder => ({
              name: squadronOrder(sq),
              glyph: 'ship',
              state: squadronNote(sq),
              hold,
              run: () => dispatchSquadron(sq.index),
            }))
          : []),
        ...some(!props.admiral || !!flights().eagles.live, {
          name: flightLabel(flights(), 'eagles'),
          glyph: 'ship',
          state: props.admiral
            ? complement('eagles')
            : plant().wing === 'eagle'
              ? '4 Eagles'
              : '4 ' + wingName[plant().wing],
          hold,
          run: () => dispatch('eagles'),
        }),
        ...some(!assigned(), {
          name: flightLabel(flights(), 'petrels'),
          glyph: 'rocket',
          state: '2 Petrels',
          hold,
          run: () => dispatch('petrels'),
        }),
        {
          name: onRun() ? 'Track ' + callSign(firstActive()) : 'Cargo shuttle',
          glyph: 'rocket',
          state: onRun() ? traffic().shuttles.filter(away).length + ' active' : 'Trade',
          hold,
          run: openShuttle,
        },
        {
          name: 'Cargo hold',
          glyph: 'layers',
          state: traffic().hold.filter(Boolean).length * podKg + ' kg',
          hold,
          run: () => watchShuttle(true),
        },
        {
          name: 'Belt prospecting',
          glyph: 'radar',
          state: s().industry.sorties.length
            ? s().industry.sorties.length + ' away'
            : ready(s().industry, 'scout') + ready(s().industry, 'harvester') + ' craft ready',
          run: () => openIndustry('Prospecting'),
        },
        {
          name: 'Real-time flights',
          glyph: 'clockwise',
          state: flightRate() === 1 ? 'On · 1×' : 'Off · ' + flightRate() + '×',
          on: flightRate() === 1,
          run: () => setSortieSpeed(flightRate() === 1 ? timeCompression : 1),
        },
        { name: 'Inspect bays', glyph: 'focus', state: 'B deck', run: () => view?.inspectDeck() },
        {
          name: 'Fighter hangar',
          glyph: 'rocket',
          state: wingName[plant().wing],
          run: () => inspect(fighters.find((f) => f.hull === plant().wing)),
        },
      ];
    },
    systems: () => [
      {
        name: 'Ship systems',
        glyph: 'layers',
        state: grid().faults.length
          ? grid().faults.length + (grid().faults.length === 1 ? ' alert' : ' alerts')
          : grid().used + ' / ' + grid().capacity + ' PU',
        run: () => showSystems(grid().faults[0] ?? 'r1'),
      },
      {
        name: 'Damage control',
        glyph: 'flame',
        state: plant().casualties.length
          ? plant().casualties.length + (plant().casualties.length === 1 ? ' casualty' : ' casualties')
          : 'Parties ready',
        leaves: true,
        run: showDamage,
      },
      {
        name: 'Fabricator bays',
        glyph: 'industry',
        state: s().industry.bays.filter(Boolean).length + ' of ' + s().industry.bays.length + ' working',
        run: () => openIndustry('Fabrication'),
      },
      { name: 'Enter bridge', glyph: 'compass', state: 'A deck', run: () => board({ level: 'bridge' }) },
      { name: 'Walk the decks', glyph: 'layers', state: 'Interior', run: () => board({ level: 'stack' }) },
      { name: 'Encyclopedia', glyph: 'book', state: '3D models', href: referencePage('aurora') },
    ],
    port() {
      const belt = () => beltSite(s().reference) ?? beltSite('vesta')!;
      return [
        ...some(s().berth, {
          name: 'Docking berth',
          glyph: 'ship',
          state: s().berth && berthNames[dockAt(s().berth!)],
          run: () => inspect(s().berth, 'Yard', true),
        }),
        ...some(destinationPort(), {
          name: 'Arrival berth',
          glyph: 'orbit',
          state: destinationPort() && destinationPort()!.name + ' · ' + berthNames[dockAt(destinationPort()!)],
          run: () => inspect(destinationPort(), 'Yard', true),
        }),
        {
          name: 'Trade & upgrades',
          glyph: 'orbit',
          state: cr(account(traffic(), session.mining).balance),
          run: () => openTrade(),
        },
        ...some(props.admiral || undefined, {
          name: 'Manage',
          glyph: 'station',
          state: localWork() ? localWork() + ' under way' : 'Sites, cargo, stations',
          run: () => openManage(),
        }),
        {
          name: 'Material stores',
          glyph: 'cube',
          state: stored(s().industry).toLocaleString('en-US') + ' kg',
          run: () => openIndustry('Stores'),
        },
        {
          name: !mission() ? 'Job board' : !mission()!.next ? 'Claim reward' : 'Current mission',
          glyph: 'jobs',
          state: mission() ? 'Active' : undefined,
          run: () => showJobs(),
        },
        ...some(docked() && rig(), {
          name: 'Mining rig',
          glyph: 'industry',
          state: rig()?.active ? 'Running' : 'Idle',
          run: () => setMineOpen(true),
        }),
        { name: 'Bases & ports', glyph: 'radar', state: sites.length + ' sites', run: () => visit(sites[0]) },
        {
          name: 'Orbital facilities',
          glyph: 'station',
          state: '3D',
          run: () => inspect(s().local?.port ?? facilitiesFor(s().reference)[0]),
        },
        {
          name: 'Mining fleet',
          glyph: 'industry',
          state: belt().name,
          run: () => inspect(orbitalPort(belt().id, belt().slot)),
        },
      ];
    },
  };
  // A right-click on the fleet chart, for the command column to turn into an
  // order. A battle and the local wing keep the right button for their moves.
  let hearAim: ((aim: ChartAim) => void) | undefined;
  // A ship on the chart for Aurora to fly to. Her Helm quotes the flight.
  let hearCourse: ((to: string) => void) | undefined;
  function aimOnChart(aim: ChartAim) {
    if (!hearAim || !navigating() || engaged() || showOrders() || focused() || preview()) return false;
    hearAim(aim);
    return true;
  }
  // Aurora's own flight to a ship or a station of the world she circles.
  // Why she cannot go just now, whatever the course.
  function passageHold() {
    if (preview()) return 'Leave the course preview first';
    if (departure()) return 'Finish the recovery first';
    if (onRun()) return 'Recover the cargo shuttles first';
    if (encounter.patrol()) return 'Stand down in CAC before taking the helm';
    if (encounter.sharedClock()) return 'Not while the battle clock runs';
    return gameHold() ?? preflight(s().drive)?.reason;
  }
  function flyTo(to: string) {
    const hold = passageHold();
    if (hold) return hold;
    settle();
    return sendPassage(to);
  }
  function sendPassage(to: string) {
    carrierClock.release(session);
    const quote = session.flyTo(to);
    if (!quote.ok) return quote.reason;
    if (props.admiral) encounter.reset();
    setOrdersOpen(false);
    setRendezvous(false);
    setOpen(false);
    setPreview(false);
    refresh();
  }
  // What Aurora should be ready for where she lies. The zone is read from her
  // distance from the Sun, and the standing from who works the world she circles.
  const watch = createMemo(
    () => {
      const now = snapshot();
      if (!now) return;
      const host = now.orbit?.host;
      return watchAt(
        Math.hypot(...now.state.position) / AU_KM,
        host && { name: host.name, muster: harbour(now).muster(host.id) },
      );
    },
    { equals: (a, b) => a?.title === b?.title && a?.detail === b?.detail && a?.threat === b?.threat },
  );
  // What the flight to a ship or a station would take, or why she cannot go.
  function quotePassage(to: string): PassageQuote {
    const hull = shipOf(to);
    if (hull && hasDock() && authorityFor(hull) === 'hostile' && !session.helmTarget(to)) {
      return { ok: false, to, reason: 'No track · occluded or out of range' };
    }
    const quote = session.quotePassage(to);
    const hold = passageHold();
    return hold && quote.ok ? { ok: false, to, name: quote.name, reason: hold } : quote;
  }
  const command: VesselDeck = {
    watch,
    alarm: () => {
      const level = threats()?.condition;
      return level === 'warning' || level === 'contact' ? conditions[level].word : undefined;
    },
    passage: { quote: quotePassage, fly: flyTo, review: to => {
      if (!hasDock() || !session.helmTarget(to) || preview() || observer()) return false;
      rememberPanel();
      openHelm(to);
      return true;
    } },
    onAim: (hear) => (hearAim = hear),
    onCourse: (hear) => (hearCourse = hear),
    armAim: (on) => view?.armAim(on),
    repaint: wake,
    status: s,
    followed: followingShip,
    follow: (ship) => followFleet(ship),
    flagship: (close) => flagship(close),
    inspect: (ship) => inspect(ship),
    station() {
      const site = !preview() && s().berth;
      if (site) return site.name + ' · ' + berthNames[dockAt(site)];
      const passage = !preview() && s().passage;
      if (passage && passage.hardDock) return (passage.state === 'keeping' ? 'Docked with ' : 'Docking with ') + passage.name;
      if (passage) return passage.state === 'keeping' ? beside(passage) : 'Bound for ' + passage.name;
      return preview() ? 'Course preview' : phaseLabel() + (s().orbit && parked() ? ' · ' + s().orbit!.host.name : '');
    },
    doing() {
      const passage = !s().planning && s().passage;
      const goal = s().plot?.name || (s().destination?.port.name ?? (passage ? passage.name : undefined));
      const to = goal ? ' to ' + goal : '';
      if (preview()) return 'Previewing the course' + to;
      if (planning()) return s().course ? 'Course plotted' + to + '. Not yet executed' : 'Choosing a destination';
      if (passage && passage.state === 'keeping')
        return passage.to.startsWith('station/')
          ? 'Standing off ' + passage.name + ' · ' + passage.range!.toFixed(1) + ' km'
          : 'In company with ' + passage.name + ' · ' + passage.range!.toFixed(1) + ' km astern';
      if (passage && s().state.elapsed < passage.departure!)
        return 'Waiting for a clear run to ' + passage.name + ' · burn in ' + figures().left(passage.departure! - s().state.elapsed);
      if (passage)
        return phaseLabel() + ' to ' + passage.name + ' · ' + figures().left(passage.arrival! - s().state.elapsed) + ' left';
      if (docked()) return rig()?.active ? 'Docked. Mining rig running' : 'Docked. Awaiting orders';
      if (parked()) return 'Holding orbit. Awaiting orders';
      const left = s().course ? ' · ' + figures().left(s().course!.arrival - s().state.elapsed) + ' left' : '';
      return phaseLabel() + to + left;
    },
    readings: () => [
      { name: 'Speed vs ' + frameName(), value: speed().value, unit: speed().unit, run: () => camera('speed') },
      { name: 'Fuel', value: percent(s().fuel) },
      {
        name: 'Systems',
        value: grid().faults.length ? String(grid().faults.length) : String(grid().used),
        unit: grid().faults.length ? (grid().faults.length === 1 ? 'alert' : 'alerts') : 'PU',
        alert: !!grid().faults.length || !grid().air,
        run: () => showSystems(grid().faults[0] ?? 'r1'),
      },
    ],
    orders: (key) => stationOrders[key](),
    toggleClock() {
      if (s().phase === 'parked' || s().phase === 'arrived') toggleOrbit();
      else if (!s().planning) pause();
    },
    setRate,
    previewing: preview,
    // The chart is a view of the whole orbit. The hull in hand stays in
    // hand, so her orders can be read and run while the chart shows them.
    chart() {
      const ship = followingShip();
      setHost('earth');
      showOrbits();
      if (ship) setFollowingShip(ship);
    },
    charting: navigating,
    // The column goes away mid-run. Put the captain's clock in the save now,
    // before the next deck opens it, and publish nothing on the way out.
    handBack(rate, held) {
      settle();
      session.ship.clock.rate = rate;
      if (held) session.ship.clock.paused = true;
      store.write(session, atMs);
    },
    refresh: () => refresh(false),
  };
  // ── The helm in hand ──────────────────────────────────────────────────
  // The captain casts off, burns along her orbit and docks again from the
  // main view. The session flies it. The deck keeps the keys, the clock and
  // the holds every other flight has.
  let helmDue = 0;
  let helmFade = 0;
  let helmKeyHeld: string | undefined;
  function sayHelm(text?: string) {
    clearTimeout(helmFade);
    setHelmSays(text);
    if (text) helmFade = window.setTimeout(() => setHelmSays(undefined), 6000);
  }
  // Why the helm cannot be worked by hand just now, whatever is asked of it.
  function helmHold(g: number = helmThrottles[helmThrottle()].g, course?: Course) {
    if (preview()) return 'Leave the course preview first';
    if (departure()) return 'Finish the recovery first';
    if (onRun()) return 'Recover the cargo shuttles first';
    if (encounter.patrol()) return 'Stand down in CAC before taking the helm';
    if (encounter.sharedClock()) return 'Not while the battle clock runs';
    return gameHold(course) ?? preflight(g)?.reason;
  }
  // The ships and stations she could be flown at, and what the flight to the one picked would take.
  function readHelm(to = helmAim()) {
    const under = !session.ship.freeFlight && !!session.ship.course && session.ship.phase !== 'arrived';
    // Everything within the helm's horizon, nearest first: her own world's, then the worlds beyond.
    setHelmTargets(
      session.navContacts().map(({ to, name, kind, near, worldName, range }) => ({
        to, name, kind, range: [s().watch?.tracks.get(to)?.source, helmDistance(range)].filter(Boolean).join(' · '),
        group: near ? (kind === 'ship' ? 'Ships' : 'Stations') : 'Around ' + spoken(worldName),
      })),
    );
    const aim = to && session.helmTarget(to);
    setHelmQuote(aim && !aim.far && !aim.traffic && !under && !session.ship.state.impact ? quotePassage(aim.to) : undefined);
  }
  function openHelm(to?: string) {
    if (!props.admiral) return;
    setApproachOrder(undefined);
    if (showOrders()) dismissOrders();
    if (sheet() || panel() || open() || tray()) changeSheet();
    letGo();
    setHelmOpen(true);
    if (to) pinContact(to);
    sayHelm();
    readHelm(to ?? helmAim());
    wake();
  }
  function closeHelm() {
    setApproachOrder(undefined);
    helmBurn();
    putSwingBy();
    setHelmOpen(false);
    sayHelm();
    canvas.focus({ preventScroll: true });
    wake();
  }
  function toggleHelm() {
    if (helmShown()) closeHelm();
    else takeStation('Helm');
  }
  function aimHelm(to?: string) {
    pinContact(to);
    if (to) readHelm(to);
    wake();
  }
  function helmCastOff() {
    const hold = helmHold() ?? session.castOffHold();
    if (hold) return sayHelm(hold);
    settle();
    carrierClock.release(session);
    const refused = session.castOff();
    if (refused) return sayHelm(refused);
    encounter.reset();
    setOrdersOpen(false);
    setRendezvous(false);
    setOpen(false);
    sayHelm();
    refresh();
    readHelm();
  }
  // Freeze the actual state. The original course is still live until a
  // validated replacement is explicitly flown, even halfway through a burn.
  function editApproach() {
    const { ship } = session;
    if (ship.freeFlight?.waypoint || encounter.sharedClock()) return sayHelm('Finish the local order first.');
    settle();
    helmBurn();
    ship.clock.paused = true;
    setApproachOrder(helmApproachOrder(ship));
    refresh();
  }
  function flyApproach(course: Course) {
    const { ship, nav } = session;
    const hold = helmHold(course.drive, course);
    if (hold) return hold;
    if (!ship.clock.paused || !ship.execute(course)) return 'Ship moved. Reopen Approach to calculate again.';
    nav.clear();
    nav.onward = undefined;
    carrierClock.release(session);
    encounter.reset();
    setOrdersOpen(false);
    setRendezvous(false);
    setOpen(false);
    aimHelm();
    closeHelm();
    refresh();
  }
  // Light the drive along a direction of her orbit, or with nothing, cut it.
  function helmBurn(axis?: BurnAxis) {
    helmKeyHeld = axis && helmKeyHeld;
    if (!axis) {
      if (!session.ship.freeFlight?.burn) return;
      settle();
      session.burn();
      return refresh();
    }
    const g = helmThrottles[helmThrottle()].g;
    const hold = helmHold(g) ?? session.burnHold();
    if (hold) return sayHelm(hold);
    settle();
    const refused = session.burn({ axis, g });
    sayHelm(refused);
    refresh(false);
  }
  function helmKey(event: KeyboardEvent) {
    if (approachOrder()) return false;
    if (event.code === 'KeyX') {
      event.preventDefault();
      if (!event.repeat) helmBurn();
      return true;
    }
    const axis = burnAxes.find((item) => burnKeys[item].code === event.code);
    const flight = session.ship.freeFlight;
    if (!axis || !flight || flight.waypoint) return false;
    event.preventDefault();
    if (event.repeat) return true;
    if (helmLatch() && flight.burn?.axis === axis) helmBurn();
    else {
      helmBurn(axis);
      helmKeyHeld = event.code;
    }
    return true;
  }
  function helmKeyUp(event: KeyboardEvent) {
    if (event.code !== helmKeyHeld) return;
    helmKeyHeld = undefined;
    if (!helmLatch()) helmBurn();
  }
  function setThrottle(index: number) {
    setHelmThrottle(index);
    // A burn in hand takes the new setting at once.
    const burn = session.ship.freeFlight?.burn;
    if (burn) {
      settle();
      session.burn({ axis: burn.axis, g: helmThrottles[index].g });
      refresh(false);
    }
  }
  // Bring her in by hand from close by, or have the helm fly her there.
  function helmAct() {
    const to = helmAim();
    const target = to && session.helmTarget(to);
    if (!to || !target || target.traffic) return;
    if (target.far) {
      // One of another world: a course to that world is plotted, with her as the
      // last of the way. Plotted, the same button flies it.
      const status = s();
      if (status.planning && status.target === target.host && status.call === to && status.course) return execute();
      plan(target.host, undefined, undefined, to);
      helmLook('reach');
      return readHelm();
    }
    if (!session.ship.freeFlight || !target.docks || target.window !== 'ready') {
      sayHelm(flyTo(to));
      return readHelm();
    }
    const hold = helmHold();
    if (hold) return sayHelm(hold);
    settle();
    carrierClock.release(session);
    const quote = session.dock(to);
    if (!quote.ok) return sayHelm(quote.reason);
    encounter.reset();
    setOrdersOpen(false);
    setRendezvous(false);
    sayHelm();
    refresh();
    readHelm();
  }
  // Look at the chart another way, or take it out to the whole of the helm's reach.
  function helmLook(eye: HelmEye | 'reach') {
    if (eye !== 'reach') return orient(eye);
    leaving();
    setVesselTarget(undefined);
    setNavigationInk(true);
    view?.zoomKm(HELM_HORIZON_KM);
  }
  // The orbital chart, where the way ahead of her is drawn.
  function helmChart() {
    const orbit = scale()?.admiral?.fits.find((fit) => fit.name === 'Orbit');
    if (!orbit) return;
    setNavigationInk(undefined);
    frameView(orbit);
  }
  // Look at what a burn would do. The clock may be held, so the chart is asked to draw it.
  function helmConsider(axis?: BurnAxis) {
    setHelmConsiders(axis);
    wake();
  }
  // Take the chart out, or in, to one leg of the way ahead.
  function helmLeg(leg: number) {
    const km = session.helmReach(leg);
    if (!km) return;
    setNavigationInk(true);
    view?.zoomKm(km);
  }
  // ── A slingshot from the helm ─────────────────────────────────────────
  // The session works it out, counts it down and keeps her to it. The deck
  // sets the throttle it is planned for and shows the chart it is drawn on.
  const slowedFor: Record<SwingPicture['phase'], string> = {
    seek: 'while the burn is worked out',
    none: 'while you plan',
    plan: 'while you plan',
    wait: 'for the burn',
    burn: 'for the burn',
    touch: 'for the touch-up',
    set: 'for the pass',
    past: 'for the pass',
  };
  let swingShown = false;
  let swingPlan: SwingPicture['plan'];
  function planSwing(ask: Partial<SwingAsk> & { best?: boolean }) {
    let most = 0;
    for (const step of helmThrottles) if (!preflight(step.g)) most = step.g;
    if (!swinging()) {
      // One thing at a time: she is flown at a pass, and not at a ship.
      if (helmAim()) pinContact();
      swingShown = false;
    }
    session.planSwing(ask, most);
    setSwinging(session.swing());
    wake();
  }
  function flySwing(on: boolean) {
    session.flySwing(on);
    if (on && swinging()?.plan?.kind === 'depart') showSwing('orbit');
    setSwinging(session.swing());
    wake();
  }
  function putSwingBy() {
    session.dropSwing();
    setSwinging(undefined);
    swingPlan = undefined;
    wake();
  }
  function readSwing() {
    const picture = session.swing();
    if (!picture && !swinging()) return;
    // However the helm was closed, its plan goes with it.
    if (!helmOpen()) return void putSwingBy();
    setSwinging(picture);
    const plan = picture?.plan;
    if (!plan) return picture;
    // The first plan is shown whole: out of her orbit, past that world and on.
    if (picture.phase === 'plan' && !picture.seeking && !swingShown) {
      swingShown = true;
      if (helmShown()) showSwing('course');
    }
    // Each burn it asks for has a throttle of its own. The captain may still set another.
    if (plan !== swingPlan && (picture.phase === 'wait' || picture.phase === 'touch') && !session.ship.freeFlight?.burn) {
      swingPlan = plan;
      setHelmThrottle(helmThrottles.findIndex((step) => step.g === plan.burn.g));
    }
    return picture;
  }
  function showSwing(what: 'course' | 'orbit') {
    leaving();
    setHost('');
    if (what === 'orbit') return helmChart();
    const km = session.swingReach();
    if (!km) return;
    setNavigationInk(true);
    view?.zoomKm(km);
    wake();
  }
  const split = (text: string) => {
    const at = text.indexOf(' ');
    return at < 0 ? { value: text } : { value: text.slice(0, at), unit: text.slice(at + 1) };
  };
  const pace = (kms: number) =>
    kms < 1 ? (kms * 1000).toFixed(kms < 0.01 ? 1 : 0) + ' m/s' : kms.toFixed(2) + ' km/s';
  const helmView = createMemo((): HelmView | undefined => {
    const status = snapshot();
    if (!status || !helmShown()) return;
    const { ship } = session;
    const flight = ship.freeFlight;
    const down = ship.state.impact;
    const mode: HelmView['mode'] = down
      ? 'down'
      : flight
        ? flight.waypoint
          ? 'bound'
          : 'hand'
        : ship.course && ship.phase !== 'arrived'
          ? 'bound'
          : 'berth';
    const picture = mode === 'hand' ? session.helmPicture() : undefined;
    const fuel = { name: 'Fuel', value: percent(status.fuel) };
    const deltaV = { name: 'Δv left', value: availableDeltaV(status.fuel, status.mass, status.course?.drive).toFixed(1), unit: 'km/s' };
    const said = helmSays();
    const to = helmAim();
    const target = to && mode !== 'down' ? session.helmTarget(to) : undefined;
    const quote = helmQuote()?.to === to ? helmQuote() : undefined;
    let aim: HelmView['aim'];
    if (target) {
      const takes = mode === 'hand' && target.docks && target.window === 'ready';
      const going = status.passage?.to === target.to ? status.passage : undefined;
      const read = session.navLines(target.to);
      // A course to its world, plotted with it as the last of the way and not yet flown.
      const plotted =
        target.far && status.planning && status.target === target.host && status.call === target.to
          ? { course: status.course }
          : undefined;
      const lines: HelmView['readings'] = [];
      if (target.rendezvous !== undefined) lines.push({ name: 'Rendezvous', value: helmDistance(target.rendezvous) });
      if (target.traffic) lines.push({ name: 'Traffic', value: target.traffic });
      else if (target.far) lines.push({ name: 'Circles', value: spoken(target.hostName) });
      if (read?.inclination !== undefined)
        lines.push({
          name: 'Planes',
          value: read.inclination < PLANE_SAME ? 'Same plane' : read.inclination.toFixed(1) + '° apart',
        });
      if (target.far && read?.elevation !== undefined)
        lines.push({
          name: 'Lies',
          value: Math.abs(read.elevation).toFixed(1) + '° ' + (read.elevation >= 0 ? 'above' : 'below') + ' her plane',
        });
      else if (read?.height !== undefined && Math.abs(read.height) >= 1)
        lines.push({ name: 'Off her plane', value: helmHeight(read.height) });
      if (read?.approach)
        lines.push({
          name: 'Nearest',
          value: helmDistance(read.approach.range) + ' in ' + helmTime(read.approach.seconds),
        });
      aim = {
        to: target.to,
        name: target.name,
        range: helmDistance(target.range),
        bearing: bearing(target.bearing),
        lines,
        drift:
          target.speed < 0.0005
            ? 'Holding station'
            : pace(Math.abs(target.closing)) + (target.closing >= 0 ? ' closing' : ' opening'),
        action:
          mode === 'bound' || target.traffic
            ? undefined
            : target.far
              ? plotted
                ? plotted.course
                  ? {
                      kind: 'fly',
                      label: 'Fly the course to ' + spoken(target.hostName),
                      detail:
                        helmTime(plotted.course.arrival - status.state.elapsed) +
                        ' · Δv ' +
                        plotted.course.deltaV.toFixed(2) +
                        ' km/s · then on to ' +
                        target.name,
                    }
                  : undefined
                : {
                    kind: 'plot',
                    label: 'Plot a course to ' + spoken(target.hostName),
                    detail: 'Then on to ' + target.name,
                  }
              : takes
                ? { kind: 'dock', label: 'Dock at ' + target.name, detail: 'By hand · the last of the way' }
                : quote?.ok
                ? {
                    kind: 'fly',
                    label: 'Fly to ' + target.name,
                    detail:
                      (quote.wait > 60 ? 'Burn in ' + helmTime(quote.wait) + ' · ' : '') +
                      helmTime(quote.seconds) +
                      ' · Δv ' +
                      quote.deltaV.toFixed(2) +
                      ' km/s',
                  }
                : undefined,
        note:
          target.traffic ? target.hold : mode === 'bound'
            ? going
              ? going.state === 'keeping'
                ? 'In company'
                : 'Under way to her'
              : props.approach ? 'Change approach to revise this flight.' : 'She answers the helm again when she arrives'
            : target.far
              ? plotted
                ? plotted.course
                  ? 'Plotted. The chart shows the way'
                  : 'Plotting the course'
                : undefined
              : takes
                ? undefined
                : quote && !quote.ok
                  ? quote.reason
                  : undefined,
      };
    }
    // Keep the selected row on the exact epoch of the bearing between list refreshes.
    const listed = helmTargets();
    const base = {
      throttle: helmThrottle(),
      latch: helmLatch(),
      aim,
      targets:
        target && !listed.some((item) => item.to === target.to)
          ? [
              {
                to: target.to,
                name: target.name,
                kind: target.to.startsWith('fleet/') ? ('ship' as const) : ('station' as const),
                range: helmDistance(target.range),
                group: target.far
                  ? 'Around ' + spoken(target.hostName)
                  : target.to.startsWith('fleet/')
                    ? 'Ships'
                    : 'Stations',
              },
              ...listed,
            ]
          : listed.filter(item => item.to !== to || !!aim)
            .map(item => aim?.to === item.to ? { ...item, range: aim.range } : item),
      lost: !target && to ? pin()?.name + ' · Track lost, outside sensor coverage' : undefined,
      reach: HELM_HORIZON_KM.toLocaleString('en-US') + ' km',
      reachMark: HELM_HORIZON_KM / 1e6 + 'M km',
      eye: perspective(),
      onward: [],
      held: status.paused && mode !== 'berth' && mode !== 'down',
      lit: false,
      // Close in on the hull there is no chart to draw the way ahead on.
      // The chart draws the way ahead, and the course and the lines to what she is flown at.
      chart: (mode === 'hand' || !!aim) && !navigating() && !solar(),
    };
    if (mode === 'down')
      return {
        ...base,
        mode,
        place: her() + ' is lost',
        doing: 'Down on ' + spoken(down!),
        readings: [],
        hint: said ?? 'The flight can be started over from Bridge, Helm',
      };
    if (mode !== 'hand' || !picture)
      return {
        ...base,
        mode: mode === 'hand' ? 'bound' : mode,
        place: command.station(),
        doing: command.doing(),
        readings: [deltaV, fuel],
        castOffHold: mode === 'berth' ? (helmHold() ?? session.castOffHold()) : undefined,
        hint:
          said ??
          (mode === 'berth'
            ? (helmHold() ??
              session.castOffHold() ??
              'Cast off to fly her by hand, or pick a ship or a station to fly to')
            : status.paused
              ? 'Clock held'
              : props.approach ? 'Change approach to revise this flight.' : 'She answers the helm again when she arrives'),
      };
    const { orbit, path, host, ahead } = picture;
    const burn = flight!.burn;
    const look = burn ?? considered();
    const whatIf = session.helmWhatIf(considered()) ?? (look && { text: burnNotes[look.axis], note: undefined });
    const lit = !!burn && !status.paused && !flight!.turning && status.fuel > 0;
    const ends = path.marks.find((mark) => mark.kind === 'impact' || mark.kind === 'escape');
    const left = ends ? ' in ' + helmTime(ends.elapsed - status.state.elapsed) : '';
    const onward = ends?.into !== undefined ? ship.gravity.layout.nodes[ends.into].body.name : undefined;
    // A world that goes round this one is met. The greater one is left for.
    const meets = ends?.into !== undefined && ship.gravity.layout.nodes[ends.into].parent === path.host;
    const verdict: HelmView['verdict'] =
      path.end === 'impact'
        ? { tone: 'impact', text: 'Falls to ' + spoken(host.name) + left }
        : path.end === 'escape'
          ? meets
            ? { tone: 'escape', text: 'Meets ' + spoken(onward!) + left }
            : { tone: 'escape', text: 'Leaves ' + spoken(host.name) + (onward ? ' for ' + spoken(onward) : '') + left }
          : orbit.kind === 'orbit'
            ? { tone: 'orbit', text: 'Orbit holds · once round in ' + helmTime(orbit.period) }
            : orbit.kind === 'impact'
              ? { tone: 'impact', text: 'Falls to ' + spoken(host.name) }
              : { tone: 'escape', text: 'On her way out of ' + spoken(host.name) + "'s hold" };
    const swing = swinging();
    const asked = swing?.plan && (swing.phase === 'wait' || swing.phase === 'touch' || (swing.phase === 'burn' && swing.left > 0));
    const doing = burn
      ? status.paused
        ? 'Drive set · ' + burnNames[burn.axis] + ' · ' + burn.g + ' g'
        : flight!.turning
          ? 'Coming about · ' + burnNames[burn.axis]
          : 'Under thrust · ' + burnNames[burn.axis] + ' · ' + burn.g + ' g'
      : 'Coasting · drive dark';
    const hint =
      said ??
      (burn && status.paused
        ? 'Clock held. The drive lights when it runs'
        : burn && flight!.turning
          ? 'Bringing the bow round before the drive lights'
          : lit && status.rate > HELM_BURN_RATE
            ? burnNotes[burn!.axis] +
              (swing?.phase === 'burn' && status.effectiveRate < 0.9 * HELM_BURN_RATE
                ? ' · clock slowed for the cut'
                : ' · clock held to ' + HELM_BURN_RATE + '× while she burns')
            : lit
              ? burnNotes[burn!.axis]
              : status.paused
                ? 'Clock held'
                : path.end === 'impact' && status.rate > status.effectiveRate * 1.05
                  ? 'Clock slowed while she falls. Burn to lift the low point'
                  : swing && status.rate > status.effectiveRate * 1.05
                    ? 'Clock slowed ' + slowedFor[swing.phase]
                    : navigating() || solar() || swing
                      ? undefined
                      : 'Hold a burn to change her orbit');
    return {
      ...base,
      mode,
      lit,
      place: host.name + (orbit.kind === 'orbit' ? ' orbit' : orbit.kind === 'impact' ? ' · falling' : ' · leaving'),
      doing,
      verdict,
      onward: courseLines(ahead, status.state.elapsed),
      whatIf: whatIf && { text: whatIf.text, note: whatIf.note },
      readings: [
        { name: 'Altitude', ...split(helmDistance(orbit.altitude)) },
        { name: 'Speed', value: orbit.speed.toFixed(2), unit: 'km/s' },
        deltaV,
        { name: 'Low point', ...(orbit.periapsis > 0 ? split(helmDistance(orbit.periapsis)) : { value: 'Surface' }) },
        {
          name: 'High point',
          ...(Number.isFinite(orbit.apoapsis) ? split(helmDistance(orbit.apoapsis)) : { value: 'Open' }),
        },
        { name: 'Round', ...(Number.isFinite(orbit.period) ? split(helmTime(orbit.period)) : { value: '—' }) },
      ],
      burn: burn?.axis,
      burnHold: helmHold() ?? session.burnHold(),
      hint,
      swing: swing && swingCard(swing, status.state.elapsed),
      cue: asked ? swing!.plan!.burn.axis : undefined,
      canSwing: session.swingable(),
    };
  });
  const overlaySwitches = () => (
    <>
      <button
        class="ink-switch"
        role="switch"
        aria-label="Tactical overlay"
        aria-keyshortcuts={props.admiral ? 'T' : undefined}
        aria-checked={tacticalInk() ? 'true' : 'false'}
        title={
          props.admiral
            ? (tacticalInk() ? 'Hide tactical tracks' : 'Show tactical tracks') + ' · T to toggle'
            : 'Contacts, sensor ranges and battle tracks'
        }
        onClick={() => toggleOverlay('tactical')}
      >
        <Glyph name="radar" size={15} /> Tactical <i />
      </button>
      <button
        class="ink-switch"
        role="switch"
        aria-label="Navigation overlay"
        aria-keyshortcuts={props.admiral ? 'N' : undefined}
        aria-checked={navigationInk() ? 'true' : 'false'}
        title={
          props.admiral
            ? (navigationInk() ? 'Hide navigation tracks' : 'Show navigation tracks') + ' · N to toggle'
            : 'Course, orbital paths and destinations'
        }
        onClick={() => toggleOverlay('navigation')}
      >
        <Glyph name="compass" size={15} />{' '}
        <span>
          Nav<span class="ad-nav-long">igation</span>
        </span>{' '}
        <i />
      </button>
      <Show when={hasDock()}>
        <button
          class="ink-switch am-economy-ink"
          role="switch"
          aria-label="Economy overlay"
          aria-checked={economyInk() ? 'true' : 'false'}
          disabled={deckBoard() === 'economy'}
          title={
            deckBoard() === 'economy'
              ? 'The Economy board keeps its ink on the chart'
              : 'Station holdings and cargo runs on the orbital chart'
          }
          onClick={() => {
            setEconomyPinned(!economyPinned());
            if (economyPinned()) setNavigationInk(true);
            wake();
          }}
        >
          <Glyph name="trends" size={15} /> Economy <i />
        </button>
      </Show>
    </>
  );
  const deckButtons = () => (
    <>
      <button class="sd-range-button sd-interiors" onClick={() => board({ level: 'stack' })}>
        <Glyph name="layers" size={16} /> Decks
      </button>
      <button
        class="sd-range-button sd-deck-button"
        aria-expanded={panel() === 'deck' ? 'true' : 'false'}
        aria-label="Flight deck"
        onClick={() => setPanel(panel() === 'deck' ? false : 'deck')}
      >
        <Glyph name="ship" size={16} /> <span>Flight deck</span>
      </button>
    </>
  );
  const operations = () => (
    <>
      <Show when={props.unified && !fallback()}>
        <Show when={props.admiral && encounter.canMuster()}>
          <button
            class="ad-fleet"
            aria-label="Fleet orders"
            disabled={!!s().state.impact}
            aria-pressed={showOrders() ? 'true' : 'false'}
            title="Command the local fleet"
            onClick={() => toggleOrders()}
          >
            <Glyph name="layers" size={16} /> <span>Orders</span>
          </button>
        </Show>
        <button
          class="vb-open"
          aria-pressed={engaged() ? 'true' : 'false'}
          aria-label="Battle"
          disabled={!!s().state.impact}
          title={
            engaged()
              ? 'Hide battle'
              : encounter.inBattle()
                ? (encounter.hud().result || 'Battle · ' + encounter.status()) + ' · Return to battle'
                : 'Show battle in this view'
          }
          onClick={toggleBattle}
        >
          <Glyph name="focus" size={16} /> <span>Battle</span>
          <Show when={encounter.inBattle() && !engaged()}>
            <em data-live={encounter.running()}>{encounter.status()}</em>
          </Show>
        </button>
      </Show>
      <Show when={props.admiral}>
        <button
          class="sd-manage"
          aria-label="Manage"
          aria-haspopup="dialog"
          title="Manage · local resources, cargo jobs and stations"
          data-active={localWork() > 0}
          onClick={() => openManage()}
        >
          <Glyph name="station" size={16} />
          <span>Manage</span>
        </button>
      </Show>
      <button
        class="sd-industry"
        aria-label="Industry"
        aria-haspopup="dialog"
        title="Industry · prospecting, fabricator bays and stores"
        data-active={s().industry.sorties.length > 0 || s().industry.bays.some(Boolean)}
        onClick={() => openIndustry()}
      >
        <Glyph name="industry" size={16} />
        <span>Industry</span>
      </button>
      <button
        class="sd-jobs"
        aria-label="Station job board"
        aria-haspopup="dialog"
        title={mission() ? 'View current mission' : 'Station job board'}
        data-active={!!mission()}
        data-ready={!!mission() && !mission()!.next}
        onClick={() => showJobs()}
      >
        <Glyph name="jobs" size={16} />
        <span>{jobLabel()}</span>
      </button>
    </>
  );
  const trackMenu = () => (
    <TrackMenu
      layers={trackInk()}
      disabled={!tacticalInk()}
      toggle={(key) => {
        if (key === 'history') return toggleTracks();
        setPlotLayers((now) => ({ ...now, [key]: !now[key] }));
        wake();
      }}
    />
  );
  // The framed chart keeps its orbital pickers in View. Surface and battle
  // cameras still need their own tools when the chart is unavailable.
  const chartTools = () => !!props.frame && hasDock() && !surface();
  const orbitalPicker = () => (
    <Show
      when={
        props.admiral &&
        snapshot() &&
        !compactBattle() &&
        !routeLens() &&
        ((navigating() && !localGrid() && navigationInk() && observer()) ||
          (tactical() && formation() && tacticalInk() && !localFleet() && !escort()))
      }
    >
      <div class="so-frame">
        <OrbitalPicker
          status={s()}
          world={observer()?.ship.id ?? localHost(s(), host())}
          current={observer() && !sailingFrom() ? fleetKey(observer()!.ship) : undefined}
          follow={followFleet}
        />
      </div>
    </Show>
  );
  const localOrbits = () => snapshot() && !compactBattle() && !observer() && navigating() &&
    !localGrid() && !routeLens() && (navigationInk() || surface());
  const orbitTools = () => (
    <LocalOrbits
      followShip={props.unified ? followFleet : undefined}
      following={following()}
      surface={surface()}
      status={s()}
      host={host()}
      focus={focusHost}
      visit={visit}
      tracks={tracks()}
      toggleTracks={props.unified ? undefined : toggleTracks}
      fit={fitCourse}
      assist={panel() === 'assist'}
      toggleAssist={toggleAssist}
    />
  );
  const zoomStep = (direction: 'in' | 'out') => {
    const camera = visitCamera();
    if (camera) camera.step(direction);
    else view?.zoom(direction);
  };
  const zoomControls = () => (
    <>
      <ZoomButton direction="in" zoom={zoomStep} />
      <Show when={hasDock() && scale()?.admiral}>{admiralRuler()}</Show>
      <ZoomButton direction="out" zoom={zoomStep} />
      <Show
        when={props.frame && hasDock() && scale()?.admiral}
        fallback={
          <button
            class="am-center"
            aria-label={centerLabel()}
            title={centerLabel()}
            onClick={() => {
              leaving();
              recenter();
            }}
          >
            <Glyph name="focus" />
          </button>
        }
      >
        <button class="am-angle" data-next={viewNext().does} aria-label={viewNext().label} title={viewNext().label}
          onClick={pressViewKey}>
          <Show when={viewNext().does === 'top' || viewNext().does === 'angled'} fallback={<Glyph name="focus" />}>
            <AngleIcon above={fromAbove()} size={22} />
          </Show>
        </button>
      </Show>
    </>
  );
  /** The rail of a place the frame draws: the chart's own, with the mark where that camera is. */
  const visitScale = () => {
    const camera = visitCamera(), chart = scale()?.admiral;
    return camera && chart && scaleAt(chart, camera.km(), camera.stops(), encounter.units());
  };
  /** Along the rail from there. Past what that camera can see, the chart takes over. */
  function seekVisit(camera: VisitCamera, position: number) {
    const km = kmAt(visitScale()!, position), [near, far] = camera.reach();
    if (km > near * 0.8 && km < far * 1.2) return camera.seek(km);
    camera.leave();
    view?.zoomStop(position);
  }
  const admiralRuler = () => (
    <AdmiralRuler
      scale={visitScale() ?? scale()!.admiral!}
      visit={!!visitCamera()}
      units={encounter.units()}
      changeUnits={measure}
      battleRadius={gridOrders.detail() ? gridOrders.range() : undefined}
      vertical={hasDock()}
      camera={props.viewDesk && hasDock() ? {
        open: tray() === 'zoom',
        menu: props.viewDesk.menu,
        tools: viewTools(),
        more: viewMore,
      } : undefined}
      canRoute={canFrameRoute() || !!s().course?.passage}
      stops={visitCamera()?.stops() ?? frameStops()}
      gridHold={gridHold()}
      toggleGrid={toggleGrid}
      route={routeLens()}
      frame={(fit) => {
        setTray(undefined);
        frameView(fit);
      }}
      fit={smartZoom}
      next={scale()?.nextFit?.name}
      back={visitCamera() ? 'Back to the ship' : backLabel() ?? (sheet() || helmShown() ? 'Back to flight' : undefined)}
      goBack={() => {
        if (visitCamera()) visitCamera()!.leave();
        else if (backLabel()) goBack();
        else if (sheet()) changeSheet();
        else closeHelm();
      }}
      leave={() => { if (!visitCamera()) leaving(); }}
      seek={(position) => {
        const camera = visitCamera();
        if (camera) seekVisit(camera, position);
        else view?.zoomStop(position);
      }}
      step={(direction, repeat) => {
        if (visitCamera()) return visitCamera()!.step(direction);
        if (!repeat) leaving();
        view?.zoom(direction, repeat);
      }}
    />
  );
  // The boards are one desk: each carries the switch to the others at its head.
  // What to do next, what is under way and what can be started. Read only
  // while a board is up, as each of them says a word of it.
  const duties = createMemo(() =>
    operationsPicture({
      status: s(),
      fleet: traffic(),
      hunts: hunts(),
      story: story(),
      fight: encounter.inBattle() ? encounter.hud().result || encounter.status() : undefined,
      drill:
        encounter.exercise() === 'standard'
          ? exercises.length + ' scenarios · Ceres, Moon and Mars'
          : exerciseById(encounter.exercise())!.name,
      muster: !!props.unified && encounter.canMuster(),
      mission: job()?.active ? job() : undefined,
      practice: encounter.game()?.cast.startsWith('exercise:'),
      refuel: canRefuel() && !preview(),
      holds: {
        course: courseHold(true),
        execute: departure() ? 'Recovering craft before departure.' : undefined,
        battle: s().state.impact ? her() + ' is lost.' : undefined,
        go: goHold,
      },
      goWord: storyDoes.goWord,
    }),
  );
  function carryOut(deed: Deed) {
    switch (deed.to) {
      case 'battle': {
        // Practice opens the catalogue. An active fight goes straight back
        // to the plot and a live mission always gets its assigned ships.
        const choose = !encounter.inBattle() && !encounter.noChoice();
        toggleBattle();
        if (choose && encounter.game()?.cast.startsWith('exercise:')) encounter.open('scenarios');
        return;
      }
      case 'execute':
        return execute();
      case 'destinations':
        return planning() ? navigation(true) : plot();
      case 'course':
        return changeSheet('course');
      case 'refuel':
        return refuel();
      case 'fleet':
        return toggleOrders();
      case 'jobs':
        return showJobs(undefined, mission()?.kind);
      case 'story':
        if (deed.page) setStoryPage(deed.page);
        return openStory();
      case 'go':
        return go(deed.where);
      case 'order':
        return void storyOrder(deed.order);
      case 'hunts':
        return openContracts(deed.world);
      case 'economy':
        return openManage({ tab: deed.tab });
      case 'industry':
        return openIndustry(deed.tab);
    }
  }
  const boardTabs = (): BoardTab[] => {
    const condition = conditions[threats()?.condition ?? 'clear'];
    const picture = hunts();
    const lead = picture?.lead;
    return [
      { key: 'operations', name: 'Operations', word: operationsWord(duties()), ink: '#d8d5cd', shortcut: 'G' },
      { key: 'threats', name: 'Threats', word: condition.word, ink: condition.ink, shortcut: 'B' },
      {
        key: 'contracts',
        name: 'Contracts',
        word: lead
          ? huntWord(lead)
          : picture?.onOffer
            ? picture.onOffer + (picture.onOffer === 1 ? ' offer' : ' offers')
            : 'Quiet',
        ink: lead ? '#ffd277' : picture?.onOffer ? '#d9d6ce' : undefined,
        shortcut: 'C',
      },
      { key: 'economy', name: 'Economy', word: cr(account(traffic(), session.mining).balance), shortcut: 'E' },
      { key: 'story', name: 'Story', word: storyWord(story()), ink: storyInk(story()), shortcut: 'M' },
    ];
  };
  const boardLead = () => (
    <BoardSwitch
      board={deckBoard() ?? 'operations'}
      tabs={boardTabs()}
      change={(next) => {
        if (deckBoard() !== next) toggleBoard(next);
      }}
      hunt={
        hunts()?.lead && {
          place: hunts()!.lead!.name,
          word: huntWord(hunts()!.lead!),
          bounty: cr(hunts()!.lead!.bounty),
          progress: hunts()!.lead!.stage === 'sweeping' ? hunts()!.lead!.fix.progress : undefined,
          open: () => openContracts(hunts()?.lead?.world),
        }
      }
    />
  );
  function economyBoard(docked: boolean) {
    const leaveModal = () => {
      if (docked) return;
      setManageOpen(undefined);
      wake();
    };
    return (
      <Loading fallback={loadingBoard()}>
        <ManageBoard
          docked={docked}
          lead={docked ? boardLead() : undefined}
          charted={docked && economyCharted()}
          onPick={!docked ? undefined : (pick) => {
            // The chart is drawn on demand, and this changes what it inks.
            setManagePick(pick);
            wake();
          }}
          showChart={docked ? chartEconomy : undefined}
          sites={docked && canMap() && s().here ? () => showMap('resources') : undefined}
          status={s()}
          fleet={traffic()}
          mining={session.mining}
          start={docked ? manageStart() : manageOpen()}
          launchHold={check(grid(), ['cargo'])?.reason}
          shuttleHold={shuttleHold()}
          collect={collect}
          keep={(run, on) => industryOrder(() => session.keepCollecting(run, on))}
          haul={sendCargo}
          drop={(id) => estateOrder(() => session.dropCargo(id))}
          trade={(station, points) => estateOrder(() => session.tradeShare(station, points))}
          build={(station, part) => estateOrder(() => session.buildStation(station, part))}
          load={(station) => estateOrder(() => session.loadStation(station))}
          send={(id, route) => sendShuttle(route, id)}
          rig={() => { leaveModal(); setMineOpen(true); }}
          jobs={() => { leaveModal(); showJobs(); }}
          industry={(tab, field) => { leaveModal(); openIndustry(tab, field); }}
          works={works()}
          setRate={setRate}
          toggleClock={toggleOrbit}
          close={() => { if (docked) changeSheet(); else leaveModal(); }}
        />
      </Loading>
    );
  }
  const sheetHeader = (title: string) => (
    <header class="am-heading">
      <PanelMark>
        <DeckIcon name="layers" size={19} />
      </PanelMark>
      <b>{title}</b>
      <button aria-label={'Close ' + title} onClick={() => changeSheet()}>
        <Glyph name="close" />
      </button>
    </header>
  );
  // In port with a game on, only the flight she is about to make is solved. The
  // others follow once a chart or the course board can show them. Without a 3D view there is a chart from the start.
  const comparing = createMemo(() => !profile().game || mode() !== 'ship' || expandedCourse() || open() || fallback());
  createEffect(comparing, (on) => session?.nav.compareAll(on));
  const review = createMemo(() => {
    if (!props.review || !snapshot() || !expandedCourse() || !planning() || !(canFrameRoute() || s().plot?.legs.length)) return;
    return s().course && trip(s().course!);
  });
  // A named job can open the review before its worker has a flight to
  // frame. Fit it when ready, once per opening, preserving zoom while editing.
  createEffect(
    () => !!review() && canFrameRoute() && !open(),
    (ready) => {
      if (!ready || routeLens()) return;
      leaving();
      if (navigationSetting() === false) setNavigationInk(true);
      if (!navigating()) camera('navigation');
      focusRoute('Route');
    },
  );
  return (
    <main
      ref={(el) => {
        deck = el;
        el.addEventListener('click', shieldChart, true);
      }}
      class="sd"
      data-vessel={!!props.unified}
      data-admiral={!!props.admiral}
      data-hud={hasDock() ? props.panelLayout ?? 'docked' : undefined}
      // A frame's View fan lies over the chart. Admiral's zoom tray opens presets beside the rail and lays it out again.
      data-tray={hasDock() ? (props.frame && tray() === 'zoom' ? 'view' : tray()) : undefined}
      data-space-layer={spaceLayer()?.mode}
      data-sheet={hasDock() ? sheet() : undefined}
      data-board={deckBoard() ?? props.frameBoard}
      data-swapped={swapped()}
      data-list={hasDock() && !!snapshot() && planning() && open()}
      data-economy={economyInk()}
      data-submenu={hasDock() ? panel() || undefined : undefined}
      data-observing={!!observer()}
      data-battle={engaged()}
      data-local-grid={!!localGrid()}
      data-helm={helmShown()}
      data-wide-grid={!!localGrid() && wideGrid()}
      data-grid-battle={gridOrders.detail()}
      data-intercept-battle={!!encounter.remote()}
      data-compact-battle={compactBattle()}
      data-orders={showOrders()}
      data-route-lens={routeLens()}
      aria-label={profile().ship.hull ? her() + ' flight deck' : props.admiral ? 'Admiral flight deck' : props.unified ? 'Vessel flight deck' : 'Ship flight deck'}
      onPointerDown={(event) => {
        dismissing = !!props.frame && (tray() === 'zoom' || tray() === 'ship' || (planning() && open())) && (event.target === canvas || frame.contains(event.target));
        // Let the keys switch trays in one click. Folding the old fan on
        // pointerdown can replace the icon under the pointer before click.
        if (tray() && !(props.frame && event.target.closest('.am-ship,[data-tool=view]'))) {
          const inside = tray() === 'ship' ? '.am-dock' : tray() === 'clock' ? '.sd-time' : '.am-zoom';
          if (!event.target.closest(inside)) setTray(undefined);
        }
        if (battlePane() && !event.target.closest('.ab-tools,.vb-view,.ad-orders')) setBattlePane(undefined);
        if (props.admiral && event.target.closest('.ink-switch')) return;
        // Keep the chart stationary when aiming or giving an order from the bridge.
        if (
          hasDock() &&
          event.target === canvas &&
          sheet() &&
          sheet() !== 'course' &&
          !commandSection() &&
          !deckBoard() &&
          !open() &&
          event.button === 0
        ) {
          changeSheet();
        }
        if (encounter.drawer() && !event.target.closest('.vb-drawer,.vb-list,.vb-target,.vb-plot,.vb-choose,.vb-ahead'))
          encounter.open(undefined);
        if (
          panel() &&
          !(panel() === 'assist' && event.target === canvas) &&
          !event.target.closest('.am-heading, .sd-ranges, .sd-range-button, .sn-assist, .sd-projection, .so-tools')
        ) {
          setPanel(false);
          wake();
        }
        if (detailsOpen() && !event.target.closest('.sd-console, .sd-reset-dialog')) setDetailsOpen(false);
      }}
      data-watching={!!watching() || !!exercise() || !!strike()}
      data-aboard={!!inside() || !!facility() || !!outpost()}
      data-visit={visiting() ? (visitCamera() ? 'camera' : 'closed') : undefined}
      data-menu={menuOpen()}
      data-dynamics={vectors()}
      data-focus={focused()}
      data-free-view={freeView()}
      data-folded={folded()}
      data-plan={!!snapshot() && planning()}
      data-map={speedView()}
      data-course={!!snapshot() && courseView()}
      data-course-fallback={!!snapshot() && courseView() && fallback()}
      data-speed={speedView()}
      data-overhead={overhead()}
      data-closeup={closeup()}
      data-solar={solar()}
      data-surface={surface()}
      data-cinematic={cinematic()}
      data-tactical={tactical()}
      data-navigation={navigating()}
      data-following={following()}
      data-rendezvous={inspecting()}
      // The server sends these two. Every other word comes from the part itself: deck-words.ts.
      data-has-star={!!profile().ship.hull}
      data-has-boot={!!props.opening && !snapshot()}
    >
      <DeckWords value={putWord}>
      <Show when={props.opening}>
        {(opening) => (
          <Dynamic component={opening()} ready={!!snapshot()} seen={seen()} film={(shot) => view?.film(shot)}
            opened={() => setOpenings((n) => n + 1)} />
        )}
      </Show>
      <Show
        when={
          liveDeck() &&
          snapshot() &&
          (!encounter.enabled() || (encounter.patrol() && !showOrders())) &&
          !followingShip() &&
          !inside() &&
          !facility() &&
          !outpost() &&
          !exercise() &&
          !strike() &&
          !preview() &&
          !focused() &&
          mode() === 'ship' &&
          (flights().eagles.live || flights().petrels.live)
        }
      >
        <LiveDeck
          clock={props.admiral ? { toggle: encounter.toggle, rates: admiralRates } : undefined}
          tracks={props.admiral ? undefined : tracks()}
          toggleTracks={toggleTracks}
          flights={flights()}
          escort={encounter.patrol() && encounter.hud().focus.deck ? encounter.hud().focus.name : escort()}
          rate={flightRate()}
          setRate={setSortieSpeed}
          follow={followCraft}
          pilot={props.admiral ? undefined : takeControl}
          change={changeFlight}
          dispatch={dispatch}
          departing={recoveryTarget()}
          cancel={exitWatch}
        />
      </Show>
      <Show when={showOrders() && snapshot()}>
        <Show when={watchCrew()}>
          <desks.BattleBridge
            controls={encounter}
            station={crewStation()}
            close={clearInstruments}
            overview={fitFleet}
            standDown={standDown}
            battle={toggleBattle}
            expanded={smallScreen() ? battlePane() === 'orders' : undefined}
            onExpand={(open) => setBattlePane(open ? 'orders' : undefined)} />
        </Show>
        <Show when={!watchCrew()}>
        <desks.AdmiralOrders
          controls={encounter}
          crew={() => setWatchCrew(true)}
          fit={fitFleet}
          local={localFleet() || gridOrders.detail()}
          standDown={standDown}
          expanded={gridOrders.detail() && smallScreen() ? battlePane() === 'orders' : undefined}
          onExpand={(open) => setBattlePane(open ? 'orders' : undefined)}
        />
        </Show>
      </Show>
      <Show when={engaged() && snapshot()}>
        <VesselBattlePanel
          controls={encounter}
          compact={compactBattle()}
          overview={overview}
          circular={props.admiral ? () => projection('Circular') : undefined}
          fighters={props.admiral ? () => projection('Fighters') : undefined}
          frameFighter={props.admiral ? frameFighter : undefined}
          switchGrid={props.admiral && !encounter.remote() ? () => projection(gridOrders.detail() ? 'Fleet' : 'Grid') : undefined}
          onGrid={gridOrders.detail()}
          tools={showBattleTools()}
          toggleTools={() => setBattlePane('view')}
          fit={() => gridOrders.detail() ? gridOrders.fit() : fitFleet()}
          tracks={tracks()}
          tactical={tactical()}
          admiral={props.admiral}
          panning={panning()}
          chart={overhead()}
          debrief={encounter.hud().result ? storyDebrief || huntDebrief : undefined}
          encounter={raidFight() || encounter.hud().exercise || encounters[watch()?.zone ?? 'core'].title}
          damage={
            encounter.remote() || encounter.hud().practice
              ? undefined
              : { casualties: plant().casualties.length, open: damageOpen(), toggle: toggleDamage }
          }
          close={toggleBattle}
        />
        <Show when={circular() && !encounter.hud().result}>
          <desks.BattleScope
            controls={encounter}
            fighters={circular() === 'Fighters'}
            projection={projection}
            close={() => setCircular(undefined)}
          />
        </Show>
        <Show when={showBattleTools()}>
          <Says word="tools" />
          <section class="ab-tools" aria-label="Battle view controls">
            <header>
              <strong>Battle view</strong>
              <button aria-label="Close battle view" onClick={() => setBattlePane(undefined)}>
                <Glyph name="close" size={18} />
              </button>
            </header>
            <div class="ab-telemetry">
              <strong>{encounter.hud().focus.name}</strong>
              <span>
                {encounter.hud().focus.track
                  ? encounter.hud().focus.track!.speed.toFixed(2) + ' km/s'
                  : Math.round(encounter.hud().focus.speed) + ' m/s'}
              </span>
              <span>{encounter.hud().focus.load.toFixed(1)} g</span>
              <span>Heat {Math.round(encounter.hud().focus.heat * 100)}%</span>
            </div>
            <div class="ab-cameras">
              <For each={angles}>
                {(preset) => (
                  <button
                    aria-pressed={perspective() === preset.key ? 'true' : 'false'}
                    onClick={() => {
                      if (preset.key === 'top') fitFleet();
                      else orient(preset.key);
                      setBattlePane(undefined);
                    }}
                  >
                    <DeckIcon name={preset.icon} size={18} />
                    {preset.name}
                  </button>
                )}
              </For>
            </div>
            <div class="ab-zoom">
              <ZoomButton direction="in" zoom={(direction) => view?.zoom(direction)} />
              <Show when={scale()?.admiral}>{admiralRuler()}</Show>
              <ZoomButton direction="out" zoom={(direction) => view?.zoom(direction)} />
            </div>
            <div class="ab-switches">
              {overlaySwitches()}
              {trackMenu()}
            </div>
            <div class="ab-raid">
              <Show when={!encounter.hud().exercise}><NextRaid controls={encounter} /></Show>
              <ChooseScenario controls={encounter} open={() => closeBattleTools(() => encounter.panel('scenarios'))} />
            </div>
            <div class="ab-extras">
              <button onClick={() => closeBattleTools(encounter.refocus)}>
                <Glyph name="camera" size={16} /> Close-up
              </button>
              <button onClick={openFreeView}>
                <Glyph name="cube" size={16} /> Free view
              </button>
              <button onClick={() => closeBattleTools(toggleFocus)}>
                <Glyph name="expand" size={16} /> Focus
              </button>
              <Show
                when={encounter.remote()}
                fallback={
                  <button aria-label="Restart battle" onClick={() => closeBattleTools(encounter.restart)}>
                    <Glyph name="reset" size={16} /> Restart
                  </button>
                }
              >
                <button onClick={leaveIntercept}>
                  <Glyph name="left" size={16} /> Threats
                </button>
              </Show>
            </div>
          </section>
        </Show>
        <Show when={props.admiral && !circular()}>
          <Show when={encounter.hud().fleet && !encounter.hud().result}>
            <desks.BattleBridge
              controls={encounter}
              station={crewStation()}
              overview={overview}
              expanded={compactBattle() ? battlePane() === 'orders' : undefined}
              onExpand={(open) => setBattlePane(open ? 'orders' : undefined)}
            />
          </Show>
        </Show>
      </Show>
      <Show when={encounter.flight()}>
        {(flight) => (
          <desks.FighterOrders
            controls={encounter}
            flight={flight()}
            frame={props.admiral && !circular() ? frameFighter : undefined}
          />
        )}
      </Show>
      <Show when={showInset() && snapshot()}>
        <aside
          class="ad-sector"
          aria-label={encounter.patrol() ? 'Fleet overview' : 'Battle overview'}
          data-free={panning()}
        >
          <canvas
            ref={mapInset}
            width={352}
            height={224}
            aria-label={encounter.patrol() ? 'Fleet minimap' : 'Battle minimap'}
            title="Click or drag to move the camera"
            onPointerDown={moveOnMap}
            onPointerMove={moveOnMap}
          />
          <Show
            when={panning()}
            fallback={
              <span>
                <Glyph name="radar" size={14} /> Pan · Shift-drag
              </span>
            }
          >
            <button onClick={() => view?.map?.follow()} aria-keyshortcuts="F" title="Resume following at this zoom (F)">
              <Glyph name="focus" size={14} /> Follow {followedContact()}
            </button>
          </Show>
        </aside>
      </Show>
      <Show when={chartBattle() && !engaged() && encounter.drawer() === 'contacts'}>
        <section class="vb vb-orbital" aria-label="Orbital battle controls">
          <BattleContacts controls={encounter} orbital admiral={props.admiral} />
        </section>
      </Show>
      <Show when={!props.unified && battleMap() && snapshot()}>
        <desks.BattleMap
          status={s()}
          traffic={{ exchange: traffic().exchange, now: trafficTime(), assigned: assignedCall() !== undefined }}
          close={() => {
            setBattleMap(false);
            wake();
          }}
          inspect={(id) => {
            setBattleMap(false);
            pickContact(id);
            wake();
          }}
        />
      </Show>
      <Show when={industryOpen()}>
        {(request) => (
          <Loading fallback={loadingBoard()}>
            <IndustryBoard
              industry={s().industry}
              epoch={s().voyage.epoch}
              elapsed={s().voyage.elapsed}
              aurora={s().voyage.position}
              hold={ownOre()}
              wing={plant().wing}
              launchHold={check(grid(), ['cargo'])?.reason}
              bayHold={check(grid(), ['fab'])?.reason}
              clock={{ held: s().paused, rate: s().rate, moored: s().phase === 'parked' || s().phase === 'arrived' }}
              start={request()}
              launch={launchCraft}
              order={orderJob}
              yard={{
                session,
                fleet: traffic(),
                estate: estateOrder,
                busy: engaged() ? 'Nobody works on a ship in action.' : undefined,
              }}
              cancel={(queued) => industryOrder(() => session.strike(queued))}
              repeat={(sortie, on) => industryOrder(() => session.standing(sortie, on))}
              bunker={(source, pods) => industryOrder(() => session.bunker(source, pods))}
              setRate={setRate}
              toggleClock={toggleOrbit}
              close={() => setIndustryOpen(undefined)}
            />
          </Loading>
        )}
      </Show>
      <Show when={manageOpen()}>{economyBoard(false)}</Show>
      <Show when={exchangeOpen()}>
        {(request) => (
          <desks.TradeExchange
            shuttle={shuttle()}
            start={request().asset}
            bid={request().bid}
            buy={install}
            sign={sign}
            dispatch={(route, id) => {
              if (!sendShuttle(route, id)) return false;
              selectPetrel(id);
              return true;
            }}
            watch={(id) => {
              setExchangeOpen(undefined);
              if (facility()) inspect();
              selectPetrel(id);
              watchShuttle(false, id);
            }}
            close={() => setExchangeOpen(undefined)}
          />
        )}
      </Show>
      {/* The contacts drawer takes the same side of the view while it is open. */}
      <Show when={damageOpen() && !systemsOpen() && !encounter.drawer() && !encounter.remote() && !encounter.hud()?.practice && snapshot()}>
        <desks.DamageControl
          state={plant()}
          grid={grid()}
          update={updatePlant}
          close={() => setDamageOpen(false)}
          inspect={(id) => showSystems(id)}
        />
      </Show>
      <Show when={systemsOpen()}>
        {(request) => (
          <desks.SystemsConsole
            state={plant()}
            grid={grid()}
            start={request().id}
            notice={request().notice}
            speed={s().speed}
            heading={s().heading}
            transit={atBerth(s().phase) ? undefined : (s().route[s().legIndex]?.course.drive ?? s().drive)}
            locked={
              preview()
                ? 'Exit course preview to change the grid.'
                : loads().eagles || loads().petrels
                  ? 'Wait for flight operations to finish.'
                  : undefined
            }
            update={updatePlant}
            viewStrike={showStrike}
            damage={showDamage}
            close={() => setSystemsOpen(undefined)}
            inspect={(target) => {
              setSystemsOpen(undefined);
              camera('ship');
              setFocused(false);
              board(target);
            }}
            fire={(weapon) => {
              setSystemsOpen(undefined);
              board();
              camera('ship');
              setFocused(false);
              drill(weapon);
            }}
          />
        )}
      </Show>
      <Show when={!!strike()}>
        <desks.ShieldDrill
          grid={grid()}
          play={strike()!}
          change={changeStrike}
          speed={rate()}
          setSpeed={(r) => setPlaybackRate(r)}
          mount={mountTracker}
          wake={wake}
          exit={() => {
            const review = strike();
            exitWatch();
            if (review?.review) showSystems(review.hit.system);
          }}
        />
      </Show>
      <Show when={!!exercise()}>
        <desks.WeaponsDrill
          grid={grid()}
          play={exercise()!}
          docked={s().motion.dockFit > 0}
          change={changeExercise}
          speed={rate()}
          setSpeed={(r) => setPlaybackRate(r)}
          mount={mountTracker}
          wake={wake}
          exit={exitWatch}
        />
      </Show>
      <Show when={watching()}>
        {(craft) => (
          <desks.FlightOperations
            grid={grid()}
            refit={!!refit()}
            craft={craft()}
            shot={shot()}
            flights={onStands(flights())}
            departing={recoveryTarget()}
            changingDock={!!departure() && 'dock' in departure()!}
            dockNow={() => {
              const hold = departure();
              if (hold) finishRecovery(hold, securedFlights);
            }}
            speed={flightRate()}
            setSpeed={(value) => {
              setFlightRate(value);
              wake();
            }}
            setShot={(v) => {
              setShot(v);
              wake();
            }}
            select={(v) => {
              setWatching(v);
              wake();
            }}
            change={(f) => changeFlight(craft(), f)}
            dispatch={() => dispatch(craft())}
            mount={mountTracker}
            wake={wake}
            exit={() => {
              const hangar = refit();
              exitWatch();
              if (hangar) inspect(hangar);
            }}
          />
        )}
      </Show>
      <Show when={outpost()}>
        {(site) => (
          <desks.OutpostExplorer
            initial={site()}
            shuttle={shuttle()}
            status={s()}
            back={inside() ? 'Dispatch' : facility() ? 'Facilities' : navigating() ? 'Navigation' : her()}
            exit={() => visit()}
            mount={mountInterior}
            wake={wake}
          />
        )}
      </Show>
      <Show when={!!facility() && !outpost()}>
        <desks.StationInspector
          visit={visit}
          jobs={showJobs}
          shares={
            props.admiral && facility() && !('hull' in facility()!) && facility()!.id === s().here
              ? (port) => {
                  inspect();
                  openManage({ tab: 'Stations', station: facilityKey(port) });
                }
              : undefined
          }
          exchange={traffic().exchange}
          mission={mission()}
          incoming={incoming}
          wing={plant().wing}
          docking={dockOpen()}
          dockHold={dockHold()}
          wingReady={readyToDepart(flights()) && !encounter.sharedClock()}
          reserve={reserveDock}
          berthed={canFly()}
          secured={secured(flights(), 'eagles') && !encounter.sharedClock()}
          equip={(wing) => {
            if (!canFly() || !secured(flights(), 'eagles')) return;
            const hold = flightHold(plant(), loads(), 'eagles');
            if (hold) {
              inspect();
              blocked(hold);
              return;
            }
            updatePlant(event({ ...plant(), wing }, wingName[wing] + ' wing fitted to both fighter bays.'));
          }}
          sortie={() => {
            const hangar = facility();
            inspect();
            camera('ship');
            if (!canFly() || blocked(flightHold(plant(), loads(), 'eagles'))) return;
            if (!liveDeck() && !secured(flights(), 'eagles')) setRefit(hangar);
            dispatch('eagles');
          }}
          mine={rig()}
          mining={session.mining}
          workboat={workboat()}
          manageMine={() => {
            inspect();
            setMineOpen(true);
          }}
          port={facility()!}
          status={s()}
          choose={(port) =>
            props.unified && port && 'hull' in port && port.orbit && !port.merchant
              ? followFleet(port)
              : inspect(port, 'Yard', dockOpen())
          }
          mount={mountInterior}
          wake={wake}
        />
      </Show>
      <Show when={!!inside() && !outpost()}>
        <desks.InteriorExplorer
          focus={inside()!}
          shuttle={shuttle()}
          dispatchOpen={dispatchOpen()}
          setDispatchOpen={setDispatchOpen}
          status={s()}
          flights={onStands(canFly() ? withCargo(flights()) : securedFlights)}
          launchable={canFly()}
          grid={grid()}
          showSystems={showSystems}
          go={board}
          act={operate}
          wake={wake}
          mount={mountInterior}
          seek={seekPreview}
        />
      </Show>
      <Show when={snapshot() && instrument()}>
        <VelocityPanel
          close={() => {
            setInstrument(undefined);
            wake();
          }}
        >
          {speedInstrument()}
        </VelocityPanel>
      </Show>
      <Show when={saveError()}>
        <div role="alert" class="sd-save-error">
          <span>{saveError()}</span>
          <Show when={saveError() && store.overtaken}>
            <button onClick={() => location.reload()}>
              <Glyph name="reset" size={15} /> Reload
            </button>
          </Show>
        </div>
      </Show>
      <Show
        when={!profile().ship.hull}
        fallback={<a class="sd-menu" href="/" aria-label="Void Mogul home" title="Back to the title screen"><BrandStar /></a>}
      >
        <button
          class="sd-menu"
          aria-label="Void Mogul navigation"
          aria-expanded={menuOpen() ? 'true' : 'false'}
          onClick={() => setMenuOpen(!menuOpen())}
        >
          <Glyph name="orbit" size={23} />
        </button>
        <Show when={menuOpen()}>
          <button class="sd-menu-shade" aria-label="Close Void Mogul navigation" onClick={() => setMenuOpen(false)} />
        </Show>
      </Show>
      <canvas
        ref={(el) => (canvas = el)}
        class="sd-space"
        tabindex={inactiveCanvas() ? -1 : 0}
        aria-hidden={inactiveCanvas() ? 'true' : undefined}
        aria-label={
          spaceLayer()
            ? 'Drag to rotate. Select a marker or use the space operations controls.'
            : gridOrders.detail()
            ? 'Local battle grid. Select a friendly unit and a block to move, or select a hostile to lock. Drag to rotate. Shift-drag to select ships.'
            : localGrid()
            ? 'Local grid centered on ' + localGrid()!.center.name + '. Drag to rotate. Shift-drag to select ships. Zoom from near orbit to a radius of 2,000,000 km.'
            : props.admiral && !surface()
            ? (lookingAway()
                ? 'Looking from ' + lookName(look()!.from, her()) + (look()!.to ? ' towards ' + lookName(look()!.to!, her()) : '')
                : (panning() ? 'Free camera. Press F to follow ' : 'Following ') + shown(followedContact()) +
                  (canLook() && look()?.to ? ', looking towards ' + lookName(look()!.to!, her()) : '')) +
              (props.frame && !localFleet() && (navigating() || solar())
                ? '. Drag to turn the chart. Shift-drag or hold Shift with the arrow keys to slide it'
                : '') +
              (topMap()
                ? '. Drag to select. Shift-drag or use WASD or arrow keys to pan'
                : localFleet()
                  ? '. Drag to orbit. Shift-drag or hold Shift with the arrow keys to pan'
                  : '') +
              (localFleet() && encounter.patrol()
                ? '. Shift-click to toggle a unit. Right-click to move'
                : topMap()
                  ? '. Shift-click to toggle a unit. Right-click to move or attack'
                  : '') +
              '. Select a ship or world for options. Double-click a ship for close-up.'
            : escort()
              ? 'Following ' + escort() + ' in formation. Drag to orbit, scroll to zoom.'
              : followingShip()
                ? 'Following ' + followingShip()!.name + ' in orbit. Drag to rotate and scroll to zoom.'
                : props.unified && !surface()
                  ? her() + ' in Sol. Drag to orbit. Zoom from Ship through Tactical and Navigation to the outer Solar System.'
                  : solar()
                    ? 'Inner Solar view. Drag to orbit, zoom in for Navigation, or select a reachable port.'
                    : surface()
                      ? 'Surface inspection. Drag to orbit, pinch or scroll to zoom, zoom out to return to stations.'
                      : navigating()
                        ? 'Navigation. Inspect orbital facilities and moons, plot a rendezvous, or compare slingshot passes. Zoom in for Tactical or out for Inner Solar.'
                        : tactical()
                          ? 'Tactical. Zoom from formation flying to sensor and weapon ranges. Triangles mark contacts beyond the dial. Tap a station or ship to inspect, or a destination to plot in Navigation.'
                          : her() + ' in Sol. Drag to orbit, scroll or pinch to zoom, or use arrows and plus or minus. Zoom out for Tactical.'
        }
      />
      <Show when={freeView()}>
        <FreeView
          mount={(surface) => view!.inspectShip(surface, encounter.watch)}
          close={closeFreeView}
          start={freeLook() ? 'look' : 'orbit'}
          names={labels()}
          battle={engaged() ? encounter : undefined}
          pilot={seat()}
          take={canTake() ? () => takeControl(escort()!) : undefined}
        />
      </Show>
      <div class="sd-window" ref={(el) => (frame = el)}>
        <canvas
          class="sd-scope"
          ref={(el) => (scope = el)}
          tabindex={snapshot() && courseView() ? 0 : -1}
          aria-hidden={snapshot() && courseView() ? undefined : 'true'}
          aria-label={'Course in Sol. Drag to orbit, pinch or scroll to zoom, or use arrows and plus or minus. Select ' + her() + ' to follow the ship.'}
        />
        <Show when={props.unified && !props.admiral && chartBattle() && !engaged()}>
          <button
            class="vb-plot"
            aria-expanded={encounter.drawer() === 'contacts' ? 'true' : 'false'}
            title="Follow a ship, fighter, missile or torpedo"
            onClick={() => encounter.panel('contacts')}
          >
            <Glyph name="focus" size={15} /> {encounter.patrol() ? 'Fleet tracks' : 'Battle tracks'}
            <b>{encounter.enabled() ? encounter.hud().contacts.length : 0}</b>
            <Glyph name="down" size={13} />
          </button>
        </Show>
        <ZoomNotice note={news()} hint={panel() || courseView() || speedView() ? undefined : zoomHint()} />
        <Show when={!chartTools()}>{orbitalPicker()}</Show>
        <Show when={localGrid()}>
          {(grid) => (
            <desks.AdmiralLocal
              grid={grid()}
              orders={gridOrders}
              wide={wideGrid()}
              toggleSize={() => { setWideGrid((current) => !current); wake(); }}
              openBattle={() => changeBattle(true)}
              center={centerLocal}
              range={(limit) => view?.localRange(limit)}
            />
          )}
        </Show>
        <Show when={localOrbits()}>
          <Show when={!chartTools()}>{orbitTools()}</Show>
          <Show when={!surface()}>
            <TransferTelemetry
              status={s()}
              reference={arrowReference()}
              tracks={tracks()}
              velocity={() => camera('speed')}
            />
          </Show>
        </Show>
        <Show when={snapshot() && !observer() && !engaged() && tactical() && formation() && navigationInk()}>
          <NavigationTelemetry status={s()} tactical={tacticalInk()} />
        </Show>
        <Show
          when={
            snapshot() &&
            !engaged() &&
            !observer() &&
            navigationInk() &&
            ((tactical() && formation()) || (mode() === 'ship' && (parked() || docked())))
          }
        >
          <StationOrbit status={s()} />
        </Show>
        <Show when={snapshot() && tactical() && !formation() && tacticalInk()}>
          <Show when={!observer() && !preview() && hub()}>
            {(local) => (
              <TrafficPanel
                hub={local()}
                fleet={traffic()}
                now={trafficTime()}
                assigned={assignedCall()}
                signal={showCall}
                market={incoming}
                inspect={(slot) => inspect(facilitiesFor(local().world).find((p) => p.slot === slot))}
                visible={showTraffic()}
                toggle={() => {
                  setShowTraffic((v) => !v);
                  wake();
                }}
              />
            )}
          </Show>
          <div class="sd-tactical-key" role="group" aria-label="Weapon and sensor ranges">
            <button onClick={recenter} aria-label="Show all ranges from above" title="Top down · All ranges">
              <Glyph name="radar" size={15} /> <span>Overview</span>
            </button>
            <For each={armament()}>
              {(ring) => (
                <button
                  style={{ color: ring.color }}
                  title={ring.label + ' · ' + admiralRange(ring.km, encounter.units())}
                  aria-label={'Fit ' + ring.label + ' range'}
                  aria-pressed={selectedStop() === ring.km ? 'true' : 'false'}
                  onClick={() => view?.fitRange(ring.km)}
                >
                  <i class={{ dashed: ring.dash.length > 0 }} />
                  {ring.short}
                  <span>{admiralRange(ring.km, encounter.units())}</span>
                </button>
              )}
            </For>
            <small>▲ Beyond dial</small>
          </div>
        </Show>
        <button
          ref={(el) => (beacon = el)}
          tabindex={navigating() || solar() ? -1 : 0}
          aria-hidden={navigating() || solar() ? 'true' : undefined}
          class="sd-beacon"
          hidden={
            !snapshot() ||
            !!observer() ||
            engaged() ||
            courseView() ||
            routeLens() ||
            speedView() ||
            (props.admiral && (navigating() || solar())) ||
            (!boundForPort() && (tactical() || !navigationInk())) ||
            !layers[closeMode()].destination ||
            !s().course ||
            (!planning() && (phase() === 'arrived' || (s().destination?.range ?? Infinity) < 10))
          }
          aria-label="Show destination on course"
          onClick={() => camera('course')}
        >
          <Show when={snapshot()}>
            <span class="sd-reticle">
              <Planet id={s().target} />
            </span>
            <strong>{s().destination?.port.name ?? name(s().target)}</strong>
            <span>{targetRange()}</span>
          </Show>
        </button>
        <Show when={snapshot() && speedView()}>{speedInstrument()}</Show>
        <Show when={snapshot() && cinematic() && !planning() && s().course}>
          {(course) => {
            const turn = () => turnProfile(flipProgress(course(), s().state.elapsed));
            const progress = () => turn().fraction;
            const degrees = () => flipShot(course()).angle;
            return (
              <div class="sd-shot" data-turn={phase() === 'flipping'}>
                <span class="sd-film">
                  <Glyph name="camera" size={14} />
                  {s().motion.translation > 0 || s().motion.jets
                    ? phase() === 'accelerating'
                      ? 'Undocking'
                      : 'Docking'
                    : flightPhase()}
                </span>
                <Show when={phase() === 'flipping'} fallback={<span>{shotLabel(course())}</span>}>
                  <i>
                    <b style={{ width: 100 * progress() + '%' }} />
                  </i>
                  <span>
                    {Math.round(degrees() * progress())}° / {Math.round(degrees())}°
                  </span>
                  <small>
                    {turn().torque === 0
                      ? 'Free rotation'
                      : turn().torque > 0
                        ? 'Cold gas · Turn'
                        : 'Cold gas · Arrest'}
                  </small>
                </Show>
              </div>
            );
          }}
        </Show>
      </div>
      <div class="sd-radii" hidden={!overhead()}>
        <small>
          {routeLens()
            ? 'Course zoom'
            : surface()
              ? 'Body radius'
              : tactical() || following()
                ? 'Dial radius'
                : solar()
                  ? props.admiral
                    ? 'Sol · log scale'
                    : 'Solar radius'
                  : localGrid() ? 'Local radius' : 'Orbit radius'}
        </small>
        <span ref={(el) => (readout = el)} />
      </div>
      <span class="sd-loading" role="status" hidden={!!props.opening || !!snapshot()}>
        Acquiring Earth orbit…
      </span>
      <Show when={snapshot()}>
        <Show when={props.unified}>
          <Show when={profile().ship.hull}>
            {/* Another ship than Aurora commands no fleet: her card names her, and that is all. */}
            <Title>{profile().id.charAt(0).toUpperCase() + profile().id.slice(1) + ' · ' + her() + ' · Void Mogul'}</Title>
            <section class="vc" aria-label="Ship">
              <header class="vc-id vc-branded">
                <h1 class="vc-heading">{her()}</h1>
                <BrandName />
                <div class="vc-pick" data-long={her().length > 9}>
                  <strong>{her()}</strong>
                  <span class="am-registry">{profile().ship.registry}</span>
                </div>
                <p class="vc-where">
                  <span class="vc-berth">{profile().game?.line?.(played()) ?? profile().ship.class} · {phaseLabel()}</span>
                </p>
              </header>
            </section>
          </Show>
          <Show when={!profile().ship.hull}>
          <desks.VesselCommand
            deck={command}
            referencePage={referencePage}
            admiral={props.admiral}
            section={commandSection()}
            onSection={hasDock() ? changeSheet : undefined}
            onCrew={props.admiral && hasDock() && !session.ship.state.impact ? openCrew : undefined}
            onWatch={hasDock() ? () => (canMap(true) ? showMap('threats') : threatReport()) : undefined}
            onIntercept={
              canMap(true)
                ? (patrol) => {
                    if (!patrol.station || !joinIntercept(patrol)) showMap('threats', patrol.order);
                  }
                : undefined
            }
            onSignals={(count, any) => setUnreadSignals({ count, any })}
            force={hasDock() ? taskForce() : undefined}
          />
          </Show>
          <Show when={hasDock() && !focused() && !spaceLayer() && !tray() && !picked() && !pickedPlace() &&
            !helmShown() && !showOrders() && !observer() && !(canLook() && look()) && pin()}>
            {(contact) => (
              <div class="am-pin" aria-label="Selected contact">
                <Says word="pin" />
                <button disabled={!contact().target} title="Frame selected contact" aria-label={'Frame ' + contact().name} onClick={framePin}>
                  <Glyph name="focus" size={18} />
                </button>
                <button onClick={() => openHelm(contact().id)} title="Range and ecliptic bearing · Inspect at Helm">
                  <strong>{contact().name}</strong><small>{contact().detail}</small>
                </button>
                <button aria-label="Clear selected contact" onClick={() => pinContact()}><Glyph name="close" size={15} /></button>
              </div>
            )}
          </Show>
          <Show when={sheet() === 'air' || sheet() === 'fire'}>
            <section class="am-watch" aria-label={sheet() === 'air' ? 'Air wing' : 'Fire control'}>
              <header>
                <PanelMark ink={sheet() === 'air' ? '#c3abff' : '#ffa48e'}
                  label={(sheet() === 'air' ? 'Combat air control' : 'Tactical') + ' · ' + clockOwner() + (s().paused ? ' paused' : ' live')}>
                  <DeckIcon name={sheet() === 'air' ? 'wing' : 'fire'} size={20} />
                </PanelMark>
                <div>
                  <h2>{sheet() === 'air' ? 'Air wing' : 'Fire control'}</h2>
                  <Show when={sheet() === 'air'} fallback={
                    <p>Threats · {threats()?.condition ?? 'clear'} · Hull {Math.round(integrity(plant(), 'armor'))}%</p>
                  }>
                    <p>{squadronRoll().map(sq => sq.name + ' · ' + squadronNote(sq)).join('  ·  ')}</p>
                  </Show>
                </div>
                <button aria-label="Close station" onClick={() => changeSheet()}><Glyph name="close" size={18} /></button>
              </header>
              <div>
                <button onClick={() => {
                  leaving();
                  if (sheet() === 'air') view?.frameFighter(32);
                  else fitFleet();
                }}><Glyph name="focus" size={16}/>{sheet() === 'air' ? '32 km' : 'Formation'}</button>
                <button onClick={commandWatch}><DeckIcon name="command" size={18} />{encounter.patrol() || encounter.inBattle() ? 'Open orders' : 'Take command'}</button>
              </div>
              <Show when={!encounter.patrol() && !encounter.inBattle()}>
                <small>Taking command pauses flight for fleet orders.</small>
              </Show>
            </section>
          </Show>
          <Show when={helmShown() && props.approach && approachOrder()}>{order =>
            <Dynamic component={props.approach!} deck={deckFrame} order={order()}
              execute={flyApproach} close={() => setApproachOrder(undefined)} />
          }</Show>
          <Show when={!approachOrder() && helmView()}>
            {(helm) => (
              <HelmHud
                view={helm()}
                castOff={helmCastOff}
                approach={props.approach ? editApproach : undefined}
                burn={helmBurn}
                consider={helmConsider}
                leg={helmLeg}
                throttle={setThrottle}
                latch={setHelmLatch}
                resume={() => {
                  if (s().paused) pause();
                }}
                aim={aimHelm}
                act={helmAct}
                frame={framePin}
                chart={helmChart}
                look={helmLook}
                swing={planSwing}
                fly={flySwing}
                dropSwing={putSwingBy}
                show={showSwing}
                close={closeHelm}
              />
            )}
          </Show>
          <Show when={canLook() && !focused() && !sheet() && !panel() && !localGrid() && !routeLens() && look()}>
            {(at) => (
              <LookBar
                look={at()}
                places={lookPlaces(s(), lookHost(s(), at().from) ?? localHost(s(), host()), followingShip()?.name ?? her(), [at().from, at().to])}
                ship={followingShip()?.name ?? her()}
                turned={perspective() !== 'look'}
                bound={boundFor()}
                change={(next) => lookFrom(next.from, next.to)}
                close={lookBack}
              />
            )}
          </Show>
          <Show when={hasDock() && !focused() && !sheet() && !panel() && !preview() && !helmShown() && pickedPlace()}>
            {(place) => {
              const yard = () => place().startsWith('station/') ? stationOf(place()) : undefined;
              const world = () => yard()?.id ?? place();
              return (
                <PlaceCard
                  name={yard()?.name ?? lookName(world(), her())!}
                  detail={place() === SUN ? 'Star' : yard() ? name(world()) + ' orbit' : 'Orbital fleet · ' + orbitalFleet(world(), s()).length}
                  orbit={() => lookAtWorld(world())}
                  lookFrom={canLook() ? () => lookOut(place()) : undefined}
                  lookAt={canLook() ? () => lookTowards(place()) : undefined}
                  jobs={yard() ? () => showJobs(yard(), 'courier') : undefined}
                  inspect={yard() ? () => { letGo(); inspect(yard()); } : undefined}
                  plot={(yard() ? s().offers.some(o => o.to === place()) : canPlotContact(s(), world()))
                    ? () => yard() && pin()?.target ? openHelm(place()) : chartPassage(place()) : undefined}
                  economy={world() === s().here ? () => openManage({ tab: 'Stations', station: yard() && place() }) : undefined}
                  close={() => { pinContact(); letGo(); }}
                />
              );
            }}
          </Show>
          <Show when={hasDock() && !focused() && !sheet() && !panel() && !preview() && !helmShown() && picked()}>
            {(contact) => (
              <ShipCard
                contact={contact()}
                report={s().watch?.tracks.get(fleetKey(contact().ship))}
                from={s().state.position}
                passage={s().passage?.to === fleetKey(contact().ship) ? (s().passage!.state === 'keeping' ? 'keeping' : 'flying') : undefined}
                intercept={canMap(true) ? pickedIntercept() : undefined}
                openIntercept={() => {
                  const target = pickedIntercept();
                  if (target?.ready && target.patrol && joinIntercept(target.patrol)) return;
                  if (target) showMap('threats', target.order, !target.assigned);
                }}
                navigate={() => {
                  // A ship of her own world is flown to from the helm. One of another world is a course to plot.
                  const to = fleetKey(contact().ship);
                  if (session.helmTarget(to)) openHelm(to);
                  else hearCourse?.(to);
                }}
                follow={() => followFleet(contact().ship)}
                lookAt={canLook() ? () => lookTowards(fleetKey(contact().ship)) : undefined}
                move={localGrid() && localShip(fleetKey(contact().ship)) ? () => {
                  const key = fleetKey(contact().ship);
                  letGo();
                  gridOrders.choose(key);
                } : undefined}
                close={() => { pinContact(); letGo(); }}
              />
            )}
          </Show>
          <Show when={hasDock() && !focused()}>
            <Show
              when={
                // The exercise is fought with Aurora and her fleet. Another ship has none to call.
                !profile().ship.hull &&
                (readyPatrol() || ((tactical() || encounter.inBattle()) && !observer())) &&
                !tray() && !picked() && !pickedPlace() &&
                !sheet() && !panel() && !showOrders() && !preview() &&
                !spaceLayer() && !surface() && !inside() && !departure() && !cinematic() &&
                !inactiveCanvas() && !s().state.impact
              }
            >
              <button
                class="am-battle"
                aria-label={
                  readyPatrol()
                    ? 'Command ' + readyPatrol()!.ship.name + ' in battle'
                    : encounter.inBattle() ? 'Return to battle' : 'Open battle'
                }
                data-active={!!readyPatrol() || encounter.inBattle()}
                data-ready={!!readyPatrol()}
                onClick={() => {
                  const ready = readyPatrol();
                  if (ready) joinIntercept(ready);
                  else toggleBattle();
                }}
              >
                <Glyph name="focus" size={19} />
                <span>
                  {readyPatrol() ? (encounter.canResume(readyPatrol()!.order) ? 'Resume' : 'Join battle') : 'Battle'}
                  <small>
                    {readyPatrol()?.ship.name ??
                      (encounter.inBattle()
                        ? encounter.status()
                        : hunts()?.lead?.stage === 'fixed'
                          ? 'Crews fixed'
                          : 'Exercise')}
                  </small>
                </span>
              </button>
            </Show>
            <Show when={!props.frame} fallback={<Dynamic component={props.frame} deck={deckFrame} />}>
            <Show when={!sheet() && !panel() && !open() && !tray() && !showOrders() && !helmShown() &&
              !picked() && !pickedPlace() && !spaceLayer() && !localGrid() && !observer() && !followingShip() &&
              !surface() && !cinematic() && !departure() && !s().state.impact && !encounter.enabled()}>
              <CourierCue
                hidden={hiddenJob()}
                hide={setHiddenJob}
                status={s()}
                preview={preview()}
                board={() => showJobs(undefined, 'courier')}
                plot={world => { settle(); plan(world); }}
                review={reviewCourse}
                exit={cancel}
                act={jobAction}
              />
            </Show>
            <AdmiralDock
              next={duties().next.title}
              alarm={(threats()?.condition ?? 'clear') !== 'clear'}
              sheet={sheet()}
              change={changeSheet}
              expanded={tray() === 'ship'}
              toggle={() => toggleTray('ship')}
              station={takeStation}
              command={!s().state.impact && !departure() && !preview()}
              helm={!observer() && !preview() && !surface() && !departure() && !cinematic() &&
                !encounter.hud()?.practice && !inactiveCanvas() && !s().state.impact}
              tactical={tactical() && tacticalInk()}
              look={toggleTacticalView}
              course={courseMark()?.name}
              destination={courseMark() && (courseMark()!.stop
                ? <Glyph name={courseMark()!.stop!.startsWith('fleet/') ? 'ship' : 'station'} size={19}/>
                : <Planet id={courseMark()!.world} />)}
              observing={!!observer()}
              hull={integrity(plant(), 'armor')}
              fuel={100 * s().fuel / TANK_CAPACITY}
              activity={!!mission() || encounter.inBattle() || localWork() > 0}
              signals={unreadSignals().count}
              logged={unreadSignals().any}
            >
              {flightLeg()}
            </AdmiralDock>
            </Show>
          </Show>
          <Show when={hasDock() && navy() && !focused() && !inside() && !spaceMap() && (story() || storyNotes().length)}>
            <StoryTrack
              view={story()}
              notices={storyNotes()}
              open={deckBoard() === 'story' || deckBoard() === 'operations'}
              does={storyDoes}
              show={openStory}
              dismiss={dropNote}
            />
          </Show>
          <Show when={props.boards && snapshot()}>
            <Dynamic component={props.boards} deck={deckFrame} />
          </Show>
          <Show when={deckBoard() === 'operations' && !focused()}>
            <desks.OperationsBoard
              picture={duties()}
              escorts={escortRoster(s())}
              force={story()?.fleet.ships}
              wing={plant().wing}
              roll={encounter.game()?.cast.startsWith('exercise:') ? musterRoll(plant().wing, strength()) : squadronRoll()}
              respond={canMap(true) ? () => showMap('threats') : undefined}
              job={job()}
              reviewJob={() => showJobs(undefined, mission()?.kind ?? 'courier')}
              where={whereabouts(s())}
              run={carryOut}
              industry={s().industry}
              fuel={s().liveFuel}
              leg={s().course && s().course!.arrival > s().state.elapsed ? s().course! : undefined}
              stores={() => openIndustry('Stores')}
              decks={!observer() && mode() === 'ship' ? () => board({ level: 'stack' }) : undefined}
              flightDeck={!observer() && mode() === 'ship' && !profile().ship.hull ? () => setPanel('deck') : undefined}
              lead={boardLead()}
              close={() => changeSheet()}
            />
          </Show>
          <Show when={deckBoard() === 'story' && !focused()}>
            <StoryBoard
              view={story()}
              does={storyDoes}
              lead={boardLead()}
              notice={storyNotice()}
              page={storyPage()}
              turn={setStoryPage}
              close={() => changeSheet()}
            />
          </Show>
          <Show when={briefing()}>{(view) => <StoryBriefing view={view()} take={takeOrders} />}</Show>
          <Show when={deckBoard() === 'threats' && !focused() && threats()}>
            {(picture) => (
              <desks.ThreatBoard
                board={picture()}
                watch={watch()}
                show={showThreat}
                follow={(id) => {
                  const ship = threatShip(id);
                  if (ship) followFleet(ship);
                }}
                system={systemWatch}
                intercepts={canMap(true) ? () => showMap('threats') : undefined}
                battle={{
                  title: story()?.raid ? duties().next.title :
                    readyPatrol() ? 'Command ' + readyPatrol()!.ship.name : encounters[watch()?.zone ?? 'core'].title,
                  join: story()?.raid ? undefined : readyPatrol()?.ship.name,
                  on: encounter.inBattle(),
                  hold: s().state.impact ? her() + ' is lost.' : undefined,
                  run: () => {
                    if (story()?.raid) return meetRaid();
                    const patrol = readyPatrol();
                    if (patrol) joinIntercept(patrol);
                    else toggleBattle();
                  },
                }}
                lead={boardLead()}
                contracts={{ cards: hunts()?.cards ?? [], open: openContracts }}
                track={
                  <Show when={watch()}>
                    {(risk) => (
                      <RiskTrack
                        status={s()}
                        watch={risk()}
                        route={canFrameRoute() ? () => camera('course') : undefined}
                      />
                    )}
                  </Show>
                }
                close={() => changeSheet()}
              />
            )}
          </Show>
          <Show when={deckBoard() === 'contracts' && !focused() && hunts()}>
            {(picture) => (
              <desks.ContractBoard
                picture={picture()}
                work={huntWork()}
                clock={{ held: s().paused, toggle: toggleOrbit }}
                lead={boardLead()}
                focus={huntFocus()}
                notice={huntNotice()}
                sign={signHunt}
                drop={dropHunt}
                sweep={sweepHunt}
                course={huntCourse}
                courseHold={courseHold()}
                intercepts={canMap(true) ? huntIntercepts : undefined}
                battle={{
                  hold: s().state.impact ? her() + ' is lost.' : undefined,
                  on: encounter.inBattle(),
                  run: toggleBattle,
                }}
                show={huntShow}
                manage={openManage}
                close={() => changeSheet()}
              />
            )}
          </Show>
          <Show when={deckBoard() === 'economy' && !focused()}>
            {economyBoard(true)}
          </Show>
        </Show>
        <Show when={observer()}>
          {(contact) => (
            <header class="sd-id vf-contact">
              <div class="sd-kicker">
                <span class="sd-mark" /> Following <b>/</b> {contact().ship.faction}
              </div>
              <div class="sd-name">
                <h1>
                  <Show when={props.admiral} fallback={contact().ship.name}>
                    {contactHeading()}
                  </Show>
                </h1>
                <span class="sd-status">{contact().doing ?? name(contact().ship.id) + ' orbit'}</span>
              </div>
              <div class="sd-data">
                <div>
                  <small>Altitude</small>
                  {Math.round(contact().altitude).toLocaleString('en-US')} <em>km</em>
                </div>
                <div>
                  <small>{contact().underWay ? 'Speed' : 'Orbital speed'}</small>
                  {contact().speed.toFixed(2)} <em>km/s</em>
                </div>
              </div>
            </header>
          )}
        </Show>
        <header class="sd-id" hidden={!!observer()}>
          <div class="sd-kicker">
            <span class="sd-mark" /> {followingAuxiliary() ? her() : profile().ship.registry} <b>/</b>
            {followingAuxiliary() ? 'Following' : profile().rank ?? (props.admiral ? 'Admiral' : props.unified ? 'Vessel' : 'Explorer')}
            {resetButton()}
          </div>
          <div class="sd-name">
            <h1>
              <Show when={followingAuxiliary()} fallback={her()}>
                {contactHeading()}
              </Show>
            </h1>
            <Show
              when={!preview() && s().berth}
              fallback={
                <span class="sd-status" data-preview={preview()}>
                  {preview() ? 'Preview' : phaseLabel()}
                </span>
              }
            >
              {(site) => (
                <button
                  class="sd-status sd-dock"
                  title="Choose docking berth"
                  onClick={() => inspect(site(), 'Yard', true)}
                >
                  <span class="sd-berth">
                    <span>{site().name}</span>
                    <span>
                      <span class="sd-berth-dot"> · </span>
                      {berthNames[dockAt(site())]} <Glyph name="down" size={12} />
                    </span>
                  </span>
                </button>
              )}
            </Show>
          </div>
          <div class="sd-data">
            <div class="sd-speed">
              <button
                aria-pressed={speedView() ? 'true' : 'false'}
                onClick={() => camera('speed')}
                title={'Velocity relative to ' + frameName() + ' · Compare frames and Δv'}
              >
                <small>
                  <span>{escort() ? her() : 'Speed'}</span> vs {frameName()} <Glyph name="trends" size={12} />
                </small>
                {speed().value} <em>{speed().unit}</em>
              </button>
            </div>
            <div class="sd-fuel" title={figures().fuel(s().fuel, true) + ' of ' + figures().fuel(tank())}>
              <small>Fuel</small>
              <span class="sd-tank">
                <i style={{ width: percent(s().fuel) }} />
              </span>{' '}
              {percent(s().fuel)}
            </div>
            <button
              class="sd-systems"
              hidden={!!profile().ship.hull}
              aria-label="Ship systems"
              data-alert={!!grid().faults.length || !grid().air}
              onClick={() => showSystems(grid().faults[0] ?? 'r1')}
            >
              <small>Systems</small>
              {grid().faults.length
                ? grid().faults.length + (grid().faults.length === 1 ? ' alert' : ' alerts')
                : grid().used + ' PU'}
            </button>
            <Show when={!speedView() && !courseView() && maneuver()}>
              {(reading) => (
                <div
                  class="sd-thrust"
                  data-burning={s().burn > 0}
                  title="Engine Δv counts thrust. Relative speed also changes with gravity and orbital motion."
                >
                  <Says word="thrust" />
                  <small>{reading().label}</small>
                  {reading().value}
                </div>
              )}
            </Show>
          </div>
        </header>
        <div class="sd-modes" role="group" aria-label={props.unified ? 'Flagship and overlays' : 'Camera'}>
          <Show when={props.unified && !fallback() && (!hasDock() || observer() || followingAuxiliary())}>
            <Says word="home" />
            <button
              class="ad-home"
              aria-label={'Return to flagship ' + (encounter.remote() ? encounter.hud().flagship : her())}
              title={
                encounter.remote()
                  ? 'Follow interceptor'
                  : props.admiral ? 'Follow ' + her() + ' · Double-click for close-up' : 'Return to flagship ' + her()
              }
              onClick={(event) => flagship(!props.admiral || event.detail === 2)}
            >
              <Glyph name={props.admiral ? 'flag' : 'ship'} size={16} /> <span>{encounter.remote() ? encounter.hud().flagship : her()}</span>
            </button>
            <Show when={!hasDock()}>{overlaySwitches()}</Show>
          </Show>
          <Show when={!fallback() && !props.unified}>
            <button
              data-next={zoomHint()?.destination === 'Ship'}
              aria-pressed={mode() === 'ship' || cinematic() ? 'true' : 'false'}
              onClick={() => (encounter.enabled() ? encounter.home() : camera('ship'))}
            >
              <Glyph name="ship" size={16} /> Ship
            </button>
            <button
              data-next={zoomHint()?.destination === 'Tactical'}
              aria-pressed={tactical() ? 'true' : 'false'}
              onClick={tacticalMode}
            >
              <Glyph name="radar" size={16} /> Tactical
            </button>
            <button
              aria-label="Navigation"
              data-next={zoomHint()?.destination === 'Navigation'}
              title="Navigation"
              aria-pressed={navigating() && !routeLens() ? 'true' : 'false'}
              onClick={() => camera('navigation')}
            >
              <Glyph name="compass" size={16} />
              <span>
                Nav<span class="sd-full-name">igation</span>
              </span>
            </button>
            <button
              aria-label="Inner Solar"
              data-next={zoomHint()?.destination === 'Inner Solar'}
              aria-pressed={solar() ? 'true' : 'false'}
              onClick={() => camera('solar')}
            >
              <Glyph name="orbit" size={16} />
              <span>
                <span class="sd-inner">Inner </span>Solar
              </span>
            </button>
          </Show>
          <Show when={!props.unified || fallback()}>
            <button
              aria-label="Velocity"
              title="Relative velocity, speed and burn Δv"
              aria-pressed={speedView() ? 'true' : 'false'}
              onClick={() => camera('speed')}
            >
              <Glyph name="trends" size={16} /> <span>Velocity</span>
            </button>
            <button
              title={props.unified && !fallback() ? 'Fit course in Navigation' : 'Course'}
              class="sd-course-tab"
              aria-label="Course"
              aria-pressed={courseView() || routeLens() ? 'true' : 'false'}
              disabled={!s().course}
              onClick={() => camera('course')}
            >
              <Glyph name="route" size={16} /> <span>Course</span>
            </button>
          </Show>
          <Show when={!hasDock()}>{operations()}</Show>
          <button
            class="sd-expand"
            aria-label={focused() ? 'Restore controls' : 'Focus view'}
            aria-keyshortcuts="F"
            title={focused() ? 'Restore controls (Esc)' : 'Focus view (F)'}
            onClick={toggleFocus}
          >
            <Glyph name={focused() ? 'collapse' : 'expand'} size={17} />
          </button>
        </div>
        <Show when={spaceLayer()}>
          {(layer) => (
            <desks.SpaceOperations
              layer={layer()}
              tab={spaceMap()!.tab}
              status={s()}
              watch={watch()!}
              raided={!!threats()?.groups.some((g) => g.engaged)}
              switchTo={showMap}
              pick={selectPin}
              close={() => closeMap()}
              manage={() => {
                const build = spaceMap()?.tab === 'build';
                const site = layer().mode === 'resources' ? layer().current?.id : undefined;
                closeMap();
                if (build) openIndustry('Fabrication');
                else openManage({ tab: 'Resources', site });
              }}
              report={threatReport}
              bounty={(world) => {
                const card = huntCard(world);
                if (!card || card.state === 'quiet') return;
                return {
                  text: 'Bounty ' + cr(card.bounty) + (card.state === 'hand' ? ' · in hand' : ''),
                  open: () => {
                    closeMap();
                    openContracts(world);
                  },
                };
              }}
              selectContact={(contact, choosing) => {
                setSpaceMap((map) => map && { ...map, threats: layer().current.id, contact, choosing });
                wake();
              }}
              dispatch={dispatchShip}
              recall={recallShip}
              engage={joinIntercept}
              resume={layer().mode === 'threats' && !!layer().patrol && encounter.canResume(layer().patrol!.order)}
              run={canRunPatrol() ? runPatrol : undefined}
              running={!!patrolRun()}
              track={(ship) => {
                closeMap(false);
                followFleet(ship);
                const orbit = scale()?.admiral?.fits.find((f) => f.name === 'Orbit');
                if (orbit) frameView(orbit);
              }}
              launchHold={check(grid(), ['cargo'])?.reason}
              bayHold={check(grid(), ['fab'])?.reason}
              collect={collect}
              repeat={(run) =>
                industryOrder(() => session.keepCollecting(session.industry.local.runs.indexOf(run), !run.repeat))
              }
              build={orderJob}
            />
          )}
        </Show>
        <Show when={canShowDynamics()}>
          <Says word="vectors" />
          <button
            type="button"
            class="sd-vectors"
            aria-label="Flight dynamics"
            aria-keyshortcuts="D"
            title="Flight dynamics · Bow, thrust and relative velocity (D)"
            aria-pressed={dynamics() ? 'true' : 'false'}
            onClick={toggleDynamics}
          >
            <Glyph name="evade" size={15} />
            <span>Dynamics</span>
          </button>
          <Show when={vectors()}>
            <FlightDynamics
              status={s()}
              epoch={session.ship.epoch}
              frame={speedReference()}
              automatic={!reference() || reference() === 'auto' || reference() !== speedReference()}
              select={(id) => {
                setReference(id);
                wake();
              }}
            />
          </Show>
        </Show>
        <Show when={!engaged() && !consoleClock()}>
          <FlightTime
            compact={hasDock()}
            owner={clockOwner()}
            dayClock={profile().dayClock}
            expanded={tray() === 'clock'}
            expand={() => toggleTray('clock')}
            fleet={encounter.patrol() && !preview()}
            rates={encounter.sharedClock() && !preview() ? admiralRates : undefined}
            status={patrolRun() ? { ...s(), paused: false, rate: patrolRun()!.rate } : s()}
            preview={preview()}
            cinematic={cinematic()}
            setRate={setRate}
            toggleOrbit={toggleOrbit}
            toggleFlight={(preview() || !s().planning) && !s().state.impact ? pause : undefined}
          />
        </Show>
        <Show when={courseView()}>
          <CoursePlot scope={() => scope} mount={mountCourse} fallback={fallback()} select={pickContact} wake={wake}
            smartZoom={s().merchantFleet && followFlight()} />
        </Show>
        <Show when={!fallback() && !courseView() && !speedView()}>
          <Show when={hasDock() && !focused()}>
            <div class="am-zoom" role="group" aria-label="Zoom and center">
              <Show when={scale()?.admiral}>
                <button class="am-scale" aria-label="Zoom presets" aria-expanded={tray() === 'zoom' ? 'true' : 'false'}
                  onClick={() => toggleTray('zoom')}>
                  <Show when={tray() !== 'zoom'} fallback={<Glyph name="close" size={17} />}>
                    <i><Glyph name={viewIcon(localGrid() ? 'Local' : smartBand(scale()!.admiral!, routeLens()))} size={19} /></i>
                    <span>{localGrid() ? 'Grid' : smartBand(scale()!.admiral!, routeLens())} <Glyph name="down" size={12} /></span>
                  </Show>
                </button>
              </Show>
              {zoomControls()}
            </div>
          </Show>
          <Says word="stop" when={!!zoomHint()?.stopped && !!zoomHint()?.direction} />
          <div class="sd-zoom" data-laid={hasDock() && sheet() === 'view'} data-stop={zoomHint()?.stopped ? zoomHint()?.direction : undefined}>
            <Show when={!hasDock()}>{zoomControls()}</Show>
            <Show when={hasDock()}>
              {sheetHeader(panel() === 'deck' ? 'Flight deck' : 'View')}
              <div class="am-overlays">{overlaySwitches()}</div>
            </Show>
            <Show when={mode() === 'ship' || engaged()}>
              <button
                ref={(el) => (freeButton = el)}
                class="sd-free-button"
                aria-label="Free view"
                title={engaged() ? 'Free view · Follow any ship or fighter' : 'Free view · Orbit, pan and inspect the ship'}
                onClick={openFreeView}
              >
                <Glyph name="cube" size={18} /> <span>Free view</span>
              </button>
            </Show>
            <Show when={routeLens() && navigationInk()}>
              <div class="sd-projection vs-targets" role="group" aria-label="Course focus">
                <For each={['Route', 'Aurora', 'Arrival'] as const}>
                  {(value) => (
                    <button
                      aria-pressed={vesselTarget() === value ? 'true' : 'false'}
                      onClick={() => focusRoute(value)}
                    >
                      {shown(value)}
                    </button>
                  )}
                </For>
                <Show when={hasDock()}>
                  <button onClick={toggleAssist} title="Compare slingshot passes" aria-label="Slingshot">
                    <Glyph name="evade" size={16} /> <span>Slingshot</span>
                  </button>
                </Show>
                <button
                  aria-label="Orbits"
                  title="Orbits"
                  aria-pressed={orbits() ? 'true' : 'false'}
                  onClick={() => {
                    setOrbits(!orbits());
                    wake();
                  }}
                >
                  <Glyph name="orbit" size={16} />
                  <span>Orbits</span>
                </button>
                <button
                  aria-label="Labels"
                  title="Labels"
                  aria-pressed={labels() ? 'true' : 'false'}
                  onClick={() => {
                    setLabels(!labels());
                    wake();
                  }}
                >
                  <Glyph name="info" size={16} />
                  <span>Labels</span>
                </button>
              </div>
            </Show>
            <Show when={!observer() && navigating() && !routeLens() && (navigationInk() || surface())}>
              <div class="sd-projection" role="group" aria-label="Orbit scale">
                <button
                  aria-pressed={surface() ? 'true' : 'false'}
                  onClick={() => {
                    setPanel(false);
                    setSurface(!surface());
                    wake();
                  }}
                >
                  Surface
                </button>
                <button
                  aria-pressed={!surface() && selectedStop() === LOCAL_RING ? 'true' : 'false'}
                  onClick={() => {
                    setSurface(false);
                    view?.localScale(false);
                  }}
                >
                  Stations
                </button>
                <button
                  aria-pressed={!surface() && selectedStop() === LOCAL_SYSTEM ? 'true' : 'false'}
                  onClick={() => {
                    setSurface(false);
                    view?.localScale(true);
                  }}
                >
                  System
                </button>
                <button
                  class="sd-facilities"
                  onClick={() => {
                    const id = localHost(s(), host());
                    inspect(facilitiesFor(id)[beltSite(id)?.slot ?? 0]);
                  }}
                >
                  Facilities
                </button>
              </div>
            </Show>
            <Show when={!observer() && solar() && navigationInk()}>
              <div class="sd-projection" role="group" aria-label="Solar overlays">
                <button
                  aria-pressed={orbits() ? 'true' : 'false'}
                  onClick={() => {
                    setOrbits(!orbits());
                    wake();
                  }}
                >
                  Orbits
                </button>
                <button
                  aria-pressed={labels() ? 'true' : 'false'}
                  onClick={() => {
                    setLabels(!labels());
                    wake();
                  }}
                >
                  Labels
                </button>
                <button
                  aria-pressed={belt() ? 'true' : 'false'}
                  title="Asteroid belt and mining ports"
                  onClick={() => {
                    setBelt(!belt());
                    wake();
                  }}
                >
                  Belt
                </button>
              </div>
            </Show>
            <Show when={props.unified && !props.admiral && !engaged() && !overhead() && !cinematic()}>
              <button
                class="vf-orbits"
                aria-label="Frame station orbits"
                title="Station orbits and fleet"
                onClick={showOrbits}
              >
                <Glyph name="orbit" size={17} />
              </button>
            </Show>
            <Show when={observer()}>
              {(contact) => (
                <>
                  <button class="sd-range-button" onClick={(event) => flagship(!props.admiral || event.detail === 2)}>
                    <Glyph name="ship" size={15} /> Aurora
                  </button>
                  <Show when={!profile().ship.hull}>
                    <a
                      class="vf-entry"
                      href={referencePage(contact().ship.hull)}
                      title="Open encyclopedia"
                    >
                      <Glyph name="book" size={15} /> Encyclopedia
                    </a>
                  </Show>
                </>
              )}
            </Show>
            <Show when={!observer() && !engaged() && !overhead()}>
              <Show when={mode() === 'ship'}>
                <Show when={!hasDock()}>{deckButtons()}</Show>
                <Show when={panel() === 'deck'}>
                  <div class="sd-ranges sd-flight-deck" role="group" aria-label="Aurora flight deck">
                    <small>
                      UES Aurora <span>CV-01 · 1,477 m</span>
                    </small>
                    <Show when={s().berth}>
                      {(port) => (
                        <button onClick={() => inspect(port(), 'Yard', true)}>
                          <Glyph name="ship" size={16} /> Docking <span>{berthNames[dockAt(port())]}</span>
                        </button>
                      )}
                    </Show>
                    <Show when={destinationPort()}>
                      {(port) => (
                        <button onClick={() => inspect(port(), 'Yard', true)}>
                          <Glyph name="orbit" size={16} /> Arrival berth{' '}
                          <span>
                            {port().name} · {berthNames[dockAt(port())]}
                          </span>
                        </button>
                      )}
                    </Show>
                    <button onClick={() => openTrade()} aria-haspopup="dialog">
                      <Glyph name="orbit" size={16} /> Trade &amp; upgrades
                      <span>{cr(account(traffic(), session.mining).balance)}</span>
                    </button>
                    <Show
                      when={canFly()}
                      fallback={
                        <p role="status">
                          {inYard()
                            ? 'Move to Arm A or Arm B to launch.'
                            : 'Launch locked · ' +
                              manned() +
                              ' fighters and 2 Petrels secured for transit'}
                        </p>
                      }
                    >
                      <button
                        aria-pressed={flightRate() === 1 ? 'true' : 'false'}
                        onClick={() => setSortieSpeed(flightRate() === 1 ? timeCompression : 1)}
                        aria-label="Real-time launches and landings"
                      >
                        <Glyph name="clockwise" size={16} /> Real-time flights
                        <span>{flightRate() === 1 ? 'On · 1×' : 'Off · ' + flightRate() + '×'}</span>
                      </button>
                      <Show
                        when={
                          props.admiral &&
                          canLaunch() &&
                          !encounter.sharedClock() &&
                          (s().deckReserves?.some(
                            (v, i, slots) => v < craftDrive[i < slots.length - 2 ? 'eagles' : 'petrels'].deltaV,
                          ) ||
                            (flights().eagles.ready ?? 4) + (flights().eagles.lost?.length ?? 0) <
                              (flights().eagles.wing?.aboard.length ?? 4) ||
                            (flights().petrels.ready ?? 2) < 2)
                        }
                      >
                        <button
                          onClick={() => {
                            encounter.refuelDeck();
                            refresh();
                          }}
                        >
                          <Glyph name="reset" size={16} />
                          Refuel deck craft<span>At berth</span>
                        </button>
                      </Show>
                      <Show when={props.admiral}>
                        <For each={squadronRoll()} keyed={false}>
                          {(sq) => (
                            <button disabled={!sq().out && !sq().ready} onClick={() => dispatchSquadron(sq().index)}>
                              <Glyph name="ship" size={16} /> {squadronOrder(sq())}
                              <span>{squadronNote(sq())}</span>
                            </button>
                          )}
                        </For>
                      </Show>
                      <Show when={!props.admiral || flights().eagles.live}>
                        <button
                          disabled={!flights().eagles.live && flights().eagles.ready === 0}
                          onClick={() => dispatch('eagles')}
                        >
                          <Glyph name="ship" size={16} /> {flightLabel(flights(), 'eagles')}
                          <span>{complement('eagles')}</span>
                        </button>
                      </Show>
                      <button onClick={openShuttle} class="sd-freight-button">
                        <Glyph name="rocket" size={16} />{' '}
                        {onRun() ? 'Track ' + callSign(firstActive()) : 'Cargo shuttle'}{' '}
                        <span>{onRun() ? traffic().shuttles.filter(away).length + ' active' : 'Trade'}</span>
                      </button>
                      <button onClick={() => watchShuttle(true)}>
                        <Glyph name="layers" size={16} /> Cargo hold{' '}
                        <span>{traffic().hold.filter(Boolean).length * podKg} kg</span>
                      </button>
                      <Show when={!assigned()}>
                        <button
                          disabled={!flights().petrels.live && flights().petrels.ready === 0}
                          onClick={() => dispatch('petrels')}
                        >
                          <Glyph name="rocket" size={16} /> {flightLabel(flights(), 'petrels')}
                          <span>{complement('petrels')}</span>
                        </button>
                      </Show>
                    </Show>
                    <button
                      onClick={() => {
                        view?.inspectDeck();
                        setPanel(false);
                      }}
                    >
                      <Glyph name="focus" size={16} /> Inspect bays
                      <span>B deck</span>
                    </button>
                    <button onClick={() => visit(sites[0])}>
                      <Glyph name="radar" size={16} /> Bases &amp; ports <span>{sites.length} sites</span>
                    </button>
                    <button onClick={() => showSystems()}>
                      <Glyph name="layers" size={16} /> Ship systems{' '}
                      <span>
                        {grid().used} / {grid().capacity} PU
                      </span>
                    </button>
                    <button disabled={preview() || loads().eagles || loads().petrels} onClick={toggleField}>
                      <Glyph name="shield" size={16} />{' '}
                      {plant().off.includes('shield') ? 'Raise shields' : 'Lower shields'}
                      <span>
                        {grid().rows.shield.online
                          ? Math.floor(grid().shield) + '% · ' + grid().rows.shield.power + ' PU'
                          : grid().rows.shield.status}
                      </span>
                    </button>
                    <button onClick={() => showStrike('Plasma hit', grid())}>
                      <Glyph name="shield" size={16} /> Shield drill <span>Simulation</span>
                    </button>
                    <button onClick={() => drill()}>
                      <Glyph name="radar" size={16} /> Weapons drill
                      <span>Simulation</span>
                    </button>
                    <a class="vf-entry" href={referencePage('aurora')}>
                      <Glyph name="book" size={16} /> Encyclopedia <span>3D models</span>
                    </a>
                    <button onClick={() => inspect(fighters.find((f) => f.hull === plant().wing))}>
                      <Glyph name="rocket" size={16} /> Fighter hangar <span>{wingName[plant().wing]}</span>
                    </button>
                    <button
                      onClick={() =>
                        props.unified
                          ? followFleet(earthFleet.find((c) => c.hull === 'karuzara')!)
                          : inspect(earthFleet.find((c) => c.hull === 'karuzara'))
                      }
                    >
                      <Glyph name="layers" size={16} /> Karuzara <span>Asteroid base</span>
                    </button>
                    <button
                      onClick={() => {
                        const site = beltSite(s().reference) ?? beltSite('vesta')!;
                        inspect(orbitalPort(site.id, site.slot));
                      }}
                    >
                      <Glyph name="orbit" size={16} /> Mining fleet{' '}
                      <span>{beltSite(s().reference)?.name ?? 'Vesta'}</span>
                    </button>
                    <button
                      onClick={() => {
                        if (props.unified) {
                          setHost('earth');
                          showOrbits();
                        } else inspect(earthFleet[0]);
                      }}
                    >
                      <Glyph name="ship" size={16} /> Earth fleet <span>{earthFleet.length} contacts</span>
                    </button>
                    <button onClick={() => inspect(s().local?.port ?? facilitiesFor(s().reference)[0])}>
                      <Glyph name="orbit" size={16} /> Orbital facilities <span>3D</span>
                    </button>
                    <button onClick={() => board({ level: 'bridge' })}>
                      <Glyph name="compass" size={16} /> Enter bridge <span>A deck</span>
                    </button>
                    <p>
                      4 quad railguns · 16 mini railguns
                      <br />
                      Torpedo tubes · 4 forward · 2 aft
                      <br />3 missile banks · 2 bow plasma turrets
                      <br />
                      {manned()} fighters · 2 Petrels
                    </p>
                  </div>
                </Show>
              </Show>
              <Show when={!tactical()}>
                <button
                  class="sd-cinema"
                  aria-label="Cinematic"
                  title={cinematic() ? 'Return to manual orbit' : 'Enable cinematic tracking'}
                  aria-pressed={cinematic() ? 'true' : 'false'}
                  onClick={() => {
                    camera(cinematic() ? 'ship' : 'cinematic');
                    if (hasDock()) changeSheet();
                  }}
                >
                  <Glyph name="camera" size={16} /> <span>Cinematic</span>
                </button>
              </Show>
              <button
                class="sd-range-button"
                aria-expanded={panel() === 'view' ? 'true' : 'false'}
                onClick={() => setPanel(panel() === 'view' ? false : 'view')}
              >
                <Glyph name="layers" size={16} /> Layers
              </button>
              <Show when={panel() === 'view'}>
                <div class="sd-ranges sd-layers" role="group" aria-label="View layers">
                  <small>{cinematic() ? 'Cinematic' : tactical() ? 'Tactical' : 'Ship'} layers</small>
                  <For each={tactical() ? layerNames.filter(([id]) => id !== 'shield') : layerNames}>
                    {(entry) => (
                      <button
                        role="switch"
                        aria-checked={layers[closeMode()][entry[0]] ? 'true' : 'false'}
                        onClick={() => {
                          const key = closeMode();
                          setLayers((draft) => {
                            draft[key][entry[0]] = !draft[key][entry[0]];
                          });
                          wake();
                        }}
                      >
                        {tactical() && entry[0] === 'destination' ? 'Contact labels' : entry[1]}
                        <span class="sd-switch" />
                      </button>
                    )}
                  </For>
                </div>
              </Show>
              <Show when={cinematic() && s().planning && s().course}>
                <div class="sd-scenes" role="group" aria-label="Preview maneuvers">
                  <button class="sd-watch" aria-label="Watch flip" title="Watch flip" onClick={() => rehearse(flipCue)}>
                    <Glyph name="reverse" size={14} /> Flip
                  </button>
                  <button
                    class="sd-watch"
                    aria-label="Watch docking"
                    title="Watch docking"
                    onClick={() => rehearse(dockingCue)}
                  >
                    <Glyph name="focus" size={14} /> Dock
                  </button>
                </div>
              </Show>
            </Show>
            <Show when={!cinematic() && !surface()}>
              <Show when={observer()}>
                {(contact) => (
                  <div class="vs-data vf-fleet" role="group" aria-label="Fleet observer">
                    <button class="vs-tracks" aria-pressed={tracks() ? 'true' : 'false'} onClick={toggleTracks}>
                      <Glyph name="route" size={16} />
                      Tracks
                    </button>
                    <label>
                      <small>Following</small>
                      <select
                        aria-label="Follow ship"
                        value={unitOf(contact().ship)}
                        onChange={(e) => {
                          const ship = squadronOf(contact().ship).find((c) => unitOf(c) === e.currentTarget.value);
                          if (ship) followFleet(ship);
                        }}
                      >
                        <For each={squadronOf(contact().ship)}>
                          {(ship) => <option value={unitOf(ship)}>{ship.name}</option>}
                        </For>
                      </select>
                    </label>
                    <div>
                      <small>
                        {contact().ship.hull === 'karuzara'
                          ? 'Span'
                          : contact().ship.hull === 'ton-emora'
                            ? 'Diameter'
                            : inferredLength(contact().ship.hull)
                              ? 'Inferred length'
                              : 'Length'}
                      </small>
                      {contact().ship.span.toLocaleString('en-US')} m
                    </div>
                  </div>
                )}
              </Show>
              <Show when={!engaged() && currentOrbit()}>{(track) => <OrbitPlot track={track()} />}</Show>
              <Show when={props.unified && !observer() && !engaged()}>
                <VesselInstruments
                  contact={focusedUnit()}
                  admiral={props.unified}
                  status={s()}
                  tracks={tracks()}
                  toggle={toggleTracks}
                  velocity={() => camera('speed')}
                  deltaV={() => setInstrument('Δv')}
                  course={() => {
                    if (routeLens() && s().destination) inspect(s().destination!.port, 'Yard', true);
                    else camera('course');
                  }}
                  range={targetRange()}
                  docking={routeLens()}
                />
              </Show>
              <Show when={engaged()}>
                <Show
                  when={props.admiral}
                  fallback={
                    <button
                      aria-pressed={tracks() ? 'true' : 'false'}
                      disabled={!tacticalInk()}
                      class="vb-tracks"
                      title="History and velocity"
                      onClick={toggleTracks}
                    >
                      <Glyph name="route" size={15} /> Tracks
                    </button>
                  }
                >
                  {trackMenu()}
                </Show>
              </Show>
              <div class="sd-perspectives" role="group" aria-label="Camera perspective">
                <Show when={!hasDock() && scale()}>
                  {(step) => (
                    <Show
                      when={step().admiral}
                      fallback={
                        <ZoomRuler
                          step={step()}
                          hint={zoomHint()}
                          fit={props.unified ? smartZoom : undefined}
                          lens={props.unified ? (routeLens() ? 'Course' : mode()) : undefined}
                          zoom={(direction, repeat) => view?.zoom(direction, repeat)}
                          seek={(index) => view?.zoomStop(index)}
                        />
                      }
                    >
                      {admiralRuler()}
                    </Show>
                  )}
                </Show>
                <Show when={scale()?.admiral}>
                  <label class="ad-angle" title="Camera perspective">
                    <DeckIcon name={angles.find((angle) => angle.key === perspective())?.icon ?? 'above'} size={17} />
                    <Glyph name="down" size={11} />
                    <select
                      aria-label="Camera perspective"
                      value={perspective()}
                      onChange={(event) => orient(event.currentTarget.value as ShipPerspective)}
                    >
                      <option value="free">Free orbit</option>
                      <For each={angles}>{(angle) => <option value={angle.key}>{angle.name}</option>}</For>
                    </select>
                  </label>
                </Show>
                <Show when={canFrameRoute()}>
                  <button
                    title="Align the camera with the transfer until you drag"
                    aria-pressed={perspective() === 'flight' ? 'true' : 'false'}
                    onClick={() => { orient('flight'); changeSheet(); }}
                  >
                    <Glyph name="route" size={15} /><span>Flight</span>
                  </button>
                </Show>
                <For each={props.unified ? angles : angles.filter((angle) => angle.key !== 'side')}>
                  {(preset) => (
                    <button
                      aria-label={preset.name}
                      title={preset.key === 'chase' ? 'Follow the bow until you drag' : preset.name}
                      aria-pressed={perspective() === preset.key ? 'true' : 'false'}
                      onClick={() => {
                        orient(preset.key);
                        if (hasDock()) changeSheet();
                      }}
                    >
                      <DeckIcon name={preset.icon} size={18} />
                      <span>{preset.name}</span>
                    </button>
                  )}
                </For>
              </div>
            </Show>
            <Show when={navigating() && navigationInk()}>
              <Show when={panel() === 'assist'}>
                <SlingshotPanel
                  status={s()}
                  settings={assist()}
                  adjust={adjustAssist}
                  close={() => {
                    setPanel(false);
                    wake();
                  }}
                />
              </Show>
            </Show>
            <Show when={tactical() && !observer() && !engaged() && tacticalInk()}>
              <Show when={!props.unified}>
                <button
                  class="bm-open"
                  aria-label="Battle Map"
                  aria-haspopup="dialog"
                  title="Battle Map · 3D orbital grid and engagement drill"
                  onClick={() => {
                    setPanel(false);
                    setOpen(false);
                    view?.cancelZoom();
                    setBattleMap(true);
                  }}
                >
                  <Glyph name="layers" size={16} />
                  Battle<span> Map</span>
                </button>
              </Show>
              <Show when={!formation()}>
                <button
                  class="sn-formation"
                  title="Zoom to formation"
                  aria-label="Zoom to formation"
                  onClick={() => view?.fitRange(props.admiral ? ADMIRAL_FORMATION : FORMATION_FIT)}
                >
                  <Glyph name="ship" size={16} />
                </button>
                <div class="sd-projection" role="group" aria-label="Range scale">
                  <Show when={!props.unified}>
                    {' '}
                    <button
                      aria-pressed={tracks() ? 'true' : 'false'}
                      onClick={toggleTracks}
                      title="Flight track and velocity vector"
                    >
                      Tracks
                    </button>
                  </Show>
                  <button
                    aria-pressed={!linear() ? 'true' : 'false'}
                    title="Logarithmic range scale"
                    onClick={() => {
                      setLinear(false);
                      wake();
                    }}
                  >
                    Log
                  </button>
                  <button
                    aria-pressed={linear() ? 'true' : 'false'}
                    title="Linear range scale"
                    onClick={() => {
                      setLinear(true);
                      wake();
                    }}
                  >
                    Linear
                  </button>
                </div>
              </Show>
              <button
                class="sd-range-button"
                aria-expanded={panel() === 'ranges' ? 'true' : 'false'}
                onClick={() => setPanel(panel() === 'ranges' ? false : 'ranges')}
              >
                Ranges <Glyph name={panel() === 'ranges' ? 'down' : 'up'} size={14} />
              </button>
              <Show when={panel() === 'ranges'}>
                <div class="sd-ranges" role="group" aria-label="Fit range to view">
                  <Show when={s().orbit && !preview()}>
                    <button
                      aria-pressed={showTraffic() ? 'true' : 'false'}
                      onClick={() => {
                        setShowTraffic((v) => !v);
                        wake();
                      }}
                    >
                      <Glyph name="signal" /> Local traffic <span>{showTraffic() ? 'On' : 'Off'}</span>
                    </button>
                  </Show>
                  <button
                    class="sd-distant"
                    aria-pressed={distantPorts() ? 'true' : 'false'}
                    onClick={() => {
                      setDistantPorts(!distantPorts());
                      wake();
                    }}
                  >
                    <Glyph name="radar" size={15} /> Distant ports <span>{distantPorts() ? 'On' : 'Off'}</span>
                  </button>
                  <small>Fit range to view</small>
                  <button onClick={recenter}>
                    <Glyph name="radar" size={14} /> Overview <span>{admiralRange(TACTICAL_FIT, encounter.units())}</span>
                  </button>
                  <button
                    onClick={() => {
                      view?.fitRange(props.admiral ? ADMIRAL_FORMATION : FORMATION_FIT);
                      setPanel(false);
                    }}
                  >
                    <Glyph name="ship" size={14} /> Formation <span>Escorts</span>
                  </button>
                  <For each={armament()}>
                    {(ring) => (
                      <button
                        onClick={() => {
                          view?.fitRange(ring.km);
                          setPanel(false);
                        }}
                      >
                        <i style={{ color: ring.color }} />
                        {ring.label}
                        <span>{admiralRange(ring.km, encounter.units())}</span>
                      </button>
                    )}
                  </For>
                </div>
              </Show>
            </Show>
          </div>
        </Show>

        <Show when={inspecting() && sheet() !== 'course'}>
          <aside class="sd-rendezvous" aria-label="Rendezvous">
            <header>
              <Show when={plotted()} fallback={<Planet id={s().target} />}>
                {(offer) => <Mark to={offer().to} color={offer().color} />}
              </Show>
              <div>
                <h2>{s().plot?.name || name(s().target)}</h2>
                <b>{plotted() ? undefined : s().destination?.port.name}</b>
                <span>
                  {plotted()
                    ? (plotted()!.kind === 'ship' ? 'Ship · ' : 'Station · ') + rangeLabel(plotRange())
                    : targetRange()}
                </span>
              </div>
              <button
                class="sd-rehearse"
                aria-label={s().previewPlaying ? 'Pause rendezvous preview' : 'Preview rendezvous'}
                disabled={!s().course}
                onClick={pause}
              >
                {s().previewPlaying ? <PauseIcon /> : <PlayIcon />}
                {s().previewPlaying ? 'Pause' : preview() ? 'Play' : 'Preview'}
              </button>
              <button aria-label="Close rendezvous details" onClick={dismissRendezvous}>
                <Glyph name="close" size={16} />
              </button>
            </header>
            <Show
              when={s().course}
              fallback={<p role="status">{s().error || (s().plot ? 'Calculating passage…' : 'Calculating transfer…')}</p>}
            >
              {(course) => (
                <div class="sd-prediction">
                  <Show
                    when={s().plot}
                    fallback={
                      <div>
                        <small>{Math.abs(radial()) < 0.005 ? 'Steady' : radial() < 0 ? 'Closing' : 'Opening'}</small>
                        {Math.abs(radial()).toFixed(2)} km/s
                      </div>
                    }
                  >
                    <div>
                      <small>Travel time</small>
                      {figures().span(trip(course()).arrival - trip(course()).start)}
                    </div>
                  </Show>
                  <div>
                    <small>Arrival{zone()}</small>
                    {figures().moment(session.ship.epoch + trip(course()).arrival / SECONDS_PER_DAY)}
                  </div>
                  <div>
                    <small>Fuel left</small>
                    {figures().fuel(trip(course()).left, true)}
                  </div>
                </div>
              )}
            </Show>
          </aside>
        </Show>
        <Show when={planning()}>
          <button
            class="sd-open"
            title="Destinations"
            aria-label={'Destinations · ' + (targets().length + (fleetList()?.reachable.length ?? 0)) + ' destinations'}
            aria-expanded={open() ? 'true' : 'false'}
            onClick={() => {
              setPanel(false);
              navigation(true);
            }}
          >
            <Glyph name="radar" /> <b class="sd-open-label">Destinations</b>{' '}
            <span>{targets().length + (fleetList()?.reachable.length ?? 0)}</span>
          </button>
          <Show when={open() && !hasDock()}>
            <button class="sd-shade" aria-label="Dismiss navigation" onClick={() => setOpen(false)} />
          </Show>
          <Dynamic
            component={props.picker ?? Destinations}
            deck={deckFrame}
            worlds={worldRows()}
            checking={(list()?.pending.length ?? 0) + (fleetList()?.pending.length ?? 0)}
            waiting={list()?.pending}
            blocked={list()!.blocked.map((row) => ({ id: row.body.id, name: row.body.name, reason: row.reason, needed: row.needed }))}
            world={s().plot ? s().reference : s().target}
            stop={s().plot?.to ?? s().call}
            onward={!!s().onward}
            kind={kinds()}
            turn={setKinds}
            deep={!!props.unified}
            kinds={profile().ship.hull ? otherKinds : undefined}
            open={open()}
            chooseWorld={chooseWorld}
            chooseStop={chooseStop}
            look={lookAt}
            close={() => navigation(false)}
            pick={coursePick()}
            settings={
              <>
                <div>
                  <label for="sd-drive">Drive thrust</label>
                  <select id="sd-drive" value={s().drive} onChange={(e) => redrive(Number(e.currentTarget.value))}>
                    <For each={drives()}>{(g) => <option value={g}>{g} G</option>}</For>
                  </select>
                </div>
                <label>
                  Long coast
                  <input
                    type="checkbox"
                    role="switch"
                    checked={s().longCoast && !s().plot}
                    disabled={!!s().plot}
                    onChange={(e) => plan(s().target, s().drive, e.currentTarget.checked, s().call)}
                  />
                </label>
                <Show when={canRefuel() && !coursePick()?.refuel}>
                  <button class="sd-secondary" onClick={refuel}>
                    Refuel at {s().local?.port.name ?? name(s().reference)}
                  </button>
                </Show>
              </>
            }
          />
        </Show>

        <Show when={review()}>
          {(leg) => (
            <Dynamic
              component={props.review!}
              deck={deckFrame}
              origin={(s().plot && s().departure?.port.name) || name(s().course!.origin)}
              target={s().plot?.name ?? name(s().course!.target)}
              station={station()}
              travel={figures().span(leg().arrival - leg().start)}
              wait={leg().departure > leg().start ? figures().span(leg().departure - leg().start) : undefined}
              arrival={figures().moment(session.ship.epoch + leg().arrival / SECONDS_PER_DAY)}
              deltaV={leg().deltaV.toFixed(1) + ' km/s'}
              reserve={figures().fuel(leg().left, true)}
              choose={() => navigation(true)}
              preview={pause}
              execute={execute}
              cancel={s().phase !== 'parked' ? cancel : undefined}
              recovering={onRun()}
            />
          )}
        </Show>
        <Show when={!review()}>
        <Says word="console" when={expandedCourse()} />
        <section class="sd-console" aria-label="Course controls" data-expanded={expandedCourse()} data-docked={docked()}>
          <div class="sd-route">
            <Show
              when={s().plot ?? underway() ?? (parked() ? s().passage : undefined)}
              fallback={<Planet id={parked() || free() ? s().reference : s().target} />}
            >
              {(mark) => <Mark to={mark().to} color={s().offers.find((offer) => offer.to === mark().to)?.color} />}
            </Show>
            <div>
              <small>
                {planning()
                  ? (hasDock() && job() ? (job()!.active && job()!.destination === s().target
                    ? 'Courier · dispatches loaded' : 'Flight only · no job payout') : 'Planned course')
                  : free()
                    ? s().freeFlight?.waypoint ? 'Local orders' : 'Free flight'
                    : parked()
                      ? name(s().reference) + ' orbit'
                      : docked()
                        ? name(s().target) + ' station'
                        : preview()
                          ? 'Preview'
                          : 'In flight'}
              </small>
              <h2>
                <Show when={!docked() && !parked() && !free()}>
                  <span class="sd-origin">
                    {(s().course?.passage && s().departure?.port.name) || name(s().course?.origin ?? s().reference)}
                  </span>
                  <Glyph name="right" />
                </Show>
                {free()
                  ? (flightPath()?.name ?? name(s().reference))
                  : parked()
                    ? (s().local?.port.name ?? (s().passage ? beside(s().passage!) : 'Free orbit'))
                    : docked()
                      ? s().destination?.port.name
                      : s().plot?.name || (underway()?.name ?? name(s().target))}
              </h2>
              <span class="sd-station">
                {free()
                  ? s().burn > 0
                    ? s().burn.toFixed(2) + ' g · Under thrust'
                    : s().state.impact
                      ? 'Impact · ' + s().state.impact
                      : phaseLabel()
                  : parked()
                    ? 'Velocity matched'
                    : station()}
              </span>
            </div>
            <button
              class="sd-details"
              aria-label={expandedCourse() ? (profile().game ? 'Close the course' : 'Collapse course details') : 'Expand course details'}
              aria-expanded={expandedCourse() ? 'true' : 'false'}
              onClick={() => {
                if (hasDock()) changeSheet(expandedCourse() ? undefined : 'course');
                else setDetailsOpen(!detailsOpen());
              }}
            >
              {/* Folded in a game it is gone, and what goes away has a cross. */}
              <Glyph name={expandedCourse() ? (profile().game ? 'close' : 'down') : 'up'} size={16} />
            </button>
          </div>
          <Show
            when={s().course}
            fallback={
              <Show
                when={parked() && circled()}
                fallback={
                  <Show
                    when={flightPath()}
                    fallback={
                      <p role="status" class="sd-error">
                        {s().error || 'Calculating transfer…'}
                      </p>
                    }
                  >
                    {(path) => (
                      <div class="sd-numbers">
                        <Show
                          when={path().orbit}
                          fallback={
                            <div>
                              <small>Trajectory</small>Open
                            </div>
                          }
                        >
                          {(orbit) => (
                            <>
                              <div>
                                <small>Periapsis</small>
                                {Math.round(orbit().peri).toLocaleString('en-US')} km
                              </div>
                              <div>
                                <small>Apoapsis</small>
                                {Math.round(orbit().apo).toLocaleString('en-US')} km
                              </div>
                              <div>
                                <small>Period</small>
                                {figures().span(orbit().period)}
                              </div>
                            </>
                          )}
                        </Show>
                        <div>
                          <small>Tank Δv</small>
                          {availableDeltaV(s().fuel, s().mass, s().course?.drive).toFixed(3)} km/s
                        </div>
                      </div>
                    )}
                  </Show>
                }
              >
                {(orbit) => (
                  <div class="sd-numbers">
                    <div>
                      <small>Altitude</small>
                      {Math.round(orbit().radius - orbit().host.radiusKm).toLocaleString('en-US')} km
                    </div>
                    <div>
                      <small>Orbit period</small>
                      {figures().span(orbit().period)}
                    </div>
                    <div>
                      <small>Orbit speed</small>
                      {orbit().speed.toFixed(2)} km/s
                    </div>
                  </div>
                )}
              </Show>
            }
          >
            {(course) => (
              <Show
                when={planning() || docked()}
                fallback={
                  <div
                    class="sd-progress"
                    style={{ '--percent': routePlayhead(tripLegs(course()), s().state.elapsed) * 100 + '%' }}
                  >
                    <div>
                      <strong>{phaseLabel()}</strong>{' '}
                      {nextEvent(course(), phase(), s().state.elapsed, figures().left, course() === tripLegs(course()).at(-1))}
                      <b>{figures().left(trip(course()).arrival - s().state.elapsed)} left</b>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step=".001"
                      aria-label="Flight progress"
                      disabled={!preview()}
                      value={routePlayhead(tripLegs(course()), s().state.elapsed)}
                      onInput={(e) => {
                        session.seek(e.currentTarget.valueAsNumber);
                        refresh(false);
                      }}
                    />
                  </div>
                }
              >
                <div class="sd-numbers">
                  <div>
                    <small>Travel time</small>
                    {figures().span(trip(course()).arrival - trip(course()).start)}
                    <Show when={trip(course()).departure > trip(course()).start}>
                      <em>Incl. {figures().span(trip(course()).departure - trip(course()).start)} wait</em>
                    </Show>
                  </div>
                  <div>
                    <small>{docked() ? 'Arrived' : 'Arrival'}{zone()}</small>
                    {figures().moment(session.ship.epoch + trip(course()).arrival / SECONDS_PER_DAY)}
                  </div>
                  <div>
                    <small>Δv</small>
                    {trip(course()).deltaV.toFixed(1)} km/s
                  </div>
                  <div>
                    <small>{docked() ? 'Fuel used' : 'Fuel left'}</small>
                    {docked() ? figures().fuel(trip(course()).fuelUsed) : figures().fuel(trip(course()).left, true)}
                  </div>
                </div>
              </Show>
            )}
          </Show>
          <Show when={hasDock() && planning() && expandedCourse()}>
            <button class="am-destinations" onClick={() => navigation(true)}>
              <Glyph name="radar" /> Choose destination
              <span>
                {targets().length
                  ? targets().length + (targets().length === 1 ? ' world' : ' worlds') + ' in reach'
                  : 'Stations and ships'}
              </span>
              <Glyph name="right" size={16} />
            </button>
          </Show>
          <div class="sd-actions">
            <Show when={(parked() || docked()) && consoleClock()}>
              <button class="sd-secondary sd-run-orbit" aria-label={s().paused ? 'Run orbit' : 'Pause orbit'} onClick={toggleOrbit}>
                {s().paused ? <PlayIcon /> : <PauseIcon />} Orbit
              </button>
            </Show>
            <Show when={planning()}>
              <Show when={s().phase !== 'parked'}>
                <button class="sd-secondary sd-cancel" onClick={cancel}>
                  Cancel
                </button>
              </Show>
              <button class="sd-secondary sd-preview" aria-label="Preview" disabled={!s().course} onClick={pause}>
                <PlayIcon /> <span>Preview</span>
              </button>
              <button class="sd-primary" disabled={!s().course} onClick={execute}>
                {onRun() ? 'Recover Petrel' : 'Execute course'} <Glyph name="right" />
              </button>
            </Show>
            <Show when={preview()}>
              <button class="sd-secondary sd-exit" aria-label="Exit preview" onClick={cancel}>
                Exit <span>preview</span>
              </button>
              <button
                class="sd-secondary"
                aria-label={s().previewPlaying ? 'Pause preview' : 'Play preview'}
                onClick={pause}
              >
                {s().previewPlaying ? <PauseIcon /> : <PlayIcon />}
              </button>
              <button class="sd-primary" onClick={execute}>
                {onRun() ? 'Recover Petrel' : 'Execute course'} <Glyph name="right" />
              </button>
            </Show>
            <Show when={s().state.impact}>
              <button class="sd-primary" aria-haspopup="dialog" onClick={() => resetDialog.showModal()}>
                Reset flight
              </button>
            </Show>
            <Show when={!s().planning && !docked() && !parked() && !s().state.impact}>
              <Show when={consoleClock()}>
                <RateSelect
                  rates={encounter.sharedClock() ? admiralRates : undefined}
                  value={s().rate}
                  change={setRate}
                />
              </Show>
              <button class="sd-secondary" onClick={pause}>
                {s().paused ? (
                  <>
                    <PlayIcon /> Resume
                  </>
                ) : (
                  <>
                    <PauseIcon /> Pause
                  </>
                )}
              </button>
              <button class="sd-primary" onClick={plot}>
                <Glyph name="radar" /> {free() ? 'Plot course' : 'Replan'}
              </button>
            </Show>
            <Show when={parked()}>
              <button class="sd-primary" onClick={plot}>
                Plot course <Glyph name="right" />
              </button>
            </Show>
            <Show when={docked()}>
              <Show when={rig()}>
                <button
                  class="sd-secondary sd-mine"
                  data-running={rig()?.active && !s().paused}
                  aria-haspopup="dialog"
                  onClick={() => setMineOpen(true)}
                >
                  Mine
                </button>
              </Show>
              <Show when={profile().freeFuel}>
                <button class="sd-secondary" disabled={!canRefuel()} onClick={refuel}>
                  {canRefuel() ? 'Refuel' : 'Tank full'}
                </button>
              </Show>
              <button class="sd-primary" aria-label="Plot next course" onClick={plot}>
                {rig() ? 'Plot' : 'Plot next course'} <Glyph name="right" />
              </button>
            </Show>
          </div>
          <Show when={canFrameRoute() && expandedCourse()}>
            <button class="am-destinations" onClick={showTransfer}>
              <Glyph name="orbit" /> Transit <span>{planning() ? 'Preview transfer' : 'Fit route'}</span>
              <Glyph name="right" size={16} />
            </button>
            <StationOrbits status={s()} />
          </Show>
          <Show when={!hasDock()}>{resetButton()}</Show>
        </section>
        </Show>
        <Show when={jobsAt()}>
          {(port) => (
            <JobBoard
              initial={port()}
              postingKind={postingKind()}
              signal={!postingKind() && localHub(port().id)?.slot === port().slot}
              now={trafficTime()}
              status={s()}
              shuttle={shuttle()}
              canLaunch={canLaunch()}
              preview={preview()}
              action={jobAction}
              plot={jobCourse}
              fly={jobFlight}
              mine={jobMine}
              close={() => {
                setJobsAt(undefined);
                wake();
              }}
            />
          )}
        </Show>
        <Show when={mineOpen() && rig()}>
          <MiningPanel
            mine={rig()!}
            inspect={() => {
              const site = rig()!.site;
              setMineOpen(false);
              inspect(orbitalPort(site.id, site.slot));
            }}
            paused={s().paused}
            rate={s().rate}
            setRate={setRate}
            operate={operateRig}
            upgrade={() => openTrade(rig()!.site.id)}
            close={() => setMineOpen(false)}
          />
        </Show>
        <dialog
          ref={(el) => (resetDialog = el)}
          class="sd-reset-dialog"
          aria-labelledby="sd-reset-title"
          aria-describedby="sd-reset-description"
        >
          <h2 id="sd-reset-title">{profile().reset?.title ?? 'Reset ' + her() + '’s flight?'}</h2>
          <p id="sd-reset-description">
            <Show when={profile().reset} fallback={<>
            This replaces your saved course, position, fuel, systems, mining progress, cargo, credits, missions,
            contracts, upgrades, bunkers, fabricator work, surveys, stations, cargo jobs and fleet orders in this
            browser. Aurora will start in Earth orbit with a full tank and a new course plotted to the Moon. This can’t
            be undone.</>}>
              {profile().reset?.note}
            </Show>
          </p>
          <div>
            <button class="sd-secondary" onClick={() => resetDialog.close()}>
              {profile().reset?.keep ?? 'Keep flight'}
            </button>
            <button class="sd-secondary sd-confirm" onClick={resetFlight}>
              {profile().reset?.go ?? 'Reset flight'}
            </button>
          </div>
        </dialog>
      </Show>
      </DeckWords>
    </main>
  );
}
