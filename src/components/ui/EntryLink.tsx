import type { JSX } from '@solidjs/web';
import { entryLink } from '~/engine/encyclopedia-links';
import { Glyph } from './icons';

// A quiet way from any screen of the game to a page of the encyclopedia. It
// opens beside the game, so the flight goes on. With `at`, the page opens on
// that name: a ship on the page of her class. Without children it is an icon.
export function EntryLink(props: { id: string; at?: string; about: string; class?: string; children?: JSX.Element }) {
  return (
    <a
      class={['entry-link', props.class]}
      href={entryLink(props.id, props.at)}
      target="_blank"
      rel="noopener"
      title={`Read about ${props.about} in the encyclopedia`}
      aria-label={props.children ? undefined : `Read about ${props.about} in the encyclopedia`}
    >
      {props.children ?? <Glyph name="book" size={15} />}
    </a>
  );
}
