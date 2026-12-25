import sizes from '~/data/encyclopedia/line-up.json';

// Pictures of our own models, taken with scripts/pictures.ts. After a change to
// a model, take them again: docs/LIVING-MODELS.md says how.

/** The file name of a page. */
export const fileOf = (id: string) => id.replaceAll('/', '-');
/** Pixels to the meter in the cut-out figures. */
const grain = 200;
/** A people cut out of its room, with the size of the picture in meters. Undefined where there is none. */
export function standing(id: string) {
  const size = (sizes as Record<string, number[]>)[fileOf(id)];
  return size && { src: `/encyclopedia/line-up/${fileOf(id)}.webp`, wide: size[0] / grain, high: size[1] / grain };
}
