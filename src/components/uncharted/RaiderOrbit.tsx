import { For, Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph, PauseIcon, PlayIcon } from '~/components/ui/icons';
import { actionPlot } from '~/engine/uncharted/skirmish-chart';
import { sourceInk } from '~/lib/flight/orbit-sensors';
import { partReach, tacticalReach } from '~/lib/flight/ranges';
import { km, rechargeIn } from '~/lib/uncharted/equipment';
import { remaining } from '~/lib/uncharted/port-clock';
import { answers, LIMP_HULL, payToll, run, salvageFor } from '~/lib/uncharted/raiders';
import { order, skirmish, type Order, type Picture } from '~/lib/uncharted/skirmish';
import { cr, type Did, type Game } from '~/lib/uncharted/types';
import { sheet } from '~/lib/uncharted/upgrades';
import { Icon } from './icons';
import { usePlay, type Ui } from './play';
import './raider-orbit.css';

const timer = (seconds: number) => [Math.floor(seconds / 60), Math.floor(seconds % 60)]
  .map(n => String(n).padStart(2, '0')).join(':');

export function RaiderOrbit(props: { deck: DeckFrame; ui: Ui; answer: (move: (g: Game) => Did) => void }) {
  const { game, act, now } = usePlay(() => props.deck, () => props.ui);
  const sky = () => props.deck.status().watch ?? { masks: [] };
  const picture = createMemo(() => skirmish(game(), sky(), now()));
  const [dialog, open] = createSignal<'run' | 'pay' | 'log'>();
  const [drop, setDrop] = createSignal(0);
  const [zoom, setZoom] = createSignal(1);
  const [busy, setBusy] = createSignal(false);
  const [auto, setAuto] = createSignal(false);
  const terms = createMemo(() => answers(game(), drop())!);
  const loose = () => game().hold.reduce((n, lot) => n + (lot.job ? 0 : lot.pods), 0);
  let panel!: HTMLDialogElement;
  let delay: number | undefined;
  let last: { picture: Picture; action: Order; start: number; duration: number } | undefined;

  onSettled(() => {
    panel.showModal();
    const deck = props.deck;
    const stop = () => { if (document.hidden) setAuto(false); };
    document.addEventListener('visibilitychange', stop);
    return () => {
      clearTimeout(delay);
      document.removeEventListener('visibilitychange', stop);
      deck.watchAction();
      panel.close();
    };
  });
  createEffect(
    () => ({ g: game(), p: picture(), at: now(), scale: zoom(), deck: props.deck }),
    ({ g, p, at, scale, deck }) => {
      if (p) deck.watchAction(actionPlot(g, p, at, last?.picture, last?.action, last?.start ?? 0, last?.duration ?? 0, scale));
    },
  );

  function issue(action: Order) {
    const staticSky = sky(), staticTime = now();
    return (g: Game) => order(g, action, staticSky, staticTime);
  }
  function move(action: Order) {
    const before = picture();
    if (!before || before.done || busy()) return;
    const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : action === 'radar' ? 380 : 960;
    last = { picture: before, action, start: performance.now(), duration };
    if (!act(issue(action), true)) {
      last = undefined;
      setAuto(false);
      return;
    }
    setBusy(true);
    delay = window.setTimeout(() => {
      setBusy(false);
      const after = picture();
      if (!auto() || !after || after.done || after.incoming || after.close || after.t.distance >= before.t.distance || !after.gunHold ||
          (!before.report && after.report) || (!after.missileHold && before.missileHold)) {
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
  function show(view: 'run' | 'pay' | 'log') {
    setAuto(false);
    open(view);
  }
  function advice(p: Picture) {
    if (p.done) return p.won ? 'The raider is breaking off.' : 'The tug will meet us at port.';
    if (p.incoming) {
      if (p.screen || p.spotted) return (p.screen?.wing ?? 'Scout') + ' covers the second missile. You can fire.';
      return 'Evade to dodge the second missile. Otherwise expect 8 hull damage.';
    }
    if (p.blocked) return p.blocked + ' blocks the shot. Hold fire until the bearing clears.';
    if (!p.report) return 'Radar gets a fix but draws missiles. Stay quiet to wait for infrared.';
    if (!p.gunHold) return 'Fire to drive them off at ' + p.breakAt + ' hull.' + (p.close ? ' Their guns can hit us too.' : '');
    if (!p.missileHold) return 'Missile lock to ' + km(tacticalReach.missile) + '. Fire or save the salvo.';
    if (p.close) return 'Their guns can reach us first. Evade while they close.';
    return 'Advance to the next range. Active emissions can draw a missile attack.';
  }

  return (
    <dialog class="uc-raid" ref={panel} aria-label="Raider encounter in Orbit"
      onCancel={e => { e.preventDefault(); open(undefined); setAuto(false); }}
      onKeyDown={e => e.stopPropagation()}>
      <Show when={picture()}>{pic => <>
        <header class="ur-head" inert={!!dialog()}>
          <div><small><Icon name="raider" size={16} /> Raider intercept</small><h2>{pic().raider.name}</h2></div>
          <div class="ur-clock"><small>Orbit · T+{timer(pic().t.elapsed)}</small>
            <b>{busy() ? 'Resolving' : auto() ? 'Closing' : 'Orders paused'}</b></div>
        </header>
        <section class="ur-plot" aria-label="Orbital plot" inert={!!dialog()}>
          <div class="ur-signal" style={{ '--signal': sourceInk[pic().report?.source ?? 'Radar'] }}>
            <Glyph name="signal" size={16} />
            <strong>{pic().report?.source ?? 'Bearing only'}</strong>
            <span>{pic().report ? km(pic().t.distance) + ' · ' + pic().step.speed.toFixed(1) + ' km/s' : 'Silent courier'}</span>
          </div>
          <div class="ur-zoom">
            <button aria-label="Zoom out" disabled={zoom() >= 4} onClick={() => setZoom(v => v < 1 ? 1 : v * 2)}>−</button>
            <button onClick={() => setZoom(1)}>Fit</button>
            <button aria-label="Zoom in" disabled={zoom() < 1} onClick={() => setZoom(v => Math.max(0.75, v / 2))}>+</button>
          </div>
        </section>
        <aside class="ur-panel" inert={!!dialog()}>
          <div class="ur-hulls">
            <div><b>{game().name}</b><span>{game().hull} / {sheet(game()).hullPoints}</span>
              <meter aria-label="Own hull" min={0} max={sheet(game()).hullPoints} value={game().hull} /></div>
            <div><b>{pic().raider.name}</b><span>{pic().t.hull} / {pic().raider.hull}</span>
              <meter aria-label="Raider hull" min={0} max={pic().raider.hull} value={pic().t.hull} /></div>
          </div>
          <Show when={pic().screen}>{esc =>
            <div class="ur-cover"><Icon name="convoy" size={16} /> {esc().lead} · Guns &nbsp; {esc().wing} · Defense</div>
          }</Show>
          <article class="ur-log" aria-live="polite" data-alert={pic().incoming || pic().lost}>
            <button aria-label="Encounter log" onClick={() => show('log')}><Icon name="ledger" size={17} /></button>
            <b>{pic().t.log[0]}</b>
            <p>{advice(pic())}</p>
          </article>
          <Show when={!pic().done} fallback={
            <div class="ur-result">
              <h3>{pic().won ? 'Lane clear' : 'Limping home'}</h3>
              <p>{pic().t.startedHull - game().hull} hull lost · {pic().won
                ? cr(salvageFor(game(), game().meeting!.id)) + ' salvage'
                : 'Half your own cargo taken. Contract freight is safe.'}</p>
              <button class="ur-primary" disabled={busy()} onClick={() => props.answer(issue('finish'))}>
                Resume crossing <Glyph name="right" />
              </button>
            </div>
          }>
            <section class="ur-group">
              <h3>Tracking <span>Passive IR · {km(pic().ir)}</span></h3>
              <div class="ur-row">
                <button disabled={busy() || auto()} aria-pressed={game().radar ? 'true' : 'false'} onClick={() => move('radar')}>
                  <b><Glyph name="radar" /> Radar {game().radar ? 'on' : 'off'}</b><small>{km(pic().radar)}</small>
                </button>
                <Show when={game().equipment?.pulse}>
                  <button disabled={busy() || auto() || !pic().pulseReady} onClick={() => move('pulse')}>
                    <b>Pulse</b><small>{pic().pulseLeft ? timer(pic().pulseLeft) : pic().pulseReady ? 'Sweep' : remaining(rechargeIn(game(), now()))}</small>
                  </button>
                </Show>
                <Show when={game().equipment?.drone}>
                  <button disabled={busy() || auto() || !pic().droneReady} onClick={() => move('launch')}>
                    <b>Drone</b><small>{pic().droneReady ? 'Launch' : pic().spotted ? 'Spotting' : pic().droneLinked ? 'Linked' : 'Away'}</small>
                  </button>
                </Show>
              </div>
            </section>
            <section class="ur-group">
              <h3>Weapons <span>Enemy guns · {km(partReach.chainGun)} &nbsp; PD · {km(partReach.laser)}</span></h3>
              <div class="ur-row">
                <button class="ur-fire" disabled={busy() || auto() || !!pic().gunHold} onClick={() => move('gun')}>
                  <b>{game().equipment?.rail ? 'Fire rail' : 'Fire gun'} · {km(pic().gun.km)}</b>
                  <small>{pic().gunHold ?? pic().gunChance + '% hit'}</small>
                </button>
                <Show when={game().equipment?.rack}>
                  <button class="ur-fire" disabled={busy() || auto() || !!pic().missileHold} title={km(tacticalReach.missile)}
                    onClick={() => move('salvo')}>
                    <b>Salvo ×{game().salvos ?? 0}</b><small>{pic().missileHold ?? pic().missileChance + '% hit'}</small>
                  </button>
                </Show>
                <button class={{ 'ur-dodge': pic().incoming && !pic().spotted && !pic().screen }}
                  disabled={busy() || auto() || (!pic().incoming && !pic().close)} onClick={() => move('evade')}>
                  <b>Evade</b><small>{game().bench.decoys && (pic().close || (!pic().spotted && !pic().screen)) ? game().bench.decoys + ' decoys' : 'Turn away'}</small>
                </button>
              </div>
            </section>
            <div class="ur-row ur-time">
              <button class="ur-primary" disabled={busy() || auto()} onClick={() => move('advance')}>
                <Glyph name="faster" size={19} /> {pic().close ? 'Hold fire' : 'Advance'} · {timer(pic().step.dt)}
              </button>
              <button disabled={!auto() && (busy() || pic().close || pic().incoming || !pic().gunHold)}
                onClick={toggle}>{auto() ? <PauseIcon /> : <PlayIcon />} {auto() ? 'Pause' : 'Auto advance'}</button>
            </div>
            <div class="ur-row ur-exits">
              <button disabled={busy()} onClick={() => show('run')}>Run · {Math.round(terms().run * 100)}%</button>
              <button disabled={busy()} onClick={() => show('pay')}>Pay · {cr(terms().toll)}</button>
            </div>
          </Show>
        </aside>
        <Show when={dialog()}>
          <div class="ur-shade">
            <section class="ur-confirm" role="dialog" aria-label="Encounter details">
              <Show when={dialog() === 'log'}>
                <h3>Encounter log</h3>
                <p>{pic().raider.word} {pic().raider.guns} guns · {pic().raider.drive} g. Our laser automatically engages incoming missiles at {km(partReach.laser)}. They retreat at {pic().breakAt} hull. We limp home at {LIMP_HULL}.</p>
                <ol><For each={pic().t.log}>{entry => <li>{entry}</li>}</For></ol>
              </Show>
              <Show when={dialog() === 'run'}>
                <h3>Break contact</h3>
                <p>Getting clear costs the pods you drop and one available decoy. If caught, lose 12–21 hull and a third of your own remaining cargo.</p>
                <Show when={loose()}>
                  <label>Drop {drop()} of {loose()} personal pods
                    <input type="range" min="0" max={loose()} value={drop()} onInput={e => setDrop(Number(e.currentTarget.value))} />
                  </label>
                </Show>
                <For each={terms().runParts}>{part => <p>{part[0]} · {part[1] > 0 ? '+' : ''}{part[1]}</p>}</For>
                <button class="ur-primary" onClick={() => { const pods = drop(); props.answer(g => run(g, pods)); }}>Run now · {Math.round(terms().run * 100)}%</button>
              </Show>
              <Show when={dialog() === 'pay'}>
                <h3>Pay the toll</h3>
                <p>Purse · {cr(game().purse)}. {terms().canPay ? 'They take the toll and leave.' : 'They take your entire purse and half your personal cargo.'}</p>
                <button class="ur-primary" onClick={() => props.answer(payToll)}>Pay now · {cr(Math.min(game().purse, terms().toll))}</button>
              </Show>
              <button onClick={() => open(undefined)}>Back to Orbit</button>
            </section>
          </div>
        </Show>
      </>}</Show>
    </dialog>
  );
}
