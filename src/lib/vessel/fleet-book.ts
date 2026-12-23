import { OrderBook } from './orders';

const key = 'starhood:vessel-orders';
// This browser's fleet orders, shared by every view of the flight. /ship and
// /admiral draw a ship that /vessel sent somewhere on the same transfer.
export const fleetBook = new OrderBook();
let opened = false;

// Storage can be missing, full or blocked. Orders then last for the visit.
export function openFleetBook() {
  if (opened || typeof window === 'undefined') return fleetBook;
  opened = true;
  try {
    fleetBook.restore(window.localStorage.getItem(key));
    fleetBook.source = () => {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    };
    fleetBook.subscribe((persist) => {
      if (!persist) return;
      try {
        window.localStorage.setItem(key, fleetBook.save());
      } catch {
        // Keep flying on the orders in memory.
      }
    });
    // Another tab gave an order. Fly the same fleet here.
    window.addEventListener('storage', (event) => {
      if (event.key === key && event.newValue !== fleetBook.save()) fleetBook.restore(event.newValue, true);
    });
  } catch {
    // Private windows may refuse storage altogether.
  }
  return fleetBook;
}
