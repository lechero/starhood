import type { HullSpec } from '~/engine/new-species/spec';

/** What a list needs to draw a ship from above. */
export type Shape = { path: string; wide: number };
/** Her outline from above, bow to the right, 1,000 units long, with y 0 in the middle. */
export function shapeOf(rows: HullSpec['outline']): Shape {
  const step = 1000 / (rows.length - 1);
  const side = (sign: number) => rows.map(([half], i) => `${(1000 - i * step).toFixed(0)} ${(sign * half).toFixed(0)}`);
  return {
    path: 'M' + [...side(1), ...side(-1).reverse()].join('L') + 'Z',
    wide: 2 * Math.max(...rows.map(([half]) => half)),
  };
}
