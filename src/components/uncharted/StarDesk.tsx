import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { LY_AU, AU_KM } from '~/lib/astro/constants';
import { rankOf } from '~/lib/uncharted/company';
import { mirrorSites, probeKinds, type MirrorSite } from '~/lib/uncharted/company-types';
import { goodsNames } from '~/lib/uncharted/goods';
import { freightOf } from '~/lib/uncharted/port-kit';
import { many } from '~/lib/uncharted/ship-desks';
import { planetRow } from '~/lib/uncharted/star-cards';
import { ground, mild, nearStar } from '~/lib/uncharted/star-data';
import { magpie } from '~/lib/uncharted/ship';
import { farSay } from '~/lib/uncharted/star-scale';
import {
  airWords, beginKeel, beginMirror, beginProbe, fileOf, giveStars, GLASS, jobAboard, jobRows, keel, keelHold, KEEL_RANK, keepWorld, lookAt, lookCloser, lookDays, lookHold, MIRRORS_LEAST,
  MIRRORS_MOST, mirrorHold, mirrorsUp, planetOf, planetsAt, probeFar, probeHold, probeLeft, probes, probeStars, probeYears, seesTo, sites, STAR_TOWN, starBook, starsOpen, tellAll, tellPays, undecided, waterWords, worldNamed,
} from '~/lib/uncharted/star-work';
import { cr, daysOf, DAY, type Did, type Game } from '~/lib/uncharted/types';
import { CounterOrder } from './CounterTools';
import { Icon } from './icons';
import type { Ui } from './play';
import { Pips } from './ShipDesk';
import './star-desk.css';

type Run = (move: (game: Game) => Did) => void;
const first = (hold: string | undefined, price: number, game: Game) => (game.company && game.company.account < price ? undefined : hold);
const short = (game: Game) => Math.max(0, game.company?.account ?? 0);

/** What the company does about the stars, on its own page: the glass, what it found, the probe and the keel. Not there before anybody could pay for it. */
export function StarDesk(props: { game: Game; run: Run; deck: DeckFrame; ui: Ui }) {
  const rank = createMemo(() => rankOf(props.game).n);
  const book = createMemo(() => starBook(props.game));
  const up = createMemo(() => mirrorsUp(props.game));
  const to = createMemo(() => seesTo(up()));
  const look = () => book().look;
  const waits = createMemo(() => undecided(props.game));
  const found = createMemo(() => Object.entries(book().known).filter(([, f]) => f.told || f.air).map(([id]) => id).filter((id) => !waits().includes(id)));
  const goals = createMemo(() => probeStars(props.game));
  const sky = () => {
    props.ui.setBoard(undefined);
    props.deck.lookOut(16 * LY_AU * AU_KM);
  };
  return (
    <Show when={starsOpen(props.game, rank())}>
      <section class="uc-supply uc-co-ring uc-stars" data-part="stars">
        <header>
          <Icon name="glass" size={26} />
          <div><h3>The {GLASS}</h3><small>{!book().mirrors.length ? 'Mirrors far apart look as one. Together they could see the worlds of other stars.' : to() ? 'It sees ' + to() + ' light-years far' : 'It cannot see anything yet'}</small></div>
          <Show when={book().mirrors.length}><Pips n={up().length} of={MIRRORS_MOST} label="Mirrors in their places" /></Show>
        </header>
        <Show when={book().mirrors.length || book().job?.kind === 'mirror'}><Spread game={props.game} /></Show>
        <Show when={!book().job} fallback={<Job game={props.game} run={props.run} />}>
          <Show when={book().mirrors.length < MIRRORS_MOST && !book().probe}>
            <details class="uc-stars-more" open={book().mirrors.length < MIRRORS_LEAST}>
              <summary>{book().mirrors.length ? 'Another mirror' : 'Where does the first one hang?'}</summary>
              <p>The two that hang farthest out say how far it sees. Each one more makes every look shorter. A mirror takes solar sheet, optics and hull sections.</p>
              <div class="uc-stars-pick"><For each={mirrorSites}>{(at) => <Place game={props.game} at={at} run={props.run} />}</For></div>
            </details>
          </Show>
        </Show>
        <Show when={look()}>{(now) => <p class="uc-stars-now"><Icon name="seen" size={18} /><span>It looks {now().planet === undefined ? 'for planets at ' : (fileOf(props.game, now().star)?.air ? 'for water on ' : 'for air on ')}<b>{now().planet === undefined ? nearStar(now().star)?.name : worldNamed(props.game, now().star)}</b>. We hear in {daysOf(Math.max(1, Math.ceil((now().until - props.game.at) / DAY)))}.</span></p>}</Show>
        <For each={waits()}>{(id) => <World game={props.game} id={id} run={props.run} />}</For>
        <Show when={to() && !look()}>
          <button class="uc-counter-action" data-pick={!waits().length && !book().probe} onClick={sky}><Icon name="glass" size={18} />Pick a star to look at</button>
        </Show>
        <Show when={found().length}>
          <ul class="uc-stars-found"><For each={found()}>{(id) => <li><b>{worldNamed(props.game, id)}</b><span>{says(props.game, id)}</span></li>}</For></ul>
        </Show>
        <Show when={goals().length && !book().probe && !book().job}>
          <h4>Somebody ought to have a look</h4>
          <For each={goals().slice(0, 2)}>{(id) => <Goal game={props.game} star={id} run={props.run} />}</For>
        </Show>
        <Show when={book().probe}>{(probe) => <>
          <p class="uc-stars-now"><Icon name="away" size={18} /><span>The <b>{probes[probe().kind].name}</b> is {farSay(probeFar(probe(), props.game.at))} out, on its way to {worldNamed(props.game, probe().star)}. It is there in {Math.ceil(probeLeft(probe(), props.game.at))} years, and its first word takes {Math.round(nearStar(probe().star)!.ly)} more.</span></p>
          <Keel game={props.game} rank={rank()} run={props.run} />
        </>}</Show>
      </section>
    </Show>
  );
}
const says = (game: Game, id: string) => {
  const file = fileOf(game, id), at = nearStar(id)?.name + (file?.told === 'own' ? ' · only we know' : '');
  return at + '. ' + (file?.water ? waterWords[file.water] : file?.air ? airWords[file.air] : '');
};

/** The Sun, the ways of the worlds our mirrors hang at, and the mirrors with their lines of sight. */
function Spread(props: { game: Game }) {
  const r = (at: MirrorSite) => 12 + sites[at].au * 11.5;
  // Each new one goes to the far side of the one before.
  const spots = createMemo(() => starBook(props.game).mirrors.map((m, i) => { const a = [-0.5, 2.75, 0.62, 3.95][i], d = r(m.at); return { x: 160 + 2 * d * Math.cos(a), y: 74 + d * 0.92 * Math.sin(a), up: m.ready <= props.game.at, days: Math.ceil((m.ready - props.game.at) / DAY) }; }));
  const ties = createMemo(() => { const on = spots().filter((s) => s.up); return on.flatMap((a, i) => on.slice(i + 1).map((b) => 'M' + a.x + ' ' + a.y + 'L' + b.x + ' ' + b.y)).join(''); });
  return (
    <svg class="uc-stars-map" viewBox="0 0 320 148" role="img" aria-label={spots().length + (spots().length === 1 ? ' mirror' : ' mirrors') + ' round the Sun, ' + spots().filter((s) => s.up).length + ' of them in place'}>
      <For each={mirrorSites}>{(at) => <><ellipse cx="160" cy="74" rx={2 * r(at)} ry={r(at) * 0.92} /><text x="160" y={74 + r(at) * 0.92 - 4}>{at === 'home' ? 'Earth' : at === 'belt' ? 'Ceres' : 'Trojans'}</text></>}</For>
      <circle class="uc-stars-sun" cx="160" cy="74" r="4" />
      <path class="uc-stars-tie" d={ties()} />
      <For each={spots()} keyed={false}>{(s) => <g data-up={s().up} transform={'translate(' + s().x + ' ' + s().y + ')'}>
        <path d="M0-7l6 3.500v7l-6 3.500-6-3.500v-7z" /><Show when={!s().up}><text y="19">{s().days} d</text></Show>
      </g>}</For>
    </svg>
  );
}
function Place(props: { game: Game; at: MirrorSite; run: Run }) {
  const site = () => sites[props.at];
  const then = () => seesTo([...starBook(props.game).mirrors, { at: props.at }, ...(starBook(props.game).mirrors.length ? [] : [{ at: props.at }])]);
  return <CounterOrder icon="glass" label={site().name} note={'There in ' + daysOf(site().days) + '. ' + (starBook(props.game).mirrors.length ? 'It would see ' : 'Two of them see ') + then() + ' light-years'}
    price={site().price} purse={short(props.game)} off={first(mirrorHold(props.game, props.at), site().price, props.game)} onOrder={() => { const at = props.at; props.run((game) => beginMirror(game, at)); }} />;
}
/** What the yard at Highport builds for us, and what it waits for. */
function Job(props: { game: Game; run: Run }) {
  const job = () => starBook(props.game).job!;
  const pods = createMemo(() => jobAboard(props.game));
  return (
    <div class="uc-stars-job">
      <h4>{job().kind === 'mirror' ? 'A mirror on the blocks at Highport' : job().kind === 'probe' ? 'A probe on the blocks at Highport' : 'The keel, on a slip at Highport'}</h4>
      <ul>
        <For each={jobRows(props.game)} keyed={(row) => row.goods}>{(row) =>
          <li data-done={row().given >= row().want}>
            <img src={freightOf(row().goods).small} alt="" />
            <span><b>{goodsNames[row().goods]}</b></span>
            <strong>{row().given} / {row().want}</strong>
            <div class="uc-level" role="meter" aria-label={goodsNames[row().goods] + ' given'} aria-valuemin={0} aria-valuemax={row().want} aria-valuenow={row().given}><i style={{ width: (100 * row().given) / row().want + '%' }} /></div>
          </li>
        }</For>
      </ul>
      <Show when={props.game.call?.town === STAR_TOWN} fallback={<p class="uc-hint">It is handed over at Highport: out of our own hold, or by a line of ours that brings what we made.</p>}>
        <CounterOrder icon="glass" label={pods() ? 'Hand over ' + many(pods(), 'pod') : 'Hand over what we have'} off={pods() ? undefined : 'We have nothing aboard that it is made of'} onOrder={() => props.run(giveStars)} />
      </Show>
    </div>
  );
}
/** A world with air, and what we do about it: look for water, tell everybody, or keep it and give it a name. */
function World(props: { game: Game; id: string; run: Run }) {
  const [name, setName] = createSignal('');
  const file = () => fileOf(props.game, props.id)!;
  const star = () => nearStar(props.id)!;
  return (
    <div class="uc-stars-world">
      <h4>{worldNamed(props.game, props.id)}</h4>
      <p>{file().water ? waterWords[file().water!] : airWords[file().air!]}</p>
      <Show when={!file().water}>
        <CounterOrder icon="water" label="Look for water" note={'The glass is busy for ' + daysOf(lookDays(star(), 2, mirrorsUp(props.game).length)) + '. With water, it is worth more'} off={lookHold(props.game, star())} onOrder={() => { const id = props.id; props.run((game) => lookCloser(game, id)); }} />
      </Show>
      <CounterOrder icon="news" label="Tell everybody" note={'The Accord pays ' + cr(tellPays(props.game, file())) + ', and a committee finds the name'} onOrder={() => { const id = props.id; props.run((game) => tellAll(game, id)); }} />
      <form class="uc-co-name" data-row onSubmit={(event) => { event.preventDefault(); const title = name(), id = props.id; props.run((game) => keepWorld(game, id, title)); }}>
        <label><span>Or we keep it, and call it</span><input value={name()} maxlength="24" autocomplete="off" enterkeyhint="done" placeholder={planetOf(props.game, props.id)?.name} onInput={(event) => setName(event.currentTarget.value)} /></label>
        <button class="uc-counter-action">Keep it</button>
      </form>
    </div>
  );
}
function Goal(props: { game: Game; star: string; run: Run }) {
  return (
    <div class="uc-stars-world">
      <p>A probe for <b>{worldNamed(props.game, props.star)}</b>, {farSay(nearStar(props.star)!.ly * LY_AU)} away. There will be one, so choose well.</p>
      <For each={probeKinds}>{(kind) =>
        <CounterOrder icon="away" label={'The ' + probes[kind].name + ' · ' + probeYears(kind, props.star) + ' years'} note={probes[kind].word + ' ' + probes[kind].stops} price={probes[kind].price} purse={short(props.game)}
          off={first(probeHold(props.game, kind, props.star), probes[kind].price, props.game)} onOrder={() => { const star = props.star; props.run((game) => beginProbe(game, kind, star)); }} />
      }</For>
    </div>
  );
}
/** The ship that nobody can fly yet: her spine drawn firm, and the rest of her as it is planned. */
function Keel(props: { game: Game; rank: number; run: Run }) {
  const [name, setName] = createSignal('');
  const laid = () => starBook(props.game).keel;
  const ribs = Array.from({ length: 23 }, (_, i) => 62 + i * 9);
  return (
    <div class="uc-stars-world" data-keel>
      <h4>{laid()?.name ?? 'And then somebody'}</h4>
      <svg class="uc-stars-keel" viewBox="0 0 320 96" role="img" aria-label="A drawing of a starship, of which only the keel is there">
        <g data-laid={!!laid()}><path d="M56 48H272M56 44H272M56 52H272" /><path d={ribs.map((x) => 'M' + x + ' 42v12').join('') + 'M74 54v12M128 54v12M200 54v12M254 54v12M66 66h196'} /></g>
        <path class="uc-stars-plan" d="M272 34h14l16 14-16 14h-14zM92 48a10 34 0 1 0 20 0a10 34 0 1 0-20 0M146 48a10 34 0 1 0 20 0a10 34 0 1 0-20 0M186 30h72v36h-72zM204 30v36M222 30v36M240 30v36M56 38L30 22v52l26-16M30 28L12 16M30 68L12 80" />
        <path class="uc-stars-us" d="M14 90h15M14 88v4M29 88v4" /><text x="34" y="93">{magpie.name + ', to scale'}</text>
      </svg>
      <Show when={!laid()} fallback={<p>A keel of two kilometres, and that is all of her. She has no engine, no crew and no date. Nobody can build the rest yet. That is what the next part of our lives is for.</p>}>
        <p>The {probes[starBook(props.game).probe!.kind].name} will never say what the air smells like. A keel can be laid now. An engine for it does not exist, so she flies nowhere, and everybody at the yard knows it.</p>
        <Show when={!starBook(props.game).job}>
          <Show when={props.rank >= KEEL_RANK} fallback={<p class="uc-hint">{keelHold(props.game, props.rank)}</p>}>
            <form class="uc-co-name" onSubmit={(event) => { event.preventDefault(); const title = name(); props.run((game) => beginKeel(game, rankOf(game).n, title)); }}>
              <label><span>What shall she be called?</span><input value={name()} maxlength="24" autocomplete="off" enterkeyhint="done" onInput={(event) => setName(event.currentTarget.value)} /></label>
              <button class="uc-go"><Icon name="hull" size={18} />Rent the slip<b>{cr(keel.price)}</b></button>
            </form>
          </Show>
        </Show>
      </Show>
    </div>
  );
}

/** On the card of a star: what our glass found there, and what it could look at next. */
export function StarActs(props: { game: Game; id: string; run: Run }) {
  const star = createMemo(() => nearStar(props.id));
  const file = createMemo(() => fileOf(props.game, props.id));
  const look = () => starBook(props.game).look;
  const list = createMemo(() => (star() && file() ? planetsAt(props.game.seed, star()!).map((p, i) => ({ p, i, row: planetRow(p) })) : []));
  const firm = createMemo(() => list().filter(({ p }) => ground(p)).sort((a, b) => Number(mild(b.p)) - Number(mild(a.p)) || Math.abs(a.p.tempK - 255) - Math.abs(b.p.tempK - 255)).slice(0, 3));
  const days = (step: 0 | 1 | 2) => daysOf(lookDays(star()!, step, mirrorsUp(props.game).length));
  return (
    <Show when={star() && (starBook(props.game).mirrors.length || file())}>
      <div class="uc-far-acts">
        <h3>Our {GLASS}</h3>
        <Show when={list().some(({ p }) => p.ours)}>
          <ul><For each={list()} keyed={(l) => l.i}>{(l) => <li data-mild={l().row.mild}><b>{l().row.name}</b><span>{l().row.size} · year of {l().row.year}</span><em>{l().row.warmth}</em></li>}</For></ul>
        </Show>
        <Show when={file() && !list().length}><p>No planets. We looked twice.</p></Show>
        <Show when={file()?.air}>
          <p><b>{worldNamed(props.game, props.id)}</b>. {airWords[file()!.air!]} {file()!.water ? waterWords[file()!.water!] : ''}</p>
        </Show>
        <Show when={look()?.star !== props.id} fallback={<p>It looks there now. We hear in {daysOf(Math.max(1, Math.ceil(((look()?.until ?? 0) - props.game.at) / DAY)))}.</p>}>
          <Show when={!file()}>
            <CounterOrder icon="glass" label="Look for planets" note={mirrorsUp(props.game).length >= MIRRORS_LEAST ? 'It takes ' + days(0) : undefined} off={lookHold(props.game, star()!)} onOrder={() => { const id = props.id; props.run((game) => lookAt(game, id)); }} />
          </Show>
          <Show when={file() && !file()!.air && firm().length}>
            <p>It can look at one of them closely. The others are lost in the light of it.</p>
            <For each={firm()} keyed={(l) => l.i}>{(l) =>
              <CounterOrder icon="seen" label={'Look for air on ' + l().p.name} note={l().row.warmth[0].toUpperCase() + l().row.warmth.slice(1) + '. It takes ' + days(1)} off={lookHold(props.game, star()!)} onOrder={() => { const id = props.id, planet = l().i; props.run((game) => lookCloser(game, id, planet)); }} />
            }</For>
          </Show>
          <Show when={file()?.air === 'air' && !file()!.told}><World game={props.game} id={props.id} run={props.run} /></Show>
        </Show>
        <Show when={file()?.air || list().some(({ p }) => p.ours)}><p class="uc-far-sure">{list().some(({ p }) => p.ours) ? 'These planets are made up, and so is what we know of them. Nobody has found any here yet.' : 'The planet is real. Its air and its water are made up: nobody has seen that much yet.'}</p></Show>
      </div>
    </Show>
  );
}
