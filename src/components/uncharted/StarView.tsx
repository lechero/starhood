import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { Glyph } from '~/components/ui/icons';
import type { FarPicture, StarStage } from '~/engine/uncharted/star-view';
import type { Vec3 } from '~/lib/astro/kepler';
import { AU_KM, LY_AU } from '~/lib/astro/constants';
import { lanesOf } from '~/lib/uncharted/belt-field';
import { placeAu } from '~/lib/uncharted/legs';
import { farCard, type FarCard } from '~/lib/uncharted/star-cards';
import { nearStars } from '~/lib/uncharted/star-data';
import { farBodies, farProbes } from '~/lib/uncharted/star-places';
import { farSay, lightSay, rulerAt, SOL_AU, trueToScale } from '~/lib/uncharted/star-scale';
import { ownProbeAt, probes, starBook } from '~/lib/uncharted/star-work';
import { dateOf, USUAL_JD } from '~/lib/uncharted/towns';
import type { Did, Game } from '~/lib/uncharted/types';
import { usePlay, type Ui } from './play';
import { StarActs } from './StarDesk';
import './star-view.css';

const names: { id: string; name: string; kind: string; ink?: string }[] = [
  { id: 'sun', name: 'Sun', kind: 'star', ink: '#ffe2ae' },
  ...nearStars.map((s) => ({ id: s.id, name: s.name, kind: 'star', ink: s.color })),
  ...farBodies.filter((b) => b.kind !== 'inner').map((b) => ({ id: b.id, name: b.name, kind: b.kind, ink: b.ink })),
  ...farProbes.map((p) => ({ id: p.id, name: p.name, kind: 'probe', ink: p.heard ? '#8fffd8' : '#8fb0bd' })),
  { id: 'kuiper', name: 'Kuiper belt', kind: 'region' },
  { id: 'bubble', name: 'Heliopause', kind: 'region' },
  { id: 'oort', name: 'Oort cloud', kind: 'region' },
];

/** What lies past the last planet of the chart: the far scene, its names, its scale and its cards. */
export function StarView(props: { deck: DeckFrame; ui: Ui }) {
  const { game, act } = usePlay(() => props.deck, () => props.ui);
  const [stage, setStage] = createSignal<StarStage>();
  /** How far the chart sees, in AU, while it is past the last planet. */
  const [reach, setReach] = createSignal<number>();
  const [picked, setPicked] = createSignal<string>();
  const marks = new Map<string, HTMLElement>(), rings: HTMLElement[] = [];
  const out = () => reach() !== undefined;
  const jd = () => dateOf(game(), props.deck.status().state.elapsed) ?? USUAL_JD;
  const shipAt = (): Vec3 => props.deck.status().state.position.map((km) => km / AU_KM) as Vec3;
  const card = createMemo(() => { const id = picked(); return id && out() ? farCard(game(), id, Math.floor(jd()), shipAt()) : undefined; }, { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  const ownProbe = () => { const probe = starBook(game()).probe; return probe ? probes[probe.kind].name : ''; };
  const pick = (id?: string) => { setPicked(id); props.deck.wake(); };
  let panel: HTMLElement | undefined, clear = { top: 0, right: 0, bottom: 0, left: 0 }, measured = -1, fleetAt = -1, fleet: Vec3[] = [], aside: [number, number] = [0, 0];
  /** What covers the picture, measured now and then. */
  function room(now: number) {
    if (now - measured < 250) return clear;
    measured = now;
    const space = document.querySelector('.sd-space')?.getBoundingClientRect();
    if (!space) return clear;
    const box = (name: string) => { const r = document.querySelector(name)?.getBoundingClientRect(); return r?.height ? r : undefined; };
    const rail = box('.am-zoom'), low = box('.uc-bubble'), rule = box('.uc-far-rule'), leg = box('.am-leg'), own = panel?.getBoundingClientRect(), narrow = space.width <= 760;
    const bottom = Math.max(0, ...[low, leg].map((r) => (r && r.top > space.top + space.height / 2 ? space.bottom - r.top : 0)));
    // On a phone the picture goes up, and elsewhere a little to the right.
    aside = !own?.height ? [0, 0] : narrow ? [0, -(space.bottom - own.top) / 2 + 40] : [Math.min(150, Math.max(0, own.right - space.left - (space.width - 1150) / 2) / 2), 0];
    return (clear = {
      top: rule ? rule.bottom - space.top + 4 : 62, right: rail ? space.right - rail.left + (narrow ? 0 : 50) : 0,
      bottom: narrow && own?.height ? Math.max(bottom, space.bottom - own.top) : bottom,
      left: !narrow && own?.height ? own.right - space.left : 0,
    });
  }
  /** The ships on lines between two worlds, each about where it is. */
  function ships(now: number): Vec3[] {
    if (now - fleetAt < 1000) return fleet;
    fleetAt = now;
    const day = jd(), at = props.deck.status().state.elapsed;
    return (fleet = lanesOf(game()).map(({ from, to, since, until }) => {
      const f = Math.max(0, Math.min(1, (at - since) / (until - since))), a = placeAu(from, day), b = placeAu(to, day);
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    }));
  }
  const read = (): FarPicture => {
    const now = performance.now(), { probe, look, job } = starBook(game());
    return {
      own: [
        { id: 'ship', at: shipAt(), from: SOL_AU, to: 2500, rank: 90, gap: 10, ink: '#7ff5d2', size: 4 },
        ...(probe ? [{ id: 'own-probe', at: ownProbeAt(probe, props.deck.status().state.elapsed), from: SOL_AU, to: 30 * LY_AU, rank: 88, gap: 9, ink: '#ffd694', size: 4 }] : []),
      ],
      target: probe?.star ?? look?.star ?? (job?.kind === 'probe' ? job.star : undefined),
      fleet: ships(now), picked: picked(), clear: room(now), aside, layers: { orbits: props.deck.view.tools().orbits.on, ways: props.deck.view.tools().paths.on },
    };
  };
  onSettled(() => {
    let dead = false, view: StarStage | undefined;
    const space = document.querySelector<HTMLElement>('.sd-space');
    // The scene is for the page to fetch when it has nothing else to do. Until it is there the chart stops being drawn at the last planet.
    const fetch = () => import('~/engine/uncharted/star-view').then(({ starView }) => {
      if (dead) return;
      view = starView(read, (au) => { setReach(au); if (au === undefined) setPicked(undefined); });
      for (const [id, el] of marks) view.marks.set(id, el);
      view.rings.push(...rings);
      setStage(view);
      props.deck.beyond(view);
    }).catch(() => undefined);
    const later = window.requestIdleCallback ? window.requestIdleCallback(fetch, { timeout: 4000 }) : setTimeout(fetch, 1500);
    let down: [number, number] | undefined;
    const at = (event: PointerEvent | MouseEvent) => { const box = space!.getBoundingClientRect(); return view?.under(event.clientX - box.left, event.clientY - box.top); };
    const press = (event: PointerEvent) => { down = [event.clientX, event.clientY]; };
    const click = (event: MouseEvent) => {
      if (reach() === undefined || !down || Math.hypot(event.clientX - down[0], event.clientY - down[1]) > 6 || (event.target as Element).closest('button,a,input,select')) return;
      pick(at(event));
    };
    const hover = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') return;
      const on = reach() !== undefined && !event.buttons && !!at(event);
      if (space!.hasAttribute('data-far-hit') !== on) space!.toggleAttribute('data-far-hit', on);
    };
    const keys = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || !picked() || props.ui.board()) return;
      event.preventDefault();
      event.stopPropagation();
      pick();
    };
    space?.addEventListener('pointerdown', press);
    space?.addEventListener('click', click);
    space?.addEventListener('pointermove', hover);
    window.addEventListener('keydown', keys, true);
    return () => {
      dead = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(later as number); else clearTimeout(later);
      space?.removeEventListener('pointerdown', press);
      space?.removeEventListener('click', click);
      space?.removeEventListener('pointermove', hover);
      window.removeEventListener('keydown', keys, true);
      props.deck.beyond();
      view?.dispose();
    };
  });
  createEffect(() => { const { orbits, paths, names } = props.deck.view.tools(); return [orbits.on, paths.on, names.on] as const; }, () => { props.deck.wake(); });
  createEffect(() => [out(), stage()] as const, ([on]) => { document.querySelector('.sd')?.toggleAttribute('data-far', on); });
  return (
    <>
      <div class="uc-far" data-on={out()} data-plain={!props.deck.view.tools().names.on} aria-hidden={out() ? undefined : 'true'}>
        <For each={names}>{(item) =>
          <button class="uc-far-mark" data-kind={item.kind} data-on="no" data-picked={picked() === item.id} style={item.ink ? { '--ink': item.ink } : undefined} ref={(el) => { marks.set(item.id, el); }} onClick={() => pick(item.id)}>{item.name}</button>
        }</For>
        <span class="uc-far-mark" data-kind="ship" data-on="no" ref={(el) => { marks.set('ship', el); }}>{game().name}</span>
        <button class="uc-far-mark" data-kind="own" data-on="no" data-picked={picked() === 'own-probe'} ref={(el) => { marks.set('own-probe', el); }} onClick={() => pick('own-probe')}>{ownProbe()}</button>
        <For each={[0, 1, 2, 3, 4, 5]}>{() => <span class="uc-far-ring" hidden ref={(el) => { rings.push(el); }} />}</For>
      </div>
      <Show when={reach()}>{(au) => <Rule au={au()} />}</Show>
      <Show when={card()}>{(c) => <Card card={c()} game={game()} run={(move) => { act(move); }} under={!!props.ui.board()} stage={stage()} close={() => pick()} hold={(el) => { panel = el; measured = -1; }} />}</Show>
    </>
  );
}

/** The scale, as a line from the Sun to the edge of the view. */
function Rule(props: { au: number }) {
  const ticks = createMemo(() => {
    const all = rulerAt(props.au, 0.2), unit = (say: string) => say.slice(say.indexOf(' ')).replace(/s$/, '');
    // The unit stands once, on the last of its kind.
    return all.map((t, i) => ({ ...t, label: all[i + 1] && unit(all[i + 1].say) === unit(t.say) ? t.say.split(' ')[0] : t.say }));
  });
  const plain = () => trueToScale(props.au);
  return (
    <div class="uc-far-rule" role="img" aria-label={'To the edge of the view ' + farSay(props.au) + '. Light takes ' + lightSay(props.au) + '. ' + (plain() ? 'True to scale.' : 'Closes up towards the edge.')}>
      <p><b>{farSay(props.au)}</b><span>to the edge<i>{props.au < 0.25 * LY_AU ? ' · light takes ' + lightSay(props.au) : ''}</i> · {plain() ? 'true to scale' : 'closes up outwards'}</span></p>
      <div><For each={ticks()} keyed={(t) => t.say}>{(t) => <i style={{ left: t().share * 100 + '%' }}><small>{t().label}</small></i>}</For></div>
    </div>
  );
}

function Card(props: { card: FarCard; game: Game; run: (move: (game: Game) => Did) => void; stage?: StarStage; under: boolean; close: () => void; hold: (el?: HTMLElement) => void }) {
  let face: HTMLDivElement | undefined, body!: HTMLElement;
  createEffect(() => [props.card.id, props.card.face, props.stage, props.under] as const, ([id, shows, stage, under]) => {
    if (stage) stage.face = shows && face && !under ? { el: face, id } : undefined;
    return () => { if (stage) stage.face = undefined; };
  });
  useDeckWord('far-card', () => !props.under);
  onSettled(() => {
    props.hold(body);
    return () => props.hold();
  });
  return (
    <section class="uc-far-card" ref={body} data-under={props.under} aria-label={props.card.title}>
      <header class="uc-head">
        <div><h2>{props.card.title}</h2><p>{props.card.kind}</p></div>
        <button onClick={() => props.close()} title="Close · Esc" aria-label="Close"><Glyph name="close" size={16} /></button>
      </header>
      <div class="uc-far-face" ref={(el) => { face = el; }} hidden={!props.card.face}><Show when={props.card.beside}><small>{props.card.beside}</small></Show></div>
      <div class="uc-far-body">
        <Show when={props.card.note}><p>{props.card.note}</p></Show>
        <dl><For each={props.card.rows} keyed={(r) => r.name}>{(r) => <div><dt>{r().name}</dt><dd>{r().text}</dd></div>}</For></dl>
        <StarActs game={props.game} id={props.card.id} run={props.run} />
        <Show when={props.card.trip}>{(trip) =>
          <div class="uc-far-trip">
            <h3>Going there</h3>
            <strong>{trip().text}</strong>
            <p>With the {trip().engine}, a full tank, an empty hold, and enough left to stop. Voyager 1 would take {trip().voyager}, and would not stop.</p>
          </div>
        }</Show>
        <Show when={props.card.planets?.length}>
          <h3>{props.card.planets!.length === 1 ? 'One planet known' : props.card.planets!.length + ' planets known'}</h3>
          <ul><For each={props.card.planets} keyed={(p) => p.name}>{(p) => <li data-mild={p().mild}><b>{p().name}</b><span>{p().size} · year of {p().year}</span><em>{p().warmth}</em></li>}</For></ul>
        </Show>
        <Show when={props.card.sure}><p class="uc-far-sure">{props.card.sure}</p></Show>
      </div>
    </section>
  );
}
