import { For, Show, createMemo, createSignal } from 'solid-js';
import type { DeckFrame } from '~/components/ship/deck-frame';
import { Glyph } from '~/components/ui/icons';
import type { Vec3 } from '~/lib/astro/kepler';
import { sourceInk, type OrbitWatch } from '~/lib/flight/orbit-sensors';
import { subtract } from '~/lib/flight/propagator';
import { HELM_HORIZON_KM } from '~/lib/flight/nav-plot';
import { LINK_RANGE } from '~/lib/flight/ranges';
import { deploy, droneReach, km, probeLeft, pulse, radarKm, rechargeIn, sweepLeft } from '~/lib/uncharted/equipment';
import { towns } from '~/lib/uncharted/towns';
import { remaining } from '~/lib/uncharted/port-clock';
import { beside } from './held-dialog';
import { usePlay, type Ui } from './play';
import './orbit-sensors.css';

export function OrbitSensors(props: { deck: DeckFrame; ui: Ui; watch: OrbitWatch; yard: () => void }) {
  const { game, act, now, change } = usePlay(() => props.deck, () => props.ui);
  const ships = createMemo(() => [...props.watch.tracks.values()].filter(t => t.kind === 'ship'));
  const relayed = () => ships().filter(t => t.source === 'IFF').length;
  const probes = () => ships().filter(t => t.source === 'Drone').length;
  const yard = () => game().call?.town;
  const link = () => props.watch.link;
  const radar = () => props.watch.fit.radar;
  const sweep = () => sweepLeft(game(), now());
  const drone = () => probeLeft(game(), now());
  const recharge = () => rechargeIn(game(), now());
  const [systems, setSystems] = createSignal(false);
  let dialog!: HTMLDialogElement;
  function launch() {
    const s = props.deck.status();
    if (!s.local || s.local.range > 1) return;
    const ring = s.orbitFor(s.local.port.id);
    // Launch from the ship's actual orbital plane, including the ecliptic yard.
    const u = subtract(s.state.position, ring.position);
    const v = subtract(s.state.velocity, ring.velocity).map(x => x * ring.radius / ring.speed) as Vec3;
    act(g => deploy(g, { world: ring.host.id, since: s.state.elapsed, period: ring.period, u, v }), true);
  }
  return (
    <>
      <button class="uc-sensors" data-over-chart aria-haspopup="dialog" aria-label="Sensors and IFF" onClick={() => dialog.showModal()}>
        <Glyph name="radar" size={21} />
        <span><b>Sensors · {ships().length - relayed() - probes()}</b>
          <small>{sweep() ? 'Pulse ' + remaining(sweep()) : radar() ? 'Radar on' : 'Passive'}{drone() ? (props.watch.droneLinked ? ' + drone' : ' · link lost') : ''}</small>
        </span>
        <span class="uc-net"><b>{link() ? link()!.network + ' IFF' : 'IFF offline'}</b>
          <small>{link() ? relayed() + ' relayed' : 'No local link'}</small>
        </span>
        <Glyph name="down" size={12} />
      </button>
      <dialog class="uc-receiver" ref={dialog} aria-label="Sensors and identification" onKeyDown={e => e.stopPropagation()}
        onClick={e => { if (beside(dialog, e)) dialog.close(); }}>
        <header><Glyph name="radar" size={25} /><div><small>{game().name} · Orbit</small><h2>Sensors &amp; IFF</h2></div>
          <button aria-label="Close sensors" onClick={() => dialog.close()}><Glyph name="close" /></button>
        </header>
        <div class="uc-uplink">
          <Glyph name="signal" size={21} />
          <div><b>{link() ? link()!.network + ' traffic network' : 'IFF offline'}</b>
            <p>{link() ? 'Linked to ' + link()!.name + ' · ' + km(Math.hypot(...link()!.at))
              : 'Move within ' + km(LINK_RANGE) + ' and in sight of a station.'}</p>
          </div>
        </div>
        <nav>
          <button aria-pressed={!systems() ? 'true' : 'false'} onClick={() => setSystems(false)}>Contacts · {ships().length}</button>
          <button aria-pressed={systems() ? 'true' : 'false'} onClick={() => setSystems(true)}>Ship systems</button>
        </nav>
        <Show when={systems()} fallback={
          <>
            <p>Solid marks come from your sensors or drone. Dashed violet marks are network reports. Planets and moons block direct sight. A station on the far side can still report a ship’s ID.</p>
            <div class="uc-sightings">
              <For each={ships()} keyed={t => t.key} fallback={<p>No ships detected.</p>}>{t =>
                <button style={{ '--source': sourceInk[t().source] }} data-relay={t().source === 'IFF' ? '' : undefined}
                  onClick={() => { dialog.close(); props.deck.pickTrack(t().key); }}>
                  <i />
                  <span><b>{t().name}</b>
                    <small>{t().blockedBy ? 'Behind ' + t().blockedBy : t().source === 'IFF' ? 'Beyond onboard range'
                      : t().via ? 'ID via ' + t().via : 'No network ID'}</small>
                  </span>
                  <span><strong>{t().source === 'IFF' ? 'IFF · ' + t().via : t().source}</strong><small>{km(t().range)}</small></span>
                </button>
              }</For>
            </div>
          </>
        }>
          <p>Infrared detects heat. Radio listens for links. Radar attracts raiders on exposed lanes. A pulse gives away your position for a day.</p>
          <div class="uc-sensor-control">
            <div><b>Search radar</b><small>{km(radarKm * props.watch.fit.gain)} against a frigate</small></div>
            <button aria-pressed={radar() ? 'true' : 'false'} onClick={() => change(g => ({ ...g, radar: !g.radar }))}>{radar() ? 'Radar off' : 'Radar on'}</button>
          </div>
          <Show when={game().equipment?.pulse}>
            <div class="uc-sensor-control">
              <div><b>Active pulse</b><small>{sweep() ? 'Sweeping · ' + remaining(sweep()) : recharge() ? 'Ready in ' + remaining(recharge()) : '2 min sweep · 6 h recharge'}</small></div>
              <button disabled={!!recharge()} onClick={() => act(g => pulse(g, now()), true)}>Sweep</button>
            </div>
          </Show>
          <Show when={game().equipment?.drone}>
            <div class="uc-sensor-control">
              <div><b>Sensor drone</b><small>{drone() ? (props.watch.droneLinked ? 'Linked' : 'Link lost') + ' · returns in ' + remaining(drone())
                : game().inPort ? km(droneReach) + ' infrared · 3 orbits' : 'Launch at a berth'}</small></div>
              <button disabled={!!drone() || !game().inPort || (props.deck.status().local?.range ?? Infinity) > 1} onClick={launch}>Launch</button>
            </div>
          </Show>
          <h3>Zoom to range</h3>
          <div class="uc-bands">
            <For each={props.watch.fit.bands} keyed={b => b.label}>{band =>
              <button style={{ color: band().color }} onClick={() => { dialog.close(); props.deck.fitBand(band().km); }}>
                {band().label}<b>{km(band().km)}</b>
              </button>
            }</For>
            <Show when={!sweep()}>
              <button onClick={() => { dialog.close(); props.deck.fitBand(HELM_HORIZON_KM); }}>
                Helm horizon <b>{km(HELM_HORIZON_KM)}</b>
              </button>
            </Show>
          </div>
          <Show when={game().equipment?.rack}>
            <p>Missile salvos · {game().salvos ?? 0}. Fabricate replacements at the bench.</p>
          </Show>
          <Show when={game().inPort && yard() && towns[yard()!].yard >= 2}
            fallback={<p>Fit sensors, drones and weapons at Shipyard → Systems in Highport, Shackleton or Phobos Yard.</p>}>
            <button class="uc-fit-systems" onClick={() => { dialog.close(); props.yard(); }}>Upgrade at the shipyard <Glyph name="right" size={16} /></button>
          </Show>
        </Show>
      </dialog>
    </>
  );
}
