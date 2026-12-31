import type { BufferGeometry } from 'three';

// Shapes made ahead of the view they are for, by name.
const shelf = new Map<string, BufferGeometry[]>();

/** Makes a shape before anything needs it. It waits here until a view takes it, once for every `copies`. */
export function stock(name: string, build: () => BufferGeometry, copies = 1) {
  const made = shelf.get(name) ?? [];
  while (made.length < copies) made.push(made[0]?.clone() ?? build());
  shelf.set(name, made);
}

/** The shape from the shelf, or one made now. Whoever takes it disposes of it. */
export const taken = <T extends BufferGeometry | undefined>(name: string, build: () => T) =>
  shelf.get(name)?.pop() ?? build();
