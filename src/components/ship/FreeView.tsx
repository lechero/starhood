import { Show, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { shipView } from '~/engine/ship-view';
import { ZoomButton } from './ZoomNotice';
import { BattleFollow, type createBattleControls } from './VesselBattle';

type Mount = ReturnType<typeof shipView>['inspectShip'];

export function FreeView(props: {
  mount: (surface: HTMLCanvasElement) => ReturnType<Mount>;
  close: () => void;
  battle?: ReturnType<typeof createBattleControls>;
}) {
  let surface!: HTMLCanvasElement;
  let controls: ReturnType<Mount> | undefined;
  const [pan, setPan] = createSignal(false);
  const [markers, setMarkers] = createSignal(true);
  onSettled(() => {
    controls = props.mount(surface);
    surface.focus({ preventScroll: true });
    return () => controls?.dispose();
  });

  function select(enabled: boolean) {
    setPan(enabled);
    controls?.pan(enabled);
    surface.focus({ preventScroll: true });
  }
  const showNames = () => props.battle && markers();
  const zoom = (direction: 'in' | 'out') => controls?.zoom(direction);
  return (
    <section class="sd-free" aria-label="Free view">
      <canvas
        ref={(element) => (surface = element)}
        class="sd-free-surface"
        data-pan={pan()}
        tabindex={0}
        role="application"
        aria-label={
          props.battle
            ? 'Drag or use arrows to orbit. Shift to pan. Space toggles battle playback. Escape returns to battle view.'
            : 'Drag or use arrows to orbit. Hold Shift to pan. Plus and minus zoom. Escape returns to main view.'
        }
        onContextMenu={(event) => event.preventDefault()}
      />
      <button
        class="sd-free-return"
        aria-keyshortcuts="Escape"
        aria-label={props.battle ? 'Back to battle view' : 'Back to main view'}
        onClick={() => props.close()}
      >
        <Glyph name="left" size={17} /> {props.battle ? 'Battle view' : 'Main view'} <kbd>Esc</kbd>
      </button>
      <Show when={props.battle}>{(battle) => <BattleFollow controls={battle()} />}</Show>
      <div class="sd-free-tools" role="group" aria-label="Free view controls">
        <p>
          <span>
            Drag to {pan() ? 'pan' : 'orbit'} · Scroll to zoom ·{' '}
            {showNames() ? 'Click a name to follow' : 'Click a detail to center'}
          </span>
          <span>Pinch to zoom · {showNames() ? 'Tap a name to follow' : 'Tap a detail to center'}</span>
        </p>
        <button aria-pressed={!pan() ? 'true' : 'false'} onClick={() => select(false)}>
          <Glyph name="orbit" /> Orbit
        </button>
        <button aria-pressed={pan() ? 'true' : 'false'} onClick={() => select(true)}>
          <Glyph name="pan" size={17} /> Pan
        </button>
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
        <button aria-label="Reset free view" title="Reset free view" onClick={() => controls?.reset()}>
          <Glyph name="focus" />
        </button>
      </div>
    </section>
  );
}
