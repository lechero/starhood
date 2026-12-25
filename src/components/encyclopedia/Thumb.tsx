import { Show } from 'solid-js';
import type { Entry } from '~/engine/encyclopedia';

/** The small picture of a page, taken with scripts/pictures.ts. A page with an
 * emblem, a drawing or words alone has none. */
export const thumb = ({ id, source, emblem }: Pick<Entry, 'id' | 'source' | 'emblem'>) =>
  emblem || 'text' in source || 'fleet' in source || 'chart' in source || id.startsWith('about/')
    ? undefined
    : `/encyclopedia/index/${id.replaceAll('/', '-')}.webp`;

/** Its own model, small. It lies over the icon, so an icon shows where a picture is missing. */
export function Thumb(props: { entry: Entry }) {
  return (
    <Show when={thumb(props.entry)}>
      {(src) => <img class="en-thumb" src={src()} alt="" loading="lazy" decoding="async" width="60" height="40" />}
    </Show>
  );
}
