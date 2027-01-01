/** Where her two drive bells end, and places on her that a label can point at. */
export const BELLS = [
  [-1.5, 0.1, 11.9],
  [1.5, 0.1, 11.9],
] as const;
export const POINTS = {
  pods: [-2.2, 0.7, -0.6],
  drives: [-1.6, 1.2, 9.6],
  cradles: [0, -1, 7.6],
  bridge: [-1.3, 0.9, -7.4],
} as const;
