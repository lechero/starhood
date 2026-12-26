import { For, Show, createMemo, createSignal, onSettled } from 'solid-js';
import { Glyph } from '../ui/icons';
import { HullIcon } from '../viewer/HullView';
import { displayDesign, isMerchant, laneClasses, registry, type Class, type Merchant } from '~/lib/flight/registry';
import { newRun, ports } from '~/lib/economy/delivery';
import { driveAt } from '~/lib/flight/simulation';
import { Portrait } from './Portrait';
import { ShipSpecs, num } from './ShipSpecs';
import { TransferStrip } from './TransferStrip';
import { Delivery } from './Delivery';
import { TradeSession } from '~/lib/economy/session';
import { Traffic } from './Traffic';
import './economy.css';

export function Economy() {
  const lanes = new TradeSession();
  const [selected, select] = createSignal<Class>('Hauler');
  const [run, setRun] = createSignal(newRun());
  const [preview, setPreview] = createSignal(25);
  const [tonnes, setTonnes] = createSignal(1);
  const [job, setJob] = createSignal(false);
  const [traffic, setTraffic] = createSignal(false);
  const spec = () => registry[selected()];
  const [receipt, setReceipt] = createSignal(false);
  const load = () => (job() ? (run().job?.tonnes ?? (receipt() ? 0 : tonnes())) : preview());
  const design = createMemo(() => displayDesign(selected(), load()));
  const [filter, setFilter] = createSignal('All');
  const entries = createMemo(() =>
    laneClasses.filter((h) => filter() === 'All' || isMerchant(h) === (filter() === 'Civil')),
  );
  const burn = () => (run().course ? driveAt(run().course!, run().time) : 0);
  let scroll!: HTMLDivElement;
  const top = () => {
    scroll?.scrollTo(0, 0);
  };
  const showCard = () => {
    if (innerWidth <= 710) window.scrollTo(0, 0);
  };
  const begin = () => {
    setTonnes(1);
    setReceipt(false);
    setJob(true);
    top();
    if (innerWidth <= 710) requestAnimationFrame(() => scroll?.scrollIntoView({ block: 'start' }));
  };
  const choose = (h: Class) => {
    if (run().job) return;
    setJob(false);
    setTraffic(false);
    select(h);
    setPreview(Math.round(registry[h].hold * 0.625));
    top();
    showCard();
  };
  onSettled(() => {
    const hull = new URLSearchParams(location.search).get('hull');
    const found = laneClasses.find((c) => c === hull);
    if (found) choose(found);
    else if(new URLSearchParams(location.search).get('view')==='traffic') setTraffic(true);
    return ()=>lanes.dispose();
  });
  const title = () => (run().job ? 'Delivery' : traffic() ? 'Live traffic' : 'Ship registry');
  return (
    <main class="sol-economy" style={{ '--paint': spec().paint }}>
      <div class="economy-bar">
        <div>
          <Glyph name="orbit" size={22} />
          <strong>Sol</strong>
          <span> / </span>
          {title()}
        </div>
        <nav aria-label="Economy views">
          <button type="button" aria-pressed={!traffic() ? 'true' : 'false'} onClick={() => setTraffic(false)}>
            <Glyph name="rocket" />
            Ships
          </button>
          <button
            type="button"
            disabled={!!run().job}
            aria-pressed={traffic() ? 'true' : 'false'}
            onClick={() => {
              setJob(false);
              setTraffic(true);
            }}
          >
            <Glyph name="route" />
            Traffic
          </button>
        </nav>
        <div class="captain">
          <span>
            {traffic()
              ? 'Public signals'
              : run().course && run().time < run().course!.arrival
                ? 'In transit'
                : ports[run().berth].name}
          </span>
          <b>{num(run().credits)} cr</b>
        </div>
      </div>
      <Show
        when={!traffic()}
        fallback={
          <Traffic
            lanes={lanes}
            onClass={(h, payload) => {
              setFilter('All');
              choose(h);
              setPreview(payload);
            }}
          />
        }
      >
        <div class="economy-grid">
          <aside class="ship-list">
            <div class="list-heading">
              <h2>Vessel classes</h2>
              <b>{entries().length}</b>
            </div>
            <div class="ship-choices" role="group" aria-label="Filter vessel classes">
              <For each={['All', 'Civil', 'Defense']}>
                {(name) => (
                  <button
                    type="button"
                    aria-pressed={filter() === name ? 'true' : 'false'}
                    disabled={!!run().job}
                    onClick={() => {
                      setFilter(name);
                      if (name !== 'All' && isMerchant(selected()) !== (name === 'Civil'))
                        choose(name === 'Civil' ? 'Hauler' : 'Cutter');
                    }}
                  >
                    {name}
                  </button>
                )}
              </For>
            </div>
            <div class="vessel-list" role="group" aria-label="Vessel classes">
              <For each={entries()}>
                {(name) => (
                  <button
                    type="button"
                    aria-pressed={selected() === name ? 'true' : 'false'}
                    aria-label={'Inspect ' + name}
                    disabled={!!run().job}
                    onClick={() => choose(name)}
                  >
                    <HullIcon design={displayDesign(name, registry[name].hold)} accent={registry[name].paint} />
                    <span>
                      {name}
                      <small>{registry[name].role}</small>
                    </span>
                  </button>
                )}
              </For>
            </div>
          </aside>
          <div class="vessel-feature">
            <Portrait design={design()} tint={spec().paint} burn={burn()} course={run().course} time={run().time} />
            <Show
              when={run().course}
              fallback={
                <article class="ship-bio">
                  <div>
                    <span class="economy-overline">
                      {spec().code} &nbsp; / &nbsp; {spec().assignment}
                    </span>
                    <p>{spec().description}</p>
                  </div>
                  <div class="registry-arrows">
                    <button
                      type="button"
                      aria-label="Previous ship"
                      disabled={!!run().job}
                      onClick={() =>
                        choose(entries()[(entries().indexOf(selected()) + entries().length - 1) % entries().length])
                      }
                    >
                      <Glyph name="left" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next ship"
                      disabled={!!run().job}
                      onClick={() => choose(entries()[(entries().indexOf(selected()) + 1) % entries().length])}
                    >
                      <Glyph name="right" />
                    </button>
                  </div>
                </article>
              }
            >
              {(course) => (
                <TransferStrip course={course()} time={run().time} hull={selected() as Merchant} load={load()} />
              )}
            </Show>
          </div>
          <div ref={(el) => (scroll = el)} class="ship-data">
            <Show
              when={job()}
              fallback={
                <>
                  <ShipSpecs hull={selected()} load={load()} onLoad={(v) => setPreview(v)} />
                  <div class="ship-next">
                    <Show
                      when={isMerchant(selected())}
                      fallback={
                        <>
                          <p>Inspect a public transponder on the traffic map to see a ship’s current assignment.</p>
                          <button
                            type="button"
                            class="ship-action"
                            onClick={() => {
                              setTraffic(true);
                              showCard();
                            }}
                          >
                            View traffic <Glyph name="route" />
                          </button>
                        </>
                      }
                    >
                      <span class="economy-overline">Freight contract</span>
                      <strong>
                        {ports[run().berth].name} → {ports[run().berth === 'earth' ? 'moon' : 'earth'].name}
                      </strong>
                      <p>Fly a loaner with a full tank. This practice run resets when you leave Economy.</p>
                      <button type="button" class="ship-action" onClick={begin}>
                        Plan delivery <Glyph name="right" />
                      </button>
                    </Show>
                  </div>
                </>
              }
            >
              <Delivery
                hull={selected() as Merchant}
                run={run()}
                tonnes={tonnes()}
                setTonnes={(v) => {
                  setReceipt(false);
                  setTonnes(v);
                }}
                setRun={(r) => {
                  if (r.job !== run().job || r.berth !== run().berth) top();
                  if (r.course && !run().course && innerWidth <= 710) requestAnimationFrame(showCard);
                  setReceipt(!r.job && r.ledger[0]?.action === 'Delivered');
                  setRun(r);
                }}
                close={() => {
                  setJob(false);
                  top();
                  showCard();
                }}
              />
            </Show>
          </div>
        </div>
      </Show>
    </main>
  );
}
