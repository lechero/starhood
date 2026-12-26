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
  'M1 25.5L3.2 24.2L2.9 23.4L3.2 21.9L1.8 20.2L2.9 18.7L4.2 17.8L5.9 19.3L7.5 18.5L7.5 18.9L11 19.9L11 19.3L10.2 18.9L20.7 8.5L21 7.5L21.9 7.4L21.7 6.6L22.5 5.9L22.4 5.2L23.2 4.4L23.8 4.5L26.5 2.5L28.7 1.4L29.8 1L30.7 1.4L31 2.3L30.5 3.5L27.8 8L25.4 10.3L24.6 10.1L24.5 11L23.5 11.3L13.2 21.8L12.7 22L13.1 24.5L13.4 24.6L12.7 26.1L14.2 27.8L13.2 29.2L11.8 30.2L10.1 28.8L8.6 29.1L7.8 28.8L6.5 31L4.4 28.9L6.5 27.7L6.6 27.2L4.8 25.4L4.4 25.4L3.1 27.6Z';

/** Where a point of her hull falls on the mark: her own units, +X bow and +Y port. */
export function onMark(x: number, y: number): [number, number] {
  const [across, down] = markTurn(x, y);
  return [across * markScale + markOffset[0], down * markScale + markOffset[1]];
}
