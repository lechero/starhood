import { For, Match, Show, Switch, createMemo } from 'solid-js';
import type { StationOwner } from '~/lib/uncharted/owners';
import { podArt, type Door, type StationScene } from '~/lib/uncharted/stations';
import type { Town } from '~/lib/uncharted/towns';
import { Icon, type IconName } from './icons';
import { podHost } from './station-pods';

/** The light of each counter, and its sign. */
export const podSigns = {
  harbour: ['#63edff', 'docking'], exchange: ['#6bffc1', 'exchange'], yard: ['#ffb170', 'yard'],
  bar: ['#ff8b76', 'bar'], jobs: ['#ffd974', 'jobs'], claims: ['#d3a2ff', 'claim'],
  lounge: ['#ff9ed2', 'lounge'],
} as const satisfies Record<Exclude<Door, 'office'>, [string, IconName]>;

/** `faces`: who sits in the lounge, as pictures. */
export function PodArt(props: { door: Door; town: Town; station?: StationScene; owner: StationOwner; faces?: readonly string[] }) {
  const host = createMemo(() => podHost(props.town, props.station, props.door));
  const color = () => props.door === 'office' ? props.owner.ink : podSigns[props.door][0];
  const icon = () => props.door === 'office' ? (props.owner.kind === 'government' ? 'reputation' : 'decks') : podSigns[props.door][1];
  return (
    <div class="uc-pod" aria-hidden="true" style={{ '--lamp': color() }}>
      <PodRoom door={props.door} />
      <Show when={host()}>{actor => (
        <div class="uc-pod-host">
          <img src={actor().portrait} data-standing={actor().standing} alt="" draggable="false" />
        </div>
      )}</Show>
      <Show when={props.door === 'lounge' && props.faces?.length}>
        <div class="uc-pod-host uc-pod-guests" data-count={Math.min(2, props.faces!.length)}>
          <For each={props.faces!.slice(0, 2)}>{face => <img src={face} alt="" draggable="false" />}</For>
        </div>
      </Show>
      <div class="uc-pod-sign"><Icon name={icon()} /></div>
    </div>
  );
}

/** A pod of the same ring that is no counter: the ships of this orbit, one of them, or the way back to port. */
export function OrbitPod(props: { faces: readonly string[]; lamp: string; icon: IconName; port?: boolean }) {
  return (
    <div class="uc-pod" aria-hidden="true" style={{ '--lamp': props.lamp }}>
      <PodRoom door={props.port ? 'harbour' : 'lounge'} />
      <Show when={props.faces.length}>
        <div class="uc-pod-host uc-pod-captains" data-count={Math.min(2, props.faces.length)}>
          <For each={props.faces.slice(0, 2)}>{face => <img src={face} alt="" draggable="false" />}</For>
        </div>
      </Show>
      <div class="uc-pod-sign"><Icon name={props.icon} /></div>
    </div>
  );
}

/** One thing that can be picked on the ring. */
export interface RingItem {
  key: string;
  /** Under the pod. */
  label: string;
  /** In full, for a tooltip and for who cannot see it. */
  title: string;
  /** A figure under the name. */
  note?: string;
  icon: IconName;
  lamp: string;
  /** No sign on the sill: what stands there says it all. */
  bare?: boolean;
  /** What stands in the pod: a painted thing, faces, a globe, or a picture of the place. */
  thing?: string;
  faces?: readonly string[];
  globe?: string;
  scene?: string;
  /** Something waits there. */
  waits?: boolean;
  /** Out of our reach for now. It can be looked at. */
  dim?: boolean;
  off?: boolean;
}

/** A pod of the ring: the shell of the fan's pods, with the thing it stands for on its sill. */
export function RingPod(props: { item: RingItem }) {
  return (
    <div class="uc-pod uc-pod-thing" aria-hidden="true" style={{ '--lamp': props.item.lamp }}>
      <PodRoom light={props.item.lamp} />
      <Show when={props.item.scene}>{src => <div class="uc-pod-scene"><img src={src()} alt="" draggable="false" /></div>}</Show>
      <Show when={props.item.globe}>{world => <i class="sd-planet" data-id={world()} />}</Show>
      <Show when={props.item.thing}>{src => <img src={src()} alt="" width="192" height="192" draggable="false" />}</Show>
      <Show when={props.item.faces?.length}>
        <div class="uc-pod-host uc-pod-captains" data-count={Math.min(2, props.item.faces!.length)}>
          <For each={props.item.faces!.slice(0, 2)}>{face => <img src={face} alt="" draggable="false" />}</For>
        </div>
      </Show>
      <Show when={props.item.thing || props.item.faces?.length || props.item.globe || props.item.scene}
        fallback={<div class="uc-pod-glyph"><Icon name={props.item.icon} /></div>}>
        <Show when={!props.item.bare}><div class="uc-pod-sign"><Icon name={props.item.icon} /></div></Show>
      </Show>
    </div>
  );
}

/** The other three counters share an ivory shell, different instruments and light. Without a door the shell stands empty. */
function PodRoom(props: { door?: Door; light?: string }) {
  const light = () => props.light ? props.light : props.door === 'harbour' ? '#54eaff' : props.door === 'jobs' ? '#ffbd54' : props.door === 'lounge' ? '#ff9ed2' : '#cda1ff';
  return (
    <Show when={props.door && podArt[props.door]} fallback={
      <svg viewBox="0 0 420 420" fill="#263951" stroke="#091324" stroke-width="6" stroke-linejoin="round" aria-hidden="true">
        <path fill="#112839" d="M30 281V144Q30 128 46 118L210 31l164 87q16 10 16 26v137l-17 42-110 69H157L47 323Z"/>
        <path fill="#fff5ed" d="M30 265V143Q30 128 46 118L210 32l164 86q16 10 16 25v122h-26V142L210 63 56 142v123Z"/>
        <path fill="#aaa0a4" stroke="none" d="M35 263V140l15 5v116Zm350 0V140l-15 5v116Z"/>
        <path fill="#273c54" d="M56 143 210 63l154 80v136l-98 77H154l-98-77Z"/>
        <path fill="#16293f" d="M210 63 364 143v130l-154-55Z"/>
        <path fill="#4a6982" d="m55 269 155-55 155 55-98 87H153Z"/>
        <path fill="#13243a" d="m59 281 151-50 150 50-42 32H100Z"/>
        <path fill="none" stroke="#8195a3" stroke-width="4" d="M79 152v106m263-106v106M129 124v110m162-110v110"/>
        <path fill={light()} d="m62 157 67-32v26l-67 31Zm296 0-67-32v26l67 31Z"/>
        <Switch>
          <Match when={props.door === 'harbour'}>
            <path fill="#567790" d="M135 197v-75l74-41 76 41v75Z"/>
            <path fill="#06628c" d="m148 185 1-55 60-33 62 33v55Z"/>
            <path fill="#52dffb" stroke="none" d="M157 175a53 48 0 0 1 106 0Z"/>
            <path fill="#cbfbff" stroke="none" d="m180 144 32-16 29 18-21 1-19 20z"/>
            <path fill="#ec7245" d="M82 220h43v68H82zm213 0h43v68h-43z"/>
            <path fill="#f3e5d7" d="M91 207h25v13H91zm213 0h25v13h-25zM79 238h49v19H79zm213 0h49v19h-49z"/>
            <path fill="#dde0da" d="m132 248 21-55h114l21 55v57H132Z"/>
            <path fill="#21667b" d="M132 248h156v57H132z"/>
            <path fill="#45eeff" d="m155 233 10-28h90l10 28Z"/>
            <path fill="none" stroke="#f8be50" stroke-width="11" stroke-linecap="round" d="M210 254v44m-27-23q27 40 54 0m-41-10h28"/>
          </Match>
          <Match when={props.door === 'jobs'}>
            <path fill="#654237" d="M100 133 210 82l110 51v94H100z"/>
            <rect x="113" y="126" width="194" height="106" rx="8" fill="#efb35e"/>
            <path fill="#fff0ca" d="m126 148 45-5 5 63-45 5Zm64-7h48v38h-48Zm-4 49h47v30h-47Zm67-43 43 4-6 59-43-4Z"/>
            <path stroke="#b65d34" stroke-width="8" d="m136 161 26-3m-24 19 24-2m-23 18 18-2m98-6 29 3"/>
            <path fill="#ea5740" d="M182 101h56v17h-56z"/>
            <path fill="#ae613c" d="M77 256h253v36H77z"/>
            <path fill="#fbd181" d="m78 256 26-29h207l19 29z"/>
            <rect x="209" y="215" width="79" height="47" rx="5" fill="#57d4dc"/>
            <path fill="#c86425" d="M128 280h149v56H128z"/>
            <path fill="#ffb745" d="m128 280 21-23h104l24 23Z"/>
            <path fill="#ffdd8a" d="M158 280h18v56h-18zm71 0h18v56h-18z"/>
          </Match>
          <Match when={props.door === 'lounge'}>
            <path fill="#0b1c33" d="M112 190v-52l98-50 98 50v52z"/>
            <path fill="#2f6fb0" stroke="none" d="M116 187q94-58 188 0z"/>
            <path fill="#bfe9ff" stroke="none" d="m170 134 34-12 26 12-30 2zM250 128l3 3-3 3-3-3zM146 150l3 3-3 3-3-3z"/>
            <path fill="#ffd6a0" d="M203 66h14v26h-14z"/>
            <path fill="#ff9ed2" d="M186 92h48l10 20h-68z"/>
            <path fill="#7d3f78" d="M88 214q0-20 20-20h204q20 0 20 20v54H88z"/>
            <path fill="#b0609f" d="M104 232q0-14 14-14h82v52h-96zm112-14h86q14 0 14 14v38H216z"/>
            <path fill="#8f4a87" d="M72 240q0-16 17-16t17 16v52H72zm242 0q0-16 17-16t17 16v52h-34z"/>
            <path fill="#e9c08a" d="M150 296a60 17 0 0 1 120 0l-6 12H156z"/>
            <path fill="#c98f58" d="M200 308h20v36h-20z"/>
            <path fill="#fff4e2" d="M176 276h18v16h-18zm46-4h18v20h-18z"/>
          </Match>
          <Match when={props.door === 'claims'}>
            <path fill="#c5a6ff" d="m199 113 20-7 69 114-20 8z"/>
            <path fill="#ffb547" d="M113 181q57-96 142-88l54 15-8 26-64-7-63 25Z"/>
            <path fill="#ac8bff" d="M135 305 88 215l14-42 43 21 29 72 29-78 35-20 14 67 52-55 25 48-40 77Z"/>
            <path fill="#f6dbff" stroke="none" d="m108 185 36 96-17-12-29-53zm87 63 14-50 22-18-8 53zm88-13 22-43 5 39-41 37z"/>
            <path fill="#756656" d="m104 273 71-45 71 50 42-21 35 32-60 57H149Z"/>
            <path fill="#ffc174" d="m104 273 71-45 38 27-44 37z"/>
            <path fill="#d49955" d="m213 255 33 23-22 49-55-35Z"/>
          </Match>
        </Switch>
        <path fill="#fff2e4" d="m25 269 31-15 54 52 52 26h96l52-26 54-52 31 15v31l-126 77H151L25 300Z"/>
        <path fill="#b9afac" d="m55 279 102 66h106l102-66v36l-100 62H155L55 315Z"/>
        <path fill="#f5eee7" d="m158 333 104 0 11 46H147Z"/>
        <path fill="#173340" d="M24 266 65 284v42l-41-20zm372 0-41 18v42l41-20z"/>
        <path fill="#ff8d21" d="m32 277 23 10v24l-23-10zm356 0-23 10v24l23-10zM182 381l6-17h44l6 17z"/>
      </svg>
    }>
      {file => <img src={file()} alt="" width="90" height="90" draggable="false" />}
    </Show>
  );
}
