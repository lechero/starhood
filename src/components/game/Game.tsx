import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph, PauseIcon } from '~/components/ui/icons';
import type { gameView } from '~/engine/game-view';
import { orbitalPort } from '~/engine/ship-ports';
import {
  advance,
  collect,
  launch,
  ports,
  ready,
  restore,
  saveKey,
  selectPort,
  training,
  upgrade,
  upgradeCost,
  type Mode,
  type Patrol,
} from '~/lib/game/patrol';
import { paths } from '~/router';
import { Credit, Globe, Insignia, Meter, Navigation, Radar } from './Instruments';
import { command, launchTime, reloadTime, shieldTime, type Order } from '~/lib/game/combat';
import { Arsenal, Tactical, combatKey } from './Combat';
import { layout, stopFor, views, zoomStep, type Overlay } from '~/lib/game/layout';
import './game.css';

const modes = ['Flight', 'Navigation', 'Tactical'] as const;
const icons = { Flight: 'ship', Navigation: 'compass', Tactical: 'focus' } as const;
const number = (value: number) => value.toLocaleString('en-US');
// Approximate route lengths in thousands of km for the courier chart.
const lanes = [[0], [384.4], [78000, 77900], [264000, 263900, 187000], [628000, 627900, 550000, 364000]];
function range(a: number, b: number, progress: number) {
  const km = lanes[Math.max(a, b)][Math.min(a, b)] * 1000 * (1 - progress);
  return (km >= 1e6 ? (km / 1e6).toFixed(1) + 'M' : number(Math.round(km))) + ' km';
}

export function Game() {
  let canvas!: HTMLCanvasElement, sky!: HTMLCanvasElement, menu!: HTMLDialogElement;
  let view: ReturnType<typeof gameView> | undefined;
  let audio: AudioContext | undefined;
  let reduced = false;
  const [game, setGame] = createSignal(ready());
  const [zoom, setZoom] = createSignal(stopFor('Flight', false));
  const [tracking, setTracking] = createSignal(false);
  const [overlay, setOverlay] = createSignal<Overlay>();
  const camera = createMemo(() => views[zoom()]);
  const mode = createMemo(() => camera().mode);
  const [box, setBox] = createSignal(layout(1280, 720));
  const [sound, setSound] = createSignal(true);
  const [paused, setPaused] = createSignal(false);
  const [loaded, setLoaded] = createSignal(false);
  const [fallback, setFallback] = createSignal(false);
  const [unsaved, setUnsaved] = createSignal(false);
  const save = () => game().save;
  const home = createMemo(() => ports[save().home]);
  const target = createMemo(() => ports[game().target]);
  const phase = createMemo(() => game().phase);
  const fighting = () => phase() === 'combat';
  const flying = () => phase() === 'outbound' || phase() === 'approach';
  const tactical = () => mode() === 'Tactical';
  const inBattle = () => fighting() && mode() !== 'Navigation';
  const following = () => tracking() && mode() === 'Flight' && !!game().wing.length;
  const readyDrill = () => tactical() && phase() === 'ready';
  const count = () => game().contacts.filter((c) => c.health > 0).length;
  const combatGoal = () => {
    if (!inBattle()) return 'Return to Flight or Tactical to resume.';
    if (!count()) return game().wing.length ? 'Eagles returning to Aurora.' : 'Perimeter secure.';
    if (shieldTime(game())) return 'Shields boosted · Returning fire';
    if (!game().wing.length) return 'Launch fighters or tap a raider to fire.';
    if (game().wing[1].age < launchTime && !following() && !fallback())
      return 'Eagles launching · Tap Fighters to follow';
    return 'Eagles engaged · ' + count() + (count() === 1 ? ' raider left' : ' raiders left');
  };
  const fuel = () => 100 - Math.round(game().progress * (10 + 7 * game().target));
  const distance = () => range(save().home, game().target, game().progress);
  const brief = createMemo(() => {
    if (phase() === 'lost')
      return {
        label: 'Signal lost',
        title: 'Hull breached',
        goal: game().drill
          ? 'Retry the drill or exit from the pause menu.'
          : 'Restart from ' + orbitalPort(home().id, home().slot).name + '.',
      };
    if (phase() === 'cleared') return { label: 'Training', title: 'All clear', goal: 'Training complete.' };
    if (fighting())
      return {
        label: count() ? 'Under attack' : 'Sector clear',
        title: !inBattle()
          ? 'Combat paused'
          : !count()
            ? 'All clear'
            : following()
              ? 'Following Eagle 01'
              : 'Intercept raiders',
        goal: combatGoal(),
      };
    if (readyDrill())
      return { label: 'Training', title: 'Defense drill', goal: 'Try your weapons against four raiders.' };
    const port = orbitalPort(target().id, target().slot);
    const arrived = phase() === 'arrived';
    return {
      label: arrived ? 'Mission complete' : 'Active mission',
      title: target().mission,
      goal: (arrived ? 'Cargo delivered to ' : 'Deliver ' + target().cargo + ' to ') + port.name + '.',
    };
  });
  function setMode(next: Mode, combat = fighting()) {
    setTracking(false);
    setZoom(stopFor(next, combat));
    if (mode() === next) view?.reset(reduced);
  }
  function zoomBy(step: number) {
    if (menu.open) return;
    if (!step) return setMode(mode());
    const index = zoomStep(zoom(), step);
    if (views[index].mode !== 'Flight') setTracking(false);
    setZoom(index);
  }
  function followWing() {
    if (!inBattle() || !game().wing.length || fallback()) return;
    if (tactical()) setMode('Flight', true);
    setTracking(!following());
  }

  function beep(from: number, to: number, duration = 0.12) {
    if (!sound() || !window.AudioContext) return;
    const ctx = (audio ??= new AudioContext());
    const osc = ctx.createOscillator(),
      gain = ctx.createGain();
    const t = ctx.currentTime;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + duration);
    gain.gain.setValueAtTime(0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(t + duration);
  }
  function changeMode(next: Mode) {
    setMode(next);
    beep(560, 820);
  }
  function persist(next: Patrol) {
    setGame(next);
    try {
      localStorage.setItem(saveKey, JSON.stringify(next.save));
      setUnsaved(false);
    } catch {
      setUnsaved(true);
    }
  }
  function issue(order: Order, id?: number) {
    if (menu.open || !inBattle()) return;
    const next = command(game(), order, id);
    if (next === game()) return;
    setGame(next);
    if (order === 'fighters') beep(120, 1220, 1.1);
    if (order === 'rail') beep(1200, 50, 0.36);
    if (order === 'plasma') beep(480, 36, 0.75);
    if (order === 'missiles') beep(60, 320, 0.75);
    if (order === 'shields') beep(270, 880, 0.6);
  }
  function openMenu() {
    menu.showModal();
    setPaused(true);
  }
  function returnToPort() {
    setGame(ready(save(), game().target));
    setMode('Flight', false);
    menu.close();
  }
  function actionLabel() {
    if (phase() === 'lost') return 'Retry';
    if (phase() === 'cleared') return 'End drill';
    if (phase() === 'arrived') return 'Collect +' + number(target().reward) + ' CR';
    if (fighting()) return 'Resume combat';
    if (flying()) return 'Pause flight';
    return readyDrill() ? 'Start drill' : 'Engage drive';
  }
  function primary() {
    if (!loaded() || menu.open) return;
    const current = game();
    if (fighting()) return changeMode('Tactical');
    if (flying()) return openMenu();
    if (phase() === 'lost') {
      const retry = ready(save(), current.target);
      setGame(current.drill ? training(retry) : launch(retry));
      setMode(current.drill ? mode() : 'Flight', current.drill);
    } else if (phase() === 'cleared') {
      setGame(ready(save(), current.target));
      setMode('Flight', false);
    } else if (phase() === 'arrived') {
      persist(collect(current));
      setMode('Flight', false);
    } else if (readyDrill()) {
      setGame(training(current));
    } else {
      setGame(launch(current));
      setMode('Flight', false);
    }
    beep(140, 740, 0.6);
  }

  onSettled(() => {
    let dead = false,
      frame = 0,
      last = 0,
      clock = 0;
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try {
      setGame(ready(restore(localStorage.getItem(saveKey))));
    } catch {
      setUnsaved(true);
    }
    function resize() {
      setBox(layout(canvas.clientWidth, canvas.clientHeight));
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      if (menu.open || document.hidden) return;
      const current = game();
      // Only opening the route pauses a fight. Both combat views use this clock.
      const next = fighting() && !inBattle() ? current : advance(current, dt);
      if (next !== current) {
        setGame(next);
        if (next.phase !== current.phase) {
          if (next.phase === 'combat') {
            if (mode() === 'Flight' && !fallback()) setZoom(stopFor('Flight', true));
            else setMode('Tactical');
            beep(580, 200, 0.5);
          }
          if (next.phase === 'approach') setMode('Flight', false);
          if (next.phase !== 'combat') setTracking(false);
          if (next.phase === 'arrived' || next.phase === 'cleared') beep(440, 1450, 0.7);
          if (next.phase === 'lost') beep(250, 45, 0.8);
        } else if (next.phase === 'combat') {
          if (next.contacts.some((c) => c.firedAt === next.time)) beep(shieldTime(next) ? 750 : 145, 52, 0.34);
          else if (next.contacts.some((c) => !c.health && c.hitAt === next.time)) beep(175, 26, 0.48);
          else if (next.rounds.some((r) => r.kind === 'eagle' && !r.age)) beep(1500, 420, 0.17);
        }
      }
      if (!reduced) clock += dt;
      if (view) {
        const markers = view.draw(next, camera(), following(), box(), clock, dt, reduced);
        if (mode() !== 'Flight' || next.phase === 'combat') setOverlay(markers);
      }
    }
    import('~/engine/game-view')
      .then(({ gameView }) => {
        if (dead) return;
        view = gameView(canvas, sky, zoomBy);
        setOverlay(view.draw(game(), camera(), false, box(), 0, 0, reduced));
      })
      .catch((error) => {
        if (dead) return;
        console.warn('3D flight unavailable', error);
        view?.dispose();
        view = undefined;
        setFallback(true);
      })
      .finally(() => {
        if (dead) return;
        setLoaded(true);
        frame = requestAnimationFrame(tick);
      });
    function shortcut(e: KeyboardEvent) {
      if (e.altKey || e.ctrlKey || e.metaKey || menu.open || e.repeat) return;
      const next = modes[Number(e.key) - 1];
      const order = combatKey(e.key);
      if (next) changeMode(next);
      else if (order && inBattle()) issue(order);
      else if (e.key.toLowerCase() === 'c' && inBattle()) followWing();
      else if (e.key === 'Escape') openMenu();
      else if (e.code === 'Space') {
        if (e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible')) return;
        primary();
      } else if (e.key === 'Home') zoomBy(0);
      else if (!e.defaultPrevented && ['+', '=', '-'].includes(e.key)) zoomBy(e.key === '-' ? -1 : 1);
      else return;
      e.preventDefault();
    }
    window.addEventListener('keydown', shortcut);
    return () => {
      dead = true;
      observer.disconnect();
      window.removeEventListener('keydown', shortcut);
      cancelAnimationFrame(frame);
      view?.dispose();
      void audio?.close();
    };
  });

  return (
    <main
      class="gm"
      aria-label="Void Mogul courier"
      data-mode={mode()}
      data-battle={inBattle()}
      data-paused={paused()}
      data-fallback={fallback()}
    >
      <div class="gm-world">
        <canvas class="gm-sky" ref={(el) => (sky = el)} aria-hidden="true" />
        <canvas
          class="gm-space"
          ref={(el) => (canvas = el)}
          tabindex={0}
          role="img"
          aria-label="Aurora and escorts. Drag or use arrow keys to orbit, scroll or pinch to zoom."
        />
        <div class="gm-shade" />
        <Show when={fallback() && mode() === 'Flight' && !fighting()}>
          <div class="gm-standby">
            <Insignia />
            <small>3D view unavailable</small>
          </div>
        </Show>
        <Show when={!loaded()}>
          <div class="gm-standby">
            <Insignia />
            <small>Launching Aurora…</small>
          </div>
        </Show>

        <Show when={mode() === 'Navigation'}>
          <Navigation
            game={game()}
            box={box()}
            overlay={overlay()}
            fallback={fallback()}
            select={(i) => {
              setGame(selectPort(game(), i));
              beep(430, 750);
            }}
          />
        </Show>
        <Show when={tactical() || inBattle()}>
          <Tactical
            game={game()}
            box={box()}
            overlay={overlay()}
            overview={tactical() || fallback()}
            fallback={fallback()}
            issue={issue}
          />
        </Show>
      </div>
      <header class="gm-header">
        <a class="gm-brand" href={paths.universe()} aria-label="Void Mogul explorer">
          <img src="/void-mogul.svg" alt="" width="44" height="31" />
          Void Mogul
        </a>
        <nav aria-label="Game mode">
          <For each={modes}>
            {(m, i) => (
              <button
                aria-pressed={mode() === m ? 'true' : 'false'}
                title={m + ' (' + (i() + 1) + ')'}
                onClick={() => changeMode(m)}
              >
                <Glyph name={icons[m]} size={20} />
                {m}
              </button>
            )}
          </For>
        </nav>
        <div class="gm-tools">
          <button class="gm-wallet" onClick={openMenu} title="Credits and upgrades">
            <Credit />
            {number(save().credits)} <span>CR</span>
          </button>
          <button onClick={() => setSound(!sound())} aria-label={sound() ? 'Mute sound' : 'Enable sound'}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M3 9h4l5-4v14l-5-4H3Z" />
              <path d={sound() ? 'M15.5 9q3 3 0 6M18 5.5q6.5 6.5 0 13' : 'm16 10 5 5m0-5-5 5'} />
            </svg>
          </button>
          <button onClick={openMenu} aria-label="Pause and upgrades" title="Pause (Esc)">
            <PauseIcon />
          </button>
        </div>
      </header>

      <section class="gm-mission" aria-live="polite" data-alert={fighting() || phase() === 'lost'}>
        <small>
          <i />
          {brief().label}
        </small>
        <h1>{brief().title}</h1>
        <p>{brief().goal}</p>
        <Show when={!readyDrill() && !game().drill && !fighting() && phase() !== 'lost'}>
          <strong>
            <Credit /> +{number(target().reward)} CR
          </strong>
        </Show>
      </section>

      <Show when={mode() === 'Flight'}>
        <Show when={game().progress <= 0.55 && !fighting()}>
          <button
            class="gm-beacon"
            aria-label={'View ' + target().name + ' on navigation map'}
            onClick={() => changeMode('Navigation')}
            style={{ left: box().beacon.x + 'px', top: box().beacon.y + 'px', '--d': box().beacon.r * 2 + 'px' }}
          >
            <Show when={fallback()}>
              <Globe id={target().id} />
            </Show>
            <span>
              {target().name}
              <small>{distance()}</small>
            </span>
          </button>
        </Show>
      </Show>
      <Show when={!fallback()}>
        <div class="gm-zoom" role="group" aria-label="Camera">
          <div>
            <button
              onClick={() => zoomBy(1)}
              aria-label="Zoom in"
              title={zoom() === 0 ? 'Zoom to Tactical' : zoom() === 1 ? 'Zoom to Flight' : 'Zoom in (+)'}
              disabled={zoom() === views.length - 1}
            >
              <Glyph name="plus" size={20} />
            </button>
            <span>{camera().label}</span>
            <button
              onClick={() => zoomBy(-1)}
              aria-label="Zoom out"
              title={zoom() === 2 ? 'Zoom to Tactical' : zoom() === 1 ? 'Zoom to Navigation' : 'Zoom out (−)'}
              disabled={!zoom()}
            >
              <Glyph name="minus" size={20} />
            </button>
          </div>
          <button
            onClick={() => zoomBy(0)}
            aria-label={mode() === 'Flight' ? 'Recenter ship' : 'Top view'}
            title={mode() === 'Flight' ? 'Recenter ship (Home)' : 'Top view (Home)'}
          >
            <Glyph name="focus" size={19} />
          </button>
        </div>
      </Show>

      <section class="gm-status" aria-label="Ship status">
        <h2>
          <i />
          UES Aurora <small>CV-01</small>
        </h2>
        <Meter name="Hull" value={game().hull} color="#63ebce" />
        <Meter name="Shields" value={game().shields} color="#71bdff" />
        <Meter name="Fuel" value={fuel()} color="#ffca77" />
      </section>
      <Show
        when={inBattle()}
        fallback={
          <section class="gm-command" aria-label="Flight commands">
            <Show when={phase() === 'ready' && mode() === 'Flight'}>
              <button class="gm-lane" aria-label="Choose destination" onClick={() => changeMode('Navigation')}>
                <Globe id={home().id} />
                {home().name}
                <i>
                  <Glyph name="ship" size={15} />
                </i>
                <Globe id={target().id} />
                {target().name}
              </button>
            </Show>
            <Show when={flying()}>
              <div class="gm-progress">
                {phase() === 'outbound' ? 'Departing ' + home().name : 'Approaching ' + target().name}
                <span>{distance()}</span>
                <i style={{ width: game().progress * 100 + '%' }} />
              </div>
            </Show>
            <Show when={fighting()}>
              <small>{count() ? count() + (count() === 1 ? ' hostile' : ' hostiles') : 'Sector clear'}</small>
            </Show>
            <Show when={mode() === 'Navigation' && phase() === 'ready'}>
              <small>
                {home().name} → {target().name} · {distance()}
              </small>
            </Show>
            <button class="gm-primary" disabled={!loaded()} onClick={primary} title={actionLabel() + ' (Space)'}>
              <Show
                when={flying()}
                fallback={
                  <svg
                    viewBox="0 0 24 20"
                    fill="none"
                    stroke="currentColor"
                    width="23"
                    height="19"
                    stroke-width="2.6"
                    aria-hidden="true"
                  >
                    <path d="m3 2 7 8-7 8m9-16 7 8-7 8" />
                  </svg>
                }
              >
                <PauseIcon />
              </Show>
              {actionLabel()}
            </button>
          </section>
        }
      >
        <Arsenal game={game()} issue={issue} track={followWing} tracking={following()} fallback={fallback()} />
      </Show>
      <Show when={mode() === 'Flight'}>
        <div class="gm-locator">
          <Radar game={game()} open={() => changeMode('Tactical')} />
          <small>
            {game().progress === 1 ? target().name + ' orbit' : game().progress ? 'In transit' : home().name + ' orbit'}
          </small>
        </div>
      </Show>

      <dialog
        class="gm-menu"
        ref={(el) => (menu = el)}
        aria-labelledby="gm-menu-title"
        onClose={() => setPaused(false)}
      >
        <button aria-label="Resume" class="gm-close" onClick={() => menu.close()}>
          <Glyph name="close" />
        </button>
        <small>
          Void Mogul · {save().deliveries} {save().deliveries === 1 ? 'delivery' : 'deliveries'}
        </small>
        <h2 id="gm-menu-title">Game paused</h2>
        <p>
          Choose a delivery in Navigation and engage the drive. In Flight or Tactical, tap a raider or press Space to
          fire at the next threat.
        </p>
        <p>
          Launch two Eagles to hunt raiders. Tap Fighters again to follow the leader or return to Aurora. Plasma hits
          the toughest ship and delays its attack. Missiles target up to three ships, using torpedoes against armor.
          Boost shields to restore 35% and return fire with flak and mini railguns for 4 seconds.
        </p>
        <div class="gm-upgrade">
          <h3>
            Railgun · Level {save().level + 1}{' '}
            <span>
              <Credit /> {number(save().credits)} CR
            </span>
          </h3>
          <p>
            Reload in {reloadTime(save().level).toFixed(2)} s
            {save().level < 3 ? ' · Upgrade for 0.2 s faster reloads' : ' · Fully upgraded'}
          </p>
          <Show when={save().level < 3}>
            <button
              disabled={phase() !== 'ready' || save().credits < upgradeCost(save().level)}
              onClick={() => persist(upgrade(game()))}
            >
              {phase() !== 'ready'
                ? 'Available before launch'
                : 'Upgrade · ' + number(upgradeCost(save().level)) + ' CR'}
            </button>
          </Show>
        </div>
        <p class="gm-keys">
          1–3 switch views · Space to act · Esc to pause
          <br />
          F fighters · P plasma · M missiles · S shields
          <br />
          C follow Eagle · Home recenter
          <br />
          Drag to orbit · Zoom out to Tactical and Navigation
        </p>
        <p>
          {unsaved()
            ? 'Storage unavailable. Progress lasts until you leave.'
            : 'Deliveries and upgrades save on this device.'}
        </p>
        <button class="gm-primary" onClick={() => menu.close()}>
          Resume game
        </button>
        <Show when={phase() !== 'ready' && phase() !== 'arrived'}>
          <button class="gm-abort" onClick={returnToPort}>
            {game().drill ? 'Leave drill' : 'Cancel flight and return to ' + home().name}
          </button>
        </Show>
        <div class="gm-exits">
          <a href={paths.ship()}>Ship simulator</a>
          <a href="/worlds/credits.txt" target="_blank" rel="noopener">
            Map credits ↗
          </a>
        </div>
      </dialog>
    </main>
  );
}
