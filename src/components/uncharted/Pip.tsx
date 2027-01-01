import { For, Repeat, Show, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { DeckIcon } from '~/components/ship/deck-icons';
import { BrandLockup } from '~/components/ui/brand';
import { Glyph } from '~/components/ui/icons';
import { pipPortrait } from '~/lib/uncharted/faces';
import type { ShoreAdvice } from '~/lib/uncharted/highport';
import { gist } from '~/lib/uncharted/gist';
import type { progress } from '~/lib/uncharted/moments';
import { phobosFreight } from '~/lib/uncharted/shakedown';
import { Icon } from './icons';
import { StepKey } from './StepKey';
import { people, stationNames } from '~/lib/uncharted/crew';
import type { unread } from '~/lib/uncharted/story';
import { placeName, towns } from '~/lib/uncharted/towns';
import type { Game, TownId } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { Portrait } from './art';
import { markLabel, previewDestination } from './course';
import { Destination } from './CourseReview';
import { pressed } from './first-tap';
import { holdDialog } from './held-dialog';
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

/** What Pip's key says. The same step has the same word aboard and ashore. */
export function tipWord(tip: ShoreAdvice, town?: TownId) {
  if (tip.skip) return 'Skip ahead';
  if (tip.course) return 'Plot course';
  if (tip.local) return 'Local runs';
  if (tip.board) return tip.board === 'belt' ? 'Belt' : 'Navigation';
  if (tip.door === 'aboard') return 'Back aboard';
  if (tip.door === 'harbour') return 'Harbour office';
  if (tip.door === 'jobs') return 'Job board';
  if (tip.door) return town ? placeName(towns[town], tip.door) : 'Go there';
  return 'Show me';
}

/** Pip says the gist. The rest of it is a press away. */
function Words(props: { text: string; whole?: boolean }) {
  const parts = createMemo(() => (props.whole ? { gist: props.text, rest: '' } : gist(props.text)));
  const [read, setRead] = createSignal('');
  const open = () => read() === props.text;
  return (
    <p aria-live="polite" aria-atomic="true">
      <strong>Pip</strong> {parts().gist}{open() ? ' ' + parts().rest : ''}
      <Show when={parts().rest && !open()}>
        <button class="uc-read-on" aria-label="Read on" title="Read on" onClick={() => setRead(props.text)}><Glyph name="dots" size={15} /></button>
      </Show>
    </p>
  );
}

/** Pip ashore: one sentence and the one thing to press. On a phone it is a line of the footer, so it never lies over the counter. */
export function ShorePip(props: { advice?: ShoreAdvice; fallback: string; town?: TownId; onGuide?: () => void }) {
  const [choice, setChoice] = createSignal<boolean>();
  const open = () => choice() ?? !!props.advice;
  const leads = () => !!(props.advice && (props.advice.door || props.advice.course || props.advice.skip || props.advice.local));
  useDeckWord('shore-pip', open);
  return (
    <aside class="uc-shore-pip" aria-label="Pip, ship advisor" data-hint={!!props.advice} data-open={open()}>
      <PipFace open={open()} toggle={() => setChoice(!open())} />
      <Show when={open()}>
        <div class="uc-bubble uc-shore-tip">
          <Words text={props.advice?.text ?? props.fallback} />
          <Show when={leads() || props.advice?.pick ? props.advice : undefined}>{(tip) =>
            <StepKey label={tipWord(tip(), props.town)} town={props.town} here={!leads()} enter skip={tip().skip} onClick={() => props.onGuide?.()} />
          }</Show>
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

/** One page of the story, without the dialog that holds it. The first one is also on the screen before the deck stands. */
export function StoryPage(props: { game: Game; card: NonNullable<ReturnType<typeof unread>>; onContinue: () => void }) {
  const page = createMemo(() => {
    const card = props.card;
    if (card.kind === 'ending') return { intro: false, label: 'Chapter 5 · The first claim is worked', title: 'What it took', text: card.text };
    if (card.kind === 'finale') return { intro: false, label: 'Chapter 13 · The Ring is closed', title: 'All the way round', text: card.text };
    const chapter = card.chapter;
    const cargo = chapter.n === 3 && phobosFreight(props.game);
    const intro = chapter.n === 1;
    return {
      intro,
      label: 'Chapter ' + chapter.n + ' · ' + (intro ? chapter.title : chapter.where),
      title: intro ? 'Welcome aboard, Captain.' : chapter.title,
      text: cargo && cargo.loaded
        ? 'All ' + cargo.pods + ' pods of propellant are aboard, Captain. Next stop is Phobos Yard, at Mars.\n\nIt’s weeks of coasting, so I’ve packed the cards. Mirela says I cheat. I count.'
        : chapter.card,
    };
  });
  return (
    <>
      {/* The name of the game over its first page, where a window has the room. */}
      <Show when={page().intro}><BrandLockup /></Show>
      <article class="uc-card uc-story" data-intro={page().intro} data-page={!page().intro} tabindex="-1" autofocus>
        <header><Pip /><small>{page().label.split(' · ')[0]}<i> · {page().label.split(' · ')[1]}</i></small></header>
        <h2>{page().title}</h2>
        <For each={page().text.split('\n\n')}>{part => <p>{part}</p>}</For>
        <Show when={page().intro}><FirstWatch game={props.game} /></Show>
        <footer>
          <button class="uc-go" onClick={() => props.onContinue()}>
            {page().intro ? 'Take command' : 'Carry on'} <span aria-hidden="true">→</span>
          </button>
        </footer>
      </article>
    </>
  );
}

/** Reading a page holds the flight keys. A portrait can still open above the page. */
export function StoryCard(props: { game: Game; card: NonNullable<ReturnType<typeof unread>>; onContinue: () => void }) {
  let dialog!: HTMLDialogElement;
  const intro = () => props.card.kind === 'chapter' && props.card.chapter.n === 1;
  useDeckWord('intro', intro);
  useDeckWord('page', () => !intro());
  onSettled(() => {
    // Command was taken on the same card before the deck stood.
    if (pressed()) return props.onContinue();
    return holdDialog(dialog);
  });
  return (
    <dialog ref={dialog} class="uc-veil" aria-label="Story" onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        // The page has the focus, to be read from its top. Enter turns it all the same.
        if (event.key !== 'Enter' || event.repeat || (event.target as Element).closest('button')) return;
        event.preventDefault();
        props.onContinue();
      }}>
      <StoryPage game={props.game} card={props.card} onContinue={() => props.onContinue()} />
    </dialog>
  );
}

interface AdvisorProps {
  open: boolean;
  /** A briefing is up, though a sheet may have folded it for now. */
  held: boolean;
  /** The first chapter is read in full: everything in it is new. */
  whole: boolean;
  town?: TownId;
  toggle: () => void;
  mark: ReturnType<DeckFrame['mark']>;
  course: () => void;
  courseOpen: boolean;
  port?: string;
  ashore: () => void;
  purse: string;
  ledger: () => void;
  /** How far the chapter is, while Pip leads. */
  chapter: ReturnType<typeof progress>;
  story: () => void;
  /** `idle` is a look at something, `skip` lets time go by. Anything else is the next thing to do, and lit. */
  step: { title: string; label: string; hint?: string; idle?: boolean; skip?: boolean; run: () => void };
}

/** The destination is the helm’s current selection. Pip’s next suggestion may be a stop ashore first. */
export function Advisor(props: AdvisorProps) {
  const mark = createMemo(() => props.mark);
  const target = () => { const to = mark(); return to && previewDestination(to); };
  const label = () => { const to = mark(); return to && markLabel(to); };
  useDeckWord('advice', () => props.open);
  useDeckWord('skip-advice', () => props.open && props.step.skip);
  return (
    <section class="uc-advisor" data-expanded={props.open} data-held={props.held} aria-label="Pip, ship advisor">
      <PipFace open={props.open} toggle={() => props.toggle()} />
      <Show when={props.open}>
        <div class="uc-bubble uc-ai-brief" data-over-chart>
          <Show when={props.chapter}>
            {(chapter) => (
              <button class="uc-pip-chapter" title="The story so far"
                aria-label={`Chapter ${chapter().n}, ${chapter().title}: ${chapter().done} of ${chapter().of} done`} onClick={() => props.story()}>
                <small>{chapter().title}</small>
                <span><Repeat count={chapter().of}>{(i) => <i data-done={i < chapter().done} />}</Repeat></span>
              </button>
            )}
          </Show>
          <Words text={props.step.hint || props.step.title} whole={props.whole} />
          <button class="uc-pip-hide" data-quiet aria-label="Stay aboard" title="Stay aboard · Minimise Pip" onClick={() => props.toggle()}>
            <Glyph name="down" size={18} />
          </button>
          <div class="uc-brief-keys">
            <StepKey label={props.step.label} town={props.town} title={props.step.title} idle={props.step.idle} skip={props.step.skip} enter={!props.step.idle} onClick={() => props.step.run()} />
            <button class="uc-pip-purse" aria-label={'Purse ' + props.purse} title="Open ledger" onClick={() => props.ledger()}>
              <Icon name="purse" size={17} />{props.purse.replace(/ cr$/, '')}
            </button>
          </div>
        </div>
      </Show>
      <button class="uc-destination" data-tool="course" data-empty={!target()} aria-label="Course" aria-describedby="uc-destination-label" aria-expanded={props.courseOpen ? 'true' : 'false'}
        title={target() ? 'Course · ' + target() : 'Choose a destination'} onClick={() => props.course()}>
        <Show when={mark()} fallback={<DeckIcon name="course" size={22} />}>
          {(to) => <Destination mark={to()} />}
        </Show>
        <b id="uc-destination-label">{label() ?? 'Set course'}</b>
      </button>
      <Show when={!props.open && props.port}>
        <button data-tool="ashore" aria-label={'Go ashore at ' + props.port} title={'Go ashore at ' + props.port} onClick={() => props.ashore()}>
          <Icon name="harbour" size={21} />
        </button>
      </Show>
    </section>
  );
}
