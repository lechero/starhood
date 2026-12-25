import type { Figure } from './figure';

// The sculpted figures of the species, one file each. The worker that carves
// them reads this list, and so does the test.
const files = import.meta.glob<{ figure: Figure }>('./figures/*.ts');
export const figureFiles = Object.keys(files).map((path) => path.slice('./figures/'.length, -'.ts'.length));

export async function loadFigure(id: string) {
  const open = files[`./figures/${id}.ts`];
  if (!open) throw new Error(`There is no figure of ${id}.`);
  return (await open()).figure;
}
