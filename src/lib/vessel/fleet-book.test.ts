import { expect, it } from 'vitest';
import { connectFleetBook } from './fleet-book';
import { OrderBook } from './orders';

it('does not erase a newer dispatch before the storage event reaches a stale bridge', () => {
  let raw: string | null = null;
  const storage = { getItem: () => raw, setItem: (_key: string, value: string) => { raw = value; } };
  const a = new OrderBook(), b = new OrderBook();
  connectFleetBook(a, storage);
  const sync = connectFleetBook(b, storage);
  const patrol = { hull:'defender', world:'jupiter', name:'Raid', target:'raid', issued:0, arrive:90, burn:4 };
  a.dispatch({...patrol}, 2461000);
  const written = raw;
  b.dispatch({...patrol, hull:'intrepid'}, 2461000);
  expect(raw).toBe(written);
  expect(b.intercepts(0)).toEqual(a.intercepts(0));
  b.dispatch({...patrol, hull:'intrepid'}, 2461000);
  expect(b.intercepts(0)).toHaveLength(2);
  sync();
  expect(b.intercepts(0)).toHaveLength(2);
});
