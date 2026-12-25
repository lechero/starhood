import sizes from '~/data/new-species/line-up.json';

// Pictures of our own models, taken with scripts/pictures.ts. After a change to
// a model, take them again: docs/LIVING-MODELS.md says how.

/** Pixels to the meter in the cut-out figures. */
const grain = 200;
/** A sculpted people cut out of its room, with its size in meters. Undefined where there is no picture. */
export function standing(id: string) {
  const size = (sizes as Record<string, number[]>)['tns-' + id];
  return size && { src: `/encyclopedia/line-up/tns-${id}.webp`, wide: size[0] / grain, high: size[1] / grain };
}
