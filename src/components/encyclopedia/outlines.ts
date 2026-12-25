import { createSignal } from 'solid-js';
import type { Category } from '~/engine/encyclopedia';

// The outlines of ships and species weigh as much as all the words together, so
// they are fetched once the words are up. Until then their places stay empty.
type Outline = [height: number, path: string];
const [outlines, setOutlines] = createSignal<Record<string, Outline>>({});
let asked = false;

export function fetchOutlines() {
  if (asked) return;
  asked = true;
  import('~/data/encyclopedia/silhouettes')
    .then((file) => setOutlines(() => file.silhouettes as Record<string, Outline>))
    .catch(() => {
      // The page reads well without them. The next visit asks again.
      asked = false;
    });
}

export const outline = (id: string): Outline | undefined => outlines()[id];
// Everything in these groups has an outline. A test sees to it.
export const drawn = (category: Category) => category === 'Ships' || category === 'Small craft' || category === 'Ordnance';
