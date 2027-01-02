import { createEffect, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { airPicture } from '~/engine/cac/picture';
import { paintPlot } from '~/engine/cac/plot';
import type { PlotHit } from '~/engine/cac/types';
import { ease, keepUp, plotFrame, plotHit, slide, turn, zoom } from '~/engine/cac/view';
import type { CacDesk } from './desk';

const frameGap = 1000 / 31;

/** The air plot. One finger turns it, two carry and zoom it, a tap picks. */
export function PlotStage(props: { desk: CacDesk }) {
  const desk = () => props.desk;
  let canvas!: HTMLCanvasElement;
  let hits: PlotHit[] = [];
  let wake = () => {};

  onSettled(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const { look } = desk();
    look.fit();
    let view = look.goal;
    let size: [number, number] = [0, 0];
    let frame = 0,
      last = 0;
    const paint = (now: number) => {
      frame = 0;
      if (now - last < frameGap) return wake();
      const seconds = Math.min(0.1, (now - last) / 1000);
      last = now;
      const d = desk();
      const air = airPicture(d.game());
      if (look.goal.follow !== undefined) {
        // The plot moves with her. Only the way to her is smooth.
        if (view.follow === look.goal.follow) view = keepUp(view, air);
        look.keep(keepUp(look.goal, air));
      }
      view = look.jump || still ? look.goal : ease(view, look.goal, seconds);
      look.jump = false;
      const plan = d.plan();
      hits = paintPlot(canvas, {
        width: size[0],
        height: size[1],
        air,
        view,
        chosen: air.flights.find((f) => f.id === d.flight()?.id),
        marked: air.tracks.find((t) => t.id === d.track()?.id),
        plan,
        hand: d.hand().map((f) => f.id),
        now: now / 1000,
        still,
        units: d.controls().units(),
      });
      // While the clock is held and nothing moves, the plot costs nothing.
      if (view !== look.goal || d.controls().running() || (plan && !still)) wake();
    };
    wake = () => {
      frame ||= requestAnimationFrame(paint);
    };
    look.onChange(() => wake());
    const observer = new ResizeObserver(([entry]) => {
      size = [entry.contentRect.width, entry.contentRect.height];
      last = 0;
      wake();
    });
    observer.observe(canvas);
    return () => {
      observer.disconnect();
      look.onChange(() => {});
      cancelAnimationFrame(frame);
      wake = () => {};
    };
  });
  createEffect(
    () => [desk().air(), desk().hand(), desk().track(), desk().plan(), desk().controls().running()],
    () => wake(),
  );

  const fingers = new Map<number, [number, number]>();
  let moved = 0;
  // The handle of a layer's own tool that the finger has hold of: see `desk.tool`.
  let held: string | undefined;
  const ground = ([x, y]: [number, number]) =>
    plotFrame(canvas.clientWidth, canvas.clientHeight, desk().look.goal).ground(x, y, desk().tool.height());
  const at = (event: PointerEvent): [number, number] => {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };
  function down(event: PointerEvent) {
    canvas.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, at(event));
    moved = fingers.size > 1 ? Infinity : 0;
    const handles = hits.filter((hit) => desk().tool.grips(hit.handle));
    held = fingers.size > 1 ? undefined : plotHit(handles, ...at(event))?.handle;
  }
  function move(event: PointerEvent) {
    const from = fingers.get(event.pointerId);
    if (!from) return;
    const to = at(event);
    const { look } = desk();
    const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    fingers.set(event.pointerId, to);
    moved += Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (moved < 5) return;
    if (held) return desk().tool.drag(held, ground(to));
    const frame = plotFrame(canvas.clientWidth, canvas.clientHeight, look.goal);
    if (other) {
      const middle = (p: [number, number]): [number, number] => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
      const spread = (p: [number, number]) => Math.max(20, Math.hypot(p[0] - other[0], p[1] - other[1]));
      look.set(zoom(slide(look.goal, frame, middle(from), middle(to)), spread(to) / spread(from)), true);
    } else if (event.shiftKey || event.buttons & 2) look.set(slide(look.goal, frame, from, to), true);
    else look.set(turn(look.goal, to[0] - from[0], to[1] - from[1]), true);
  }
  function up(event: PointerEvent) {
    const p = fingers.get(event.pointerId);
    fingers.delete(event.pointerId);
    if (!p || moved >= 5 || event.type === 'pointercancel') return;
    const hit = plotHit(hits, p[0], p[1]);
    if (!desk().tool.tap(hit, ground(p))) pick(hit);
  }
  function pick(hit?: PlotHit) {
    const d = desk();
    if (!hit) return d.mark(undefined);
    if (hit.flight) d.choose(hit.flight);
    else d.mark(hit.track);
    d.show(hit.flight ? 'Flights' : 'Contacts');
  }
  return (
    <div class="cac-plot">
      <canvas
        ref={canvas}
        aria-label="Air plot about the carrier"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(event) => event.preventDefault()}
        onDblClick={() => desk().look.fit()}
        onWheel={(event) => {
          event.preventDefault();
          desk().look.zoom(Math.exp(-event.deltaY * 0.0016));
        }}
      />
      <div class="cac-zoom" role="group" aria-label="Plot camera">
        <button aria-label="Zoom in" onClick={() => desk().look.zoom(1.6)}>
          <Glyph name="plus" size={17} />
        </button>
        <button aria-label="Fit the battle" onClick={() => desk().look.fit()}>
          <Glyph name="expand" size={17} />
        </button>
        <button aria-label="Zoom out" onClick={() => desk().look.zoom(1 / 1.6)}>
          <Glyph name="minus" size={17} />
        </button>
      </div>
    </div>
  );
}
