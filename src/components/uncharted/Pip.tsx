import { For, Show, createMemo, onSettled } from 'solid-js';
import { people, stationNames } from '~/lib/uncharted/crew';
import type { unread } from '~/lib/uncharted/story';
import type { Game } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { Portrait } from './art';
import './pip.css';

/** Windfall’s magpie, shared by the ship’s reports and the story log. */
export function Pip() {
  return (
    <span class="uc-pip">
      <svg width="44" height="44" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="23" fill="#081927" stroke="#55cffb" stroke-opacity=".5" />
        <path d="M3 19a22 22 0 0 1 11-14m20 38a22 22 0 0 0 11-14" stroke="#9cf9ff" stroke-width="2" fill="none" stroke-linecap="round" />
        <path fill="#4fbbec" d="M11 28 6 16l11 6M37 28l5-12-11 6" />
        <path fill="#defaff" d="M10 25c0-7 4-11 10-13l-2-5 8 4 6-2-2 4c6 2 8 7 8 12 0 9-10 13-14 15-4-2-14-6-14-15Z" />
        <path fill="#092739" d="M11 24c0-7 5-9 13-6 8-3 13-1 13 6 0 8-7 9-13 9s-13-1-13-9Z" />
        <path stroke="#6bffff" stroke-width="3.5" stroke-linecap="round" d="M18 23v3m12-3v3" />
        <path fill="#ffc365" d="m20 30 4-2 4 2-4 5Z" />
      </svg>
      <strong>Pip</strong> Ship AI
    </span>
  );
}

function FirstWatch(props: { game: Game }) {
  return (
    <section class="uc-roster" aria-label="Your crew">
      <h3>Your crew <small>{props.game.crew.length} of {sheet(props.game).bunks} bunks filled</small></h3>
      <ul>
        <For each={props.game.crew}>
          {(mate) => (
            <li>
              <Portrait id={mate.id} full label={mate.name} />
              <small>{stationNames[mate.station]}</small>
              <b>{mate.name}</b>
              <q>{people[mate.id]?.watch ?? people[mate.id]?.says}</q>
            </li>
          )}
        </For>
      </ul>
    </section>
  );
}

/** Reading a page holds the flight keys. A portrait can still open above the page. */
export function StoryCard(props: { game: Game; card: NonNullable<ReturnType<typeof unread>>; onContinue: () => void }) {
  let dialog!: HTMLDialogElement;
  const page = createMemo(() => {
    const card = props.card;
    if (card.kind === 'ending') return { intro: false, label: 'The first claim is worked', title: 'What it took', text: card.text };
    const chapter = card.chapter;
    const intro = chapter.n === 1;
    return {
      intro,
      label: 'Chapter ' + chapter.n + ' · ' + (intro ? chapter.title : chapter.where),
      title: intro ? 'Welcome aboard, Captain.' : chapter.title,
      text: chapter.card,
    };
  });
  onSettled(() => {
    dialog.showModal();
    return () => dialog.close();
  });
  return (
    <dialog ref={dialog} class="uc-veil" aria-label="Story" onCancel={(event) => event.preventDefault()}>
      <article class="uc-card uc-story" data-intro={page().intro}>
        <header><Pip /><small>{page().label}</small></header>
        <h2>{page().title}</h2>
        <p>{page().text}</p>
        <Show when={page().intro}><FirstWatch game={props.game} /></Show>
        <footer>
          <button class="uc-go" onClick={() => props.onContinue()}>
            {page().intro ? 'Take command' : 'Carry on'} <span aria-hidden="true">→</span>
          </button>
        </footer>
      </article>
    </dialog>
  );
}
