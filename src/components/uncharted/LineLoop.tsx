import { For, createMemo } from 'solid-js';
import { LOOP, loopPath, shipOn, stopsOn } from '~/lib/uncharted/loop-look';

/** One stop of the loop that is drawn. */
export interface LoopStop { name: string; base: boolean; next?: boolean }

/** A line as a ring with its stops. With a place on it she is drawn as well, and moves by transform alone. */
export function LineLoop(props: { stops: readonly LoopStop[]; at?: number; state?: 'flies' | 'loads' | 'waits'; label: string }) {
  const marks = createMemo(() => stopsOn(props.stops.length));
  const ship = createMemo(() => (props.at === undefined ? undefined : shipOn(props.stops.length, props.at)));
  return (
    <svg class="uc-co-loop" viewBox={'0 0 ' + LOOP.w + ' ' + LOOP.h} role="img" aria-label={props.label}>
      <path class="uc-co-way" d={loopPath} />
      <path class="uc-co-arrow" d={`M${LOOP.w / 2 - 3} ${LOOP.top - 4}l5 4-5 4M${LOOP.w / 2 + 3} ${LOOP.foot - 4}l-5 4 5 4`} />
      <For each={props.stops} keyed={false}>{(stop, i) =>
        <g class="uc-co-stop" data-base={stop().base} data-next={stop().next}>
          {stop().base
            ? <path d={`M${marks()[i].x - 7.5} ${marks()[i].y + 5}l2-9 5-3.5 5.500 2.500 3 6-3.500 5.500h-8z`} />
            : <circle cx={marks()[i].x} cy={marks()[i].y} r="6.5" />}
          <text x={marks()[i].tx} y={marks()[i].ty} text-anchor={marks()[i].anchor}>{stop().name}</text>
        </g>
      }</For>
      <g class="uc-co-dot" data-state={ship() ? props.state : 'none'} style={{ transform: ship() && `translate(${ship()!.x.toFixed(1)}px,${ship()!.y.toFixed(1)}px)` }}>
        <circle class="uc-co-halo" r="9" /><circle r="4.5" />
      </g>
    </svg>
  );
}
