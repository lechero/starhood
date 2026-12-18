import { useNavigate } from '@solidjs/router';
import { Show, createEffect, createMemo, createSignal, createStore } from 'solid-js';

import type { DistanceMode, Engine, EngineSnapshot, Layers, SizeMode } from '~/engine';
import { PC_AU } from '~/lib/astro/constants';
import { jdFromUnixMs } from '~/lib/astro/time';
import type { StarField, StarSystem } from '~/lib/astro/types';
import { getSystem } from '~/lib/catalog';
import { BodyList } from './BodyList';
import { InfoPanel } from './InfoPanel';
import { NeighbourList } from './NeighbourList';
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

// What the engine starts with. The settings store starts from the same values.
const DEFAULTS = {
  playing: true,
  reverse: false,
  distance: 'linear' as DistanceMode,
  size: 'enlarged' as SizeMode,
  layers: { orbits: true, labels: true, regions: true, grid: false, stars: true } as Layers,
};

/** How long one system's last frame stays up while the next system's view fades in over it. */
const HANDOVER_MS = 700;

const primaryId = (system: StarSystem) => (system.bodies.find((b) => b.parentId === null) ?? system.bodies[0])?.id ?? '';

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
    if (b.kind === 'planet' && b.orbit) period = Math.min(period, 360 / b.orbit.n);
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

/** Views out among the neighbouring stars: the closest handful, and the wider neighbourhood. */
function starPresets(field: StarField): ViewPreset[] {
  const count = field.ids.length;
  if (count === 0) return [];
  const distanceAu = (n: number) => {
    const o = Math.min(n, count - 1) * 3;
    return Math.hypot(field.positions[o], field.positions[o + 1], field.positions[o + 2]) * PC_AU;
  };
  const near = distanceAu(9) * 1.2;
  const wide = distanceAu(399) * 1.05;
  return [
    { label: 'Nearest stars', au: near, stars: true },
    ...(wide > near * 1.5 ? [{ label: 'Neighbourhood', au: wide, stars: true }] : []),
  ];
}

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
 * view, and that one comes in from where this one left off.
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
  const [engine, setEngine] = createSignal<Engine | null>(null);
  const [snapshot, setSnapshot] = createSignal<EngineSnapshot | null>(null);
  const [failure, setFailure] = createSignal('');
  /** The neighbouring stars, once they have arrived. */
  const [field, setField] = createSignal<StarField | null>(null);
  /** The neighbouring star picked on the map. */
  const [starId, setStarId] = createSignal<string | null>(null);
  /** Whether the view is inside the system or out among its neighbours. */
  const [scope, setScope] = createSignal<'system' | 'stars'>('system');
  const [travelling, setTravelling] = createSignal(false);

  const [rateIndex, setRateIndex] = createSignal(() => suggestedRateIndex(props.system));

  const rate = createMemo(() => RATES[rateIndex()] * (settings.reverse ? -1 : 1));
  const presets = createMemo(() => {
    const own = props.presets ?? defaultPresets(props.system);
    const stars = field();
    return stars ? [...own, ...starPresets(stars)] : own;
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

  const onSnapshot = (next: EngineSnapshot) => {
    setSnapshot(next);
    // Two thresholds, so the panels do not flicker while the view hovers at the edge.
    setScope((now) => (next.neighbourhood > 0.6 ? 'stars' : next.neighbourhood < 0.35 ? 'system' : now));
  };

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
              s.layers = { ...arrival.settings.layers };
            });
          }
          const known = peekStarField(system.id);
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
            stars: known,
            arrive: arrival?.view,
            onSnapshot,
            onPick: setFocusId,
            onPickStar: setStarId,
          });
          instance = created;
          setEngine(created);
          setField(known);
          if (!known) {
            // On a first run the catalog is still being fetched: ask again until it has stars to give.
            const adopt = (found: Awaited<typeof stars>, triesLeft: number) => {
              if (disposed || !found) return;
              if (found.ids.length > 0) {
                created.setStarField(found);
                setField(found);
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
        instance?.dispose();
        retire(canvas, hasArrival());
        setEngine(null);
        setSnapshot(null);
        setField(null);
        setStarId(null);
        setScope('system');
        setTravelling(false);
      };
    },
  );

  createEffect(
    () => [engine(), settings.playing] as const,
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
    () => [engine(), settings.distance, settings.size] as const,
    ([e, distance, size]) => {
      e?.setScale(distance, size);
    },
  );
  createEffect(
    () =>
      [
        engine(),
        settings.layers.orbits,
        settings.layers.labels,
        settings.layers.regions,
        settings.layers.grid,
        settings.layers.stars,
      ] as const,
    ([e, orbits, labelsOn, regions, grid, stars]) => {
      e?.setLayers({ orbits, labels: labelsOn, regions, grid, stars });
    },
  );
  createEffect(
    () => [engine(), focusId()] as const,
    ([e, id]) => {
      e?.setFocus(id);
    },
  );
  createEffect(
    () => [engine(), field(), starId()] as const,
    ([e, , id]) => {
      e?.selectStar(id);
    },
  );

  /** Glide to the selected star, then open its system where the camera ends up. */
  const travel = async () => {
    const e = engine();
    const star = selected();
    if (!e || !star || travelling()) return;
    setTravelling(true);
    // Fetch the destination while the camera is on its way, so the hand-over takes one frame.
    const ready = Promise.all([star.id === 'sol' ? null : getSystem(star.id), loadStarField(star.id)]).catch(() => null);
    const view = await e.travelTo(star.id);
    if (!view) return setTravelling(false);
    await ready;
    leaveFor(star.id, view, live);
    navigate(systemHref(star.id));
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === ' ') {
      event.preventDefault();
      setSettings((s) => {
        s.playing = !s.playing;
      });
    } else if (event.key === 'Escape') {
      setStarId(null);
    }
  };

  const goHome = () => {
    setStarId(null);
    setFocusId(primaryId(props.system));
    engine()?.frameExtent(presets()[0]?.au ?? 1);
  };

  return (
    <main class="fixed inset-0 overflow-hidden">
      <div
        ref={(el) => (viewport = el)}
        tabindex="0"
        role="application"
        aria-label={`3D view of the ${props.system.name} system. Drag to rotate, scroll to zoom, space to pause. Zoom out to reach the neighbouring stars.`}
        class="absolute inset-0 cursor-grab touch-none outline-none active:cursor-grabbing"
        onKeyDown={onKeyDown}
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

      {/* Heads-up display. The wrapper ignores the pointer so the scene stays draggable between panels. */}
      <div class="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between gap-3 p-3 pt-16">
        <div class="flex min-h-0 flex-1 items-start justify-between gap-3">
          <div class="hidden max-h-full min-h-0 md:flex">
            <Show
              when={scope() === 'stars' && settings.layers.stars && field()}
              fallback={<BodyList system={props.system} focusId={focusId()} onFocus={setFocusId} />}
            >
              {(stars) => (
                <NeighbourList
                  systemName={props.system.name}
                  stars={neighbours()}
                  shown={stars().ids.length}
                  catalogued={stars().catalogued}
                  selectedId={starId()}
                  onSelect={setStarId}
                  onHome={goHome}
                />
              )}
            </Show>
          </div>
          <div class="ml-auto flex max-h-full flex-col gap-3 overflow-y-auto">
            {/* First in the column: it is what was just picked, and its button must not be below the fold. */}
            <Show when={selected()}>
              {(star) => (
                <StarCard
                  star={star()}
                  systemName={props.system.name}
                  travelling={travelling()}
                  onTravel={() => void travel()}
                  onClose={() => setStarId(null)}
                />
              )}
            </Show>
            <ScalePanel
              distance={settings.distance}
              size={settings.size}
              layers={settings.layers}
              presets={presets()}
              onDistance={(mode) => {
                live.distance = mode;
                setSettings((s) => void (s.distance = mode));
              }}
              onSize={(mode) => {
                live.size = mode;
                setSettings((s) => void (s.size = mode));
              }}
              onLayer={(key, on) => {
                live.layers[key] = on;
                setSettings((s) => void (s.layers[key] = on));
                // A star that is no longer drawn cannot stay picked.
                if (key === 'stars' && !on) setStarId(null);
              }}
              onPreset={(preset) => {
                if (preset.stars && !live.layers.stars) {
                  live.layers.stars = true;
                  setSettings((s) => void (s.layers.stars = true));
                }
                setFocusId(primaryId(props.system));
                engine()?.frameExtent(preset.au);
              }}
            />
            <Show when={!selected()}>
              <div class="hidden sm:block">
                <InfoPanel system={props.system} focusId={focusId()} />
              </div>
            </Show>
          </div>
        </div>

        <div class="flex items-end justify-between gap-3">
          <div class="hidden w-56 sm:block">
            <ScaleBar snapshot={snapshot()} logarithmic={settings.distance === 'log'} />
          </div>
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
          <div class="hidden w-56 lg:block" />
        </div>
      </div>
    </main>
  );
}
