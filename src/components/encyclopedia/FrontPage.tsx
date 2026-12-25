import { For, Show, createMemo, useContext } from 'solid-js';
import { Glyph } from '~/components/ui/icons';
import { serials, universeIds, universes } from '~/lib/encyclopedia/page';
import { categories, encyclopedia, entryOf, showcase, type Category } from '~/engine/encyclopedia';
import { EntryIcon, Silhouette, glyphs } from './EntryIcon';
import { BrowseContext } from './navigation';
import { ReadingChoice, ReadingContext } from './reading';

const about: Record<Category, string> = {
  Ships: 'From a courier with one captain to a battle platform.',
  'Small craft': 'Fighters, dropships and working boats.',
  Ordnance: 'What Aurora throws.',
  Parts: 'Guns, shields and drives, and which ship has them.',
  Stations: 'Every yard, depot and habitat in orbit.',
  Outposts: 'Places with their feet on the ground.',
  Ports: 'Where ships dock, trade and find work.',
  Worlds: 'The Sun, the planets and their moons.',
  Organisations: 'Companies, governments, navies, clans and crews.',
  Species: 'Who is out there, and who they answer to.',
  Overviews: 'Charts, and the books behind the pages.',
};

export function FrontPage() {
  const reading = useContext(ReadingContext),
    browse = useContext(BrowseContext);
  const known = createMemo(() => encyclopedia.filter((e) => reading.open(e)));
  const covered = () => encyclopedia.length - known().length;
  const picks = createMemo(() =>
    showcase.flatMap((id) => {
      const e = entryOf(id);
      return e && reading.open(e) ? [e] : [];
    }),
  );
  return (
    <section class="en-front">
      <header>
        <h1>Everything that flies, trades, fights or schemes</h1>
        <p>
          {known().length} pages from four universes: Starhood’s own Sol, Ryk Brown’s Frontiers Saga, Craig Alanson’s
          Expeditionary Force and The New Species by u/itsdirector. Turn the ships round, stand them side by side, and
          follow the links to whoever built them.
        </p>
      </header>
      <nav class="en-tiles" aria-label="Kinds of page">
        <For each={categories}>
          {(c) => (
            <button type="button" onClick={() => browse.set({ kind: c })}>
              <Glyph name={glyphs[c]} size={22} />
              <b>
                {c}
                <em>{known().filter((e) => e.category === c).length}</em>
              </b>
              <span>{about[c]}</span>
            </button>
          )}
        </For>
      </nav>
      <h2>Worth a look</h2>
      <div class="en-picks">
        <For each={picks()} keyed={(e) => e.id}>
          {(e) => (
            <a href={browse.to(e().id)} style={{ '--tone': e().color }}>
              <Show
                when={e().emblem || 'species' in e().source || 'figure' in e().source}
                fallback={<Silhouette id={e().id} />}
              >
                <EntryIcon entry={e()} />
              </Show>
              <span>
                <b>{e().name}</b>
                <small>{e().type}</small>
                {e().description}
              </span>
            </a>
          )}
        </For>
      </div>
      <h2>Seen all at once</h2>
      <div class="en-charts">
        <For each={['chart/sizes', 'chart/heights', 'chart/patrons']}>
          {(id) => {
            const e = entryOf(id)!;
            return (
              <a href={browse.to(id)} style={{ '--tone': e.color }}>
                <Glyph name="trends" size={20} />
                <span>
                  <b>{e.name}</b>
                  {e.description}
                </span>
              </a>
            );
          }}
        </For>
      </div>
      <h2>Four universes, kept apart</h2>
      <div class="en-universes">
        <For each={universeIds}>
          {(u) => (
            <a href={browse.to(universes[u].page)} style={{ '--tone': '#' + universes[u].color.toString(16).padStart(6, '0') }}>
              <b>{universes[u].name}</b>
              <em>{known().filter((e) => e.universe === u).length} pages</em>
            </a>
          )}
        </For>
      </div>
      <section class="en-spoilers">
        <h2>How far have you read?</h2>
        <p>
          Two of the series have surprises worth keeping.{' '}
          {covered()
            ? `${covered()} pages and many lines are covered until you get there.`
            : 'Nothing is covered at the moment.'}
        </p>
        <div>
          <For each={serials}>
            {(u) => (
              <label>
                {universes[u].name}
                <ReadingChoice universe={u} />
              </label>
            )}
          </For>
        </div>
      </section>
    </section>
  );
}
