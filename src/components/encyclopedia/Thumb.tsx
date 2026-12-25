import { Show } from 'solid-js';
import type { Entry } from '~/engine/encyclopedia';
import { isSculpted } from '~/engine/life/bodies';
import { settingOf } from '~/lib/encyclopedia/page';

/** The small picture of a page. Pages with a drawing or with words alone have none.
 * A universe that waits for its author has none yet, because every picture here goes online. */
export const thumb = ({ id, source, universe }: Entry) =>
  settingOf(universe).waiting ||
  'text' in source ||
  'fleet' in source ||
  'scene' in source ||
  ('figure' in source && !isSculpted('tns-' + source.figure))
    ? undefined
    : `/encyclopedia/index/${id.replaceAll('/', '-')}.webp`;

/** Its own model, small. It lies over the icon, so an icon shows where a picture is missing. */
export function Thumb(props: { entry: Entry }) {
  return (
    <Show when={thumb(props.entry)}>
      {(src) => <img class="ec-thumb" src={src()} alt="" loading="lazy" decoding="async" width="60" height="40" />}
    </Show>
  );
}
