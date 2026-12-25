import { For, Show, createContext, createSignal, flush, onSettled, useContext, type Accessor, type ParentProps } from 'solid-js';
import { open } from '~/engine/encyclopedia-search';

// How far the reader has come in the Expeditionary Force books. Whatever turns
// up later is covered: its words are not on the page at all until the reader
// asks for them, so neither a screen reader nor a look at the source tells.
export const books: [number: number, title: string][] = [
  [1, 'Columbus Day'],
  [2, 'SpecOps'],
  [3, 'Paradise'],
  [3.5, 'Trouble on Paradise'],
  [4, 'Black Ops'],
  [5, 'Zero Hour'],
  [6, 'Mavericks'],
  [7, 'Renegades'],
  [7.5, 'Homefront'],
  [8, 'Armageddon'],
  [8.5, 'Deathtrap'],
  [9, 'Valkyrie'],
  [9.5, 'Freefall'],
  [10, 'Critical Mass'],
  [11, 'Brushfire'],
  [12, 'Breakaway'],
  [13, 'Fallout'],
  [14, 'Match Game'],
  [15, 'Failure Mode'],
  [16, 'Aftermath'],
  [17, 'Task Force Hammer'],
  [18, 'Gateway'],
  [19, 'Ground State'],
  [20, 'Last Ride'],
];
export const everything = 99;
const key = 'starhood.encyclopedia.book';

export type Reading = {
  book: Accessor<number>;
  read: (book: number) => void;
  // Whether a thing with this book number may be shown.
  open: (part: { book?: number }) => boolean;
};
export const ReadingContext = createContext<Reading>();

export function createReading(): Reading {
  const [book, setBook] = createSignal(1);
  onSettled(() => {
    try {
      const kept = Number(localStorage.getItem(key));
      if (kept === everything || books.some(([n]) => n === kept)) setBook(kept);
    } catch {
      // Private windows may refuse. Book 1 it is.
    }
  });
  return {
    book,
    read(next) {
      setBook(next);
      try {
        localStorage.setItem(key, String(next));
      } catch {
        // It holds for this visit.
      }
    },
    open: (part) => open(part, book()),
  };
}

export function ReadingChoice(props: { id?: string }) {
  const reading = useContext(ReadingContext);
  return (
    <select
      id={props.id}
      aria-label="How far I have read the Expeditionary Force books"
      value={String(reading.book())}
      onChange={(e) => reading.read(Number(e.currentTarget.value))}
    >
      <For each={books}>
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
export function Cover(props: ParentProps<{ book?: number; what?: string; block?: boolean }>) {
  const reading = useContext(ReadingContext);
  const [shown, show] = createSignal(false);
  return (
    <Show
      when={shown() || reading.open({ book: props.book })}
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
