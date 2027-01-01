import { Show } from 'solid-js';
import type { JSX } from '@solidjs/web';
import { Glyph } from '~/components/ui/icons';
import { placeName, towns } from '~/lib/uncharted/towns';
import type { PlaceId, TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';

const places: Record<PlaceId, () => JSX.Element> = {
  harbour: () => <Icon name="harbour" />,
  exchange: () => <Icon name="exchange" />,
  yard: () => <Icon name="yard" />,
  bar: () => <Icon name="bar" />,
  jobs: () => <Icon name="jobs" />,
  claims: () => <Icon name="deed" />,
};
const compass = () => <Glyph name="compass" size={18} />;
const route = () => <Glyph name="route" size={18} />;
const moves: Record<string, () => JSX.Element> = {
  'Skip ahead': () => <Icon name="clock" />,
  'Turn her round': () => <Glyph name="clockwise" size={18} />,
  'Earn credits': () => <Icon name="purse" />,
  'Local runs': () => <Icon name="wren" />,
  Shuttles: () => <Icon name="wren" />,
  'Rush call': () => <Icon name="wren" />,
  'Back aboard': () => <Glyph name="ship" size={18} />,
  'Go ashore': () => <Icon name="street" />,
  Jobs: places.jobs,
  Nearby: () => <Glyph name="radar" size={18} />,
  Answer: () => <Glyph name="signal" size={18} />,
  Convoy: () => <Icon name="convoy" />,
  Ship: () => <Icon name="hull" />,
  Services: () => <Icon name="fuel" />,
  Belt: () => <Icon name="claim" />,
  Navigation: compass,
  Course: route,
  'Return to port': route,
  'Review course': route,
  Hint: () => <Glyph name="info" size={18} />,
  Where: compass,
};

/** The picture of a step, by what its key says. The same step has the same picture aboard and ashore. */
export function stepIcon(label: string, town?: TownId) {
  if (moves[label]) return moves[label];
  if (label.startsWith('Plot ')) return route;
  if (label.startsWith('Watch ')) return () => <Glyph name="camera" size={18} />;
  const place = (Object.keys(places) as PlaceId[]).find((id) => (town ? placeName(towns[town], id) === label : false));
  if (place) return places[place];
  if (label === 'Job board') return places.jobs;
  if (label === 'Harbour office') return places.harbour;
  if (label.endsWith(' office')) return places.claims;
  if (/^(Survey|Call) /.test(label)) return () => <Glyph name="radar" size={18} />;
  if (label.startsWith('Prospect')) return () => <Icon name="lander" />;
  // What is left is work on a rock: a core, a dig, a rig, a room.
  return () => <Icon name="bench" />;
}

/** The next thing to do, as one key: its picture, its name, and the way on. */
export function StepKey(props: {
  label: string;
  town?: TownId;
  title?: string;
  /** Only a look at something. */
  idle?: boolean;
  /** It is done right here, on the counter in view. */
  here?: boolean;
  skip?: boolean;
  /** Enter presses it as well. */
  enter?: boolean;
  onClick: () => void;
}) {
  return (
    <button class="uc-pip-action" title={props.title} data-idle={!!props.idle} data-here={!!props.here} data-skip={!!props.skip} aria-keyshortcuts={props.enter ? 'Enter' : undefined} onClick={() => props.onClick()}>
      <i aria-hidden="true">{stepIcon(props.label, props.town)()}</i>
      <span>{props.label}</span>
      <Show when={props.enter}><kbd aria-hidden="true">↵</kbd></Show>
      <Glyph name={props.skip ? 'faster' : 'right'} size={17} />
    </button>
  );
}
