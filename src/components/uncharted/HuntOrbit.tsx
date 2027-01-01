import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { ShipKey } from '~/components/ship/AdmiralDock';
import { DeckIcon } from '~/components/ship/deck-icons';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { huntLook, huntPlot } from '~/engine/uncharted/hunt-chart';
import { mateAt } from '~/lib/uncharted/crew';
import { km, rechargeIn, sealedFor } from '~/lib/uncharted/equipment';
import { huntCounsel, huntHold, huntOrder, live, reading, type HuntOrder, type Reading } from '~/lib/uncharted/hunt';
import { remaining } from '~/lib/uncharted/port-clock';
import { raiders } from '~/lib/uncharted/raider-crews';
import { engineHeat } from '~/lib/uncharted/thermal';
import { cr, HOUR } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { EncounterPod } from './EncounterPod';
import { holdDialog } from './held-dialog';
import { Icon } from './icons';
import { Pip } from './Pip';
import { usePlay, type Ui } from './play';
import './raider-orbit.css';
import './hunt-orbit.css';

// The watch we keep while a raider is on our trail. The flight goes on under
// it, slowly enough to answer them: seal the radiators while they listen, and
// let the heat out while they burn.

const PAST = 16, AHEAD = 8;
const signed = (n: number) => (n > 0 ? '+' : '−') + Math.abs(n).toFixed(n && Math.abs(n) < 10 ? 1 : 0);
const endings = {
  lost: ['They lost us', 'Nothing on the band but the Sun.'],
  passed: ['They went by', 'They crossed our old track and kept going.'],
  tired: ['They turned back', 'They have no more fuel to spend on us.'],
  port: ['We made port', 'They were still looking.'],
} as const;

export function HuntOrbit(props: { deck: DeckFrame; ui: Ui }) {
  const { game, act, change, now, fuel } = usePlay(() => props.deck, () => props.ui);
  const engines = (at: number) => engineHeat(props.deck.status().course ?? undefined, sheet(game()).drives.at(-1)!, at);
  const look = createMemo(() => reading(game(), engines));
  const paused = () => props.deck.status().paused;
  // A hunt that has only just begun opens on Pip's word. One that was under way goes straight to the watch.
  const [taken, take] = createSignal<string>();
  const briefing = (r: Reading) => taken() !== r.h.meeting.id && r.h.at === r.h.since;
  const [log, openLog] = createSignal(false);
  const [outside, setOutside] = createSignal(false);
  const [expanded, setExpanded] = createSignal(true);
  const [zoom, setZoom] = createSignal(1);
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const eased = huntLook();
  let panel!: HTMLDialogElement;
  let details!: HTMLDialogElement;

  onSettled(() => {
    const letGo = holdDialog(panel);
    const deck = props.deck;
    // Nobody is hunted behind a hidden tab, or while the page is shut.
    const leave = () => { if (document.hidden) deck.pause(true); };
    document.addEventListener('visibilitychange', leave);
    return () => {
      document.removeEventListener('visibilitychange', leave);
      deck.watchAction();
      deck.closeUp(false);
      letGo();
    };
  });
  createEffect(
    () => ({ g: game(), r: look(), at: now(), running: !paused(), zoom: zoom(), outside: outside(), deck: props.deck }),
    ({ g, r, at, running, zoom, outside, deck }) => {
      if (r && !outside) deck.watchAction(huntPlot(g, r, at, eased, { running, still: still(), zoom }), true);
      else if (r) deck.watchAction(undefined, true);
      else {
        // Away clean: look at her, with her radiators open again.
        deck.watchAction();
        deck.closeUp(true);
      }
    },
  );
  createEffect(
    () => log(),
    open => {
      if (!open) return;
      details.showModal();
      const release = modalBack(details, () => openLog(false));
      return () => { details.close(); release(); };
    },
  );
  function show(ship: boolean) {
    setOutside(ship);
    props.deck.closeUp(ship);
  }

  function give(order: HuntOrder) {
    const course = props.deck.status().course ?? undefined;
    const rating = sheet(game()).drives.at(-1)!;
    act(g => huntOrder(g, order, at => engineHeat(course, rating, at)), true);
  }
  /** What Pip would do now. The key that does it is lit, whichever it is. */
  const counsel = createMemo(() => { const r = look(); return r && huntCounsel(game(), r); });
  const meant = (...orders: HuntOrder[]) => orders.includes(counsel()?.order as HuntOrder);
  const hold = (order: HuntOrder) => huntHold(game(), order, engines);
  function begin(crew: boolean) {
    take(game().hunt!.meeting.id);
    if (crew) give('crew');
    props.deck.pause(false);
  }
  function resume() {
    change(g => ({ ...g, shaken: undefined }));
    props.deck.pause(false);
  }
  const hull = () => game().hull * 100 / sheet(game()).hullPoints;
  const tank = () => fuel() * 100 / sheet(game()).tankKg;
  const seats = () => 3 + Number(!!game().equipment?.pulse) + Number(!!game().equipment?.drone);

  const watching = () => { const r = look(); return r && !briefing(r); };
  useDeckWord('raid');
  useDeckWord('raid-watch', watching);
  useDeckWord('berthed', watching);
  return (
    <dialog class="uc-raid uc-hunt" ref={panel} aria-label="A raider on our trail"
      onCancel={e => { if (e.target === panel) e.preventDefault(); }} onKeyDown={e => e.stopPropagation()}>
      <Show when={look()} fallback={
        <Show when={game().shaken}>{end => <>
          <header class="ur-head" data-clear>
            <div class="ur-contact">
              <div class="ur-emblem" aria-hidden="true"><Glyph name="shield" size={24} /></div>
              <div><small>Trail lost</small><h2>{end().raider ?? 'Unknown drive'}</h2></div>
            </div>
          </header>
          <div class="ur-result">
            <h3>{endings[end().how][0]}</h3>
            <p>{endings[end().how][1]} {end().hours} hours on our trail, and never a shot.</p>
            <Show when={end().paid}><p class="uh-paid"><Icon name="purse" size={17} /> {cr(end().paid)} from the insurers for the record of their plume</p></Show>
            <button class="ur-primary" onClick={resume}>Resume crossing <Glyph name="right" /></button>
          </div>
        </>}</Show>
      }>{r => {
        const gauges = () => live(r(), now());
        return <>
          <header class="ur-head" data-danger={r().seen}>
            <div class="ur-contact">
              <div class="ur-emblem" aria-hidden="true">
                <Show when={r().named} fallback={<DeckIcon name="radar" size={26} />}><Icon name="raider" size={26} /></Show>
              </div>
              <div>
                <small>{r().h.burning ? 'Burning · blind' : 'Listening'}</small>
                <h2>{r().named ? r().h.meeting.raider : 'Unknown drive'}</h2>
              </div>
            </div>
            <div class="ur-signal" style={{ '--signal': r().h.burning ? '#ffcf83' : '#c9b4ff' }}>
              <Glyph name={r().h.burning ? 'flame' : 'signal'} size={15} />
              <strong>{r().ranged ? '~' + km(Math.round(gauges().km / 1000) * 1000) : 'No range yet'}</strong>
              <span>{r().turnIn !== undefined ? (r().h.burning ? 'Dark' : 'Lit') + ' in ' + remaining(Math.max(0, r().h.until - now())) :
                (r().h.burning ? 'Lit ' : 'Dark ') + remaining(Math.max(0, now() - r().h.began))}</span>
            </div>
            <div class="ur-hulls">
              <div><b>They know us</b><span>{Math.round(gauges().trail)}% <i data-up={r().trail > 0}>{signed(r().trail)}/h</i></span>
                <meter aria-label="What they know of our track" min={0} max={100} value={gauges().trail} /></div>
              <div><b>We know them</b><span>{Math.round(gauges().fix)}%</span>
                <meter aria-label="What we know of them" min={0} max={100} value={gauges().fix} /></div>
            </div>
            <Show when={!briefing(r())}>
              <button class="ur-report" aria-label="Read the watch log" aria-haspopup="dialog" onClick={() => openLog(true)} data-alert={r().seen}>
                <Icon name="ledger" size={16} /><span role="status">{counsel()?.text}</span>
                <Glyph name="right" size={14} />
              </button>
            </Show>
          </header>
          <Show when={briefing(r())} fallback={<>
            <Watch r={r()} now={now()} />
            <aside class="ur-panel" aria-label="Watch orders">
              <div class="ur-hub" data-berthed data-open={expanded()}>
                <ShipKey open={expanded()} toggle={() => setExpanded(v => !v)} controls="ur-orders" hull={hull()} fuel={tank()} />
                <div id="ur-orders" inert={!expanded()}>
                  <nav class="ur-outer" aria-label="Orders" data-seats={seats()}>
                    <button class={r().dark ? 'uh-open' : 'ur-quiet'} data-urgent={meant('seal', 'open')} data-meant={meant('seal', 'open')}
                      disabled={!!hold(r().h.dark ? 'open' : 'seal')} onClick={() => give(r().h.dark ? 'open' : 'seal')}>
                      <EncounterPod instrument={r().h.dark ? 'vent' : 'seal'} />
                      <span>{r().h.dark ? 'Open' : 'Seal'}<small>{hold(r().h.dark ? 'open' : 'seal') ?? 'Radiators'}</small></span>
                    </button>
                    <button class="ur-quiet" data-meant={meant('jet')} disabled={!!hold('jet')} onClick={() => give('jet')}>
                      <EncounterPod instrument="starboard" />
                      <span>Cold jet<small>{hold('jet') ?? (r().seen ? 'They’d see it' : r().h.jets + ' of 2')}</small></span>
                    </button>
                    <button disabled={!!hold('decoy')} onClick={() => give('decoy')}>
                      <EncounterPod instrument="decoy" />
                      <span>Decoy<small>{r().h.decoy ? remaining(Math.max(0, r().h.decoy! - now())) : hold('decoy') ?? game().bench.decoys + ' aboard'}</small></span>
                    </button>
                    <Show when={game().equipment?.drone}>
                      <button disabled={!!hold('scout')} onClick={() => give('scout')}>
                        <EncounterPod instrument="drone" />
                        <span>Scout<small>{r().scouted ? 'Watching' : r().h.scout ? 'On its way' : hold('scout') ?? 'Launch'}</small></span>
                      </button>
                    </Show>
                    <Show when={game().equipment?.pulse}>
                      <button class="ur-radio" disabled={!!hold('pulse')} onClick={() => give('pulse')}>
                        <EncounterPod instrument="pulse" />
                        <span>Pulse<small>{hold('pulse') === 'Recharging' ? remaining(rechargeIn(game(), now())) : 'They’d hear'}</small></span>
                      </button>
                    </Show>
                  </nav>
                  <nav class="ur-inner" aria-label="Watch tools">
                    <button class="uh-crew" aria-pressed={r().h.crew ? 'true' : 'false'} disabled={!!hold('crew')} onClick={() => give('crew')}
                      title={hold('crew') ?? 'Give Tactical the radiators'} aria-label="Give Tactical the radiators">
                      <Icon name="crew" /><small>Crew</small>
                    </button>
                    <button aria-pressed={outside() ? 'true' : 'false'} onClick={() => show(!outside())}
                      title={outside() ? 'Back to the chart' : 'Look at our ship'} aria-label={outside() ? 'Back to the chart' : 'Look at our ship'}>
                      {outside() ? <Glyph name="orbit" /> : <Icon name="wren" />}<small>{outside() ? 'Chart' : 'Ship'}</small>
                    </button>
                    <button class="uh-play" onClick={() => props.deck.pause(!paused())} title={paused() ? 'Run the clock' : 'Pause'} aria-label={paused() ? 'Run the clock' : 'Pause'}>
                      {paused() ? <PlayIcon /> : <PauseIcon />}
                    </button>
                    <button aria-pressed={r().h.fast ? 'true' : 'false'} onClick={() => give('fast')} title="Three times as fast" aria-label="Three times as fast">
                      <Glyph name="faster" /><small>×3</small>
                    </button>
                    <button onClick={() => setZoom(z => (z === 1 ? 1.7 : z > 1 ? 0.6 : 1))} disabled={outside()} title="Zoom" aria-label="Zoom">
                      <Glyph name="focus" /><small>Zoom</small>
                    </button>
                  </nav>
                  <div class="ur-wings">
                    <span><small>Heat bank</small><b data-low={gauges().bank > 80}>{Math.round(gauges().bank)}%</b></span>
                    <span><small>Our heat shows</small><b>{km(Math.round(r().signature / 100) * 100)}</b></span>
                  </div>
                </div>
              </div>
            </aside>
          </>}>
            <div class="ur-result uh-brief">
              <header><Pip /><h3>Somebody’s behind us</h3></header>
              <p>One burn, a long way back. That’s how you follow a ship: burn to close in, then cut the drive and listen for our heat.</p>
              <ul>
                <li><i data-ink="seal" /><b>They listen</b><span>Seal the radiators. The bank holds {sealedFor(game())} hours of heat.</span></li>
                <li><i data-ink="open" /><b>They burn</b><span>Open them. Behind their own plume they can’t see ours.</span></li>
              </ul>
              <button class="ur-primary" onClick={() => begin(false)}>Take the watch <Glyph name="right" /></button>
              <Show when={mateAt(game(), 'tactical')}>{mate =>
                <button onClick={() => begin(true)}><Icon name="crew" size={17} /> Give {mate().name} the radiators</button>
              }</Show>
            </div>
          </Show>
          <dialog ref={details} class="ur-confirm" aria-labelledby="uh-title" onCancel={() => openLog(false)}>
            <header>
              <h3 id="uh-title">The watch log</h3>
              <button aria-label="Back to the watch" onClick={() => openLog(false)}><Glyph name="close" /></button>
            </header>
            <p class="ur-tip">{counsel()?.text}</p>
            <Show when={r().habit}>{habit =>
              <p><b>{r().h.meeting.raider}.</b> {habit().words} {raiders.find(x => x.name === r().h.meeting.raider)?.word}</p>
            }</Show>
            <p>Our heat shows to {km(r().signature)}. With their drive cold they read it to {km(r().reach)}.
              <Show when={game().hunt?.dark}> The bank runs over in {remaining(r().bankIn)}.</Show></p>
            <ol><For each={r().h.log}>{entry => <li><small>{Math.max(0, Math.round((entry.at - r().h.since) / HOUR))} h</small> {entry.text}</li>}</For></ol>
          </dialog>
        </>;
      }}</Show>
    </dialog>
  );
}

/** The last hours of both sides, one above the other, and as much of the next few as we know. */
function Watch(props: { r: Reading; now: number }) {
  const lanes = createMemo(() => {
    const { h } = props.r;
    const marks = [...h.marks, { at: props.now, burning: h.burning, dark: h.dark, trail: h.trail }];
    const spans: { from: number; to: number; burning: boolean; dark: boolean }[] = [];
    for (let i = 0; i + 1 < marks.length; i++) {
      const { burning, dark } = marks[i], last = spans.at(-1);
      if (last && last.burning === burning && last.dark === dark) last.to = marks[i + 1].at;
      else spans.push({ from: marks[i].at, to: marks[i + 1].at, burning, dark });
    }
    return spans.filter(s => s.to > props.now - PAST * HOUR);
  });
  const x = (at: number) => Math.max(0, Math.min(100, ((at - props.now) / HOUR + PAST) * 100 / (PAST + AHEAD)));
  const width = (from: number, to: number) => Math.max(0, x(to) - x(from));
  const full = () => props.now + props.r.bankIn - Math.max(0, props.now - props.r.h.at);
  return (
    <figure class="uh-watch" role="img" aria-label={'They are ' + (props.r.h.burning ? 'burning' : 'listening') + '. Our radiators are ' + (props.r.dark ? 'sealed' : 'open') + '.'}>
      <b>They</b>
      <svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
        <For each={lanes()} keyed={false}>{span =>
          <rect x={x(span().from)} width={width(span().from, span().to)} y={span().burning ? 0 : 5} height={span().burning ? 12 : 7} fill={span().burning ? '#ffc36b' : '#6f62a8'} />
        }</For>
        <Show when={props.r.turnIn !== undefined}>
          <rect x={x(props.now)} width={width(props.now, props.r.h.until)} y={props.r.h.burning ? 0 : 5} height={props.r.h.burning ? 12 : 7}
            fill={props.r.h.burning ? '#ffc36b' : '#6f62a8'} opacity=".42" />
        </Show>
      </svg>
      <b>We</b>
      <svg viewBox="0 0 100 12" preserveAspectRatio="none" aria-hidden="true">
        <For each={lanes()} keyed={false}>{span =>
          <rect x={x(span().from)} width={width(span().from, span().to)} y={span().dark ? 5 : 0} height={span().dark ? 7 : 12}
            fill={span().dark ? '#8c9097' : span().burning ? '#ffc36b' : '#ff8a70'} />
        }</For>
        <Show when={props.r.dark}>
          <rect x={x(props.now)} width={width(props.now, full())} y="5" height="7" fill="#8c9097" opacity=".42" />
        </Show>
      </svg>
      <i class="uh-now" />
      <small>{PAST} h ago</small>
      <small>Now</small>
      <small>+{AHEAD} h</small>
    </figure>
  );
}
