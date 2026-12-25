import { Title } from '@solidjs/meta';
import { useLocation, useNavigate } from '@solidjs/router';
import { Match, Show, Switch, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { Article, CoveredPage, MissingPage } from '~/components/encyclopedia/Article';
import { Catalog } from '~/components/encyclopedia/Catalog';
import { ChartPage, flat } from '~/components/encyclopedia/Charts';
import { FrontPage } from '~/components/encyclopedia/FrontPage';
import { Stage } from '~/components/encyclopedia/Stage';
import { BrowseContext, addressOf, placeOf, type Browse } from '~/components/encyclopedia/navigation';
import { fetchOutlines } from '~/components/encyclopedia/outlines';
import { ReadingChoice, ReadingContext, createReading } from '~/components/encyclopedia/reading';
import { Glyph } from '~/components/ui/icons';
import { entryOf } from '~/engine/encyclopedia';
import { settingOf } from '~/lib/encyclopedia/page';
import '~/components/encyclopedia/encyclopedia.css';

export default function Encyclopedia() {
  const location = useLocation(),
    navigate = useNavigate();
  const reading = createReading();
  const place = createMemo(() => placeOf(location.search));
  const browse: Browse = {
    place,
    to: (object, at) => addressOf({ ...place(), object, at }),
    go: (object) => navigate(addressOf({ ...place(), object, at: undefined }), { scroll: false }),
    // A filter is not a step to go back over, so it takes the place of the last.
    set: (change) => navigate(addressOf({ ...place(), ...change }), { replace: true, scroll: false }),
  };
  const asked = createMemo(() => (place().object ? entryOf(place().object!) : undefined));
  // Pages the reader uncovered one at a time, for this visit.
  const [peeked, peek] = createSignal<string[]>([]);
  const covered = createMemo(() => {
    const e = asked();
    return Boolean(e && !reading.open(e) && !peeked().includes(e.id));
  });
  const entry = createMemo(() => (covered() ? undefined : asked()));
  const drawing = createMemo(() => {
    const e = entry();
    return e && flat(e) ? e : undefined;
  });
  const model = createMemo(() => (drawing() ? undefined : entry()));
  // The books the reading setting on top is about: those of the page, or else
  // of the filter. The front page has a setting for each series.
  const series = createMemo(
    () => [asked()?.universe, place().universe].find((u) => u && settingOf(u).books) ?? 'exforce',
  );
  const [drawer, setDrawer] = createSignal(false);
  let page!: HTMLDivElement;
  // Another page starts at its top. A new filter leaves the reader where they are.
  createEffect(place, (now, before) => {
    if (!before || now.object === before.object) return;
    if (!now.at) page?.scrollTo({ top: 0 });
    // The link that led here went with its page. The keyboard and a screen
    // reader go on from the new heading.
    requestAnimationFrame(() => {
      if (document.activeElement !== document.body) return;
      const heading = page?.querySelector('h1');
      if (!heading) return;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    });
  });
  onSettled(() => {
    fetchOutlines();
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDrawer(false);
    };
    const browseNow = () => setDrawer(true);
    window.addEventListener('keydown', keys);
    window.addEventListener('encyclopedia:browse', browseNow);
    return () => {
      window.removeEventListener('keydown', keys);
      window.removeEventListener('encyclopedia:browse', browseNow);
    };
  });
  return (
    <ReadingContext value={reading}>
      <BrowseContext value={browse}>
        <Title>
          {(entry()?.name ?? (covered() ? 'Covered page' : place().object ? 'No such page' : 'Front page')) +
            ' · Encyclopedia · Starhood'}
        </Title>
        <main class="en" data-open={drawer() ? '' : undefined} style={{ '--accent': entry()?.color ?? '#83e5ff' }}>
          <header class="en-top">
            <a href="/vessel" aria-label="Return to Vessel">
              <Glyph name="left" /> <span>Vessel</span>
            </a>
            <a class="en-brand" href="/encyclopedia" aria-label="Encyclopedia, front page">
              <Glyph name="book" size={18} /> <span>Encyclopedia</span>
            </a>
            <label class="en-read">
              <span>{settingOf(series()).short}: I have read to</span>
              <Show when={series()} keyed>
                {(universe) => <ReadingChoice universe={universe} />}
              </Show>
            </label>
            <button
              type="button"
              class="en-browse"
              aria-expanded={drawer() ? 'true' : 'false'}
              onClick={() => setDrawer(!drawer())}
            >
              <Glyph name={drawer() ? 'close' : 'layers'} /> {drawer() ? 'Close' : 'Browse'}
            </button>
          </header>
          <Catalog current={place().object} onPick={() => setDrawer(false)} />
          <div class="en-page" ref={page} data-kind={model() ? 'model' : 'wide'}>
            <Show when={model()}>
              {(e) => (
                <div class="en-show">
                  <Stage entry={e()} />
                  <div class="en-title">
                    <small>
                      {e().origin} · {e().type}
                    </small>
                    <h1>{e().name}</h1>
                    <Show when={e().size}>
                      <span>
                        {e().sizeLabel ?? 'Length'} <b>{e().size}</b>
                      </span>
                    </Show>
                  </div>
                  <Show when={e().id === 'aurora' || ('capital' in e().source && e().facts.some((f) => f.label === 'In this game'))}>
                    <a class="en-follow" href={e().id === 'aurora' ? '/vessel' : '/vessel?follow=' + e().id}>
                      Follow in Vessel <Glyph name="right" />
                    </a>
                  </Show>
                </div>
              )}
            </Show>
            <Switch>
              <Match when={drawing()} keyed>
                {(e) => (
                  <>
                    <ChartPage entry={e} />
                    <Article entry={e} brief />
                  </>
                )}
              </Match>
              <Match when={entry()} keyed>
                {(e) => <Article entry={e} at={place().at} />}
              </Match>
              <Match when={covered()}>
                <CoveredPage
                  universe={asked()!.universe}
                  book={asked()!.book!}
                  onShow={() => peek((p) => [...p, asked()!.id])}
                />
              </Match>
              <Match when={place().object}>{(id) => <MissingPage id={id()} />}</Match>
              <Match when={true}>
                <FrontPage />
              </Match>
            </Switch>
          </div>
        </main>
      </BrowseContext>
    </ReadingContext>
  );
}
