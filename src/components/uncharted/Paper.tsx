import { For } from 'solid-js';
import { spoken, type Drawing, type Mark, type Part } from '~/lib/uncharted/drawing';
import './papers.css';

// One drawn paper on the page: the marks of a `Drawing` as SVG. Every named
// part is spoken by a screen reader, and a part that can be picked is a
// button: a tap, Enter or Space hands its id to `onPick`.

const draw = (m: Mark) => {
  switch (m.is) {
    case 'rect':
      return <rect class={m.k} x={m.x} y={m.y} width={m.w} height={m.h} rx={m.r} />;
    case 'circle':
      return <circle class={m.k} cx={m.x} cy={m.y} r={m.r} />;
    case 'ellipse':
      return <ellipse class={m.k} cx={m.x} cy={m.y} rx={m.rx} ry={m.ry} />;
    case 'path':
      return <path class={m.k} d={m.d} />;
    case 'text':
      return (
        <text class={m.k} x={m.x} y={m.y} text-anchor={m.anchor} transform={m.turn ? `rotate(${m.turn} ${m.x} ${m.y})` : undefined}>
          {m.s}
        </text>
      );
    case 'image':
      return <image class={m.k} x={m.x} y={m.y} width={m.w} height={m.h} href={m.href} preserveAspectRatio="none" />;
  }
};

export function Paper(props: { drawing: Drawing; picked?: string; onPick?: (id: string) => void }) {
  const picks = (part: Part) => !!part.pick && !!props.onPick;
  const pick = (part: Part) => {
    if (part.pick) props.onPick?.(part.pick);
  };
  return (
    <svg
      class={['pp', props.drawing.k]}
      viewBox={`0 0 ${props.drawing.w} ${props.drawing.h}`}
      role="group"
      aria-label={props.drawing.name}
      xmlns="http://www.w3.org/2000/svg"
    >
      <For each={props.drawing.parts}>
        {(part) => (
          <g
            id={part.id}
            class={['pp-part', part.k]}
            data-state={part.state}
            role={part.name ? (picks(part) ? 'button' : 'img') : undefined}
            aria-hidden={part.name ? undefined : 'true'}
            aria-label={part.name ? spoken(part) : undefined}
            aria-pressed={picks(part) ? (props.picked === part.pick ? 'true' : 'false') : undefined}
            tabindex={picks(part) ? '0' : undefined}
            onClick={() => pick(part)}
            onKeyDown={(event) => {
              if (!picks(part) || (event.key !== 'Enter' && event.key !== ' ')) return;
              event.preventDefault();
              pick(part);
            }}
          >
            {/* The title stands in the group's own markup, so it is an SVG title and not a page's. */}
            <title>{part.name ?? ''}</title>
            <For each={part.marks}>{draw}</For>
          </g>
        )}
      </For>
    </svg>
  );
}
