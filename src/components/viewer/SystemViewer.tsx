import { Show, createEffect, createMemo, createSignal, createStore } from 'solid-js';

import type { DistanceMode, Engine, EngineSnapshot, Layers, SizeMode } from '~/engine';
import { jdFromUnixMs } from '~/lib/astro/time';
import type { StarSystem } from '~/lib/astro/types';
import { BodyList } from './BodyList';
import { InfoPanel } from './InfoPanel';
import { ScaleBar } from './ScaleBar';
import { ScalePanel, type ViewPreset } from './ScalePanel';
import { DEFAULT_RATE_INDEX, RATES, TimeBar } from './TimeBar';

// What the engine starts with. The settings store starts from the same values.
const DEFAULTS = {
  playing: true,
  reverse: false,
  distance: 'linear' as DistanceMode,
  size: 'enlarged' as SizeMode,
  layers: { orbits: true, labels: true, regions: true, grid: false } as Layers,
};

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

/**
 * A star system in 3D with its controls. Renders any StarSystem.
 *
 * Solid owns the controls; the engine owns the frame loop. Settings flow to
 * the engine through effects, and the engine reports back a small snapshot a
 * few times a second, so nothing reactive runs per frame.
 */
export function SystemViewer(props: {
  system: StarSystem;
  /** True radius the first view takes in, AU. */
  frameAu?: number;
  presets?: ViewPreset[];
}) {
  let viewport!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;
  let labels!: HTMLDivElement;

  const [settings, setSettings] = createStore(structuredClone(DEFAULTS));
  const [focusId, setFocusId] = createSignal(() => primaryId(props.system));
  const [engine, setEngine] = createSignal<Engine | null>(null);
  const [snapshot, setSnapshot] = createSignal<EngineSnapshot | null>(null);
  const [failure, setFailure] = createSignal('');

  const [rateIndex, setRateIndex] = createSignal(() => suggestedRateIndex(props.system));

  const rate = createMemo(() => RATES[rateIndex()] * (settings.reverse ? -1 : 1));
  const presets = createMemo(() => props.presets ?? defaultPresets(props.system));

  // The engine and three.js arrive as their own chunk, only in the browser,
  // and only once a viewer is actually on screen.
  createEffect(
    () => ({ system: props.system, frameAu: props.frameAu ?? (planetReach(props.system) * 1.15 || undefined) }),
    ({ system, frameAu }) => {
      let disposed = false;
      let instance: Engine | undefined;
      import('~/engine')
        .then(({ createEngine }) => {
          if (disposed) return;
          instance = createEngine({
            viewport,
            canvas,
            labels,
            system,
            frameAu,
            jd: jdFromUnixMs(Date.now()),
            playing: DEFAULTS.playing,
            rate: RATES[suggestedRateIndex(system)],
            distance: DEFAULTS.distance,
            size: DEFAULTS.size,
            layers: DEFAULTS.layers,
            onSnapshot: setSnapshot,
            onPick: setFocusId,
          });
          setEngine(instance);
        })
        .catch((error: unknown) => {
          console.error(error);
          setFailure('This view needs WebGL, which is not available in this browser.');
        });
      return () => {
        disposed = true;
        instance?.dispose();
        setEngine(null);
        setSnapshot(null);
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
      [engine(), settings.layers.orbits, settings.layers.labels, settings.layers.regions, settings.layers.grid] as const,
    ([e, orbits, labelsOn, regions, grid]) => {
      e?.setLayers({ orbits, labels: labelsOn, regions, grid });
    },
  );
  createEffect(
    () => [engine(), focusId()] as const,
    ([e, id]) => {
      e?.setFocus(id);
    },
  );

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === ' ') {
      event.preventDefault();
      setSettings((s) => {
        s.playing = !s.playing;
      });
    }
  };

  return (
    <main class="fixed inset-0 overflow-hidden bg-bg">
      <div
        ref={(el) => (viewport = el)}
        tabindex="0"
        role="application"
        aria-label={`3D view of the ${props.system.name} system. Drag to rotate, scroll to zoom, space to pause.`}
        class="absolute inset-0 cursor-grab touch-none outline-none active:cursor-grabbing"
        onKeyDown={onKeyDown}
      >
        <canvas ref={(el) => (canvas = el)} class="block h-full w-full" />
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
            <BodyList system={props.system} focusId={focusId()} onFocus={setFocusId} />
          </div>
          <div class="ml-auto flex max-h-full flex-col gap-3 overflow-y-auto">
            <ScalePanel
              distance={settings.distance}
              size={settings.size}
              layers={settings.layers}
              presets={presets()}
              onDistance={(mode) => setSettings((s) => void (s.distance = mode))}
              onSize={(mode) => setSettings((s) => void (s.size = mode))}
              onLayer={(key, on) => setSettings((s) => void (s.layers[key] = on))}
              onPreset={(preset) => {
                setFocusId(primaryId(props.system));
                engine()?.frameExtent(preset.au);
              }}
            />
            <div class="hidden sm:block">
              <InfoPanel system={props.system} focusId={focusId()} />
            </div>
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
