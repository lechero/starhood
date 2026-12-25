import { Match, Switch, useContext } from 'solid-js';
import type { Picture } from '~/engine/encyclopedia-entry';
import { BrowseContext } from './navigation';
import { ReadingContext } from './reading';
import { BattleMap } from './scenes/BattleMap';
import { Animals, Houses, PlaceChart } from './scenes/Charts';
import { Idea } from './scenes/Ideas';
import { LineUp } from './scenes/LineUp';
import { People } from './scenes/People';
import './scenes/scenes.css';

/** The drawing of a page that explains something. */
export default function Scene(props: { source: Extract<Picture, { scene: unknown }> }) {
  const reading = useContext(ReadingContext),
    browse = useContext(BrowseContext);
  return (
    <Switch>
      <Match when={props.source.scene === 'technology'}>
        <Idea id={props.source.topic} open={browse.go} />
      </Match>
      <Match when={props.source.scene === 'battle'}>
        <BattleMap id={props.source.topic} forces open={browse.go} />
      </Match>
      <Match when={props.source.scene === 'place'}>
        <PlaceChart id={props.source.topic} open={browse.go} />
      </Match>
      <Match when={props.source.scene === 'line-up'}>
        <LineUp reading={reading.read()} open={browse.go} />
      </Match>
      <Match when={props.source.scene === 'houses'}>
        <Houses reading={reading.read()} open={browse.go} />
      </Match>
      <Match when={props.source.scene === 'animals'}>
        <Animals />
      </Match>
      <Match when={props.source.scene === 'people'}>
        <People id={props.source.topic} />
      </Match>
    </Switch>
  );
}
