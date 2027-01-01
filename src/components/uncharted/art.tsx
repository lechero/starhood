import { For, Show, createSignal } from 'solid-js';
import { faces } from '~/lib/uncharted/faces';
import { portPictures, roomPicture, townOfInk, type Picture } from '~/lib/uncharted/pictures';
import type { Conversation } from '~/lib/uncharted/stations';
import { keepers, placeName, towns } from '~/lib/uncharted/towns';
import { roll, type PlaceId, type TownId } from '~/lib/uncharted/types';
import { Icon } from './icons';

// Drawn art for the towns: the arrival view of each port, the six rooms and
// a portrait for everybody behind a counter. All of it is our own drawing,
// built from a few shapes and the port's colour, so a new port or a new
// keeper costs one line of data.

const stars = (seed: string, n: number, w: number, h: number) =>
  Array.from({ length: n }, (_, i) => ({
    x: Math.round(roll(seed, 'x', i) * w),
    y: Math.round(roll(seed, 'y', i) * h),
    r: 0.4 + roll(seed, 'r', i) * 0.9,
    o: 0.25 + roll(seed, 'o', i) * 0.6,
  }));

function Sky(props: { seed: string; top: string; bottom: string }) {
  return (
    <>
      <defs>
        <linearGradient id={'sky-' + props.seed} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={props.top} />
          <stop offset="1" stop-color={props.bottom} />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill={'url(#sky-' + props.seed + ')'} />
      <For each={stars(props.seed, 70, 640, 260)}>
        {(s) => <circle cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} />}
      </For>
    </>
  );
}

/** A picture taken of a scene. It fills its frame as the drawn art does, and keeps the top, where the signs are. */
function Taken(props: { picture: Picture; wide: number }) {
  return (
    <picture class="uc-art">
      <source media="(max-width: 540px), (max-height: 540px)" srcset={props.picture.small} />
      <img
        class="uc-art"
        src={props.picture.small}
        srcset={props.picture.small + ' ' + props.wide + 'w, ' + props.picture.file + ' ' + props.wide * 2 + 'w'}
        sizes="(min-width: 980px) 40vw, 100vw"
        width={props.wide}
        height={(props.wide * 9) / 16}
        alt={props.picture.alt}
        decoding="async"
        style={{ 'object-fit': 'cover', 'object-position': '50% 30%' }}
      />
    </picture>
  );
}

/** The view from the shuttle as it comes in to a port: the picture of it, and the drawing where there is none. */
export function Arrival(props: { town: TownId }) {
  return (
    <Show when={portPictures[props.town]} fallback={<DrawnArrival town={props.town} />}>
      {(picture) => <Taken picture={picture()} wide={960} />}
    </Show>
  );
}

/** The approach as it is drawn: the four first ports have one. */
function DrawnArrival(props: { town: TownId }) {
  return (
    <svg class="uc-art" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" role="img" aria-label={'The approach to ' + props.town}>
      <Show when={props.town === 'highport'}>
        <Sky seed="highport" top="#03060f" bottom="#0b1f3d" />
        <defs>
          <radialGradient id="earth-limb" cx="0.5" cy="1.55" r="1.05">
            <stop offset="0.86" stop-color="#0d3a6e" />
            <stop offset="0.955" stop-color="#2f7fd0" />
            <stop offset="0.985" stop-color="#9fd2ff" />
            <stop offset="1" stop-color="#9fd2ff" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect y="170" width="640" height="190" fill="url(#earth-limb)" />
        <path d="M60 318q70-22 130-8t120-14 150 6 120-10v70H60Z" fill="#e8f4ff" opacity="0.16" />
        <g fill="none" stroke="#cfe6ff" stroke-linecap="round">
          <ellipse cx="330" cy="168" rx="232" ry="52" stroke-width="9" opacity="0.92" />
          <ellipse cx="330" cy="168" rx="232" ry="52" stroke="#6fb3ff" stroke-width="2" stroke-dasharray="2 13" />
          <path d="M330 116v104M98 168h464M168 131l324 74M168 205l324-74" stroke-width="2.4" opacity="0.6" />
        </g>
        <circle cx="330" cy="168" r="20" fill="#dcecff" />
        <circle cx="330" cy="168" r="8" fill="#0b1f3d" />
        <g fill="#ffd98a">
          <For each={[0, 1, 2, 3, 4, 5, 6, 7, 8]}>{(i) => <rect x={128 + i * 46} y={207 - Math.abs(i - 4) * 3} width="9" height="3" rx="1" />}</For>
        </g>
      </Show>
      <Show when={props.town === 'shackleton'}>
        <Sky seed="shackleton" top="#020308" bottom="#0c0f18" />
        <circle cx="508" cy="82" r="30" fill="#2f7fd0" />
        <path d="M486 70q18-12 40 4-22 14-40-4Z" fill="#dff0ff" opacity="0.5" />
        <path d="M0 250q90-34 170-20t150-26 170 14 150-16v178H0Z" fill="#4c5260" />
        <path d="M0 286q110-26 220-10t200-18 220 6v96H0Z" fill="#343946" />
        <path d="M0 320q160-18 320-6t320-8v54H0Z" fill="#20242e" />
        <g fill="#aeb6c6">
          <path d="M150 262a44 44 0 0 1 88 0Z" />
          <path d="M258 266a30 30 0 0 1 60 0Z" />
          <rect x="352" y="196" width="10" height="72" />
          <rect x="386" y="214" width="8" height="54" />
          <path d="M338 196h38l-8-10h-22Z" />
        </g>
        <g fill="#d9b8ff">
          <rect x="172" y="246" width="6" height="4" /><rect x="190" y="240" width="6" height="4" /><rect x="208" y="248" width="6" height="4" />
          <rect x="278" y="254" width="5" height="3" /><rect x="354" y="210" width="6" height="3" /><rect x="388" y="226" width="4" height="3" />
        </g>
        <path d="M420 268h150M440 268v-22h18v22M500 268v-34h26v34" stroke="#aeb6c6" stroke-width="5" fill="none" />
      </Show>
      <Show when={props.town === 'phobos-yard'}>
        <Sky seed="phobos" top="#070307" bottom="#2a0f0c" />
        <defs>
          <radialGradient id="mars-limb" cx="0.2" cy="1.5" r="1.1">
            <stop offset="0.84" stop-color="#7a2f1a" />
            <stop offset="0.95" stop-color="#c8603a" />
            <stop offset="0.99" stop-color="#f0a273" />
            <stop offset="1" stop-color="#f0a273" stop-opacity="0" />
          </radialGradient>
        </defs>
        <rect y="150" width="640" height="210" fill="url(#mars-limb)" />
        <path d="M250 300q60-70 180-64t190 70v54H250Z" fill="#3b3030" />
        <path d="M290 300q50-40 130-38t150 46" fill="none" stroke="#5a4a48" stroke-width="3" />
        <g fill="none" stroke="#ffb070" stroke-width="3" stroke-linecap="round">
          <path d="M330 244v-74M390 238v-96M450 240v-80M510 252v-62" />
          <path d="M318 170h156M378 142h90M330 196h180" />
          <path d="M344 218h118l22-18H366Z" stroke="#ffe2c4" />
        </g>
        <g fill="#ffe2c4"><circle cx="330" cy="168" r="3" /><circle cx="390" cy="140" r="3" /><circle cx="450" cy="158" r="3" /><circle cx="510" cy="188" r="3" /></g>
      </Show>
      <Show when={props.town === 'occator'}>
        <Sky seed="occator" top="#04070b" bottom="#0e1a1f" />
        <path d="M0 236q160-40 330-30t310-18v172H0Z" fill="#5d6a6c" />
        <path d="M0 276q180-28 340-16t300-18v118H0Z" fill="#3e4a4d" />
        <ellipse cx="236" cy="252" rx="54" ry="9" fill="#f2fbff" opacity="0.9" />
        <ellipse cx="318" cy="262" rx="22" ry="4" fill="#f2fbff" opacity="0.7" />
        <ellipse cx="236" cy="252" rx="90" ry="16" fill="#bfeaff" opacity="0.16" />
        <g fill="#9fb4b6">
          <rect x="372" y="238" width="196" height="26" rx="4" />
          <path d="M372 238q98-30 196 0Z" />
          <rect x="392" y="206" width="7" height="34" /><rect x="544" y="212" width="6" height="28" />
        </g>
        <g fill="#8fe6d8">
          <For each={[0, 1, 2, 3, 4, 5, 6, 7]}>{(i) => <rect x={384 + i * 23} y="248" width="10" height="5" rx="1" />}</For>
        </g>
        <path d="M372 264h196" stroke="#ffd34d" stroke-width="2.5" />
      </Show>
    </svg>
  );
}

const roomTint: Record<PlaceId, [string, string]> = {
  harbour: ['#0d2233', '#17435c'],
  exchange: ['#1d1d2c', '#3a3a5c'],
  yard: ['#241a12', '#5a3a1e'],
  bar: ['#26140f', '#5c2c22'],
  jobs: ['#10202a', '#234a5a'],
  claims: ['#1c2016', '#44502c'],
};
/**
 * The room behind a counter: the picture of it at this port, and the drawing
 * in the port's colour where there is none. The port is the one named, or the
 * one that wears the colour.
 */
export function Room(props: { place: PlaceId; ink: string; town?: TownId }) {
  const picture = () => {
    const town = props.town ?? townOfInk(props.ink);
    return town && roomPicture(town, props.place);
  };
  return (
    <Show when={picture()} fallback={<DrawnRoom place={props.place} ink={props.ink} />}>
      {(taken) => <Taken picture={taken()} wide={640} />}
    </Show>
  );
}

/** The counter and its speaker are separate. A failed layer can drop back
 * to the shared room or the portrait without covering the controls. */
export function CounterArt(props: { contact: Conversation; town: TownId; place: PlaceId; room?: string }) {
  return (
    <ContactArt contact={props.contact} name={keepers[props.contact.speaker].name}
      room={props.room ?? placeName(towns[props.town], props.place)} counter={props} />
  );
}

/** Bridges, station counters and our own desks use the same picture viewer and focus rules.
 * `company` stands behind whoever speaks. An empty desk has no portrait. */
export function ContactArt(props: {
  contact: { portrait: string; background?: string; standing?: boolean; company?: readonly string[] };
  name: string;
  room: string;
  counter?: { town: TownId; place: PlaceId };
}) {
  const [large, setLarge] = createSignal(false);
  const [failedRoom, failRoom] = createSignal<string>();
  const [failedHost, failHost] = createSignal<string>();
  const fallback = () => props.counter && roomPicture(props.counter.town, props.counter.place)?.file;
  const interior = () => props.contact.background !== failedRoom() && props.contact.background;
  let detail!: HTMLDialogElement;
  const speaker = () => <>
    <For each={props.contact.company}>{(file, i) => <img class="uc-host" data-company={i() + 1} src={file} alt="" draggable="false" />}</For>
    <Show when={props.contact.portrait && props.contact.portrait !== failedHost()}>
      <img class="uc-host" data-standing={props.contact.standing || undefined} src={props.contact.portrait}
        alt={props.name} draggable="false" onError={() => failHost(props.contact.portrait)} />
    </Show>
  </>;
  return (
    <>
      <Show when={interior()} fallback={
        <Show when={props.counter}>
          {(post) => <Room place={post().place} ink={towns[post().town].ink} town={post().town} />}
        </Show>
      }>
        {(file) => <img class="uc-art" src={file()} alt={props.room} onError={() => failRoom(file())} />}
      </Show>
      {speaker()}
      <button class="uc-enlarge" aria-label={'Enlarge ' + props.room} onClick={() => {
        setLarge(true);
        detail.showModal();
      }}><Icon name="expand" size={20} /></button>
      <dialog class="uc-portrait-view uc-counter-view" ref={detail} aria-label={props.name + ' · ' + props.room} onClose={() => setLarge(false)}>
        <button aria-label="Close room view" onClick={() => detail.close()}>
          <Show when={large()}>
            <span class="uc-composite">
              <Show when={interior() || fallback()} fallback={<img src={props.contact.portrait} alt={props.name} />}>
                {(file) => <><img src={file()} alt={props.room} />{speaker()}</>}
              </Show>
            </span>
          </Show>
          <span>{props.name} · {props.room} · Close</span>
        </button>
      </dialog>
    </>
  );
}

/** A room as it is drawn, dressed in the port's colour. */
function DrawnRoom(props: { place: PlaceId; ink: string }) {
  const tint = () => roomTint[props.place];
  return (
    <svg class="uc-art" viewBox="0 0 640 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id={'room-' + props.place} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color={tint()[0]} />
          <stop offset="1" stop-color={tint()[1]} />
        </linearGradient>
      </defs>
      <rect width="640" height="360" fill={'url(#room-' + props.place + ')'} />
      <path d="M0 250h640v110H0Z" fill="#000" opacity="0.32" />
      <path d="M0 250h640" stroke={props.ink} stroke-width="2" opacity="0.5" />
      <Show when={props.place === 'harbour'}>
        <rect x="56" y="54" width="230" height="130" rx="8" fill="#050b12" stroke={props.ink} stroke-width="2" />
        <path d="M76 150q60-70 110-20t80-60" fill="none" stroke={props.ink} stroke-width="2" />
        <circle cx="186" cy="130" r="5" fill="#fff" /><circle cx="266" cy="70" r="4" fill={props.ink} />
        <path d="M340 70h240M340 100h200M340 130h220M340 160h150" stroke="#fff" opacity="0.28" stroke-width="6" stroke-linecap="round" />
      </Show>
      <Show when={props.place === 'exchange'}>
        <For each={[0, 1, 2, 3, 4, 5]}>
          {(i) => (
            <>
              <rect x={56 + i * 92} y="56" width="76" height="150" rx="6" fill="#06070f" stroke={props.ink} stroke-width="1.5" />
              <path d={'M' + (64 + i * 92) + ' ' + (150 - roll('x', i) * 50) + 'l20 ' + (roll('a', i) * 40 - 20) + ' 20 ' + (roll('b', i) * 40 - 20) + ' 20 ' + (roll('c', i) * 40 - 20)} fill="none" stroke={i % 2 ? '#7be0a4' : '#ff9d7a'} stroke-width="2.5" />
            </>
          )}
        </For>
      </Show>
      <Show when={props.place === 'yard'}>
        <path d="M70 230 250 120h220l110 110Z" fill="#0a0806" stroke={props.ink} stroke-width="2" />
        <path d="M130 230v-150h380v150M130 110h380M200 80v150M320 80v150M440 80v150" stroke="#ffb070" stroke-width="3" fill="none" opacity="0.75" />
        <path d="M300 110v40l-14 12" stroke="#fff" stroke-width="3" fill="none" /><circle cx="286" cy="164" r="5" fill="#ffe08a" />
      </Show>
      <Show when={props.place === 'bar'}>
        <rect x="60" y="60" width="520" height="16" rx="3" fill="#0d0705" /><rect x="60" y="120" width="520" height="16" rx="3" fill="#0d0705" />
        <For each={[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]}>
          {(i) => <rect x={76 + i * 38} y={i % 2 ? 84 : 26} width="14" height="36" rx="4" fill={['#ffb86b', '#7be0a4', '#9fc6ff', '#ff8f8f'][i % 4]} opacity="0.75" />}
        </For>
        <circle cx="120" cy="190" r="46" fill="#ffcf8a" opacity="0.12" /><circle cx="520" cy="190" r="46" fill="#ffcf8a" opacity="0.12" />
      </Show>
      <Show when={props.place === 'jobs'}>
        <rect x="70" y="44" width="500" height="176" rx="8" fill="#081219" stroke={props.ink} stroke-width="2" />
        <For each={[0, 1, 2, 3, 4, 5, 6, 7]}>
          {(i) => <rect x={92 + (i % 4) * 118} y={62 + Math.floor(i / 4) * 78} width="96" height="62" rx="4" fill="#f3ead2" opacity={0.75 - (i % 3) * 0.12} transform={'rotate(' + (roll('pin', i) * 6 - 3) + ' ' + (140 + (i % 4) * 118) + ' ' + (93 + Math.floor(i / 4) * 78) + ')'} />}
        </For>
      </Show>
      <Show when={props.place === 'claims'}>
        <For each={[0, 1, 2, 3, 4, 5, 6, 7]}>
          {(i) => (
            <>
              <rect x={70 + (i % 4) * 128} y={48 + Math.floor(i / 4) * 92} width="112" height="78" rx="4" fill="#12150d" stroke={props.ink} stroke-width="1.5" />
              <rect x={108 + (i % 4) * 128} y={82 + Math.floor(i / 4) * 92} width="36" height="8" rx="3" fill={props.ink} opacity="0.7" />
            </>
          )}
        </For>
      </Show>
    </svg>
  );
}

const skins = ['#f1c7a3', '#d9a47a', '#b97a52', '#8a5a3a', '#6a4129', '#e8b792'];
const hairs = ['#1c1917', '#3b2a1e', '#6b4a2a', '#8f8f93', '#d9d6cf', '#a63d2a', '#2a2f3d'];
const coats = ['#2b4a6f', '#4a2f5a', '#2f5a4a', '#6a3a2a', '#3a3f4f', '#5a5226', '#27505a'];
/** A portrait: the picture of somebody who has one in `faces`, and a head drawn from the name otherwise. */
export function Portrait(props: { id: string; size?: number; label?: string; full?: boolean }) {
  let portrait!: HTMLDialogElement;
  const [large, setLarge] = createSignal(false);
  return (
    <Show when={faces[props.id]} fallback={<Drawn id={props.id} size={props.size} label={props.label} />}>
      {(face) => (
        <>
          <button class="uc-face" aria-label={'View portrait of ' + props.label} onClick={() => {
            setLarge(true);
            portrait.showModal();
          }}>
            <img class="uc-portrait" src={props.full ? (face().card ?? face().file) : face().round}
              width={props.full ? 512 : props.size ?? 64} height={props.full ? 640 : props.size ?? 64}
              alt={face().alt} loading="lazy" decoding={props.full ? 'sync' : 'async'} />
          </button>
          <dialog class="uc-portrait-view" ref={portrait}
            aria-label={props.label} onClose={() => setLarge(false)}>
            <button onClick={() => portrait.close()} aria-label="Close portrait">
              <Show when={large()}><img src={face().file} alt={face().alt} width="512" height="640" /></Show>
              <span>{props.label} · Close</span>
            </button>
          </dialog>
        </>
      )}
    </Show>
  );
}

/** A portrait drawn from a name: the same name, the same face. */
function Drawn(props: { id: string; size?: number; label?: string }) {
  const n = (part: string) => roll(props.id, part);
  const skin = () => skins[Math.floor(n('skin') * skins.length)];
  const hair = () => hairs[Math.floor(n('hair') * hairs.length)];
  const coat = () => coats[Math.floor(n('coat') * coats.length)];
  const style = () => Math.floor(n('style') * 4);
  const wide = () => 15 + n('wide') * 3;
  return (
    <svg class="uc-portrait" width={props.size ?? 64} height={props.size ?? 64} viewBox="0 0 64 64" role="img" aria-label={props.label ?? 'Portrait'}>
      <rect width="64" height="64" rx="10" fill="#0b1622" />
      <circle cx="32" cy="24" r="26" fill={coat()} opacity="0.28" />
      <path d={'M8 64c1-14 10-20 24-20s23 6 24 20Z'} fill={coat()} />
      <path d="M26 44h12l-6 9Z" fill="#e9eef5" opacity="0.85" />
      <rect x="27" y="36" width="10" height="10" rx="3" fill={skin()} />
      <ellipse cx="32" cy="27" rx={wide()} ry="17" fill={skin()} />
      <Show when={style() === 0}>
        <path d={'M' + (32 - wide()) + ' 26c-1-14 6-20 15-20s16 6 15 20c-3-8-8-11-15-11s-12 3-15 11Z'} fill={hair()} />
      </Show>
      <Show when={style() === 1}>
        <path d={'M' + (31 - wide()) + ' 34c-4-20 5-29 16-29s20 9 16 29c-1-12-5-18-16-18s-15 6-16 18Z'} fill={hair()} />
      </Show>
      <Show when={style() === 2}>
        <path d={'M' + (32 - wide()) + ' 22c2-10 8-15 15-15s13 5 15 15c-6-5-10-6-15-6s-9 1-15 6Z'} fill={hair()} />
        <path d="M22 38q10 9 20 0v4q-10 8-20 0Z" fill={hair()} />
      </Show>
      <Show when={style() === 3}>
        <path d={'M' + (33 - wide()) + ' 20q14-12 29 0-14-5-29 0Z'} fill={hair()} />
      </Show>
      <circle cx="26" cy="27" r="1.7" fill="#14171c" /><circle cx="38" cy="27" r="1.7" fill="#14171c" />
      <path d={'M27 ' + (34 + n('mouth') * 2) + 'q5 ' + (1 + n('smile') * 3) + ' 10 0'} fill="none" stroke="#5a2f26" stroke-width="1.5" stroke-linecap="round" />
    </svg>
  );
}
