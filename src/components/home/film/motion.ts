/** Whether this visitor gets the film: not without WebGL 2, and not if they asked for less motion. */
export const mayFilm = () =>
  'WebGL2RenderingContext' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * The same question for a script that runs while the page is still coming in.
 * The page is three times as long with the film, and a reload or a link to a
 * chapter must land in the right place. (No ampersands: the server escapes them.)
 */
export const EARLY =
  "if('WebGL2RenderingContext' in window)if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.currentScript.parentElement.classList.add('vm-filming')";
