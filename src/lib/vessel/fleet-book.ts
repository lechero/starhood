import { OrderBook } from './orders';
import { parseBook } from './order-save';

/** Where the orders of Aurora's fleet are kept. */
export const ORDERS_KEY = 'starhood:vessel-orders';
export const fleetBook = new OrderBook();
// A flight of another ship keeps its orders in a book of its own, under its
// own key. `sight` empties a book whose epoch changes, so two flights must
// never share one.
const books = new Map<string, { book: OrderBook; opened: boolean }>([[ORDERS_KEY, { book: fleetBook, opened: false }]]);
let current = ORDERS_KEY;

// Re-read before committing. A storage event can arrive *after* another
// tab has issued an order. Never write a stale copy back over that order.
export function connectFleetBook(
  book: OrderBook,
  storage: Pick<Storage, 'getItem' | 'setItem'>,
  key: string = ORDERS_KEY,
) {
  let last = storage.getItem(key);
  book.restore(last);
  book.source = () => {
    try { return storage.getItem(key); } catch { return last; }
  };
  function sync() {
    const current = book.source!();
    if (current === last) return;
    const here = parseBook(book.save())?.epoch;
    const there = parseBook(current)?.epoch;
    // Keep an unrelated tab's flight on disk. A local reset can still
    // adopt it through OrderBook.sight when the player joins that epoch.
    if (here !== undefined && there !== undefined && Math.abs(here - there) > 1 / 86400) return;
    last = current;
    book.restore(current, true);
  }
  book.subscribe((persist) => {
    if (!persist) return;
    try {
      if (storage.getItem(key) !== last) return sync();
      const raw = book.save();
      storage.setItem(key, raw);
      last = raw;
    } catch {
      // Storage can be blocked or full. Keep flying in memory.
    }
  });
  return sync;
}

/** The deck of another ship opens her book before her flight. Aurora's decks
 * pass nothing, and get the book they always had. */
export function useFleetBook(key: string = ORDERS_KEY) {
  current = key;
  if (!books.has(key)) books.set(key, { book: new OrderBook(), opened: false });
}

export function openFleetBook() {
  const entry = books.get(current)!;
  const key = current;
  if (entry.opened || typeof window === 'undefined') return entry.book;
  entry.opened = true;
  try {
    const sync = connectFleetBook(entry.book, window.localStorage, key);
    window.addEventListener('storage', (event) => {
      if (event.key === key || event.key === null) sync();
    });
  } catch {
    // Private windows may refuse storage altogether.
  }
  return entry.book;
}
