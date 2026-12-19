import { createEffect, createSignal, onSettled, Show } from 'solid-js';
import { Glyph } from '../ui/icons';
import type { VisibleDesign } from '~/lib/flight/ship-model';
import { registry } from '~/lib/flight/registry';
import { HullDrawing } from '../viewer/HullView';
import type { Course } from '~/lib/flight/navigation';
import type { portrait } from '~/engine/portrait';

export function Portrait(props: {
  design: VisibleDesign;
  tint: string;
  title?: string;
  operator?: string;
  burn?: number;
  course?: Course | null;
  time?: number;
}) {
  let canvas!: HTMLCanvasElement;
  const [viewer, setViewer] = createSignal<ReturnType<typeof portrait> | null>(null);
  const [fallback, setFallback] = createSignal(false);
  const spec = () => registry[props.design.hull];
  onSettled(() => {
    let disposed = false;
    let active: ReturnType<typeof portrait> | undefined;
    import('~/engine/portrait')
      .then(({ portrait }) => {
        if (disposed) return;
        active = portrait(canvas);
        setViewer(active);
      })
      .catch(() => {
        if (!disposed) setFallback(true);
      });
    return () => {
      disposed = true;
      active?.dispose();
    };
  });
  createEffect(
    () => [viewer(), props.design, props.tint] as const,
    ([v, design, tint]) => v?.set(design, tint),
  );
  createEffect(
    () => [viewer(), props.burn ?? 0] as const,
    ([v, burn]) => v?.thrust(burn),
  );
  createEffect(
    () => [viewer(), props.course, props.time ?? 0] as const,
    ([v, c, t]) => v?.orient(c, t),
  );
  return (
    <section class="vessel-stage" aria-label="Ship viewer" style={{ '--paint': props.tint }}>
      <canvas
        ref={(el) => (canvas = el)}
        aria-label={props.design.hull + ' model. Drag or use arrow keys to rotate.'}
        tabindex={0}
        hidden={fallback()}
      />
      <header>
        <span class="vessel-call">
          <i />
          {spec().code} &nbsp; / &nbsp; {props.operator ?? spec().operator}
        </span>
        <h1>{props.title ?? props.design.hull}</h1>
        <p>
          {props.title ? props.design.hull + ' · ' : ''}
          {spec().role}
        </p>
      </header>
      <Show
        when={fallback()}
        fallback={
          <div class="vessel-camera">
            <div>
              <button
                type="button"
                onClick={() => viewer()?.view('reset')}
                aria-label="Reset model view"
                title="Reset view"
              >
                <Glyph name="reset" />
              </button>
              <button type="button" onClick={() => viewer()?.view('top')}>
                Top
              </button>
              <button type="button" onClick={() => viewer()?.view('side')}>
                Side
              </button>
              <button type="button" onClick={() => viewer()?.view('aft')}>
                Aft
              </button>
            </div>
            <span>Drag to rotate</span>
            <div>
              <button type="button" onClick={() => viewer()?.view('out')} aria-label="Zoom out model">
                <Glyph name="minus" />
              </button>
              <button type="button" onClick={() => viewer()?.view('in')} aria-label="Zoom in model">
                <Glyph name="plus" />
              </button>
            </div>
          </div>
        }
      >
        <div class="vessel-fallback">
          <HullDrawing design={props.design} accent={props.tint} interactive />
        </div>
      </Show>
    </section>
  );
}
