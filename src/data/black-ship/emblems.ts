import type { Emblem } from '../encyclopedia/emblem';
import type { SideId } from './text';

// The story describes hardly any emblem, so these are ours. One color, one line
// weight, and clear at 24 pixels.
export const emblems: Record<SideId, Emblem> = {
  // A bird of prey over a wreath. This one is in the source, and the drawing is ours.
  'tbs-astor': [['M32 26.67 8 13.33c0 10.67 8 18.67 18.67 21.33l5.33 8 5.33 -8c10.67 -2.67 18.67 -10.67 18.67 -21.33l-24 13.33ZM32 10.67v16M14.67 41.33c2.67 8 9.33 13.33 17.33 14.13 8 -0.8 14.67 -6.13 17.33 -14.13M20.27 48.53l-6.4 1.07M43.73 48.53l6.4 1.07', 'line']],
  // A crown that somebody has turned over.
  'tbs-draymor': [['M10.67 18.67h42.67l-4.27 24 -9.6 -10.67L32 48l-7.47 -16 -9.6 10.67L10.67 18.67ZM10.67 10.67h42.67', 'line']],
  // A plain shield with a bolted seam.
  'tbs-cayston': [['M13.33 10.67h37.33v21.33c0 10.67 -8 18.67 -18.67 24 -10.67 -5.33 -18.67 -13.33 -18.67 -24V10.67ZM32 10.67v45.33M21.33 21.33h0.27M42.67 21.33h0.27M21.33 33.33h0.27M42.67 33.33h0.27', 'line']],
  // A ship seen from the front, and nothing round her.
  'tbs-black-ships': [['M32 8 26.13 32 8 45.33l18.67 -4.27L32 56l5.33 -14.93 18.67 4.27 -18.13 -13.33L32 8Z', 'line']],
  // A house with many windows.
  'tbs-principality': [['M10.67 56V24l21.33 -16 21.33 16v32H10.67ZM22.67 56v-16h18.67v16M22.67 28.8h0.27M32 28.8h0.27M41.33 28.8h0.27', 'line']],
  // Things that do not match, joined all the same.
  'tbs-wood-shaft': [['M21.33 21.33h21.33v21.33H21.33zM32 21.33V6.67M42.67 26.67h14.67V16M21.33 37.33H6.67v10.67M36 42.67v14.67h10.67M25.33 21.33 16 12', 'line']],
  // A seed with a claw at both ends.
  'tbs-drazzan': [['M32 8c13.33 10.67 13.33 37.33 0 48 -13.33 -10.67 -13.33 -37.33 0 -48ZM32 18.67v26.67M46.67 14.67c10.67 8 10.67 26.67 0 34.67M17.33 14.67c-10.67 8 -10.67 26.67 0 34.67', 'line']],
  // Six feathers.
  'tbs-ykanti': [['M32 56C26.67 40 26.67 21.33 32 8c5.33 13.33 5.33 32 0 48ZM32 56C20 45.33 13.33 32 13.33 17.33 24 24 30.67 40 32 56ZM32 56c12 -10.67 18.67 -24 18.67 -38.67C40 24 33.33 40 32 56ZM32 56c-12 -2.13 -20 -8.8 -25.33 -20M32 56c12 -2.13 20 -8.8 25.33 -20', 'line']],
  // A patched plate with a grin.
  'tbs-pirates': [['M13.33 13.33h37.33v24l-8 16H21.33l-8 -16V13.33ZM24 25.33v0.53M40 25.33v0.53M22.67 37.33h18.67M28 37.33v6.67M36 37.33v6.67M8 8l8 8M56 8l-8 8', 'line']],
  // Far lights.
  'tbs-others': [['M16 16h0.27M48 13.33h0.27M32 26.67h0.27M13.33 40h0.27M50.67 37.33h0.27M29.33 50.67h0.27M16 16l16 10.67 16 -13.33M32 26.67l18.67 10.67M32 26.67l-18.67 13.33 16 10.67', 'line']],
};
