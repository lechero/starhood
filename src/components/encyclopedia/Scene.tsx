import { Match, Switch } from 'solid-js';
import type { Source } from '~/engine/encyclopedia';
import type { Reading } from '~/lib/encyclopedia/page';
import { BattleMap } from './scenes/BattleMap';
import { Animals, Houses, PlaceChart } from './scenes/Charts';
import { Idea } from './scenes/Ideas';
import { LineUp } from './scenes/LineUp';

export type SceneSource = Extract<Source, { scene: string }>;

/** The drawing of a page that explains something. */
export default function Scene(props: { source: SceneSource; reading: Reading; open: (id: string) => void }) {
  return (
    <Switch>
      <Match when={props.source.scene === 'technology'}>
        <Idea id={props.source.topic} open={props.open} />
      </Match>
      <Match when={props.source.scene === 'battle'}>
        <BattleMap id={props.source.topic} forces open={props.open} />
      </Match>
      <Match when={props.source.scene === 'place'}>
        <PlaceChart id={props.source.topic} open={props.open} />
      </Match>
      <Match when={props.source.scene === 'line-up'}>
        <LineUp reading={props.reading} open={props.open} />
      </Match>
      <Match when={props.source.scene === 'houses'}>
        <Houses reading={props.reading} open={props.open} />
      </Match>
      <Match when={props.source.scene === 'animals'}>
        <Animals />
      </Match>
    </Switch>
  );
}
