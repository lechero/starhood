import { Show, createEffect, createMemo, createSignal, onSettled } from 'solid-js';

import { Glyph } from '~/components/ui/icons';
import type { Engine, EngineSnapshot, Layers } from '~/engine';
import { ScaleBar } from '~/components/viewer/ScaleBar';
import { CAREER_RATES, type Career, addLog, formatDays, newCareer, resumeCareer, worldJd } from '~/lib/world/career';
import { PORTS, PORT_IDS, type PortId } from '~/lib/world/ports';
import { type PortSecurity, SecurityMap } from '~/lib/world/security';
import { livingSol } from '~/lib/world/system';
import { CareerStore, type SaveState, type SessionInfo, fetchSession, signInAsTestCaptain, signOut, writeGuest } from './career-sync';
import { CaptainCard, PortCard, PortList, PowersCard, SolClock } from './panels';
import './living.css';

/** Wide enough for the belt: Pallas reaches 3.4 AU from the Sun. */
const FRAME_AU = 3.8;
const AUTOSAVE_MS = 30_000;
const LAYERS: Layers = {
  orbits: true,
  labels: true,
  regions: true,
  // The explorer's space-weather layer stays off here; its defaults otherwise.
  currentSheet: false,
  sheetHistory: true,
  sheetTiltDeg: 20,
  grid: false,
  minor: true,
  stars: false,
};

const SIGN_IN_FAILED: Record<string, string> = {
  cancelled: 'Sign-in was cancelled. Your career is still here, in this browser.',
  expired: 'That sign-in took too long or was opened twice. Try again.',
  unavailable: 'Sign-in with Google is not set up on this server.',
  failed: 'Sign-in with Google did not go through. Try again in a moment.',
};

const bodyName = (id: string) => livingSol.bodies.find((b) => b.id === id)?.name ?? id;
const portAtBody = (bodyId: string) => PORT_IDS.find((id) => PORTS[id].bodyId === bodyId) ?? null;

/**
 * The living Sol: the explorer's view of the solar system, with its ports,
 * the powers that run them and the player's career. Sol's clock carries on
 * while nobody watches, so coming back finds it further along.
 */
export function LivingSol() {
  let viewport!: HTMLDivElement;
  let labels!: HTMLDivElement;

  const [session, setSession] = createSignal<SessionInfo | null>(null);
  const [career, setCareer] = createSignal<Career | null>(null);
  const [where, setWhere] = createSignal<'account' | 'browser'>('browser');
  const [save, setSave] = createSignal<SaveState>({ status: 'idle' });
  const [awayDays, setAwayDays] = createSignal(0);
  const [loadError, setLoadError] = createSignal('');
  const [startJd, setStartJd] = createSignal<number | null>(null);
  const [engine, setEngine] = createSignal<Engine | null>(null);
  const [snapshot, setSnapshot] = createSignal<EngineSnapshot | null>(null);
  const [failure, setFailure] = createSignal('');
  const [security, setSecurity] = createSignal<PortSecurity[]>([]);
  const [port, setPort] = createSignal<PortId | null>(null);
  const [panel, setPanel] = createSignal<'captain' | 'powers' | 'port' | null>(
    typeof window !== 'undefined' && window.innerWidth < 760 ? null : 'captain',
  );
  const [listOpen, setListOpen] = createSignal<boolean | null>(null);
  const [notice, setNotice] = createSignal('');

  // Plain values the save path reads: signals lag their writes until the next microtask.
  let current: Career | null = null;
  let store: CareerStore | null = null;
  let lastJd = 0;
  let lastAt = 0;
  const securityMap = new SecurityMap(livingSol);

  const update = (next: Career) => {
    current = next;
    setCareer(next);
  };
  /** Sol's date now: the engine's last report, carried forward at the rate it runs. */
  const nowJd = () => {
    if (!current) return lastJd;
    return lastJd + ((Date.now() - lastAt) / 1000) * (CAREER_RATES[current.clock.rateIndex] / 86_400);
  };
  /** The career as it stands this moment, clock included: what a save writes. */
  const latest = () => current && { ...current, clock: { ...current.clock, jd: nowJd(), atMs: Date.now() } };
  const setDate = (jd: number) => {
    lastJd = jd;
    lastAt = Date.now();
    engine()?.setJd(jd);
  };
  const refreshSecurity = () => {
    if (current) setSecurity(securityMap.at(nowJd(), current.relations));
  };
  const byPort = createMemo(() => new Map(security().map((s) => [s.port, s])));

  onSettled(() => {
    let disposed = false;
    // Google sends the player back with ?signin=<reason> when sign-in did not finish.
    const url = new URL(location.href);
    const reason = url.searchParams.get('signin');
    if (reason) {
      setNotice(SIGN_IN_FAILED[reason] ?? SIGN_IN_FAILED.failed);
      url.searchParams.delete('signin');
      history.replaceState(history.state, '', url.pathname + url.search + url.hash);
    }
    void (async () => {
      const info = await fetchSession();
      if (disposed) return;
      setSession(info);
      try {
        const opened = await CareerStore.open(info, latest, setSave, Date.now());
        if (disposed) return;
        store = opened.store;
        setWhere(opened.store.where);
        const resumed = resumeCareer(opened.career, Date.now());
        const next = opened.adopted
          ? addLog(resumed.career, resumed.career.clock.jd, 'Signed in: this career now lives in your account.')
          : resumed.career;
        update(next);
        lastJd = next.clock.jd;
        lastAt = Date.now();
        setAwayDays(resumed.awayDays);
        refreshSecurity();
        setStartJd(next.clock.jd);
        void store.save();
      } catch (error) {
        setLoadError(error instanceof Error ? error.message : String(error));
      }
    })();

    // A hidden tab stops drawing, and Sol must not stop with it.
    let hiddenAt: { jd: number; atMs: number } | null = null;
    const onVisibility = () => {
      if (!current) return;
      if (document.visibilityState === 'hidden') {
        hiddenAt = { jd: nowJd(), atMs: Date.now() };
        void store?.save(true);
      } else if (hiddenAt) {
        const resumed = resumeCareer({ ...current, clock: { ...current.clock, ...hiddenAt } }, Date.now());
        hiddenAt = null;
        update(resumed.career);
        setDate(worldJd(resumed.career.clock, Date.now()));
        if (resumed.awayDays >= 1) setAwayDays(resumed.awayDays);
      }
    };
    const onPageHide = () => void store?.save(true);
    const autosave = setInterval(() => void store?.save(), AUTOSAVE_MS);
    const tick = setInterval(refreshSecurity, 1000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      disposed = true;
      clearInterval(autosave);
      clearInterval(tick);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      void store?.save(true);
    };
  });

  // The engine starts once the career has said what date Sol has reached.
  createEffect(
    () => startJd(),
    (jd) => {
      if (jd === null) return;
      let disposed = false;
      let instance: Engine | undefined;
      const canvas = document.createElement('canvas');
      canvas.className = 'sh-canvas';
      viewport.insertBefore(canvas, labels);
      import('~/engine')
        .then(({ createEngine }) => {
          if (disposed) return;
          instance = createEngine({
            viewport,
            canvas,
            labels,
            system: livingSol,
            frameAu: FRAME_AU,
            jd,
            playing: true,
            rate: CAREER_RATES[current?.clock.rateIndex ?? 0],
            distance: 'log',
            size: 'enlarged',
            layers: { ...LAYERS },
            onSnapshot(next) {
              lastJd = next.jd;
              lastAt = Date.now();
              setSnapshot(next);
            },
            onSystems() {},
            onPick: pickBody,
            onPickStar() {},
          });
          setEngine(instance);
          requestAnimationFrame(() => requestAnimationFrame(() => (canvas.dataset.live = '')));
        })
        .catch((error: unknown) => {
          console.error(error);
          setFailure('This view needs WebGL, which is not available in this browser.');
        });
      return () => {
        disposed = true;
        instance?.dispose();
        canvas.remove();
        setEngine(null);
      };
    },
  );

  const closePanels = () => {
    if (window.innerWidth < 760) {
      setPanel(null);
      setListOpen(null);
    }
  };
  const selectPort = (id: PortId) => {
    closePanels();
    setPort(id);
    setPanel('port');
    engine()?.setFocus(PORTS[id].bodyId);
  };
  function pickBody(id: string) {
    const at = portAtBody(id);
    if (at) return selectPort(at);
    setPort(null);
    engine()?.setFocus(id);
  }
  const togglePanel = (next: 'captain' | 'powers') => {
    const open = panel() !== next;
    closePanels();
    setPanel(open ? next : null);
  };
  const setRate = (index: number) => {
    if (!current) return;
    // Bank the time run so far at the old rate before the new one applies.
    lastJd = nowJd();
    lastAt = Date.now();
    update({ ...current, clock: { ...current.clock, rateIndex: index } });
    engine()?.setRate(CAREER_RATES[index]);
    void store?.save();
  };
  const startOver = () => {
    if (!confirm('Start a new career? This one is replaced, wherever it is saved.')) return;
    const fresh = newCareer(Date.now());
    update(fresh);
    setDate(fresh.clock.jd);
    engine()?.setRate(CAREER_RATES[fresh.clock.rateIndex]);
    setAwayDays(0);
    refreshSecurity();
    void store?.save();
  };
  const testSignIn = async () => {
    const now = latest();
    if (now) writeGuest(now);
    try {
      await signInAsTestCaptain();
      location.reload();
    } catch (error) {
      setSave({ status: 'error', message: error instanceof Error ? error.message : String(error) });
    }
  };
  const leaveAccount = async () => {
    await store?.save();
    await signOut();
    location.reload();
  };

  return (
    <main class="sh-viewer lv-viewer absolute inset-0 overflow-hidden">
      <div
        ref={(el) => (viewport = el)}
        tabindex="0"
        role="application"
        aria-label="3D view of the living Sol and its ports. Drag to rotate, scroll to zoom."
        class="absolute inset-0 cursor-grab touch-none outline-none active:cursor-grabbing"
        onPointerDown={closePanels}
      >
        <div ref={(el) => (labels = el)} class="pointer-events-none absolute inset-0 overflow-hidden" />
      </div>

      <Show when={!engine()}>
        <div class="pointer-events-none absolute inset-0 grid place-items-center">
          <p class="tabular text-xs tracking-widest text-subtle uppercase">
            {failure() || loadError() || (career() ? 'Loading Sol…' : 'Finding your career…')}
          </p>
        </div>
      </Show>

      <Show when={career()}>
        {(c) => (
          <div class="sh-hud">
            <Show when={notice()}>
              <div class="lv-away panel" role="alert">
                <Glyph name="info" size={16} />
                <span>{notice()}</span>
                <button type="button" class="sh-icon" aria-label="Dismiss" onClick={() => setNotice('')}>
                  <Glyph name="close" size={15} />
                </button>
              </div>
            </Show>
            <Show when={!notice() && awayDays() >= 1 / 24}>
              <div class="lv-away panel" role="status">
                <Glyph name="calendar" size={16} />
                <span>
                  While you were away, <strong>{formatDays(awayDays())}</strong> went by in Sol.
                </span>
                <button type="button" class="sh-icon" aria-label="Dismiss" onClick={() => setAwayDays(0)}>
                  <Glyph name="close" size={15} />
                </button>
              </div>
            </Show>

            <aside class={['sh-list', { 'is-open': listOpen() === true, 'is-closed': listOpen() === false }]}>
              <PortList
                security={security()}
                selected={port()}
                docked={c().ships[0].dockedAt}
                onSelect={selectPort}
                onCollapse={() => setListOpen(false)}
              />
            </aside>
            <button
              type="button"
              class="sh-list-open sh-tool panel"
              aria-label="Show ports"
              onClick={() => {
                closePanels();
                setListOpen(true);
              }}
            >
              <Glyph name="panel" /> <span class="hidden sm:inline">Ports</span>
            </button>

            <div class="sh-tools">
              <button
                type="button"
                class="sh-tool panel"
                aria-pressed={panel() === 'captain' ? 'true' : 'false'}
                onClick={() => togglePanel('captain')}
              >
                <Glyph name="rocket" size={16} /> Captain
              </button>
              <button
                type="button"
                class="sh-tool panel"
                aria-pressed={panel() === 'powers' ? 'true' : 'false'}
                onClick={() => togglePanel('powers')}
              >
                <Glyph name="shield" size={16} /> Powers
              </button>
            </div>

            <div class="sh-detail">
              <Show when={panel() === 'captain'}>
                <CaptainCard
                  career={c()}
                  session={session()}
                  where={where()}
                  save={save()}
                  bodyName={(id) => bodyName(PORTS[id].bodyId)}
                  onFocusShip={selectPort}
                  onTestSignIn={() => void testSignIn()}
                  onSignOut={() => void leaveAccount()}
                  onStartOver={startOver}
                />
              </Show>
              <Show when={panel() === 'powers'}>
                <PowersCard standing={c().standing} relations={c().relations} />
              </Show>
              <Show when={panel() === 'port' && port()}>
                {(id) => (
                  <PortCard
                    port={id()}
                    security={byPort().get(id())}
                    standing={PORTS[id()].owner ? c().standing[PORTS[id()].owner!] : 0}
                    bodyName={bodyName(PORTS[id()].bodyId)}
                    onClose={() => setPanel(null)}
                  />
                )}
              </Show>
            </div>

            <div class="sh-camera panel">
              <button class="sh-icon" type="button" title="Zoom in" aria-label="Zoom in" onClick={() => engine()?.zoom(0.65)}>
                <Glyph name="plus" />
              </button>
              <button
                class="sh-icon"
                type="button"
                title="Zoom out"
                aria-label="Zoom out"
                onClick={() => engine()?.zoom(1 / 0.65)}
              >
                <Glyph name="minus" />
              </button>
              <button
                class="sh-icon"
                type="button"
                title="Reset view"
                aria-label="Reset view"
                onClick={() => {
                  setPort(null);
                  engine()?.resetView();
                }}
              >
                <Glyph name="focus" />
              </button>
            </div>
            <div class="sh-scale">
              <ScaleBar snapshot={snapshot()} logarithmic />
            </div>
            <SolClock jd={snapshot()?.jd ?? null} rateIndex={c().clock.rateIndex} onRateIndex={setRate} />
          </div>
        )}
      </Show>
    </main>
  );
}
