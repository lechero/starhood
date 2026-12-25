import { useContext } from 'solid-js';
import type { Picture } from '~/engine/encyclopedia-entry';
import { BrowseContext } from './navigation';
import { ReadingContext } from './reading';
import { BlackShipScene } from './scenes/black-ship';

/** The drawing of a page that explains something. So far only The Black Ship has any. */
export default function Scene(props: { source: Extract<Picture, { scene: unknown }> }) {
  const reading = useContext(ReadingContext),
    browse = useContext(BrowseContext);
  return <BlackShipScene source={props.source} reading={reading.read()} open={browse.go} />;
}
