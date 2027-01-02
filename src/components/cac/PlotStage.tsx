import { For, Show, createEffect, createSignal, onSettled } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { airPicture } from '~/engine/cac/picture';
import { paintPlot } from '~/engine/cac/plot';
import { freshMemory } from '~/engine/cac/layout';
import { keyHelp, plotCommand, type PlotCommand } from '~/engine/cac/keys';
import type { Box, PlotHit } from '~/engine/cac/types';
import { clearOf, ease, keepUp, plotFrame, plotHit, slide, turn, zoomAt, type Stance } from '~/engine/cac/view';
import { PlotPeek, type Peek } from './PlotPeek';
import type { CacDesk, PlotGrip } from './desk';

const frameGap = 1000 / 31;
/** Milliseconds a finger rests before it asks who that is, and between the two taps of a double one. */
const holdFor = 420;
const twice = 320;
const stanceNames: Record<Stance, string> = { Top: 'Top down', Tilted: 'Tilted', Side: 'From the side' };
const stanceList = Object.keys(stanceNames) as Stance[];
type Point = [number, number];

/** The air plot. One finger turns it, two carry and zoom it, a tap picks and a held finger asks. */
export function PlotStage(props: { desk: CacDesk }) {
  const desk = () => props.desk;
  let canvas!: HTMLCanvasElement;
  let hits: PlotHit[] = [];
  let wake = () => {};
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const [peek, setPeek] = createSignal<Peek>();
  const [help, showHelp] = createSignal(false);

  onSettled(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    // The desk and its camera stay the same for as long as the view is open.
    const initialLook = desk().look;
    const look = initialLook;
    const memory = freshMemory();
    let view = look.goal;
    let size: Point = [0, 0];
    let covered: Box[] = [];
    let frame = 0,
      last = 0,
      beat = 0,
      looked = -Infinity,
      begun = false;
    /** Seconds since the one the camera followed was lost. */
    let alone = 0;
    /** What lies on the plot, so that no label goes under it. */
    const measure = (now: number) => {
      looked = now;
      const { left, top } = canvas.getBoundingClientRect();
      const lids = canvas
        .closest('dialog')!
        .querySelectorAll('.cac-side .cac-card, .cac-call, .cac-tools, [data-over-plot]');
      const boxes = (list: Element[]) =>
        list.flatMap((lid) => {
          const r = lid.getBoundingClientRect();
          const box = { x: r.left - left, y: r.top - top, w: r.width, h: r.height };
          const on = box.w && box.h && box.x < size[0] && box.y < size[1] && box.x + box.w > 0 && box.y + box.h > 0;
          return on ? [box] : [];
        });
      covered = boxes([...lids]);
      // A rail keeps its whole side, so that the camera rests while its list grows and shrinks.
      // The card with the keys is only there for a moment.
      const lasting = [...lids].filter((lid) => !lid.matches('.cac-keyhelp'));
      const sides = boxes(lasting.map((lid) => lid.closest('.cac-side') ?? lid));
      look.screen = { width: size[0], height: size[1], free: clearOf(size[0], size[1], sides) };
    };
    const paint = (now: number) => {
      frame = 0;
      if (now - last < frameGap) return wake();
      const seconds = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const d = desk();
      const running = d.controls().running();
      const air = airPicture(d.game());
      // A panel that opens or a raid that comes in sight takes effect within half a second.
      if (now - looked > 500) {
        measure(now);
        if (look.framing) {
          const whole = look.whole(look.goal.follow !== undefined);
          const grown = whole.reach / look.goal.reach;
          if (!begun || grown > 1.04 || grown < 0.55) {
            look.set(whole);
            look.framing = true;
          }
        }
      }
      const { follow } = look.goal;
      if (follow !== undefined && follow !== air.carrier.id && !air.tracks.some((t) => t.id === follow)) {
        // She is gone. Once that has been seen, go on with the rest of her flight or back to the battle.
        if ((alone += Math.max(seconds, 1 / 60)) > 1.6) {
          const rest = air.flights.find((f) => f.id === d.flight()?.id);
          if (rest) look.follow(rest.lead.id);
          else look.fit();
        }
      } else if (follow !== undefined) {
        alone = 0;
        // The plot moves with her. Only the way to her is smooth.
        if (view.follow === look.goal.follow) view = keepUp(view, air);
        look.keep(keepUp(look.goal, air));
      }
      view = look.jump || still || !begun ? look.goal : ease(view, look.goal, seconds);
      begun = true;
      look.jump = false;
      const plan = d.plan();
      // What turns and pulses rests with the battle.
      if (running || plan) beat += seconds;
      hits = paintPlot(canvas, {
        width: size[0],
        height: size[1],
        air,
        view,
        chosen: air.flights.find((f) => f.id === d.flight()?.id),
        marked: air.tracks.find((t) => t.id === d.track()?.id),
        plan,
        now: beat,
        still,
        seconds: still ? 0 : seconds,
        coarse,
        covered,
        free: look.screen!.free,
        memory,
        units: d.controls().units(),
      });
      // While the clock is held and nothing moves, the plot costs nothing.
      if (view !== look.goal || running || (alone > 0 && follow !== undefined) || memory.moving || (plan && !still))
        wake();
    };
    wake = () => {
      frame ||= requestAnimationFrame(paint);
    };
    look.onChange(() => wake());
    const observer = new ResizeObserver(([entry]) => {
      size = [entry.contentRect.width, entry.contentRect.height];
      last = 0;
      looked = -Infinity;
      if (size[0] && size[1]) wake();
    });
    observer.observe(canvas);
    const dialog = canvas.closest('dialog');
    const key = (event: KeyboardEvent) => {
      if (event.target instanceof Element && event.target.closest('input,select,textarea')) return;
      const command = plotCommand(event);
      if (!command) return;
      event.preventDefault();
      obey(command);
    };
    dialog?.addEventListener('keydown', key);
    return () => {
      observer.disconnect();
      dialog?.removeEventListener('keydown', key);
      look.onChange(() => {});
      cancelAnimationFrame(frame);
      clearTimeout(rest);
      wake = () => {};
    };
  });
  createEffect(
    () => [desk().air(), desk().flight(), desk().track(), desk().plan(), desk().controls().running()],
    () => wake(),
  );

  function obey(command: PlotCommand) {
    const { look } = desk();
    switch (command) {
      case 'left':
        return look.set(turn(look.goal, 30, 0));
      case 'right':
        return look.set(turn(look.goal, -30, 0));
      case 'up':
        return look.set(turn(look.goal, 0, 24));
      case 'down':
        return look.set(turn(look.goal, 0, -24));
      case 'in':
        return look.zoom(1.6);
      case 'out':
        return look.zoom(1 / 1.6);
      case 'fit':
        return look.fit();
      case 'scale':
        return look.scale(!look.toScale());
      case 'flight':
        return look.flight(1);
      case 'flight-back':
        return look.flight(-1);
      case 'group':
        return look.group(1);
      case 'group-back':
        return look.group(-1);
      case 'carrier':
        return look.follow(desk().air().carrier.id);
      case 'keys':
        return showHelp(!help());
      default:
        return look.stand(command);
    }
  }

  const fingers = new Map<number, Point>();
  let moved = 0;
  let rest: ReturnType<typeof setTimeout> | undefined;
  let asked = false;
  let grip: string | undefined;
  let tapped: { at: number; x: number; y: number; hit?: PlotHit } = { at: -Infinity, x: 0, y: 0 };
  const at = (event: PointerEvent | WheelEvent): Point => {
    const rect = canvas.getBoundingClientRect();
    return [event.clientX - rect.left, event.clientY - rect.top];
  };
  const under = (p: Point) => plotHit(hits, p[0], p[1]);
  const size = (): Point => [canvas.clientWidth, canvas.clientHeight];
  function ask(p: Point, id?: number) {
    clearTimeout(rest);
    if (id === undefined) return void setPeek(undefined);
    setPeek({ id, x: p[0], y: p[1], width: canvas.clientWidth, height: canvas.clientHeight });
  }
  function drag(phase: PlotGrip['phase'], p: Point) {
    const ground = plotFrame(...size(), desk().look.goal).ground(...p);
    desk().look.drag({ handle: grip!, phase, x: p[0], y: p[1], at: ground });
    if (phase !== 'down' && phase !== 'move') grip = undefined;
    wake();
  }
  function down(event: PointerEvent) {
    canvas.setPointerCapture(event.pointerId);
    const p = at(event);
    fingers.set(event.pointerId, p);
    moved = fingers.size > 1 ? Infinity : 0;
    asked = false;
    ask(p);
    if (fingers.size > 1) {
      if (grip) drag('cancel', p);
      return;
    }
    const hit = under(p);
    if (hit?.handle && hit.handle !== 'go' && hit.handle !== 'close-up') {
      grip = hit.handle;
      return drag('down', p);
    }
    if (hit?.track !== undefined)
      rest = setTimeout(() => {
        asked = true;
        ask(p, hit.track);
      }, holdFor);
  }
  function move(event: PointerEvent) {
    const from = fingers.get(event.pointerId);
    const to = at(event);
    if (!from) {
      if (event.pointerType !== 'mouse') return;
      const hit = under(to);
      canvas.style.cursor = hit ? 'pointer' : '';
      if (hit?.track === peek()?.id) return;
      clearTimeout(rest);
      if (peek()) ask(to);
      if (hit?.track !== undefined) rest = setTimeout(() => ask(to, hit.track), 260);
      return;
    }
    fingers.set(event.pointerId, to);
    if (grip) return drag('move', to);
    const { look } = desk();
    const other = [...fingers].find(([id]) => id !== event.pointerId)?.[1];
    moved += Math.hypot(to[0] - from[0], to[1] - from[1]);
    if (moved < 6) return;
    ask(to);
    const frame = plotFrame(...size(), look.goal);
    if (other) {
      const middle = (p: Point): Point => [(p[0] + other[0]) / 2, (p[1] + other[1]) / 2];
      const spread = (p: Point) => Math.max(20, Math.hypot(p[0] - other[0], p[1] - other[1]));
      const carried = slide(look.goal, frame, middle(from), middle(to));
      look.set(zoomAt(carried, size(), middle(to), spread(to) / spread(from)), true);
    } else if (event.shiftKey || event.buttons & 2) look.set(slide(look.goal, frame, from, to), true);
    else look.set(turn(look.goal, to[0] - from[0], to[1] - from[1]), true);
  }
  function up(event: PointerEvent) {
    const p = fingers.get(event.pointerId);
    fingers.delete(event.pointerId);
    clearTimeout(rest);
    if (!p) return;
    if (grip) return drag(event.type === 'pointercancel' ? 'cancel' : 'up', p);
    if (event.pointerType !== 'mouse') ask(p);
    if (asked || moved >= 6 || event.type === 'pointercancel') return;
    const again = event.timeStamp - tapped.at < twice && Math.hypot(p[0] - tapped.x, p[1] - tapped.y) < 24;
    if (again) dive(tapped.hit);
    tapped = again ? { at: -Infinity, x: 0, y: 0 } : { at: event.timeStamp, x: p[0], y: p[1], hit: pick(p) };
  }
  /** A double tap goes to somebody, or back to the whole battle. The first tap
   * says whom it is for, because the plot can have moved by the second. */
  function dive(hit: PlotHit | undefined) {
    if (hit?.handle === 'close-up') return;
    if (hit?.track === undefined) desk().look.fit();
    else desk().look.follow(hit.track);
  }
  function pick(p: Point) {
    const d = desk();
    const hit = plotHit(hits, p[0], p[1], (h) =>
      h.flight ? h.flight === d.flight()?.id : h.track !== undefined && h.track === d.track()?.id,
    );
    if (hit?.handle === 'close-up') visitKnot();
    else if (hit?.flight) d.choose(hit.flight);
    else d.mark(hit?.track);
    if (hit?.handle === 'go' && hit.track !== undefined) d.look.follow(hit.track);
    return hit;
  }
  /** Go where the close-up is, beside one of ours in it. */
  function visitKnot() {
    const { look, air, flight } = desk();
    const { flights } = air();
    const foes = air().tracks.filter((t) => !t.friendly && !t.lost && t.group);
    const gap = (f: (typeof flights)[number]) =>
      Math.min(...foes.map((t) => Math.hypot(...t.at.map((x, i) => x - f.lead.at[i]))));
    const mine = flight();
    const near = flights.filter((f) => !f.lead.held).sort((a, b) => gap(a) - gap(b))[0];
    const best = mine && near && gap(mine) < 2 * gap(near) ? mine : near;
    if (best) look.visit(best.lead.id, 2.2 * gap(best));
  }

  return (
    <div class="cac-plot">
      <canvas
        ref={canvas}
        tabindex={0}
        aria-label="Air plot about the carrier. Press the question mark for its keys."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={(event) => {
          if (!fingers.has(event.pointerId)) ask(at(event));
        }}
        onContextMenu={(event) => event.preventDefault()}
        onWheel={(event) => {
          event.preventDefault();
          const { look } = desk();
          look.set(zoomAt(look.goal, size(), at(event), Math.exp(-event.deltaY * 0.0016)));
        }}
      />
      <Show when={peek()}>{(who) => <PlotPeek desk={props.desk} peek={who()} />}</Show>
      <div class="cac-tools" role="group" aria-label="Plot camera">
        <div class="cac-stances">
          <For each={stanceList}>
            {(name) => (
              <button
                aria-pressed={desk().look.stance() === name ? 'true' : 'false'}
                onClick={() => desk().look.stand(name)}
              >
                {stanceNames[name]}
              </button>
            )}
          </For>
        </div>
        <button
          class="cac-stance"
          aria-label={'Look ' + stanceNames[nextStance()].toLowerCase()}
          onClick={() => desk().look.stand(nextStance())}
        >
          <Glyph name="cube" size={18} />
        </button>
        <button
          class="cac-scale"
          title="Draw every distance to scale (L)"
          aria-label="To scale"
          aria-pressed={desk().look.toScale() ? 'true' : 'false'}
          onClick={() => desk().look.scale(!desk().look.toScale())}
        >
          <Glyph name="focus" size={17} />
          <span>To scale</span>
        </button>
        <button aria-label="Zoom out" title="Zoom out (−)" onClick={() => desk().look.zoom(1 / 1.6)}>
          <Glyph name="minus" size={17} />
        </button>
        <button aria-label="Fit the battle" title="Fit the battle (F)" onClick={() => desk().look.fit()}>
          <Glyph name="expand" size={17} />
        </button>
        <button aria-label="Zoom in" title="Zoom in (+)" onClick={() => desk().look.zoom(1.6)}>
          <Glyph name="plus" size={17} />
        </button>
        <button
          class="cac-help"
          aria-label="Keys of the plot"
          title="Keys (?)"
          aria-expanded={help() ? 'true' : 'false'}
          onClick={() => showHelp(!help())}
        >
          ?
        </button>
      </div>
      <Show when={help()}>
        <dl class="cac-keyhelp" data-over-plot>
          <For each={keyHelp}>
            {([keys, what]) => (
              <div>
                <dt>{keys}</dt>
                <dd>{what}</dd>
              </div>
            )}
          </For>
        </dl>
      </Show>
    </div>
  );
  function nextStance(): Stance {
    const now = desk().look.stance();
    return now === 'Tilted' ? 'Top' : now === 'Top' ? 'Side' : 'Tilted';
  }
}
