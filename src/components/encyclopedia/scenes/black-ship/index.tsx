import { Match, Switch } from 'solid-js';
import type { Picture } from '~/engine/encyclopedia-entry';
import type { Reading } from '~/lib/encyclopedia/universes';
import '../scenes.css';
import { BattleMap } from './BattleMap';
import { Animals, Houses, PlaceChart } from './Charts';
import { Idea } from './Ideas';
import { LineUp } from './LineUp';
import { People } from './People';

/** The drawings of The Black Ship. */
export function BlackShipScene(props: {
  source: Extract<Picture, { scene: unknown }>;
  reading: Reading;
  open: (id: string) => void;
}) {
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
      <Match when={props.source.scene === 'people'}>
        <People id={props.source.topic} />
      </Match>
    </Switch>
  );
}
