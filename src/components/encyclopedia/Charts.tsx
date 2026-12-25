import { For, Show, createMemo, createSignal, useContext } from 'solid-js';
import { universes, type Universe } from '~/data/encyclopedia/page';
import type { SpeciesRecord } from '~/data/exforce/species';
import type { Faction } from '~/data/new-species/text';
import { encyclopedia, type Entry } from '~/engine/encyclopedia';
import { species } from '~/engine/encyclopedia-exforce';
import { isSculpted } from '~/engine/life/bodies';
import { EmblemMark, Silhouette } from './EntryIcon';
import { FleetChart } from './FleetChart';
import { BrowseContext } from './navigation';
import { drawn, outline } from './outlines';
import { ReadingContext, type Reader } from './reading';
import { SpeciesFigure } from './SpeciesFigure';

const tone = (color: number) => '#' + color.toString(16).padStart(6, '0');
// Both charts of peoples are about Expeditionary Force.
const shown = (reading: Reader, book?: number) => reading.open({ book, universe: 'exforce' });
const known = (reading: Reader) => species.filter((s) => shown(reading, s.article.book));

// ---- Who serves whom.

function Branch(props: { of: SpeciesRecord; all: SpeciesRecord[] }) {
  const reading = useContext(ReadingContext),
    browse = useContext(BrowseContext);
  const clients = createMemo(() =>
    props.all.filter((s) => s.patron === props.of.id && shown(reading, s.patronBook)),
  );
  return (
    <li>
      <a href={browse.to('species/' + props.of.id)} style={{ '--tone': tone(props.of.color) }}>
        <EmblemMark emblem={props.of.emblem} size={34} />
        <span>
          <b>{props.of.name}</b>
          <small>{props.of.tier ? `Tier ${props.of.tier}` : 'Beyond every tier'}</small>
        </span>
      </a>
      <Show when={clients().length}>
        <ul>
          <For each={clients()}>{(s) => <Branch of={s} all={props.all} />}</For>
        </ul>
      </Show>
    </li>
  );
}

function Patrons() {
  const reading = useContext(ReadingContext);
  const all = createMemo(() => known(reading));
  // A client whose patron is still covered stands at the top of its own side.
  const roots = (side: SpeciesRecord['coalition']) =>
    all().filter((s) => {
      if (s.coalition !== side) return false;
      const patron = s.patron && all().find((p) => p.id === s.patron);
      return !patron || !shown(reading, s.patronBook);
    });
  const sides = [
    ['rindhalu', 'The Rindhalu and theirs', 'The oldest living species. They would like everyone to keep still.'],
    ['maxolhx', 'The Maxolhx and theirs', 'Nearly as old, and tired of being second.'],
    ['none', 'On nobody’s side', 'Gone, hidden, hunted, or too young to be asked.'],
  ] as const;
  return (
    <div class="en-patrons">
      <For each={sides}>
        {([side, title, text]) => (
          <section data-side={side}>
            <h2>{title}</h2>
            <p>{text}</p>
            <ul>
              <For each={roots(side)}>{(s) => <Branch of={s} all={all().filter((c) => c.coalition === side)} />}</For>
            </ul>
          </section>
        )}
      </For>
    </div>
  );
}

// ---- Shoulder to shoulder.

function Heights() {
  const reading = useContext(ReadingContext),
    browse = useContext(BrowseContext);
  const all = createMemo(() =>
    known(reading)
      .filter((s) => s.height)
      .sort((a, b) => a.height! - b.height!),
  );
  const top = createMemo(() => Math.ceil((Math.max(2, ...all().map((s) => s.height!)) + 0.15) * 2) / 2);
  const lines = createMemo(() => Array.from({ length: top() * 2 + 1 }, (_, i) => i / 2));
  return (
    <div class="en-heights" style={{ '--top': top() }}>
      <div class="en-ruler" aria-hidden="true">
        <For each={lines()}>
          {(m) => (
            <i style={{ bottom: `calc(${m / top()} * var(--tall))` }}>
              <span>{m.toFixed(1)} m</span>
            </i>
          )}
        </For>
      </div>
      <ul>
        <For each={all()} keyed={(s) => s.id}>
          {(s) => {
            const shape = createMemo(() => outline('species/' + s().id));
            return (
              <li>
                <a href={browse.to('species/' + s().id)} style={{ '--tone': tone(s().color) }}>
                  <Show when={shape()} fallback={<i />}>
                    {(form) => (
                      <svg
                        viewBox={`0 0 100 ${form()[0]}`}
                        style={{ height: `calc(${s().height! / top()} * var(--tall))`, 'aspect-ratio': `100 / ${form()[0]}` }}
                        aria-hidden="true"
                      >
                        <path d={form()[1]} fill-rule="evenodd" />
                      </svg>
                    )}
                  </Show>
                  <b>{s().name}</b>
                  <small>
                    {s().height!.toFixed(2).replace(/0$/, '')} m{s().heightTier === 'wiki' ? '' : ' · our estimate'}
                  </small>
                </a>
              </li>
            );
          }}
        </For>
      </ul>
    </div>
  );
}

// ---- Ships to scale.

const spans = [60, 150, 400, 1000, 2000, 4000, 9000, 20000, 60000, 1e6, 4e6];
function Sizes() {
  const reading = useContext(ReadingContext),
    browse = useContext(BrowseContext);
  const [step, setStep] = createSignal(3);
  const [only, choose] = createSignal<Universe>();
  const widest = () => spans[step()];
  const ships = createMemo(() =>
    encyclopedia
      .filter((e): e is Entry & { metres: number } => Boolean(e.metres && drawn(e.category)))
      .filter((e) => reading.open(e) && (!only() || e.universe === only()))
      .sort((a, b) => a.metres - b.metres),
  );
  // What would be a speck at this scale is left out, and so is what will not fit.
  const shown = createMemo(() => ships().filter((e) => e.metres <= widest() * 1.02 && e.metres > widest() / 26));
  return (
    <div class="en-sizes">
      <form onSubmit={(e) => e.preventDefault()}>
        <label>
          <span>
            Full width: <b>{widest().toLocaleString('en-US')} m</b>
          </span>
          <input
            type="range"
            min="0"
            max={spans.length - 1}
            step="1"
            value={step()}
            aria-valuetext={widest() + ' metres'}
            onInput={(e) => setStep(e.currentTarget.valueAsNumber)}
          />
        </label>
        <label>
          Universe
          <select value={only() ?? ''} onChange={(e) => choose((e.currentTarget.value || undefined) as Universe | undefined)}>
            <option value="">All universes</option>
            <For each={(Object.keys(universes) as Universe[]).filter((u) => u !== 'starhood')}>
              {(u) => <option value={u}>{universes[u].name}</option>}
            </For>
          </select>
        </label>
        <p role="status">
          {shown().length} of {ships().length} ships at this scale
        </p>
      </form>
      <ul>
        <For each={shown()} keyed={(e) => e.id}>
          {(e) => (
            <li style={{ width: `max(${(100 * e().metres) / widest()}%, 7.5em)` }}>
              <a href={browse.to(e().id)} style={{ '--tone': e().color }}>
                <span style={{ '--part': e().metres / widest() }}>
                  <Silhouette id={e().id} />
                </span>
                <b>{e().name}</b>
                <small>{e().size}</small>
              </a>
            </li>
          )}
        </For>
      </ul>
    </div>
  );
}

// ---- The fleet of a power.

function Fleet(props: { faction: Faction }) {
  const browse = useContext(BrowseContext);
  const [scaled, setScaled] = createSignal(true);
  return (
    <div class="en-fleet">
      <div class="en-views" aria-label="Fleet chart" role="group">
        <button type="button" aria-pressed={scaled() ? 'true' : 'false'} onClick={() => setScaled(true)}>
          True scale
        </button>
        <button type="button" aria-pressed={scaled() ? 'false' : 'true'} onClick={() => setScaled(false)}>
          By class
        </button>
      </div>
      <FleetChart faction={props.faction} scaled={scaled()} open={(id) => browse.go(id)} />
    </div>
  );
}

// A people that nobody has sculpted yet has a drawing.
const figureOf = ({ source }: Entry) =>
  'figure' in source && !isSculpted('tns-' + source.figure) ? source.figure : undefined;
// A page with no model to turn: a chart, the fleet of a power, a drawing, or words alone.
export const flat = (entry: Entry) =>
  'chart' in entry.source || 'fleet' in entry.source || 'text' in entry.source || Boolean(figureOf(entry));

export function ChartPage(props: { entry: Entry }) {
  const chart = createMemo(() => ('chart' in props.entry.source ? props.entry.source.chart : undefined));
  return (
    <section class="en-chart">
      <header>
        <small>{props.entry.type}</small>
        <h1>{props.entry.name}</h1>
        <p>{props.entry.description}</p>
      </header>
      <Show when={chart() === 'patrons'}>
        <Patrons />
      </Show>
      <Show when={chart() === 'heights'}>
        <Heights />
      </Show>
      <Show when={chart() === 'sizes'}>
        <Sizes />
      </Show>
      <Show when={'fleet' in props.entry.source && props.entry.source.fleet}>
        {(faction) => <Fleet faction={faction()} />}
      </Show>
      <Show when={figureOf(props.entry)}>{(id) => <SpeciesFigure id={id()} />}</Show>
    </section>
  );
}
