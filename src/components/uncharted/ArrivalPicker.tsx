import { For, Show, createMemo } from 'solid-js';
import type { Body } from '~/lib/astro/types';
import { approachLimits, encounter, TRAIL_KM, type Approach, type OrbitApproach } from '~/lib/flight/approach';
import { stationRadius } from '~/lib/flight/navigation';
import { orbitalPort } from '~/lib/flight/ship-stations';
import { isLagrange } from '~/lib/flight/lagrange';
import { beltSite } from '~/lib/flight/ship-belt';
import { Glyph } from '~/components/ui/icons';
import './arrival.css';

const modes = ['station', 'orbit', 'sling'] as const;
const labels = { station: 'Station', orbit: 'Orbit', sling: 'Slingshot' };
const km = (n: number) => Math.round(n).toLocaleString('en-US') + ' km';
const speed = (n: number) => n.toFixed(n < 1 ? 3 : 2) + ' km/s';

export function ArrivalPicker(props: {
  body: Body; mu: number; slot: number; value?: Approach;
  change: (a?: Approach) => void; setSlot?: (slot: number) => void;
}) {
  const orbit = () => {
    const value = props.value;
    return value?.kind === 'match' ? undefined : value;
  };
  const mode = () => orbit()?.kind ?? 'station';
  const matching = () => props.value?.kind === 'match';
  const base = () => stationRadius(props.body) - props.body.radiusKm;
  const limits = () => approachLimits(props.body, orbit()?.kind ?? 'orbit');
  const pick = (kind: typeof modes[number]) => {
    if (kind === mode()) return;
    if (kind === 'station') return props.change();
    props.change({ kind, altitude: orbit()?.altitude ?? Math.round(base()),
      speed: kind === 'sling' ? 1.65 : 1, retrograde: orbit()?.retrograde ?? false });
  };
  const set = (patch: Partial<OrbitApproach>) => props.change({ ...orbit()!, ...patch });
  const scene = createMemo(() => {
    const a = orbit() ?? { kind: 'orbit', altitude: base(), speed: 1, retrograde: false };
    const { eccentricity: e, radius, speed, apoapsis, turn } = encounter(props.body, props.mu, a);
    const pass = a.kind === 'sling';
    // Face-on osculating conic. Keep the focus on the planet, including
    // when the ellipse opens out and the far side leaves the instrument.
    const extent = pass ? 2.45 : Math.min(2.8, (1 + e) / (1 - e));
    const scale = 45 / Math.max(extent * radius, props.body.radiusKm * 1.65);
    const half = pass ? Math.acos(((1 + e) / 3 - 1) / e) : Math.PI;
    const point = (angle: number) => {
      const r = radius * (1 + e) * scale / (1 + e * Math.cos(angle));
      return [56 + Math.cos(angle) * r, 52 + (a.retrograde ? 1 : -1) * Math.sin(angle) * r];
    };
    const path = Array.from({ length: 121 }, (_, i) =>
      (i ? 'L' : 'M') + point(half * (i / 60 - 1)).map(n => n.toFixed(2)).join(' ')).join('');
    return { path, speed, apoapsis, turn, ring: scale * stationRadius(props.body),
      planet: scale * props.body.radiusKm * 2, pin: point(pass ? -Math.PI / 3 : 0), x: point(0)[0] };
  });
  return (
    <div class="uc-arrival" data-mode={mode()}>
      {/* There is nothing at a balance point to swing round or to circle: she docks there, or lies beside. */}
      <Show when={!isLagrange(props.body)}>
      <div class="uc-arrival-modes" role="group" aria-label="Arrival mode">
        <For each={modes}>{m =>
          <button aria-pressed={mode() === m ? 'true' : 'false'} onClick={() => pick(m)}>
            <Glyph name={m === 'station' ? 'station' : m === 'orbit' ? 'orbit' : 'forward'} size={15} />{labels[m]}
          </button>
        }</For>
      </div>
      </Show>
      <div class="uc-arrival-scope">
        <div class="uc-conic" aria-hidden="true">
          <svg viewBox="0 0 112 104" fill="none">
            <circle cx="56" cy="52" r={scene().ring} stroke="#85bbdc77" stroke-dasharray="3 4"/>
            <path d={scene().path} stroke="currentColor" stroke-width="1.7" />
            <circle cx={scene().pin[0]} cy={scene().pin[1]} r="3" fill="white" stroke="currentColor" />
            <path d="M-4 3L0 -2L4 3" transform={'translate(' + scene().x + ' 52) rotate(' + (orbit()?.retrograde ? 180 : 0) + ')'}
              stroke="currentColor" stroke-width="2.2" stroke-linecap="round" />
          </svg>
          <i class="sd-planet" data-id={props.body.id} style={{width:Math.max(isLagrange(props.body) ? 18 : 0, scene().planet) + 'px'}} />
        </div>
        <div class="uc-apsides">
          <strong>{props.body.name}</strong>
          <Show when={orbit()} fallback={<>
            <b>{orbitalPort(props.body.id, props.slot).name}</b>
            <span>{km(base())} · {speed(scene().speed)}</span>
            <span>{matching() ? TRAIL_KM + ' km astern · no docking' : 'Match velocity & dock'}</span>
          </>}>{a => <>
            <b>{a().kind === 'orbit' ? a().speed === 1 ? 'Circular' : 'Elliptical' : 'Escape trajectory'}</b>
            <span>{a().kind === 'orbit' ? 'High ' + km(scene().apoapsis) : 'Full turn ≈ ' + Math.round(scene().turn) + '°'}</span>
            <button onClick={() => set({ retrograde: !a().retrograde })} aria-label="Reverse orbital direction">
              <Glyph name="clockwise" size={14} />{a().retrograde ? 'Retrograde' : 'Prograde'}
            </button>
          </>}</Show>
        </div>
      </div>
      <Show when={orbit()} fallback={
        <>
        <Show when={props.setSlot && !beltSite(props.body.id)}>
          <select aria-label="Match station" value={props.slot} onChange={e => props.setSlot?.(+e.currentTarget.value)}>
            <For each={[0,1,2,3,4,5,6,7]}>{i => <option value={i}>{orbitalPort(props.body.id, i).name}</option>}</For>
          </select>
        </Show>
        <div class="uc-match-method" role="group" aria-label="Station approach">
          <button aria-pressed={!matching() ? 'true' : 'false'} onClick={() => props.change()}>Dock</button>
          <button aria-pressed={matching() ? 'true' : 'false'} onClick={() => props.change({ kind: 'match' })}>Match orbit</button>
        </div>
        </>
      }>{a => <>
        <label>Low point<input type="range" aria-label="Periapsis altitude" min={limits().low} max={limits().high}
          value={a().altitude} aria-valuetext={km(a().altitude)} onInput={e => set({ altitude:e.currentTarget.valueAsNumber })} />
          <b>{km(a().altitude)}</b></label>
        <label>Speed<input type="range" aria-label="Periapsis speed" min={limits().min} max={limits().max} step=".01"
          value={a().speed} aria-valuetext={speed(scene().speed)} onInput={e => set({ speed:e.currentTarget.valueAsNumber })} />
          <b>{speed(scene().speed)}</b></label>
        <span>{a().kind === 'orbit' ? 'Helm takes over in orbit. Dock separately.' : 'Helm takes over before the pass. Coast to swing by.'}</span>
      </>}</Show>
    </div>
  );
}
