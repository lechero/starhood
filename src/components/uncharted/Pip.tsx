import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { DeckIcon } from '~/components/ship/deck-icons';
import { Glyph } from '~/components/ui/icons';
import { pipPortrait } from '~/lib/uncharted/faces';
import type { ShoreAdvice } from '~/lib/uncharted/highport';
import { Icon } from './icons';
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
      <img src={pipPortrait} alt="" width="52" height="52" />
      <strong>Pip</strong> Ship AI
    </span>
  );
}

export function ShorePip(props: { advice?: ShoreAdvice; fallback: string; onGuide: () => void }) {
  const [choice, setChoice] = createSignal<boolean>();
  const open = () => choice() ?? !!props.advice;
  const label = () => props.advice?.door === 'harbour' ? 'Harbour office' : props.advice?.door === 'jobs' ? 'Job board' : 'Find job';
  return (
    <aside class="uc-shore-pip" aria-label="Pip, ship advisor" data-open={open()}>
      <button class="uc-shore-face" aria-label={open() ? 'Minimise Pip' : 'Ask Pip for advice'}
        aria-expanded={open() ? 'true' : 'false'} onClick={() => setChoice(!open())}>
        <img src={pipPortrait} alt="" width="76" height="76" />
      </button>
      <Show when={open()}>
        <div class="uc-shore-tip">
          <p aria-live="polite" aria-atomic="true"><strong>Pip</strong> {props.advice?.text ?? props.fallback}</p>
          <Show when={props.advice?.door || props.advice?.pick}>
            <button onClick={() => props.onGuide()}>{label()} <Glyph name="right" /></button>
          </Show>
        </div>
      </Show>
    </aside>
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

interface AdvisorProps {
  open: boolean;
  toggle: () => void;
  mark: ReturnType<DeckFrame['mark']>;
  course: () => void;
  courseOpen: boolean;
  port?: string;
  ashore: () => void;
  purse: string;
  ledger: () => void;
  step: { title: string; label: string; hint?: string; run: () => void };
}

/** The destination is the helm’s current selection. Pip’s next suggestion may be a stop ashore first. */
export function Advisor(props: AdvisorProps) {
  const mark = createMemo(() => props.mark);
  const target = () => mark()?.name;
  return (
    <section class="uc-advisor" data-expanded={props.open} aria-label="Pip, ship advisor">
      <button class="uc-pip-toggle" aria-label={props.open ? 'Minimise Pip' : 'Ask Pip for advice'}
        title={props.open ? 'Minimise Pip' : 'Ask Pip for advice'} aria-expanded={props.open ? 'true' : 'false'}
        onClick={() => props.toggle()}>
        {/* WebKit briefly uses nearest-neighbour scaling when the same image changes size. */}
        <Show when={props.open} fallback={<img src={pipPortrait} alt="" width="68" height="68" />}>
          <img src={pipPortrait} alt="" width="124" height="124" />
        </Show>
      </button>
      <Show when={props.open}>
        <div class="uc-ai-brief">
          <header>
            <strong>Pip</strong>
            <small>Ship advisor</small>
            <button class="uc-pip-purse" aria-label={'Purse ' + props.purse} title="Open ledger" onClick={() => props.ledger()}>
              <Icon name="purse" size={15} />{props.purse}
            </button>
            <button class="uc-pip-hide" data-quiet aria-label="Stay aboard" title="Stay aboard · Minimise Pip" onClick={() => props.toggle()}>
              <Glyph name="down" />
            </button>
          </header>
          <p>{props.step.hint || props.step.title}</p>
        </div>
      </Show>
      <button class="uc-destination" data-tool="course" aria-label="Course" aria-describedby="uc-destination-label" aria-expanded={props.courseOpen ? 'true' : 'false'}
        title={target() ? 'Course · ' + target() : 'Choose a destination'} onClick={() => props.course()}>
        {mark()?.icon ?? <DeckIcon name="course" size={22} />}
        <div id="uc-destination-label"><small>Destination</small><b>{target() ?? 'Set course'}</b></div>
        <Glyph name="right" />
      </button>
      <Show when={props.open} fallback={
        <Show when={props.port}>
          <button data-tool="ashore" aria-label={'Go ashore at ' + props.port} title={'Go ashore at ' + props.port} onClick={() => props.ashore()}>
            <Icon name="harbour" size={21} />
          </button>
        </Show>
      }>
        <button class="uc-go uc-land" title={props.step.title} onClick={() => props.step.run()}>
          {props.step.label}<Glyph name="right" />
        </button>
      </Show>
    </section>
  );
}
