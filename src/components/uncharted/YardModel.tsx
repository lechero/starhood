import { Show, createMemo, createSignal, onSettled } from 'solid-js';
import { engineIn, markOf } from '~/lib/uncharted/engines';
import { withEngine, withLine, withMark } from '~/lib/uncharted/forecast';
import type { EngineId, Game, LineId } from '~/lib/uncharted/types';
import { dressOf, type DressLine } from '~/engine/uncharted/windfall-look';

// Windfall on the slip, with the work on her before it is paid for. One of
// these is open at a time, in the card that offers it.

export function YardModel(props: { game: Game; part: { line: DressLine & LineId; tier: number } | { engine: EngineId } | { engine: 'step' }; seen: string }) {
  let stage!: HTMLDivElement;
  let canvas!: HTMLCanvasElement;
  const [without, setWithout] = createSignal(false);
  const [failed, setFailed] = createSignal(false);
  const wearing = createMemo(() => {
    const part = props.part;
    return without() ? props.game : 'engine' in part ? part.engine === 'step' ? withMark(props.game) : withEngine(props.game, part.engine) : withLine(props.game, part.line, part.tier);
  });
  onSettled(() => {
    let dead = false, stop: (() => void) | undefined;
    import('~/engine/uncharted/yard-view').then(({ yardView }) => {
      if (dead) return;
      stop = yardView(canvas, stage, () => ({ dress: dressOf(wearing()), engine: engineIn(wearing()).id, mark: markOf(wearing()), about: 'engine' in props.part ? 'engine' : props.part.line }));
    }).catch(() => { if (!dead) setFailed(true); });
    return () => {
      dead = true;
      stop?.();
    };
  });
  return (
    <figure class="uc-yard-model">
      <div ref={stage} tabindex="0" role="group" aria-label="The ship on the slip. Drag or use the arrow keys to turn her.">
        <canvas ref={canvas} aria-hidden="true" />
        <Show when={failed()}><p>The picture did not load. The yard can still do the work.</p></Show>
      </div>
      <figcaption>
        <span>{props.seen[0].toUpperCase() + props.seen.slice(1)}</span>
        <button aria-pressed={without() ? 'true' : 'false'} onClick={() => setWithout(!without())}>As she is now</button>
      </figcaption>
    </figure>
  );
}
