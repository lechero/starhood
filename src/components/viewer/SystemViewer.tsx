import { paths } from '~/router';
import { useNavigate } from '@solidjs/router';
import { TradeSession } from '~/lib/economy/session';
import { ExplorerTraffic } from '~/components/economy/ExplorerTraffic';
import { Traffic } from '~/components/economy/Traffic';
import '~/components/economy/economy.css';
import { FleetCommand } from '~/components/command/FleetCommand';
import { Show, createEffect, createMemo, createSignal, createStore, onSettled } from 'solid-js';

// A small snapshot of the local CNS5/NASA catalog keeps zoom-out available on first load.
import nearbySol from '~/data/nearby.json';
import { Glyph } from '~/components/ui/icons';
import { swipeToClose } from '~/components/ui/sheet';
import { landmarkById } from '~/data/galaxy-landmarks';
import { universePlaceById } from '~/data/universe-places';
import type { DistanceMode, Engine, EngineSnapshot, GalaxyPreset, Layers } from '~/engine';
import { WIDE_VIEWS } from '~/engine/explorer-scale';
import { DEFAULT_LAYERS } from '~/engine/layers';
import type { FlightControls, FlightSnapshot } from '~/engine/flight';
import { LY_AU, PC_AU } from '~/lib/astro/constants';
import { formatDistance } from '~/lib/astro/format';
import { periodDays } from '~/lib/astro/kepler';
import { TERMINATION_SHOCK_AU } from '~/lib/astro/solar-history';
import { HELIOPAUSE_AU, stellarShells, WIND_ENLARGEMENT } from '~/lib/astro/stellar-shells';
import { jdFromUnixMs } from '~/lib/astro/time';
import type { StarField, StarSystem } from '~/lib/astro/types';
import { launchable } from '~/lib/flight/controls';
import { getSystem } from '~/lib/catalog';
import { BodyList } from './BodyList';
import { FLEET_RANGE, SYSTEM_RANGE } from '~/engine/map-scale';
import { ExplorerZoom } from './ExplorerZoom';
import { FlightDeck } from './FlightDeck';
import { GalaxyList } from './GalaxyList';
import { GalaxyPanel } from './GalaxyPanel';
import { InfoPanel } from './InfoPanel';
import { LandmarkCard } from './LandmarkCard';
import { LightHorizon } from './LightHorizon';
import { NeighbourList } from './NeighbourList';
import { NeighbourhoodPanel } from './NeighbourhoodPanel';
import {
  type ViewSettings,
  hasArrival,
  leaveFor,
  loadStarField,
  nearest,
  neighbourAt,
  peekStarField,
  systemHref,
  takeArrival,
} from './neighbours';
import { ScaleBar } from './ScaleBar';
import { ScalePanel, type ViewPreset } from './ScalePanel';
import { StarCard } from './StarCard';
import { DEFAULT_RATE_INDEX, RATES, TimeBar } from './TimeBar';
import { UniverseCard } from './UniverseCard';
import { UniverseList } from './UniverseList';
import { UniversePanel } from './UniversePanel';

// What the engine starts with. The settings store starts from the same values.
const DEFAULTS: ViewSettings & { playing: boolean; reverse: boolean } = {
  playing: true,
  reverse: false,
  distance: 'log',
  size: 'enlarged',
  layers: DEFAULT_LAYERS,
};

/** How long one system's last frame stays up while the next system's view fades in over it. */
const HANDOVER_MS = 700;

const primaryId = (system: StarSystem) =>
  (system.bodies.find((b) => b.parentId === null) ?? system.bodies[0])?.id ?? '';

/** A system just arrived at has nothing measured in it yet. */
const noTarget = (_system: StarSystem): string | null => null;

/** Apoapsis of the outermost planet, AU. Zero when the system has none. */
function planetReach(system: StarSystem): number {
  let reach = 0;
  for (const b of system.bodies) {
    if (b.kind === 'planet' && b.orbit) reach = Math.max(reach, b.orbit.a * (1 + b.orbit.e));
  }
  return reach;
}

/**
 * A time rate at which the innermost planet takes roughly 40 seconds per
 * orbit: a day per second for Sol, an hour per second for a compact system
 * of hot planets.
 */
function suggestedRateIndex(system: StarSystem): number {
  let period = Infinity;
  for (const b of system.bodies) {
    if (b.kind === 'planet' && b.orbit) period = Math.min(period, periodDays(b.orbit));
  }
  if (!Number.isFinite(period)) return DEFAULT_RATE_INDEX;
  const target = Math.log((period * 86_400) / 40);
  let best = 0;
  for (let k = 1; k < RATES.length; k++) {
    if (Math.abs(Math.log(RATES[k]) - target) < Math.abs(Math.log(RATES[best]) - target)) best = k;
  }
  return best;
}

function defaultPresets(system: StarSystem): ViewPreset[] {
  const planets = planetReach(system);
  return [
    ...(planets ? [{ label: 'Planets', au: planets * 1.08 }] : []),
    ...system.regions.map((r) => ({ label: r.name, au: r.outerAu * 1.08 })),
  ];
}

/** The outer system and the map beyond it. */
function starPresets(field: StarField): ViewPreset[] {
  const count = field.ids.length;
  if (count === 0) return [];
  const distanceAu = (n: number) => {
    const o = Math.min(n, count - 1) * 3;
    return Math.hypot(field.positions[o], field.positions[o + 1], field.positions[o + 2]) * PC_AU;
  };
  const near = distanceAu(9) * 1.2;
  const wide = distanceAu(399) * 1.05;
  const views: ViewPreset[] = [];
  if (field.focus !== 'sol') {
    const shells = stellarShells(field.focus, field.focusMass);
    // If a cloud reaches more than halfway to another star, show both on
    // the linear neighbourhood map, including the neighbour in the frame.
    const shared = shells.outerAu * 2 >= distanceAu(0);
    views.push(
      { label: 'Astrosphere', au: shells.windAu, shell: 'regions' },
      {
        label: 'Oort cloud',
        au: shared ? Math.max(shells.outerAu, distanceAu(0)) : shells.outerAu,
        shell: shared ? 'mapClouds' : 'regions',
      },
    );
  }
  return [
    ...views,
    { label: 'Nearest stars', au: near, stars: true },
    ...(wide > near * 1.5 ? [{ label: 'Neighbourhood', au: wide, stars: true }] : []),
  ];
}

/** Beyond the catalogued stars: the Sun's surroundings, its arm, the whole Galaxy, and all that lies past it. */
const GALAXY_PRESETS: ViewPreset[] = (
  [
    ['Local Bubble', 'bubble'],
    ['Orion Arm', 'arm'],
    ['Milky Way', 'galaxy'],
    ['Local Group', 'group'],
    ['Local Supercluster', 'virgo'],
    ['Laniakea', 'laniakea'],
    ['Cosmic web', 'web'],
    ['Observable universe', 'edge'],
  ] as [string, GalaxyPreset][]
).map(([label, galaxy]) => ({ label, au: WIDE_VIEWS[galaxy] * LY_AU, galaxy }));

/** Take a finished view's canvas off the page, at once or after the next view has faded in over it. */
function retire(canvas: HTMLCanvasElement, handOver: boolean) {
  const release = () => {
    canvas.remove();
    (canvas.getContext('webgl2') ?? canvas.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext();
  };
  if (!handOver) return release();
  canvas.classList.add('sh-canvas-parked');
  document.body.append(canvas);
  setTimeout(release, HANDOVER_MS);
}

/**
 * A star system in 3D with its controls. Renders any StarSystem.
 *
 * Solid owns the controls; the engine owns the frame loop. Settings flow to
 * the engine through effects, and the engine reports back a small snapshot a
 * few times a second, so nothing reactive runs per frame.
 *
 * Zooming out leads to the neighbouring stars, and picking one travels to
 * it: the camera glides over, this view hands its pose to that system's
 * view, and that one comes in from where this one left off. Zooming out
 * farther still leads to the Galaxy: the Local Bubble, the Orion Arm and the
 * whole disc with its landmarks. Past that come the other galaxies, and at the
 * end the first light there is.
 */
export function SystemViewer(props: {
  system: StarSystem;
  /** True radius the first view takes in, AU. */
  frameAu?: number;
  presets?: ViewPreset[];
}) {
  let viewport!: HTMLDivElement;
  let labels!: HTMLDivElement;
  const navigate = useNavigate();

  const [settings, setSettings] = createStore(structuredClone(DEFAULTS));
  // The same scale settings as plain values: what a new engine starts from, without subscribing to them.
  const live: ViewSettings = structuredClone({
    distance: DEFAULTS.distance,
    size: DEFAULTS.size,
    layers: DEFAULTS.layers,
  });

  const [focusId, setFocusId] = createSignal(() => primaryId(props.system));
  /** The body the one in focus is measured to: none in a system just arrived at. */
  const [aimId, setAimId] = createSignal<string | null>(() => noTarget(props.system));
  /** True while the next body picked becomes that target and the focus stays put. */
  const [aiming, setAiming] = createSignal(false);
  const [engine, setEngine] = createSignal<Engine | null>(null);
  const [snapshot, setSnapshot] = createSignal<EngineSnapshot | null>(null);
  const [failure, setFailure] = createSignal('');
  /** The neighbouring stars, once they have arrived. */
  const [field, setField] = createSignal<StarField | null>(null);
  /** The neighbouring star picked on the map. */
  const [starId, setStarId] = createSignal<string | null>(null);
  /** Whether the view is inside the system or out among its neighbours. */
  const mapActive = createMemo(() => snapshot()?.mapActive ?? false);
  /** Whether the view is out beyond the catalogued stars, in the Galaxy at large. */
  const galaxyActive = createMemo(() => snapshot()?.galaxyActive ?? false);
  /** Whether it is out among the other galaxies. */
  const universeActive = createMemo(() => snapshot()?.universeActive ?? false);
  /** The landmark of the Galaxy, or the place beyond it, picked on the map; and the one the view was last centred on. */
  const [placeId, setPlaceId] = createSignal<string | null>(null);
  const [centredOn, setCentredOn] = createSignal<string | null>(null);
  const place = createMemo(() => landmarkById(placeId() ?? '') ?? null);
  const farPlace = createMemo(() => universePlaceById(placeId() ?? '') ?? null);
  const placeName = (id: string | null) => (id ? (landmarkById(id) ?? universePlaceById(id))?.name : undefined);
  const [travelling, setTravelling] = createSignal(false);
  const [flight, setFlight] = createSignal<FlightSnapshot | null>(null);
  const [initialRange, setInitialRange] = createSignal<number | null>(null);
  const [trade, setTrade] = createSignal<TradeSession | null>(null);
  const [markets, setMarkets] = createSignal(false);
  const [tradeScale, setTradeScale] = createSignal<DistanceMode>('linear');
  const distance = () => trade() ? tradeScale() : settings.distance;
  const stopTrade = () => {
    trade()?.dispose();
    setTrade(null);
    setMarkets(false);
  };
  const toggleTrade = () => {
    if (trade()) return stopTrade();
    const session = new TradeSession(snapshot()?.jd);
    session.start();
    setTradeScale('linear');
    setTrade(session);
    showPreset({ label: 'Trade', au: 3.1 });
  };
  const [suspended, setSuspended] = createSignal(false);
  // Mount the mission on first use and keep it paused between visits. Its
  // fixed epoch and task groups never replace the sandbox's fleet.
  const [command, setCommand] = createSignal<boolean | null>(null);
  const openCommand = () => {
    const current = flight();
    if (current?.previewPlaying) controls?.togglePreview();
    if (current && !current.paused) controls?.pause();
    closePanels();
    setMarkets(false);
    setCommand(true);
  };
  onSettled(() => {
    const enter = (e: Event) => {
      if (props.system.id !== 'sol') return;
      e.preventDefault();
      openCommand();
    };
    window.addEventListener('starhood:command', enter);
    return () => window.removeEventListener('starhood:command', enter);
  });
  const [bundled, setBundled] = createSignal(false);
  let controls: FlightControls | undefined;
  const [listOpen, setListOpen] = createSignal<boolean | null>(null);
  const [panel, setPanel] = createSignal<'layers' | 'info' | null>(null);

  const closePanels = () => {
    setPanel(null);
    setStarId(null);
    setPlaceId(null);
    if (window.innerWidth < 760) setListOpen(null);
  };
  /** Measure from the body in focus to another. Picking the target again, or the focus itself, lets go of it. */
  const pickAim = (id: string | null) => {
    setAiming(false);
    setAimId(id === focusId() || id === aimId() ? null : id);
    if (window.innerWidth < 760) setListOpen(null);
    setPanel('info');
  };
  /** On a phone the card would cover the bodies there are to pick from, so the list takes its place. */
  const aimFrom = (on: boolean) => {
    setAiming(on);
    if (window.innerWidth >= 760) return;
    setPanel(on ? null : 'info');
    setListOpen(on ? true : null);
  };
  const pickBody = (id: string) => {
    if (aiming()) return pickAim(id);
    closePanels();
    if (id === aimId()) setAimId(null);
    setFocusId(id);
    if (window.innerWidth >= 760) setPanel('info');
  };
  const focusName = createMemo(() => props.system.bodies.find((b) => b.id === focusId())?.name ?? '');
  const swapAim = () => {
    const [from, to] = [focusId(), aimId()];
    if (!to) return;
    setFocusId(to);
    setAimId(from);
  };
  const pickStar = (id: string | null) => {
    closePanels();
    setStarId(id);
  };
  const pickPlace = (id: string | null) => {
    closePanels();
    setPlaceId(id);
  };

  const [rateIndex, setRateIndex] = createSignal(() => suggestedRateIndex(props.system));

  const rate = createMemo(() => RATES[rateIndex()] * (settings.reverse ? -1 : 1));
  const presets = createMemo(() => {
    const own = props.presets ?? defaultPresets(props.system);
    const stars = field();
    return stars ? [...own, ...starPresets(stars), ...GALAXY_PRESETS] : own;
  });
  const neighbours = createMemo(() => {
    const stars = field();
    return stars ? nearest(stars, 80) : [];
  });
  const selected = createMemo(() => {
    const stars = field();
    const id = starId();
    const index = stars && id ? stars.ids.indexOf(id) : -1;
    return stars && index >= 0 ? neighbourAt(stars, index) : null;
  });

  const ringOrigin = createMemo(() => {
    const landmark = place() ?? farPlace();
    const neighbour = selected();
    if (galaxyActive() && landmark) return landmark.name;
    if (mapActive() && neighbour) return neighbour.name;
    if (snapshot()?.anchored) return placeName(centredOn()) ?? props.system.name;
    return focusId() === primaryId(props.system)
      ? props.system.name
      : props.system.bodies.find((b) => b.id === focusId())?.name ?? props.system.name;
  });

  // The engine and three.js arrive as their own chunk, only in the browser,
  // and only once a viewer is actually on screen. Each engine draws to a
  // canvas of its own, so one system's view can fade in over the last.
  createEffect(
    () => ({ system: props.system, frameAu: props.frameAu ?? (planetReach(props.system) * 1.15 || undefined) }),
    ({ system, frameAu }) => {
      let disposed = false;
      let instance: Engine | undefined;
      const canvas = document.createElement('canvas');
      canvas.className = 'sh-canvas';
      viewport.insertBefore(canvas, labels);

      const arrival = takeArrival(system.id);
      const stars = loadStarField(system.id);
      import('~/engine')
        .then(({ createEngine }) => {
          if (disposed) return;
          if (arrival) {
            // Arriving from a neighbour: keep the scale it was being viewed at.
            Object.assign(live, arrival.settings);
            setSettings((s) => {
              s.distance = arrival.settings.distance;
              s.size = arrival.settings.size;
              Object.assign(s.layers, arrival.settings.layers);
            });
          }
          const known = peekStarField(system.id);
          const initial = known ?? (system.id === 'sol' ? nearbySol : null);
          const created = createEngine({
            viewport,
            canvas,
            labels,
            system,
            frameAu,
            jd: jdFromUnixMs(Date.now()),
            playing: DEFAULTS.playing,
            rate: RATES[suggestedRateIndex(system)],
            distance: live.distance,
            size: live.size,
            layers: { ...live.layers },
            stars: initial,
            arrive: arrival?.view,
            onSnapshot: setSnapshot,
            onSystems: openSystems,
            onCloseZoom(id) {
              if (
                system.id === 'sol' &&
                !command() && !trade() &&
                (id === 'sun' || system.bodies.some((b) => b.id === id && launchable(b)))
              )
                launch(FLEET_RANGE);
            },
            onPick: pickBody,
            onAim: pickAim,
            onPickStar: pickStar,
            galaxy: true,
            onPickLandmark: pickPlace,
          });
          instance = created;
          setEngine(created);
          setField(initial);
          setBundled(!!initial && !known);
          if (!known) {
            // On a first run the catalog is still being fetched: ask again until it has stars to give.
            const adopt = (found: Awaited<typeof stars>, triesLeft: number) => {
              if (disposed) return;
              if (found && found.ids.length > 0) {
                created.setStarField(found);
                setField(found);
                setBundled(false);
              } else if (triesLeft > 0) {
                setTimeout(() => {
                  if (!disposed) void loadStarField(system.id).then((next) => adopt(next, triesLeft - 1));
                }, 7000);
              }
            };
            void stars.then((found) => adopt(found, 6));
          }
          // Shown once it has drawn, so the first thing seen is a finished frame.
          requestAnimationFrame(() => requestAnimationFrame(() => (canvas.dataset.live = '')));
        })
        .catch((error: unknown) => {
          console.error(error);
          setFailure('This view needs WebGL, which is not available in this browser.');
        });
      return () => {
        disposed = true;
        stopTrade();
        instance?.dispose();
        controls = undefined;
        setSuspended(false);
        setBundled(false);
        setFlight(null);
        setCommand(null);
        retire(canvas, hasArrival());
        setEngine(null);
        setSnapshot(null);
        setField(null);
        setStarId(null);
        setPlaceId(null);
        setTravelling(false);
      };
    },
  );

  createEffect(
    () => [engine(), settings.playing && !command() && !trade()] as const,
    ([e, playing]) => {
      e?.setPlaying(playing);
    },
  );
  createEffect(
    () => [engine(), rate()] as const,
    ([e, r]) => {
      e?.setRate(r);
    },
  );
  createEffect(
    () => [engine(), distance(), settings.size] as const,
    ([e, distance, size]) => {
      e?.setScale(distance, size);
    },
  );
  createEffect(
    () => [engine(), { ...settings.layers }] as const,
    ([e, layers]) => {
      e?.setLayers(layers);
    },
  );
  createEffect(
    () => [engine(), focusId()] as const,
    ([e, id]) => {
      e?.setFocus(id);
    },
  );
  createEffect(
    () => [engine(), aimId()] as const,
    ([e, id]) => {
      e?.setAim(id);
    },
  );
  createEffect(
    () => [engine(), aiming()] as const,
    ([e, on]) => {
      e?.setAiming(on);
    },
  );
  createEffect(
    () => [engine(), field(), starId()] as const,
    ([e, , id]) => {
      e?.selectStar(id);
    },
  );

  createEffect(
    () => [engine(), placeId()] as const,
    ([e, id]) => {
      e?.selectLandmark(id);
    },
  );

  /** Glide to the selected star, then open its system where the camera ends up. */
  const travel = async () => {
    const e = engine();
    const star = selected();
    if (!e || !star || travelling()) return;
    setTravelling(true);
    // Fetch the destination while the camera is on its way, so the hand-over takes one frame.
    const ready = Promise.all([star.id === 'sol' ? null : getSystem(star.id), loadStarField(star.id)]).catch(
      () => null,
    );
    const view = await e.travelTo(star.id);
    if (!view) return setTravelling(false);
    await ready;
    leaveFor(star.id, view, live);
    navigate(systemHref(star.id));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (controls && !suspended()) return;
    if (event.key === ' ' && event.target === viewport && !trade()) {
      event.preventDefault();
      setSettings((s) => {
        s.playing = !s.playing;
      });
    } else if (event.key === 'Escape') {
      if (aiming()) aimFrom(false);
      else closePanels();
    }
  };

  const launch = (range: number | null = null) => {
    const e = engine();
    if (!e || travelling() || flight()) return;
    stopTrade();
    setInitialRange(range);
    if (controls) {
      closePanels();
      controls.resume();
      setSuspended(false);
      viewport.focus();
      return;
    }
    const site = props.system.bodies.find((b) => b.id === focusId() && launchable(b));
    closePanels();
    controls = e.launch(site?.id ?? 'earth', setFlight);
    viewport.focus();
  };
  const exitFlight = () => {
    controls?.exit();
    controls = undefined;
    setFlight(null);
    viewport.focus();
  };

  const goHome = () => {
    setCentredOn(null);
    closePanels();
    setFocusId(primaryId(props.system));
    engine()?.resetView();
  };

  const setLayer = <K extends keyof Layers,>(key: K, value: Layers[K]) => {
    live.layers[key] = value;
    setSettings((s) => void (s.layers[key] = value));
  };
  const showPreset = (preset: ViewPreset) => {
    closePanels();
    setCentredOn(null);
    if (preset.shell) setLayer(preset.shell, true);
    setFocusId(primaryId(props.system));
    if (preset.galaxy) engine()?.showGalaxy(preset.galaxy);
    else engine()?.frameExtent(preset.au, preset.shell ? 1.28 : 1);
  };
  const showGalaxy = (view: GalaxyPreset) => showPreset(GALAXY_PRESETS.find((p) => p.galaxy === view)!);
  const voyage = (home: boolean) => {
    closePanels();
    setCentredOn(null);
    setFocusId(primaryId(props.system));
    engine()?.voyage(home);
  };
  /** Select a landmark of the Galaxy, or a place beyond it, and carry the view over to it. */
  const goToPlace = (id: string) => {
    pickPlace(id);
    setCentredOn(id);
    engine()?.goToLandmark(id);
  };
  const nearby = createMemo(() => presets().find((p) => p.stars));
  const openSystems = () => {
    const preset = nearby();
    if (!preset) return;
    if (controls && !suspended()) {
      controls.suspend();
      setSuspended(true);
      setFlight(null);
    }
    showPreset(preset);
  };
  const togglePanel = (next: 'layers' | 'info') => {
    const open = panel() !== next;
    closePanels();
    if (open) setPanel(next);
  };

  const viewer = (
    <main
      aria-hidden={command() || markets() ? 'true' : undefined}
      inert={!!command() || markets()}
      class="sh-viewer absolute inset-0 overflow-hidden"
      onKeyDown={onKeyDown}
    >
      <div
        ref={(el) => (viewport = el)}
        tabindex="0"
        role="application"
        aria-label={
          flight()
            ? 'Fleet navigation. Select a ship and choose a destination. Queue orders or execute them. Space pauses or resumes the fleet.'
            : `3D view of the ${props.system.name} system. Drag to rotate, scroll to zoom, space to pause. Zoom out to reach the neighbouring stars, the Milky Way, and the edge of the observable universe.`
        }
        class="absolute inset-0 cursor-grab touch-none outline-none active:cursor-grabbing"
        onPointerDown={closePanels}
      >
        <div ref={(el) => (labels = el)} class="pointer-events-none absolute inset-0 overflow-hidden" />
      </div>

      <Show when={!engine()}>
        <div class="pointer-events-none absolute inset-0 grid place-items-center">
          <p class="tabular text-xs tracking-widest text-subtle uppercase">
            {failure() || `Loading ${props.system.name}…`}
          </p>
        </div>
      </Show>

      <Show
        when={flight()}
        fallback={
          <div class="sh-hud">
            <Show when={props.system.id === 'sol'}>
              <button
                type="button"
                class="sh-mode"
                aria-label={suspended() ? 'Resume flight' : 'Ship simulator'}
                title={suspended() ? 'Resume flight' : 'Ship simulator'}
                disabled={!engine() || travelling()}
                onClick={() => launch()}
              >
                <Glyph name="rocket" size={19} />
                <span class="sh-mode-long">{suspended() ? 'Resume flight' : 'Ship simulator'}</span>
                {/* Narrow screens have room for one word beside the navigation. */}
                <span class="sh-mode-short">{suspended() ? 'Resume' : 'Fly'}</span>
              </button>
            </Show>
            <aside class={['sh-list', { 'is-open': listOpen() === true, 'is-closed': listOpen() === false }]}>
              <Show
                when={mapActive() && field()}
                fallback={
                  <BodyList
                    system={props.system}
                    parentAu={snapshot()?.parentAu}
                    focusId={focusId()}
                    onFocus={pickBody}
                    onCollapse={() => setListOpen(false)}
                    onStars={nearby() ? () => showPreset(nearby()!) : undefined}
                  />
                }
              >
                {(stars) => (
                  <Show
                    when={galaxyActive()}
                    fallback={
                      <NeighbourList
                        systemName={props.system.name}
                        lightTime={settings.layers.lightTime}
                        stars={neighbours()}
                        shown={stars().ids.length}
                        catalogued={stars().catalogued}
                        bundled={bundled()}
                        selectedId={starId()}
                        onSelect={pickStar}
                        onHome={goHome}
                      />
                    }
                  >
                    <Show
                      when={universeActive()}
                      fallback={
                        <GalaxyList
                          systemName={props.system.name}
                          selectedId={placeId()}
                          onSelect={goToPlace}
                          onView={showGalaxy}
                          onHome={goHome}
                        />
                      }
                    >
                      <UniverseList
                        systemName={props.system.name}
                        selectedId={placeId()}
                        lightTime={settings.layers.lightTime}
                        onSelect={goToPlace}
                        onView={showGalaxy}
                        onHome={goHome}
                      />
                    </Show>
                  </Show>
                )}
              </Show>
            </aside>
            <button
              type="button"
              class="sh-list-open sh-tool panel"
              aria-label="Show system objects"
              onClick={() => {
                closePanels();
                setListOpen(true);
              }}
            >
              <Glyph name="panel" /> <span class="hidden sm:inline">Objects</span>
            </button>
            <div class="sh-tools">
              <div class="ex-model panel" role="group" aria-label="Star map coverage">
                <button type="button" aria-pressed={!settings.layers.galaxyModel ? 'true' : 'false'}
                  title="Catalogued stars, landmarks and measured arm segments"
                  onClick={() => setLayer('galaxyModel', false)}>
                  <i /> Known
                </button>
                <button type="button" aria-pressed={settings.layers.galaxyModel ? 'true' : 'false'}
                  title="Also show the illustrative sky, stellar shells, inferred arms and modelled galaxy"
                  onClick={() => setLayer('galaxyModel', true)}>
                  <i /> Known + model
                </button>
              </div>
              <Show when={props.system.id === 'sol'}>
                <button
                  class="sh-tool panel sh-traffic"
                  aria-label="Trade traffic"
                  aria-pressed={trade() ? 'true' : 'false'}
                  title="Show live freight on Sol"
                  type="button"
                  disabled={!engine() || travelling()}
                  onClick={toggleTrade}
                >
                  <Glyph name="route" size={17} /> <span>Traffic</span>
                </button>
                <button
                  class="sh-tool panel sh-fleet-map"
                  aria-label="Fleet map"
                  title="Zoom from the solar system to your fleet"
                  type="button"
                  disabled={!engine() || travelling()}
                  onClick={() => launch(SYSTEM_RANGE)}
                >
                  <Glyph name="orbit" size={17} />
                  <span>Fleet map</span>
                </button>
              </Show>
              <a
                class="sh-command-mobile sh-tool panel"
                aria-label="Fleet command"
                href={paths.command()}
                onClick={(e) => {
                  if (props.system.id === 'sol' && !e.metaKey && !e.ctrlKey) {
                    e.preventDefault();
                    openCommand();
                  }
                }}
              >
                <Glyph name="shield" size={16} /> Command
              </a>
              <button
                type="button"
                class="sh-tool panel"
                aria-pressed={panel() === 'layers' ? 'true' : 'false'}
                onClick={() => togglePanel('layers')}
              >
                <Glyph name="layers" /> Layers <Glyph name="down" size={14} />
              </button>
              <button
                type="button"
                class="sh-tool panel"
                title="Body details"
                aria-label="Body details"
                aria-pressed={panel() === 'info' ? 'true' : 'false'}
                onClick={() => togglePanel('info')}
              >
                <Glyph name="info" />
              </button>
            </div>
            <div class="sh-detail" data-sheet>
              <Show when={panel() || selected() || place() || farPlace()}>
                <div class="sh-sheet-head" ref={swipeToClose(closePanels)}>
                  <h2>{selected() ? 'Star system' : place() ? 'Landmark' : farPlace() ? 'Place' : panel() === 'info' ? 'Details' : 'Layers'}</h2>
                  <button type="button" class="sh-icon" aria-label="Close panel" onClick={closePanels}>
                    <Glyph name="close" />
                  </button>
                </div>
              </Show>
              <Show when={selected()}>
                {(star) => (
                  <StarCard
                    star={star()}
                    layers={settings.layers}
                    systemName={props.system.name}
                    travelling={travelling()}
                    bundled={bundled()}
                    separate={suspended()}
                    onTravel={() => void travel()}
                    onClose={closePanels}
                  />
                )}
              </Show>
              <Show when={place()}>
                {(landmark) => (
                  <LandmarkCard
                    place={landmark()}
                    anchored={!!snapshot()?.anchored && centredOn() === landmark().id}
                    onGo={() => goToPlace(landmark().id)}
                    onClose={closePanels}
                  />
                )}
              </Show>
              <Show when={farPlace()}>
                {(far) => (
                  <UniverseCard
                    place={far()}
                    anchored={!!snapshot()?.anchored && centredOn() === far().id}
                    onGo={() => goToPlace(far().id)}
                    onClose={closePanels}
                  />
                )}
              </Show>
              <Show when={panel() === 'layers' && universeActive()}>
                <UniversePanel
                  name={props.system.name}
                  layers={settings.layers}
                  onLayer={setLayer}
                  onView={showGalaxy}
                  onHome={goHome}
                />
              </Show>
              <Show when={panel() === 'layers' && galaxyActive() && !universeActive()}>
                <GalaxyPanel
                  name={props.system.name}
                  layers={settings.layers}
                  onLayer={setLayer}
                  onView={showGalaxy}
                  onHome={goHome}
                />
              </Show>
              <Show when={panel() === 'layers' && mapActive() && !galaxyActive()}>
                <NeighbourhoodPanel
                  id={props.system.id}
                  name={props.system.name}
                  stars={props.system.starCount ?? 1}
                  mass={field()?.focusMass ?? null}
                  layers={settings.layers}
                  presets={presets()}
                  onLayer={setLayer}
                  onPreset={showPreset}
                  onHome={goHome}
                />
              </Show>
              <Show when={panel() === 'layers' && !mapActive()}>
                <ScalePanel
                  system={props.system}
                  field={field()}
                  jd={snapshot()?.jd ?? null}
                  onSeek={(jd) => {
                    stopTrade();
                    setSettings((s) => void (s.playing = false));
                    engine()?.setJd(jd);
                  }}
                  distance={distance()}
                  size={settings.size}
                  layers={settings.layers}
                  presets={presets()}
                  onDistance={(mode) => {
                    if (trade()) return void setTradeScale(mode);
                    live.distance = mode;
                    setSettings((s) => void (s.distance = mode));
                  }}
                  onSize={(mode) => {
                    live.size = mode;
                    setSettings((s) => void (s.size = mode));
                  }}
                  onLayer={setLayer}
                  onPreset={showPreset}
                />
              </Show>
              <Show when={panel() === 'info'}>
                <InfoPanel system={props.system} focusId={focusId()} lightTime={settings.layers.lightTime}
                  jd={snapshot()?.jd} parentAu={snapshot()?.parentAu?.[focusId()]}
                  aimId={aimId()} aiming={aiming()} onAiming={aimFrom}
                  onClearAim={() => pickAim(null)} onSwapAim={swapAim} />
              </Show>
            </div>
            <Show when={snapshot()}>
              {(view) => (
                <ExplorerZoom
                  snapshot={view()}
                  presets={presets()}
                  light={settings.layers.lightTime}
                  rings={settings.layers.mapRings}
                  origin={ringOrigin()}
                  onBounds={(rects) => engine()?.reserve('zoom', rects)}
                  onRings={() => setLayer('mapRings', !settings.layers.mapRings)}
                  onLight={() => setLayer('lightTime', !settings.layers.lightTime)}
                  onVoyage={voyage}
                  onHome={goHome}
                  onPreset={showPreset}
                  onZoom={factor => engine()?.zoom(factor)}
                  onSeek={au => engine()?.seekRadius(au)}
                />
              )}
            </Show>
            <div class={['sh-scale', { 'is-light': settings.layers.lightTime }]}>
              <ScaleBar snapshot={snapshot()} logarithmic={distance() === 'log'} lightTime={settings.layers.lightTime}
                ringOrigin={settings.layers.mapRings ? ringOrigin() : undefined} />
            </div>
            <Show when={aiming()}>
              <div class="sh-aiming panel" role="status">
                <span>Pick a body to measure to<i> from {focusName()}</i></span>
                <button type="button" onClick={() => aimFrom(false)}>Cancel</button>
              </div>
            </Show>
            <Show when={props.system.id === 'sol' && settings.layers.currentSheet && !mapActive() &&
              (snapshot()?.viewAu ?? 0) >= 70 && (snapshot()?.viewAu ?? 0) < 2000}>
              <div class="sh-shell-key sh-wind-key" aria-label="Modelled solar wind">
                <span class="text-fuchsia-200">Shock ≈ {formatDistance(TERMINATION_SHOCK_AU, settings.layers.lightTime)}</span>
                <span class="text-cyan-200">Heliopause ≈ {formatDistance(HELIOPAUSE_AU, settings.layers.lightTime)}</span>
                <Show when={snapshot()?.windDays} fallback={<span>Wind history incomplete</span>}>
                  {(days) => <span>Model wind ≈ {Math.round(days())} days</span>}
                </Show>
              </div>
            </Show>
            <Show when={galaxyActive() && snapshot()}>
              {(view) => <LightHorizon snapshot={view()} centredOn={centredOn()} onBounds={(rects) => engine()?.reserve('caption', rects)} />}
            </Show>
            <Show when={universeActive()}>
              <div class="sh-shell-key sh-galaxy-key" aria-label="Universe key">
                <Show
                  when={(snapshot()?.viewAu ?? 0) < 2.5e9 * LY_AU}
                  fallback={
                    <Show when={settings.layers.universeQuasars}>
                      <span class="flex items-center gap-1.5">
                        Quasars, near <i class="sh-redshift" /> long ago
                      </span>
                      <span class="sh-galaxy-key-note">Wedges are where surveys have looked</span>
                    </Show>
                  }
                >
                  <Show when={settings.layers.universeGalaxies}>
                    <span class="flex items-center gap-1.5"><i class="sh-dot" style={{ background: '#ffc685' }} /> Old, smooth</span>
                    <span class="flex items-center gap-1.5"><i class="sh-dot" style={{ background: '#9bc6ff' }} /> Spiral</span>
                  </Show>
                  <Show when={settings.layers.universeFlows && settings.layers.galaxyModel && (snapshot()?.viewAu ?? 0) > 5e7 * LY_AU}>
                    <span class="flex items-center gap-1.5"><i class="w-5 border-t border-violet-300" /> Drift (model)</span>
                  </Show>
                  <span class="sh-galaxy-key-note">Every dot is a real galaxy</span>
                </Show>
              </div>
            </Show>
            <Show when={galaxyActive() && !universeActive()}>
              <div class="sh-shell-key sh-galaxy-key" aria-label="Galaxy key">
                <Show when={settings.layers.galaxyArms}>
                  <span class="flex items-center gap-1.5"><i class="w-5 border-t border-fg/80" /> Measured arm</span>
                  <Show when={settings.layers.galaxyModel}>
                    <span class="flex items-center gap-1.5"><i class="w-5 border-t border-dashed border-fg/80" /> Inferred</span>
                  </Show>
                </Show>
                <span class="sh-galaxy-key-note">{settings.layers.galaxyModel ? 'Modelled star field' : 'Known only'}</span>
              </div>
            </Show>
            <Show when={mapActive() && !galaxyActive() && settings.layers.galaxyModel && (settings.layers.mapClouds || settings.layers.mapWind)}>
              <div class="sh-shell-key" aria-label="Stellar shell key">
                <Show when={settings.layers.mapClouds}><span class="text-sky-300">Oort clouds</span></Show>
                <Show when={settings.layers.mapWind}>
                  <span class="text-amber-300">Wind {settings.layers.mapWindEnlarged ? '×' + WIND_ENLARGEMENT : '×1'}</span>
                </Show>
                <span class="flex items-center gap-1"><i class="w-4 border-t border-dashed" /> Solar reference</span>
              </div>
            </Show>
            <Show when={trade()} fallback={
              <TimeBar
                jd={snapshot()?.jd ?? null}
                playing={settings.playing}
                reverse={settings.reverse}
                rateIndex={rateIndex()}
                onPlaying={(playing) => setSettings((s) => void (s.playing = playing))}
                onReverse={(reverse) => setSettings((s) => void (s.reverse = reverse))}
                onRateIndex={setRateIndex}
                onNow={() => engine()?.setJd(jdFromUnixMs(Date.now()))}
              />
            }>
              {(session) => (
                <Show when={!markets() && !command()}>
                  <ExplorerTraffic engine={engine()!} session={session()} inspect={() => setMarkets(true)} exit={stopTrade} />
                </Show>
              )}
            </Show>
          </div>
        }
      >
        {(status) => (
          <FlightDeck
            status={status()}
            controls={controls!}
            initialRange={initialRange()}
            onCommand={openCommand}
            covered={!!command()}
            onExit={exitFlight}
            onSystems={openSystems}
            onZoom={(factor) => engine()?.zoom(factor)}
          />
        )}
      </Show>
    </main>
  );
  return (
    <>
      {viewer}
      <Show when={markets() && trade()}>
        {(session) => (
          <section class="sol-economy explorer-markets" aria-label="Sol trade traffic">
            <div class="economy-bar">
              <button type="button" onClick={() => setMarkets(false)}><Glyph name="left" /> Back to Sol</button>
              <strong>Live traffic</strong>
            </div>
            <Traffic lanes={session()} />
          </section>
        )}
      </Show>
      <Show when={command() !== null}>
        <div hidden={!command()} class="embedded-command">
          <FleetCommand
            open={!!command()}
            onExit={() => {
              setCommand(false);
              requestAnimationFrame(() => viewport.focus());
            }}
          />
        </div>
      </Show>
    </>
  );
}
