/** Whether this visitor gets the film: not without WebGL 2, and not if they asked for less motion. */
export const mayFilm = () =>
  'WebGL2RenderingContext' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The page cannot be scrolled yet: the film is still on its way. */
export const LOCKED = 'vm-locked';
/** Only the first screen is laid out, so that it is there sooner. */
export const FIRST = 'vm-first';
/** The dock has the line to itself: small pictures that are not in view yet wait for it. */
export const ALONE = 'vm-alone';
/** How long the page holds the scrollbar back at most, in ms. On a slower line the film comes in behind the words. */
export const PATIENCE = 15_000;

/**
 * The same question for a script that runs while the page is still coming in.
 * The page is three times as long with the film, and a reload or a link to a
 * chapter must land in the right place. It also holds the scrollbar back, and
 * lets go of it even if nothing else of the page ever arrives. Somebody who
 * comes back to a place further down gets the whole page at once.
 * (No ampersands: the server escapes them.)
 */
export const EARLY = `(function(h){if('WebGL2RenderingContext' in window)if(!matchMedia('(prefers-reduced-motion: reduce)').matches){document.currentScript.parentElement.classList.add('vm-filming');h.add('${LOCKED}','${ALONE}');if(!location.hash)if((performance.getEntriesByType('navigation')[0]||{}).type=='navigate')h.add('${FIRST}');setTimeout(function(){h.remove('${LOCKED}','${FIRST}','${ALONE}')},${PATIENCE})}})(document.documentElement.classList)`;
