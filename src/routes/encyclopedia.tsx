import { Title } from '@solidjs/meta';
import { useLocation, useNavigate } from '@solidjs/router';
import { Match, Show, Switch, createEffect, createMemo, createSignal, flush, onSettled } from 'solid-js';
import { Article, CoveredPage, Mark, MissingPage } from '~/components/encyclopedia/Article';
import { Catalog } from '~/components/encyclopedia/Catalog';
import { ChartPage, flat } from '~/components/encyclopedia/Charts';
import { FrontPage } from '~/components/encyclopedia/FrontPage';
import { Stage } from '~/components/encyclopedia/Stage';
import { BrowseContext, addressOf, placeOf, type Browse } from '~/components/encyclopedia/navigation';
import { fetchOutlines } from '~/components/encyclopedia/outlines';
import { ReadingContext, ReadingMenu, createReading } from '~/components/encyclopedia/reading';
import { Glyph } from '~/components/ui/icons';
import { entryOf } from '~/engine/encyclopedia';
import '~/components/encyclopedia/encyclopedia.css';

export default function Encyclopedia() {
  const location = useLocation<{ list: string }>(),
    navigate = useNavigate();
  const reading = createReading();
  const place = createMemo(() => placeOf(location.search));
  const back = () => place().bridge ?? '/vessel';
  const bridgeName = () => back().startsWith('/admiral') ? 'Admiral' : back().startsWith('/uncharted') ? 'Uncharted' : back().startsWith('/ship') ? 'Ship' : 'Vessel';
  // On a phone the index is a sheet over the page, and a step of its own. So
  // going back from a page returns to the list, and going back from the list
  // closes it. The step holds the address that the sheet was opened on.
  const sheet = createMemo(() => location.state?.list);
  let page!: HTMLDivElement, browseButton!: HTMLButtonElement;
  const browse: Browse = {
    place,
    to: (object, at) => addressOf({ ...place(), object, at }),
    go: (object) => navigate(addressOf({ ...place(), object, at: undefined }), { scroll: false }),
    // A filter is not a step to go back over, so it takes the place of the last.
    set: (change) => {
      const list = sheet();
      navigate(addressOf({ ...place(), ...change }), { replace: true, scroll: false, state: list ? { list } : undefined });
    },
    list(change = {}, typing = false) {
      // The button is only there where the index is a sheet.
      if (!sheet() && browseButton.offsetWidth) {
        const list = addressOf(place());
        navigate(addressOf({ ...place(), ...change }), { scroll: false, state: { list } });
        // A phone brings up its keyboard only for a box that takes the focus within the tap.
        flush();
        browseButton.focus();
      } else if (Object.keys(change).length) browse.set(change);
      const field = typing && document.querySelector<HTMLInputElement>('.en-search input');
      if (!field) return;
      // An iPhone scrolls to where the box is now, so the sheet must not be on its way.
      field.closest('.en-catalog')!.getAnimations().forEach((slide) => slide.finish());
      field.focus({ preventScroll: true });
    },
  };
  // A list that was searched or filtered meanwhile keeps that when it closes.
  function closeSheet() {
    const opened = sheet(),
      now = addressOf(place());
    if (!opened) return;
    if (opened === now) navigate(-1);
    else navigate(now, { replace: true, scroll: false });
  }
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
      if (event.key === 'Escape') closeSheet();
    };
    window.addEventListener('keydown', keys);
    return () => window.removeEventListener('keydown', keys);
  });
  return (
    <ReadingContext value={reading}>
      <BrowseContext value={browse}>
        <Title>
          {(entry()?.name ?? (covered() ? 'Covered page' : place().object ? 'No such page' : 'Front page')) +
            ' · Encyclopedia · Void Mogul'}
        </Title>
        <main class="en" data-open={sheet() ? '' : undefined} style={{ '--accent': entry()?.color ?? '#83e5ff' }}>
          <header class="en-top">
            <a href={back()} aria-label={'Return to ' + bridgeName()}>
              <Glyph name="left" /> <span>{bridgeName()}</span>
            </a>
            <a class="en-brand" href={addressOf({ bridge: place().bridge })} aria-label="Encyclopedia, front page">
              <Glyph name="book" size={18} /> <span>Encyclopedia</span>
            </a>
            <ReadingMenu />
            <button
              type="button"
              class="en-browse"
              ref={browseButton}
              aria-expanded={sheet() ? 'true' : 'false'}
              onClick={() => (sheet() ? closeSheet() : browse.list())}
            >
              <Glyph name={sheet() ? 'close' : 'layers'} /> {sheet() ? 'Close' : 'Browse'}
            </button>
          </header>
          <Catalog current={place().object} open={Boolean(sheet())} />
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
                        {e().sizeLabel} <b>{e().size}</b>
                        <Mark universe={e().universe} tier={e().sizeTier} />
                      </span>
                    </Show>
                  </div>
                  <Show when={e().id === 'aurora' || ('capital' in e().source && e().facts.some((f) => f.label === 'In this game'))}>
                    <a class="en-follow" href={(bridgeName() === 'Admiral' ? '/admiral' : '/vessel') + (e().id === 'aurora' ? '' : '?follow=' + encodeURIComponent(e().id))}>
                      Follow in {bridgeName() === 'Admiral' ? 'Admiral' : 'Vessel'} <Glyph name="right" />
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
