import { Show } from 'solid-js';
import type { Entry } from '~/engine/encyclopedia';
import { settingOf } from '~/lib/encyclopedia/universes';
import { fileOf } from './pictures';

/** The small picture of a page, taken with scripts/pictures.ts. A people is
 * known by its face. A sign, a drawing, a chart or words alone have none. Neither has a
 * universe that waits for its author, because every picture here goes online. */
export const thumb = ({ id, source, universe }: Pick<Entry, 'id' | 'source' | 'universe'>) =>
  settingOf(universe).waiting || 'emblem' in source || 'text' in source || 'chart' in source || 'scene' in source || id.startsWith('about/')
    ? undefined
    : `/encyclopedia/index/${fileOf(id)}.webp`;

/** Its own model, small. It lies over the icon, so an icon shows where a picture is missing. */
export function Thumb(props: { entry: Entry }) {
  return (
    <Show when={thumb(props.entry)}>
      {(src) => <img class="en-thumb" src={src()} alt="" loading="lazy" decoding="async" width="60" height="40" />}
    </Show>
  );
}
