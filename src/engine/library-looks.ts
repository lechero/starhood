import type { Offer } from './exhibit';
import type { LibraryHull } from './library-hulls';

// The other looks of a ship one can look up, as the row of buttons on her page
// names them, and what each of them means to her stage.
const own = { id: 'own', label: 'As built' };
export const looksOf = ({ hurt }: LibraryHull): Offer['looks'] =>
  hurt ? [own, { id: 'hurt', label: hurt.label }] : [];
export const chosen = (look: string) => ({ hurt: look === 'hurt' });
