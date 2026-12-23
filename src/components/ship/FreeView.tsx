import { createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import type { shipView } from '~/engine/ship-view';
import { ZoomButton } from './ZoomNotice';

type Mount = ReturnType<typeof shipView>['inspectShip'];

export function FreeView(props: { mount: Mount; close: () => void }) {
  let surface!: HTMLDivElement;
  let controls: ReturnType<Mount> | undefined;
  const [pan, setPan] = createSignal(false);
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
  const zoom = (direction: 'in' | 'out') => controls?.zoom(direction);
  return (
    <section class="sd-free" aria-label="Free view">
      <div
        ref={(element) => (surface = element)}
        class="sd-free-surface"
        data-pan={pan()}
        tabindex={0}
        role="application"
        aria-label="Drag or use arrows to orbit. Hold Shift to pan. Plus and minus zoom. Escape returns to main view."
        onContextMenu={(event) => event.preventDefault()}
      />
      <button class="sd-free-return" aria-keyshortcuts="Escape" aria-label="Back to main view" onClick={() => props.close()}>
        <Glyph name="left" size={17} /> Main view <kbd>Esc</kbd>
      </button>
      <div class="sd-free-tools" role="group" aria-label="Free view controls">
        <p>
          <span>Drag to {pan() ? 'pan' : 'orbit'} · Scroll to zoom · Click a detail to center</span>
          <span>Pinch to zoom · Tap a detail to center</span>
        </p>
        <button aria-pressed={!pan() ? 'true' : 'false'} onClick={() => select(false)}>
          <Glyph name="orbit" /> Orbit
        </button>
        <button aria-pressed={pan() ? 'true' : 'false'} onClick={() => select(true)}>
          <Glyph name="pan" size={17} /> Pan
        </button>
        <ZoomButton direction="in" zoom={zoom} />
        <ZoomButton direction="out" zoom={zoom} />
        <button aria-label="Reset free view" title="Reset free view" onClick={() => controls?.reset()}>
          <Glyph name="focus" />
        </button>
      </div>
    </section>
  );
}
