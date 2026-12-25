import type { Offer } from './exhibit';
import type { LibraryHull } from './library-hulls';

// The other looks of a ship one can look up, as the row of buttons on her page
// names them, and what each of them means to her stage.
const own = { id: 'own', label: 'As built' };
export function looksOf({ hurt, looks = [], company = [] }: LibraryHull): Offer['looks'] {
  const others: Offer['looks'] = [
    ...(hurt ? [{ id: 'hurt', label: hurt.label }] : []),
    ...looks.map(({ label, text, pose }, i) => ({ id: 'look-' + (i + 1), label, text, posed: !!pose })),
    ...company.map(({ label }, i) => ({ id: 'company-' + (i + 1), label, posed: true })),
  ];
  return others.length ? [own, ...others] : [];
}
/** Which of a kind is chosen, counted from 1. 0 is none. */
const nth = (kind: string, look: string) => (look.startsWith(kind + '-') ? Number(look.slice(kind.length + 1)) : 0);
export const chosen = (look: string) => ({
  hurt: look === 'hurt',
  look: nth('look', look),
  company: nth('company', look),
});
