// Windfall's small mark for the top bar and the save card: 32 × 32 and one
// colour. It is her plan from above with the racks empty, bow to the upper
// right: the wedge cabin, the long spine and the wide stern quarter. The path
// is traced from the Magpie's model by scripts/uncharted-mark.ts, and the test
// beside this file holds the two together. Draw it in a `viewBox="0 0 32 32"`
// with `fill="currentColor"`.
export const markBox = 32;
/** Clear pixels left on every side. */
export const markRim = 1;
/** The plan turned an eighth of a turn: +X, her bow, goes up and to the right. */
export const markTurn = (x: number, y: number): [number, number] => [(x - y) / Math.SQRT2, -(x + y) / Math.SQRT2];

export const markScale = 0.15961778373536445;
export const markOffset: [number, number] = [17.07223473722427, 14.927765262775727];
export const windfallMark =
  'M1 25.5L3 24.4L3.2 21.9L1.8 20.1L4.1 17.8L5.9 19.3L7.4 18.8L9.7 19.4L20.7 8.3L20.8 7.7L21.9 7.2L21.6 6.6L22.5 5.9L22.4 5.2L23.2 4.4L23.8 4.5L26.5 2.5L29.7 1L30.2 1L31 1.8L29.9 4.8L27.6 8.2L25.5 10.3L24.8 10.1L24.5 11L23.7 11.3L12.6 22.3L13.2 24.6L12.7 26.1L14.2 27.9L11.9 30.2L10.1 28.8L7.6 29L6.5 31L4.4 28.9L6.3 27.8L6.4 27L5 25.6L4.2 25.7L3.1 27.6Z';

/** Where a point of her hull falls on the mark: her own units, +X bow and +Y port. */
export function onMark(x: number, y: number): [number, number] {
  const [across, down] = markTurn(x, y);
  return [across * markScale + markOffset[0], down * markScale + markOffset[1]];
}
