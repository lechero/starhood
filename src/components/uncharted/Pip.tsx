import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { DeckIcon } from '~/components/ship/deck-icons';
import { Glyph } from '~/components/ui/icons';
import { pipPortrait } from '~/lib/uncharted/faces';
import type { ShoreAdvice } from '~/lib/uncharted/highport';
import { phobosFreight } from '~/lib/uncharted/shakedown';
import { Icon } from './icons';
import { people, stationNames } from '~/lib/uncharted/crew';
import type { unread } from '~/lib/uncharted/story';
import { placeName, towns } from '~/lib/uncharted/towns';
import type { Game, TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { Portrait } from './art';
import { Destination } from './CourseReview';
import { pressed } from './first-tap';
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

function PipFace(props: { open: boolean; toggle: () => void }) {
  const label = () => props.open ? 'Minimise Pip' : 'Ask Pip for advice';
  return (
    <button class="uc-pip-toggle" aria-label={label()} title={label()}
      aria-expanded={props.open ? 'true' : 'false'} onClick={() => props.toggle()}>
      <img src={pipPortrait} alt="" width="90" height="90" />
    </button>
  );
}

export function ShorePip(props: { advice?: ShoreAdvice; fallback: string; town?: TownId; place?: string; onGuide?: () => void }) {
  const [choice, setChoice] = createSignal<boolean>();
  // In a narrow department Pip shares the card's space. Mark the hint on
  // the key and let the captain open it without covering the first action.
  const [compact, setCompact] = createSignal(false);
  onSettled(() => {
    const media = matchMedia('(max-width:979px),(max-height:600px)');
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  });
  const open = () => choice() ?? (!!props.advice && !(props.onGuide && compact()));
  const label = () => {
    const door = props.advice?.door;
    if (door === 'aboard') return 'Back aboard';
    if (door) return door === 'harbour' ? 'Harbour office' : door === 'jobs' ? 'Job board' : props.town ? placeName(towns[props.town], door) : 'Go there';
    return !props.place || props.place === 'jobs' ? 'Find job' : 'Show me';
  };
  return (
    <aside class="uc-shore-pip" aria-label="Pip, ship advisor" data-hint={!!props.advice} data-open={open()}>
      <PipFace open={open()} toggle={() => setChoice(!open())} />
      <Show when={open()}>
        <div class="uc-bubble uc-shore-tip">
          <p aria-live="polite" aria-atomic="true"><strong>Pip</strong> {props.advice?.text ?? props.fallback}</p>
          <Show when={props.advice?.door || props.advice?.pick}>
            <button class="uc-pip-action" onClick={() => { if (compact()) setChoice(false); props.onGuide?.(); }}>{label()} <Glyph name="right" size={16} /></button>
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

/** One page of the story. The first one is also on the screen before the deck stands. */
export function StoryPage(props: { game: Game; card: NonNullable<ReturnType<typeof unread>>; onContinue: () => void }) {
  const page = createMemo(() => {
    const card = props.card;
    if (card.kind === 'ending') return { intro: false, label: 'The first claim is worked', title: 'What it took', text: card.text };
    const chapter = card.chapter;
    const cargo = chapter.n === 3 && phobosFreight(props.game);
    const intro = chapter.n === 1;
    return {
      intro,
      label: 'Chapter ' + chapter.n + ' · ' + (intro ? chapter.title : chapter.where),
      title: intro ? 'Welcome aboard, Captain.' : chapter.title,
      text: cargo && cargo.loaded
        ? 'All ' + cargo.pods + ' pods of propellant are aboard, Captain. Open Navigation and choose Phobos Yard at Mars. I’ll compare our arrival with the delivery deadline. Check fuel and provisions before you execute the course.'
        : chapter.card,
    };
  });
  return (
    <article class="uc-card uc-story" data-intro={page().intro} tabindex="-1" autofocus>
      <header>
        <Pip />
        <small>{page().label}</small>
      </header>
      <h2>{page().title}</h2>
      <p>{page().text}</p>
      <Show when={page().intro}>
        <FirstWatch game={props.game} />
      </Show>
      <footer>
        <button class="uc-go" onClick={() => props.onContinue()}>
          {page().intro ? 'Take command' : 'Carry on'} <span aria-hidden="true">→</span>
        </button>
      </footer>
    </article>
  );
}

/** Reading a page holds the flight keys. A portrait can still open above the page. */
export function StoryCard(props: { game: Game; card: NonNullable<ReturnType<typeof unread>>; onContinue: () => void }) {
  let dialog!: HTMLDialogElement;
  onSettled(() => {
    // Command was taken on the same card before the deck stood.
    if (pressed()) return props.onContinue();
    dialog.showModal();
    return () => dialog.close();
  });
  return (
    <dialog ref={dialog} class="uc-veil" aria-label="Story" onCancel={(event) => event.preventDefault()}>
      <StoryPage game={props.game} card={props.card} onContinue={() => props.onContinue()} />
    </dialog>
  );
}

interface AdvisorProps {
  open: boolean;
  /** A briefing is up, though a sheet may have folded it for now. */
  held: boolean;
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
    <section class="uc-advisor" data-expanded={props.open} data-held={props.held} aria-label="Pip, ship advisor">
      <PipFace open={props.open} toggle={() => props.toggle()} />
      <Show when={props.open}>
        <div class="uc-bubble uc-ai-brief">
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
          <button class="uc-pip-action uc-land" title={props.step.title} onClick={() => props.step.run()}>
            {props.step.label}<Glyph name="right" size={16} />
          </button>
        </div>
      </Show>
      <button class="uc-destination" data-tool="course" data-empty={!target()} aria-label="Course" aria-describedby="uc-destination-label" aria-expanded={props.courseOpen ? 'true' : 'false'}
        title={target() ? 'Course · ' + target() : 'Choose a destination'} onClick={() => props.course()}>
        <Show when={mark()} fallback={<DeckIcon name="course" size={22} />}>
          {(to) => <Destination mark={to()} />}
        </Show>
        <b id="uc-destination-label">{target() ?? 'Set course'}</b>
      </button>
      <Show when={!props.open && props.port}>
        <button data-tool="ashore" aria-label={'Go ashore at ' + props.port} title={'Go ashore at ' + props.port} onClick={() => props.ashore()}>
          <Icon name="harbour" size={21} />
        </button>
      </Show>
    </section>
  );
}
