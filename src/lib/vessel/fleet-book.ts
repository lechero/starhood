import { OrderBook } from './orders';
import { parseBook } from './order-save';

const key = 'starhood:vessel-orders';
export const fleetBook = new OrderBook();
let opened = false;

// Re-read before committing. A storage event can arrive *after* another
// tab has issued an order. Never write a stale copy back over that order.
export function connectFleetBook(book: OrderBook, storage: Pick<Storage,'getItem'|'setItem'>) {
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

export function openFleetBook() {
  if (opened || typeof window === 'undefined') return fleetBook;
  opened = true;
  try {
    const sync = connectFleetBook(fleetBook, window.localStorage);
    window.addEventListener('storage', (event) => {
      if (event.key === key || event.key === null) sync();
    });
  } catch {
    // Private windows may refuse storage altogether.
  }
  return fleetBook;
}
