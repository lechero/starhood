import { For, Match, Show, Switch, createMemo, onSettled } from 'solid-js';
import { peoples } from '~/data/black-ship/species';
import { peoplePage, type PeopleId } from '~/data/black-ship/text';
import { species } from '~/data/new-species/species';
import { speciesPage, type SpeciesId } from '~/data/new-species/text';
import { levels, type Level } from '~/lib/encyclopedia/page';
import { DrazzanFigure, YkantiFigure } from './BlackShipFigures';
import { figures } from './figures';
import { standing } from './pictures';

type Kin = {
  id: SpeciesId | PeopleId;
  name: string;
  height?: { meters: number; level: Level };
  page: string;
  /** The human of the same story, to stand beside. */
  beside: SpeciesId | PeopleId;
};
const all: readonly Kin[] = [
  ...species.map((s): Kin => ({ ...s, page: speciesPage(s.id), beside: 'human' })),
  ...peoples.map((p): Kin => ({ ...p, page: peoplePage(p.id), beside: 'tbs-human' })),
];
const reach = (s: Kin) => s.height?.meters ?? standing(s.id)?.high ?? 0;
/** Everyone of one story that we can stand on a floor, smallest first. */
const kinOf = (id: Kin['id']) => {
  const { beside } = all.find((s) => s.id === id)!;
  return all
    .filter((s) => s.beside === beside && (standing(s.id) || (s.height && figures[s.id])))
    .sort((a, b) => reach(a) - reach(b));
};
/** The height that a line-up has to hold, and the marks beside it. */
const topOf = (kin: readonly Kin[]) => 1.1 * Math.max(2, ...kin.map(reach));
const marksOf = (top: number) => [...Array(Math.floor(top * 2) + 1)].map((_, i) => i / 2);
/** The height of the line-up in pixels, and in the units of a figure of this height. */
const floor = 230,
  tall = (height: number, top: number) => (100 * top) / height;
const meters = (n: number) => n.toLocaleString('en-US') + ' m';

/** One people, standing. Beside a human, because a height alone says little. */
export function SpeciesFigure(props: { id: SpeciesId | PeopleId }) {
  const who = createMemo(() => all.find((s) => s.id === props.id)!);
  const shown = createMemo(() => {
    const human = all.find((s) => s.id === who().beside);
    return [who(), ...(human && human !== who() ? [human] : [])].filter((s) => s.height && figures[s.id]);
  });
  return (
    <div class="ec-figure">
      <Show
        when={figures[props.id] && who().height}
        fallback={
          <p>
            Not described.
            <small>The story never says what they look like, so we do not draw them.</small>
          </p>
        }
      >
        <Switch
          fallback={
            <svg
              viewBox="-90 -112 210 122"
              role="img"
              aria-label={who().name + ', about ' + meters(who().height!.meters)}
            >
              <path class="ec-floor" d="M-90 0H120" />
              <For each={shown()}>
                {(s, i) => (
                  <g
                    class={i() ? 'ec-other' : undefined}
                    transform={`translate(${i() ? 72 : -14} 0) scale(${s.height!.meters / Math.max(...shown().map((o) => o.height!.meters))})`}
                  >
                    <path class={figures[s.id]!.guess && 'ec-guess'} d={figures[s.id]!.path} />
                  </g>
                )}
              </For>
            </svg>
          }
        >
          <Match when={props.id === 'tbs-drazzan'}>
            <DrazzanFigure />
          </Match>
          <Match when={props.id === 'tbs-ykanti'}>
            <YkantiFigure />
          </Match>
        </Switch>
      </Show>
    </div>
  );
}

/** Everyone on one floor. A solid line marks a height the story states, and a dashed one ours. */
export function HeightLineup(props: { id: SpeciesId | PeopleId; open: (id: string) => void }) {
  let row!: HTMLOListElement;
  const known = createMemo(() => kinOf(props.id));
  const top = createMemo(() => topOf(known()));
  // The row is wider than a phone. Bring this people into it, and leave the page where it is.
  onSettled(() => {
    const mine = row.querySelector<HTMLElement>('[aria-current]');
    if (mine) row.scrollLeft = mine.offsetLeft - (row.clientWidth - mine.offsetWidth) / 2;
  });
  return (
    <div class="ec-lineup">
      <ol ref={(el) => (row = el)} aria-label="Average heights, smallest first">
        <For each={known()}>
          {(s) => (
            <li aria-current={s.id === props.id ? 'true' : undefined}>
              <button onClick={() => props.open(s.page)}>
                <span class="ec-stand" style={{ height: floor + 'px' }}>
                  {standing(s.id) ? (
                    <img
                      src={standing(s.id)!.src}
                      alt=""
                      loading="lazy"
                      width={(standing(s.id)!.wide * floor) / top()}
                      height={(standing(s.id)!.high * floor) / top()}
                    />
                  ) : (
                    <svg
                      viewBox={`${-figures[s.id]!.half} ${-tall(s.height!.meters, top())} ${2 * figures[s.id]!.half} ${tall(s.height!.meters, top())}`}
                      width={(floor * 2 * figures[s.id]!.half) / tall(s.height!.meters, top())}
                      height={floor}
                      aria-hidden="true"
                    >
                      <path class={figures[s.id]!.guess && 'ec-guess'} d={figures[s.id]!.path} />
                    </svg>
                  )}
                  <Show when={s.height}>
                    {(height) => (
                      <i
                        class="ec-height"
                        data-stated={height().level === 'official'}
                        style={{ bottom: (100 * height().meters) / top() + '%' }}
                      />
                    )}
                  </Show>
                </span>
                <b>{s.name}</b>
                <small>
                  {s.height ? `${meters(s.height.meters)} · ${levels[s.height.level].name}` : 'Body not described'}
                </small>
              </button>
            </li>
          )}
        </For>
      </ol>
      <div class="ec-scale" aria-hidden="true">
        <For each={marksOf(top())}>{(m) => <span style={{ bottom: (100 * m) / top() + '%' }}>{meters(m)}</span>}</For>
      </div>
    </div>
  );
}
