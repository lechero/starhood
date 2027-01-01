import { For, Show, createEffect, createMemo, createSignal } from 'solid-js';
import type { JSX } from '@solidjs/web';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { DeckIcon } from '~/components/ship/deck-icons';
import { Glyph } from '~/components/ui/icons';
import { duration } from '~/lib/astro/format';
import { companion } from '~/lib/flight/maneuvers';
import { transferTimes, type Course } from '~/lib/flight/navigation';
import { pipPortrait } from '~/lib/uncharted/faces';
import { findPaths, hopDrives, hopSays, pipSays, pipsPick, type FlightPath, type Hop, type PathKind } from '~/lib/uncharted/flight-paths';
import type { Game } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { Icon } from './icons';
import './flight-paths.css';

/** One colour for a path, on its card and on the chart. */
const looks: Record<PathKind, { name: string; ink: string; icon: (course: Course) => JSX.Element }> = {
  standard: { name: 'Standard', ink: '#88efff', icon: () => <Glyph name="route" size={17} /> },
  fast: { name: 'Fastest', ink: '#ff9f6b', icon: () => <Glyph name="rocket" size={17} /> },
  cheap: { name: 'Cheapest', ink: '#87f0c4', icon: () => <Icon name="purse" size={17} /> },
  saver: { name: 'Least fuel', ink: '#a9b7ff', icon: () => <DeckIcon name="fuel" size={17} /> },
  window: { name: 'Better day', ink: '#ffdd97', icon: () => <Glyph name="calendar" size={16} /> },
  sling: { name: 'Slingshot', ink: '#e7a8ff', icon: (course) => <i class="sd-planet" data-id={companion(course.origin, course.target)} /> },
};
const short = (seconds: number) => duration(seconds).split(' ').slice(0, 2).join(' ');
const tonnes = (kg: number) => (kg / 1000).toFixed(1) + ' t';

interface Card {
  key: string;
  name: string;
  ink: string;
  icon: JSX.Element;
  seconds?: number;
  fuelKg?: number;
  /** Shares of the trip with the engine on, at the start and at the end. */
  burns?: [number, number];
  on: boolean;
  pick?: boolean;
  late?: boolean;
  press?: () => void;
}
/** One card for each way to fly, and Pip's word on the one under the pointer. */
function Cards(props: { cards: Card[]; hop?: boolean; blocked: boolean; over: (key?: string) => void; told?: string }) {
  const share = (part?: number) => (part === undefined ? '8%' : Math.max(5, 100 * part) + '%');
  const said = (card: Card) => [card.name, ...(card.seconds ? [short(card.seconds), tonnes(card.fuelKg!)] : ['calculating']), ...(card.pick ? ['Pip’s pick'] : [])].join(' · ');
  return (
    <section class="uc-paths" data-hop={props.hop} aria-label="Pip’s flight paths">
      <div role="group" aria-label="Flight paths" onPointerLeave={() => props.over()}>
        <For each={props.cards} keyed={(card) => card.key}>{(card) => (
          <button style={{ '--ink': card().ink }} aria-pressed={card().on ? 'true' : 'false'} aria-label={said(card())}
            data-pending={!card().seconds} data-late={!!card().late} disabled={!card().seconds || props.blocked}
            onPointerEnter={() => props.over(card().key)} onFocus={() => props.over(card().key)} onBlur={() => props.over()}
            onClick={() => { if (!card().on) card().press?.(); }}>
            <span>{card().icon}</span>
            <strong>{card().name}</strong>
            <i aria-hidden="true" style={{ '--out': share(card().burns?.[0]), '--in': share(card().burns?.[1]) }} />
            <b>{card().seconds ? short(card().seconds!) : '···'}</b>
            <small>{card().seconds ? tonnes(card().fuelKg!) : ''}</small>
            <Show when={card().pick}><img src={pipPortrait} alt="" width="20" height="20" /></Show>
          </button>
        )}</For>
      </div>
      <Show when={props.told}><p aria-live="polite"><strong>Pip</strong> {props.told}</p></Show>
    </section>
  );
}

/** The ways Pip finds to fly the trip, each flown by the planner. A press puts one on the chart as the plot. */
export function FlightPaths(props: { deck: DeckFrame; course: Course; due?: number; waits: boolean; blocked: boolean }) {
  const game = () => props.deck.played() as Game;
  const nav = () => props.deck.session().nav;
  const [found, setFound] = createSignal<{ key: string; paths: FlightPath[] }>({ key: '', paths: [] });
  // What is found holds for her place, her load and her fuel, whichever of the paths is on the chart.
  const question = createMemo(() => {
    const c = props.course;
    return JSON.stringify([c.origin, c.target, c.slot, c.samples[0].elapsed, c.startFuel, c.mass, c.approach, props.due, props.waits]);
  });
  const latest = { course: undefined as Course | undefined };
  createEffect(() => props.course, (course) => { latest.course = course; });
  createEffect(
    () => ({ key: question(), game: game(), due: props.due, waits: props.waits, epoch: props.deck.session().ship.epoch }),
    ({ key, ...rest }) => {
      const course = latest.course!;
      return findPaths({ ...rest, course }, (change, done) => nav().fly(course, change, done), (paths) => { setFound({ key, paths }); });
    },
  );
  const paths = createMemo(() => (found().key === question() ? found().paths : []));
  const status = () => props.deck.status();
  const pick = createMemo(() => (paths().length && paths().every((path) => path.course) ? pipsPick(paths()) : undefined));
  const plotted = (path: FlightPath) =>
    path.course === props.course ||
    (path.kind === 'standard' && !props.course.plan && !props.course.schedule && props.course.drive === 1 && !status().manualBurns);
  const [over, setOver] = createSignal<string>();
  const told = createMemo(() => {
    const all = paths();
    const at = (kind?: string) => all.find((path) => path.kind === kind);
    const say = (path: FlightPath) => pipSays(path, all);
    const under = at(over());
    if (under) return say(under);
    const on = all.find(plotted);
    const { easedFrom } = status();
    if (on) return (easedFrom ? 'At ' + easedFrom + ' G our tank runs dry, so I eased her to ' + props.course.drive + ' G. ' : '') + (easedFrom && !on.course ? '' : say(on));
    const own = 'Your own plan is on the chart, Captain. ';
    const best = at(pick());
    return own + (best ? 'I’d fly ' + looks[best.kind].name + '. ' + say(best) : 'I’m flying the others in my head.');
  });
  createEffect(
    () => paths().flatMap((path) => path.course && !plotted(path)
      ? [{ course: path.course, name: looks[path.kind].name, color: looks[path.kind].ink, lit: path.kind === over() }] : []),
    (side) => {
      props.deck.showPaths(side);
      return () => props.deck.showPaths([]);
    },
  );
  const burns = (course: Course): [number, number] => {
    const { burn, coast, brake } = transferTimes(course);
    return [burn / (burn + coast + brake), brake / (burn + coast + brake)];
  };
  const cards = createMemo(() => paths().map((path): Card => ({
    key: path.kind, name: looks[path.kind].name, ink: looks[path.kind].ink, icon: looks[path.kind].icon(props.course),
    // From now until she docks, like the figure over the plan.
    seconds: path.quote && path.quote.wait + path.quote.seconds, fuelKg: path.quote?.fuelUsed, burns: path.course && burns(path.course),
    on: plotted(path), pick: path.kind === pick(), late: !!path.quote && (path.quote.late || !!path.quote.blocked),
    press: () => { if (path.course) nav().adopt(path.course); },
  })));
  return <Cards cards={cards()} blocked={props.blocked} over={setOver} told={told()} />;
}

const hops = [
  { name: 'Gentle', ink: '#a9b7ff', icon: () => <Glyph name="route" size={17} /> },
  { name: 'Brisk', ink: '#88efff', icon: () => <Glyph name="rocket" size={17} /> },
  { name: 'Fastest', ink: '#ff9f6b', icon: () => <Glyph name="flame" size={17} /> },
];
/** The same for a hop round one world, where the thrust is all there is to choose. */
export function HopPaths(props: { deck: DeckFrame; course: Course }) {
  const to = () => props.course.passage?.to;
  const facts = createMemo(() => JSON.stringify([to(), props.course.samples[0].elapsed, props.course.startFuel, props.course.mass]));
  const rated = createMemo(() => sheet(props.deck.played() as Game).drives, { equals: (a, b) => a.join() === b.join() });
  const found = createMemo(() => {
    facts();
    const stop = to();
    if (!stop) return [];
    return hopDrives(rated()).flatMap((drive): Hop[] => {
      const quote = props.deck.session().quotePassage(stop, drive);
      return quote.ok ? [{ drive, seconds: quote.seconds, fuelKg: quote.fuel }] : [];
    });
  });
  const [over, setOver] = createSignal<string>();
  const look = (i: number) => (i === found().length - 1 ? hops[2] : hops[i && 1]);
  const cards = createMemo(() => found().map((hop, i): Card => ({
    key: String(hop.drive), name: look(i).name, ink: look(i).ink, icon: look(i).icon(), seconds: hop.seconds, fuelKg: hop.fuelKg,
    burns: [0.3, 0.3], on: hop.drive === props.course.drive, press: () => props.deck.redrive(hop.drive),
  })));
  const told = () => {
    const hop = found().find(({ drive }) => String(drive) === over()) ?? found().find(({ drive }) => drive === props.course.drive);
    return hop && hopSays(hop, found());
  };
  return <Show when={found().length > 1}><Cards hop cards={cards()} blocked={false} over={setOver} told={told()} /></Show>;
}
