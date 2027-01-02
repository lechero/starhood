import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { Stick } from '~/engine/aurora/helm';
import type { shipView } from '~/engine/ship-view';
import { DeckIcon } from './deck-icons';
import { ZoomButton } from './ZoomNotice';
import { BattleFollow, type createBattleControls } from './VesselBattle';

type Mount = ReturnType<typeof shipView>['inspectShip'];
type Tool = 'look' | 'orbit' | 'pan' | 'fly';

/** A fighter the player flies by hand from this view. */
export interface PilotSeat {
  name: string;
  /** Read on every frame she flies. Metres and seconds, against the carrier. */
  telemetry: () => { speed: number; range: number; load: number; deltaV: number; reserve: number };
  steer: (stick: Stick) => void;
  release: () => void;
}

const pilotHelp = [
  { keys: ['W', 'S'], does: 'Drive ahead · reverse' },
  { keys: ['A', 'D'], does: 'Slide port · starboard' },
  { keys: ['R', 'F'], does: 'Rise · sink' },
  { keys: ['←', '→', '↑', '↓'], does: 'Turn · pitch' },
  { keys: ['Q', 'E'], does: 'Roll' },
  { keys: ['Shift'], does: 'Full power' },
  { keys: ['X'], does: 'Brake to rest' },
];
const metres = (m: number) => (m < 10_000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km');

export function FreeView(props: {
  mount: (surface: HTMLCanvasElement) => ReturnType<Mount>;
  close: () => void;
  /** The tool in hand as it opens. */
  start?: 'look' | 'orbit';
  /** A free look writes the names of the worlds into the sky. */
  names?: boolean;
  battle?: ReturnType<typeof createBattleControls>;
  pilot?: PilotSeat;
  /** Offered while the craft in view can be flown by hand. */
  take?: () => void;
}) {
  let surface!: HTMLCanvasElement;
  let controls: ReturnType<Mount> | undefined;
  let seated: PilotSeat | undefined;
  let chasing = false;
  const [tool, setTool] = createSignal<Tool>(() => props.start ?? 'orbit');
  const [markers, setMarkers] = createSignal(true);
  // The camera rides behind a craft under the pilot's hand, and her keys go to its stick.
  function seat() {
    if (!controls) return;
    if (seated) {
      const pilot = seated;
      setTool('orbit');
      controls.pan(false);
      controls.chase((stick) => pilot.steer(stick));
    } else if (chasing) controls.chase();
    chasing = !!seated;
    surface.focus({ preventScroll: true });
  }
  createEffect(
    () => props.pilot,
    (pilot) => {
      seated = pilot;
      seat();
    },
  );
  onSettled(() => {
    controls = props.mount(surface);
    if (tool() === 'look') controls.look(true);
    if (!props.battle) controls.markers(props.names !== false);
    seat();
    surface.focus({ preventScroll: true });
    return () => controls?.dispose();
  });

  function select(next: Tool) {
    setTool(next);
    if (next === 'look') controls?.look(true);
    else controls?.fly(next === 'fly');
    controls?.pan(next === 'pan');
    surface.focus({ preventScroll: true });
  }
  function reset() {
    // A lens flown by hand goes back to the orbit it started from.
    if (tool() === 'fly') select('orbit');
    controls?.reset();
    surface.focus({ preventScroll: true });
  }
  const showNames = () => props.battle && markers();
  const zoom = (direction: 'in' | 'out') => controls?.zoom(direction);
  const exit = () => (props.battle ? 'battle view' : 'main view');
  return (
    <section class="sd-free" aria-label="Free view" data-pilot={props.pilot ? '' : undefined}>
      <canvas
        ref={(element) => (surface = element)}
        class="sd-free-surface"
        data-pan={tool() === 'pan'}
        tabindex={0}
        role="application"
        aria-label={
          props.pilot
            ? 'Flying ' +
              props.pilot.name +
              '. W and S drive ahead and reverse. A and D slide. R and F rise and sink. Arrows turn and pitch. Q and E roll. Shift is full power. X brakes to rest. Escape hands her back and returns to main view.'
            : tool() === 'look'
              ? 'Looking around. Drag or use arrows to turn. Plus and minus zoom. Escape returns to ' + exit() + '.'
              : tool() === 'fly'
                ? 'Flying the camera. W A S D move, Q and E sink and rise, Shift goes faster. Drag or use arrows to look. Escape returns to ' +
                  exit() +
                  '.'
                : props.battle
                  ? 'Drag or use arrows to orbit. Shift to pan. Space toggles battle playback. Escape returns to battle view.'
                  : 'Drag or use arrows to orbit. Hold Shift to pan. Plus and minus zoom. Escape returns to main view.'
        }
        onContextMenu={(event) => event.preventDefault()}
      />
      <button
        class="sd-free-return"
        aria-keyshortcuts="Escape"
        aria-label={'Back to ' + exit()}
        onClick={() => props.close()}
      >
        <Glyph name="left" size={17} /> {props.battle ? 'Battle view' : 'Main view'} <kbd>Esc</kbd>
      </button>
      <Show when={props.battle}>{(battle) => <BattleFollow controls={battle()} />}</Show>
      <Show when={props.pilot}>
        {(pilot) => (
          <aside class="sd-pilot" aria-label={'Flying ' + pilot().name}>
            <header>
              <small>Manual control</small>
              <strong>{pilot().name}</strong>
            </header>
            <dl>
              <div>
                <dt>Speed</dt>
                <dd>{Math.round(pilot().telemetry().speed)} m/s</dd>
              </div>
              <div>
                <dt>Aurora</dt>
                <dd>{metres(pilot().telemetry().range)}</dd>
              </div>
              <div>
                <dt>Load</dt>
                <dd>{pilot().telemetry().load.toFixed(1)} g</dd>
              </div>
              <div data-low={pilot().telemetry().deltaV < pilot().telemetry().reserve + 500 ? '' : undefined}>
                <dt>Δv</dt>
                <dd>{Math.floor(pilot().telemetry().deltaV)} m/s</dd>
              </div>
            </dl>
            <p>Autopilot flies her home at {Math.ceil(pilot().telemetry().reserve)} m/s of Δv.</p>
            <ul>
              <For each={pilotHelp}>
                {(row) => (
                  <li>
                    <span>
                      <For each={row.keys}>{(key) => <kbd>{key}</kbd>}</For>
                    </span>
                    {row.does}
                  </li>
                )}
              </For>
            </ul>
            <button onClick={() => pilot().release()}>Hand back to autopilot</button>
          </aside>
        )}
      </Show>
      <div
        class="sd-free-tools"
        data-take={!!props.take}
        role="group"
        aria-label="Free view controls"
        onClick={(event) => {
          // A pointer on a tool must not leave the keys dead while they fly something.
          if (event.detail && (props.pilot || tool() === 'fly')) surface.focus({ preventScroll: true });
        }}
      >
        <p>
          <span>
            {props.pilot
              ? 'Drag to look around her · Scroll to zoom'
              : tool() === 'look'
                ? 'Drag to look around · Scroll to zoom'
                : tool() === 'fly'
                  ? 'W A S D to move · Q E down and up · Shift faster · Drag to look · Scroll to close in'
                  : 'Drag to ' +
                    (tool() === 'pan' ? 'pan' : 'orbit') +
                    ' · Scroll to zoom · ' +
                    (showNames() ? 'Click a name to follow' : 'Click a detail to center')}
          </span>
          <span>
            {props.pilot
              ? 'Drag to look around her · Pinch to zoom'
              : tool() === 'look'
                ? 'Drag to look around · Pinch to zoom'
                : tool() === 'fly'
                  ? 'Drag to look · Pinch to close in · Two fingers to slide'
                  : 'Pinch to zoom · ' + (showNames() ? 'Tap a name to follow' : 'Tap a detail to center')}
          </span>
        </p>
        <Show when={!props.pilot}>
          <button
            aria-label="Look"
            aria-pressed={tool() === 'look' ? 'true' : 'false'}
            title="Stay where you are and look any way"
            onClick={() => select('look')}
          >
            <DeckIcon name="gaze" size={18} /> <span>Look</span>
          </button>
          <button
            aria-label="Orbit"
            aria-pressed={tool() === 'orbit' ? 'true' : 'false'}
            title="Go round her"
            onClick={() => select('orbit')}
          >
            <Glyph name="orbit" /> <span>Orbit</span>
          </button>
          <button
            aria-label="Pan"
            aria-pressed={tool() === 'pan' ? 'true' : 'false'}
            title="Slide sideways"
            onClick={() => select('pan')}
          >
            <Glyph name="pan" size={17} /> <span>Pan</span>
          </button>
          <button
            aria-label="Fly"
            aria-pressed={tool() === 'fly' ? 'true' : 'false'}
            title="Fly the camera anywhere with W A S D"
            onClick={() => select('fly')}
          >
            <Glyph name="ship" size={17} /> <span>Fly</span>
          </button>
        </Show>
        <Show when={props.take}>
          <button class="sd-free-take" title="Fly her yourself with W A S D" onClick={() => props.take?.()}>
            <Glyph name="game" size={17} /> Take control
          </button>
        </Show>
        <Show when={props.battle}>
          <button
            aria-label="Contact labels"
            title="Contact labels"
            aria-pressed={markers() ? 'true' : 'false'}
            onClick={() => {
              controls?.markers(!markers());
              setMarkers(!markers());
            }}
          >
            <Glyph name="radar" size={18} />
          </button>
        </Show>
        <ZoomButton direction="in" zoom={zoom} />
        <ZoomButton direction="out" zoom={zoom} />
        <button aria-label="Reset free view" title="Reset free view" onClick={reset}>
          <Glyph name="focus" />
        </button>
      </div>
    </section>
  );
}
