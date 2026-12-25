import { For, Match, Show, Switch, createSignal } from 'solid-js';
import { drazzanPieces, figures, ykantiPieces } from '../figures';

// Two peoples of The Black Ship that a flat shape does not explain: one hides
// its head and talks in color, the other shows by its feathers who it is.

const human = figures['tbs-human']!.path;

/** Which color means what is our own guess. The story says that petals change with the mood. */
const moods = [
  { name: 'Calm', petal: '#c9a56a', says: 'Calm. Then the sentence.' },
  { name: 'Question', petal: '#6fb7ff', says: 'Question. Intrigue. Then the sentence.' },
  { name: 'Hunger', petal: '#ff7a6b', says: 'Hunger. Then the sentence.' },
  { name: 'Triumph', petal: '#ffd75e', says: 'Triumph. Then the sentence.' },
] as const;

function DrazzanFigure() {
  const [mood, feel] = createSignal<(typeof moods)[number]>(moods[0]);
  const [inside, look] = createSignal(false);
  return (
    <div class="en-people">
      <svg
        viewBox="-60 -106 170 112"
        role="img"
        aria-label={
          'A Drazzan of three meters beside a human of 1.8 meters.' +
          (inside() ? ' The true head lies behind the chest, below the false one.' : '')
        }
      >
        <path class="en-floor" d="M-60 0H110" />
        <path d={drazzanPieces.body} class={{ 'en-see-through': inside() }} />
        <g class="en-petals" style={{ fill: mood().petal }}>
          <For each={drazzanPieces.petals}>{(petal) => <path d={petal} />}</For>
        </g>
        <For each={drazzanPieces.eyes}>
          {([x, y]) => <circle cx={x} cy={y} r="1" fill="#0b0f14" stroke="#d8c8a0" stroke-width=".25" />}
        </For>
        <Show when={inside()}>
          <path d={drazzanPieces.head} fill="#f1d9b0" />
          <g class="en-callout">
            <path d="M6 -64H40" />
            <text x="42" y="-62">
              The true head
            </text>
            <path d="M10 -90H40" />
            <text x="42" y="-88">
              A false one, with eyes
            </text>
          </g>
        </Show>
        <g class="en-other" transform="translate(82 0) scale(.6)">
          <path d={human} />
        </g>
      </svg>
      <div class="en-views" role="group" aria-label="What the petals say">
        <For each={moods}>
          {(m) => (
            <button aria-pressed={mood() === m ? 'true' : 'false'} onClick={() => feel(m)}>
              {m.name}
            </button>
          )}
        </For>
        <button aria-pressed={inside() ? 'true' : 'false'} onClick={() => look(!inside())}>
          Where the head is
        </button>
      </div>
      <p role="status">
        A translator would say: “{mood().says}” The colors are our own guess. That a mood has a color is in the story.
      </p>
    </div>
  );
}

const plumage = {
  man: { name: 'A man', long: 0.85, colors: ['#4aa3e0', '#58b368', '#f0a441'] },
  woman: { name: 'A woman', long: 1.3, colors: ['#3fd0c9', '#a48be8', '#f28cc0'] },
} as const;

function YkantiFigure() {
  const [who, show] = createSignal<keyof typeof plumage>('woman');
  const [color, dye] = createSignal(0);
  return (
    <div class="en-people">
      <svg
        viewBox="-62 -160 200 168"
        role="img"
        aria-label="A Ykanti of 1.2 meters beside a human of 1.8 meters. Six eyes, six fingers, a long tail and small wings."
      >
        <path class="en-floor" d="M-62 0H138" />
        <path d={ykantiPieces.body} fill="#8b929b" />
        <path
          class="en-petals"
          d={ykantiPieces.feathers(plumage[who()].long)}
          style={{ fill: plumage[who()].colors[color()] }}
        />
        <For each={ykantiPieces.eyes}>
          {([x, y]) => <circle cx={x} cy={y} r=".85" fill="#0b0f14" stroke="#ffe9b0" stroke-width=".3" />}
        </For>
        <g class="en-other" transform="translate(108 0) scale(1.5)">
          <path d={human} />
        </g>
      </svg>
      <div class="en-views" role="group" aria-label="Feathers">
        <For each={['woman', 'man'] as const}>
          {(id) => (
            <button aria-pressed={who() === id ? 'true' : 'false'} onClick={() => show(id)}>
              {plumage[id].name}
            </button>
          )}
        </For>
        <button onClick={() => dye((color() + 1) % 3)}>Another color</button>
      </div>
    </div>
  );
}

/** One people, standing. */
export function People(props: { id: string }) {
  return (
    <Switch
      fallback={
        <div class="en-people">
          <svg viewBox="-60 -106 120 112" role="img" aria-label="A human of 1.8 meters.">
            <path class="en-floor" d="M-60 0H60" />
            <path d={human} />
          </svg>
        </div>
      }
    >
      <Match when={props.id === 'tbs-drazzan'}>
        <DrazzanFigure />
      </Match>
      <Match when={props.id === 'tbs-ykanti'}>
        <YkantiFigure />
      </Match>
    </Switch>
  );
}
