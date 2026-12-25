import { For, Show, createContext, createSignal, flush, onSettled, useContext, type Accessor, type ParentProps } from 'solid-js';
import {
  covered,
  everything,
  finished,
  parseReading,
  settingOf,
  type Reading,
  type Universe,
} from '~/lib/encyclopedia/page';

// How far the reader has come in the books of each series. Whatever turns up
// later is covered: its words are not on the page at all until the reader asks
// for them, so neither a screen reader nor a look at the source tells.
const key = 'starhood:read';

export type Reader = {
  read: Accessor<Reading>;
  finish: (universe: Universe, book: number) => void;
  // Whether a thing with this book number may be shown.
  open: (part: { book?: number; universe: Universe }) => boolean;
};
export const ReadingContext = createContext<Reader>();

export function createReading(): Reader {
  const [read, set] = createSignal<Reading>({});
  onSettled(() => {
    try {
      set(parseReading(localStorage.getItem(key)));
    } catch {
      // Private windows may refuse. A new reader it is.
    }
  });
  return {
    read,
    finish(universe, book) {
      const next = { ...read(), [universe]: book };
      set(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // It holds for this visit.
      }
    },
    open: (part) => !covered(part.book, part.universe, read()),
  };
}

// Give it a universe that has books. To show another one, make a new one.
export function ReadingChoice(props: { universe: Universe; id?: string }) {
  const reading = useContext(ReadingContext);
  const books = () => settingOf(props.universe).books ?? [];
  return (
    <select
      id={props.id}
      aria-label={`How far I have read ${settingOf(props.universe).name}`}
      value={String(finished(props.universe, reading.read()))}
      onChange={(e) => reading.finish(props.universe, Number(e.currentTarget.value))}
    >
      <Show when={settingOf(props.universe).finished === 0}>
        <option value="0">Not finished {books()[0][1]}</option>
      </Show>
      <For each={books()}>
        {([n, title]) => (
          <option value={String(n)}>
            Book {n}: {title}
          </option>
        )}
      </For>
      <option value={String(everything)}>Show everything</option>
    </select>
  );
}

// Do something that takes the pressed button off the page, then carry the focus
// to what came in its place, so a keyboard reader does not start again at the top.
export function handOver(change: () => void, find: () => Element | null | undefined) {
  change();
  flush();
  const next = find();
  if (!(next instanceof HTMLElement)) return;
  if (next.tabIndex < 0) next.tabIndex = -1;
  next.focus({ preventScroll: true });
}

// Something that may be a spoiler. It stays covered until the reader has read
// that far or uncovers this one piece.
export function Cover(props: ParentProps<{ universe: Universe; book?: number; what?: string; block?: boolean }>) {
  const reading = useContext(ReadingContext);
  const [shown, show] = createSignal(false);
  return (
    <Show
      when={shown() || reading.open(props)}
      fallback={
        <button
          type="button"
          class={['en-cover', { block: props.block }]}
          onClick={(e) => {
            const holder = e.currentTarget.parentElement,
              before = e.currentTarget.previousElementSibling;
            handOver(
              () => show(true),
              () => (before ? before.nextElementSibling : holder?.firstElementChild) ?? holder,
            );
          }}
          title="Covered because of your reading setting"
        >
          <i aria-hidden="true" />
          <span>
            Book {props.book}
            <b>Show {props.what ?? 'it'}</b>
          </span>
        </button>
      }
    >
      {props.children}
    </Show>
  );
}
