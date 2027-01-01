import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import { ShipKey } from '~/components/ship/AdmiralDock';
import { DeckIcon } from '~/components/ship/deck-icons';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { useDeckWord } from '~/components/ship/deck-words';
import { modalBack } from '~/components/ship/voyage-history';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { actionPlot, zoomTo } from '~/engine/uncharted/skirmish-chart';
import { sourceInk } from '~/lib/flight/orbit-sensors';
import { partReach, tacticalReach } from '~/lib/flight/ranges';
import { distressRoutes, patrolRoutes } from '~/lib/uncharted/distress';
import { km, rechargeIn } from '~/lib/uncharted/equipment';
import { remaining } from '~/lib/uncharted/port-clock';
import { answers, LIMP_HULL, payToll, run, salvageFor } from '~/lib/uncharted/raiders';
import { order, skirmish, type Order, type Picture } from '~/lib/uncharted/skirmish';
import { counsel, inTime, slipOdds } from '~/lib/uncharted/skirmish-advice';
import { cr, type Did, type Game } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { EncounterPod } from './EncounterPod';
import { holdDialog } from './held-dialog';
import { Icon } from './icons';
import { Pip } from './Pip';
import { usePlay, type Ui } from './play';
import './raider-orbit.css';

const eta = (s: number) => s >= 86400 ? (s / 86400).toFixed(1) + ' d' : remaining(s);
const crossing = (offset: number) => Math.abs(offset).toFixed(2) + ' km' + (offset < 0 ? ' port' : offset > 0 ? ' starboard' : '');
const timer = (seconds: number) => [Math.floor(seconds / 60), Math.floor(seconds % 60)]
  .map(n => String(n).padStart(2, '0')).join(':');

export function RaiderOrbit(props: { deck: DeckFrame; ui: Ui; answer: (move: (g: Game) => Did) => void }) {
  const { game, act, now, fuel } = usePlay(() => props.deck, () => props.ui);
  const [radioOnly, setRadioOnly] = createSignal(false);
  const sky = createMemo(() => {
    const s = props.deck.status();
    const masks = s.watch?.masks ?? [];
    const stations = distressRoutes(s.jd, s.state.position, s.bodies, masks);
    const routes = radioOnly() ? stations : patrolRoutes(game(), stations, masks);
    return { masks, drone: s.watch?.drone, routes };
  });
  const picture = createMemo(() => skirmish(game(), sky(), now()));
  type Detail = 'run' | 'pay' | 'log' | 'help';
  const [dialog, open] = createSignal<Detail>();
  const [drop, setDrop] = createSignal(0);
  const [zoom, setZoom] = createSignal(zoomTo(1));
  const [busy, setBusy] = createSignal(false);
  const [auto, setAuto] = createSignal(false);
  // The first raider she ever meets: Pip lays out the ways past them, then keeps the word on the chart.
  const first = () => game().tally.meetings === 0;
  const [alone, setAlone] = createSignal(false);
  const briefing = (p: Picture) => first() && !alone() && p.early && !p.done && !p.t.elapsed && !p.t.distress && !p.t.drift;
  const stranger = (p: Picture) => (p.early || p.t.escape === 'slipped') && !game().meeting?.known;
  const word = createMemo(() => {
    const p = picture();
    return p && !p.done ? counsel(p, sky().routes) : undefined;
  });
  /** The key that does what Pip says, lit while she is new to this. */
  const meant = (key: Order) => first() && !busy() && !auto() && word()?.order === key;
  // Waiting is one press: the clock runs on by itself and stops as soon as something happens.
  const runsOn = (p: Picture) => !p.close && !p.incoming && !!p.gunHold;
  const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  function scaleTo(to: number) {
    setZoom(zoomTo(to, performance.now(), reduced() ? undefined : zoom()));
  }
  const terms = createMemo(() => answers(game(), drop())!);
  const loose = () => game().hold.reduce((n, lot) => n + (lot.job ? 0 : lot.pods), 0);
  let panel!: HTMLDialogElement;
  let details!: HTMLDialogElement;
  let delay: number | undefined;
  let last: { picture: Picture; action: Order; start: number; duration: number } | undefined;

  onSettled(() => {
    const letGo = holdDialog(panel);
    const deck = props.deck;
    const stop = () => { if (document.hidden) setAuto(false); };
    document.addEventListener('visibilitychange', stop);
    return () => {
      clearTimeout(delay);
      document.removeEventListener('visibilitychange', stop);
      deck.watchAction();
      letGo();
    };
  });
  createEffect(
    () => ({ g: game(), p: picture(), at: now(), scale: zoom(), deck: props.deck }),
    ({ g, p, at, scale, deck }) => {
      if (p) deck.watchAction(actionPlot(g, p, at, last?.picture, last?.action, last?.start ?? 0, last?.duration ?? 0, scale));
    },
  );

  // A native subdialog keeps focus off the live orders and restores it
  // to the opener on Back or Escape.
  createEffect(
    () => dialog(),
    view => {
      if (!view) return;
      details.showModal();
      const release = modalBack(details, () => open(undefined));
      return () => { details.close(); release(); };
    },
  );

  function issue(action: Order) {
    const staticSky = sky(), staticTime = now();
    return (g: Game) => order(g, action, staticSky, staticTime);
  }
  function move(action: Order) {
    const before = picture();
    if (!before || before.done || busy()) return;
    // A quick pause and restart must cancel the pending auto step.
    clearTimeout(delay);
    const duration = reduced() ? 0 : action === 'radar' || action === 'cold' ? 320 : 960;
    last = { picture: before, action, start: performance.now(), duration };
    if (!act(issue(action), true)) {
      last = undefined;
      setAuto(false);
      return;
    }
    open(undefined);
    setBusy(true);
    delay = window.setTimeout(() => {
      setBusy(false);
      const after = picture();
      // With help on the way there is only waiting to do, the first time: a word on the radio does not stop the clock.
      const waits = first() && !!after?.t.distress && word()?.order === 'advance';
      const news = !!after && (before.early !== after.early || (before.replyIn && !after.replyIn) || (before.arrivalIn && !after.arrivalIn) ||
        (!before.report && after.report) || after.t.distance >= before.t.distance);
      if (!auto() || !after || after.done || (news && !waits) ||
          (!before.patrol?.fire && after.patrol?.fire) || after.incoming || after.close || !after.gunHold ||
          (!after.missileHold && before.missileHold)) {
        setAuto(false);
        return;
      }
      delay = window.setTimeout(() => { if (auto() && !document.hidden) move('advance'); }, 360);
    }, duration);
  }
  function toggle() {
    setAuto(!auto());
    if (!auto()) move('advance');
  }
  function show(view: Detail) {
    setAuto(false);
    open(view);
  }
  function advice(p: Picture) {
    if (p.t.escape) return 'Return to the planned crossing. No toll or salvage.';
    if (p.done) return p.won ? 'The raider is breaking off.' : 'The tug will meet us at port.';
    return word()!.text;
  }

  function aim(reason: string | undefined, chance: number) {
    if (!reason) return chance + '% hit';
    return reason === 'Out of range' ? 'Too far' : reason.endsWith('blocks fire') ? 'Blocked' : reason;
  }
  // Keep the immediate decision on the chart and the full account in the log.
  function headline(p: Picture) {
    if (p.done) return p.t.log[0];
    if (first()) return word()!.text;
    if (p.incoming) return 'Missiles inbound · ' + (p.cover ? p.cover + ' covering' : 'Evade or lose 8 hull');
    if (p.patrol && !p.t.patrolHit) {
      if (p.arrivalIn) return p.patrol.ship + ' inbound · ' + km(p.patrol.distance) + ' · ' + timer(p.arrivalIn);
      if (p.patrol.fire) return p.patrol.ship + ' in range · Advance for support fire';
      return p.patrol.ship + ' on station · ' + (p.early ? 'Holding fire' : 'Covering');
    }
    if (p.early && !p.t.distress) {
      if (p.t.drift) return p.drift.charges ? 'Cold thrusters · ' + p.drift.impulse.toFixed(2) + ' m/s per jet' : 'Jets spent · Coast to intercept';
      if (p.pulseLeft) return 'Pulse active · ' + timer(p.pulseLeft) + ' until silent';
      return word()!.text;
    }
    return p.t.log[0];
  }

  // WebKit can keep the previous arc after a middle key is replaced.
  // Change the count with the order, before the next tap.
  function seats(p: Picture) {
    if (p.early) return p.t.distress ? 2 : p.t.drift ? 4 : 3;
    const fit = game().equipment;
    return 3 + Number(!!fit?.drone) + Number(!!fit?.pulse) + Number(!!fit?.rack);
  }
  const [expanded, setExpanded] = createSignal(true);
  const hull = () => game().hull * 100 / sheet(game()).hullPoints;
  const tank = () => fuel() * 100 / sheet(game()).tankKg;
  function fold() {
    setAuto(false);
    setExpanded(v => !v);
  }

  useDeckWord('raid');
  useDeckWord('berthed', () => { const p = picture(); return p && !p.done && !briefing(p); });
  return (
    <dialog class="uc-raid" ref={panel} aria-label="Raider encounter in Orbit"
      onCancel={e => { if (e.target === panel) { e.preventDefault(); setAuto(false); } }}
      onKeyDown={e => e.stopPropagation()}>
      <Show when={picture()}>{pic => <>
        <header class="ur-head" data-danger={!pic().early && !pic().done} data-clear={pic().done && !pic().lost}>
          <div class="ur-contact">
            <div class="ur-emblem" aria-hidden="true">
              <Show when={!pic().done || pic().lost} fallback={<Glyph name="shield" size={24} />}>
                <Show when={pic().early} fallback={<Icon name="raider" size={26} />}>
                  <DeckIcon name="radar" size={26} />
                </Show>
              </Show>
            </div>
            <div>
              <small>{pic().done ? (pic().lost ? 'Hull critical' : 'Contact clear') : pic().early ? 'Passive watch' : 'Raider intercept'}</small>
              <h2>{stranger(pic()) ? 'Unknown courier' : pic().raider.name}</h2>
            </div>
          </div>
          <Show when={!pic().t.escape}>
            <div class="ur-signal" style={{ '--signal': sourceInk[pic().report?.source ?? 'Radar'] }}>
              <Glyph name="signal" size={15} />
              <strong>{pic().report?.via ? pic().report!.via + ' radar' :
                pic().early && pic().report?.source === 'Infrared' ? 'Passive IR' : pic().report?.source ?? 'Bearing only'}</strong>
              <span>{pic().report ? (pic().early ? '~' : '') + km(pic().t.distance) + ' · ' + pic().step.speed.toFixed(1) + ' km/s' : 'Silent courier'}</span>
            </div>
          </Show>
          <Show when={pic().early && !pic().done}>
            <div class="ur-intercept">
              <span>Intercept in <b>{timer(pic().step.toContact)}</b></span>
              <Show when={pic().t.drift || !expanded()}><span>IR signature <b>{km(pic().signature)}</b></span></Show>
            </div>
          </Show>
          <Show when={!pic().early && !pic().t.escape}>
            <div class="ur-hulls">
              <div><b>{game().name}</b><span>{game().hull} / {sheet(game()).hullPoints}</span>
                <meter aria-label="Own hull" min={0} max={sheet(game()).hullPoints} value={game().hull} /></div>
              <div><b>{pic().raider.name}</b><span>{pic().t.hull} / {pic().raider.hull}</span>
                <meter aria-label="Raider hull" min={0} max={pic().raider.hull} value={pic().t.hull} /></div>
            </div>
          </Show>
          <Show when={!pic().early && !pic().done}>
            <button class="ur-fit" title="Fit encounter" aria-label="Fit" onClick={() => scaleTo(1)}><Glyph name="focus" /></button>
          </Show>
          <Show when={!briefing(pic())}>
            <button class="ur-report" aria-label="Read encounter report" aria-haspopup="dialog" onClick={() => show('log')}
              data-alert={pic().incoming || pic().lost}>
              <Icon name="ledger" size={16} /><span role="status">{headline(pic())}</span>
              <Glyph name="right" size={14} />
            </button>
          </Show>
        </header>
        <Show when={pic().done} fallback={<Show when={!briefing(pic())} fallback={
          <div class="ur-result uh-brief ur-ways">
            <header><Pip /><h3>They’ve found our track</h3></header>
            <p>{stranger(pic()) ? 'An unknown courier' : pic().raider.name} reaches us in {Math.floor(pic().step.toContact / 60)} minutes and will ask for {cr(terms().toll)}. We have time to choose.</p>
            <Show when={inTime(pic(), sky().routes)}>{route =>
              <button class="ur-primary" onClick={() => move(route().channel)}>
                <Glyph name="signal" size={18} /><b>Call {route().ship}</b><small>Beside us in {Math.ceil(route().arrival / 60)} minutes. No toll, no salvage.</small>
              </button>
            }</Show>
            <button class={inTime(pic(), sky().routes) ? undefined : 'ur-primary'} disabled={!!pic().pulseLeft} onClick={() => move('cold')}>
              <Glyph name="moon" size={18} /><b>Go cold</b><small>{slipOdds(pic())}% to slip past them on two quiet jets.</small>
            </button>
            <button onClick={() => setAlone(true)}><DeckIcon name="ship" size={18} /><b>Leave them to me</b><small>All orders. We can still fight, run or pay.</small></button>
          </div>
        }>
          <aside class="ur-panel" aria-label="Encounter orders" aria-busy={busy() ? 'true' : 'false'}>
            <div class="ur-hub" data-berthed data-open={expanded()}>
              <ShipKey open={expanded()} toggle={fold} controls="ur-orders" hull={hull()} fuel={tank()} />
              <div id="ur-orders" inert={!expanded()}>
                <nav class="ur-outer" aria-label="Flight orders" data-seats={seats(pic())}>
                  <Show when={pic().early}>
                    <button class="ur-radio" data-meant={meant('guard') || meant('navy')} onClick={() => pic().t.distress ? show('log') : show('help')}
                      disabled={busy()} aria-haspopup="dialog" aria-label={pic().t.distress ? undefined : 'Call for help'}>
                      <EncounterPod instrument="radio" />
                      <span>{pic().t.distress ? pic().replyIn ? 'Reply' : pic().arrivalIn ? 'Arrival' : 'Patrol' : 'SOS'}
                        <Show when={pic().t.distress}><small>{pic().replyIn ? timer(pic().replyIn!) : pic().arrivalIn ? eta(pic().arrivalIn!) : 'On station'}</small></Show>
                      </span>
                    </button>
                    <Show when={!pic().t.distress}>
                      <Show when={pic().t.drift} fallback={
                        <button class="ur-quiet" data-meant={meant('cold')} disabled={busy() || auto() || !!pic().pulseLeft}
                          title="Cut drive and radar" onClick={() => move('cold')}>
                          <EncounterPod instrument="cold" /><span>Go cold</span>
                        </button>
                      }>
                        <For each={['port', 'starboard'] as const}>{side =>
                          <button class="ur-quiet" data-meant={meant(side)} disabled={busy() || auto() || !pic().drift.charges} onClick={() => move(side)}>
                            <EncounterPod instrument={side} />
                            <span>{side === 'port' ? 'Port' : 'Starboard'}
                              <small>{pic().drift.charges ? pic().drift[side].chance + '% to slip' : 'Spent'}</small>
                            </span>
                          </button>
                        }</For>
                      </Show>
                    </Show>
                    <button data-meant={meant('advance') && !runsOn(pic())} disabled={busy() || auto()} onClick={() => move('advance')}>
                      <EncounterPod instrument="advance" />
                      <span>{pic().t.drift ? 'Coast' : 'Advance'}<small>{timer(pic().step.dt)}</small></span>
                    </button>
                  </Show>
                  <Show when={!pic().early}>
                    <button disabled={busy() || auto()} aria-pressed={game().radar ? 'true' : 'false'} onClick={() => move('radar')}>
                      <EncounterPod instrument="radar" />
                      <span>Radar {game().radar ? 'on' : 'off'}<small>{km(pic().radar)}</small></span>
                    </button>
                    <Show when={game().equipment?.pulse}>
                      <button disabled={busy() || auto() || !pic().pulseReady} onClick={() => move('pulse')}>
                        <EncounterPod instrument="pulse" />
                        <span>Pulse<small>{pic().pulseLeft ? timer(pic().pulseLeft) : pic().pulseReady ? 'Sweep' : remaining(rechargeIn(game(), now()))}</small></span>
                      </button>
                    </Show>
                    <Show when={game().equipment?.drone}>
                      <button disabled={busy() || auto() || !pic().droneReady} onClick={() => move('launch')}>
                        <EncounterPod instrument="drone" />
                        <span>Drone<small>{pic().droneReady ? 'Launch' : pic().spotted ? 'Spotting' : pic().droneLinked ? 'Linked' : 'Away'}</small></span>
                      </button>
                    </Show>
                    <button class="ur-fire" data-meant={meant('gun')} title={km(pic().gun.km)} disabled={busy() || auto() || !!pic().gunHold} onClick={() => move('gun')}>
                      <EncounterPod instrument="gun" />
                      <span>{game().equipment?.rail ? 'Fire rail' : 'Fire gun'}<small>{aim(pic().gunHold, pic().gunChance)}</small></span>
                    </button>
                    <Show when={game().equipment?.rack}>
                      <button class="ur-fire" data-meant={meant('salvo')} disabled={busy() || auto() || !!pic().missileHold} title={km(tacticalReach.missile)}
                        onClick={() => move('salvo')}>
                        <EncounterPod instrument="salvo" />
                        <span>Salvo ×{game().salvos ?? 0}<small>{aim(pic().missileHold, pic().missileChance)}</small></span>
                      </button>
                    </Show>
                    <button class="ur-quiet" data-meant={meant('evade')} data-urgent={pic().incoming && !pic().cover}
                      disabled={busy() || auto() || (!pic().incoming && !pic().close)} onClick={() => move('evade')}>
                      <EncounterPod instrument="evade" />
                      <span>Evade<small>{game().bench.decoys && (pic().close || (!pic().cover)) ? game().bench.decoys + ' decoys' : 'Turn away'}</small></span>
                    </button>
                  </Show>
                </nav>
                <nav class="ur-inner" aria-label="Encounter tools">
                  <button title="Zoom out" aria-label="Zoom out" disabled={zoom().to >= 4}
                    onClick={() => scaleTo(zoom().to < 1 ? 1 : zoom().to * 2)}><Glyph name="minus" /></button>
                  <Show when={pic().early} fallback={
                    <button class="ur-call" aria-label={pic().t.distress ? 'Distress call status' : 'Call for help'}
                      title={pic().t.distress ? pic().t.distress!.ship : 'Call for help'} disabled={busy()}
                      onClick={() => show(pic().t.distress ? 'log' : 'help')}>
                      <Glyph name="signal" size={16} /><small>{pic().t.distress ? pic().replyIn ? timer(pic().replyIn!) : pic().arrivalIn ? eta(pic().arrivalIn!) : 'Here' : 'SOS'}</small>
                    </button>
                  }>
                    <button title="Fit encounter" aria-label="Fit" onClick={() => scaleTo(1)}><Glyph name="focus" /></button>
                  </Show>
                  <button title="Zoom in" aria-label="Zoom in" disabled={zoom().to < 1}
                    onClick={() => scaleTo(Math.max(0.75, zoom().to / 2))}><Glyph name="plus" /></button>
                  <Show when={pic().early} fallback={
                    <button class="ur-step" data-meant={meant('advance') && !runsOn(pic())} disabled={busy() || auto()} onClick={() => move('advance')}
                      aria-label={(pic().close ? 'Hold fire' : 'Advance') + ' · ' + timer(pic().step.dt)}
                      title={pic().close ? 'Hold fire' : 'Advance'}>
                      <Glyph name="faster" size={16} /><small>{timer(pic().step.dt)}</small>
                    </button>
                  }>
                    <button aria-label="Encounter log" title="Encounter log" aria-haspopup="dialog"
                      onClick={() => show('log')}><Icon name="ledger" /></button>
                  </Show>
                  <button data-meant={meant('advance') && runsOn(pic())} disabled={!auto() && (busy() || !runsOn(pic()))}
                    title={auto() ? 'Pause' : 'Auto advance'} aria-label={auto() ? 'Pause' : 'Auto advance'}
                    aria-pressed={auto() ? 'true' : 'false'} onClick={toggle}>
                    {auto() ? <PauseIcon /> : <PlayIcon />}
                  </button>
                </nav>
                <div class="ur-vitals">
                  <Show when={pic().t.drift} fallback={
                    <><span>Hull<b data-low={hull() < 30}>{Math.round(hull())}%</b></span>
                      <span>Fuel<b data-low={tank() < 15}>{Math.round(tank())}%</b></span></>
                  }>
                    <div class="ur-track" aria-hidden="true">
                      <i style={{ left: Math.max(4, Math.min(96, 50 + 16 * pic().drift.coast.miss)) + '%' }}>
                        <DeckIcon name="ship" size={15} />
                      </i>
                    </div>
                  </Show>
                </div>
                <div class="ur-wings">
                  <Show when={pic().early} fallback={
                    <>
                      <button disabled={busy()} onClick={() => show('run')}><Glyph name="route" size={16} />Run · {Math.round(terms().run * 100)}%</button>
                      <button disabled={busy()} onClick={() => show('pay')}><Icon name="purse" size={17} />Pay · {cr(terms().toll)}</button>
                    </>
                  }>
                    <span><small>T+{timer(pic().t.elapsed)}</small>{pic().t.drift ? pic().drift.charges + '/2 jets' : busy() ? 'Resolving' : auto() ? 'Closing' : 'Paused'}</span>
                    <span><Show when={pic().t.drift} fallback={<><small>IR signature</small>{km(pic().signature)}</>}>
                      <small>{crossing(pic().drift.coast.miss)}</small>{pic().drift.coast.chance}% to slip
                    </Show></span>
                  </Show>
                </div>
              </div>
            </div>
          </aside>
        </Show>}>
          <div class="ur-result">
            <h3>{pic().t.escape === 'slipped' ? 'Intercept avoided' : pic().t.escape ? 'Help received' : pic().won ? 'Lane clear' : 'Limping home'}</h3>
            <p>{pic().t.startedHull - game().hull} hull lost · {pic().t.escape ? 'All cargo safe' : pic().won
              ? cr(salvageFor(game(), game().meeting!.id)) + ' salvage'
              : 'Half your own cargo taken. Contract freight is safe.'}</p>
            <button class="ur-primary" disabled={busy()} onClick={() => props.answer(issue('finish'))}>
              Resume crossing <Glyph name="right" />
            </button>
          </div>
        </Show>
        <dialog ref={details} class="ur-confirm" aria-labelledby="ur-title" onCancel={() => open(undefined)}>
          <header>
            <h3 id="ur-title">{dialog() === 'log' ? 'Encounter log' : dialog() === 'help' ? 'Call for help' :
              dialog() === 'run' ? 'Break contact' : 'Pay the toll'}</h3>
            <button aria-label="Back to Orbit" onClick={() => open(undefined)}><Glyph name="close" /></button>
          </header>
          <Show when={dialog() === 'log'}>
            <p class="ur-tip">{advice(pic())}</p>
            <Show when={pic().t.distress}>{call =>
              <Show when={call().patrol} fallback={
                <Show when={!pic().done}><p>{call().force} · {call().ship}<br />
                  {pic().replyIn ? 'Radio reply in ' + timer(pic().replyIn!) : 'Warning ignored'} · Arrival in {eta(pic().arrivalIn!)}</p></Show>
              }>{pair =>
                <p class="ur-cover">{call().force} · {pic().replyIn ? 'Reply in ' + timer(pic().replyIn!) :
                  pic().arrivalIn ? 'Inbound · ' + eta(pic().arrivalIn!) : 'On station'}<br />
                  {call().ship} · Radar &amp; rail · {km(tacticalReach.rail)}<br />
                  {pair().wing} · Missile defense</p>
              }</Show>
            }</Show>
            <Show when={!pic().early && !pic().t.escape} fallback={
              <p>Passive infrared estimates range from heat. No transponder reply. Each cold jet adds {pic().drift.impulse.toFixed(2)} m/s without lighting the drive.</p>
            }>
              <p>{pic().raider.word} {pic().raider.guns} guns · {pic().raider.drive} g. They retreat at {pic().breakAt} hull. We limp home at {LIMP_HULL}.</p>
              <p>Passive IR · {km(pic().ir)}<br />{pic().gun.label} · {km(pic().gun.km)}
                <Show when={game().equipment?.rack}><br />Missiles · {km(tacticalReach.missile)}</Show>
                <br />Automatic defense · {km(partReach.laser)}<br />Enemy guns · {km(partReach.chainGun)}</p>
              <Show when={pic().screen}>{esc =>
                <p class="ur-cover">{esc().lead} · Guns &nbsp; {esc().wing} · Defense</p>
              }</Show>
            </Show>
            <ol><For each={pic().t.log}>{entry => <li>{entry}</li>}</For></ol>
          </Show>
          <Show when={dialog() === 'help'}>
            <div class="ur-dispatch" role="group" aria-label="Type of help">
              <button aria-pressed={radioOnly() ? 'false' : 'true'} onClick={() => setRadioOnly(false)}><Glyph name="shield" size={16} /> Send patrol</button>
              <button aria-pressed={radioOnly() ? 'true' : 'false'} onClick={() => setRadioOnly(true)}><Glyph name="signal" size={16} /> Radio warning</button>
            </div>
            <p>One call. Broadcasting ends silent running and can draw missiles.</p>
            <Show when={sky().routes.length} fallback={<p>{radioOnly() ? 'No station has a clear link.' : 'No nearby patrol has a clear path. Try a radio warning.'}</p>}>
              <p class="ur-tip">{radioOnly() ? 'A station can challenge the raider over the radio. Help from port takes longer.' :
                'A pair already on the lane will join you. The lead fires on the raider. The wing covers incoming missiles.'}</p>
              <For each={sky().routes}>{route =>
                <button class="ur-station" data-meant={meant(route.channel)} data-channel={route.channel} onClick={() => move(route.channel)}>
                  <Show when={route.patrol} fallback={
                    <><b>{route.force} <span>{route.chance}% to deter</span></b>
                      <span>{route.ship} · {route.port}</span>
                      <small>Reply {timer(route.reply)} · Arrival {eta(route.arrival)}</small></>
                  }>{pair => <>
                    <b>{route.force} <span>ETA {timer(route.arrival)}</span></b>
                    <span>{route.ship} &amp; {pair().wing}</span>
                    <small>{route.channel === 'navy' ? 'Heavy rail' : 'Police cutters'} · Reply {timer(route.reply)}</small>
                  </>}</Show>
                </button>
              }</For>
            </Show>
          </Show>
          <Show when={dialog() === 'run'}>
            <p>Getting clear costs the pods you drop and one available decoy. If caught, lose 12–21 hull and a third of your own remaining cargo.</p>
            <Show when={loose()}>
              <label>Drop {drop()} of {loose()} personal pods
                <input type="range" min="0" max={loose()} value={drop()} onInput={e => setDrop(Number(e.currentTarget.value))} />
              </label>
            </Show>
            <For each={terms().runParts}>{part => <p class="ur-part">{part[0]} <b>{part[1] > 0 ? '+' : ''}{part[1]}</b></p>}</For>
            <button class="ur-primary" onClick={() => { const pods = drop(); props.answer(g => run(g, pods)); }}>Run now · {Math.round(terms().run * 100)}%</button>
          </Show>
          <Show when={dialog() === 'pay'}>
            <p>Purse · {cr(game().purse)}. {terms().canPay ? 'They take the toll and leave.' : 'They take your entire purse and half your personal cargo.'}</p>
            <button class="ur-primary" onClick={() => props.answer(payToll)}>Pay now · {cr(Math.min(game().purse, terms().toll))}</button>
          </Show>
        </dialog>
      </>}</Show>
    </dialog>
  );
}
