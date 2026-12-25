import type { ShipModel } from './model';

// Each hull is a file of its own and loads when its page opens. Nothing here
// may be imported by the page before that.
const files = import.meta.glob<{ model: ShipModel }>('./hulls/*.ts');
export const hullFiles = Object.keys(files).map((path) => path.slice('./hulls/'.length, -'.ts'.length));

export async function loadHull(file: string) {
  const open = files[`./hulls/${file}.ts`];
  if (!open) throw new Error(`There is no hull called ${file}.`);
  return (await open()).model;
}
